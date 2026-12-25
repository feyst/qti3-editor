/**
 * What the parts of a question and the formatting in the text offer (ADR 0074, table G). The other
 * inherited attributes are read and kept, not set.
 */
const ARIA_NAMING = ['aria-label', 'aria-labelledby', 'aria-describedby', 'aria-hidden'] as const;

/** A part of a question (G2): the player owns role and state, so no `role` or `aria-live`. */
export const PART_ATTRIBUTES: ReadonlySet<string> = new Set([
  'class',
  // Answers and the prompt are plain text fields, so language, direction and sound go on the part.
  'lang',
  'dir',
  'data-ssml',
  'data-qti-suppress-tts',
  ...ARIA_NAMING,
]);

/** Formatting in the text (G1): style names only. */
export const MARK_ATTRIBUTES: ReadonlySet<string> = new Set(['class']);

/** A span, and the elements of G5, also take the ARIA subset of feature A-2a (conf A.5). */
export const ARIA_SUBSET: ReadonlySet<string> = new Set([...ARIA_NAMING, 'role', 'aria-live']);
