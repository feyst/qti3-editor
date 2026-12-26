import { createElement, text, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { insertInItemOrder } from './itemChildren';

/**
 * The hint rules of the adaptive-safe form (ADR 0029 section 2a, overige.md 5.3), kept apart from
 * `scoring.ts`: removing them from a response processing, and writing them after the standard
 * form. Order of the rules: zeroing, scoring, lookups, feedback, hints, completion.
 */

const isEl = (n: XmlNode, name?: string): n is XmlElement =>
  n.kind === 'element' && (name === undefined || n.name === name);

const q = (name: string, attrs: Record<string, string> = {}, kids: XmlNode[] = []): XmlElement =>
  createElement(name as 'qti-value', attrs as never, kids as never);

const meaningful = (el: XmlElement): XmlNode[] =>
  el.children.filter((c) => c.kind === 'element' || (c.kind === 'text' && c.value.trim() !== ''));

const variable = (id: string) => q('qti-variable', { identifier: id });
const identifierValue = (v: string) =>
  q('qti-base-value', { 'base-type': 'identifier' }, [text(v)]);

/** One hint button of the item: its response identifier, and whether a hint block belongs to it. */
export interface HintButton {
  id: string;
  /** A `qti-feedback-block` `HINT_<id>` follows it ("shows a hint"); otherwise it finishes the question. */
  hint: boolean;
  /** A `qti-feedback-block` `END_<id>`: feedback after the attempt the button ended (B3). */
  end?: boolean;
}

/**
 * The outcome of the answer feedback in the form "try again" (ADR 0029 section 2c): built again at
 * every submission, next to FEEDBACK, which keeps the hints.
 */
export const ATTEMPT_FEEDBACK = 'ATTEMPT_FEEDBACK';

/** `ATTEMPT_FEEDBACK := NULL`: the start of the answer feedback of a submission (section 2c). */
export function isAttemptReset(part: XmlNode): boolean {
  if (!isEl(part, 'qti-set-outcome-value')) return false;
  const kids = meaningful(part);
  const only = kids[0];
  return (
    part.attributes['identifier'] === ATTEMPT_FEEDBACK &&
    kids.length === 1 &&
    only !== undefined &&
    isEl(only, 'qti-null')
  );
}

const attemptReset = (): XmlElement =>
  q('qti-set-outcome-value', { identifier: ATTEMPT_FEEDBACK }, [q('qti-null')]);

/** The identifier of the feedback block of a hint button. */
export const hintBlockId = (id: string): string => `HINT_${id}`;

/** The identifier of the feedback block shown after the attempt a button ended (B3). */
export const endBlockId = (id: string): string => `END_${id}`;

/** The button a rule test is about: `qti-variable H`, or the guarded `qti-and(qti-variable H, …)`. */
function buttonOfTest(test: XmlNode | undefined): string | null {
  const first = test && isEl(test, 'qti-and') ? meaningful(test)[0] : test;
  return first && isEl(first, 'qti-variable') ? (first.attributes['identifier'] ?? null) : null;
}

/** True for a response condition that is a hint rule or the completion rule of section 2a. */
export function isHintRule(part: XmlNode): boolean {
  if (!isEl(part, 'qti-response-condition')) return false;
  const branches = meaningful(part);
  const branch = branches[0];
  if (branches.length !== 1 || !branch || !isEl(branch, 'qti-response-if')) return false;
  const kids = meaningful(branch);
  const action = kids.at(-1);
  if (kids.length !== 2 || !action || !isEl(action, 'qti-set-outcome-value')) return false;
  const value = meaningful(action)[0];
  if (!value) return false;
  if (action.attributes['identifier'] === 'completionStatus')
    return isEl(value, 'qti-base-value') && JSON.stringify(value.children).includes('completed');
  if (action.attributes['identifier'] !== 'FEEDBACK' || !isEl(value, 'qti-multiple')) return false;
  const hint = meaningful(value)[1];
  if (hint === undefined || !isEl(hint, 'qti-base-value')) return false;
  const mark = JSON.stringify(hint.children);
  if (mark.includes('"HINT_')) return true;
  // B3: the feedback after pressing is only the editor's when its mark names the tested button.
  const button = buttonOfTest(kids[0]);
  return button !== null && mark.includes(`"${endBlockId(button)}"`);
}

/** The button a test `or(is-null(H), not(H))` is about, or `null` when it is not that shape. */
function unpressedId(test: XmlNode | undefined): string | null {
  if (!test || !isEl(test, 'qti-or')) return null;
  const [a, b, ...more] = meaningful(test);
  if (more.length > 0 || !a || !b || !isEl(a, 'qti-is-null') || !isEl(b, 'qti-not')) return null;
  const x = meaningful(a)[0];
  const y = meaningful(b)[0];
  if (!x || !y || !isEl(x, 'qti-variable') || !isEl(y, 'qti-variable')) return null;
  const id = x.attributes['identifier'];
  return id !== undefined && id === y.attributes['identifier'] ? id : null;
}

/** The buttons of a "no button used" test: one `or`, or an `and` of them. */
function unpressedIds(test: XmlNode | undefined): string[] | null {
  if (!test) return null;
  const one = unpressedId(test);
  if (one !== null) return [one];
  if (!isEl(test, 'qti-and')) return null;
  const ids = meaningful(test).map(unpressedId);
  return ids.length > 1 && ids.every((i): i is string => i !== null) ? ids : null;
}

/**
 * The guard group of ADR 0029 section 2b: one response condition whose test is "no hint button
 * used" and whose body is only nested response conditions (the feedback rules).
 */
export function isGuardGroup(part: XmlNode): boolean {
  if (!isEl(part, 'qti-response-condition')) return false;
  const branches = meaningful(part);
  const branch = branches[0];
  if (branches.length !== 1 || !branch || !isEl(branch, 'qti-response-if')) return false;
  const [test, ...body] = meaningful(branch);
  // In the form "try again" the answer feedback starts with its reset (section 2c).
  const rules = body.filter((b, i) => !(i === 0 && isAttemptReset(b)));
  return (
    unpressedIds(test) !== null &&
    rules.length > 0 &&
    rules.every((b) => isEl(b, 'qti-response-condition'))
  );
}

/** The feedback rules inside a guard group. */
const unwrapGuard = (part: XmlNode): XmlNode[] =>
  isGuardGroup(part) && isEl(part)
    ? meaningful(meaningful(part)[0] as XmlElement).slice(1)
    : [part];

/**
 * Removes the hint and completion rules from the response processing in `children` and takes the
 * feedback rules out of their guard group, when what remains is the standard form (empty, or
 * starting with the zeroing of SCORE). Anything else is a response processing of the author's own:
 * nothing is changed and `false` comes back.
 */
export function stripHintRules(children: XmlNode[]): boolean {
  const at = children.findIndex((c) => isEl(c, 'qti-response-processing'));
  const rpEl = children[at];
  if (!rpEl || !isEl(rpEl) || rpEl.attributes['template'] !== undefined) return false;
  const parts = meaningful(rpEl);
  const rest = parts.flatMap(unwrapGuard).filter((p) => !isHintRule(p) && !isAttemptReset(p));
  if (rest.length === parts.length && !parts.some(isGuardGroup)) return false;
  const first = rest[0];
  const zeroing =
    first !== undefined &&
    isEl(first, 'qti-set-outcome-value') &&
    first.attributes['identifier'] === 'SCORE';
  if (rest.length > 0 && !zeroing) return false;
  if (rest.length === 0) children.splice(at, 1);
  else children[at] = { ...rpEl, children: rest };
  return true;
}

/** Is there a hint or completion rule in the response processing? */
export function hasHintRules(children: readonly XmlNode[]): boolean {
  const rpEl = children.find((c): c is XmlElement => isEl(c, 'qti-response-processing'));
  return (
    rpEl !== undefined &&
    meaningful(rpEl).some((p) => isHintRule(p) || isGuardGroup(p) || isAttemptReset(p))
  );
}

/**
 * Rule 2 for one hint button: the hint comes at FEEDBACK once and stays. The same rule with the
 * mark `END_<id>` shows the feedback after the attempt the button ended (B3).
 */
export function hintRule(id: string, mark = hintBlockId(id)): XmlElement {
  const block = identifierValue(mark);
  return q('qti-response-condition', {}, [
    q('qti-response-if', {}, [
      q('qti-and', {}, [
        variable(id),
        q('qti-or', {}, [
          q('qti-is-null', {}, [variable('FEEDBACK')]),
          q('qti-not', {}, [q('qti-member', {}, [block, variable('FEEDBACK')])]),
        ]),
      ]),
      q('qti-set-outcome-value', { identifier: 'FEEDBACK' }, [
        q('qti-multiple', {}, [variable('FEEDBACK'), identifierValue(mark)]),
      ]),
    ]),
  ]);
}

/** "No hint button was used": the test of the completion rule and of the guard group. */
function unpressedTest(ids: readonly string[]): XmlElement {
  const unpressed = ids.map((id) =>
    q('qti-or', {}, [q('qti-is-null', {}, [variable(id)]), q('qti-not', {}, [variable(id)])]),
  );
  return unpressed.length === 1 ? (unpressed[0] as XmlElement) : q('qti-and', {}, unpressed);
}

/**
 * Rule 3: a submission without a pressed hint button completes the item. A button without a hint
 * ("finishes the question") ends the attempt like a submission, so it completes the item too: per
 * call of the response processing at most one end attempt response is true (info§5.45), and the
 * cycle of an adaptive item only stops at `completed` (info§2.2.2.3). Without hint buttons every
 * submission completes.
 */
export function completionRule(ids: readonly string[]): XmlElement {
  return q('qti-response-condition', {}, [
    q('qti-response-if', {}, [
      ids.length > 0
        ? unpressedTest(ids)
        : q('qti-base-value', { 'base-type': 'boolean' }, [text('true')]),
      q('qti-set-outcome-value', { identifier: 'completionStatus' }, [
        identifierValue('completed'),
      ]),
    ]),
  ]);
}

/** The form "try again" (section 2c): how the item ends, and what "all right" is. */
export interface RetryRules {
  /** "Stop after n attempts"; null: the item ends only when all is right. */
  limit: number | null;
  /** The right test of every scored question (section 2b). */
  rights: XmlElement[];
}

/**
 * Point 4 of section 2c: no hint button used, and all right or the limit of attempts reached.
 * Null when nothing can end the item (no question with a right answer, no limit).
 */
function retryCompletion(ids: readonly string[], retry: RetryRules): XmlElement | null {
  const right =
    retry.rights.length === 0
      ? null
      : retry.rights.length === 1
        ? (retry.rights[0] as XmlElement)
        : q('qti-and', {}, retry.rights);
  const limit =
    retry.limit === null
      ? null
      : q('qti-gte', {}, [
          variable('numAttempts'),
          q('qti-base-value', { 'base-type': 'integer' }, [text(String(retry.limit))]),
        ]);
  const done = right && limit ? q('qti-or', {}, [right, limit]) : (right ?? limit);
  if (!done) return null;
  return q('qti-response-condition', {}, [
    q('qti-response-if', {}, [
      ids.length > 0 ? q('qti-and', {}, [unpressedTest(ids), done]) : done,
      q('qti-set-outcome-value', { identifier: 'completionStatus' }, [
        identifierValue('completed'),
      ]),
    ]),
  ]);
}

/**
 * Writes the hint rules (section 2a, blocks 2 and 3) at the end of the response processing and
 * makes sure `FEEDBACK` is declared (multiple identifier, no default). Without a response
 * processing a new one is made: the zeroing of SCORE belongs to the scoring and is not added.
 */
export function appendHintRules(
  children: XmlNode[],
  buttons: readonly HintButton[],
  /** How many rules at the end of the response processing are feedback rules (section 2b). */
  feedbackRules = 0,
  /** The form "try again" (section 2c): the answer feedback is built again at every submission. */
  retry?: RetryRules,
): void {
  if (buttons.length === 0 && !retry) return;
  // Only the hint buttons hold the item open and keep the answer feedback back (B3, spec-analist).
  const hintIds = buttons.filter((b) => b.hint).map((b) => b.id);
  const completion = retry ? retryCompletion(hintIds, retry) : completionRule(hintIds);
  const rules: XmlNode[] = [
    ...buttons.filter((b) => b.hint).map((b) => hintRule(b.id)),
    ...buttons.filter((b) => b.end === true).map((b) => hintRule(b.id, endBlockId(b.id))),
    ...(completion ? [completion] : []),
  ];
  const at = children.findIndex((c) => isEl(c, 'qti-response-processing'));
  const rpEl = children[at];
  if (rpEl && isEl(rpEl)) {
    let parts = meaningful(rpEl);
    const count = Math.min(feedbackRules, parts.length);
    const feedback = count > 0 ? parts.slice(-count) : [];
    const before = parts.slice(0, parts.length - count);
    // Try again: the answer feedback of the last submission only (section 2c, point 2).
    const answer = retry ? [attemptReset(), ...feedback] : feedback;
    if (hintIds.length > 0 && answer.length > 0) {
      // The feedback rules only run for a submission, not for a hint request (section 2b).
      parts = [
        ...before,
        q('qti-response-condition', {}, [
          q('qti-response-if', {}, [unpressedTest(hintIds), ...answer]),
        ]),
      ];
    } else parts = [...before, ...answer];
    children[at] = { ...rpEl, children: [...parts, ...rules] };
  } else
    insertInItemOrder(
      children,
      q('qti-response-processing', {}, [...(retry ? [attemptReset()] : []), ...rules]),
    );
  if (
    retry &&
    !children.some(
      (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === ATTEMPT_FEEDBACK,
    )
  )
    insertInItemOrder(
      children,
      q('qti-outcome-declaration', {
        identifier: ATTEMPT_FEEDBACK,
        cardinality: 'multiple',
        'base-type': 'identifier',
      }),
    );
  if (
    buttons.some((b) => b.hint || b.end === true) &&
    !children.some(
      (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === 'FEEDBACK',
    )
  )
    insertInItemOrder(
      children,
      q('qti-outcome-declaration', {
        identifier: 'FEEDBACK',
        cardinality: 'multiple',
        'base-type': 'identifier',
      }),
    );
}

const OUTCOME_FEEDBACK = new Set([
  'qti-feedback-block',
  'qti-feedback-inline',
  'qti-modal-feedback',
]);

/** Whether a feedback element or a rule of the item uses the outcome `id`. */
export function usesOutcome(children: readonly XmlNode[], id: string): boolean {
  const walk = (el: XmlElement): boolean =>
    (OUTCOME_FEEDBACK.has(el.name) && el.attributes['outcome-identifier'] === id) ||
    ((el.name === 'qti-variable' || el.name === 'qti-set-outcome-value') &&
      el.attributes['identifier'] === id) ||
    el.children.some((c) => isEl(c) && walk(c));
  return children.some(
    (c) =>
      (isEl(c, 'qti-item-body') ||
        isEl(c, 'qti-modal-feedback') ||
        isEl(c, 'qti-response-processing')) &&
      walk(c),
  );
}

/**
 * An ATTEMPT_FEEDBACK that nothing uses any more, in an item that is not adaptive: what is left
 * after "try again" was turned off (ADR 0029 section 2c). It goes.
 */
export function dropUnusedAttemptFeedback(children: XmlNode[]): void {
  const at = children.findIndex(
    (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === ATTEMPT_FEEDBACK,
  );
  if (at >= 0 && !usesOutcome(children, ATTEMPT_FEEDBACK)) children.splice(at, 1);
}
