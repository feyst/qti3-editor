import '../editorTexts'; // the texts of the editor namespace load first
import { describe, expect, it } from 'vitest';
import { cp } from '@qti3-editor/qti-model';
import type { ImportMessage } from '@qti3-editor/qti-import';
import { createPackageData } from '@qti3-editor/platform';
import { openOf } from './live';
import { appTool } from '../appTool';
import { emptyAttrs } from '../store';
import { createNewTest } from '../test/testDocs';
import { isQti2, prepareImport } from './prepare';
import {
  barSummary,
  countsOf,
  groupRepeated,
  itemLabels,
  orderItemLines,
  groupMessages,
  type MessageGroup,
  reportAsText,
  summaryOf,
  whereOf,
} from './report';
import type { Problem } from '../problems';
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

describe('QTI 2.x import: the packing list as Windows and macOS name it', () => {
  const CP2 = 'http://www.imsglobal.org/xsd/imscp_v1p1';
  const manifest = `<?xml version="1.0" encoding="UTF-8"?><manifest xmlns="${CP2}" identifier="M1"><metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion></metadata><organizations/><resources><resource identifier="R1" type="imsqti_item_xmlv2p2" href="a.xml"><file href="a.xml"/></resource></resources></manifest>`;
  const pack = (manifestPath: string, prefix = ''): ReturnType<typeof createPackageData> =>
    createPackageData([
      { path: `${prefix}${manifestPath}`, bytes: enc.encode(manifest) },
      { path: `${prefix}a.xml`, bytes: enc.encode(item(choice)) },
    ]);
  // impl§6.1: `imsmanifest.xml` is the packing list, whatever capitals a file manager made of it
  it.each([
    ['IMSMANIFEST.XML', ''],
    ['ImsManifest.xml', ''],
    ['imsmanifest.xml', 'Exam/'],
    ['IMSManifest.XML', 'Exam/'],
  ])('[impl§6.1] %s in %j is a 2.x package and is converted', (name, prefix) => {
    const prepared = prepareImport(pack(name, prefix), marker);
    expect(prepared?.kind).toBe('package');
    if (prepared?.kind !== 'package') return;
    const files = prepared.data.files.map((f) => f.path);
    expect(files).toContain('imsmanifest.xml');
    expect(files).toContain('a.xml');
  });
});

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
  it('[ADR 0067] an item with labels and no toolName gets the name and version of the app', () => {
    const prepared = prepareImport(file(item(`<p label="intro">Hi</p>${choice}`)), marker);
    if (prepared?.kind !== 'item') throw new Error('not an item');
    const text = fileText(prepared.data, 'old.xml');
    expect(text).toMatch(/tool-name="QTI 3 Editor"/);
    expect(text).toMatch(/tool-version="\d+\.\d+\.\d+"/);
  });

  it('[ADR 0067] a new item, a new test and the import write the same tool and the real version', () => {
    const tool = appTool();
    expect(tool.version).not.toBe('0.0.0');
    expect(emptyAttrs()['tool-name']).toBe(tool.name);
    expect(emptyAttrs()['tool-version']).toBe(tool.version);
    expect(createNewTest(1).root.attributes['tool-name']).toBe(tool.name);
    expect(createNewTest(1).root.attributes['tool-version']).toBe(tool.version);
  });

  it('[ADR 0067] an item without labels gets no tool-name', () => {
    const prepared = prepareImport(file(item(`<p>Hi</p>${choice}`)), marker);
    if (prepared?.kind !== 'item') throw new Error('not an item');
    expect(fileText(prepared.data, 'old.xml')).not.toContain('tool-name');
  });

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

  it('[walkthrough H2] a finding of the package is named, and then not "nothing is left"', () => {
    expect(barSummary(1, { errors: 0, warnings: 0 }, { errors: 0, warnings: 1 })).toBe(
      '1 thing was changed. 1 warning about this document is under “Not right yet” of the package.',
    );
  });

  it('[ADR 0063] before the count is in the bar says what was changed and nothing about what is left', () => {
    expect(barSummary(3, null)).toBe('3 things were changed.');
    expect(barSummary(0, null)).toBe('');
  });

  it('[ADR 0063] one check gives the total and the lines per document, drafts as the status bar counts them', () => {
    const entry = (path: string, severity: 'error' | 'warning' | 'note', rule = 'AUTH-01') =>
      ({ path, severity, rule }) as never;
    const list = {
      groups: [
        { entries: [entry('a.xml', 'error'), entry('a.xml', 'warning'), entry('b.xml', 'note')] },
        { entries: [entry('b.xml', 'warning', 'PKG-08'), entry('x', 'error')] },
      ],
    } as never;
    const { now, byPath, ofPackage } = openOf(list);
    expect(now).toEqual({ errors: 2, warnings: 2 });
    const all = [...byPath.values()].reduce((n, c) => n + c.errors + c.warnings, 0);
    expect(all).toBe(now.errors + now.warnings);
    expect(byPath.get('a.xml')).toEqual({ errors: 1, warnings: 1 });
    expect(byPath.get('b.xml')).toEqual({ errors: 0, warnings: 1 });
    // [H2] what only the package check sees: the question itself cannot count it.
    expect([...ofPackage]).toEqual([['b.xml', { errors: 0, warnings: 1 }]]);
  });

  it('[ADR 0063] the bar counts what is open as the status bar does, and says when nothing is left', () => {
    expect(barSummary(3, { errors: 3, warnings: 6 })).toBe(
      '3 things were changed, 3 errors and 6 warnings need your attention.',
    );
    expect(barSummary(1, { errors: 1, warnings: 0 })).toBe(
      '1 thing was changed, 1 error needs your attention.',
    );
    expect(barSummary(0, { errors: 0, warnings: 2 })).toBe('2 warnings need your attention.');
    expect(barSummary(2, { errors: 0, warnings: 0 })).toBe(
      '2 things were changed, and nothing is left to look at.',
    );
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

  it('[ADR 0063] the same message in one item is one line with a count and the lines behind it', () => {
    const m = (line: number | undefined, text = 'Check this: a mapEntry has no caseSensitive.') =>
      ({
        level: 'warning',
        code: 'import.attribute-renamed',
        text,
        plain: text,
        path: 'a',
        ...(line === undefined ? {} : { line }),
      }) as const;
    const many = Array.from({ length: 25 }, (_, n) => m(10 + n));
    const groups = groupMessages([...many, m(3, 'Another sentence.'), m(undefined)]);
    expect(groups).toHaveLength(2);
    const [first, second] = groups as [MessageGroup, MessageGroup];
    expect(groups[0]?.count).toBe(26);
    expect(groups[0]?.lines).toHaveLength(25);
    expect(whereOf(first)).toBe('26 times, lines 10, 11, 12, 13, 14 and 20 more');
    expect(whereOf(second)).toBe('line 3');
    expect(groupMessages([m(1), m(2, 'x')]).map(whereOf)).toEqual(['line 1', 'line 2']);
    expect(whereOf((groupMessages([m(undefined), m(undefined)]) as [MessageGroup])[0])).toBe(
      '2 times',
    );
    // the same sentence of a teacher for different QTI texts is one line; a different sentence is not
    expect(
      groupMessages([
        { ...m(1), text: 'A mapEntry has no caseSensitive.', plain: 'Same.' },
        { ...m(2), text: 'A gapText has no caseSensitive.', plain: 'Same.' },
        { ...m(3), plain: 'Other.' },
      ]).map((g) => g.count),
    ).toEqual([2, 1]);
    // a different level or code is a different line
    expect(groupMessages([m(1), { ...m(2), level: 'info' }])).toHaveLength(2);
  });

  it('the text of a report puts equal messages on one line', () => {
    const msg = (line: number) => ({
      level: 'warning' as const,
      code: 'import.attribute-renamed' as const,
      text: 'Check this.',
      plain: 'Check this.',
      path: 'p',
      line,
    });
    const messages = [msg(1), msg(2), msg(3)];
    const out = reportAsText({
      source: 's',
      kind: 'item',
      version: '2.1',
      reports: {
        'a.xml': {
          version: '2.1',
          messages,
          counts: { info: 0, warning: 3, error: 0 },
          draft: false,
        },
      },
      manifest: null,
      omitted: [],
      drafts: [],
    });
    expect(out.match(/Check this\./g)).toHaveLength(1);
    expect(out).toContain('(3 times, lines 1, 2, 3)');
  });

  it('[H5] Problems shows equal problems once with a count and keeps every place', () => {
    const p = (id: string, message: string, severity: Problem['severity'] = 'error'): Problem => ({
      id,
      severity,
      category: 'spec',
      ruleId: 'IMPORT-01',
      message,
      place: `in ${id}`,
      pos: null,
      controlId: null,
    });
    const out = groupRepeated([p('1', 'A'), p('2', 'B'), p('3', 'A'), p('4', 'A', 'warning')]);
    expect(out.map((g) => [g.problem.id, g.all.map((x) => x.id)])).toEqual([
      ['1', ['1', '3']],
      ['2', ['2']],
      ['4', ['4']],
    ]);
  });

  it('[H6] the list of items: errors first, then warnings, then the rest, each by name', () => {
    const l = (name: string, errors: number, warnings: number) => ({ name, errors, warnings });
    const out = orderItemLines([
      l('Zebra', 0, 0),
      l('Question 10', 0, 1),
      l('Question 9', 0, 2),
      l('Beta', 1, 0),
      l('Alpha', 0, 0),
    ]);
    expect(out.map((x) => x.name)).toEqual(['Beta', 'Question 9', 'Question 10', 'Alpha', 'Zebra']);
  });

  it('[H6] two items with one title are told apart by their file', () => {
    const labels = itemLabels([
      ['items/a.xml', 'Postcard'],
      ['items/b.xml', 'Postcard'],
      ['x/qti.xml', 'Water'],
      ['y/qti.xml', 'Water'],
      ['z.xml', 'Milk'],
    ]);
    expect([...labels.values()]).toEqual([
      'Postcard (a.xml)',
      'Postcard (b.xml)',
      'Water (x/qti.xml)',
      'Water (y/qti.xml)',
      'Milk',
    ]);
  });

  it('[H6] the report as text says a change made in several documents once', () => {
    const report = (messages: ImportMessage[]) => ({
      version: '2.2' as const,
      messages,
      counts: { info: messages.length, warning: 0, error: 0 },
      draft: false,
    });
    const same: ImportMessage = {
      level: 'info',
      code: 'import.template-uri',
      path: '/a',
      text: 'Scoring renamed.',
      plain: 'Scoring renamed.',
    };
    const own: ImportMessage = {
      level: 'info',
      code: 'import.foreign-kept',
      path: '/a',
      text: 'Only here.',
      plain: 'Only here.',
    };
    const out = reportAsText({
      source: 'p.zip',
      version: '2.2',
      kind: 'package',
      reports: { 'a.xml': report([same, own]), 'b.xml': report([same]) },
      manifest: null,
      omitted: [],
      drafts: [],
    } as unknown as Parameters<typeof reportAsText>[0]);
    expect(out.match(/Scoring renamed\./g)).toHaveLength(1);
    expect(out).toContain('In 2 documents');
    expect(out).toContain('Only here.');
    expect(out).not.toContain('b.xml');
  });
});

describe('QTI 2.x import: what the practice corpus showed', () => {
  const APIP = 'http://www.imsglobal.org/xsd/apip/apipv1p0/qtiitem/imsqti_v2p2';
  it('[ADR 0063] an item of the APIP profile is recognised and converted (D1)', () => {
    const prepared = prepareImport(file(item(choice, APIP)), marker);
    expect(prepared?.kind).toBe('item');
  });

  it('[XML 1.0 §4.3.3] an ISO-8859-1 item keeps its letters (D4)', () => {
    const xml = item(`<p>Café in Zürich</p>${choice}`).replace('UTF-8', 'ISO-8859-1');
    const bytes = Uint8Array.from(xml, (c) => c.charCodeAt(0));
    const prepared = prepareImport(createPackageData([{ path: 'old.xml', bytes }]), marker);
    expect(prepared?.kind).toBe('item');
    if (prepared?.kind !== 'item') return;
    expect(fileText(prepared.data, 'old.xml')).toContain('Café in Zürich');
  });
});
