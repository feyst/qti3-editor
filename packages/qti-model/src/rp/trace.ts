/**
 * Trace of a processing run: every (sub)expression with its value and type, every rule, and the
 * branch of every condition that was taken. For the score tester of the editor (ADR 0034 nr. 2),
 * which must not have a second calculator: it shows what this engine did.
 *
 * Contract:
 * - `ProcessingOptions.trace` (and `ItemSessionOptions.trace`) is an optional callback. Without
 *   it the engine does no tracing work at all: nothing is built, not even paths.
 * - Events come in evaluation order. An expression event is emitted after its operands (a
 *   post-order walk), so the sub-expressions of `qti-sum` come before `qti-sum` itself; a lazily
 *   evaluated operator (`qti-repeat`) emits its operands once per pass. `seq` counts the events of
 *   one run from 0 and is the only ordering to rely on.
 * - `path` is the path of the element in the processed tree, in the form of the validation layer
 *   (`/qti-assessment-item[1]/qti-response-processing[1]/qti-response-condition[2]...`,
 *   `pathToString`, 1-based). Rules and expressions of a standard or external response processing
 *   template live in that template's tree: their events carry `source` (the template URI) and the
 *   path is relative to the template's root.
 * - `value` is the engine's value (`null` is NULL) and `type` says what it is: `cardinality`
 *   `'null'` for NULL, otherwise the cardinality of the value, plus `baseType` unless it is a
 *   record.
 * - A condition emits one `branch` event when it is decided: `taken` is `'if'`, `'else-if'` or
 *   `'else'`, or `null` when no branch applies (all tests false or NULL: NULL counts as false,
 *   info§5.114-5.117); `takenPath` is the path of that branch element. The tests of the branches
 *   that were tried are the expression events before it.
 * - A rule emits one `rule` event after it ran. For `qti-set-outcome-value`, `-template-value`,
 *   `-correct-response`, `-default-value` and `qti-lookup-outcome-value`, `assigned` holds the
 *   variable and the value that was stored (after the integer-to-float widening); it is absent
 *   when the rule did not assign (an error, reported in the messages of the result).
 * - `exit` marks `qti-exit-response`, `-test` and `-template`. `template-restart` marks a failed
 *   `qti-template-constraint` that starts template processing again (info§5.150). The last failure,
 *   when the attempts have run out (ADR 0014), is `template-exhausted`: it does not restart, so a
 *   constraint that failed N times has N-1 `template-restart` events and one `template-exhausted`.
 * - `phase` is `template`, `response` or `outcome`; an item session adds `attempt` (1-based, the
 *   invocation of response processing; template processing is attempt 0).
 * - Tracing never changes the result and never throws into the engine: an exception of the
 *   callback is caught and the trace stops.
 */
import type { XmlElement } from '../xml/nodes';
import { buildPaths } from '../validation/path';
import { pathToString } from '../validation/path';
import type { BaseType, Cardinality, Value } from './value';

export type TracePhase = 'template' | 'response' | 'outcome';

export interface TraceType {
  readonly cardinality: Cardinality | 'null';
  readonly baseType?: BaseType;
}

interface TraceBase {
  readonly seq: number;
  readonly phase: TracePhase;
  /** Path of the element (see the contract above). */
  readonly path: string;
  /** Local name of the element. */
  readonly element: string;
  /** Template URI when the element is in a response processing template. */
  readonly source?: string;
  readonly attempt?: number;
  /** Set by a test session: what the run was for (`item:q1#1`, `outcome-processing`, `rule:S_A`). */
  readonly context?: string;
}

export interface TraceAssignment {
  readonly target: 'value' | 'correct-response' | 'default-value';
  readonly variable: string;
  readonly value: Value;
  readonly type: TraceType;
}

export type TraceEvent =
  | (TraceBase & { readonly kind: 'expression'; readonly value: Value; readonly type: TraceType })
  | (TraceBase & { readonly kind: 'rule'; readonly assigned?: TraceAssignment })
  | (TraceBase & {
      readonly kind: 'branch';
      readonly taken: 'if' | 'else-if' | 'else' | null;
      readonly takenPath: string | null;
    })
  | (TraceBase & { readonly kind: 'exit' })
  | (TraceBase & { readonly kind: 'template-restart' })
  | (TraceBase & { readonly kind: 'template-exhausted' });

export type TraceSink = (event: TraceEvent) => void;

export function traceTypeOf(v: Value): TraceType {
  if (v === null) return { cardinality: 'null' };
  return v.cardinality === 'record'
    ? { cardinality: 'record' }
    : { cardinality: v.cardinality, baseType: v.baseType };
}

type EventBody = TraceEvent extends infer E
  ? E extends TraceEvent
    ? Omit<E, 'seq' | 'phase' | 'path' | 'element' | 'source' | 'attempt'>
    : never
  : never;

/** Per-run state behind the callback: numbering, phase and (lazily built) paths. */
export class Tracer {
  phase: TracePhase = 'response';
  attempt: number | undefined;
  private seq = 0;
  private dead = false;
  private readonly roots: Array<{
    root: XmlElement;
    source: string | undefined;
    paths: Map<XmlElement, string> | undefined;
  }> = [];

  constructor(
    private readonly sink: TraceSink,
    root: XmlElement,
  ) {
    this.roots.push({ root, source: undefined, paths: undefined });
  }

  /** The tree of a template that is run: its elements get `source` and paths of their own. */
  addRoot(root: XmlElement, source: string): void {
    if (!this.roots.some((r) => r.root === root))
      this.roots.push({ root, source, paths: undefined });
  }

  private locate(el: XmlElement): { path: string; source: string | undefined } {
    for (const r of this.roots) {
      r.paths ??= new Map(
        [...buildPaths(r.root)].map(([e, steps]) => [e, pathToString({ steps })] as const),
      );
      const path = r.paths.get(el);
      if (path !== undefined) return { path, source: r.source };
    }
    return { path: `/${el.name}[1]`, source: undefined };
  }

  pathOf(el: XmlElement): string {
    return this.locate(el).path;
  }

  emit(el: XmlElement, body: EventBody): void {
    if (this.dead) return;
    const { path, source } = this.locate(el);
    const event = {
      ...body,
      seq: this.seq++,
      phase: this.phase,
      path,
      element: el.name,
      ...(source === undefined ? {} : { source }),
      ...(this.attempt === undefined ? {} : { attempt: this.attempt }),
    } as TraceEvent;
    try {
      this.sink(event);
    } catch {
      this.dead = true;
    }
  }

  expression(el: XmlElement, value: Value): void {
    this.emit(el, { kind: 'expression', value, type: traceTypeOf(value) });
  }
}
