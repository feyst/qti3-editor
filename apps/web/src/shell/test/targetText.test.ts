// Walkthrough docent 2026-12-19, H9: a jump to "Section B" read "Section Section B".
import { testOutline } from '@qti3-editor/editor';
import { describe, expect, it } from 'vitest';
import '../editorTexts';
import { namedText, targetText } from './format';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const test = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="T">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="sa" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="sb" title="Fractions" visible="true">
      <qti-assessment-item-ref identifier="q2" href="q2.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

describe('where a jump goes, in words', () => {
  const doc = testOutline.readTestDocument(test);

  it('does not say "Section" twice when the title already starts with it', () => {
    expect(targetText(doc, 'sa')).toBe('Section A');
  });

  it('names the kind when the title does not', () => {
    expect(targetText(doc, 'sb')).toBe('Section Fractions');
  });
});

describe('an element by its kind and title (info§5.11 qti-assessment-section title)', () => {
  it('says "Section A" for a section of that title, not "Section Section A" [info§5.11]', () => {
    expect(namedText('section', 'Section A')).toBe('Section A');
    expect(namedText('section', 'section a (2)')).toBe('section a (2)');
    expect(namedText('section', 'Sections of a circle')).toBe('Section Sections of a circle');
    expect(namedText('section', 'Fractions')).toBe('Section Fractions');
  });
});
