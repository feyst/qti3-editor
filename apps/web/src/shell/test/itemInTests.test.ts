// The Draws of an item say which template values a test of the package gives it (ADR 0054
// section 2; qti-template-default, info§5.152 and info§5.6.14): from a formula or a constant, from an
// open test (with its unsaved changes) before the file in the package.
import { testOutline } from '@qti3-editor/editor';
import { describe, expect, it } from 'vitest';
import { linksSummary, testValues } from './format';
import { itemRefsOf, testSources, testValuesForItem } from './itemInTests';
import { tt } from './texts';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const exam = (defaults: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="../items/q2.xml">${defaults}</qti-assessment-item-ref>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;
const FORMULA = `<qti-template-default template-identifier="START"><qti-sum><qti-variable identifier="q1.RESPONSE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum></qti-template-default>`;
const CONSTANT = `<qti-template-default template-identifier="N"><qti-base-value base-type="integer">4</qti-base-value></qti-template-default>`;

describe('template values a test gives an item', () => {
  it('reads a formula and a constant; the Outline summary uses the same source', () => {
    const doc = testOutline.readTestDocument(exam(FORMULA + CONSTANT));
    const path = testOutline.itemWeights(doc)[1]?.path ?? [];
    expect(testValues(doc, path)).toEqual([
      { identifier: 'START', constant: null },
      { identifier: 'N', constant: '4' },
    ]);
    expect(linksSummary(doc, path).values).toBe(
      ['START', 'N'].map((name) => tt('links.values.short', { name })).join('; '),
    );
  });

  it('finds the item by its path in the package; an open test comes before its file', () => {
    const files: Record<string, string> = {
      'tests/exam.xml': exam(CONSTANT),
      'tests/other.xml': exam(FORMULA),
      'items/q2.xml': '<qti-assessment-item/>',
    };
    const text = (p: string) => files[p] ?? null;
    const saved = testSources(Object.keys(files), text, {});
    expect(saved.map((s) => s.filePath)).toEqual(['tests/exam.xml', 'tests/other.xml']);
    const fromFiles = testValuesForItem('items/q2.xml', saved, text);
    expect([...fromFiles.keys()]).toEqual(['N', 'START']);
    expect(testValuesForItem('items/q1.xml', saved, text).size).toBe(0);

    // The open exam has no template values (yet): its file no longer counts.
    const open = {
      tab: { doc: testOutline.readTestDocument(exam('')), filePath: 'tests/exam.xml' },
    };
    const now = testValuesForItem(
      'items/q2.xml',
      testSources(Object.keys(files), text, open),
      text,
    );
    expect([...now.keys()]).toEqual(['START']);
  });

  it('follows a section file: its hrefs are relative to the file, not to the test', () => {
    const test = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section-ref identifier="S" href="../sections/s.xml"/>
  </qti-test-part>
</qti-assessment-test>`;
    // In sections/: "../items/q2.xml" is items/q2.xml; from tests/ it would be the same, so the
    // second ref is written relative to the section file only ("q3.xml" next to it).
    const section = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-section xmlns="${NS}" identifier="S" title="S" visible="true">
  <qti-assessment-item-ref identifier="q2" href="../items/q2.xml">${CONSTANT}</qti-assessment-item-ref>
  <qti-assessment-item-ref identifier="q3" href="q3.xml">${FORMULA}</qti-assessment-item-ref>
  <qti-assessment-section-ref identifier="back" href="s.xml"/>
</qti-assessment-section>`;
    const files: Record<string, string> = {
      'tests/exam.xml': test,
      'sections/s.xml': section,
    };
    const text = (p: string) => files[p] ?? null;
    const sources = testSources(Object.keys(files), text, {});
    expect(sources.map((s) => s.filePath)).toEqual(['tests/exam.xml']);
    const [exam] = sources;
    if (!exam) throw new Error('no test');
    expect(itemRefsOf(exam, text).map((r) => r.itemPath)).toEqual([
      'items/q2.xml',
      'sections/q3.xml',
    ]);
    expect(testValuesForItem('items/q2.xml', sources, text).get('N')?.constant).toBe('4');
    expect(testValuesForItem('sections/q3.xml', sources, text).get('START')?.constant).toBeNull();
  });
});
