import { testOutline } from '@qti3-editor/editor';
import { describe, expect, it } from 'vitest';
import { createNewTest, tryReadTest } from './testDocs';

// ADR 0046, addendum 2026-12-12 (doorloop punten geven): a new test counts from the start.
describe('the test score of a new test (ADR 0046 addendum 2026-12-12)', () => {
  it('[asi-3.0.1:qti-outcome-processing] a new test sums the item scores; SCORE and MAXSCORE are declared', () => {
    const doc = createNewTest(1);
    expect(testOutline.readScore(doc)).toEqual({
      kind: 'sum',
      weighted: false,
      categories: [],
      feedback: [],
    });
    const xml = testOutline.writeTestDocument(doc);
    expect(xml).toMatch(/<qti-outcome-declaration[^>]*identifier="SCORE"/);
    expect(xml).toMatch(/<qti-outcome-declaration[^>]*identifier="MAXSCORE"/);
    expect(xml).toContain('<qti-test-variables variable-identifier="SCORE"/>');
  });

  it('an opened test without rules stays without rules', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t" title="T">
  <qti-test-part identifier="p" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="s" title="S" visible="true"/>
  </qti-test-part>
</qti-assessment-test>
`;
    const doc = tryReadTest(xml);
    if (!doc) throw new Error('not read');
    expect(testOutline.readScore(doc)?.empty).toBe(true);
    expect(testOutline.writeTestDocument(doc)).not.toContain('qti-outcome-processing');
  });
});
