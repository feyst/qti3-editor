/**
 * Attributes of MathML 3 inside a QTI file, against the MathML 3 XSD that the ASI XSD imports
 * (info§4.1). The answers follow libxml2.
 */
import { describe, expect, it } from 'vitest';
import { checkSerializable, parseItem } from '../../src';
import { MATHML_TYPES } from '../../src/generated/mathml';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const M = 'http://www.w3.org/1998/Math/MathML';
const found = (inner: string, attrs = ''): string[] =>
  checkSerializable(
    parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p><math xmlns="${M}" xmlns:o="urn:other"${attrs}>${inner}</math></p></qti-item-body></qti-assessment-item>`,
    ),
  ).map((p) => p.messageKey.replace('validation.XSD.', ''));

describe('[asi-3.0.1:qti-item-body] MathML 3 attributes', () => {
  it('has tables whose patterns all read as JavaScript', () => {
    for (const type of MATHML_TYPES)
      if (type.kind === 'pattern')
        for (const p of type.patterns) expect(() => new RegExp(`^(?:${p})$`, 'u')).not.toThrow();
  });

  it.each([
    ['token attributes', '<mi mathvariant="bold" mathsize="1.2em" mathcolor="#f00">x</mi>'],
    ['a named size', '<mi mathsize="big">x</mi>'],
    ['spaces around a token value', '<mi mathvariant=" bold ">x</mi>'],
    ['operator spacing', '<mo lspace="thinmathspace" rspace="0em" stretchy="false">+</mo>'],
    [
      'table attributes',
      '<mtable columnalign="left right" columnwidth="auto 2em fit" framespacing="1em 2em" rowlines="none"><mtr><mtd columnspan="2"><mn>1</mn></mtd></mtr></mtable>',
    ],
    ['line thickness', '<mfrac linethickness="0" bevelled="true"><mn>1</mn><mn>2</mn></mfrac>'],
    [
      'the common attributes',
      '<mrow id="r1" class="a b" style="color:red" href="x.xml"><mn>1</mn></mrow>',
    ],
    ['an empty class, as libxml2 does', '<mi class="">x</mi>'],
    ['attributes of another namespace', '<mi o:mark="1" xml:lang="en">x</mi>'],
    [
      'MathML in annotation-xml',
      '<semantics><mi>x</mi><annotation-xml encoding="MathML-Content"><ci>x</ci></annotation-xml></semantics>',
    ],
  ])('accepts %s', (_what, inner) => {
    expect(found(inner)).toEqual([]);
  });

  it.each([
    [
      'a length past the largest unsignedLong',
      '<mstyle length="18446744073709551616"><mi>x</mi></mstyle>',
      'invalid-integer',
    ],
    ['an unknown attribute', '<mi foo="1">x</mi>', 'unknown-attribute'],
    ['a data attribute', '<mi data-mjx-texclass="ORD">x</mi>', 'unknown-attribute'],
    ['an unknown mathvariant', '<mi mathvariant="heavy">x</mi>', 'invalid-enum-value'],
    ['a size without a number', '<mi mathsize="huge">x</mi>', 'invalid-enum-value'],
    ['a colour that is none', '<mi mathcolor="reddish">x</mi>', 'invalid-pattern'],
    ['a boolean that is none', '<mo stretchy="yes">+</mo>', 'invalid-enum-value'],
    ['a span that is zero', '<mtable><mtr><mtd columnspan="0"/></mtr></mtable>', 'invalid-integer'],
    ['one bad item in a list', '<mtable columnalign="left middle"/>', 'invalid-enum-value'],
    ['an empty list', '<mtable columnalign=""/>', 'invalid-enum-value'],
    ['an id that is no name', '<mi id="1">x</mi>', 'invalid-identifier'],
    ['an id used twice', '<mi id="a">x</mi><mi id="a">y</mi>', 'duplicate-id'],
    [
      'a bad attribute in annotation-xml',
      '<semantics><mi>x</mi><annotation-xml><ci foo="1">x</ci></annotation-xml></semantics>',
      'unknown-attribute',
    ],
    ['maction without its type', '<maction><mi>x</mi></maction>', 'missing-attribute'],
  ])('rejects %s', (_what, inner, variant) => {
    expect(found(inner)).toEqual([variant]);
  });

  it('checks the attributes of math itself', () => {
    expect(found('<mi>x</mi>', ' display="block" overflow="scroll" altimg-valign="-2px"')).toEqual(
      [],
    );
    expect(found('<mi>x</mi>', ' overflow="hide"')).toEqual(['invalid-enum-value']);
  });
});
