import { describe, expect, it } from 'vitest';
import { parseXml, QTI_ASI_NAMESPACE, rp, type XmlElement } from '../src';

const NS = QTI_ASI_NAMESPACE;
const item = (id: string, feedback: boolean): XmlElement =>
  parseXml(
    `<qti-assessment-item xmlns="${NS}" identifier="${id}" title="Item ${id}" adaptive="false" time-dependent="false">
      <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
      <qti-outcome-declaration identifier="FB" cardinality="single" base-type="identifier"/>
      <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
      <qti-item-body><p>x</p>${
        feedback
          ? '<qti-feedback-block outcome-identifier="FB" identifier="ok" show-hide="show"><qti-content-body><p>Right</p></qti-content-body></qti-feedback-block>'
          : ''
      }</qti-item-body>
    </qti-assessment-item>`,
  ).root;

const questions = ['a', 'b', 'c', 'd'].map((id, i) => ({
  path: `items/${id}.xml`,
  item: item(id, i % 2 === 0),
}));

describe('Try every question now, in pieces (ADR 0052; FB-01 via previewScenarios)', () => {
  it('[FB-01] a step runs the next questions only; the old state stays untouched', () => {
    const s0 = rp.startTryAll(questions);
    expect(rp.tryAllProgress(s0)).toEqual({ total: 4, tried: 0, remaining: 4, finished: false });
    const one = rp.stepTryAll(s0);
    expect(one.done.map((r) => r.path)).toEqual(['items/a.xml']);
    expect(one.done[0]).toMatchObject({ identifier: 'a', title: 'Item a' });
    expect(one.done[0]?.signals.map((s) => s.kind)).toEqual(['feedback-not-shown']);
    expect(rp.tryAllProgress(s0).tried).toBe(0); // pure
    const two = rp.stepTryAll(one.state, { count: 2 });
    expect(two.done.map((r) => r.path)).toEqual(['items/b.xml', 'items/c.xml']);
    const rest = rp.stepTryAll(two.state, { count: 10 });
    expect(rest.done.map((r) => r.path)).toEqual(['items/d.xml']);
    expect(rp.tryAllProgress(rest.state)).toEqual({
      total: 4,
      tried: 4,
      remaining: 0,
      finished: true,
    });
    expect(rp.stepTryAll(rest.state, { count: 3 }).done).toEqual([]);
  });

  it('a time budget stops a step, but at least one question always runs', () => {
    let t = 0;
    const now = (): number => (t += 10);
    const r = rp.stepTryAll(rp.startTryAll(questions), { count: 10, budgetMs: 15, now });
    expect(r.done.length).toBe(2); // started at 10, after the first run 20 -> 10 ms; after second 30 -> 20 >= 15
    const zero = rp.stepTryAll(rp.startTryAll(questions), { count: 10, budgetMs: 0, now });
    expect(zero.done).toHaveLength(1);
  });

  it('[PREV-*] summary: per kind the places and the questions; "15 places in 10 questions"', () => {
    const done = rp.stepTryAll(rp.startTryAll(questions), { count: 4 }).state;
    const s = rp.summarizeTryAll(done);
    expect(s.kinds).toEqual([
      { kind: 'feedback-not-shown', ruleId: 'FB-01', places: 2, questions: 2 },
    ]);
    expect(s).toMatchObject({ withSignals: 2, failed: 0, progress: { finished: true } });
  });

  it('a fix: restart one question, or replace its item, and only that one runs again', () => {
    const all = rp.stepTryAll(rp.startTryAll(questions), { count: 4 }).state;
    const again = rp.restartTryAll(all, ['items/a.xml']);
    expect(rp.tryAllProgress(again)).toMatchObject({ tried: 3, remaining: 1 });
    expect(rp.stepTryAll(again, { count: 5 }).done.map((r) => r.path)).toEqual(['items/a.xml']);
    const fixed = rp.replaceTryAllItem(all, 'items/a.xml', item('a', false));
    const rerun = rp.stepTryAll(fixed, { count: 5 });
    expect(rerun.done[0]?.signals).toEqual([]);
    expect(rp.summarizeTryAll(rerun.state).withSignals).toBe(1);
  });

  it('a question the engine fails on is reported and does not stop the others', () => {
    const broken = { path: 'items/x.xml', item: { ...item('x', true), children: null } as never };
    const s = rp.stepTryAll(rp.startTryAll([broken, ...questions]), { count: 5 });
    expect(s.done[0]?.failed?.code).toBe('try-all.failed');
    expect(s.done).toHaveLength(5);
    expect(rp.summarizeTryAll(s.state).failed).toBe(1);
  });

  it('scenarios go to previewScenarios: feedback shown in one scenario is not reported', () => {
    const q = [{ path: 'items/a.xml', item: item('a', true) }];
    const r = rp.stepTryAll(rp.startTryAll(q, { scenarios: [[{}], [{}]] }));
    expect(r.done[0]?.signals[0]?.detail.scenarios).toBe(2);
  });
});
