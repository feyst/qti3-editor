import type { Problem } from '../problems';

const RANK = { error: 0, warning: 1, note: 2 } as const;

/**
 * The order of the notes and of F8 (ADR 0052, decision 3): the errors first, then the warnings,
 * then the notes; within one kind the order of the document stays.
 */
export function inMarginOrder<P extends Pick<Problem, 'severity'>>(list: readonly P[]): P[] {
  return list
    .map((p, i) => ({ p, i }))
    .sort((a, b) => RANK[a.p.severity] - RANK[b.p.severity] || a.i - b.i)
    .map((x) => x.p);
}

/**
 * Where the focus goes after the note at `index` was solved: the note that came after it, else
 * the one before it; `null` when nothing is left. `left` is the list after the fix.
 */
export function afterSolved<P>(left: readonly P[], index: number): P | null {
  if (left.length === 0) return null;
  return left[Math.min(index, left.length - 1)] ?? null;
}
