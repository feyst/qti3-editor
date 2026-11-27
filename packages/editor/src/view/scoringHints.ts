import { createElement, text, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';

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
}

/** The identifier of the feedback block of a hint button. */
export const hintBlockId = (id: string): string => `HINT_${id}`;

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
  return (
    hint !== undefined &&
    isEl(hint, 'qti-base-value') &&
    JSON.stringify(hint.children).includes('"HINT_')
  );
}

/**
 * Removes the hint and completion rules from the response processing in `children`, when what
 * remains is the standard form (empty, or starting with the zeroing of SCORE). Anything else is a
 * response processing of the author's own: nothing is changed and `false` comes back.
 */
export function stripHintRules(children: XmlNode[]): boolean {
  const at = children.findIndex((c) => isEl(c, 'qti-response-processing'));
  const rpEl = children[at];
  if (!rpEl || !isEl(rpEl) || rpEl.attributes['template'] !== undefined) return false;
  const parts = meaningful(rpEl);
  const rest = parts.filter((p) => !isHintRule(p));
  if (rest.length === parts.length) return false;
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
  return rpEl !== undefined && meaningful(rpEl).some(isHintRule);
}

const ORDER = [
  'qti-context-declaration',
  'qti-response-declaration',
  'qti-outcome-declaration',
  'qti-template-declaration',
  'qti-template-processing',
  'qti-assessment-stimulus-ref',
  'qti-companion-materials-info',
  'qti-stylesheet',
  'qti-catalog-info',
  'qti-item-body',
  'qti-response-processing',
  'qti-modal-feedback',
];

function insertInOrder(children: XmlNode[], el: XmlElement): void {
  const rank = ORDER.indexOf(el.name);
  let at = 0;
  children.forEach((c, i) => {
    if (isEl(c) && ORDER.indexOf(c.name) <= rank) at = i + 1;
  });
  children.splice(at, 0, el);
}

/** Rule 2 for one hint button: the hint comes at FEEDBACK once and stays. */
function hintRule(id: string): XmlElement {
  const block = identifierValue(hintBlockId(id));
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
        q('qti-multiple', {}, [variable('FEEDBACK'), identifierValue(hintBlockId(id))]),
      ]),
    ]),
  ]);
}

/** Rule 3: a submission without a pressed button completes the item. */
function completionRule(ids: readonly string[]): XmlElement {
  const unpressed = ids.map((id) =>
    q('qti-or', {}, [q('qti-is-null', {}, [variable(id)]), q('qti-not', {}, [variable(id)])]),
  );
  const test = unpressed.length === 1 ? (unpressed[0] as XmlElement) : q('qti-and', {}, unpressed);
  return q('qti-response-condition', {}, [
    q('qti-response-if', {}, [
      test,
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
export function appendHintRules(children: XmlNode[], buttons: readonly HintButton[]): void {
  if (buttons.length === 0) return;
  const rules: XmlNode[] = [
    ...buttons.filter((b) => b.hint).map((b) => hintRule(b.id)),
    completionRule(buttons.map((b) => b.id)),
  ];
  const at = children.findIndex((c) => isEl(c, 'qti-response-processing'));
  const rpEl = children[at];
  if (rpEl && isEl(rpEl)) children[at] = { ...rpEl, children: [...meaningful(rpEl), ...rules] };
  else insertInOrder(children, q('qti-response-processing', {}, rules));
  if (
    buttons.some((b) => b.hint) &&
    !children.some(
      (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === 'FEEDBACK',
    )
  )
    insertInOrder(
      children,
      q('qti-outcome-declaration', {
        identifier: 'FEEDBACK',
        cardinality: 'multiple',
        'base-type': 'identifier',
      }),
    );
}
