// Insert from file › Fragment (include) (ADR 0019 aanvulling 2026-12-18): an xi:include goes into
// a section only (info§2.12, XSD AssessmentSectionDType), where an item ref would go: after the
// selected row, at the end of the selected section, in the last section of a part or the test.
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../../src';
import { validateXsd } from '../helpers';

const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t" title="T">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="B" title="Section B" visible="true">
      <qti-assessment-item-ref identifier="q3" href="../items/q3.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;
const EMPTY_PART = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t" title="T">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual"/>
</qti-assessment-test>`;

const all = { show: 'all' as const, collapsed: new Set<string>() };
const kinds = (doc: T.TestDocument, level: number) =>
  T.outlineRows(doc, all)
    .filter((r) => r.level === level)
    .map((r) => (r.kind === 'include' ? `include:${r.href ?? ''}` : r.identifier));
const at = (doc: T.TestDocument, id: string) =>
  T.outlineRows(doc, all).find((r) => r.identifier === id)?.path ?? [];

describe('addInclude (info§2.12)', () => {
  it('[info§2.12] goes after the selected item, selected afterwards, one undo step', async () => {
    const doc = T.readTestDocument(TEST);
    const r = T.addInclude(doc, at(doc, 'q1'), '../fragments/f.xml');
    expect(r.changed).toBe(true);
    expect(r.message).toBe('includeAdded');
    expect(kinds(r.doc, 4)).toEqual(['q1', 'include:../fragments/f.xml', 'q2', 'q3']);
    expect(T.outlineRows(r.doc, all).find((x) => x.path.join() === r.selected.join())?.kind).toBe(
      'include',
    );
    const xml = T.writeTestDocument(r.doc);
    expect(xml).toContain('href="../fragments/f.xml"');
    expect(xml).not.toContain('xpointer');
    expect(xml).not.toContain('parse=');
    const v = await validateXsd({ 'i.xml': xml });
    expect(v['i.xml']?.errors).toEqual([]);
  });
  it('[info§2.12] at the end of a selected section; in the last section of a part or the test', () => {
    const doc = T.readTestDocument(TEST);
    const inA = T.addInclude(doc, at(doc, 'A'), 'f.xml');
    expect(kinds(inA.doc, 4)).toEqual(['q1', 'q2', 'include:f.xml', 'q3']);
    const viaPart = T.addInclude(doc, at(doc, 'p1'), 'f.xml');
    expect(kinds(viaPart.doc, 4)).toEqual(['q1', 'q2', 'q3', 'include:f.xml']);
    const viaTest = T.addInclude(doc, [], 'f.xml');
    expect(kinds(viaTest.doc, 4)).toEqual(['q1', 'q2', 'q3', 'include:f.xml']);
  });
  it('[info§2.12] there is no place without a section: nothing changes', () => {
    const doc = T.readTestDocument(EMPTY_PART);
    const r = T.addInclude(doc, [0], 'f.xml');
    expect(r.changed).toBe(false);
    expect(r.message).toBe('noSection');
    expect(r.doc).toBe(doc);
  });
});
