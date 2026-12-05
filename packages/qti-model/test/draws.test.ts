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

describe('drawTemplate / drawSet (ADR 0045, ADR 0014)', () => {
  it('[info§2.7.3] the same seed gives the same draw; a right answer scores 2', () => {
    const a = rp.drawTemplate(item, 7);
    const b = rp.drawTemplate(item, 7);
    expect(a).toEqual(b);
    expect(a.rightScore).toEqual(rp.float(2));
    expect(a.constraintsFailed).toBe(false);
    expect(a.correctResponses['R']).toBeTruthy();
  });

  it('[ADR 0045 nr. 5] five draws that all differ; keep and startAt give "Draw again"', () => {
    const s = rp.drawSet(item);
    expect(s.draws).toHaveLength(5);
    const sig = new Set(s.draws.map((d) => JSON.stringify(d.templateValues)));
    expect(sig.size).toBe(5);
    const first = s.draws[0]?.seed ?? -1;
    const again = rp.drawSet(item, { keep: [first], startAt: s.next });
    expect(again.draws[0]?.seed).toBe(first);
    expect(again.draws).toHaveLength(5);
    expect(
      again.draws.slice(1).every((d) => !s.draws.slice(1).some((o) => o.seed === d.seed)),
    ).toBe(true);
  });

  it('[ADR 0014] a locked template value stays fixed in every draw', () => {
    const s = rp.drawSet(item, { count: 3, lockedTemplateValues: { A: rp.int(1) } });
    for (const d of s.draws) expect(d.templateValues['A']).toEqual(rp.int(1));
  });

  it('an item without variation gives fewer draws instead of looping', () => {
    const fixed = parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`,
    ).root;
    expect(rp.drawSet(fixed, { maxSeeds: 20 }).draws).toHaveLength(1);
  });
});
