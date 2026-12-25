/**
 * What was left of the invalid output of the practice corpus (docs/team/corpus2x-2026-12-25.md):
 * filled in or converted where there is one sensible reading, else left out with a sentence that
 * says what is wrong and what to do. Each case is a small document of our own after such a file.
 */
import { describe, expect, it } from 'vitest';
import { parseXml, type XmlElement } from '@qti3-editor/qti-model';
import { convertQti2, convertTestDocument, type ConvertResult } from '../src';
import { validateXsd } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const SCORE = `<outcomeDeclaration identifier="SCORE" cardinality="single" baseType="float"/>`;
const item = (body: string, rest = '', decl = SCORE) =>
  `<assessmentItem xmlns="${NS}" identifier="i" title="t" adaptive="false" timeDependent="false">${decl}<itemBody>${body}</itemBody>${rest}</assessmentItem>`;

const all = (el: XmlElement, name: string): XmlElement[] => [
  ...(el.name === name ? [el] : []),
  ...el.children.flatMap((c) => (c.kind === 'element' ? all(c, name) : [])),
];
const rootOf = (r: ConvertResult) => parseXml(r.output ?? '').root;
const plain = (r: ConvertResult) => r.report.messages.map((m) => m.plain ?? '').join('\n');
const valid = async (r: ConvertResult) => {
  const v = await validateXsd({ doc: r.output ?? '' }, 'asi-3.0.1');
  expect(v['doc']?.errors).toEqual([]);
};

describe('what has one sensible reading', () => {
  it('takes a link without a target as plain words', async () => {
    const r = convertQti2(item('<p>See <a name="n" title="T">the note</a>.</p>'));
    expect(all(rootOf(r), 'a')).toEqual([]);
    expect(all(rootOf(r), 'span')).toHaveLength(1);
    await valid(r);
  });

  it('fills in the shape that the number of coordinates says, and a media type by the file name', async () => {
    const r = convertQti2(
      item(
        `<graphicGapMatchInteraction responseIdentifier="R"><object data="m.png"/><gapImg identifier="g" matchMax="1"><object data="a.jpg" type="image/jpeg"/></gapImg><associableHotspot identifier="H" coords="0,0,9,9" matchMax="1"/><associableHotspot identifier="K" coords="5,5,3" matchMax="1"/></graphicGapMatchInteraction>`,
        '',
        `<responseDeclaration identifier="R" cardinality="multiple" baseType="directedPair"/>${SCORE}`,
      ),
    );
    expect(all(rootOf(r), 'qti-associable-hotspot').map((h) => h.attributes['shape'])).toEqual([
      'rect',
      'circle',
    ]);
    expect(all(rootOf(r), 'object')[0]?.attributes['type']).toBe('image/png');
    await valid(r);
  });

  it('moves a corner outside the picture to its edge', async () => {
    const r = convertQti2(
      item(
        `<hotspotInteraction responseIdentifier="R" maxChoices="1"><object data="m.png" type="image/png"/><hotspotChoice identifier="H" shape="poly" coords="49,8,54,66,162,99,181,29,101,-1"/></hotspotInteraction>`,
        '',
        `<responseDeclaration identifier="R" cardinality="single" baseType="identifier"/>${SCORE}`,
      ),
    );
    expect(all(rootOf(r), 'qti-hotspot-choice')[0]?.attributes['coords']).toBe(
      '49,8,54,66,162,99,181,29,101,0',
    );
    expect(plain(r)).toMatch(/outside the picture/);
    await valid(r);
  });

  it('keeps words written inside an answer box, after it', async () => {
    const r = convertQti2(
      item(
        '<p><textEntryInteraction responseIdentifier="R">cm</textEntryInteraction></p>',
        '',
        `<responseDeclaration identifier="R" cardinality="single" baseType="string"/>${SCORE}`,
      ),
    );
    expect(r.output).toMatch(/<qti-text-entry-interaction [^>]*\/>cm<\/p>/);
    await valid(r);
  });

  it('empties an answer box that holds only white space', async () => {
    const r = convertQti2(
      item(
        '<p><textEntryInteraction responseIdentifier="R">\n  </textEntryInteraction></p>',
        '',
        `<responseDeclaration identifier="R" cardinality="single" baseType="string"/>${SCORE}`,
      ),
    );
    await valid(r);
  });

  it('drops an empty default value and reads substring as case sensitive', async () => {
    const r = convertQti2(
      item(
        '<p>x</p>',
        `<responseProcessing><responseCondition><responseIf><substring><baseValue baseType="string">a</baseValue><baseValue baseType="string">b</baseValue></substring><setOutcomeValue identifier="SCORE"><baseValue baseType="float">1</baseValue></setOutcomeValue></responseIf></responseCondition></responseProcessing>`,
        `<outcomeDeclaration identifier="SCORE" cardinality="single" baseType="float"><defaultValue/></outcomeDeclaration>`,
      ),
    );
    expect(all(rootOf(r), 'qti-default-value')).toEqual([]);
    expect(all(rootOf(r), 'qti-substring')[0]?.attributes['case-sensitive']).toBe('true');
    await valid(r);
  });
});

describe('what cannot be filled in is left out, with what to do', () => {
  it('an embedded file without a source', async () => {
    const r = convertQti2(item('<p>a <object type="image/png">fallback</object></p>'));
    expect(all(rootOf(r), 'object')).toEqual([]);
    expect(r.output).toContain('fallback');
    expect(plain(r)).toMatch(/file.*no source.*Add it again/);
    await valid(r);
  });

  it('a link and a file with nothing in them', async () => {
    const r = convertQti2(
      item('<p>a<a name="n"/><object><param name="w" value="1" valuetype="DATA"/></object></p>'),
    );
    expect(all(rootOf(r), 'a')).toEqual([]);
    expect(all(rootOf(r), 'object')).toEqual([]);
    expect(plain(r)).toMatch(/file.*no source/);
    await valid(r);
  });

  it('a question on a picture without its picture, with a marker', async () => {
    const r = convertQti2(
      item(
        '<selectPointInteraction responseIdentifier="R" maxChoices="1"><prompt>Where?</prompt><object><param name="w" value="1" valuetype="DATA"/></object></selectPointInteraction>',
        '',
        `<responseDeclaration identifier="R" cardinality="single" baseType="point"/>${SCORE}`,
      ),
    );
    expect(r.output).toContain('import-marker');
    expect(plain(r)).toMatch(/has no picture.*Add it again/);
    await valid(r);
  });

  it.each([
    ['a rule without its pattern', '<patternMatch><variable identifier="SCORE"/></patternMatch>'],
    ['a function QTI 3 does not have', '<mapTolResponse identifier="R"/>'],
  ])('the scoring with %s', async (_, expression) => {
    const r = convertQti2(
      item(
        '<p>x</p>',
        `<responseProcessing><responseCondition><responseIf>${expression}<setOutcomeValue identifier="SCORE"><baseValue baseType="float">1</baseValue></setOutcomeValue></responseIf></responseCondition></responseProcessing>`,
      ),
    );
    expect(all(rootOf(r), 'qti-response-processing')).toEqual([]);
    expect(plain(r)).toMatch(/scoring rule.*left out.*Check the score/);
    await valid(r);
  });

  it('a jump without destination, and a test reference that names no file', async () => {
    const r = convertTestDocument(
      `<assessmentTest xmlns="${NS}" identifier="t" title="t"><testPart identifier="p" navigationMode="linear" submissionMode="individual"><assessmentSection identifier="s" title="s" visible="true"><assessmentItemRef identifier="a" href="http://x/t.rdf#i1|http://x/t.rdf#i2|"><branchRule><baseValue baseType="boolean">true</baseValue></branchRule></assessmentItemRef></assessmentSection></testPart></assessmentTest>`,
      'test',
    );
    expect(all(rootOf(r), 'qti-branch-rule')).toEqual([]);
    expect(plain(r)).toMatch(/jump.*left out/);
    expect(plain(r)).toMatch(/points to a file.*Add the question again/);
    await valid(r);
  });
});
