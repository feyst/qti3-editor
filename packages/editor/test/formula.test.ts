import { MATHML_NAMESPACE, parseXml, serializeXml, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import {
  createMathNode,
  FORMULA_TEXTS,
  latexToLinear,
  latexToMathML,
  linearToMathML,
  mathDisplay,
  mathToAriaLabel,
  parseMathML,
  unsupportedLatexCommands,
} from '../src/page/formula';

const wrap = (inner: string) => `<math xmlns="${MATHML_NAMESPACE}">${inner}</math>`;
const mathOf = (linear: string): XmlElement => {
  const r = parseMathML(linearToMathML(linear));
  if (!r.ok) throw new Error('not math');
  return r.element;
};

describe('linearToMathML', () => {
  it('numbers, identifiers and other characters', () => {
    expect(linearToMathML('v = 3.5')).toBe(wrap('<mi>v</mi><mo>=</mo><mn>3.5</mn>'));
    expect(linearToMathML('a+b')).toBe(wrap('<mi>a</mi><mo>+</mo><mi>b</mi>'));
  });
  it('maps * - -> to ×, − and →', () => {
    expect(linearToMathML('2*3')).toBe(wrap('<mn>2</mn><mo>×</mo><mn>3</mn>'));
    expect(linearToMathML('a-b')).toBe(wrap('<mi>a</mi><mo>−</mo><mi>b</mi>'));
    expect(linearToMathML('A->B')).toBe(wrap('<mi>A</mi><mo>→</mo><mi>B</mi>'));
  });
  it('powers and subscripts', () => {
    expect(linearToMathML('x^2')).toBe(wrap('<msup><mi>x</mi><mn>2</mn></msup>'));
    expect(linearToMathML('a_1')).toBe(wrap('<msub><mi>a</mi><mn>1</mn></msub>'));
    expect(linearToMathML('x_i^2')).toBe(wrap('<msubsup><mi>x</mi><mi>i</mi><mn>2</mn></msubsup>'));
    expect(linearToMathML('e^-2')).toBe(
      wrap('<msup><mi>e</mi><mrow><mo>−</mo><mn>2</mn></mrow></msup>'),
    );
  });
  it('fractions: the parentheses around numerator and denominator vanish', () => {
    expect(linearToMathML('h/t')).toBe(wrap('<mfrac><mi>h</mi><mi>t</mi></mfrac>'));
    expect(linearToMathML('(a+b)/(c+d)')).toBe(
      wrap(
        '<mfrac><mrow><mi>a</mi><mo>+</mo><mi>b</mi></mrow><mrow><mi>c</mi><mo>+</mo><mi>d</mi></mrow></mfrac>',
      ),
    );
  });
  it('fraction binds a scripted term: x^2/y', () => {
    expect(linearToMathML('x^2/y')).toBe(
      wrap('<mfrac><msup><mi>x</mi><mn>2</mn></msup><mi>y</mi></mfrac>'),
    );
  });
  it('sqrt', () => {
    expect(linearToMathML('sqrt(x)')).toBe(wrap('<msqrt><mi>x</mi></msqrt>'));
    expect(linearToMathML('sqrt(a^2+b^2)')).toBe(
      wrap(
        '<msqrt><msup><mi>a</mi><mn>2</mn></msup><mo>+</mo><msup><mi>b</mi><mn>2</mn></msup></msqrt>',
      ),
    );
  });
  it('parentheses elsewhere stay visible as a group', () => {
    expect(linearToMathML('2(x+1)')).toBe(
      wrap('<mn>2</mn><mrow><mo>(</mo><mi>x</mi><mo>+</mo><mn>1</mn><mo>)</mo></mrow>'),
    );
  });
  it('script argument in parentheses: x^(n+1)', () => {
    expect(linearToMathML('x^(n+1)')).toBe(
      wrap('<msup><mi>x</mi><mrow><mi>n</mi><mo>+</mo><mn>1</mn></mrow></msup>'),
    );
  });
  it('never throws on broken input and always gives well-formed MathML', () => {
    for (const bad of [
      '',
      '(',
      ')',
      '((a',
      'a)',
      '^',
      '/',
      'a/',
      '/b',
      'x^',
      'sqrt(',
      'sqrt',
      '_',
      '<>&',
      'a^^b',
      '€',
    ]) {
      const r = parseMathML(linearToMathML(bad));
      expect(r.ok, bad).toBe(true);
    }
    expect(linearToMathML('')).toBe(wrap(''));
    expect(linearToMathML('a<b')).toBe(wrap('<mi>a</mi><mo>&lt;</mo><mi>b</mi>'));
  });
});

describe('latexToLinear', () => {
  it('converts the subset', () => {
    expect(latexToLinear('\\frac{a+b}{c}')).toBe('(a+b)/(c)');
    expect(latexToLinear('\\sqrt{x}')).toBe('sqrt(x)');
    expect(latexToLinear('x^{n+1}')).toBe('x^(n+1)');
    expect(latexToLinear('a_{ij}')).toBe('a_(ij)');
    expect(latexToLinear('A \\to B')).toBe('A -> B');
    expect(latexToLinear('A\\rightarrow B')).toBe('A -> B');
    expect(latexToLinear('2 \\times 3')).toBe('2 * 3');
    expect(latexToLinear('2 \\cdot 3')).toBe('2 · 3');
  });
  it('nests', () => {
    expect(latexToLinear('\\frac{\\sqrt{x}}{y^{2}}')).toBe('(sqrt(x))/(y^(2))');
  });
  it('goes to MathML through the linear notation', () => {
    expect(latexToMathML('\\frac{h}{t}')).toBe(wrap('<mfrac><mi>h</mi><mi>t</mi></mfrac>'));
  });
  it('leaves broken or unknown input alone and reports unknown commands', () => {
    expect(latexToLinear('\\frac{a}')).toContain('\\frac');
    expect(latexToLinear('x^{')).toBe('x^{');
    expect(unsupportedLatexCommands('\\alpha + \\frac{a}{b} + \\int')).toEqual(['alpha', 'int']);
  });
});

describe('parseMathML', () => {
  it('accepts MathML with the namespace', () => {
    const r = parseMathML(wrap('<mi>x</mi>'));
    expect(r.ok && r.element.name).toBe('math');
  });
  it('adds a missing namespace to every element', () => {
    const r = parseMathML('<math><mfrac><mi>a</mi><mi>b</mi></mfrac></math>');
    if (!r.ok) throw new Error('should parse');
    expect(r.element.ns).toBe(MATHML_NAMESPACE);
    expect((r.element.children[0] as XmlElement).ns).toBe(MATHML_NAMESPACE);
    expect(
      serializeXml(
        { declaration: null, prologue: [], epilogue: [], root: r.element },
        { declaration: false },
      ),
    ).toContain(MATHML_NAMESPACE);
  });
  it('[info§2.3.3#MathML] leaves out the attributes of pasted MathJax output that the MathML 3 XSD does not allow', () => {
    const pasted =
      '<math xmlns="http://www.w3.org/1998/Math/MathML" display="block" data-mjx="1">' +
      '<mrow data-mjx-texclass="INNER" class="MJX-TeXAtom"><mo data-mjx-texclass="OPEN" stretchy="true">(</mo>' +
      '<msup><mi mathvariant="normal">x</mi><mn>2</mn></msup></mrow>' +
      '<semantics><mi mathvariant="heavy" xmlns:o="urn:o" o:keep="1">y</mi>' +
      '<annotation-xml encoding="MathML-Content"><ci data-x="1">y</ci></annotation-xml></semantics></math>';
    const r = parseMathML(pasted);
    if (!r.ok) throw new Error('not math');
    const out = serializeXml({ ...parseXml('<math/>'), root: r.element }, { declaration: false });
    expect(out).not.toMatch(/data-|heavy/);
    for (const kept of [
      'display="block"',
      'class="MJX-TeXAtom"',
      'stretchy="true"',
      'mathvariant="normal"',
      'o:keep="1"',
    ])
      expect(out).toContain(kept);
    expect(r.removed).toEqual([
      'data-mjx',
      'data-mjx-texclass',
      'data-mjx-texclass',
      'mathvariant',
      'data-x',
    ]);
    const clean = parseMathML(out);
    expect(clean.ok && clean.removed).toEqual([]);
  });
  it('accepts a prefixed root', () => {
    const r = parseMathML(`<m:math xmlns:m="${MATHML_NAMESPACE}"><m:mi>x</m:mi></m:math>`);
    expect(r.ok).toBe(true);
  });
  it('refuses what is not well-formed, not math, or empty', () => {
    expect(parseMathML('<math><mi>x</math>')).toEqual({
      ok: false,
      reasonKey: 'editor.page.formula.notWellFormed',
    });
    expect(parseMathML('x^2')).toEqual({
      ok: false,
      reasonKey: 'editor.page.formula.notWellFormed',
    });
    expect(parseMathML('<p>hi</p>')).toEqual({
      ok: false,
      reasonKey: 'editor.page.formula.notMath',
    });
    expect(parseMathML('<math xmlns="urn:other"/>')).toEqual({
      ok: false,
      reasonKey: 'editor.page.formula.notMath',
    });
    expect(parseMathML('  ')).toEqual({ ok: false, reasonKey: 'editor.page.formula.empty' });
    expect(Object.keys(FORMULA_TEXTS)).toHaveLength(3);
  });
});

describe('mathToAriaLabel', () => {
  it('reads v = h over t', () => {
    expect(mathToAriaLabel(mathOf('v = h/t'))).toBe('v = h over t');
  });
  it('reads powers, roots and operators', () => {
    expect(mathToAriaLabel(mathOf('x^2'))).toBe('x squared');
    expect(mathToAriaLabel(mathOf('x^3'))).toBe('x cubed');
    expect(mathToAriaLabel(mathOf('x^n'))).toBe('x to the power n');
    expect(mathToAriaLabel(mathOf('a_1'))).toBe('a sub 1');
    expect(mathToAriaLabel(mathOf('sqrt(a+b)'))).toBe('the square root of a plus b, end root');
    expect(mathToAriaLabel(mathOf('2*3-1'))).toBe('2 times 3 minus 1');
    expect(mathToAriaLabel(mathOf('A->B'))).toBe('A to B');
  });
  it('wraps a complex fraction so it stays unambiguous', () => {
    expect(mathToAriaLabel(mathOf('(a+b)/c'))).toBe('the fraction a plus b over c, end fraction');
  });
});

describe('math node', () => {
  it('creates an atom with the XML and the spoken text', () => {
    const node = createMathNode(mathOf('x^2'), 'x squared');
    expect(node.type.name).toBe('math');
    expect(node.attrs['spoken']).toBe('x squared');
    expect((node.attrs['xml'] as XmlElement).name).toBe('math');
    expect(mathDisplay(node.attrs['xml'] as XmlElement)).toBe('inline');
    expect(mathDisplay({ ...mathOf('x'), attributes: { display: 'block' } })).toBe('block');
  });
});
