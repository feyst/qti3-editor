import type { XmlElement } from '../xml/nodes';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import {
  createTestSession,
  type Decision,
  type ItemRecord,
  type TestPlan,
  type TestSession,
  type TestSessionOptions,
} from './test-session';
import type { TraceEvent } from './trace';
import { single, type Value } from './value';

/**
 * Running a whole test for "Try the test" (ADR 0046) on top of `createTestSession`: one loop of
 * submit and next, with the answer per item given by the caller, and a per-rule record of what
 * outcome processing set (for the Rules sheet, one column per run).
 */

export type TestAnswer = Readonly<Record<string, Value>> | 'right' | 'wrong' | 'skip' | 'blank';

export interface RunTestOptions extends Omit<TestSessionOptions, 'trace'> {
  /**
   * The answer to an item: responses by identifier; `right` submits the correct responses of the
   * item (as the session drew them), `wrong` a different value, `blank` submits nothing, `skip`
   * moves on without submitting. Default: `right`.
   */
  answer?: (item: string, occurrence: number) => TestAnswer;
}

/** What outcome processing set at one top-level rule, at the end of the run. */
export interface OutcomeRuleSet {
  /** Position of the rule among the children of `qti-outcome-processing`. */
  readonly ruleIndex: number;
  readonly set: Readonly<Record<string, Value>>;
}

export interface TestRun {
  readonly session: TestSession;
  readonly plan: TestPlan;
  readonly items: readonly ItemRecord[];
  readonly decisions: readonly Decision[];
  readonly outcomes: Readonly<Record<string, Value>>;
  /** Per top-level rule of outcome processing: what it set in the last run (after the last submit). */
  readonly outcomeTrace: readonly OutcomeRuleSet[];
}

/** A value that does not match the correct one (an approximation: unknown identifiers, n + 1, ...). */
function wrongValue(v: Value): Value {
  if (!v) return null;
  if (v.cardinality === 'single') {
    switch (v.baseType) {
      case 'integer':
      case 'float':
        return single(v.baseType, Number(v.value) + 1);
      case 'boolean':
        return single('boolean', !v.value);
      case 'identifier':
        return single('identifier', '__wrong__');
      default:
        return single(v.baseType, `${String(v.value)}x`);
    }
  }
  if (v.cardinality === 'record') return null;
  // An empty container: none of the correct values (a container without values is NULL).
  return { ...v, value: [] };
}

export function wrongResponses(correct: Readonly<Record<string, Value>>): Record<string, Value> {
  return Object.fromEntries(Object.entries(correct).map(([k, v]) => [k, wrongValue(v)]));
}

/** `qti-outcome-processing` children: map (name, nth of that name) to the overall index. */
function ruleIndexOf(test: XmlElement): Map<string, number> {
  const op = test.children.find(
    (c): c is XmlElement =>
      c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE && c.name === 'qti-outcome-processing',
  );
  const out = new Map<string, number>();
  if (!op) return out;
  const counts = new Map<string, number>();
  let i = 0;
  for (const c of op.children) {
    if (c.kind !== 'element') continue;
    const n = (counts.get(c.name) ?? 0) + 1;
    counts.set(c.name, n);
    out.set(`${c.name}[${String(n)}]`, i++);
  }
  return out;
}

/**
 * Groups the `assigned` values of the rule events of outcome processing by top-level rule. Only
 * the last run counts (a run starts where `seq` starts again). Events come from the `trace` of a
 * test session with `context` `outcome-processing`.
 */
export function outcomeRuleSets(test: XmlElement, events: readonly TraceEvent[]): OutcomeRuleSet[] {
  const index = ruleIndexOf(test);
  let sets = new Map<number, Record<string, Value>>();
  let lastSeq = Infinity;
  for (const e of events) {
    if (e.context !== 'outcome-processing') continue;
    if (e.seq <= lastSeq) sets = new Map();
    lastSeq = e.seq;
    if (e.kind !== 'rule' || !e.assigned || e.assigned.target !== 'value') continue;
    const m = /\/qti-outcome-processing\[\d+\]\/([^/[]+)\[(\d+)\]/.exec(e.path);
    const at = m ? index.get(`${m[1] ?? ''}[${m[2] ?? ''}]`) : undefined;
    if (at === undefined) continue;
    const prev = sets.get(at) ?? {};
    prev[e.assigned.variable] = e.assigned.value;
    sets.set(at, prev);
  }
  return [...sets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([ruleIndex, set]) => ({ ruleIndex, set }));
}

/** Runs the test from first item to the end (or until no further move is possible). */
export function runTest(test: XmlElement, options: RunTestOptions): TestRun {
  const events: TraceEvent[] = [];
  const { answer, ...rest } = options;
  const session = createTestSession(test, { ...rest, trace: (e) => events.push(e) });
  for (let guard = 0; session.position && guard < 100_000; guard++) {
    const pos = session.position;
    const a = answer?.(pos.item, pos.occurrence) ?? 'right';
    if (a !== 'skip') {
      const correct = pos.session.correctResponses;
      const responses =
        a === 'right' ? correct : a === 'wrong' ? wrongResponses(correct) : a === 'blank' ? {} : a;
      session.submit(responses);
    }
    const moved = session.next();
    if (
      moved.position &&
      moved.position.item === pos.item &&
      moved.position.occurrence === pos.occurrence
    ) {
      session.finish();
    }
  }
  if (session.state !== 'closed') session.finish();
  return {
    session,
    plan: session.plan,
    items: session.items(),
    decisions: session.decisions,
    outcomes: session.outcomes,
    outcomeTrace: outcomeRuleSets(test, events),
  };
}
