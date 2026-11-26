import { VOCABULARY_CLASSES } from './classes.generated';

/**
 * Class picker (vlak.md section 9): a curated list per target and the full searchable list of
 * the shared vocabulary. Doubtful tokens (`doubt` in the coverage matrix) are kept and shown with a
 * note, but never curated and never suggested.
 */

export type ClassGroup =
  | 'Text'
  | 'Reading'
  | 'Look'
  | 'Alignment and indent'
  | 'Columns'
  | 'Vertical writing and float'
  | 'List numbering'
  | 'Display and flex'
  | 'Spacing'
  | 'Size';

export const CLASS_GROUPS: readonly ClassGroup[] = [
  'Text',
  'Reading',
  'Look',
  'Alignment and indent',
  'Columns',
  'Vertical writing and float',
  'List numbering',
  'Display and flex',
  'Spacing',
  'Size',
];

export interface ClassEntry {
  readonly token: string;
  /** Plain name shown first; the token is shown under it. */
  readonly name: string;
  readonly group: ClassGroup;
  /** Pattern notation (`qti-layout-col-*`): not a real class, never checkable. */
  readonly pattern: boolean;
  /** True for a token the spec is unclear about. */
  readonly doubt: boolean;
  /** The reason (from the matrix) when `doubt` is set. */
  readonly doubtNote: string | null;
  readonly specRef: string;
}

const GROUP_BY_PREFIX: readonly (readonly [string, ClassGroup])[] = [
  ['qti-underline', 'Text'],
  ['qti-italic', 'Text'],
  ['qti-keyword-emphasis', 'Reading'],
  ['qti-hidden', 'Reading'],
  ['qti-visually-hidden', 'Reading'],
  ['qti-bordered', 'Look'],
  ['qti-well', 'Look'],
  ['qti-fullwidth', 'Look'],
  ['qti-align-', 'Alignment and indent'],
  ['qti-valign-', 'Alignment and indent'],
  ['qti-text-indent-', 'Alignment and indent'],
  ['qti-layout', 'Columns'],
  ['qti-writing-mode', 'Vertical writing and float'],
  ['qti-float', 'Vertical writing and float'],
  ['qti-text-orientation', 'Vertical writing and float'],
  ['qti-text-combine', 'Vertical writing and float'],
  ['qti-list-style-type', 'List numbering'],
  ['qti-display', 'Display and flex'],
  ['qti-flex', 'Display and flex'],
  ['qti-margin', 'Spacing'],
  ['qti-padding', 'Spacing'],
  ['qti-height', 'Size'],
  ['qti-width', 'Size'],
  ['qti-input-width', 'Size'],
];

function groupOf(token: string): ClassGroup {
  return GROUP_BY_PREFIX.find(([prefix]) => token.startsWith(prefix))?.[1] ?? 'Display and flex';
}

/** "qti-list-style-type-lower-alpha" becomes "List style type lower alpha". */
export function plainName(token: string): string {
  const words = token.replace(/^qti-/, '').replaceAll('-', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const ALL_CLASSES: readonly ClassEntry[] = VOCABULARY_CLASSES.map((row) => ({
  token: row.token,
  name: plainName(row.token),
  group: groupOf(row.token),
  pattern: row.token.endsWith('-*') || row.token.includes('*'),
  doubt: row.doubt !== null,
  doubtNote: row.doubt,
  specRef: row.specRef,
}));

/** The full list grouped by target, in the order of {@link CLASS_GROUPS}. */
export function groupedClasses(): readonly { group: ClassGroup; classes: readonly ClassEntry[] }[] {
  return CLASS_GROUPS.map((group) => ({
    group,
    classes: ALL_CLASSES.filter((c) => c.group === group),
  })).filter((g) => g.classes.length > 0);
}

export type ClassScope = 'all' | 'block' | 'paragraph' | 'cell';

export interface CuratedClass {
  readonly token: string;
  readonly name: string;
  readonly group: 'Look' | 'Alignment' | 'Indent' | 'Reading';
  readonly scope: ClassScope;
  /** Extra explanation shown next to the name. */
  readonly hint?: string;
  /** False when the token is not one of the matrix rows (kept from the design). */
  readonly inVocabularyRows: boolean;
}

const curated = (
  token: string,
  name: string,
  group: CuratedClass['group'],
  scope: ClassScope,
  hint?: string,
): CuratedClass => ({
  token,
  name,
  group,
  scope,
  ...(hint ? { hint } : {}),
  inVocabularyRows: ALL_CLASSES.some((c) => c.token === token),
});

export const CURATED_CLASSES: readonly CuratedClass[] = [
  curated('qti-well', 'Boxed', 'Look', 'block'),
  curated('qti-bordered', 'Border', 'Look', 'block'),
  curated('qti-fullwidth', 'Full width', 'Look', 'block'),
  curated('qti-align-left', 'Left', 'Alignment', 'block'),
  curated('qti-align-center', 'Centre', 'Alignment', 'block'),
  curated('qti-align-right', 'Right', 'Alignment', 'block'),
  curated('qti-valign-top', 'Top', 'Alignment', 'cell'),
  curated('qti-valign-middle', 'Middle', 'Alignment', 'cell'),
  curated('qti-valign-bottom', 'Bottom', 'Alignment', 'cell'),
  curated('qti-text-indent-1', 'A little', 'Indent', 'paragraph'),
  curated('qti-text-indent-2', 'More', 'Indent', 'paragraph'),
  curated('qti-text-indent-4', 'Much', 'Indent', 'paragraph'),
  curated('qti-visually-hidden', 'Only for screen readers', 'Reading', 'all'),
  curated('qti-hidden', 'Hidden', 'Reading', 'all'),
  curated(
    'qti-keyword-emphasis',
    'Key word',
    'Reading',
    'all',
    'Only shown as emphasis for students with keyword support',
  ),
];

const CELLS = new Set(['table_cell', 'table_header']);
const NON_BLOCKS = new Set([
  'doc',
  'text',
  'hard_break',
  'table_row',
  'table_col',
  'table_colgroup',
]);

function scopeAllows(scope: ClassScope, nodeType: string): boolean {
  switch (scope) {
    case 'all':
      return nodeType !== 'text';
    case 'cell':
      return CELLS.has(nodeType);
    case 'paragraph':
      return nodeType === 'paragraph';
    case 'block':
      return !NON_BLOCKS.has(nodeType);
  }
}

/** The curated classes that make sense on a node type (a ProseMirror node name or a mark name). */
export function classesFor(nodeTypeName: string): readonly CuratedClass[] {
  return CURATED_CLASSES.filter((c) => scopeAllows(c.scope, nodeTypeName));
}

/** Nine common list numbering styles for the list properties (vlak.md section 9). */
export const LIST_NUMBERING_CLASSES: readonly { token: string; name: string }[] = [
  ['qti-list-style-type-decimal', '1, 2, 3'],
  ['qti-list-style-type-lower-alpha', 'a, b, c'],
  ['qti-list-style-type-upper-alpha', 'A, B, C'],
  ['qti-list-style-type-lower-roman', 'i, ii, iii'],
  ['qti-list-style-type-upper-roman', 'I, II, III'],
  ['qti-list-style-type-disc', 'Dots'],
  ['qti-list-style-type-circle', 'Circles'],
  ['qti-list-style-type-square', 'Squares'],
  ['qti-list-style-type-none', 'No marker'],
].map(([token, name]) => ({ token: token ?? '', name: name ?? '' }));

/** Token prefixes of which only one class may be set at a time. */
const EXCLUSIVE_PREFIXES: readonly string[] = [
  'qti-align-',
  'qti-valign-',
  'qti-text-indent-',
  'qti-list-style-type-',
  'qti-writing-mode-',
  'qti-width-',
  'qti-height-',
];
const EXCLUSIVE_SETS: readonly (readonly string[])[] = [['qti-hidden', 'qti-visually-hidden']];

function exclusiveWith(token: string, other: string): boolean {
  if (token === other) return false;
  if (EXCLUSIVE_PREFIXES.some((p) => token.startsWith(p) && other.startsWith(p))) return true;
  return EXCLUSIVE_SETS.some((set) => set.includes(token) && set.includes(other));
}

/**
 * Switches a class on or off. Switching one on removes the classes it excludes (`qti-align-*`,
 * `qti-valign-*`, `qti-text-indent-*`, list numbering, `qti-hidden` against `qti-visually-hidden`).
 * Own classes and other tokens keep their place. Returns a new array.
 */
export function toggleClass(classes: readonly string[], token: string): string[] {
  if (classes.includes(token)) return classes.filter((c) => c !== token);
  return [...classes.filter((c) => !exclusiveWith(token, c)), token];
}

/** Whether the token is set. */
export const hasClass = (classes: readonly string[], token: string): boolean =>
  classes.includes(token);

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[-_\s]+/g, ' ')
    .trim();

/** Searches the full list by plain name and by token; the best matches come first. */
export function searchClasses(query: string): readonly ClassEntry[] {
  const q = norm(query);
  if (q === '') return ALL_CLASSES;
  const scored: { entry: ClassEntry; score: number }[] = [];
  for (const entry of ALL_CLASSES) {
    const token = norm(entry.token);
    const name = norm(entry.name);
    let score = 0;
    if (token === q || name === q) score = 100;
    else if (token.startsWith(q) || name.startsWith(q)) score = 80;
    else if (token.includes(q) || name.includes(q)) score = 60;
    else if (q.split(' ').every((w) => token.includes(w))) score = 40;
    if (score > 0) scored.push({ entry, score: entry.doubt ? score - 5 : score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.entry.token.localeCompare(b.entry.token))
    .map((s) => s.entry);
}

/**
 * Tokens for the Alt+Q index: every class by plain name and token, without doubtful ones and
 * without pattern notations.
 */
export function suggestableClasses(): readonly ClassEntry[] {
  return ALL_CLASSES.filter((c) => !c.doubt && !c.pattern);
}
