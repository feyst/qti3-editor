// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { expandTemplateValues, type TemplateVariable } from './template-values';

const MML = 'http://www.w3.org/1998/Math/MathML';
const host = (html: string): HTMLElement => {
  const el = document.createElement('div');
  el.innerHTML = html;
  return el;
};
const variable = (
  identifier: string,
  value: TemplateVariable['value'],
  flags = {},
): TemplateVariable => ({
  identifier,
  type: 'template',
  value,
  ...flags,
});

describe('template values in the rendered content (info§2.3.3, info§7.29.2)', () => {
  it('[info§5.151.5#DataCharacteristic_TemplateDeclaration.Attr_math-variable] mi and ci with the name become mn and cn with the value, in the MathML namespace', () => {
    const el = host(
      '<math><mrow><mi>a</mi><mo>+</mo><mi> a </mi><mi>b</mi></mrow></math><math><apply><ci>a</ci></apply></math>',
    );
    const done = expandTemplateValues(el, [variable('a', '7', { mathVariable: true })]);
    expect(el.innerHTML).toContain('<mrow><mn>7</mn><mo>+</mo><mn>7</mn><mi>b</mi></mrow>');
    expect(el.innerHTML).toContain('<apply><cn>7</cn></apply>');
    expect(el.querySelector('mn')?.namespaceURI).toBe(MML);
    expect(el.querySelector('cn')?.namespaceURI).toBe(MML);
    expect(done.map((d) => d.kind)).toEqual(['math', 'math', 'math']);
  });

  it('[info§5.151.5#DataCharacteristic_TemplateDeclaration.Attr_math-variable] nothing changes without the flag, for another name, for no value or for several values', () => {
    const html = '<math><mi>a</mi><ci>a</ci></math>';
    for (const v of [
      variable('a', '7'),
      variable('a', '7', { mathVariable: false }),
      variable('b', '7', { mathVariable: true }),
      variable('a', null, { mathVariable: true }),
      variable('a', ['1', '2'], { mathVariable: true }),
      { ...variable('a', '7', { mathVariable: true }), type: 'outcome' },
    ]) {
      const el = host(html);
      expect(expandTemplateValues(el, [v])).toEqual([]);
      expect(el.innerHTML).toBe(html);
    }
  });

  it('[info§5.151.4#DataCharacteristic_TemplateDeclaration.Attr_param-variable | info§7.29.2#DerivedCharacteristic_Param.Attr_value] a param whose value is the name gets the value, and its object starts again with it', () => {
    const el = host(
      '<object data="a.swf" type="x/y"><param name="n" value="n"><param name="lit" value="m"></object>',
    );
    const before = el.querySelector('object');
    const done = expandTemplateValues(el, [
      variable('n', ['12'], { paramVariable: true }),
      variable('m', '5', { mathVariable: true }),
    ]);
    expect(el.querySelector('param[name="n"]')?.getAttribute('value')).toBe('12');
    expect(el.querySelector('param[name="lit"]')?.getAttribute('value')).toBe('m');
    expect(el.querySelector('object')).not.toBe(before);
    expect(done).toEqual([{ kind: 'param', identifier: 'n', text: '12' }]);
  });

  it('[info§5.151.5#DataCharacteristic_TemplateDeclaration.Attr_math-variable | info§5.151.4#DataCharacteristic_TemplateDeclaration.Attr_param-variable] the flags are read from the declarations in the content when the player does not list them', () => {
    const el = host(
      '<qti-template-declaration identifier="a" math-variable="true"></qti-template-declaration><qti-template-declaration identifier="n" param-variable="true"></qti-template-declaration><qti-template-declaration identifier="c" math-variable="false"></qti-template-declaration><math><mi>a</mi><mi>c</mi></math><object><param name="p" value="n"></object>',
    );
    const done = expandTemplateValues(el, [
      variable('a', '7'),
      variable('n', '12'),
      variable('c', '3'),
    ]);
    expect(el.querySelector('mn')?.textContent).toBe('7');
    expect(el.querySelector('mi')?.textContent).toBe('c');
    expect(el.querySelector('[name="p"]')?.getAttribute('value')).toBe('12');
    expect(done.map((d) => d.kind)).toEqual(['math', 'param']);
  });

  it('[info§7.29.2#DerivedCharacteristic_Param.Attr_value] an object without a matching param is left as it is', () => {
    const el = host('<object data="a" type="x/y"><param name="n" value="k"></object>');
    const before = el.querySelector('object');
    expect(expandTemplateValues(el, [variable('n', '3', { paramVariable: true })])).toEqual([]);
    expect(el.querySelector('object')).toBe(before);
  });
});
