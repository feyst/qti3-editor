import {
  childElements,
  createContext,
  evaluateExpression,
  rp,
  runResponseProcessing,
  type ModelMessage,
  type ItemDocument,
  type XmlElement,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import type { Expr } from './expr';
import { exprToXml } from './exprXml';
import { stripSpans } from './formula';
import { readDeclarations, type Declaration } from './outcomes';
import { rulePaths, rpBase, shownRules, type PathEntry } from './paths';
import { branchOk, readRules, rpElement, ruleOk, setResponseProcessing } from './rules';
import type { Rule } from './ruleTypes';
import type { Tr } from './texts';

/**
 * Running the scoring of an item for the Try scoring panel (scoring.md section 8, ADR 0034 nr. 2).
 * The engine in qti-model is the only calculator: this module hands it the answers and a trace
 * callback and turns the events into the state of the rows of the Rules tab.
 */

type Value = rp.Value;

/** What a student gave for one question: nothing, one text, or a list. */
export type Answer = string | readonly string[] | null | undefined;
export type Answers = Readonly<Record<string, Answer>>;

/** The state of a row after a run (`before`/`trace` of the prototype). */
export interface RowTrace {
  /** taken / skipped (tested, not taken) / notreached; done (a Set or Look up ran, or a group); exit; skip (xi:include, not run); draft. */
  st: 'taken' | 'skipped' | 'notreached' | 'done' | 'exit' | 'skip' | 'draft';
  /** Value of the condition (a branch) or what was assigned (a Set / Look up). */
  v?: Value;
}

export interface RunOptions {
  /** The editor's rules, drafts included, instead of the rules in the item. */
  rules?: readonly Rule[];
  /** Template URL for `rules` (with no rules written, the template's rules are shown). */
  template?: string;
  templateLocation?: string;
  /** Random numbers in [0, 1); default a fixed seed, so a run can be repeated. */
  random?: () => number;
  /** More engine options (context variables, image sizes). */
  engine?: Omit<rp.ProcessingOptions, 'responses' | 'random' | 'trace'>;
}

export interface EngineMessage {
  code: string;
  params?: ModelMessage['params'];
}

export interface ScoringRun {
  /** Final value of every outcome (and `completionStatus` of an adaptive item). */
  outcomes: Record<string, Value>;
  trace: Map<string, RowTrace>;
  /** Variable values just before a rule (the first event inside it ran), by row id. */
  before: Map<string, ReadonlyMap<string, Value>>;
  /** Engine messages `rp.*`. */
  errors: EngineMessage[];
  /** Response identifiers whose answer is not a valid value (treated as no answer). */
  bad: string[];
  events: rp.TraceEvent[];
  /** Final values of all variables. */
  values: ReadonlyMap<string, Value>;
  /** xpath -> row, as in `rulePaths`. */
  pm: Map<string, PathEntry>;
  /** The item element that was processed (what `evaluateAt` needs). */
  root: XmlElement;
}

/** Engine value of an answer, by the declaration (null for no answer). Throws for a value the base type does not accept. */
export function answerValue(d: Pick<Declaration, 'baseType' | 'cardinality'>, a: Answer): Value {
  if (a === undefined || a === null || a === '' || (typeof a !== 'string' && a.length === 0))
    return null;
  const bt = d.baseType;
  if (!bt || !rp.BASE_TYPES.includes(bt as rp.BaseType) || d.cardinality === 'record') return null;
  const base = bt as rp.BaseType;
  const conv = (t: string): rp.Scalar => rp.parseScalar(base, t);
  const list = typeof a === 'string' ? a.split(',') : a;
  if (d.cardinality === 'single') {
    const first = typeof a === 'string' ? a : (a[0] ?? '');
    return rp.single(base, conv(first));
  }
  if (d.cardinality !== 'multiple' && d.cardinality !== 'ordered') return null;
  return rp.container(
    d.cardinality,
    base,
    list.map((x) => conv(x.trim())),
  );
}

/** A small seeded generator (mulberry32): repeatable runs for `RAND`, `RANDBETWEEN` and `PICK`. */
export function seeded(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rpOf = (root: XmlElement): XmlElement | undefined =>
  childElements(root, 'qti-response-processing')[0];

/**
 * Runs response processing of `item` with the given answers. With `opts.rules` the item is
 * processed as if it carried those rules (the item itself is not changed); drafts are not written
 * and get the state `draft`.
 */
export function runScoring(
  item: ItemDocument,
  answers: Answers,
  opts: RunOptions = {},
): ScoringRun {
  const itemRp = rpOf(item.root);
  const rules = opts.rules ?? readRules(itemRp);
  const template = opts.rules ? opts.template : (opts.template ?? itemRp?.attributes['template']);
  const templateLocation = opts.rules
    ? opts.templateLocation
    : (opts.templateLocation ?? itemRp?.attributes['template-location']);

  let root = item.root;
  if (opts.rules) {
    root = { ...item.root, children: [...item.root.children] };
    setResponseProcessing(root, rpElement(rules, template, templateLocation));
  }

  const decls = readDeclarations(root);
  const responses: Record<string, Value> = {};
  const bad: string[] = [];
  for (const d of decls.filter((x) => x.kind === 'response')) {
    try {
      responses[d.id] = answerValue(d, answers[d.id]);
    } catch {
      bad.push(d.id);
      responses[d.id] = null;
    }
  }

  const random = opts.random ?? seeded(7);
  const events: rp.TraceEvent[] = [];
  const result = runResponseProcessing(root, {
    ...opts.engine,
    responses,
    random,
    trace: (e) => events.push(e),
  });
  const initial = createContext(root, { ...opts.engine, responses, random }).values;

  const shown = shownRules(rules, template);
  const pm = rulePaths(shown, rpBase(rules, template, root.name));
  const trace = new Map<string, RowTrace>();
  const before = new Map<string, ReadonlyMap<string, Value>>();
  const values = new Map(initial);
  const lastExpr = new Map<string, Value>();

  for (const ev of events) {
    // values just before a rule: the first event inside it (or of the rule itself)
    for (let p = ev.path; p.includes('/'); p = p.slice(0, p.lastIndexOf('/'))) {
      const hit = pm.get(p);
      if (hit && !before.has(hit.u)) before.set(hit.u, new Map(values));
    }
    if (ev.kind === 'expression') {
      lastExpr.set(ev.path, ev.value);
      continue;
    }
    const hit = pm.get(ev.path);
    if (ev.kind === 'rule') {
      if (ev.assigned && ev.assigned.target === 'value')
        values.set(ev.assigned.variable, ev.assigned.value);
      if (hit)
        trace.set(hit.u, ev.assigned ? { st: 'done', v: ev.assigned.value } : { st: 'done' });
    } else if (ev.kind === 'exit' && hit) {
      trace.set(hit.u, { st: 'exit' });
    } else if (ev.kind === 'branch' && hit && hit.rule.t === 'cond') {
      let past = false;
      const bn = new Map<string, number>();
      for (const b of hit.rule.br.filter(branchOk)) {
        const be = `qti-response-${b.t}`;
        const n = (bn.get(be) ?? 0) + 1;
        bn.set(be, n);
        const bp = `${ev.path}/${be}[${String(n)}]`;
        const tested = b.x ? lastExpr.get(`${bp}/qti-${b.x.q}[1]`) : undefined;
        if (past) trace.set(b.u, { st: 'notreached' });
        else if (bp === ev.takenPath) {
          trace.set(
            b.u,
            b.t === 'else' || tested === undefined ? { st: 'taken' } : { st: 'taken', v: tested },
          );
          past = true;
        } else if (b.t === 'else') trace.set(b.u, { st: 'notreached' });
        else trace.set(b.u, { st: 'skipped', v: tested ?? null });
      }
    }
  }
  const mark = (rs: readonly Rule[]): void => {
    for (const r of rs) {
      if (!ruleOk(r)) trace.set(r.u, { st: 'draft' });
      else if (r.t === 'include') trace.set(r.u, { st: 'skip' });
      if (r.t === 'cond')
        for (const b of r.br) {
          if (!branchOk(b)) trace.set(b.u, { st: 'draft' });
          mark(b.rules);
        }
      if (r.t === 'frag') mark(r.rules);
    }
  };
  mark(shown);

  const outcomes: Record<string, Value> = {};
  for (const d of decls.filter((x) => x.kind === 'outcome'))
    outcomes[d.id] = result.outcomes[d.id] ?? null;
  if (parseXsBoolean(root.attributes['adaptive']) === true)
    outcomes['completionStatus'] = result.values.get('completionStatus') ?? null;
  const errors = result.messages
    .filter((m) => /^rp\./.test(m.code))
    .map((m) => ({ code: m.code, ...(m.params ? { params: m.params } : {}) }));
  return { outcomes, trace, before, errors, bad, events, values: result.values, pm, root };
}

/** The text of an engine message through `scoring.problem.engine`. */
export const engineMessageText = (e: EngineMessage, tr: Tr): string =>
  tr('scoring.problem.engine', {
    code: e.code,
    params: e.params ? JSON.stringify(e.params) : '',
  }).trim();

/** The path of a row in the trace (for Evaluate and "go to"). */
export const pathOfRow = (run: ScoringRun, u: string): string | undefined =>
  [...run.pm].find(([, v]) => v.u === u)?.[0];

export interface Evaluation {
  value: Value;
  /** Engine messages of this evaluation (`rp.*`). */
  messages: EngineMessage[];
}

/**
 * One expression against the variables as they were just before the row `u` ran (Evaluate
 * formula, Function arguments); the engine's own evaluator. Without a recorded state (the row
 * did not run) the final values are used.
 */
export function evaluateAt(run: ScoringRun, u: string, expr: Expr): Evaluation {
  const ctx = createContext(run.root, {});
  for (const [k, v] of run.before.get(u) ?? run.values) ctx.values.set(k, v);
  const value = evaluateExpression(exprToXml(stripSpans(expr)), ctx);
  return {
    value,
    messages: ctx.messages
      .filter((m) => /^rp\./.test(m.code))
      .map((m) => ({ code: m.code, ...(m.params ? { params: m.params } : {}) })),
  };
}
