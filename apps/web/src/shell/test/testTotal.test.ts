// Desktop walkthrough 2026-12-24, M1: Finish test without handing in a question said "Score: 0 of
// 0 points". Outcome processing runs only when responses are submitted (info§5.102), so MAXSCORE
// still has its default; the highest score of the test is what qti-sum(qti-outcome-maximum SCORE)
// gives (info§2.11.2.7), and the editor's session computes it.
import { withComputedMaximum } from '@qti3-editor/editor';
import { parseItem, parseXml, QTI_ASI_NAMESPACE, rp } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { shownOutcomes, testTotal } from './testTotal';

const NS = QTI_ASI_NAMESPACE;
const item = (id: string) =>
  withComputedMaximum(
    parseItem(`<qti-assessment-item xmlns="${NS}" identifier="${id}" title="t" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`).root,
  );
const test = rp.writeTestScore(
  parseXml(`<qti-assessment-test xmlns="${NS}" identifier="t" title="T">
  <qti-test-part identifier="p" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S" title="S" visible="true">
      <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="q2.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`).root,
  { kind: 'sum', weighted: false, categories: [], feedback: [] },
);
const run = (answer: 'skip' | 'right') =>
  rp.runTest(test, { items: { 'q1.xml': item('q1'), 'q2.xml': item('q2') }, answer: () => answer });

describe('Try the test: the total at the end', () => {
  it('[info§2.11.2.7] Finish test without handing in anything: 0 of the highest score, not 0 of 0 (M1)', () => {
    const r = run('skip');
    expect(testTotal(r.outcomes, r.session)).toEqual({ score: '0', max: 2 });
  });
  it('after handing in, the MAXSCORE of outcome processing', () => {
    const r = run('right');
    expect(testTotal(r.outcomes, r.session)).toEqual({ score: '2', max: 2 });
  });
  it('[info§2.11.2.7] the table shows the same highest score as the total when nothing was handed in (M3)', () => {
    const r = run('skip');
    expect(shownOutcomes(r.outcomes, r.session)['MAXSCORE']).toMatchObject({ value: 2 });
    // What the rules read stays as the session has it.
    expect(r.outcomes['MAXSCORE']).toMatchObject({ value: 0 });
  });
});
