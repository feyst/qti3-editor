// Instructions (rubric blocks) and test feedback in the test outline (ADR 0046 aanvulling
// 2026-12-05 §3, §4). Spec: info§5.160 (TestRubricBlockDType: `view` required, `use` optional; on
// the test, a part or a section, before the children), info§5.157 (qti-test-feedback in the test or
// a part, access atEnd/during), info§5.159.5 (no feedback during a simultaneous part) and TEST-09
// `during-feedback`. Every written test is checked against the ASI 3.0.1 XSD.
import { validate } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../../src';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="Rubric">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
    </qti-assessment-section>
  </qti-test-part>
  <qti-test-part identifier="p2" navigation-mode="nonlinear" submission-mode="simultaneous">
    <qti-assessment-section identifier="B" title="Section B" visible="true">
      <qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

const written: Record<string, string> = {};
function expectValid(doc: T.TestDocument): string {
  const xml = T.writeTestDocument(doc);
  written[
    `${expect.getState().currentTestName ?? 'test'} #${String(Object.keys(written).length)}`
  ] = xml;
  expect(validate(doc).filter((p) => p.severity === 'error')).toEqual([]);
  return xml;
}
const open = () => T.readTestDocument(TEST);
const at = (doc: T.TestDocument, id: string) => {
  const p = T.pathOfIdentifier(doc, id);
  if (!p) throw new Error(`no ${id}`);
  return p;
};
const rows = (doc: T.TestDocument) => T.outlineRows(doc, { show: 'all', collapsed: new Set() });

describe('instructions', () => {
  it('go on the selected level, for the candidate, before the children', () => {
    let doc = open();
    // A question selected: its section.
    const r = T.addInstructions(doc, at(doc, 'q1'));
    expect(r.message).toBe('instructionsAdded');
    doc = r.doc;
    const info = T.instructionsAt(doc, r.selected);
    expect(info).toMatchObject({
      ownerId: 'A',
      index: 0,
      views: ['candidate'],
      use: 'instructions',
    });
    expect(info?.owner).toEqual(at(doc, 'A'));
    // On the test (selection: the test row) and on a part.
    doc = T.addInstructions(doc, []).doc;
    doc = T.addInstructions(doc, at(doc, 'p2')).doc;
    expect(T.instructionsOf(doc, []).length).toBe(1);
    expect(T.instructionsOf(doc, at(doc, 'p2')).length).toBe(1);
    const xml = expectValid(doc);
    // XSD order: before the parts, and in the section before its item refs.
    expect(xml.indexOf('<qti-rubric-block')).toBeLessThan(xml.indexOf('<qti-test-part'));
    const a = xml.indexOf('identifier="A"');
    expect(xml.indexOf('<qti-rubric-block', a)).toBeLessThan(xml.indexOf('identifier="q1"'));
  });

  it('change For and Use; For keeps at least one; Delete removes them', () => {
    let doc = T.addInstructions(open(), at(open(), 'A')).doc;
    let path = T.instructionsOf(doc, at(doc, 'A'))[0]?.path ?? [];
    expect(T.setInstructions(doc, path, { views: [] })).toMatchObject({
      changed: false,
      message: 'instructionsNeedView',
    });
    doc = T.setInstructions(doc, path, { views: ['scorer'] }).doc;
    expect(expectValid(doc)).toContain('view="scorer"');
    doc = T.setInstructions(doc, path, { views: ['candidate', 'proctor'], use: null }).doc;
    expect(T.instructionsAt(doc, path)).toMatchObject({
      views: ['candidate', 'proctor'],
      use: null,
    });
    doc = T.setInstructions(doc, path, { use: 'navigation' }).doc;
    expect(T.instructionsAt(doc, path)?.use).toBe('navigation');
    // Show a test value after the text: the one printed variable after the content body.
    doc = T.setScore(doc, { kind: 'sum', weighted: false, categories: [], feedback: [] }).doc;
    path = T.instructionsOf(doc, at(doc, 'A'))[0]?.path ?? [];
    doc = T.setInstructions(doc, path, {
      printedVariable: { identifier: 'SCORE', format: '%.1f' },
    }).doc;
    expect(T.instructionsAt(doc, path)?.printedVariable).toMatchObject({
      identifier: 'SCORE',
      format: '%.1f',
    });
    const xml = expectValid(doc);
    expect(xml.indexOf('<qti-printed-variable')).toBeGreaterThan(
      xml.indexOf('</qti-content-body>'),
    );
    doc = T.setInstructions(doc, path, { printedVariable: null }).doc;
    expect(T.instructionsAt(doc, path)?.printedVariable).toBeNull();
    const removed = T.removeInstructions(doc, path);
    expect(removed.selected).toEqual(at(doc, 'A'));
    expect(T.instructionsOf(removed.doc, at(doc, 'A'))).toEqual([]);
  });

  it('show in the outline at the top of their level, with the first line as title', () => {
    let doc = T.addInstructions(open(), at(open(), 'A')).doc;
    doc = T.setInstructions(doc, T.instructionsOf(doc, at(doc, 'A'))[0]?.path ?? [], {
      views: ['candidate'],
    }).doc;
    const all = rows(doc);
    const i = all.findIndex((r) => r.identifier === 'A');
    expect(all[i + 1]?.kind).toBe('instructions');
    expect(all[i + 1]?.level).toBe((all[i]?.level ?? 0) + 1);
    expect(all[i + 2]?.identifier).toBe('q1');
    expect(all[i]?.hasChildren).toBe(true);
    // Not with parts and sections only.
    expect(
      T.outlineRows(doc, { show: 'headings', collapsed: new Set() }).some(
        (r) => r.kind === 'instructions',
      ),
    ).toBe(false);
  });
});

describe('test feedback', () => {
  it('stands on the test or a part, with a Feedback (n) row at the end of the level', () => {
    let doc = open();
    doc = T.setFeedback(doc, {
      identifier: 'FB_1',
      outcomeIdentifier: 'FEEDBACK',
      access: 'atEnd',
      showHide: 'show',
      title: 'Done',
      partId: 'p1',
    }).doc;
    doc = T.setFeedback(doc, {
      identifier: T.newTestFeedbackIdentifier(doc),
      outcomeIdentifier: 'FEEDBACK',
      access: 'during',
      showHide: 'hide',
      partId: null,
    }).doc;
    expect(T.feedbackOf(doc, at(doc, 'p1')).map((f) => f.identifier)).toEqual(['FB_1']);
    expect(T.feedbackOf(doc, []).map((f) => f.identifier)).toEqual(['FB_2']);
    const all = rows(doc);
    const fb = all.filter((r) => r.kind === 'feedback');
    expect(fb.map((r) => r.key)).toEqual([T.feedbackKey(at(doc, 'p1')), T.feedbackKey([])]);
    expect(fb.map((r) => r.feedback)).toEqual([1, 1]);
    // The part's row comes after the part's last question, the test's at the very end.
    const q1 = all.findIndex((r) => r.identifier === 'q1');
    expect(all[q1 + 1]?.key).toBe(T.feedbackKey(at(doc, 'p1')));
    expect(all.at(-1)?.key).toBe(T.feedbackKey([]));
    expectValid(doc);
  });

  it('offers After each answer except on a simultaneous part (info§5.159.5)', () => {
    const doc = open();
    expect(T.duringAllowed(doc, null)).toBe(true);
    expect(T.duringAllowed(doc, 'p1')).toBe(true);
    expect(T.duringAllowed(doc, 'p2')).toBe(false);
  });

  it('the standard test score keeps feedback in a part, during, hidden', () => {
    const score: T.TestScore = {
      kind: 'percent',
      weighted: false,
      categories: [],
      feedback: [
        { threshold: 80, identifier: 'FB_1', title: 'Great', partId: 'p1', access: 'during' },
        { threshold: 0, identifier: 'FB_2', title: 'Keep going', showHide: 'hide' },
      ],
    };
    const doc = T.setScore(open(), score).doc;
    const read = T.readScore(doc);
    expect(read?.feedback).toMatchObject([
      { identifier: 'FB_1', partId: 'p1', access: 'during', showHide: 'show' },
      { identifier: 'FB_2', partId: null, access: 'atEnd', showHide: 'hide' },
    ]);
    expect(T.feedbackOf(doc, at(doc, 'p1')).length).toBe(1);
    expectValid(doc);
  });

  it('during feedback on a simultaneous part is kept, with TEST-09 during-feedback', () => {
    const doc = T.setScore(open(), {
      kind: 'sum',
      weighted: false,
      categories: [],
      feedback: [{ threshold: 1, identifier: 'FB_1', title: 'x', partId: 'p2', access: 'during' }],
    }).doc;
    expect(T.feedbackOf(doc, at(doc, 'p2'))[0]?.access).toBe('during');
    const warnings = validate(doc).filter((p) => p.ruleId === 'TEST-09');
    expect(warnings.map((w) => w.messageKey)).toContain('validation.TEST-09.during-feedback');
    // Renamed: the text and the rule that sets the value follow; a clash or a bad name is refused.
    const renamed = T.renameFeedback(doc, 'FB_1', 'GOOD');
    expect(renamed.changed).toBe(true);
    expect(T.allFeedback(renamed.doc).map((f) => f.identifier)).toEqual(['GOOD']);
    expect(T.writeTestDocument(renamed.doc)).toContain('>GOOD</qti-base-value>');
    expect(T.renameFeedback(doc, 'FB_1', '1 bad').message).toBe('feedbackRenameBad');
    const removed = T.removeFeedback(doc, 'FB_1');
    expect(removed.message).toBe('feedbackRemoved');
    expect(T.allFeedback(removed.doc)).toEqual([]);
  });
});

describe('text of instructions and test feedback (ADR 0046 aanvulling 2026-12-05)', () => {
  // impl§4.8.4: a printed variable inside a paragraph of the text ("Your score is …").
  const SOURCE = TEST.replace(
    '<qti-test-part identifier="p1"',
    `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-rubric-block view="candidate"><qti-content-body><p>Your score is <qti-printed-variable identifier="SCORE"/>.</p><ul><li>Read well</li></ul></qti-content-body></qti-rubric-block>
  <qti-test-part identifier="p1"`,
  );

  it('reads and writes the text; the first line follows; a printed variable stays in its p', () => {
    let doc = T.readTestDocument(SOURCE);
    const [source] = T.instructionsOf(doc, []);
    if (!source) throw new Error('no rubric');
    const text = T.instructionsText(doc, source.path);
    expect(text.length).toBe(2);
    // The same text on the instructions of section A.
    const added = T.addInstructions(doc, at(doc, 'A'));
    doc = added.doc;
    // A new one starts with one empty paragraph.
    expect(T.instructionsText(doc, added.selected).length).toBe(1);
    const set = T.setInstructionsText(doc, added.selected, text);
    expect(set.changed).toBe(true);
    expect(set.selected).toEqual(added.selected);
    doc = set.doc;
    expect(T.instructionsAt(doc, added.selected)?.firstLine).toBe('Your score is .');
    const xml = expectValid(doc);
    expect(xml).toMatch(
      /<qti-assessment-section identifier="A"[^>]*>\s*<qti-rubric-block[^>]*>\s*<qti-content-body>\s*<p>Your score is <qti-printed-variable identifier="SCORE"\/>/,
    );
    // An unknown path changes nothing.
    expect(T.setInstructionsText(doc, [99], text).changed).toBe(false);
  });

  it('writes the text of a test feedback, making its content body', () => {
    let doc = T.setScore(T.readTestDocument(SOURCE), {
      kind: 'sum',
      weighted: false,
      categories: [],
      feedback: [{ threshold: 1, identifier: 'FB_1', title: 'x', partId: null, access: 'atEnd' }],
    }).doc;
    const [rubric] = T.instructionsOf(doc, []);
    if (!rubric) throw new Error('no rubric');
    const text = T.instructionsText(doc, rubric.path);
    const set = T.setFeedbackText(doc, 'FB_1', text);
    expect(set.changed).toBe(true);
    doc = set.doc;
    expect(T.feedbackText(doc, 'FB_1').length).toBe(2);
    expect(T.setFeedbackText(doc, 'NOPE', text).changed).toBe(false);
    const xml = expectValid(doc);
    expect(xml).toMatch(/<qti-test-feedback[^>]*identifier="FB_1"[\s\S]*?<p>Your score is/);
  });
});

describe('XSD (asi-3.0.1, libxml2)', () => {
  it('every test written above is valid', async () => {
    expect(Object.keys(written).length).toBeGreaterThan(2);
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
