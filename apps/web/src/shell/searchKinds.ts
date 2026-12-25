import { kindOf } from '@qti3-editor/editor';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { EditorState } from '@tiptap/pm/state';
import { interactionElementOf } from './interactionProps';
import type { AppTextKey } from './editorTexts';

/**
 * Alt+Q and the settings of a question (walkthrough Properties H1, H2). A setting belongs to one
 * kind of question: the id of its control says which (`choice.`, `order.`, `graphic.position.`).
 * The search shows the settings of the question the cursor is in first; the others stay in the list
 * with their kind in the label, and cannot be performed.
 */
const KIND_OF_PREFIX: readonly (readonly [string, string])[] = [
  ['choice.', 'qti-choice-interaction'],
  ['order.', 'qti-order-interaction'],
  ['inlineChoice.', 'qti-inline-choice-interaction'],
  ['textEntry.', 'qti-text-entry-interaction'],
  ['extendedText.', 'qti-extended-text-interaction'],
  ['match.', 'qti-match-interaction'],
  ['associate.', 'qti-associate-interaction'],
  ['gapMatch.', 'qti-gap-match-interaction'],
  ['hottext.', 'qti-hottext-interaction'],
  ['slider.', 'qti-slider-interaction'],
  ['media.', 'qti-media-interaction'],
  ['drawing.', 'qti-drawing-interaction'],
  ['endAttempt.', 'qti-end-attempt-interaction'],
  ['pci.', 'qti-portable-custom-interaction'],
  ['custom.', 'qti-custom-interaction'],
  ['graphic.hotspot.', 'qti-hotspot-interaction'],
  ['graphic.selectPoint.', 'qti-select-point-interaction'],
  ['graphic.position.', 'qti-position-object-stage'],
  ['graphic.order.', 'qti-graphic-order-interaction'],
  ['graphic.associate.', 'qti-graphic-associate-interaction'],
  ['graphic.gap.', 'qti-graphic-gap-match-interaction'],
];

// File upload has no settings of its own in Properties: the other kinds' are still not for it.
const KNOWN: ReadonlySet<string> = new Set([
  ...KIND_OF_PREFIX.map(([, el]) => el),
  'qti-upload-interaction',
]);

const normal = (name: string): string =>
  name === 'qti-position-object-interaction' ? 'qti-position-object-stage' : name;

/** The element of the question a control belongs to, or `null` for a setting every question has. */
export function questionOfControl(id: string): string | null {
  for (const [prefix, element] of KIND_OF_PREFIX) if (id.startsWith(prefix)) return element;
  return null;
}

/**
 * The kinds of question a control is for, or `null` when every question has it. The classes of the
 * look (`ixclass.`, `ix.`) are shared by several kinds and say which in the elements of their paths.
 */
export function questionsOfControl(id: string, xsdPaths: readonly string[]): string[] | null {
  const own = questionOfControl(id);
  if (own) return [own];
  // The messages: the pictures for which the specification defines them, not every one (info§5.30.6).
  if (!['ixclass.', 'ix.', 'graphic.message'].some((prefix) => id.startsWith(prefix))) return null;
  const elements = xsdPaths.map((path) => path.split('/')[0] ?? '').filter((e) => KNOWN.has(e));
  return elements.length > 0 ? [...new Set(elements)] : null;
}

/** Settings of a selected picture: they are not there while a question or an answer is selected. */
export const needsPicture = (id: string): boolean =>
  id.startsWith('page.image.') || id.startsWith('page.picture.');

/** The type of the node the caret or the selection is in. */
export function nodeTypeAt(state: EditorState): string {
  const { selection } = state;
  return 'node' in selection
    ? (selection.node as PMNode).type.name
    : selection.$from.parent.type.name;
}

/** The question the cursor is in (the selected one, or the one around the caret), or `null`. */
export function questionAt(state: EditorState): string | null {
  const find = (node: PMNode): string | null => {
    const name = interactionElementOf(node);
    const wanted = name === null ? null : normal(name);
    return wanted !== null && KNOWN.has(wanted) ? wanted : null;
  };
  const { selection } = state;
  if ('node' in selection) {
    const own = find(selection.node as PMNode);
    if (own) return own;
  }
  for (let depth = selection.$from.depth; depth >= 0; depth -= 1) {
    const found = find(selection.$from.node(depth));
    if (found) return found;
  }
  return null;
}

/** Kinds that have no name among the conversions of the page editor. */
const OWN_NAMES: Readonly<Record<string, AppTextKey>> = {
  'qti-portable-custom-interaction': 'search.kind.pci',
  'qti-media-interaction': 'search.kind.media',
  'qti-drawing-interaction': 'search.kind.drawing',
  'qti-position-object-stage': 'search.kind.position',
  'qti-end-attempt-interaction': 'search.kind.hint',
  'qti-custom-interaction': 'search.kind.custom',
};

/** The name of a kind of question, as the menus say it ("Put in order"). */
export function questionName(element: string, t: (key: string) => string): string {
  const own = OWN_NAMES[element];
  if (own) return t(own);
  const kind = kindOf(element);
  const key = kind ? `editor.convert.kind.${kind.id}` : '';
  const name = key ? t(key) : '';
  return name && name !== key ? name : element;
}

/**
 * Settings that a question shows only after another choice: the control that makes them show, and
 * the sentence that says so. Alt+Q goes to that control instead of landing on nothing (H2).
 */
export interface HiddenSetting {
  /** The control that shows it; `null` when a part of the picture has to be chosen first. */
  readonly reveal: string | null;
  readonly reason: AppTextKey;
}

const UP_TO: AppTextKey = 'search.hidden.upTo';
const POINT: AppTextKey = 'search.hidden.point';
const PLACE: AppTextKey = 'search.hidden.object';

/** Settings of a part of the picture: there is no control to go to, the sentence says what to do. */
const PART_RULES: readonly (readonly [string, AppTextKey])[] = [
  ['graphic.position.', 'search.hidden.object'],
  ['graphic.selectPoint.', 'search.hidden.point'],
  ['graphic.area.', 'search.hidden.area'],
];

/** The sentence for a setting of a part of the picture that is not chosen, or `undefined`. */
export const partReasonOf = (id: string): AppTextKey | undefined =>
  PART_RULES.find(([prefix]) => id.startsWith(prefix))?.[1];

/** What hides a setting, or `undefined` when it is only a matter of time before it shows. */
export function hiddenOf(id: string): HiddenSetting | undefined {
  const own = HIDDEN[id];
  if (own) return own;
  const rule = PART_RULES.find(([prefix]) => id.startsWith(prefix));
  return rule ? { reveal: null, reason: rule[1] } : undefined;
}

export const HIDDEN: Readonly<Record<string, HiddenSetting>> = {
  'graphic.associate.matchMax': { reveal: null, reason: 'search.hidden.area' },
  'pci.settingValue': { reveal: null, reason: 'search.hidden.noSettings' },
  'graphic.order.min': { reveal: 'graphic.order.which', reason: 'search.hidden.orderUpTo' },
  'graphic.order.keep': { reveal: null, reason: 'search.hidden.keepOrder' },
  'graphic.order.warnAgain': { reveal: null, reason: 'search.hidden.keepOrder' },
  'choice.minChoices': { reveal: 'choice.pick', reason: UP_TO },
  'choice.maxChoices': { reveal: 'choice.pick', reason: UP_TO },
  'order.minChoices': { reveal: 'order.pick', reason: UP_TO },
  'order.maxChoices': { reveal: 'order.pick', reason: UP_TO },
  'hottext.minChoices': { reveal: 'hottext.pick', reason: UP_TO },
  'hottext.maxChoices': { reveal: 'hottext.pick', reason: UP_TO },
  'graphic.hotspot.minChoices': { reveal: 'graphic.hotspot.pick', reason: UP_TO },
  'graphic.hotspot.maxChoices': { reveal: 'graphic.hotspot.pick', reason: UP_TO },
  'graphic.selectPoint.minChoices': { reveal: 'graphic.selectPoint.pick', reason: UP_TO },
  'graphic.selectPoint.maxChoices': { reveal: 'graphic.selectPoint.pick', reason: UP_TO },
  'graphic.position.minChoices': { reveal: 'graphic.position.pick', reason: UP_TO },
  'graphic.position.maxChoices': { reveal: 'graphic.position.pick', reason: UP_TO },
  'extendedText.minStrings': { reveal: 'extendedText.separate', reason: 'search.hidden.strings' },
  'graphic.selectPoint.pointX': { reveal: 'graphic.selectPoint.pick', reason: POINT },
  'graphic.selectPoint.pointY': { reveal: 'graphic.selectPoint.pick', reason: POINT },
  'graphic.selectPoint.moveInside': { reveal: 'graphic.selectPoint.pick', reason: POINT },
  'graphic.position.placeX': { reveal: 'graphic.position.pick', reason: PLACE },
  'graphic.position.placeY': { reveal: 'graphic.position.pick', reason: PLACE },
  'graphic.position.tolerance': { reveal: 'graphic.position.pick', reason: PLACE },
  'graphic.position.holding': { reveal: 'graphic.position.pick', reason: PLACE },
  'graphic.position.holdX': { reveal: 'graphic.position.pick', reason: PLACE },
  'graphic.position.holdY': { reveal: 'graphic.position.pick', reason: PLACE },
};
