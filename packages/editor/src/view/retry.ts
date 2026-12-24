import {
  createElement,
  type ItemDocument,
  type XmlElement,
  type XmlNode,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import { insertInItemOrder } from './itemChildren';
import { retryOf } from './scoring';
import { ATTEMPT_FEEDBACK, stripHintRules, usesOutcome } from './scoringHints';

/**
 * "After a wrong answer, the student can try again" (ADR 0029 section 2c, ADR 0042 point 1): the
 * item becomes adaptive, and the answer feedback moves from FEEDBACK to ATTEMPT_FEEDBACK, which the
 * response processing makes empty at every submission. The rules themselves are written when the
 * item is written (`syncScoring`); this only sets what they are read from.
 */

const isEl = (n: XmlNode, name?: string): n is XmlElement =>
  n.kind === 'element' && (name === undefined || n.name === name);

const FEEDBACK_ELEMENTS = new Set([
  'qti-feedback-block',
  'qti-feedback-inline',
  'qti-modal-feedback',
]);

/** A mark of answer feedback (ADR 0029 section 2b): right, wrong, empty, or a total score. */
export const isAnswerMark = (identifier: string): boolean =>
  /_(RIGHT|WRONG|EMPTY)$/.test(identifier) || /^SCORE_(AT_LEAST|BELOW)_/.test(identifier);

/** The setting of the item: null when students do not try again. */
export function retrySetting(root: XmlElement): { limit: number | null } | null {
  return parseXsBoolean(root.attributes['adaptive']) === true ? retryOf(root.children) : null;
}

/** The outcome new answer feedback goes in: ATTEMPT_FEEDBACK when students try again. */
export function answerFeedbackOutcome(root: XmlElement | undefined): string {
  return root && retrySetting(root) ? ATTEMPT_FEEDBACK : 'FEEDBACK';
}

/** Whether an outcome holds answer feedback of the editor: FEEDBACK, or ATTEMPT_FEEDBACK. */
export const isAnswerFeedbackOutcome = (outcome: string | undefined | null): boolean =>
  outcome === 'FEEDBACK' || outcome === ATTEMPT_FEEDBACK;

/** Gives every feedback element of the body and every pop-up that `pick` accepts the outcome `to`. */
function moveElements(children: XmlNode[], pick: (el: XmlElement) => boolean, to: string): void {
  const walk = (el: XmlElement): XmlElement => {
    const kids = el.children.map((c) => (isEl(c) ? walk(c) : c));
    const moved =
      FEEDBACK_ELEMENTS.has(el.name) && pick(el)
        ? { ...el.attributes, 'outcome-identifier': to }
        : el.attributes;
    return { ...el, attributes: moved, children: kids };
  };
  children.forEach((c, i) => {
    if (isEl(c, 'qti-item-body') || isEl(c, 'qti-modal-feedback')) children[i] = walk(c);
  });
}

/** Every reference to the outcome `from` in `el` (set, variable, member) becomes `to`. */
function renameOutcome(el: XmlElement, from: string, to: string): XmlElement {
  const named =
    (el.name === 'qti-set-outcome-value' || el.name === 'qti-variable') &&
    el.attributes['identifier'] === from;
  return {
    ...el,
    attributes: named ? { ...el.attributes, identifier: to } : el.attributes,
    children: el.children.map((c) => (isEl(c) ? renameOutcome(c, from, to) : c)),
  };
}

/** The marks that a rule sets: the identifier base values in it. */
function marksIn(el: XmlElement): string[] {
  const out: string[] = [];
  const walk = (e: XmlElement) => {
    if (e.name === 'qti-base-value' && e.attributes['base-type'] === 'identifier')
      out.push(
        e.children
          .map((c) => (c.kind === 'text' ? c.value : ''))
          .join('')
          .trim(),
      );
    for (const c of e.children) if (isEl(c)) walk(c);
  };
  walk(el);
  return out;
}

const declared = (children: readonly XmlNode[], id: string): boolean =>
  children.some((c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === id);

const declare = (children: XmlNode[], id: string): void => {
  if (declared(children, id)) return;
  insertInItemOrder(
    children,
    createElement('qti-outcome-declaration', {
      identifier: id,
      cardinality: 'multiple',
      'base-type': 'identifier',
    }),
  );
};

/** Whether the item has a hint button (`qti-end-attempt-interaction`); it keeps the item adaptive. */
function hasButton(children: readonly XmlNode[]): boolean {
  const walk = (el: XmlElement): boolean =>
    el.name === 'qti-end-attempt-interaction' || el.children.some((c) => isEl(c) && walk(c));
  return children.some((c) => isEl(c, 'qti-item-body') && walk(c));
}

/**
 * The item with "try again" on (`retry`, with its limit of attempts) or off (null). On: adaptive,
 * the answer feedback in ATTEMPT_FEEDBACK (its elements and its rules), and the limit as the rule
 * that ends the item. Off: the answer feedback back in FEEDBACK; the item stays adaptive only for a
 * hint button. The rest of the rules is written when the item is written.
 */
export function setRetry(item: ItemDocument, retry: { limit: number | null } | null): ItemDocument {
  const children = structuredClone<XmlNode[]>([...item.root.children]);
  // The rules of the form go; what stays is the standard form, which the writing builds on.
  stripHintRules(children);
  const at = children.findIndex((c) => isEl(c, 'qti-response-processing'));
  const rpEl = children[at];
  let adaptive: boolean;
  if (retry) {
    adaptive = true;
    moveElements(
      children,
      (el) =>
        el.attributes['outcome-identifier'] === 'FEEDBACK' &&
        isAnswerMark(el.attributes['identifier'] ?? ''),
      ATTEMPT_FEEDBACK,
    );
    if (rpEl && isEl(rpEl)) {
      const parts = rpEl.children.map((p) =>
        isEl(p, 'qti-response-condition') && marksIn(p).some(isAnswerMark)
          ? renameOutcome(p, 'FEEDBACK', ATTEMPT_FEEDBACK)
          : p,
      );
      // The limit, as the rule that ends the item; the writing makes the whole rule of it.
      const limit =
        retry.limit === null
          ? []
          : [
              createElement('qti-response-condition', {}, [
                createElement('qti-response-if', {}, [
                  createElement('qti-gte', {}, [
                    createElement('qti-variable', { identifier: 'numAttempts' }),
                    createElement('qti-base-value', { 'base-type': 'integer' }, [
                      { kind: 'text', value: String(retry.limit) },
                    ]),
                  ]),
                  createElement('qti-set-outcome-value', { identifier: 'completionStatus' }, [
                    createElement('qti-base-value', { 'base-type': 'identifier' }, [
                      { kind: 'text', value: 'completed' },
                    ]),
                  ]),
                ]),
              ]),
            ];
      children[at] = { ...rpEl, children: [...parts, ...limit] };
    }
    declare(children, ATTEMPT_FEEDBACK);
    // FEEDBACK only stays for what still uses it: the hints and the feedback after pressing.
    if (!usesOutcome(children, 'FEEDBACK')) {
      const unused = children.findIndex(
        (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === 'FEEDBACK',
      );
      if (unused >= 0) children.splice(unused, 1);
    }
  } else {
    adaptive = hasButton(children);
    moveElements(
      children,
      (el) => el.attributes['outcome-identifier'] === ATTEMPT_FEEDBACK,
      'FEEDBACK',
    );
    if (rpEl && isEl(rpEl)) children[at] = renameOutcome(rpEl, ATTEMPT_FEEDBACK, 'FEEDBACK');
    const gone = children.findIndex(
      (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === ATTEMPT_FEEDBACK,
    );
    if (gone >= 0) {
      children.splice(gone, 1);
      declare(children, 'FEEDBACK');
    }
  }
  return {
    ...item,
    root: {
      ...item.root,
      attributes: { ...item.root.attributes, adaptive: adaptive ? 'true' : 'false' },
      children,
    },
  };
}
