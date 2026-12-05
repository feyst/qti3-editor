import type { ModelMessage } from '../messages';
import type { XmlElement } from '../xml/nodes';
import { evaluate, expressionChildren } from './operators';
import { createContext, type ProcessingOptions } from './processing';
import type { TraceEvent, TraceType } from './trace';
import type { Value } from './value';

/**
 * "Evaluate formula" (ADR 0034): evaluates one expression element in the context of an item or
 * test with the engine itself, and reports the value of every sub-expression. One evaluator for
 * the formula bar, the score tester and the preview (nothing is evaluated by the UI).
 */

export interface EvaluationStep {
  /**
   * Position of the sub-expression in the evaluated tree: the indexes of its steps down from the
   * expression element, counted among the QTI element children (the operands, in order). The
   * expression itself is `[]`.
   */
  readonly path: readonly number[];
  /** Local name of the element (`qti-sum`). */
  readonly element: string;
  readonly value: Value;
  readonly type: TraceType;
}

export interface TracedEvaluation {
  /** The value of the whole expression. */
  readonly value: Value;
  /**
   * One step per evaluation, in the order the engine evaluated them: operands before the operator
   * (post-order), and `[]` last. An expression that is evaluated more than once (`qti-repeat`)
   * has several steps with the same path.
   */
  readonly steps: readonly EvaluationStep[];
  /** What the engine reported while evaluating (`rp.*` codes with parameters). */
  readonly messages: readonly ModelMessage[];
}

export interface EvaluateOptions extends ProcessingOptions {
  /**
   * Values of variables by identifier, set after the variables were initialised from the other
   * options: what a recorded run left behind (outcomes of an earlier rule, template values, ...).
   */
  values?: Readonly<Record<string, Value>>;
}

/**
 * Evaluates `expr` (an expression element, attached to `context` or not) with the declarations
 * of `context` (the item or test element). Responses, outcomes, correct responses and template
 * values come from `options` as in `runResponseProcessing`; `options.values` overrides single
 * variables.
 */
export function evaluateTraced(
  expr: XmlElement,
  context: XmlElement,
  options: EvaluateOptions = {},
): TracedEvaluation {
  const events: TraceEvent[] = [];
  const { values, ...rest } = options;
  const ctx = createContext(context, { ...rest, trace: (e) => events.push(e) });
  for (const [k, v] of Object.entries(values ?? {})) ctx.values.set(k, v);
  // Paths in events are strings; give every element of the expression the string its events carry.
  ctx.trace?.addRoot(expr, 'expression');
  const byPath = new Map<string, number[]>();
  const index = (el: XmlElement, at: number[]): void => {
    byPath.set(ctx.trace?.pathOf(el) ?? '', at);
    expressionChildren(el).forEach((c, i) => {
      index(c, [...at, i]);
    });
  };
  index(expr, []);
  const value = evaluate(expr, ctx);
  const steps: EvaluationStep[] = [];
  for (const e of events) {
    if (e.kind !== 'expression') continue;
    const path = byPath.get(e.path);
    if (path) steps.push({ path, element: e.element, value: e.value, type: e.type });
  }
  return { value, steps, messages: ctx.messages };
}
