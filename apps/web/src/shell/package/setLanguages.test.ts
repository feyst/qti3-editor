import { cp } from '@qti3-editor/qti-model';
import { createPackageData, textFile } from '@qti3-editor/platform';
import { describe, expect, it } from 'vitest';
import '../editorTexts';
import { attentionOf, resetCheckup } from './attention';
import { applyFix } from './fixes';
import { indexPackage } from './lines';

/**
 * AUTH-16 over a package (ADR 0038, info §4.1.4; qti2-corpus walkthrough H4): many files without a
 * language are one note with one button, not one warning per file.
 */
const item = (id: string, lang = ''): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="Title ${id}" adaptive="false" time-dependent="false"${lang}>
  <qti-item-body><p>${id}</p></qti-item-body>
</qti-assessment-item>`;

function open(...items: [string, string][]): cp.QtiPackage {
  const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="m">
  <organizations/>
  <resources>${items
    .map(
      ([id]) =>
        `<resource identifier="R-${id}" type="imsqti_item_xmlv3p0" href="${id}.xml"><file href="${id}.xml"/></resource>`,
    )
    .join('')}</resources>
</manifest>`;
  const data = createPackageData([
    textFile('imsmanifest.xml', manifest),
    ...items.map(([id, lang]) => textFile(`${id}.xml`, item(id, lang))),
  ]);
  const opened = cp.openPackageData(data).opened?.package;
  if (!opened) throw new Error('not opened');
  return opened;
}

const attention = (p: cp.QtiPackage) => {
  resetCheckup();
  return attentionOf(p, indexPackage(p));
};
const languageNotes = (p: cp.QtiPackage) => attention(p).flat.filter((a) => a.rule === 'AUTH-16');
const textOf = (p: cp.QtiPackage, path: string) => cp.bytesToText(p.files.get(path) as Uint8Array);

describe('[info§4.1.4] files without a language: one note for the package', () => {
  it('one note with one fix, which proposes the language the package uses', () => {
    const p = open(['a', ''], ['b', ''], ['c', ' xml:lang="nl-NL"']);
    const notes = languageNotes(p);
    expect(notes).toHaveLength(1);
    expect(notes[0]?.severity).toBe('note');
    expect(notes[0]?.text).toContain('2 ');
    expect(notes[0]?.fixes).toEqual([
      { id: 'setLanguages', paths: ['a.xml', 'b.xml'], suggested: 'nl-NL' },
    ]);
    expect(attention(p).warnings).toBe(0);
  });

  it('sets the chosen language on those files only, and the note is gone', () => {
    const p = open(['a', ''], ['b', ''], ['c', ' xml:lang="en"']);
    const before = textOf(p, 'c.xml');
    const fix = languageNotes(p)[0]?.fixes[0];
    if (!fix) throw new Error('no fix');
    expect(applyFix(p, indexPackage(p), fix, { language: 'nl' }).changed).toBe(true);
    expect(textOf(p, 'a.xml')).toContain('xml:lang="nl"');
    expect(textOf(p, 'b.xml')).toContain('xml:lang="nl"');
    expect(textOf(p, 'c.xml')).toBe(before);
    expect(languageNotes(p)).toEqual([]);
  });

  it('does nothing without a language, and one file keeps its own note', () => {
    const p = open(['a', ''], ['b', '']);
    const fix = languageNotes(p)[0]?.fixes[0];
    if (!fix) throw new Error('no fix');
    expect(applyFix(p, indexPackage(p), fix, { language: ' ' }).changed).toBe(false);
    const one = languageNotes(open(['a', ''], ['b', ' xml:lang="en"']));
    expect(one.map((n) => n.fixes.map((f) => f.id))).toEqual([['openDoc']]);
  });
});
