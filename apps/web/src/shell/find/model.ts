import type { PageFindMatch } from '@qti3-editor/editor';
import type { FindMatch, FindOptions } from '@qti3-editor/qti-model';

/** What the author asked Find for; kept in the store so a command and the bar share it. */
export interface FindState {
  open: boolean;
  replaceOpen: boolean;
  query: string;
  replacement: string;
  matchCase: boolean;
  wholeWord: boolean;
  /** Index of the current result. */
  at: number;
  /** Counts up when a command asks for the focus in the bar. */
  focus: number;
  /** What Find said last; the bar shows it and the status region says it. */
  said: string;
  /** Look in: this question, or the whole package (rationale §6). */
  scope: FindScope;
  /** The results in the package, as last searched; null in the scope of one question. */
  pkg: readonly PackageHit[] | null;
  /** Index of the current result in `pkg`. */
  pkgAt: number;
  /** Replace all in the package waits for its confirmation. */
  confirm: boolean;
  /** The last thing that happened was a Replace that took the last result away. */
  replacedAll: boolean;
}

export type FindScope = 'item' | 'package';

/** One result in a document of the package. */
export interface PackageHit {
  readonly match: FindMatch;
  /** Path of the document in the package. */
  readonly path: string;
  /** The title of the document, as the tree shows it. */
  readonly title: string;
  /** Place of the match among the matches of its document, in the order of the model. */
  readonly ordinal: number;
}

export const NO_FIND: FindState = {
  open: false,
  replaceOpen: false,
  query: '',
  replacement: '',
  matchCase: false,
  wholeWord: false,
  at: 0,
  focus: 0,
  said: '',
  scope: 'item',
  pkg: null,
  pkgAt: 0,
  confirm: false,
  replacedAll: false,
};

export const optionsOf = (f: FindState): FindOptions => ({
  matchCase: f.matchCase,
  wholeWord: f.wholeWord,
  keepCase: true,
});

/**
 * The results the bar counts for one question, in the reading order of the page (`pageFind`). The
 * title of the item counts too (it comes last, with what is not on the page): it is a field of
 * Properties, and the package list counts it as well, so the numbers agree.
 */
export const countable = (matches: readonly PageFindMatch[]): PageFindMatch[] => [...matches];

type PlaceKey =
  | 'text'
  | 'heading'
  | 'list'
  | 'table'
  | 'prompt'
  | 'answer'
  | 'feedback'
  | 'popup'
  | 'instructions'
  | 'catalog'
  | 'correct'
  | 'alt'
  | 'tooltip'
  | 'name'
  | 'label'
  | 'placeholder'
  | 'message'
  | 'title';

const ATTRIBUTE_PLACE: Readonly<Record<string, PlaceKey>> = {
  alt: 'alt',
  title: 'tooltip',
  'aria-label': 'name',
  label: 'label',
  'placeholder-text': 'placeholder',
};

const ANSWERS = new Set([
  'qti-simple-choice',
  'qti-simple-associable-choice',
  'qti-inline-choice',
  'qti-gap-text',
  'qti-hottext',
  'qti-hotspot-choice',
  'qti-associable-hotspot',
  'qti-label',
]);

/** Where a result is, as a key of `find.place.*`: the words of the page, not of the XML. */
export function placeOf(match: FindMatch): PlaceKey {
  if (match.kind === 'readonly') return 'correct';
  if (match.part === 'title') return 'title';
  if (match.attribute !== undefined)
    return (
      ATTRIBUTE_PLACE[match.attribute] ??
      (match.attribute.endsWith('-message') ? 'message' : 'label')
    );
  if (match.part === 'modal-feedback') return 'popup';
  if (match.part === 'catalog') return 'catalog';
  if (match.part === 'rubric') return 'instructions';
  if (match.part === 'test-feedback') return 'feedback';
  const names = match.block.steps.map((s) => s.name);
  if (names.includes('qti-prompt')) return 'prompt';
  if (names.some((n) => ANSWERS.has(n))) return 'answer';
  if (names.some((n) => n === 'qti-feedback-block' || n === 'qti-feedback-inline'))
    return 'feedback';
  if (names.includes('qti-rubric-block')) return 'instructions';
  const last = names[names.length - 1] ?? '';
  if (/^h[1-6]$/.test(last)) return 'heading';
  if (last === 'li' || last === 'dt' || last === 'dd') return 'list';
  if (last === 'td' || last === 'th' || last === 'caption') return 'table';
  return 'text';
}
