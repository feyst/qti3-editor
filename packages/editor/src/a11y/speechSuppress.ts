import type { Node as PMNode } from '@tiptap/pm/model';

/**
 * `data-qti-suppress-tts` (info§5.20.9, vocab§1.1.1.3; ADR 0043). The values of the spec are
 * `computer-read-aloud`, `screen-reader` and `all`; no attribute means "read aloud". Sub-elements
 * should not contradict a higher element, so a child of a "never" parent cannot be "read aloud".
 */

export const SUPPRESS_ATTR = 'data-qti-suppress-tts';

export type SuppressValue = 'computer-read-aloud' | 'screen-reader' | 'all';
/** `''`: read aloud (no attribute). */
export type SuppressChoice = '' | SuppressValue;

export const SUPPRESS_CHOICES: readonly SuppressChoice[] = [
  '',
  'computer-read-aloud',
  'screen-reader',
  'all',
];

/** Who is kept from reading it. */
const WHO: Record<SuppressChoice, readonly ('tool' | 'reader')[]> = {
  '': [],
  'computer-read-aloud': ['tool'],
  'screen-reader': ['reader'],
  all: ['tool', 'reader'],
};

export interface SuppressRead {
  choice: SuppressChoice;
  /** The value is there but is not one of the three of the spec (e.g. the old `true`). */
  invalid: string | null;
}

/** Reads the attribute; an unknown value is reported, never turned into another value. */
export function readSuppress(value: string | null | undefined): SuppressRead {
  if (value === undefined || value === null || value === '') return { choice: '', invalid: null };
  const v = value.trim();
  if (v === 'computer-read-aloud' || v === 'screen-reader' || v === 'all')
    return { choice: v, invalid: null };
  return { choice: '', invalid: value };
}

/** Whether `choice` keeps at least everybody out that `parent` keeps out. */
export const contradicts = (parent: SuppressChoice, choice: SuppressChoice): boolean =>
  WHO[parent].some((w) => !WHO[choice].includes(w));

/**
 * The union of what the ancestors of position `pos` suppress. For the position before a block that
 * is the blocks around it; for a position inside text it includes the text block itself.
 */
export function inheritedSuppress(doc: PMNode, pos: number): SuppressChoice {
  const $pos = doc.resolve(Math.min(pos, doc.content.size));
  const who = new Set<'tool' | 'reader'>();
  for (let d = 1; d <= $pos.depth; d++) {
    const data = ($pos.node(d).attrs['data'] as Record<string, string> | undefined) ?? {};
    for (const w of WHO[readSuppress(data[SUPPRESS_ATTR]).choice]) who.add(w);
  }
  return who.has('tool') && who.has('reader')
    ? 'all'
    : who.has('tool')
      ? 'computer-read-aloud'
      : who.has('reader')
        ? 'screen-reader'
        : '';
}

/** The choices a node under `parent` may take; the others carry the reason. */
export function allowedSuppressChoices(
  parent: SuppressChoice,
): { choice: SuppressChoice; allowed: boolean }[] {
  return SUPPRESS_CHOICES.map((choice) => ({ choice, allowed: !contradicts(parent, choice) }));
}

/** Whether a reader (`tool`: read-aloud tool; `reader`: screen reader) skips content with `choice`. */
export const suppressedFor = (choice: SuppressChoice, who: 'tool' | 'reader'): boolean =>
  WHO[choice].includes(who);

/** The choice after switching read-aloud tools off or on again, leaving the screen-reader part as it is. */
export function toggleTools(choice: SuppressChoice, off: boolean): SuppressChoice {
  const reader = WHO[choice].includes('reader');
  if (off) return reader ? 'all' : 'computer-read-aloud';
  return reader ? 'screen-reader' : '';
}

/** What both suppress together (a block under a block). */
export function unionSuppress(a: SuppressChoice, b: SuppressChoice): SuppressChoice {
  const tool = WHO[a].includes('tool') || WHO[b].includes('tool');
  const reader = WHO[a].includes('reader') || WHO[b].includes('reader');
  return tool && reader ? 'all' : tool ? 'computer-read-aloud' : reader ? 'screen-reader' : '';
}
