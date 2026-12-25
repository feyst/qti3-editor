// @vitest-environment jsdom
// The items of a section file count in the Test score sheet and its maximum (info§7.5: section
// refs, read-only here; ADR 0046 §6; ADR 0029 §3: the maximum of a template item).
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Doc } from '../store';
import { createTestRuntime } from '../testing';
import { ScoreSheet } from './ScoreSheet';
import { useTestStore } from './state';
import { tryReadTest } from './testDocs';

afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (n: number, points: number) =>
  `<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false">
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="${String(points)}"/>
  <qti-item-body><p>Question</p></qti-item-body>
</qti-assessment-item>`;

/** A multiple choice question on match_correct: no MAXSCORE, no normal-maximum. */
const TEMPLATE_ITEM = `<qti-assessment-item xmlns="${NS}" identifier="q4" title="Question 4" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

const EXAM = `<qti-assessment-test xmlns="${NS}" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <qti-assessment-item-ref identifier="q4" href="../items/q4.xml"/>
    </qti-assessment-section>
    <qti-assessment-section-ref identifier="extra" href="../sections/extra.xml"/>
  </qti-test-part>
</qti-assessment-test>`;

const EXTRA = `<qti-assessment-section xmlns="${NS}" identifier="extra" title="Extra" visible="true">
  <qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/>
  <qti-assessment-item-ref identifier="q3" href="../items/q3.xml"><qti-weight identifier="WEIGHT" value="2"/></qti-assessment-item-ref>
</qti-assessment-section>`;

const FILES: Record<string, string> = {
  'sections/extra.xml': EXTRA,
  'items/q1.xml': item(1, 1),
  'items/q2.xml': item(2, 2),
  'items/q3.xml': item(3, 3),
  'items/q4.xml': TEMPLATE_ITEM,
};

describe('Test score sheet with a section file', () => {
  it('[info§7.5] lists its items with their points, the weight read-only, and counts them in the maximum', () => {
    const { runtime, wrapper } = createTestRuntime();
    vi.spyOn(runtime.controller, 'packageText').mockImplementation((path) => FILES[path] ?? null);
    const doc = tryReadTest(EXAM);
    if (!doc) throw new Error('not read');
    useTestStore.getState().open('t1', doc, 'tests/exam.xml');
    const { container } = render(<ScoreSheet doc={{ id: 't1' } as Doc} />, { wrapper });

    const row = (id: string) => container.querySelector(`[data-score-item="${id}"]`);
    expect(container.querySelectorAll('[data-score-item]')).toHaveLength(4);
    // The template item: 1 point, computed from its question.
    expect(row('q4')?.querySelector('td')?.textContent).toBe('1');
    expect(row('q3')?.getAttribute('data-in-file')).toBe('../sections/extra.xml');
    expect(row('q3')?.querySelector('input')).toBeNull();
    expect(row('q3')?.querySelector('td:last-child')?.textContent).toBe('6');
    // 1 + 1 + 2 + 3 × 2
    expect(container.querySelector('[data-score-max]')?.textContent).toBe('10');
    // An empty weight counts as 1, and the field says so (walkthrough test compose 2026-12-23).
    const weight = row('q1')?.querySelector('input');
    expect(weight?.value).toBe('');
    expect(weight?.placeholder).toBe('1');
  });

  it('[info§2.11.2.7] shows the total of the items with points and how many have none', () => {
    const { runtime, wrapper } = createTestRuntime();
    vi.spyOn(runtime.controller, 'packageText').mockImplementation((path) =>
      path === 'items/q2.xml' ? null : (FILES[path] ?? null),
    );
    const doc = tryReadTest(EXAM);
    if (!doc) throw new Error('not read');
    useTestStore.getState().open('t2', doc, 'tests/exam.xml');
    const { container } = render(<ScoreSheet doc={{ id: 't2' } as Doc} />, { wrapper });
    // 1 + 1 + 3 × 2, without q2.
    expect(container.querySelector('[data-score-max]')?.textContent).toBe(
      'Total 8 points · 1 item without points',
    );
  });
});
