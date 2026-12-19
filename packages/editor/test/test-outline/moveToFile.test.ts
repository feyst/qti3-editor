// Move to its own file… (ontwerpvraag 12.2, ontwerper-a; ADR 0046 §2): a section of the test becomes
// a section file and the test keeps a section ref with the same identifier (info§7.5, impl§6.2.8).
// Item hrefs are rewritten for the new file; a jump into the section goes to its start (a section
// ref is a leaf, ADR 0046 §2); a jump out of it stays in the file and works only where its target is.
import { QTI_ASI_NAMESPACE, getAttribute } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../../src';
import { validateXsd } from '../helpers';

const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${QTI_ASI_NAMESPACE}" identifier="t" title="T">
  <qti-test-part identifier="p1" navigation-mode="nonlinear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Start" visible="true">
      <qti-branch-rule target="Practice"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule>
      <qti-assessment-item-ref identifier="q0" href="../items/q0.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="Practice" title="Practice" visible="true" fixed="true">
      <qti-branch-rule target="Challenge"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule>
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <qti-assessment-section identifier="Halves" title="Halves" visible="true">
        <qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/>
      </qti-assessment-section>
    </qti-assessment-section>
    <qti-assessment-section identifier="Challenge" title="Challenge" visible="true">
      <qti-branch-rule target="Halves"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule>
      <qti-assessment-item-ref identifier="q3" href="../items/q3.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

const all = { show: 'all' as const, collapsed: new Set<string>() };
const at = (doc: T.TestDocument, id: string) =>
  T.outlineRows(doc, all).find((r) => r.identifier === id)?.path ?? [];
const opts = { testPath: 'tests/exam.xml', filePath: 'sections/practice.xml' };

describe('move a section to its own file', () => {
  it('[ADR 0046 §2] says what changes before it is done: jumps in and jumps out', () => {
    const doc = T.readTestDocument(TEST);
    const impact = T.sectionFileImpact(doc, at(doc, 'Practice'));
    expect(impact.inward).toEqual([{ owner: 'Challenge', target: 'Halves' }]);
    expect(impact.outward).toEqual([{ owner: 'Practice', target: 'Challenge' }]);
    // A jump to the section itself is not news: the ref has its identifier.
    expect(JSON.stringify(impact)).not.toContain('"target":"Practice"');
  });
  it('[ADR 0046 §2, impl§6.2.8] the section becomes a ref with its identifier; the file gets the rest', async () => {
    const doc = T.readTestDocument(TEST);
    const r = T.moveSectionToFile(doc, at(doc, 'Practice'), opts);
    expect(r.edit.changed).toBe(true);
    const row = T.outlineRows(r.edit.doc, all).find((x) => x.identifier === 'Practice');
    expect(row?.kind).toBe('sectionRef');
    expect(row?.href).toBe('../sections/practice.xml');
    // Item hrefs are for the new file; the structure inside is kept; the rest of the test is not touched.
    expect(r.file.xml).toContain('href="../items/q1.xml"');
    expect(r.file.xml).toContain('identifier="Halves"');
    expect(r.file.xml).toContain('fixed="true"');
    expect(r.file.path).toBe('sections/practice.xml');
    const v = await validateXsd({
      'sections/practice.xml': r.file.xml,
      'test.xml': T.writeTestDocument(r.edit.doc),
    });
    expect(v['sections/practice.xml']?.errors).toEqual([]);
    expect(v['test.xml']?.errors).toEqual([]);
  });
  it('[ADR 0046 §2] a jump into the section goes to its start; one out of it stays', () => {
    const doc = T.readTestDocument(TEST);
    const r = T.moveSectionToFile(doc, at(doc, 'Practice'), opts);
    const challenge = T.elementAt(r.edit.doc, at(r.edit.doc, 'Challenge'));
    const rule = challenge?.children.find(
      (c) => c.kind === 'element' && c.name === 'qti-branch-rule',
    );
    expect(rule && rule.kind === 'element' ? getAttribute(rule, 'target') : '').toBe('Practice');
    expect(r.file.xml).toContain('target="Challenge"');
  });
  it('[ADR 0046 §2] hrefs are rebased to the file from other folders too', () => {
    const doc = T.readTestDocument(TEST);
    const r = T.moveSectionToFile(doc, at(doc, 'Practice'), {
      testPath: 'tests/exam.xml',
      filePath: 'tests/sections/p.xml',
    });
    expect(r.file.xml).toContain('href="../../items/q1.xml"');
    const row = T.outlineRows(r.edit.doc, all).find((x) => x.identifier === 'Practice');
    expect(row?.href).toBe('sections/p.xml');
  });
  it('[ADR 0046 §2] only a section of the test itself can move: not a part, an item, or a row from a file', () => {
    const doc = T.readTestDocument(TEST);
    expect(T.moveSectionToFile(doc, at(doc, 'p1'), opts).edit.changed).toBe(false);
    expect(T.moveSectionToFile(doc, at(doc, 'q0'), opts).edit.changed).toBe(false);
    const inner = T.moveSectionToFile(doc, at(doc, 'Halves'), opts);
    expect(inner.edit.changed).toBe(true); // a nested section may move too
  });
  it('[ADR 0046 §2] a new section file holds one empty section, with the identifier of its ref', () => {
    const doc = T.readTestDocument(TEST);
    const r = T.newSectionFile(doc, at(doc, 'q0'), {
      testPath: 'tests/exam.xml',
      filePath: 'sections/new.xml',
      title: 'New section',
    });
    expect(r.edit.changed).toBe(true);
    const row = T.outlineRows(r.edit.doc, all).find((x) => x.kind === 'sectionRef');
    expect(row?.href).toBe('../sections/new.xml');
    expect(r.file.xml).toContain('title="New section"');
    expect(row?.identifier).toBe(
      getAttribute(T.readSectionFile(r.file.xml) ?? ({} as never), 'identifier'),
    );
  });
});
