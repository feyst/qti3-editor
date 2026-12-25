// What the practice corpus of QTI 2.x showed (docs/team/corpus2x-2026-12-25.md, groups C, D1, D4, E).
import { describe, expect, it } from 'vitest';
import { checkSerializable, parseDocument } from '@qti3-editor/qti-model';
import { convertPackage, convertQti2 } from '../src';
import { validateXsd } from './helpers';

const CP = 'http://www.imsglobal.org/xsd/imscp_v1p1';
const APIP_CP = 'http://www.imsglobal.org/xsd/apip/apipv1p0/imscp_v1p1';
const ASI = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const APIP_ASI = 'http://www.imsglobal.org/xsd/apip/apipv1p0/qtiitem/imsqti_v2p2';
const item = (id: string, ns = ASI, text = 'Yes'): string =>
  `<?xml version="1.0" encoding="UTF-8"?><assessmentItem xmlns="${ns}" identifier="${id}" title="t" adaptive="false" timeDependent="false"><itemBody><p>${text}</p></itemBody></assessmentItem>`;
const manifest = (resources: string, ns = CP, meta = ''): string =>
  `<?xml version="1.0" encoding="UTF-8"?><manifest xmlns="${ns}" identifier="M1"><metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion>${meta}</metadata><organizations/><resources>${resources}</resources></manifest>`;
const enc = new TextEncoder();
const dec = new TextDecoder();
const pack = (files: Record<string, string | Uint8Array>) =>
  convertPackage(
    new Map(Object.entries(files).map(([p, x]) => [p, typeof x === 'string' ? enc.encode(x) : x])),
  );
const read = (r: ReturnType<typeof pack>, path: string): string =>
  dec.decode(r.files?.get(path) ?? new Uint8Array());
const errorsOf = async (xml: string, schema: 'asi-3.0.1' | 'cp-3.0.1') =>
  (await validateXsd({ 'a.xml': xml }, schema))['a.xml']?.errors;

describe('corpus: documents the packing list does not name as a resource of their own (C)', () => {
  const resources = `<resource identifier="R1" type="imsqti_item_xmlv2p2" href="a.xml"><file href="a.xml"/><file href="extra/b.xml"/></resource>`;

  it('are converted too, and say so', async () => {
    const r = pack({
      'imsmanifest.xml': manifest(resources),
      'a.xml': item('a'),
      'extra/b.xml': item('b'),
      'loose.xml': item('c'),
      'page.xml': `<div xmlns="${ASI}">web content</div>`,
    });
    for (const path of ['extra/b.xml', 'loose.xml']) {
      expect(await errorsOf(read(r, path), 'asi-3.0.1')).toEqual([]);
      expect(r.report.documents[path]?.messages.map((m) => m.code)).toContain(
        'import.unlisted-converted',
      );
    }
    expect(read(r, 'page.xml')).toContain(ASI);
  });

  it('[cp-3.0.1] a resource of type imsqti_assessment is a test', () => {
    const r = pack({
      'imsmanifest.xml': manifest(
        `<resource identifier="T" type="imsqti_assessment_xmlv2p1" href="t.xml"><file href="t.xml"/></resource>`,
      ),
      't.xml': `<assessmentTest xmlns="${ASI}" identifier="t" title="t"><testPart identifier="p" navigationMode="linear" submissionMode="individual"><assessmentSection identifier="s" title="s" visible="true"/></testPart></assessmentTest>`,
    });
    expect(read(r, 't.xml')).toContain('<qti-assessment-test');
    expect(read(r, 'imsmanifest.xml')).toContain('type="imsqti_test_xmlv3p0"');
  });
});

describe('corpus: the APIP profile of QTI 2.x (D1)', () => {
  it('[ADR 0063] a loose APIP item is read as QTI 2.2', async () => {
    const r = convertQti2(item('a', APIP_ASI));
    expect(r.report.version).toBe('2.2');
    expect(await errorsOf(r.output ?? '', 'asi-3.0.1')).toEqual([]);
  });

  it('an APIP package is converted', async () => {
    const r = pack({
      'imsmanifest.xml': manifest(
        `<resource identifier="R1" type="imsqti_apipitem_xmlv2p2" href="a.xml"><file href="a.xml"/><dependency identifierref="S"/></resource><resource identifier="S" type="associatedcontent/apip_xmlv1p0/learning-application-resource" href="s.mp3"><file href="s.mp3"/></resource>`,
        APIP_CP,
      ),
      'a.xml': item('a', APIP_ASI),
      's.mp3': 'sound',
    });
    expect(read(r, 'a.xml')).toContain('<qti-assessment-item');
    expect(await errorsOf(read(r, 'imsmanifest.xml'), 'cp-3.0.1')).toEqual([]);
  });
});

describe('corpus: the encoding of the XML declaration (D4)', () => {
  it('[XML 1.0 §4.3.3] an ISO-8859-1 document keeps its letters', () => {
    const latin1 = Uint8Array.from(
      item('a', ASI, 'Café in Zürich').replace('UTF-8', 'ISO-8859-1'),
      (c) => c.charCodeAt(0),
    );
    const r = pack({
      'imsmanifest.xml': manifest(
        `<resource identifier="R1" type="imsqti_item_xmlv2p2" href="a.xml"><file href="a.xml"/></resource>`,
      ),
      'a.xml': latin1,
    });
    expect(read(r, 'a.xml')).toContain('Café in Zürich');
    expect(read(r, 'a.xml')).toContain('encoding="UTF-8"');
  });
});

describe('corpus: a value of the metadata that QTI 3.0 does not have', () => {
  it('[cp-3.0.1] is left out with a message, so the packing list stays valid', async () => {
    const r = pack({
      'imsmanifest.xml': manifest(
        `<resource identifier="R1" type="imsqti_item_xmlv2p2" href="a.xml"><metadata><qtim:qtiMetadata xmlns:qtim="http://www.imsglobal.org/xsd/imsqti_metadata_v2p2"><qtim:interactionType>choiceInteraction</qtim:interactionType><qtim:interactionType>endInteraction</qtim:interactionType></qtim:qtiMetadata></metadata><file href="a.xml"/></resource>`,
      ),
      'a.xml': item('a'),
    });
    expect(await errorsOf(read(r, 'imsmanifest.xml'), 'cp-3.0.1')).toEqual([]);
    expect(read(r, 'imsmanifest.xml')).toContain('choiceInteraction');
    expect(r.report.manifest.messages.map((m) => m.was)).toContain('endInteraction');
  });
});

describe('corpus: invalid output is never silent', () => {
  const bad = (body: string) =>
    `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" adaptive="false" time-dependent="false"><qti-response-declaration identifier="R" cardinality="single" base-type="string"/><qti-item-body>${body}</qti-item-body></qti-assessment-item>`;
  const hotspot = (coords: string) =>
    `<qti-hotspot-interaction response-identifier="R" max-choices="1"><img src="a.png" alt="a"/><qti-hotspot-choice identifier="h" shape="poly" coords="${coords}"/></qti-hotspot-interaction>`;
  const rubric = (use: string) =>
    `<qti-rubric-block use="${use}" view="candidate"><qti-content-body><p>x</p></qti-content-body></qti-rubric-block>`;

  // What the check of the app reports and the XSD rejects, case by case.
  it.each([
    ['a pattern of the XSD', hotspot('49,8,54,66,-1')],
    ['a use outside the vocabulary', rubric('stimulus')],
    ['two fragments in a URI', '<p><a href="a#b#c">x</a></p>'],
    [
      'white space in an element that must be empty',
      '<p><qti-text-entry-interaction response-identifier="R">\n  </qti-text-entry-interaction></p>',
    ],
  ])('[asi-3.0.1] %s is found, as the XSD finds it', async (_name, body) => {
    const xml = bad(body);
    expect(await errorsOf(xml, 'asi-3.0.1')).not.toEqual([]);
    expect(checkSerializable(parseDocument(xml))).not.toEqual([]);
  });

  it.each([
    ['good coords', hotspot('0,0,10,0,10,10')],
    ['a use of the vocabulary', rubric('instructions')],
    ['an extension of the vocabulary', rubric('ext:stimulus')],
    ['one fragment', '<p><a href="a.html#b">x</a></p>'],
  ])('%s stays fine', (_name, body) => {
    expect(checkSerializable(parseDocument(bad(body))).map((p) => p.messageKey)).toEqual([]);
  });
});
