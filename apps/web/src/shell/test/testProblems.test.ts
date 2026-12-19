import { parseTest } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import type { Attention, AttentionList } from '../package/attention';
import { problemsOfTest, rowKeyOfPlace } from './testProblems';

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
});
