// An xi:include in a section is one outline row, "Fragment (include)" (info§2.12; XSD
// AssessmentSectionDType: the include is a part of the section next to the item ref). The row has
// no identifier, no jumps and no settings; it can be moved and removed, and the file stays as read.
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../../src';
import { validateXsd } from '../helpers';

const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xi="http://www.w3.org/2001/XInclude" identifier="t" title="T">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <xi:include href="../fragments/q2.xml"/>
      <qti-assessment-item-ref identifier="q3" href="../items/q3.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

const all = { show: 'all' as const, collapsed: new Set<string>() };

describe('xi:include row (info§2.12)', () => {
  it('[info§2.12] is a row of kind include with its href as the title, without rules or points', () => {
    const doc = T.readTestDocument(TEST);
    const rows = T.outlineRows(doc, all);
    expect(rows.map((r) => `${r.kind}:${r.title}`)).toEqual([
      'test:T',
      'part:p1',
      'section:Section A',
      'itemRef:q1',
      'include:../fragments/q2.xml',
      'itemRef:q3',
    ]);
    const inc = rows.find((r) => r.kind === 'include');
    expect(inc?.href).toBe('../fragments/q2.xml');
    expect(inc?.identifier).toBe('');
    expect(inc?.rule).toBeNull();
    expect(rows.find((r) => r.kind === 'section')?.section?.children).toBe(3);
  });
  it('[info§2.12] headings view hides it like an item ref', () => {
    const doc = T.readTestDocument(TEST);
    const rows = T.outlineRows(doc, { show: 'headings', collapsed: new Set() });
    expect(rows.some((r) => r.kind === 'include')).toBe(false);
  });
  it('[info§2.12] moves up and down, and is removed; the XML stays XSD-valid', async () => {
    const doc = T.readTestDocument(TEST);
    const at = T.outlineRows(doc, all).find((r) => r.kind === 'include')?.path ?? [];
    expect(at.length).toBeGreaterThan(0);
    const up = T.move(doc, at, 'up');
    expect(up.changed).toBe(true);
    expect(
      T.outlineRows(up.doc, all)
        .filter((r) => r.level === 4)
        .map((r) => r.kind),
    ).toEqual(['include', 'itemRef', 'itemRef']);
    const gone = T.remove(doc, at);
    expect(gone.changed).toBe(true);
    expect(T.outlineRows(gone.doc, all).some((r) => r.kind === 'include')).toBe(false);
    const xml = T.writeTestDocument(up.doc);
    expect(xml).toContain('<xi:include href="../fragments/q2.xml"/>');
    const r = await validateXsd({ 'inc.xml': xml });
    expect(r['inc.xml']?.errors).toEqual([]);
  });
});
