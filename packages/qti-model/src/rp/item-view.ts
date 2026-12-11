import type { XmlElement } from '../xml/nodes';
import { readDeclarations } from './declarations';
import { itemSessionClosed } from './feedback-visibility';
import { formatScalar, scalars, type BaseType, type Cardinality, type Value } from './value';

/**
 * Which views of an item a candidate may enter, and what the solution view shows (ADR 0052 plak 3
 * and 4, spec-brief stap 11 §6.1). Pure functions for the preview and for "Try the test".
 *
 * States (info§2.2.1): `initial` before the first attempt, `interacting` while attempts are left,
 * `closed` after the last one (the same rule as `itemSessionClosed`: `max-attempts`, adaptive items
 * close on `completionStatus` completed). The review state is a presentation of a closed item:
 * - `allow-review` (info§7.19.3, default true) "applies only after the end of the last attempt": true
 *   lets the candidate see the body with their responses, the interactions disabled; false means
 *   "the candidate can not review the qti-item-body or their responses" (`questionVisible: false`).
 *   Before the item is closed it does not matter.
 * - Feedback in the review follows `feedbackVisibility` (`show-feedback`, default values as the
 *   absence of feedback); this module does not decide that.
 * - `show-solution` (info§7.19.4, default false) controls "whether or not the system may provide the
 *   candidate with a way of entering the solution state". Decided with the spec analyst (ADR 0053):
 *   figure 2.1 of info§2.2.1 has one arrow into the solution state, "begin solution" from `closed`
 *   (and "end solution" back), so it is available when closed and `show-solution` is true. Showing
 *   it between attempts would hand the candidate the answer before a further attempt. It does not
 *   depend on `allow-review`. What the author sees outside the candidate's session (the correct
 *   response in Properties or the scoring view) is not the solution state.
 */
export type ItemViewState = 'initial' | 'interacting' | 'closed';

export interface ItemViewsInput {
  /** Attempts counted so far (`numAttempts`). */
  readonly attempts: number;
  readonly maxAttempts?: number;
  readonly adaptive?: boolean;
  readonly completionStatus?: string;
  /** The session is closed; derived from attempts and max-attempts / completionStatus when absent. */
  readonly closed?: boolean;
  /** `allow-review` (default true). */
  readonly allowReview?: boolean;
  /** `show-solution` (default false). */
  readonly showSolution?: boolean;
}

export interface ItemViews {
  readonly state: ItemViewState;
  /** The candidate can set or change responses. */
  readonly interact: boolean;
  readonly review: {
    /** The closed item may be shown with the candidate's responses, interactions disabled. */
    readonly available: boolean;
    readonly reason: 'not-closed' | 'allowed' | 'not-allowed';
    /** The question (body and responses) may be shown at all now. False after the last attempt with allow-review false. */
    readonly questionVisible: boolean;
  };
  readonly solution: {
    readonly available: boolean;
    readonly reason: 'allowed' | 'not-allowed' | 'not-closed';
  };
}

export function itemViews(input: ItemViewsInput): ItemViews {
  const closed = input.attempts > 0 && itemSessionClosed(input);
  const state: ItemViewState = closed ? 'closed' : input.attempts > 0 ? 'interacting' : 'initial';
  const allowReview = input.allowReview ?? true;
  const review: ItemViews['review'] = !closed
    ? { available: false, reason: 'not-closed', questionVisible: true }
    : allowReview
      ? { available: true, reason: 'allowed', questionVisible: true }
      : { available: false, reason: 'not-allowed', questionVisible: false };
  const solution: ItemViews['solution'] = !(input.showSolution ?? false)
    ? { available: false, reason: 'not-allowed' }
    : closed
      ? { available: true, reason: 'allowed' }
      : { available: false, reason: 'not-closed' };
  return { state, interact: state !== 'closed', review, solution };
}

export interface SolutionEntry {
  readonly identifier: string;
  readonly cardinality: Cardinality;
  /** Absent for records. */
  readonly baseType: BaseType | undefined;
  /** The correct value, `null` when none was declared (info§2.2.1: "or NULL if none was declared"). */
  readonly value: Value;
  readonly hasSolution: boolean;
  /**
   * The correct value in lexical form (QTI text, as in the XML): one string per value in document
   * order, `[]` without a solution. A record gives `name=value` per field.
   */
  readonly lexical: readonly string[];
}

/**
 * What the solution state shows (info§2.2.1): for every response variable of the item, in
 * declaration order, the correct value. `correctResponses` is `ItemAttemptSession.correctResponses`
 * (the declared values, overridden by `qti-set-correct-response` from template processing).
 */
export function solutionView(
  itemDocument: XmlElement,
  correctResponses: Readonly<Record<string, Value>>,
): SolutionEntry[] {
  const out: SolutionEntry[] = [];
  for (const d of readDeclarations(itemDocument, []).values()) {
    if (d.kind !== 'response') continue;
    const value = correctResponses[d.identifier] ?? null;
    out.push({
      identifier: d.identifier,
      cardinality: d.cardinality,
      baseType: d.baseType,
      value,
      hasSolution: value !== null,
      lexical:
        value === null
          ? []
          : value.cardinality === 'record'
            ? Object.entries(value.value).map(
                ([n, f]) => `${n}=${formatScalar(f.baseType, f.value)}`,
              )
            : d.baseType === undefined
              ? []
              : scalars(value).map((s) => formatScalar(d.baseType as BaseType, s)),
    });
  }
  return out;
}
