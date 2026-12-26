import { parseTest } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import type { Attention, AttentionList } from '../package/attention';
import { PACKAGE_LIST_TEXTS } from '../package/texts';
import { placeInTest, problemsElsewhere, problemsOfTest, rowKeyOfPlace } from './testProblemPlaces';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
// No white space between the elements, so the row keys are the plain indices.
const xml = `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-test xmlns="${NS}" identifier="exam" title="Exam"><qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="sA" title="A" visible="true"><qti-assessment-item-ref identifier="q1" href="items/q1.xml"/></qti-assessment-section></qti-test-part></qti-assessment-test>`;

const entry = (key: string, rule: string): Attention => ({
  key,
  rule,
  severity: 'error',
  text: rule,
  place: '',
  qn: rule,
  fixes: [],
  path: null,
});
const list = {
  groups: [
    { scope: 'test', path: 'tests/exam.xml', entries: [entry('a', 'AUTH-22')] },
    { scope: 'test', path: 'sections/x.xml', entries: [entry('b', 'AUTH-01')] },
    { scope: 'question', path: 'items/q1.xml', entries: [entry('c', 'ALT-01')] },
  ],
} as unknown as AttentionList;

describe('the problems of an open test (Problems panel)', () => {
  it('takes the reports in the file of this test only', () => {
    expect(problemsOfTest(list, 'tests/exam.xml').map((e) => e.rule)).toEqual(['AUTH-22']);
    expect(problemsOfTest(list, 'tests/other.xml')).toEqual([]);
  });

  it('finds the row of the place a report is about', () => {
    const root = parseTest(xml).root;
    expect(rowKeyOfPlace(root, { kind: 'test', identifier: 'exam' })).toBe('root');
    expect(rowKeyOfPlace(root, { kind: 'part', identifier: 'p1' })).toBe('0');
    expect(rowKeyOfPlace(root, { kind: 'section', identifier: 'sA' })).toBe('0.0');
    expect(rowKeyOfPlace(root, { kind: 'item-ref', identifier: 'q1' })).toBe('0.0.0');
    expect(rowKeyOfPlace(root, { kind: 'item-ref', identifier: 'nope' })).toBeNull();
  });

  it('names the place in teacher words with its title, not by kind and identifier (walkthrough 2026-12-25)', () => {
    const root = parseTest(xml).root;
    expect(placeInTest(root, { kind: 'section', identifier: 'sA' })).toBe('In: section “A”');
    expect(placeInTest(root, { kind: 'section', identifier: 'nope' })).toBeNull();
  });
});

describe('Check on a test says what the status bar says (hand test 2026-12-23)', () => {
  it('names the problems of the rest of the package, in words of a test', () => {
    const own = problemsOfTest(list, 'tests/exam.xml');
    // The status bar counts the three errors of the package; the test has one of its own.
    const elsewhere = problemsElsewhere({ errors: 3, warnings: 0 }, own);
    expect(elsewhere).toBe(2);
    // The panel says it in the words of the status bar (TestProblems.tsx, packageList.problems.elsewhere).
    expect(PACKAGE_LIST_TEXTS['packageList.problems.elsewhere']).toBe(
      'The rest of the package has {{count}} things to look at, as the status bar says.',
    );
    // A note of the test itself does not take the place of a problem elsewhere.
    const note = { ...own[0], severity: 'note' } as Attention;
    expect(problemsElsewhere({ errors: 1, warnings: 1 }, [note])).toBe(2);
    expect(problemsElsewhere({ errors: 1, warnings: 0 }, own)).toBe(0);
    expect(problemsElsewhere(null, own)).toBe(0);
  });

  it('counts the to-dos of the items too, as the status bar does (hand test 2026-12-25, L-n6)', () => {
    const own = problemsOfTest(list, 'tests/exam.xml');
    // A test without errors of its own, with 4 to-dos in an item: not "No problems in this test" alone.
    expect(problemsElsewhere({ errors: 0, warnings: 0, todo: 4 }, [])).toBe(4);
    // A to-do of the test itself is listed, so it is not counted again.
    const todo = { ...own[0], severity: 'note', todo: true } as Attention;
    expect(problemsElsewhere({ errors: 0, warnings: 0, todo: 1 }, [todo])).toBe(0);
  });
});
