import '../editorTexts'; // the texts of the editor namespace load first
import { describe, expect, it } from 'vitest';
import { cp } from '@qti3-editor/qti-model';
import { createPackageData } from '@qti3-editor/platform';
import { isQti2, prepareImport } from './prepare';
import { countsOf, reportAsText, summaryOf } from './report';
import { ir } from './texts';

const NS2 = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const item = (body: string, ns = NS2): string => `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="${ns}" identifier="i1" title="Item one" adaptive="false" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier"/>
  <itemBody>${body}</itemBody>
</assessmentItem>`;
const choice = `<choiceInteraction responseIdentifier="RESPONSE" shuffle="false" maxChoices="1"><simpleChoice identifier="A">Yes</simpleChoice><simpleChoice identifier="B">No</simpleChoice></choiceInteraction>`;
const enc = new TextEncoder();
const file = (xml: string, path = 'old.xml') =>
  createPackageData([{ path, bytes: enc.encode(xml) }]);
const marker = (m: { text: string }) => ir('marker', { text: m.text });
const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const fileText = (data: { files: readonly { path: string; bytes: Uint8Array }[] }, path: string) =>
  text(data.files.find((f) => f.path === path)?.bytes ?? new Uint8Array());
const attention = (r: Parameters<typeof countsOf>[0] | undefined) =>
  r ? countsOf(r).attention : -1;

describe('QTI 2.x import: recognising', () => {
  it('[ADR 0063] a 2.x item is recognised, a 3.0 item is not', () => {
    expect(isQti2(file(item(choice)))).toBe(true);
    expect(
      isQti2(
        file(
          `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="a" title="a" adaptive="false" time-dependent="false"/>`,
        ),
      ),
    ).toBe(false);
  });
  it('[ADR 0063] a 3.0 package is not, a 2.x package is', () => {
    const three = cp.toPackageData(cp.createEmptyPackage()).data;
    expect(isQti2(createPackageData(three.files))).toBe(false);
    const manifest = `<manifest xmlns="http://www.imsglobal.org/xsd/imscp_v1p1"><metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion></metadata><organizations/><resources/></manifest>`;
    expect(
      isQti2(createPackageData([{ path: 'imsmanifest.xml', bytes: enc.encode(manifest) }])),
    ).toBe(true);
  });
});

describe('QTI 2.x import: preparing', () => {
  it('[ADR 0063] an item becomes a one-item package; nothing to look at, no draft', () => {
    const prepared = prepareImport(file(item(`<p>Hi</p>${choice}`)), marker);
    expect(prepared?.kind).toBe('item');
    if (prepared?.kind !== 'item') return;
    expect(prepared.version).toBe('2.2');
    expect(prepared.data.files.map((f) => f.path).toSorted()).toEqual([
      'imsmanifest.xml',
      'old.xml',
    ]);
    expect(prepared.drafts).toEqual([]);
    const manifest = fileText(prepared.data, 'imsmanifest.xml');
    expect(manifest).not.toContain('<status');
    expect(attention(prepared.reports['old.xml'])).toBe(0);
  });

  it('[ADR 0063] a part that cannot be converted is a marker with the app text, and the item is a draft', () => {
    const prepared = prepareImport(file(item(`<blockquote>${choice}</blockquote>`)), marker);
    if (prepared?.kind !== 'item') throw new Error('not an item');
    expect(prepared.drafts).toEqual(['old.xml']);
    const xml = fileText(prepared.data, 'old.xml');
    expect(xml).toContain('import-marker');
    expect(xml).toContain('Not converted from QTI 2.x:');
    const manifest = fileText(prepared.data, 'imsmanifest.xml');
    expect(manifest).toContain('draft');
    expect(attention(prepared.reports['old.xml'])).toBe(1);
  });

  it('[ADR 0063] a 2.0 file is refused, not opened', () => {
    const prepared = prepareImport(
      file(item(choice, 'http://www.imsglobal.org/xsd/imsqti_v2p0')),
      marker,
    );
    expect(prepared?.kind).toBe('refused');
  });

  it('a file that is not QTI 2.x is left to the normal way in', () => {
    expect(prepareImport(file('<qti-assessment-item/>'), marker)).toBeNull();
  });
});

describe('QTI 2.x import: the report in words', () => {
  it('[ADR 0063] "3 things were changed, 1 needs your attention."', () => {
    expect(summaryOf({ changed: 3, attention: 1 })).toBe(
      '3 things were changed, 1 needs your attention.',
    );
    expect(summaryOf({ changed: 1, attention: 2 })).toBe(
      '1 thing was changed, 2 need your attention.',
    );
    expect(summaryOf({ changed: 0, attention: 0 })).toBe('Nothing had to be changed.');
  });

  it('the text of a report names the file, the version and each message', () => {
    const prepared = prepareImport(file(item(`<blockquote>${choice}</blockquote>`)), marker);
    if (prepared?.kind !== 'item') throw new Error('not an item');
    const out = reportAsText({
      source: 'old',
      kind: 'item',
      version: prepared.version,
      reports: prepared.reports,
      manifest: null,
      omitted: [],
      drafts: prepared.drafts,
    });
    expect(out).toContain('old: Converted from QTI 2.2.');
    expect(out).toContain('1 needs your attention.');
    expect(out).toContain('Not converted:');
  });
});
