import { serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { validateXsd } from '../../test/helpers';
import { exprPaths, rpBase, rulePaths, shownRules, templateRules } from './paths';
import { readRules, rpElement, ruleOk, rulesToXml, setResponseProcessing } from './rules';
import type { Rule } from './ruleTypes';
import { match, num, rpFrom, rpOfItem, rulesFrom, sampleItem, sampleXml } from './testKit';

const TEMPLATE = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml';

describe('readRules (info§5.114, info§5.118, info§9.4.1: qti-response-condition, -fragment, xi:include)', () => {
  it('gives every row its own id and the shape of the rule', () => {
    const rules = readRules(rpOfItem(sampleItem('two-questions')));
    expect(rules.map((r) => r.t)).toEqual(['set', 'cond', 'cond']);
    const ids = new Set<string>();
    const collect = (rs: readonly Rule[]): void => {
      for (const r of rs) {
        ids.add(r.u);
        if (r.t === 'cond')
          for (const b of r.br) {
            ids.add(b.u);
            collect(b.rules);
          }
        if (r.t === 'frag') collect(r.rules);
      }
    };
    collect(rules);
    expect(ids.size).toBe(7);
    const cond = rules[1];
    if (cond?.t !== 'cond') throw new Error('cond');
    expect(cond.br.map((b) => b.t)).toEqual(['if']);
    expect(cond.br[0]?.x?.q).toBe('match');
    expect(cond.br[0]?.rules.map((r) => r.t)).toEqual(['set']);
  });

  it('reads if / else-if / else with the condition first and the rules after it', () => {
    const [cond] = rulesFrom(
      `<qti-response-condition>
        <qti-response-if>${match('A')}${num('SCORE', '3')}${num('X', '1')}</qti-response-if>
        <qti-response-else-if>${match('B')}${num('SCORE', '1')}</qti-response-else-if>
        <qti-response-else>${num('SCORE', '0')}</qti-response-else>
      </qti-response-condition>`,
    );
    if (cond?.t !== 'cond') throw new Error('cond');
    expect(cond.br.map((b) => [b.t, b.x?.q ?? null, b.rules.length])).toEqual([
      ['if', 'match', 2],
      ['else-if', 'match', 1],
      ['else', null, 1],
    ]);
  });

  it('keeps the label of a group as a qte-label comment (ADR 0034 nr. 5)', () => {
    const rules = rulesFrom(
      `<qti-response-processing-fragment><!--qte-label: Part one -->${num('SCORE', '0')}</qti-response-processing-fragment>`,
    );
    const frag = rules[0];
    if (frag?.t !== 'frag') throw new Error('frag');
    expect(frag.label).toBe('Part one');
    expect(frag.rules).toHaveLength(1);
    const [written] = rulesToXml([{ ...frag, label: 'a -- b' }]);
    expect((written as XmlElement).children[0]).toEqual({
      kind: 'comment',
      value: 'qte-label: a - b ',
    });
  });

  it('keeps xi:include as a read-only row and declares its prefix when it is written (QTI 3.0 allows XInclude)', () => {
    const rules = rulesFrom('<xi:include href="rules/shared.xml"/>');
    const inc = rules[0];
    if (inc?.t !== 'include') throw new Error('include');
    expect(inc.href).toBe('rules/shared.xml');
    const rp = rpElement(rules);
    expect(rp.namespaces['xi']).toBe('http://www.w3.org/2001/XInclude');
    expect(rp.children[0]).toMatchObject({ name: 'include', prefix: 'xi' });
  });

  it('does not carry expressions or rules it cannot place', () => {
    expect(readRules(undefined)).toEqual([]);
    expect(readRules(rpFrom('<qti-unknown/>'))).toEqual([]);
  });
});

describe('ruleOk: the one filter (ADR 0014 point 4)', () => {
  const x = { q: 'variable', a: { identifier: 'S' }, k: [] };
  it('writes only complete rules', () => {
    const rules: Rule[] = [
      { u: 'a', t: 'set', id: 'SCORE', x }, // complete
      { u: 'b', t: 'set', id: 'SCORE', x, draftNew: true }, // new, formula not valid yet
      { u: 'c', t: 'set', id: '', x }, // no target
      { u: 'd', t: 'lookup', id: 'GRADE', x: null }, // no formula
      { u: 'e', t: 'cond', br: [{ u: 'e1', t: 'if', x, rules: [], draftNew: true }] },
      { u: 'f', t: 'cond', br: [{ u: 'f1', t: 'if', x, rules: [] }] },
      { u: 'g', t: 'exit' },
      { u: 'h', t: 'frag', rules: [] },
    ];
    expect(rules.filter(ruleOk).map((r) => r.u)).toEqual(['a', 'f', 'g', 'h']);
    expect(rulesToXml(rules).map((n) => (n as XmlElement).name)).toEqual([
      'qti-set-outcome-value',
      'qti-response-condition',
      'qti-exit-response',
      'qti-response-processing-fragment',
    ]);
  });

  it('drops a draft branch but keeps the If, and an Otherwise needs no condition', () => {
    const [cond] = rulesFrom(
      `<qti-response-condition><qti-response-if>${match('A')}</qti-response-if><qti-response-else>${num('S', '0')}</qti-response-else></qti-response-condition>`,
    );
    if (cond?.t !== 'cond') throw new Error('cond');
    cond.br.splice(1, 0, { u: 'z', t: 'else-if', x: null, rules: [], draftNew: true });
    const [el] = rulesToXml([cond]) as XmlElement[];
    expect(el?.children.map((c) => (c as XmlElement).name)).toEqual([
      'qti-response-if',
      'qti-response-else',
    ]);
  });
});

describe('rpElement and setResponseProcessing', () => {
  it('writes template and template-location only when given (RPT-02 keeps both)', () => {
    expect(rpElement([]).attributes).toEqual({});
    expect(rpElement([], TEMPLATE).attributes).toEqual({ template: TEMPLATE });
    expect(rpElement([], TEMPLATE, 'file.xml').attributes).toEqual({
      template: TEMPLATE,
      'template-location': 'file.xml',
    });
  });

  it('puts the element after the item body, replaces an existing one, removes it with null', () => {
    const item = sampleItem('half');
    const names = () =>
      item.root.children.filter((c): c is XmlElement => c.kind === 'element').map((c) => c.name);
    setResponseProcessing(item.root, null);
    expect(names().at(-1)).toBe('qti-item-body');
    setResponseProcessing(item.root, rpElement(rulesFrom(num('SCORE', '1'))));
    expect(names().at(-1)).toBe('qti-response-processing');
    setResponseProcessing(item.root, rpElement([], TEMPLATE));
    expect(names().filter((n) => n === 'qti-response-processing')).toHaveLength(1);
  });
});

describe('paths (the trace paths of the engine: packages/qti-model rp/trace.ts)', () => {
  const rules = rulesFrom(
    `<qti-response-processing-fragment>
       ${num('A', '1')}
       <qti-response-condition>
         <qti-response-if>${match('R')}${num('B', '1')}</qti-response-if>
         <qti-response-else-if>${match('Q')}<qti-exit-response/></qti-response-else-if>
         <qti-response-else>${num('C', '1')}</qti-response-else>
       </qti-response-condition>
     </qti-response-processing-fragment>
     <qti-response-condition><qti-response-if>${match('R')}${num('D', '1')}</qti-response-if></qti-response-condition>
     <xi:include href="x.xml"/>`,
  );
  const base = '/qti-assessment-item[1]/qti-response-processing[1]';

  it('counts per element name, in the nesting of the XML', () => {
    const paths = [...rulePaths(rules, base).keys()];
    expect(paths).toEqual([
      `${base}/qti-response-processing-fragment[1]`,
      `${base}/qti-response-processing-fragment[1]/qti-set-outcome-value[1]`,
      `${base}/qti-response-processing-fragment[1]/qti-response-condition[1]`,
      `${base}/qti-response-processing-fragment[1]/qti-response-condition[1]/qti-response-if[1]`,
      `${base}/qti-response-processing-fragment[1]/qti-response-condition[1]/qti-response-if[1]/qti-set-outcome-value[1]`,
      `${base}/qti-response-processing-fragment[1]/qti-response-condition[1]/qti-response-else-if[1]`,
      `${base}/qti-response-processing-fragment[1]/qti-response-condition[1]/qti-response-else-if[1]/qti-exit-response[1]`,
      `${base}/qti-response-processing-fragment[1]/qti-response-condition[1]/qti-response-else[1]`,
      `${base}/qti-response-processing-fragment[1]/qti-response-condition[1]/qti-response-else[1]/qti-set-outcome-value[1]`,
      `${base}/qti-response-condition[1]`,
      `${base}/qti-response-condition[1]/qti-response-if[1]`,
      `${base}/qti-response-condition[1]/qti-response-if[1]/qti-set-outcome-value[1]`,
      `${base}/xi:include[1]`,
    ]);
  });

  it('gives a draft no path and does not count it', () => {
    const withDraft: Rule[] = [
      { u: 'd1', t: 'set', id: 'X', x: null, draftNew: true },
      ...rules.slice(0, 2),
    ];
    const map = rulePaths(withDraft, base);
    expect([...map.values()].some((e) => e.u === 'd1')).toBe(false);
    expect(map.get(`${base}/qti-response-processing-fragment[1]`)?.u).toBe(rules[0]?.u);
  });

  it('gives sub-expressions their paths', () => {
    const [set] = rulesFrom(
      '<qti-set-outcome-value identifier="S"><qti-sum><qti-variable identifier="S"/><qti-base-value base-type="float">1</qti-base-value><qti-variable identifier="T"/></qti-sum></qti-set-outcome-value>',
    );
    if (set?.t !== 'set' || !set.x) throw new Error('set');
    const m = exprPaths(set.x, `${base}/qti-set-outcome-value[1]`);
    expect([...m.keys()]).toEqual([
      `${base}/qti-set-outcome-value[1]/qti-sum[1]`,
      `${base}/qti-set-outcome-value[1]/qti-sum[1]/qti-variable[1]`,
      `${base}/qti-set-outcome-value[1]/qti-sum[1]/qti-base-value[1]`,
      `${base}/qti-set-outcome-value[1]/qti-sum[1]/qti-variable[2]`,
    ]);
  });

  it('shows the rules of a standard template when the item has none of its own (ASI 3.0 info§2.5.1 RPTemplate)', () => {
    const own = rulesFrom(num('S', '1'));
    expect(shownRules(own, TEMPLATE)).toBe(own);
    expect(shownRules([], TEMPLATE)).toBe(templateRules(TEMPLATE));
    expect(rpBase([], TEMPLATE)).toBe('/qti-response-processing[1]');
    expect(rpBase(own, TEMPLATE)).toBe(base);
    expect(rpBase([], undefined)).toBe(base);
    expect(templateRules('https://example.org/unknown.xml')).toEqual([]);
  });

  it('match_correct gives an If with its Otherwise; map_response a Set (rptemplates)', () => {
    const mc = templateRules(TEMPLATE);
    expect(mc.map((r) => r.t)).toEqual(['cond']);
    const cond = mc[0];
    if (cond?.t !== 'cond') throw new Error('cond');
    expect(cond.br.map((b) => b.t)).toEqual(['if', 'else']);
    const mr = templateRules(
      'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/map_response.xml',
    );
    expect(mr.length).toBeGreaterThan(0);
    expect(mr.every(ruleOk)).toBe(true);
  });
});

describe('XSD: what is written inside a full item is valid (asi-3.0.1)', () => {
  it.each(['two-questions', 'map', 'every-expression', 'half'])(
    '%s with its rules read and written again validates',
    async (name) => {
      const item = sampleItem(name);
      const rp = rpOfItem(item);
      setResponseProcessing(
        item.root,
        rpElement(readRules(rp), rp?.attributes['template'], rp?.attributes['template-location']),
      );
      const out = serializeItem(item, { pretty: true });
      const before = (await validateXsd({ [name]: sampleXml(name) }))[name];
      const after = (await validateXsd({ [name]: out }))[name];
      expect(after?.errors).toEqual(before?.errors ?? []);
      expect(after?.valid).toBe(true);
    },
  );

  it('a new rule list with if / else-if / else, a group with a label and drafts validates', async () => {
    const item = sampleItem('two-questions');
    const rules = rulesFrom(
      `<qti-response-processing-fragment><!--qte-label: Scoring -->
         <qti-response-condition>
           <qti-response-if>${match('RESPONSE_1')}${num('SCORE', '2')}</qti-response-if>
           <qti-response-else-if>${match('RESPONSE_2')}${num('SCORE', '1')}</qti-response-else-if>
           <qti-response-else>${num('SCORE', '0')}<qti-exit-response/></qti-response-else>
         </qti-response-condition>
       </qti-response-processing-fragment>`,
    );
    rules.unshift({ u: 'draft', t: 'set', id: 'SCORE', x: null, draftNew: true });
    setResponseProcessing(item.root, rpElement(rules));
    const res = (await validateXsd({ n: serializeItem(item, { pretty: true }) })).n;
    expect(res?.errors).toEqual([]);
    expect(res?.valid).toBe(true);
  });
});
