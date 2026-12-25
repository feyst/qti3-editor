import { describe, expect, it } from 'vitest';
import { convertPackage } from '../src';

const NS = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const CP = 'http://www.imsglobal.org/xsd/imscp_v1p1';

/** An item whose integer outcome N gets a decimal from a rule: on its own N becomes a float. */
const ITEM = `<assessmentItem xmlns="${NS}" identifier="i1" title="t" adaptive="false" timeDependent="false"><outcomeDeclaration identifier="N" cardinality="single" baseType="integer"/><itemBody><p>x</p></itemBody><responseProcessing><setOutcomeValue identifier="N"><baseValue baseType="float">1.5</baseValue></setOutcomeValue></responseProcessing></assessmentItem>`;

const test = (rules: string, baseType = 'integer') =>
  `<assessmentTest xmlns="${NS}" identifier="t" title="t"><outcomeDeclaration identifier="TOTAL" cardinality="single" baseType="${baseType}"/><testPart identifier="p" navigationMode="linear" submissionMode="individual"><assessmentSection identifier="s" title="s" visible="true"><assessmentItemRef identifier="ref1" href="item.xml"/></assessmentSection></testPart><outcomeProcessing>${rules}</outcomeProcessing></assessmentTest>`;

const manifest = `<manifest xmlns="${CP}" identifier="m"><metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion></metadata><organizations/><resources><resource identifier="t" type="imsqti_test_xmlv2p2" href="test.xml"><file href="test.xml"/></resource><resource identifier="i1" type="imsqti_item_xmlv2p2" href="item.xml"><file href="item.xml"/></resource></resources></manifest>`;

function convert(testXml: string) {
  const enc = new TextEncoder();
  const r = convertPackage(
    new Map(
      Object.entries({ 'imsmanifest.xml': manifest, 'item.xml': ITEM, 'test.xml': testXml }).map(
        ([path, text]) => [path, enc.encode(text)],
      ),
    ),
  );
  const out = new TextDecoder().decode(r.files?.get('item.xml'));
  return {
    type: /<qti-outcome-declaration[^>]*base-type="(\w+)"/.exec(out)?.[1],
    codes: r.report.documents['item.xml']?.messages.map((m) => m.code) ?? [],
  };
}

const set = (e: string) => `<setOutcomeValue identifier="TOTAL">${e}</setOutcomeValue>`;
const sum = (e: string) => set(`<sum>${e}</sum>`);
const kept = { type: 'integer', codes: ['import.source-error'] };
const widened = { type: 'float', codes: ['import.base-type-changed'] };

describe('a test of the package that expects a whole number from an item', () => {
  it('[info§5.130] keeps the integer when the test filters its test variables on integer', () => {
    const r = convert(test(sum('<testVariables variableIdentifier="N" baseType="integer"/>')));
    expect(r).toEqual(kept);
  });

  it('[info§5.130] keeps the integer when the test adds it into a whole-number outcome', () => {
    expect(convert(test(sum('<variable identifier="ref1.N"/>')))).toEqual(kept);
    expect(convert(test(sum('<testVariables variableIdentifier="N"/>')))).toEqual(kept);
  });

  it('[info§5.130] keeps the integer when the test needs one as an operand', () => {
    const r = convert(
      test(
        set(
          '<integerDivide><variable identifier="ref1.N"/><baseValue baseType="integer">2</baseValue></integerDivide>',
        ),
      ),
    );
    expect(r).toEqual(kept);
  });

  it('[info§5.130] declares it a float when the test takes a decimal as well', () => {
    expect(convert(test(sum('<variable identifier="ref1.N"/>'), 'float'))).toEqual(widened);
    expect(convert(test(sum('<testVariables variableIdentifier="N"/>'), 'float'))).toEqual(widened);
    expect(convert(test(set('<numberCorrect/>')))).toEqual(widened);
  });
});
