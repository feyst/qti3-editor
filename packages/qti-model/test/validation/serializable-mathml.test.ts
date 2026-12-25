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

// Spec review of 2026-12-25: each answer is that of libxml2 and Xerces (JDK) against the MathML 3 XSD.
describe('[asi-3.0.1:qti-item-body] MathML 3: where an element may stand and what it holds', () => {
  it.each([
    [
      'an annotation outside semantics',
      '<mrow><annotation>t</annotation></mrow>',
      'unexpected-child',
    ],
    [
      'semantics without an expression',
      '<semantics><annotation>t</annotation></semantics>',
      'unexpected-child',
    ],
    [
      'two expressions in semantics',
      '<semantics><mi>x</mi><mi>y</mi></semantics>',
      'unexpected-child',
    ],
    [
      'MathML in an annotation',
      '<semantics><mi>x</mi><annotation><mi>y</mi></annotation></semantics>',
      'unexpected-child',
    ],
    [
      'an empty annotation-xml',
      '<semantics><mi>x</mi><annotation-xml/></semantics>',
      'incomplete-content',
    ],
    [
      'text in annotation-xml',
      '<semantics><mi>x</mi><annotation-xml>t<mi>a</mi></annotation-xml></semantics>',
      'unexpected-text',
    ],
    ['an element in mspace', '<mspace><mi>x</mi></mspace>', 'unexpected-child'],
    ['none outside mmultiscripts', '<mrow><none/></mrow>', 'unexpected-child'],
    ['mprescripts outside mmultiscripts', '<mrow><mprescripts/></mrow>', 'unexpected-child'],
    ['a carry outside mscarries', '<mrow><mscarry><mn>1</mn></mscarry></mrow>', 'unexpected-child'],
    ['a bound variable outside apply', '<mrow><bvar><ci>x</ci></bvar></mrow>', 'unexpected-child'],
    ['math in math', '<mrow><math><mi>x</mi></math></mrow>', 'unexpected-child'],
    ['an empty labeled row', '<mtable><mlabeledtr/></mtable>', 'incomplete-content'],
    ['an empty apply', '<apply/>', 'incomplete-content'],
    ['a long division with one part', '<mlongdiv><mn>1</mn></mlongdiv>', 'incomplete-content'],
    ['text in a table cell', '<mtable><mtr><mtd>a</mtd></mtr></mtable>', 'unexpected-text'],
    ['text in an operator of apply', '<apply><plus>t</plus><ci>x</ci></apply>', 'unexpected-text'],
    [
      'a script without its partner',
      '<mmultiscripts><mi>x</mi><mi>a</mi></mmultiscripts>',
      'incomplete-content',
    ],
  ])('rejects %s', (_what, inner, variant) => {
    expect(math(inner)).toEqual([variant]);
  });

  it.each([
    ['bytes in cbytes', '<mrow><cbytes>AA==</cbytes></mrow>'],
    ['a matrix row in a row', '<mrow><matrixrow><cn>1</cn></matrixrow></mrow>'],
    [
      'scripts before and after',
      '<mmultiscripts><mi>x</mi><mi>a</mi><none/><mprescripts/><mi>b</mi><none/></mmultiscripts>',
    ],
    ['an apply', '<apply><plus/><ci>x</ci><cn>1</cn></apply>'],
    ['an empty math', ''],
  ])('accepts %s', (_what, inner) => {
    expect(math(inner)).toEqual([]);
  });
});
