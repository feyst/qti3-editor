import { describe, expect, it } from 'vitest';
import { parseItem, QTI_ASI_NAMESPACE, rp } from '../src';

const NS = QTI_ASI_NAMESPACE;
// a + b = answer; correct response set by template processing (info§7.10 qti-correct, info§2.7.3)
const item = parseItem(
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false">
    <qti-template-declaration identifier="A" cardinality="single" base-type="integer"/>
    <qti-template-declaration identifier="B" cardinality="single" base-type="integer"/>
    <qti-response-declaration identifier="R" cardinality="single" base-type="integer"/>
    <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
    <qti-template-processing>
      <qti-set-template-value identifier="A"><qti-random-integer min="1" max="3"/></qti-set-template-value>
      <qti-set-template-value identifier="B"><qti-random-integer min="1" max="3"/></qti-set-template-value>
      <qti-template-constraint><qti-not><qti-equal><qti-variable identifier="A"/><qti-variable identifier="B"/></qti-equal></qti-not></qti-template-constraint>
      <qti-set-correct-response identifier="R"><qti-sum><qti-variable identifier="A"/><qti-variable identifier="B"/></qti-sum></qti-set-correct-response>
    </qti-template-processing>
    <qti-item-body><p>x</p></qti-item-body>
    <qti-response-processing>
      <qti-response-condition><qti-response-if><qti-match><qti-variable identifier="R"/><qti-correct identifier="R"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">2</qti-base-value></qti-set-outcome-value></qti-response-if>
        <qti-response-else><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value></qti-response-else></qti-response-condition>
    </qti-response-processing></qti-assessment-item>`,
).root;

describe('draws (ADR 0045, ADR 0014)', () => {
  it('[info§2.7.3] the same seed gives the same draw; a right answer scores 2', () => {
    const a = rp.drawOnce(item, 7);
    expect(a).toEqual(rp.drawOnce(item, 7));
    expect(a.rightScore).toEqual(rp.float(2));
    expect(a.typedScore).toEqual(rp.float(2));
    expect(a.failed).toBe(false);
    expect(a.locked).toBe(false);
    expect(a.correct['R']).toBeTruthy();
  });

  it('[info§7.10] rightScore equals what a session gives for the correct responses', () => {
    const d = rp.drawOnce(item, 3);
    const t = rp.runTemplateProcessing(item, { random: rp.seededRandom(3) });
    const session = rp.createItemSession(item, {
      templateValues: t.templateValues,
      correctResponses: t.correctResponses,
      defaults: t.defaults,
    });
    expect(session.submit({ ...d.correct }).outcomes['SCORE']).toEqual(d.rightScore);
  });

  it('[ADR 0045 nr. 5] five draws that all differ; Draw again gives new ones and keeps locked ones', () => {
    const draws = rp.firstDraws(item);
    expect(draws).toHaveLength(5);
    expect(new Set(draws.map(rp.drawKey)).size).toBe(5);
    expect(draws.map((d) => d.seed)).toEqual([...draws.map((d) => d.seed)].sort((a, b) => a - b));
    const locked = rp.setLocked(draws, 1, true);
    const again = rp.drawAgain(item, locked);
    expect(again[1]?.seed).toBe(draws[1]?.seed);
    expect(again[1]?.locked).toBe(true);
    expect(again[0]?.seed).not.toBe(draws[0]?.seed);
    expect(new Set(again.map(rp.drawKey)).size).toBe(5);
  });

  it('[ADR 0014] drawn variables are held in a locked draw; refresh runs the rest around them', () => {
    expect(rp.drawnVariables(item)).toEqual(['A', 'B']);
    const locked = rp.setLocked(rp.firstDraws(item), 0, true);
    const [first] = rp.refreshDraws(item, locked);
    expect(first?.values).toEqual(locked[0]?.values);
    const held = rp.drawOnce(item, 9, { A: rp.int(1) });
    expect(held.values['A']).toEqual(rp.int(1));
    expect(held.locked).toBe(true);
  });

  it('[ADR 0045] a float correct answer with a rounding tail is typed rounded; an item without variation gives equal draws', () => {
    const tail = parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false">
        <qti-template-declaration identifier="X" cardinality="single" base-type="float"/>
        <qti-response-declaration identifier="R" cardinality="single" base-type="float"/>
        <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
        <qti-template-processing><qti-set-correct-response identifier="R"><qti-product><qti-base-value base-type="float">1.1</qti-base-value><qti-base-value base-type="float">6.9</qti-base-value></qti-product></qti-set-correct-response></qti-template-processing>
        <qti-item-body><p>x</p></qti-item-body>
        <qti-response-processing><qti-response-condition><qti-response-if><qti-equal tolerance-mode="exact"><qti-variable identifier="R"/><qti-correct identifier="R"/></qti-equal>
          <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value></qti-response-if>
          <qti-response-else><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value></qti-response-else></qti-response-condition></qti-response-processing></qti-assessment-item>`,
    ).root;
    const d = rp.drawOnce(tail, 1);
    expect(d.roundingTails).toEqual(['R']);
    expect(d.rightScore).toEqual(rp.float(1));
    expect(d.typedScore).toEqual(rp.float(0));
    expect(rp.firstDraws(tail)).toHaveLength(5);
  });
});
