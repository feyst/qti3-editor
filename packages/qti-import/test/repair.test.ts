/**
 * Invalid 2.x sources the practice corpus showed (docs/team/corpus2x-2026-12-25.md, groups B3 to
 * B6): the converter puts right what has one sure meaning, reports it, and the output is XSD-valid.
 * Each case is a small document of our own after a file of that corpus.
 */
import { describe, expect, it } from 'vitest';
import { parseXml, type XmlElement } from '@qti3-editor/qti-model';
import { convertQti2, convertTestDocument, type ImportReport } from '../src';
import { validateXsd } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const DECL = `<responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier"/>`;
const CHOICE = `<choiceInteraction responseIdentifier="RESPONSE" shuffle="false" maxChoices="1"><simpleChoice identifier="A">a</simpleChoice></choiceInteraction>`;
const item = (
  body: string,
  {
    decl = DECL,
    rp = '',
    attrs = 'identifier="i" title="t" adaptive="false" timeDependent="false"',
  } = {},
) =>
  `<assessmentItem xmlns="${NS}" ${attrs}>${decl}<itemBody>${body}</itemBody>${rp}</assessmentItem>`;

const all = (el: XmlElement, name: string): XmlElement[] => [
  ...(el.name === name ? [el] : []),
  ...el.children.flatMap((c) => (c.kind === 'element' ? all(c, name) : [])),
];
const textOf = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'element' ? textOf(c) : c.kind === 'text' ? c.value : ''))
    .join('');
const rootOf = (output: string | null) => parseXml(output ?? '').root;
const codes = (r: ImportReport) => r.messages.map((m) => m.code);
const valid = async (output: string | null) => {
  const r = await validateXsd({ doc: output ?? '' }, 'asi-3.0.1');
  expect(r['doc']?.errors).toEqual([]);
};

describe('required attributes the source left out (B3)', () => {
  it('fills in what has a safe value, and says so', async () => {
    // openolat test_non_conform_missing_identifiers; pie-qti to-pie fixtures
    const r = convertQti2(
      item(
        `<p><img src="a.png"/></p><gapMatchInteraction responseIdentifier="RESPONSE" shuffle="false"><gapText>x</gapText><blockquote><p><gap identifier="G"/></p></blockquote></gapMatchInteraction>${CHOICE.replace(' identifier="A"', '')}`,
        { attrs: '' },
      ),
    );
    const root = rootOf(r.output);
    expect(root.attributes).toMatchObject({
      adaptive: 'false',
      'time-dependent': 'false',
    });
    expect(root.attributes['identifier']).toBeTruthy();
    expect(root.attributes['title']).toBeTruthy();
    expect(all(root, 'img')[0]?.attributes['alt']).toBe('');
    expect(all(root, 'qti-gap-text')[0]?.attributes['match-max']).toBe('1');
    expect(all(root, 'qti-gap-text')[0]?.attributes['identifier']).toBeTruthy();
    expect(all(root, 'qti-simple-choice')[0]?.attributes['identifier']).toBeTruthy();
    expect(codes(r.report)).toContain('import.required-attribute-written');
    expect(codes(r.report)).toContain('import.picture-object');
    await valid(r.output);
  });

  it('gives a test part its modes', async () => {
    const r = convertTestDocument(
      `<assessmentTest xmlns="${NS}" identifier="t" title="t"><testPart><assessmentSection identifier="s" title="s" visible="true"><assessmentItemRef identifier="a" href="a.xml"/></assessmentSection></testPart></assessmentTest>`,
      'test',
    );
    const part = all(rootOf(r.output), 'qti-test-part')[0];
    expect(part?.attributes).toMatchObject({
      'navigation-mode': 'nonlinear',
      'submission-mode': 'individual',
    });
    await valid(r.output);
  });
});

describe('parts in the wrong order or place (B4)', () => {
  it('puts declarations, processing and feedback in order', async () => {
    // pie-qti template and modalFeedback fixtures, tao is_responded
    const r = convertQti2(
      `<assessmentItem xmlns="${NS}" identifier="i" title="t" adaptive="false" timeDependent="false"><templateDeclaration identifier="N" cardinality="single" baseType="integer"/><outcomeDeclaration identifier="FB" cardinality="single" baseType="identifier"/><responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier"><correctResponse><value>A</value></correctResponse><defaultValue><value>A</value></defaultValue></responseDeclaration><itemBody>${CHOICE}</itemBody><modalFeedback outcomeIdentifier="FB" identifier="x" showHide="show">y</modalFeedback><responseProcessing/></assessmentItem>`,
    );
    expect(codes(r.report)).toContain('import.structure-fixed');
    await valid(r.output);
  });

  it('runs a condition with only an else as plain rules', async () => {
    // pie-qti mapping_bounds_upperLower
    const r = convertQti2(
      item(CHOICE, {
        decl: `${DECL}<outcomeDeclaration identifier="SCORE" cardinality="single" baseType="float"/>`,
        rp: `<responseProcessing><responseCondition><responseElse><setOutcomeValue identifier="SCORE"><baseValue baseType="float">1</baseValue></setOutcomeValue></responseElse></responseCondition></responseProcessing>`,
      }),
    );
    const rp = all(rootOf(r.output), 'qti-response-processing')[0] as XmlElement;
    expect(all(rp, 'qti-response-condition')).toEqual([]);
    expect(all(rp, 'qti-set-outcome-value')).toHaveLength(1);
    await valid(r.output);
  });

  it('puts loose text in a block, and reads elements without a namespace', async () => {
    // openolat onyx Auswahlaufgabe and extended-text files
    const r = convertQti2(
      item(
        `Name the capital! <span>Now.</span><p xmlns=""><font size="2">Think.</font> <a>here</a></p>${CHOICE}`,
      ),
    );
    const body = all(rootOf(r.output), 'qti-item-body')[0] as XmlElement;
    expect(textOf(body)).toContain('Name the capital! Now.Think. here');
    expect(all(body, 'font')).toEqual([]);
    expect(codes(r.report)).toContain('import.formatting-dropped');
    expect(codes(r.report)).not.toContain('import.foreign-kept');
    await valid(r.output);
  });

  it('gives an empty item body a block', async () => {
    const r = convertQti2(item('', { decl: '' }));
    await valid(r.output);
  });
});

describe('MathML written half with its prefix (B6)', () => {
  it('reads unprefixed elements inside a formula as MathML', async () => {
    // tao math2.xml: <m:math> with <semantics> and <mtable> in the default (QTI) namespace
    const r = convertQti2(
      `<assessmentItem xmlns="${NS}" xmlns:m="http://www.w3.org/1998/Math/MathML" identifier="i" title="t" adaptive="false" timeDependent="false"><itemBody><m:math><semantics><mrow><mi>x</mi></mrow><annotation encoding="TeX">x</annotation></semantics></m:math></itemBody></assessmentItem>`,
    );
    expect(r.output).toContain('<m:semantics><m:mrow><m:mi>x</m:mi></m:mrow>');
    expect(codes(r.report)).toContain('import.structure-fixed');
    await valid(r.output);
  });
});

describe('fixed values written another way (B5)', () => {
  it('takes the value meant, or leaves the setting out', async () => {
    // tao linear_assessmenttest_during; instructure choice.xml; pie orientation-grid, upper-bound
    const r = convertQti2(
      item(CHOICE.replace('shuffle="false"', 'shuffle="FALSE" orientation="grid"'), {
        decl: `<responseDeclaration identifier="RESPONSE" cardinality="SINGLE" baseType="Identifier"><mapping upperBound="Max:3" defaultValue="0"><mapEntry mapKey="A" mappedValue="1"/></mapping></responseDeclaration>`,
      }),
    );
    const root = rootOf(r.output);
    expect(all(root, 'qti-response-declaration')[0]?.attributes).toMatchObject({
      cardinality: 'single',
      'base-type': 'identifier',
    });
    expect(all(root, 'qti-choice-interaction')[0]?.attributes['shuffle']).toBe('false');
    expect(all(root, 'qti-choice-interaction')[0]?.attributes['orientation']).toBeUndefined();
    expect(all(root, 'qti-mapping')[0]?.attributes['upper-bound']).toBeUndefined();
    await valid(r.output);
  });
});

describe('a portable custom interaction outside a custom interaction (B6)', () => {
  it('becomes a marker', async () => {
    // tao pic/sample1 and qti2_pci_expected
    const r = convertQti2(
      item(
        `<portableCustomInteraction xmlns="http://www.imsglobal.org/xsd/portableCustomInteraction" customInteractionTypeIdentifier="x"/>`,
        { decl: '' },
      ),
    );
    expect(codes(r.report)).toContain('import.element-not-converted');
    expect(r.output).toContain('import-marker');
    await valid(r.output);
  });
});
