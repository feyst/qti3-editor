import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseItem, parseXml, QTI_ASI_NAMESPACE, rp, type XmlElement } from '../src';

const NS = QTI_ASI_NAMESPACE;
const test = parseXml(
  readFileSync(
    join(__dirname, '../../../docs/besluiten/voorbeelden/0037-sectiescore-sprong.xml'),
    'utf8',
  ),
).root;
const itemXml = (id: string): XmlElement =>
  parseItem(
    `<qti-assessment-item xmlns="${NS}" identifier="${id}" title="t" time-dependent="false">
    <qti-response-declaration identifier="R" cardinality="single" base-type="integer"><qti-correct-response><qti-value>4</qti-value></qti-correct-response></qti-response-declaration>
    <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"/>
    <qti-item-body><p>x</p></qti-item-body>
    <qti-response-processing><qti-response-condition><qti-response-if><qti-match><qti-variable identifier="R"/><qti-correct identifier="R"/></qti-match>
      <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value></qti-response-if>
      <qti-response-else><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value></qti-response-else></qti-response-condition></qti-response-processing></qti-assessment-item>`,
  ).root;
const items = Object.fromEntries(
  ['q01', 'q02', 'q03', 'q04', 'q05'].map((q) => [`items/${q}.xml`, itemXml(q)]),
);
const score = (o: Readonly<Record<string, rp.Value>>, id: string): unknown =>
  (o[id] as rp.SingleValue | null)?.value;

describe('runTest and the per-rule record of a session (ADR 0046 slice 2, ADR 0037 §2)', () => {
  it('[ADR 0037 §2] a low section score jumps over B: decision with index, occurrence, values and skipped', () => {
    const run = rp.runTest(test, {
      items,
      answer: (item) => (item === 'q01' ? 'right' : 'wrong'),
    });
    const d = run.decisions.find((x) => x.kind === 'branch-rule' && x.owner === 'S_A');
    expect(d).toMatchObject({
      index: 0,
      occurrence: 1,
      result: true,
      effect: 'jump',
      target: 'S_C',
      skipped: [{ identifier: 'q04', occurrence: 1 }],
    });
    expect(score(d?.values ?? {}, 'SCORE_S_A')).toBe(1);
    const q4 = run.items.find((i) => i.identifier === 'q04');
    expect(q4).toMatchObject({
      status: 'skipped',
      skippedBy: { rule: 'branch-rule', owner: 'S_A', index: 0 },
    });
    expect(score(run.outcomes, 'SCORE')).toBe(1);
  });

  it('[ADR 0037 §2] enough points: no jump, B is presented', () => {
    const run = rp.runTest(test, { items });
    const d = run.decisions.find((x) => x.owner === 'S_A');
    expect(d).toMatchObject({ result: false, skipped: [] });
    expect(score(d?.values ?? {}, 'SCORE_S_A')).toBe(3);
    expect(run.items.every((i) => i.status === 'presented')).toBe(true);
  });

  it('[info§2.9] the outcome trace gives, per top-level rule, what it set in the last run', () => {
    const run = rp.runTest(test, { items, answer: () => 'right' });
    expect(run.outcomeTrace.map((r) => r.ruleIndex)).toEqual([0, 1]);
    expect(score(run.outcomeTrace[0]?.set ?? {}, 'SCORE_S_A')).toBe(3);
    expect(score(run.outcomeTrace[1]?.set ?? {}, 'SCORE')).toBe(5);
  });

  it('skip moves on without a submission', () => {
    const run = rp.runTest(test, { items, answer: () => 'skip' });
    expect(run.items.every((i) => !i.attempted)).toBe(true);
    expect(score(run.outcomes, 'SCORE')).toBe(0);
  });

  it('[info§7.5, ADR 0036] an item from a qti-assessment-section-ref counts in MAXSCORE and SCORE', () => {
    const t = parseXml(`<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
      <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
      <qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float"/>
      <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
        <qti-assessment-section identifier="A" title="A" visible="true"><qti-assessment-item-ref identifier="q01" href="items/q01.xml"/><qti-assessment-item-ref identifier="q02" href="items/q02.xml"/></qti-assessment-section>
        <qti-assessment-section-ref identifier="R" href="extra.xml"/>
        <qti-assessment-section identifier="C" title="C" visible="true"><qti-assessment-item-ref identifier="q05" href="items/q05.xml"/></qti-assessment-section>
      </qti-test-part>
      <qti-outcome-processing>
        <qti-set-outcome-value identifier="SCORE"><qti-sum><qti-test-variables variable-identifier="SCORE"/></qti-sum></qti-set-outcome-value>
        <qti-set-outcome-value identifier="MAXSCORE"><qti-sum><qti-outcome-maximum outcome-identifier="SCORE"/></qti-sum></qti-set-outcome-value>
      </qti-outcome-processing></qti-assessment-test>`).root;
    const extra = parseXml(
      `<qti-assessment-section xmlns="${NS}" identifier="X" title="X" visible="true"><qti-assessment-item-ref identifier="q06" href="items/q06.xml"/></qti-assessment-section>`,
    ).root;
    const all = { ...items, 'items/q06.xml': itemXml('q06') };
    const run = rp.runTest(t, { items: all, sections: { 'extra.xml': extra } });
    expect(run.items.map((i) => i.identifier)).toContain('q06');
    expect(score(run.outcomes, 'MAXSCORE')).toBe(4);
    expect(score(run.outcomes, 'SCORE')).toBe(4);
  });
});

// Doorloop "punten geven" 2026-12-12, punt 1: "All wrong" in Try the test gave full marks for every
// question with more than one value. The fixtures are the XML the editor saved in that walk: a
// multiple choice with points per answer (map_response), a match with points per pair
// (map_response) and a gap match scored right or wrong (2 points), in one test that sums SCORE.
describe('runTest with wrong answers for questions with more than one value (ADR 0046 slice 2)', () => {
  const dir = join(__dirname, 'fixtures/try-all-wrong');
  const read = (f: string) => readFileSync(join(dir, f), 'utf8');
  const walkTest = parseXml(read('test.xml')).root;
  const walkItems = Object.fromEntries(
    ['q1', 'q2', 'q3'].map((q) => [`items/${q}.xml`, parseItem(read(`items/${q}.xml`)).root]),
  );

  it('[ADR 0046] all right gives the maximum, 6 of 6', () => {
    const run = rp.runTest(walkTest, { items: walkItems, answer: () => 'right' });
    expect(score(run.outcomes, 'SCORE')).toBe(6);
    expect(score(run.outcomes, 'MAXSCORE')).toBe(6);
  });

  it('[ADR 0046] all wrong gives 0 of 6, not the maximum', () => {
    const run = rp.runTest(walkTest, { items: walkItems, answer: () => 'wrong' });
    expect(run.items.filter((i) => i.attempted)).toHaveLength(3);
    expect(score(run.outcomes, 'SCORE')).toBe(0);
    expect(score(run.outcomes, 'MAXSCORE')).toBe(6);
  });

  it('[ADR 0046] a wrong answer with more than one value has none of the correct values', () => {
    const correct: Record<string, rp.Value> = {
      MULTI: { cardinality: 'multiple', baseType: 'identifier', value: ['ChoiceA', 'ChoiceC'] },
      ORDER: { cardinality: 'ordered', baseType: 'identifier', value: ['A', 'B'] },
      PAIRS: { cardinality: 'multiple', baseType: 'directedPair', value: [['GT1', 'G1']] },
    };
    for (const v of Object.values(rp.wrongResponses(correct)))
      expect(v).toMatchObject({ value: [] });
  });
});
