/**
 * MathML that the XSD rejects and the check in the app once let through (ADR 0015, supplement of
 * 2026-12-25; measured by packages/conformance/src/xsd-parity.test.ts).
 */
import { describe, expect, it } from 'vitest';
import { checkSerializable, parseItem } from '../../src';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const M = 'http://www.w3.org/1998/Math/MathML';
const found = (body: string, extra = ''): string[] =>
  checkSerializable(
    parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en">${extra}<qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
    ),
  ).map((p) => p.messageKey.replace('validation.XSD.', ''));
const math = (inner: string, attrs = ''): string[] =>
  found(`<p><math xmlns="${M}"${attrs}>${inner}</math></p>`);

describe('[asi-3.0.1:qti-item-body] MathML 3 inside the item body', () => {
  it('accepts ordinary formulas, semantics with annotations among them', () => {
    expect(
      math(
        '<semantics><mrow><msup><mi>x</mi><mn>2</mn></msup><mfrac><mn>1</mn><mn>2</mn></mfrac><mtable><mtr><mtd><mi>a</mi></mtd></mtr></mtable></mrow><annotation encoding="x">x^2</annotation><annotation-xml encoding="y"><anything>free</anything></annotation-xml></semantics>',
        ' display="block"',
      ),
    ).toEqual([]);
  });

  it.each([
    ['a script without its two parts', '<msup><mi>x</mi></msup>', 'incomplete-content'],
    [
      'a third part of a fraction',
      '<mfrac><mn>1</mn><mn>2</mn><mn>3</mn></mfrac>',
      'unexpected-child',
    ],
    ['text in a row', '<mrow>stray</mrow>', 'unexpected-text'],
    ['an element in a number', '<mn><mi>x</mi></mn>', 'unexpected-child'],
    ['an element MathML does not have', '<mwhat/>', 'unexpected-child'],
    ['a QTI element in a formula', `<mrow><p xmlns="${NS}">x</p></mrow>`, 'unexpected-child'],
    ['a cell outside a row', '<mtable><mtd/></mtable>', 'unexpected-child'],
  ])('rejects %s', (_what, inner, variant) => {
    expect(math(inner)).toEqual([variant]);
  });

  it('rejects a display value MathML does not have', () => {
    expect(math('<mi>x</mi>', ' display="%% 1"')).toEqual(['invalid-enum-value']);
  });
});
