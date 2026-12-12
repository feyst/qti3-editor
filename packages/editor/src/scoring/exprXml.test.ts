import { canonicalForm, parseXml, serializeXml, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import type { Expr } from './expr';
import { exprFromXml, exprToXml } from './exprXml';
import { readRules, rpElement } from './rules';
import type { Rule } from './ruleTypes';
import { QTI, SAMPLES, rpOfItem, sampleItem } from './testKit';

const parseExpr = (xml: string): XmlElement => parseXml(xml.replace('>', ` xmlns="${QTI}">`)).root;

/** Every top-level expression of a rule list (conditions, set, look up), depth first. */
function expressions(rules: readonly Rule[]): Expr[] {
  const out: Expr[] = [];
  for (const r of rules) {
    if (r.t === 'set' || r.t === 'lookup') {
      if (r.x) out.push(r.x);
    } else if (r.t === 'frag') out.push(...expressions(r.rules));
    else if (r.t === 'cond')
      for (const b of r.br) {
        if (b.x) out.push(b.x);
        out.push(...expressions(b.rules));
      }
  }
  return out;
}

describe('exprFromXml / exprToXml (QTI 3.0 ASI section 5, expressions; ADR 0034)', () => {
  it('reads an expression with its attributes and operands (ASI: qti-equal, tolerance-mode)', () => {
    const x = exprFromXml(
      parseExpr(
        '<qti-equal tolerance-mode="absolute" tolerance="0.5"><qti-correct identifier="R"/><qti-variable identifier="R"/></qti-equal>',
      ),
    );
    expect(x.q).toBe('equal');
    expect(x.a).toEqual({ 'tolerance-mode': 'absolute', tolerance: '0.5' });
    expect(x.k.map((k) => k.q)).toEqual(['correct', 'variable']);
  });

  it('keeps the text of a base-value exactly (ASI: qti-base-value)', () => {
    const x = exprFromXml(parseExpr('<qti-base-value base-type="string">  a  b </qti-base-value>'));
    expect(x.text).toBe('  a  b ');
    expect(exprToXml(x).children).toEqual([{ kind: 'text', value: '  a  b ' }]);
    const empty = exprFromXml(parseExpr('<qti-base-value base-type="string"></qti-base-value>'));
    expect(empty.text).toBe('');
    expect(exprToXml(empty).children).toEqual([]);
  });

  it('[asi-3.0.1:qti-custom-operator | asi-3.0.1:qti-custom-operator/@class | asi-3.0.1:qti-custom-operator/@definition | asi-3.0.1:qti-custom-operator/@{##other}*] reads a custom operator with its operands and extra settings, and writes it back (ASI: qti-custom-operator, info§5.37)', () => {
    const el = parseExpr(
      '<qti-custom-operator xmlns:ex="https://example.org/ext" class="org.example.Bonus" ex:mode="generous"><qti-variable identifier="S"/></qti-custom-operator>',
    );
    const x = exprFromXml(el);
    expect(x.q).toBe('custom-operator');
    expect(x.raw).toBeUndefined();
    expect(x.a).toEqual({ class: 'org.example.Bonus' });
    expect(x.k).toEqual([{ q: 'variable', a: { identifier: 'S' }, k: [] }]);
    expect(x.ext).toEqual([
      { prefix: 'ex', ns: 'https://example.org/ext', name: 'mode', value: 'generous' },
    ]);
    expect(exprToXml(x)).toEqual(el);
  });

  it('gives a new extra setting a free prefix and declares it; a prefix declared higher up stays', () => {
    const x: Expr = {
      q: 'custom-operator',
      a: { class: 'fuzzyMatch', definition: 'https://example.org/operators/fuzzy-match' },
      k: [{ q: 'variable', a: { identifier: 'RESPONSE' }, k: [] }],
      xmlns: { ext: 'https://example.org/other' },
      ext: [
        { prefix: '', ns: 'https://example.org/ns/fuzzy', name: 'threshold', value: '0.8' },
        { prefix: 'up', ns: '', name: 'kept', value: 'yes' },
      ],
    };
    const el = exprToXml(x);
    expect(el.namespaces).toEqual({
      ext: 'https://example.org/other',
      ext2: 'https://example.org/ns/fuzzy',
    });
    expect(el.attributes).toMatchObject({ 'ext2:threshold': '0.8', 'up:kept': 'yes' });
    expect(exprFromXml(el).ext?.[0]).toEqual({
      prefix: 'ext2',
      ns: 'https://example.org/ns/fuzzy',
      name: 'threshold',
      value: '0.8',
    });
  });

  it('keeps an element it does not know as raw', () => {
    const el = parseExpr(
      '<qti-future-operator a="1"><qti-variable identifier="S"/></qti-future-operator>',
    );
    const x = exprFromXml(el);
    expect(x.raw).toBeDefined();
    expect(exprToXml(x)).toEqual(el);
  });

  it('keeps the order of the attributes', () => {
    const x = exprFromXml(
      parseExpr(
        '<qti-round-to rounding-mode="decimalPlaces" figures="2"><qti-variable identifier="S"/></qti-round-to>',
      ),
    );
    expect(Object.keys(x.a)).toEqual(['rounding-mode', 'figures']);
    expect(Object.keys(exprToXml(x).attributes)).toEqual(['rounding-mode', 'figures']);
  });

  it.each(SAMPLES)('an expression read from %s and written again is the same tree', (name) => {
    const all = expressions(readRules(rpOfItem(sampleItem(name))));
    for (const x of all) expect(exprFromXml(exprToXml(x))).toEqual(x);
    if (name === 'every-expression') expect(all.length).toBeGreaterThan(30);
  });
});

describe('rules written back (ADR 0014 point 1: what is read is written the same)', () => {
  it.each(SAMPLES)(
    '%s: response processing is canonically identical after read and write',
    (name) => {
      const item = sampleItem(name);
      const original = canonicalForm(item, { ignoreInsignificantWhitespace: true });
      const rp = rpOfItem(item);
      expect(rp).toBeDefined();
      const at = item.root.children.indexOf(rp as XmlElement);
      const attr = (n: string) => rp?.attributes[n];
      item.root.children[at] = rpElement(
        readRules(rp),
        attr('template'),
        attr('template-location'),
      );
      expect(canonicalForm(item, { ignoreInsignificantWhitespace: true })).toBe(original);
      // and the text of that part parses back to the same thing
      const text = serializeXml({ ...item, prologue: [], declaration: null }, { pretty: true });
      expect(canonicalForm(parseXml(text), { ignoreInsignificantWhitespace: true })).toBe(original);
    },
  );
});
