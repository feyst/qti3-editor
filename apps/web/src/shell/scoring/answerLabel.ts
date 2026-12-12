import type { AnswerOption, Unnamed } from '@qti3-editor/editor';
import { s } from './useScoring';

/** An answer without text of its own: "Area 2", "Picture 1" (the numbers of the editor). */
export const unnamedLabel = (u: Unnamed): string =>
  s(u.kind === 'area' ? 'points.area' : 'points.picture', { n: u.n });

/**
 * An answer in teacher words: "Paris", "Paris → France", "blue in gap 2" or "Area 1 → Area 3"
 * (kaart.md section 2). The identifier only when there is nothing else to show.
 */
export function answerLabel(a: AnswerOption): string {
  const from = a.text || (a.unnamed ? unnamedLabel(a.unnamed) : a.key);
  if (a.gap !== undefined) return s('points.pairGap', { from, n: a.gap });
  if (a.to !== undefined)
    return s('points.pair', { from, to: a.to || (a.toUnnamed ? unnamedLabel(a.toUnnamed) : '') });
  return from;
}
