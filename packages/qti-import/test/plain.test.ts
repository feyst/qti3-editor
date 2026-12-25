import { describe, expect, it } from 'vitest';
import {
  convertManifest,
  convertPackage,
  convertQti2,
  convertTestDocument,
  convertUsageData,
  plainText,
  PLAIN_TEXTS,
  type ImportCode,
  type ImportMessage,
} from '../src';
import { loadItems2, loadItems21 } from './helpers';

/**
 * The sentence of a teacher for every import code (woordenlijst rule 3 in docs/specs/woordenlijst.md):
 * no element, attribute or identifier of QTI, so those stay behind View > Show QTI names.
 */

// Exhaustive on purpose: a new code does not compile until it is listed here.
const CODES: Record<ImportCode, true> = {
  'import.not-xml': true,
  'import.not-qti2': true,
  'import.already-qti3': true,
  'import.unsupported-version': true,
  'import.unsupported-root': true,
  'import.default-written': true,
  'import.base-type-changed': true,
  'import.source-error': true,
  'import.identifier-renamed': true,
  'import.unusable': true,
  'import.structure-fixed': true,
  'import.formatting-dropped': true,
  'import.required-attribute-written': true,
  'import.content-wrapped': true,
  'import.attribute-renamed': true,
  'import.template-uri': true,
  'import.match-table-converted': true,
  'import.picture-object': true,
  'import.element-replaced': true,
  'import.value-replaced': true,
  'import.value-undefined': true,
  'import.element-not-converted': true,
  'import.child-not-allowed': true,
  'import.attribute-not-converted': true,
  'import.value-not-converted': true,
  'import.value-not-valid': true,
  'import.id-duplicate': true,
  'import.template-unknown': true,
  'import.apip-converted': true,
  'import.apip-dropped': true,
  'import.foreign-kept': true,
  'import.foreign-dropped': true,
  'import.adaptive-selection': true,
  'import.wrong-root': true,
  'import.manifest-schema': true,
  'import.manifest-fixed': true,
  'import.manifest-dropped': true,
  'import.legacy-metadata': true,
  'import.resource-not-converted': true,
  'import.dependency-dropped': true,
  'import.usagedata': true,
  'import.cat-file-kept': true,
  'import.unlisted-converted': true,
};

/** A QTI name: an element in angle brackets, qti-..., an attribute in camelCase, an identifier in capitals (QTI itself is the name of the standard, not a name inside it). */
const QTI_NAME = /<|qti-|\b[a-z]+[A-Z][A-Za-z]*\b|\b(?!QTI\b)[A-Z]{3,}(?:_[A-Z]+)*\b/;

const message = (code: ImportCode, extra: Partial<ImportMessage> = {}): ImportMessage => ({
  level: 'warning',
  code,
  text: 'The attribute shuffle of <choiceInteraction> is not converted: QTI 3.0 no longer has it.',
  path: '/assessmentItem/itemBody/choiceInteraction',
  element: 'choiceInteraction',
  attribute: 'shuffle',
  was: 'true',
  ...extra,
});

describe('plainText: a sentence of a teacher for every import code', () => {
  for (const code of Object.keys(CODES) as ImportCode[]) {
    it(`${code} has a sentence without QTI names that is not the technical one`, () => {
      const m = message(code);
      const s = plainText(m);
      expect(s).not.toBe(m.text);
      expect(s).not.toMatch(QTI_NAME);
      expect(s.endsWith('.')).toBe(true);
      // One version number in the import bar: the editor writes QTI 3.0.1.
      expect(s).not.toMatch(/QTI 3(\.0)?(?![.\d])|QTI 3\.0(?!\.1)/);
      // Something with an element names it in teacher words.
      if (code === 'import.element-not-converted')
        expect(s).toContain('"Multiple choice" question');
    });
  }

  it('says the situation of a code in its own sentence, without QTI names', () => {
    const lines = [
      plainText(message('import.not-xml', { variant: 'manifest' })),
      plainText(message('import.not-xml', { variant: 'usage-data' })),
      plainText(message('import.not-xml')),
      plainText(message('import.usagedata', { variant: 'converted' })),
      plainText(message('import.usagedata', { variant: 'empty' })),
      plainText(message('import.usagedata', { variant: 'unknown' })),
      plainText(message('import.wrong-root', { kind: 'section' })),
      plainText(message('import.wrong-root', { kind: 'shared text' })),
      plainText(message('import.unsupported-root')),
      plainText(message('import.unsupported-root', { kind: 'test' })),
      plainText(message('import.unsupported-root', { variant: 'failed' })),
      plainText(message('import.usagedata')),
    ];
    expect(new Set(lines).size).toBe(lines.length);
    for (const l of lines) expect(l).not.toMatch(QTI_NAME);
    expect(lines[0]).toContain('packing list');
    expect(lines[1]).toContain('item statistics');
    expect(lines[4]).toContain('empty');
    expect(lines[5]).toContain('not in a format');
    expect(lines[6]).toContain('a section');
    expect(lines[7]).toContain('a shared text');
    expect(lines[8]).toContain('this file is not an item');
    expect(lines[9]).toContain('This file is a test.');
    expect(lines[10]).toContain('could not be converted');
    expect(lines[11]).toContain('kept as it is');
    expect(lines[11]).not.toContain('converted to');
  });

  it('the converters set the situation on their messages', () => {
    const wrong = convertTestDocument(
      '<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="i" title="t" adaptive="false" timeDependent="false"/>',
      'section',
    );
    expect(wrong.report.messages[0]).toMatchObject({ code: 'import.wrong-root', kind: 'section' });
    expect(convertUsageData('').report.messages[0]).toMatchObject({ variant: 'empty' });
    expect(convertUsageData('<a').report.messages[0]).toMatchObject({
      code: 'import.not-xml',
      variant: 'usage-data',
    });
    expect(convertUsageData('<other/>').report.messages[0]).toMatchObject({ variant: 'unknown' });
    expect(convertManifest('<a').report.messages[0]).toMatchObject({
      code: 'import.not-xml',
      variant: 'manifest',
    });
    const ok = convertUsageData(
      '<usageData xmlns="http://www.imsglobal.org/xsd/imsqti_usagedata_v2p2"/>',
    );
    expect(ok.report.messages[0]).toMatchObject({ variant: 'converted' });
  });

  it('keeps the situation through the package path and sets kind on unsupported-root', () => {
    const files = new Map([['imsmanifest.xml', new TextEncoder().encode('<manifest')]]);
    const m = convertPackage(files).report.manifest.messages[0];
    expect(m).toMatchObject({ code: 'import.not-xml', variant: 'manifest' });
    expect(m?.plain).toContain('packing list');
    const root = (xml: string) =>
      convertQti2(xml).report.messages.find((x) => x.code === 'import.unsupported-root');
    const ns = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
    expect(root(`<assessmentTest xmlns="${ns}" identifier="t" title="t"/>`)).toMatchObject({
      kind: 'test',
    });
    expect(
      root(`<assessmentSection xmlns="${ns}" identifier="t" title="t" visible="true"/>`)?.plain,
    ).toContain('This file is a section.');
    expect(root(`<other xmlns="${ns}"/>`)?.kind).toBeUndefined();
  });

  it('[impl§6.2] in a package, an item whose file is a test is a file that is not what the packing list says', () => {
    const CP = 'http://www.imsglobal.org/xsd/imscp_v1p1';
    const ns = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
    const manifest = `<manifest xmlns="${CP}" identifier="M"><metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion></metadata><organizations/><resources><resource identifier="R1" type="imsqti_item_xmlv2p2" href="a.xml"><file href="a.xml"/></resource></resources></manifest>`;
    const enc = new TextEncoder();
    const run = (body: string) =>
      convertPackage(
        new Map([
          ['imsmanifest.xml', enc.encode(manifest)],
          ['a.xml', enc.encode(body)],
        ]),
      );
    const r = run(`<assessmentTest xmlns="${ns}" identifier="t" title="t"/>`);
    const m = Object.values(r.report.documents)[0]?.messages[0];
    expect(m).toMatchObject({ code: 'import.wrong-root', kind: 'item' });
    expect(m?.plain).toBe(
      'The packing list says this file is an item, but it holds something else, so it is left out. Check the file in the program it came from and export the package again.',
    );
    expect(m?.plain).not.toContain('zip file');
  });

  it('a conversion that failed stays apart from a wrong root, whatever the kind', () => {
    const ns = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
    const wrong = convertTestDocument(
      `<assessmentSection xmlns="${ns}" identifier="s" title="s" visible="true"/>`,
      'test',
    );
    expect(wrong.report.messages[0]).toMatchObject({ code: 'import.wrong-root', kind: 'test' });
    expect(plainText(message('import.unsupported-root', { variant: 'failed' }))).toBe(
      'This file could not be converted. The file itself is not changed.',
    );
  });

  it('puts a noun only before a colon, never inside a sentence [ADR 0063]', () => {
    const slotted = Object.values(PLAIN_TEXTS).filter((text) => text.includes('{{'));
    expect(slotted.length).toBeGreaterThan(0);
    for (const text of slotted) expect(text).toMatch(/^\{\{(What|Place)\}\}: [^{]*$/);
  });

  it('names a part it does not know as a part of the item, never by its QTI name', () => {
    const s = plainText(message('import.attribute-not-converted', { element: 'someNewElement' }));
    expect(s).toBe('A part of the item: a setting does not exist in QTI 3.0.1 and is left out.');
  });

  it('names a part of a test as a part of the test', () => {
    const s = plainText(
      message('import.attribute-not-converted', {
        element: 'someNewElement',
        path: '/assessmentTest/testPart',
      }),
    );
    expect(s).toBe('A part of the test: a setting does not exist in QTI 3.0.1 and is left out.');
  });

  it('[info§2.5.1 | info§4.6.1] an unknown template is not one of the standard templates', () => {
    const s = plainText(message('import.template-unknown'));
    expect(s).toContain('not one of the standard templates');
  });

  it('[info§7.21.3] a mapEntry without case sensitivity says that capitals are ignored', () => {
    const s = plainText(
      message('import.value-undefined', { element: 'mapEntry', attribute: 'caseSensitive' }),
    );
    expect(s).toContain('ignores capitals');
    expect(s).toContain('"Ignore capitals"');
  });

  it('[info§7.21.2 | info§5.120.2] an answer with points may be wrong, and instructions are for any role', () => {
    expect(plainText(message('import.element-not-converted', { element: 'mapEntry' }))).toContain(
      'An answer with its points',
    );
    expect(
      plainText(message('import.element-not-converted', { element: 'rubricBlock' })),
    ).toContain('A block of instructions: not converted');
  });

  it('keeps the sentence of the slider, which already says it in plain words', () => {
    const text = 'This slider went from -10 to 10; QTI 3 only allows from 0. Set it up again.';
    expect(
      plainText(message('import.value-not-valid', { element: 'sliderInteraction', text })),
    ).toBe(text);
  });

  it('every message of the official examples has a sentence of its own without QTI names', () => {
    const seen = new Set<string>();
    for (const item of [...loadItems2(), ...loadItems21()]) {
      for (const m of convertQti2(item.xml).report.messages) {
        expect(m.plain, `${item.name} ${m.code}`).toBeDefined();
        const key = `${m.code}|${m.plain ?? ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        expect(m.plain, `${item.name} ${m.code}`).not.toMatch(QTI_NAME);
        expect(m.plain).not.toBe(m.text);
      }
    }
    expect(seen.size).toBeGreaterThan(0);
  });
});

describe('a file that cannot be opened on its own', () => {
  const NS = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
  const ROOTS = [
    'assessmentItem',
    'assessmentTest',
    'assessmentSection',
    'assessmentStimulus',
    'other',
  ];

  it('is never called an item: only an item can be opened on its own', () => {
    const kinds = new Set<string | undefined>();
    for (const accepted of [['assessmentItem'], ...ROOTS.map((r) => [r])]) {
      for (const name of ROOTS) {
        const doc = `<${name} xmlns="${NS}" identifier="x" title="x"/>`;
        for (const m of convertQti2(doc, {}, accepted).report.messages) {
          if (m.code === 'import.unsupported-root') kinds.add(m.kind);
        }
      }
    }
    expect(kinds.size).toBeGreaterThan(0);
    expect(kinds.has('item')).toBe(false);
  });

  it('has no sentence for an item, so that one would read as the general one', () => {
    expect(plainText(message('import.unsupported-root', { kind: 'item' }))).toBe(
      plainText(message('import.unsupported-root')),
    );
  });
});
