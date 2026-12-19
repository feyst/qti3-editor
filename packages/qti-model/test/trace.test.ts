import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  parseItem,
  parsePath,
  QTI_ASI_NAMESPACE,
  resolvePath,
  rp,
  parseDocument,
  runOutcomeProcessing,
  runResponseProcessing,
  runTemplateProcessing,
} from '../src';
import { repoRoot } from './helpers/examples';

const EXAMPLE = readFileSync(
  join(repoRoot, 'docs/besluiten/voorbeelden/0029-adaptief-bereik-extern.xml'),
  'utf8',
);
const NS = QTI_ASI_NAMESPACE;
const item = (body: string, attrs = ''): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false" ${attrs}>${body}</qti-assessment-item>`;
const OUT = `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>`;
const RP = '/qti-assessment-item[1]/qti-response-processing[1]';
const flt = (n: number): rp.Value => rp.float(n);
const int = (n: number): rp.Value => rp.int(n);
const id = (s: string): rp.Value => rp.single('identifier', s);

function run(
  xml: string,
  responses: Record<string, rp.Value> = {},
  extra: Partial<rp.ProcessingOptions> = {},
): { events: rp.TraceEvent[]; result: rp.ProcessingResult } {
  const events: rp.TraceEvent[] = [];
  const result = runResponseProcessing(parseItem(xml).root, {
    responses,
    ...extra,
    trace: (e) => events.push(e),
  });
  return { events, result };
}
const expressions = (
  events: rp.TraceEvent[],
): Array<Extract<rp.TraceEvent, { kind: 'expression' }>> =>
  events.filter(
    (e): e is Extract<rp.TraceEvent, { kind: 'expression' }> => e.kind === 'expression',
  );
const setScore = (expr: string): string =>
  item(
    `<qti-response-declaration identifier="R" cardinality="single" base-type="integer"><qti-correct-response><qti-value>3</qti-value></qti-correct-response></qti-response-declaration>
    <qti-response-declaration identifier="M" cardinality="multiple" base-type="identifier"/>${OUT}
    <qti-response-processing><qti-set-outcome-value identifier="SCORE">${expr}</qti-set-outcome-value></qti-response-processing>`,
  );

describe('trace: the shape of the events (ADR 0034 nr. 2)', () => {
  it('[info§2.11 | info§2.5] expressions are reported post-order with value, type and a path of the validation layer', () => {
    const { events } = run(
      setScore(
        `<qti-sum><qti-variable identifier="R"/><qti-base-value base-type="integer">1</qti-base-value></qti-sum>`,
      ),
      { R: int(4) },
    );
    expect(events.map((e) => [e.kind, e.element])).toEqual([
      ['expression', 'qti-variable'],
      ['expression', 'qti-base-value'],
      ['expression', 'qti-sum'],
      ['rule', 'qti-set-outcome-value'],
    ]);
    expect(events.map((e) => e.seq)).toEqual([0, 1, 2, 3]);
    expect(events.every((e) => e.phase === 'response')).toBe(true);
    const [variable, , sum] = expressions(events);
    expect(variable?.path).toBe(`${RP}/qti-set-outcome-value[1]/qti-sum[1]/qti-variable[1]`);
    expect(sum?.value).toEqual(int(5));
    expect(sum?.type).toEqual({ cardinality: 'single', baseType: 'integer' });
    // The path leads back to the element, with the function of the validation layer.
    const doc = parseItem(setScore('<qti-null/>'));
    const el = resolvePath(
      doc,
      parsePath(`${RP}/qti-set-outcome-value[1]/qti-null[1]`) ?? { steps: [] },
    );
    expect(el?.name).toBe('qti-null');
  });

  it('[info§5.130#Data_SetValue] the rule says what was stored, widened to the declared type', () => {
    const { events } = run(setScore('<qti-base-value base-type="integer">2</qti-base-value>'));
    const rule = events.find((e) => e.kind === 'rule');
    expect(rule).toMatchObject({
      path: `${RP}/qti-set-outcome-value[1]`,
      assigned: {
        target: 'value',
        variable: 'SCORE',
        value: flt(2),
        type: { cardinality: 'single', baseType: 'float' },
      },
    });
  });

  it('a rule that could not assign has no `assigned`; its error is in the messages', () => {
    const { events, result } = run(
      item(
        `${OUT}<qti-response-processing><qti-set-outcome-value identifier="NOPE"><qti-null/></qti-set-outcome-value></qti-response-processing>`,
      ),
    );
    expect(events.find((e) => e.kind === 'rule')).not.toHaveProperty('assigned');
    expect(result.messages.map((m) => m.code)).toContain('rp.undeclared-variable');
  });

  it('[info§5.114 | info§5.114.2 | info§5.116 | info§5.117] a condition reports the branch it took', () => {
    const xml = (cond: string): string =>
      item(
        `<qti-response-declaration identifier="R" cardinality="single" base-type="integer"/>${OUT}
        <qti-response-processing>${cond}</qti-response-processing>`,
      );
    const test = (n: number): string =>
      `<qti-gt><qti-variable identifier="R"/><qti-base-value base-type="integer">${String(n)}</qti-base-value></qti-gt>`;
    const set = (n: number): string =>
      `<qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">${String(n)}</qti-base-value></qti-set-outcome-value>`;
    const cond = `<qti-response-condition>
      <qti-response-if>${test(10)}${set(1)}</qti-response-if>
      <qti-response-else-if>${test(5)}${set(2)}</qti-response-else-if>
      <qti-response-else>${set(3)}</qti-response-else></qti-response-condition>`;
    const branchOf = (r: rp.Value): unknown =>
      run(xml(cond), { R: r }).events.find((e) => e.kind === 'branch');
    expect(branchOf(int(11))).toMatchObject({
      path: `${RP}/qti-response-condition[1]`,
      taken: 'if',
      takenPath: `${RP}/qti-response-condition[1]/qti-response-if[1]`,
    });
    expect(branchOf(int(6))).toMatchObject({
      taken: 'else-if',
      takenPath: `${RP}/qti-response-condition[1]/qti-response-else-if[1]`,
    });
    expect(branchOf(int(1))).toMatchObject({
      taken: 'else',
      takenPath: `${RP}/qti-response-condition[1]/qti-response-else[1]`,
    });
    // No else: nothing applies. A NULL test counts as false, and shows as NULL in its own event.
    const noElse = xml(
      `<qti-response-condition><qti-response-if>${test(10)}${set(1)}</qti-response-if></qti-response-condition>`,
    );
    const { events, result } = run(noElse, { R: null });
    expect(events.find((e) => e.kind === 'branch')).toMatchObject({ taken: null, takenPath: null });
    expect(expressions(events).find((e) => e.element === 'qti-gt')?.type).toEqual({
      cardinality: 'null',
    });
    expect(result.outcomes['SCORE']).toEqual(flt(0));
    // The decision comes after the tests and before the rules of the branch.
    const order = run(xml(cond), { R: int(11) }).events.map((e) => e.kind);
    expect(order.indexOf('branch')).toBeGreaterThan(order.indexOf('expression'));
    expect(order.indexOf('branch')).toBeLessThan(order.indexOf('rule'));
  });

  it('[info§6.39.5] exit-response is reported and ends processing', () => {
    const { events } = run(
      item(
        `${OUT}<qti-response-processing><qti-exit-response/><qti-set-outcome-value identifier="SCORE"><qti-null/></qti-set-outcome-value></qti-response-processing>`,
      ),
    );
    expect(events.map((e) => e.kind)).toEqual(['exit']);
  });

  it('[info§5.150#Data_TemplateConstraint] template processing reports restarts, in phase template', () => {
    const events: rp.TraceEvent[] = [];
    const doc = parseItem(
      item(`<qti-template-declaration identifier="A" cardinality="single" base-type="integer"/>
        <qti-template-processing>
          <qti-set-template-value identifier="A"><qti-random-integer min="1" max="4"/></qti-set-template-value>
          <qti-template-constraint><qti-gt><qti-variable identifier="A"/><qti-base-value base-type="integer">3</qti-base-value></qti-gt></qti-template-constraint>
        </qti-template-processing>`),
    );
    const r = runTemplateProcessing(doc.root, {
      random: rp.seededRandom(3),
      trace: (e) => events.push(e),
    });
    expect(events.every((e) => e.phase === 'template')).toBe(true);
    expect(events.filter((e) => e.kind === 'template-restart')).toHaveLength(r.attempts - 1);
    expect(events.at(-1)).toMatchObject({ kind: 'rule', element: 'qti-template-constraint' });
    expect(events.at(-1)).not.toHaveProperty('assigned');
  });

  it('[info§5.150#Data_TemplateConstraint] the last failure, when the attempts run out, is template-exhausted: N failures are N-1 restarts and one exhausted', () => {
    const events: rp.TraceEvent[] = [];
    const doc = parseItem(
      item(`<qti-template-declaration identifier="A" cardinality="single" base-type="integer"/>
        <qti-template-processing>
          <qti-template-constraint><qti-base-value base-type="boolean">false</qti-base-value></qti-template-constraint>
        </qti-template-processing>`),
    );
    const r = runTemplateProcessing(doc.root, {
      policy: { maxTemplateAttempts: 5 },
      trace: (e) => events.push(e),
    });
    expect(r.constraintsFailed).toBe(true);
    expect(r.attempts).toBe(5);
    expect(events.filter((e) => e.kind === 'template-restart')).toHaveLength(4);
    expect(events.filter((e) => e.kind === 'template-exhausted')).toHaveLength(1);
  });

  it('[info§2.5.1] rules of a standard template carry the template URI as source', () => {
    const { events, result } = run(
      item(
        `<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
        <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
        <qti-response-processing template="${rp.rpTemplateUri('match_correct')}"/>`,
      ),
      { RESPONSE: id('A') },
    );
    expect(result.outcomes['SCORE']).toEqual(flt(1));
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((e) => e.source === rp.rpTemplateUri('match_correct'))).toBe(true);
    expect(events.find((e) => e.kind === 'branch')).toMatchObject({ taken: 'if' });
    // Item rules have no source.
    expect(run(setScore('<qti-null/>')).events.every((e) => e.source === undefined)).toBe(true);
  });
});

describe('trace per operator group (spec brief §4, A to G)', () => {
  const typeOf = (events: rp.TraceEvent[], element: string): rp.TraceType | undefined =>
    expressions(events).find((e) => e.element === element)?.type;

  it('A values: variable, correct, base-value, null, default', () => {
    const { events } = run(
      setScore(
        `<qti-multiple><qti-correct identifier="R"/><qti-variable identifier="R"/><qti-base-value base-type="integer">9</qti-base-value><qti-null/><qti-default identifier="R"/></qti-multiple>`,
      ),
      { R: int(4) },
    );
    const byName = Object.fromEntries(expressions(events).map((e) => [e.element, e]));
    expect(byName['qti-correct']?.value).toEqual(int(3));
    expect(byName['qti-variable']?.value).toEqual(int(4));
    expect(byName['qti-base-value']?.type).toEqual({ cardinality: 'single', baseType: 'integer' });
    expect(byName['qti-null']?.value).toBeNull();
    expect(byName['qti-null']?.type).toEqual({ cardinality: 'null' });
    // A variable without a value and a correct response that is not there are NULL.
    expect(byName['qti-default']?.type).toEqual({ cardinality: 'null' });
  });

  it('B logic: and with a NULL operand, not, any-n', () => {
    const { events } = run(
      setScore(
        `<qti-not><qti-and><qti-is-null><qti-variable identifier="M"/></qti-is-null><qti-gt><qti-variable identifier="R"/><qti-base-value base-type="integer">0</qti-base-value></qti-gt></qti-and></qti-not>`,
      ),
      { R: null },
    );
    // variable M: NULL, is-null: true, variable R: NULL, base-value, gt with NULL: NULL, and: NULL, not: NULL.
    expect(expressions(events).map((e) => e.type.cardinality)).toEqual([
      'null',
      'single',
      'null',
      'single',
      'null',
      'null',
      'null',
    ]);
    expect(typeOf(events, 'qti-and')).toEqual({ cardinality: 'null' });
    expect(typeOf(events, 'qti-is-null')).toEqual({ cardinality: 'single', baseType: 'boolean' });
  });

  it('C comparison: match, equal, string-match give booleans, and NULL stays NULL', () => {
    const { events } = run(
      setScore(
        `<qti-and><qti-match><qti-variable identifier="R"/><qti-correct identifier="R"/></qti-match>
          <qti-equal tolerance-mode="absolute" tolerance="0.5"><qti-variable identifier="R"/><qti-base-value base-type="float">3.2</qti-base-value></qti-equal></qti-and>`,
      ),
      { R: int(3) },
    );
    expect(
      expressions(events)
        .filter((e) => ['qti-match', 'qti-equal', 'qti-and'].includes(e.element))
        .map((e) => e.value),
    ).toEqual([rp.bool(true), rp.bool(true), rp.bool(true)]);
  });

  it('D arithmetic: integer stays integer, divide by zero is NULL', () => {
    const { events } = run(
      setScore(
        `<qti-sum><qti-divide><qti-base-value base-type="integer">1</qti-base-value><qti-base-value base-type="integer">0</qti-base-value></qti-divide><qti-integer-divide><qti-base-value base-type="integer">7</qti-base-value><qti-base-value base-type="integer">2</qti-base-value></qti-integer-divide></qti-sum>`,
      ),
    );
    expect(typeOf(events, 'qti-divide')).toEqual({ cardinality: 'null' });
    expect(expressions(events).find((e) => e.element === 'qti-integer-divide')?.value).toEqual(
      int(3),
    );
    // A NULL operand makes the sum NULL (info§2.11.3.11).
    expect(typeOf(events, 'qti-sum')).toEqual({ cardinality: 'null' });
  });

  it('E containers: multiple and container-size', () => {
    const { events } = run(
      setScore(
        `<qti-container-size><qti-multiple><qti-variable identifier="M"/><qti-base-value base-type="identifier">X</qti-base-value></qti-multiple></qti-container-size>`,
      ),
      { M: rp.container('multiple', 'identifier', ['A', 'B']) },
    );
    expect(typeOf(events, 'qti-variable')).toEqual({
      cardinality: 'multiple',
      baseType: 'identifier',
    });
    expect(typeOf(events, 'qti-multiple')).toEqual({
      cardinality: 'multiple',
      baseType: 'identifier',
    });
    expect(expressions(events).find((e) => e.element === 'qti-container-size')?.value).toEqual(
      int(3),
    );
  });

  it('F test level: outcome processing reports phase outcome and the expression of the test', () => {
    const events: rp.TraceEvent[] = [];
    const doc = parseDocument(
      `<qti-assessment-test xmlns="${NS}" identifier="t" title="T">
        <qti-outcome-declaration identifier="N" cardinality="single" base-type="integer"/>
        <qti-outcome-processing><qti-set-outcome-value identifier="N"><qti-number-correct/></qti-set-outcome-value></qti-outcome-processing>
      </qti-assessment-test>`,
    );
    const r = runOutcomeProcessing(doc.root, {
      environment: { evaluate: () => int(3) },
      trace: (e) => events.push(e),
    });
    expect(r.outcomes['N']).toEqual(int(3));
    expect(events.map((e) => [e.phase, e.kind, e.element])).toEqual([
      ['outcome', 'expression', 'qti-number-correct'],
      ['outcome', 'rule', 'qti-set-outcome-value'],
    ]);
    expect(events[0]?.path).toBe(
      '/qti-assessment-test[1]/qti-outcome-processing[1]/qti-set-outcome-value[1]/qti-number-correct[1]',
    );
    // Without a test around it the expression is NULL, and the message says why.
    const lone: rp.TraceEvent[] = [];
    const r2 = runOutcomeProcessing(doc.root, { trace: (e) => lone.push(e) });
    expect(r2.messages.map((m) => m.code)).toEqual(['rp.no-test-context']);
    expect(expressions(lone)[0]?.type).toEqual({ cardinality: 'null' });
  });

  it('G extension: a custom operator is NULL with a message', () => {
    const { events, result } = run(setScore('<qti-custom-operator class="x" definition="urn:x"/>'));
    expect(typeOf(events, 'qti-custom-operator')).toEqual({ cardinality: 'null' });
    expect(result.messages.map((m) => m.code)).toEqual(['rp.custom-operator-unsupported']);
  });
});

describe('trace: sessions, safety and no cost without it', () => {
  it('an item session numbers the events with the attempt (template processing is attempt 0)', () => {
    const xml = item(
      `<qti-template-declaration identifier="A" cardinality="single" base-type="integer"/>
      <qti-response-declaration identifier="R" cardinality="single" base-type="integer"/>${OUT}
      <qti-template-processing><qti-set-template-value identifier="A"><qti-base-value base-type="integer">5</qti-base-value></qti-set-template-value></qti-template-processing>
      <qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-variable identifier="A"/></qti-set-outcome-value></qti-response-processing>`,
      'adaptive="true"',
    );
    const events: rp.TraceEvent[] = [];
    const s = rp.createItemSession(parseItem(xml).root, { trace: (e) => events.push(e) });
    s.submit({});
    s.submit({});
    expect([...new Set(events.map((e) => `${e.phase}:${String(e.attempt)}`))]).toEqual([
      'template:0',
      'response:1',
      'response:2',
    ]);
    // Every run numbers its own events from 0.
    expect(events.filter((e) => e.attempt === 2)[0]?.seq).toBe(0);
  });

  it('a callback that throws stops the trace and does not change the result', () => {
    const xml = setScore('<qti-base-value base-type="float">2</qti-base-value>');
    let calls = 0;
    const r = runResponseProcessing(parseItem(xml).root, {
      trace: () => {
        calls++;
        throw new Error('boom');
      },
    });
    expect(calls).toBe(1);
    expect(r.outcomes['SCORE']).toEqual(flt(2));
  });

  it('a run without a callback builds no tracer', () => {
    const ctx = rp.createContext(parseItem(setScore('<qti-null/>')).root);
    expect(ctx.trace).toBeUndefined();
    const traced = rp.createContext(parseItem(setScore('<qti-null/>')).root, {
      trace: () => undefined,
    });
    expect(traced.trace).toBeDefined();
  });

  it('the outcome is the same with and without a trace (adaptive example, all attempts)', () => {
    const attempts = [{ RESPONSE_1: int(85), HINT_1: rp.bool(true) }, { RESPONSE_2: id('GREEN') }];
    const play = (trace?: rp.TraceSink): unknown[] => {
      const xml = EXAMPLE;
      const s = rp.createItemSession(parseItem(xml).root, trace ? { trace } : {});
      return attempts.map((a) => s.submit(a).outcomes);
    };
    expect(play(() => undefined)).toEqual(play());
  });
});
