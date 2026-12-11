import { describe, expect, it } from 'vitest';
import { parseItem, QTI_ASI_NAMESPACE, rp, serializeXml, type XmlElement } from '../src';
import { validateXsd } from './helpers/validate';

const NS = QTI_ASI_NAMESPACE;
const MML = 'http://www.w3.org/1998/Math/MathML';
const doc = (decls: string, body: string): XmlElement =>
  parseItem(
    `<qti-assessment-item xmlns="${NS}" xmlns:m="${MML}" identifier="i" title="t" adaptive="false" time-dependent="false">${decls}<qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
  ).root;
const decl = (id: string, bt: string, flags = ''): string =>
  `<qti-template-declaration identifier="${id}" cardinality="single" base-type="${bt}" ${flags}/>`;
const xml = (root: XmlElement): string =>
  serializeXml({ declaration: null, prologue: [], root, epilogue: [] }, { declaration: false });

describe('template values expanded into formulas and object parameters', () => {
  it('[info§5.151.5#DataCharacteristic_TemplateDeclaration.Attr_math-variable | info§2.3.3] mi and ci with the name of a math-variable become mn and cn holding the value', () => {
    const item = doc(
      decl('a', 'integer', 'math-variable="true"'),
      `<m:math><m:mrow><m:mi>a</m:mi><m:mo>+</m:mo><m:mi> a </m:mi><m:mi>b</m:mi></m:mrow></m:math><m:math><m:apply><m:ci>a</m:ci></m:apply></m:math>`,
    );
    const r = rp.substituteTemplateValues(item, { a: rp.int(7) });
    const out = xml(r.root);
    expect(out).toContain(
      '<m:mrow><m:mn>7</m:mn><m:mo>+</m:mo><m:mn>7</m:mn><m:mi>b</m:mi></m:mrow>',
    );
    expect(out).toContain('<m:apply><m:cn>7</m:cn></m:apply>');
    expect(r.substitutions.map((s) => [s.kind, s.element, s.became, s.text])).toEqual([
      ['math', 'mi', 'mn', '7'],
      ['math', 'mi', 'mn', '7'],
      ['math', 'ci', 'cn', '7'],
    ]);
    expect(r.substitutions[0]?.path).toMatch(/\/m:mi\[1\]$/);
    expect(r.messages).toEqual([]);
  });

  it('[info§5.151.5#DataCharacteristic_TemplateDeclaration.Attr_math-variable] without the attribute, or with false, nothing is replaced; the input is not changed', () => {
    const body = `<m:math><m:mi>a</m:mi></m:math>`;
    for (const flags of ['', 'math-variable="false"', 'param-variable="true"']) {
      const item = doc(decl('a', 'integer', flags), body);
      const before = xml(item);
      const r = rp.substituteTemplateValues(item, { a: rp.int(7) });
      expect(xml(r.root)).toContain('<m:mi>a</m:mi>');
      expect(r.substitutions.filter((s) => s.kind === 'math')).toEqual([]);
      expect(xml(item)).toBe(before);
    }
    const item = doc(decl('a', 'integer', 'math-variable="true"'), body);
    rp.substituteTemplateValues(item, { a: rp.int(7) });
    expect(xml(item)).toContain('<m:mi>a</m:mi>');
  });

  it('[info§5.151.5#DataCharacteristic_TemplateDeclaration.Attr_math-variable] a name that only occurs as part of a longer identifier or in a larger expression is not a match', () => {
    const item = doc(
      decl('a', 'integer', 'math-variable="true"'),
      `<m:math><m:mi>ab</m:mi><m:mi>A</m:mi><m:mi>a<m:mi>a</m:mi></m:mi><m:mo>a</m:mo></m:math>`,
    );
    const r = rp.substituteTemplateValues(item, { a: rp.int(1) });
    expect(r.substitutions).toHaveLength(1);
    expect(xml(r.root)).toContain('<m:mi>ab</m:mi><m:mi>A</m:mi>');
    expect(xml(r.root)).toContain('<m:mo>a</m:mo>');
  });

  it('[info§5.151.5#DataCharacteristic_TemplateDeclaration.Attr_math-variable] the value is written with the conversion of info§7.29.2: floats as %G, booleans true/false, text as is', () => {
    const cases: [string, rp.Value, string][] = [
      ['float', rp.float(0.5), '0.5'],
      ['float', rp.float(1e21), '1E+21'],
      ['integer', rp.int(-3), '-3'],
      ['boolean', rp.bool(true), 'true'],
      ['string', rp.single('string', 'x y'), 'x y'],
    ];
    for (const [bt, value, text] of cases) {
      const item = doc(decl('a', bt, 'math-variable="true"'), `<m:math><m:mi>a</m:mi></m:math>`);
      const r = rp.substituteTemplateValues(item, { a: value });
      expect(r.substitutions[0]?.text, bt).toBe(text);
    }
  });

  it('[info§5.151.5#DataCharacteristic_TemplateDeclaration.Attr_math-variable] a NULL value and a value with several parts leave the formula as written, with a message', () => {
    const item = doc(
      decl('a', 'integer', 'math-variable="true"') + decl('b', 'integer', 'math-variable="true"'),
      `<m:math><m:mi>a</m:mi><m:mi>b</m:mi></m:math>`,
    );
    const r = rp.substituteTemplateValues(item, {
      a: null,
      b: rp.container('multiple', 'integer', [1, 2]),
    });
    expect(xml(r.root)).toContain('<m:mi>a</m:mi><m:mi>b</m:mi>');
    expect(r.messages.map((m) => m.code)).toEqual([
      'rp.template-value-null',
      'rp.template-math-not-single',
    ]);
    // A variable the template processing never set is NULL too.
    const missing = rp.substituteTemplateValues(item, {});
    expect(missing.substitutions).toEqual([]);
  });

  it('[info§5.151.4#DataCharacteristic_TemplateDeclaration.Attr_param-variable | info§7.29.2#DerivedCharacteristic_Param.Attr_value] a param whose value is the name of a param-variable gets the value of the variable', () => {
    const item = doc(
      decl('n', 'integer', 'param-variable="true"') +
        decl('x', 'float', 'param-variable="true"') +
        decl('f', 'boolean', 'param-variable="true"') +
        decl('p', 'point', 'param-variable="true"') +
        decl('q', 'directedPair', 'param-variable="true"') +
        decl('s', 'string', 'param-variable="true"') +
        decl('k', 'integer'),
      `<div><object data="a.swf" type="application/x-shockwave-flash" width="1" height="1"><param name="n" value="n" valuetype="DATA"/><param name="x" value="x" valuetype="DATA"/><param name="f" value="f" valuetype="DATA"/><param name="p" value="p" valuetype="DATA"/><param name="q" value="q" valuetype="DATA"/><param name="s" value="s" valuetype="DATA"/><param name="k" value="k" valuetype="DATA"/><param name="lit" value="n m" valuetype="DATA"/></object></div>`,
    );
    const r = rp.substituteTemplateValues(item, {
      n: rp.int(12),
      x: rp.float(2.5),
      f: rp.bool(false),
      p: rp.single('point', [3, 4]),
      q: rp.single('directedPair', ['A', 'B']),
      s: rp.single('string', 'hello'),
      k: rp.int(9),
    });
    const out = xml(r.root);
    for (const [name, value] of [
      ['n', '12'],
      ['x', '2.5'],
      ['f', 'false'],
      ['p', '3 4'],
      ['q', 'A B'],
      ['s', 'hello'],
      ['k', 'k'],
      ['lit', 'n m'],
    ] as const)
      expect(out, name).toContain(`name="${name}" value="${value}"`);
    expect(r.substitutions.filter((s) => s.kind === 'param')).toHaveLength(6);
  });

  it('[info§7.29.2#DerivedCharacteristic_Param.Attr_value] a file cannot be used in parameter expansion; the param stays as written', () => {
    const item = doc(
      decl('f', 'file', 'param-variable="true"'),
      `<div><object data="a" type="x/y" width="1" height="1"><param name="f" value="f" valuetype="DATA"/></object></div>`,
    );
    const r = rp.substituteTemplateValues(item, {
      f: rp.single('file', { name: 'a', mimeType: 'x/y', data: '' } as never),
    });
    expect(xml(r.root)).toContain('value="f"');
    expect(r.messages.map((m) => m.code)).toEqual(['rp.template-param-file']);
  });

  it('[info§7.29.2#DerivedCharacteristic_Param.Attr_value] both kinds work in one item and the result is valid against the XSD', async () => {
    const item = doc(
      decl('a', 'integer', 'math-variable="true" param-variable="true"'),
      `<math xmlns="${MML}"><mi>a</mi></math><div><object data="a.swf" type="x/y" width="1" height="1"><param name="a" value="a" valuetype="DATA"/></object></div>`,
    );
    const r = rp.substituteTemplateValues(item, { a: rp.int(5) });
    expect(r.substitutions.map((s) => s.kind)).toEqual(['math', 'param']);
    const text = xml(r.root);
    expect(text).toContain('<mn>5</mn>');
    expect(text).toContain('value="5"');
    const v = await validateXsd({ 'sub.xml': text });
    expect(v['sub.xml']?.errors).toEqual([]);
  });
});
