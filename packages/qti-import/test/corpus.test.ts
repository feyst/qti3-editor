/**
 * Failures the practice corpus of QTI 2.x packages showed (docs/team/corpus2x-2026-12-25.md, groups
 * A1 to A4, B1 and B2). Each case is a small document of our own after a file of that corpus, which
 * is named in the test; the output must be XSD-valid.
 */
import { describe, expect, it } from 'vitest';
import { parseXml, type XmlElement } from '@qti3-editor/qti-model';
import { convertManifest, convertQti2, convertTestDocument, type ImportReport } from '../src';
import { validateXsd } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqti_v2p1';

const item = (body: string, declarations = '', identifier = 'i', rp = '') =>
  `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="${NS}" identifier="${identifier}" title="t" adaptive="false" timeDependent="false">
${declarations}<itemBody>${body}</itemBody>${rp}
</assessmentItem>`;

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
const valid = async (output: string | null, schema: 'asi-3.0.1' | 'cp-3.0.1' = 'asi-3.0.1') => {
  const r = await validateXsd({ doc: output ?? '' }, schema);
  expect(r['doc']?.errors).toEqual([]);
};

describe('identifiers that are free strings in 2.x (A1, B1; info§7.16)', () => {
  // tao-likert (000000004), corespring 660295 (choices 1 to 4)
  const decl = `<responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier"><correctResponse><value>1</value></correctResponse><mapping defaultValue="0"><mapEntry mapKey="1" mappedValue="1"/><mapEntry mapKey="2 b" mappedValue="0"/></mapping></responseDeclaration>
<outcomeDeclaration identifier="SCORE" cardinality="single" baseType="float"/>
`;
  const body = `<choiceInteraction responseIdentifier="RESPONSE" shuffle="false" maxChoices="1"><simpleChoice identifier="1">a</simpleChoice><simpleChoice identifier="2 b">b</simpleChoice><simpleChoice identifier="id_1">c</simpleChoice></choiceInteraction>`;
  const rp = `<responseProcessing><responseCondition><responseIf><match><variable identifier="RESPONSE"/><baseValue baseType="identifier">1</baseValue></match><setOutcomeValue identifier="SCORE"><baseValue baseType="float">1</baseValue></setOutcomeValue></responseIf></responseCondition></responseProcessing>`;

  it('renames the item and its choices, with every value that names them', async () => {
    const r = convertQti2(item(body, decl, '000000004', rp));
    const root = rootOf(r.output);
    expect(root.attributes['identifier']).toBe('id_000000004');
    const choices = all(root, 'qti-simple-choice').map((c) => c.attributes['identifier']);
    // "id_1" was taken already.
    expect(choices).toEqual(['id_1_2', 'id_2_b', 'id_1']);
    expect(textOf(all(root, 'qti-correct-response')[0] as XmlElement)).toBe('id_1_2');
    expect(all(root, 'qti-map-entry').map((e) => e.attributes['map-key'])).toEqual([
      'id_1_2',
      'id_2_b',
    ]);
    expect(textOf(all(root, 'qti-base-value')[0] as XmlElement)).toBe('id_1_2');
    expect(codes(r.report)).toContain('import.identifier-renamed');
    await valid(r.output);
  });

  it('renames both halves of a pair', async () => {
    const r = convertQti2(
      item(
        `<matchInteraction responseIdentifier="RESPONSE" shuffle="false" maxAssociations="1"><simpleMatchSet><simpleAssociableChoice identifier="1" matchMax="1">a</simpleAssociableChoice></simpleMatchSet><simpleMatchSet><simpleAssociableChoice identifier="2" matchMax="1">b</simpleAssociableChoice></simpleMatchSet></matchInteraction>`,
        `<responseDeclaration identifier="RESPONSE" cardinality="multiple" baseType="directedPair"><correctResponse><value>1 2</value></correctResponse></responseDeclaration>\n`,
      ),
    );
    expect(textOf(all(rootOf(r.output), 'qti-correct-response')[0] as XmlElement)).toBe(
      'id_1 id_2',
    );
    await valid(r.output);
  });

  it('renames the references of a test to an item, also in a dotted variable name', async () => {
    // pyslet basic/assessment.xml
    const r = convertTestDocument(
      `<?xml version="1.0" encoding="UTF-8"?>
<assessmentTest xmlns="${NS}" identifier="http://example.org/test" title="t"><outcomeDeclaration identifier="SCORE" cardinality="single" baseType="float"/><testPart identifier="1" navigationMode="linear" submissionMode="individual"><assessmentSection identifier="s" title="s" visible="true"><assessmentItemRef identifier="001" href="a.xml"/></assessmentSection></testPart><outcomeProcessing><setOutcomeValue identifier="SCORE"><variable identifier="001.SCORE"/></setOutcomeValue></outcomeProcessing></assessmentTest>`,
      'test',
    );
    const root = rootOf(r.output);
    expect(root.attributes['identifier']).toBe('http___example.org_test');
    expect(all(root, 'qti-assessment-item-ref')[0]?.attributes['identifier']).toBe('id_001');
    expect(all(root, 'qti-variable')[0]?.attributes['identifier']).toBe('id_001.SCORE');
    await valid(r.output);
  });

  it('renames each half of item.variable on its own, as the item itself does', async () => {
    const r = convertTestDocument(
      `<?xml version="1.0" encoding="UTF-8"?>
<assessmentTest xmlns="${NS}" identifier="t" title="t"><outcomeDeclaration identifier="SCORE" cardinality="single" baseType="float"/><testPart identifier="p" navigationMode="linear" submissionMode="individual"><assessmentSection identifier="id_001" title="s" visible="true"><assessmentItemRef identifier="001" href="a.xml"/><assessmentItemRef identifier="ref" href="b.xml"/></assessmentSection></testPart><outcomeProcessing><setOutcomeValue identifier="SCORE"><sum><variable identifier="001.SCORE"/><variable identifier="ref.1SCORE"/></sum></setOutcomeValue></outcomeProcessing></assessmentTest>`,
      'test',
    );
    const root = rootOf(r.output);
    // "id_001" is the section already.
    expect(all(root, 'qti-assessment-item-ref')[0]?.attributes['identifier']).toBe('id_001_2');
    expect(all(root, 'qti-variable').map((v) => v.attributes['identifier'])).toEqual([
      'id_001_2.SCORE',
      'ref.id_1SCORE',
    ]);
    await valid(r.output);
  });

  it('warns when the identifier of the item itself changes, and only then', () => {
    const level = (xml: string) =>
      convertQti2(xml).report.messages.find((m) => m.code === 'import.identifier-renamed')?.level;
    expect(level(item('<p>x</p>', '', '000000004'))).toBe('warning');
    expect(level(item(body, decl))).toBe('info');
  });

  it('leaves a document with valid identifiers alone', () => {
    const r = convertQti2(item('<p>x</p>'));
    expect(codes(r.report)).not.toContain('import.identifier-renamed');
  });
});

describe('a purpose of its own for a rubric block (A2; info§5.120)', () => {
  // corespring custom-scoring (use="context"), tao MathML (a sentence)
  it('is written as an extension value; a known value in another case is that value', async () => {
    const block = (use: string) =>
      `<rubricBlock view="candidate" use="${use}"><p>x</p></rubricBlock>`;
    const r = convertQti2(
      item(block('context') + block('Read this first!') + block('Instructions')),
    );
    expect(all(rootOf(r.output), 'qti-rubric-block').map((b) => b.attributes['use'])).toEqual([
      'ext:context',
      'ext:Read_this_first_',
      'instructions',
    ]);
    expect(codes(r.report)).toContain('import.value-replaced');
    await valid(r.output);
  });
});

describe('an empty purpose of a rubric block (A2; info§5.120)', () => {
  it('counts as none: it is derived and reported', async () => {
    const r = convertQti2(item(`<rubricBlock view="candidate" use=" "><p>x</p></rubricBlock>`));
    expect(all(rootOf(r.output), 'qti-rubric-block')[0]?.attributes['use']).toBe('instructions');
    expect(codes(r.report)).toContain('import.required-attribute-written');
    await valid(r.output);
  });
});

describe('a table with its foot before its body (A3)', () => {
  // tao-qti-sdk custom/items/table.xml
  it('gets thead, tbody, tfoot in that order', async () => {
    const r = convertQti2(
      item(
        `<table><caption>c</caption><thead><tr><th>h</th></tr></thead><tfoot><tr><td>f</td></tr></tfoot><tbody><tr><td>b</td></tr></tbody></table>`,
      ),
    );
    const table = all(rootOf(r.output), 'table')[0];
    expect(table?.children.flatMap((c) => (c.kind === 'element' ? [c.name] : []))).toEqual([
      'caption',
      'thead',
      'tbody',
      'tfoot',
    ]);
    await valid(r.output);
  });
});

describe('an information control with bare text (A4)', () => {
  // tao-qti-sdk custom/items/infocontrol.xml
  it('keeps the text in a block inside the details', async () => {
    const r = convertQti2(item(`<infoControl title="Hint">Think of <em>water</em>.</infoControl>`));
    const details = all(rootOf(r.output), 'details')[0] as XmlElement;
    expect(textOf(details)).toBe('HintThink of water.');
    await valid(r.output);
  });
});

describe('a packing list without identifier (B2; cp 3.0.1 manifest)', () => {
  // openolat ExportItems_pool_metadata.zip
  it('gets one', async () => {
    const r = convertManifest(
      `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="http://www.imsglobal.org/xsd/imscp_v1p1"><metadata><schema>QTIv2.1 Package</schema><schemaversion>1.0.0</schemaversion></metadata><organizations/><resources><resource identifier="manifest-1" type="imsqti_item_xmlv2p1" href="a.xml"><file href="a.xml"/></resource></resources></manifest>`,
    );
    const identifier = rootOf(r.output).attributes['identifier'];
    expect(identifier).toBeTruthy();
    expect(identifier).not.toBe('manifest-1');
    expect(codes(r.report)).toContain('import.manifest-fixed');
    await valid(r.output, 'cp-3.0.1');
  });

  it('gets one that no other identifier of the packing list has', () => {
    const r = convertManifest(
      `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="http://www.imsglobal.org/xsd/imscp_v1p1"><metadata><schema>QTIv2.1 Package</schema><schemaversion>1.0.0</schemaversion></metadata><organizations><organization identifier="qti3-manifest"/></organizations><resources><resource identifier="a" type="imsqti_item_xmlv2p1" href="a.xml"><file href="a.xml"/></resource></resources></manifest>`,
    );
    expect(rootOf(r.output).attributes['identifier']).toBe('qti3-manifest-2');
  });
});
