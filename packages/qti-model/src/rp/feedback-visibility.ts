import { QTI_ASI_NAMESPACE } from '../namespaces';
import { buildPaths, pathToString } from '../validation/path';
import type { XmlElement } from '../xml/nodes';
import { resolveItemIncludes, type IncludeOptions } from '../xinclude';
import type { Value } from './value';
import { parseXsBoolean } from '../model';

/**
 * Whether a piece of feedback is visible (ADR 0033 §1-5 and its addition of 2026-12-04, ADR 0052
 * decision 4). One pure function for the preview, "Try it" and anything that explains feedback.
 *
 * Item feedback (`qti-modal-feedback`, `qti-feedback-block`, `qti-feedback-inline`):
 * - info§5.93, §5.49, §5.52: feedback shows when its `outcome-identifier` variable holds the
 *   `identifier` (a container holds it when it contains it); `show-hide="hide"` inverts that.
 * - info§7.19.1: with `max-attempts` above 1 (0 = no limit counts as above 1, ADR 0033 §5) feedback
 *   must be shown during the attempts before the last; an adaptive item is in that state until
 *   `completionStatus` is `completed`. `show-feedback` only counts once the last attempt is over.
 * - info§7.19.2: `show-feedback="false"` (the default) after the last attempt: no modal feedback, and
 *   no integrated feedback "even if the candidate has access to the review state".
 * - info§7.19.3: "no feedback" is the item body as at the start of an attempt, so integrated
 *   feedback then follows the outcome values at the start (the defaults), not "hide everything".
 *   For an adaptive item with `allow-review="true"` `show-feedback` is ignored.
 * - Before the first attempt there is no modal feedback; integrated feedback follows the start values.
 *
 * Test feedback (`qti-test-feedback`, info§5.157): the same outcome rule, gated by `access`:
 * `during` is shown directly after outcome processing (per submitted item in an individual part; in a
 * simultaneous part only once the part is submitted, info§2.8.2, ADR 0036); `atEnd` once the
 * `qti-test-part` (or, for feedback on the test, the `qti-assessment-test`) has ended. It does not
 * depend on `show-feedback`.
 */

export type FeedbackVisibilityReason =
  | 'shown-by-outcome'
  | 'outcome-null'
  | 'identifier-not-in-value'
  | 'hidden-by-hide'
  | 'modal-before-first-attempt'
  | 'modal-feedback-off'
  | 'test-feedback-not-yet';

export interface FeedbackVisibility {
  readonly visible: boolean;
  readonly reason: FeedbackVisibilityReason;
  /** Which outcome values decided: the current ones, those at the start of an attempt, or none. */
  readonly basis: 'outcomes' | 'start-values' | 'none';
  /** Feedback is off for this moment (`show-feedback="false"` after the last attempt). */
  readonly feedbackOff: boolean;
}

interface Common {
  readonly outcomeIdentifier: string;
  readonly identifier: string;
  /** Default `show`. */
  readonly showHide?: 'show' | 'hide';
  /** Outcome values now. */
  readonly outcomes: Readonly<Record<string, Value>>;
}

export interface ItemFeedbackInput extends Common {
  readonly kind: 'modal' | 'block' | 'inline';
  /** Outcome values at the start of an attempt (the defaults); used when feedback is off. */
  readonly startOutcomes: Readonly<Record<string, Value>>;
  /** Attempts counted so far (`numAttempts`). 0 before the first attempt. */
  readonly attempts: number;
  /**
   * Attempts ended so far, also those that do not count (an end attempt button with
   * `count-attempt="false"`, info§5.45.3): its response processing ran, so its feedback shows.
   * Absent: `attempts`.
   */
  readonly submissions?: number;
  /** `max-attempts` of the item; absent = 1 (info§7.19.1), 0 = no limit. Ignored when adaptive. */
  readonly maxAttempts?: number;
  readonly adaptive?: boolean;
  readonly completionStatus?: string;
  /** `show-feedback` of `qti-item-session-control` (default false). */
  readonly showFeedback?: boolean;
  readonly allowReview?: boolean;
  /** The session is closed; derived from attempts and max-attempts / completionStatus when absent. */
  readonly closed?: boolean;
}

export interface TestFeedbackInput extends Common {
  readonly kind: 'test';
  readonly access: 'during' | 'atEnd';
  /** Where the feedback stands: in the test, or in a part. */
  readonly scope: 'test' | 'part';
  /** `submission-mode` of the part (of the part the feedback is in, or the current part). */
  readonly submissionMode: 'individual' | 'simultaneous';
  /** Outcome processing has run at least once. */
  readonly outcomeProcessed: boolean;
  /** The part (scope part) has ended. */
  readonly partEnded?: boolean;
  /** The test has ended. */
  readonly testEnded?: boolean;
}

export type FeedbackInput = ItemFeedbackInput | TestFeedbackInput;

/** `outcomeIdentifier` holds `identifier`, or why not. */
function holds(
  c: Common,
  outcomes: Readonly<Record<string, Value>>,
): 'holds' | 'outcome-null' | 'identifier-not-in-value' {
  const v = outcomes[c.outcomeIdentifier] ?? null;
  if (v === null || v.cardinality === 'record') return 'outcome-null';
  const values: readonly unknown[] = v.cardinality === 'single' ? [v.value] : v.value;
  return values.some((s) => String(s) === c.identifier) ? 'holds' : 'identifier-not-in-value';
}

function byOutcome(
  c: Common,
  outcomes: Readonly<Record<string, Value>>,
  basis: 'outcomes' | 'start-values',
  feedbackOff: boolean,
): FeedbackVisibility {
  const h = holds(c, outcomes);
  if (c.showHide === 'hide') {
    return h === 'holds'
      ? { visible: false, reason: 'hidden-by-hide', basis, feedbackOff }
      : { visible: true, reason: 'shown-by-outcome', basis, feedbackOff };
  }
  return h === 'holds'
    ? { visible: true, reason: 'shown-by-outcome', basis, feedbackOff }
    : { visible: false, reason: h, basis, feedbackOff };
}

/** Whether the session of an item is closed (info§7.19.1, info§2.2.2.3). */
export function itemSessionClosed(
  i: Pick<
    ItemFeedbackInput,
    'attempts' | 'maxAttempts' | 'adaptive' | 'completionStatus' | 'closed'
  >,
): boolean {
  if (i.closed !== undefined) return i.closed;
  if (i.adaptive) return i.completionStatus === 'completed';
  const max = i.maxAttempts ?? 1;
  return max > 0 && i.attempts >= max;
}

export function feedbackVisibility(input: FeedbackInput): FeedbackVisibility {
  if (input.kind === 'test') {
    const ended = input.scope === 'part' ? (input.partEnded ?? false) : (input.testEnded ?? false);
    const ready =
      input.access === 'atEnd'
        ? ended
        : input.outcomeProcessed &&
          (input.submissionMode === 'individual' ||
            (input.partEnded ?? false) ||
            (input.testEnded ?? false));
    if (!ready) {
      return { visible: false, reason: 'test-feedback-not-yet', basis: 'none', feedbackOff: false };
    }
    return byOutcome(input, input.outcomes, 'outcomes', false);
  }
  const closed = itemSessionClosed(input);
  const off =
    input.attempts > 0 &&
    closed &&
    input.showFeedback !== true &&
    !(input.adaptive === true && input.allowReview === true);
  const before = (input.submissions ?? input.attempts) === 0;
  if (before || off) {
    if (input.kind === 'modal') {
      return {
        visible: false,
        reason: before ? 'modal-before-first-attempt' : 'modal-feedback-off',
        basis: 'none',
        feedbackOff: off,
      };
    }
    return byOutcome(input, input.startOutcomes, 'start-values', off);
  }
  return byOutcome(input, input.outcomes, 'outcomes', false);
}

export type ItemFeedbackState = Pick<
  ItemFeedbackInput,
  | 'outcomes'
  | 'startOutcomes'
  | 'attempts'
  | 'submissions'
  | 'maxAttempts'
  | 'adaptive'
  | 'completionStatus'
  | 'showFeedback'
  | 'allowReview'
  | 'closed'
>;

export interface ItemFeedbackEntry extends FeedbackVisibility {
  /** Path in the form of the validation layer (`/qti-assessment-item[1]/...`). */
  readonly path: string;
  readonly element: 'qti-modal-feedback' | 'qti-feedback-block' | 'qti-feedback-inline';
  readonly identifier: string;
  readonly outcomeIdentifier: string;
  readonly showHide: 'show' | 'hide';
}

const FEEDBACK_KIND = {
  'qti-modal-feedback': 'modal',
  'qti-feedback-block': 'block',
  'qti-feedback-inline': 'inline',
} as const;

/** `feedbackVisibility` for every feedback element of an item, in document order. */
export function itemFeedbackVisibility(
  itemDocument: XmlElement,
  state: ItemFeedbackState,
  includes: IncludeOptions = {},
): ItemFeedbackEntry[] {
  const item = resolveItemIncludes(itemDocument, includes);
  const paths = buildPaths(item);
  const out: ItemFeedbackEntry[] = [];
  const visit = (e: XmlElement): void => {
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      if (c.ns === QTI_ASI_NAMESPACE && c.name in FEEDBACK_KIND) {
        const element = c.name as ItemFeedbackEntry['element'];
        const identifier = c.attributes['identifier'] ?? '';
        const outcomeIdentifier = c.attributes['outcome-identifier'] ?? '';
        const showHide = c.attributes['show-hide'] === 'hide' ? 'hide' : 'show';
        const r = feedbackVisibility({
          ...state,
          adaptive: state.adaptive ?? parseXsBoolean(item.attributes['adaptive']) === true,
          kind: FEEDBACK_KIND[element],
          identifier,
          outcomeIdentifier,
          showHide,
        });
        const steps = paths.get(c);
        out.push({
          ...r,
          path: steps ? pathToString({ steps }) : `/${c.name}[1]`,
          element,
          identifier,
          outcomeIdentifier,
          showHide,
        });
      }
      visit(c);
    }
  };
  visit(item);
  return out;
}
