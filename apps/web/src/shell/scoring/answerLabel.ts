import type { AnswerOption } from '@qti3-editor/editor';
import { s } from './useScoring';

/** An answer in teacher words: "Paris", "Paris → France" or "blue in gap 2" (kaart.md section 2). */
export function answerLabel(a: AnswerOption): string {
  const from = a.text || a.key;
  if (a.gap !== undefined) return s('points.pairGap', { from, n: a.gap });
  if (a.to !== undefined) return s('points.pair', { from, to: a.to });
  return from;
}
