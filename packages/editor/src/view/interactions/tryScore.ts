import type { Translate } from '../types';
import type { Cardinality, TryScore } from './kind';

// ---- scoring (pure) -----------------------------------------------------------------------------

/** One value in its comparable form: pairs of base-type `pair` have no direction. */
const comparable = (baseType: string, value: string): string =>
  baseType === 'pair' ? value.trim().split(/\s+/).sort().join(' ') : value.trim();

/**
 * The score of a response against the key, as the `match_correct` template gives it: full points
 * when the response equals the correct response, else nothing (single: the value; multiple: the
 * same set of values; ordered: the same values in the same order). The RP engine of qti-model
 * runs whole item sessions with declarations and templates; for one object the comparison is
 * this small function, which the unit tests pin to the same outcomes.
 */
export function scoreResponse(
  binding: { baseType: string; cardinality: Cardinality },
  key: readonly string[],
  given: readonly string[],
): TryScore {
  const a = key.map((v) => comparable(binding.baseType, v));
  const b = given.map((v) => comparable(binding.baseType, v));
  let same = a.length === b.length && a.length > 0;
  if (same && binding.cardinality === 'ordered') same = a.every((v, i) => v === b[i]);
  else if (same) same = [...a].sort().join('\n') === [...b].sort().join('\n');
  if (same && binding.cardinality === 'single') same = a.length === 1;
  return { score: same ? 1 : 0, max: 1 };
}

const normal = (s: string, ignoreCase: boolean, number: boolean): string =>
  number ? String(Number.parseFloat(s)) : ignoreCase ? s.trim().toLowerCase() : s.trim();

/** Text entry: full points when the answer is one of the accepted answers (Ignore capitals aware). */
export function scoreText(
  answers: readonly string[],
  ignoreCase: boolean,
  baseType: string,
  given: string,
): TryScore {
  const number = baseType !== 'string';
  const wanted = normal(given, ignoreCase, number);
  const ok = answers.filter((a) => a !== '').some((a) => normal(a, ignoreCase, number) === wanted);
  return { score: ok ? 1 : 0, max: 1 };
}

/** The text of a score: "Score 1 of 1 · correct" (interacties.md 4.3, `try.result`). */
export const scoreLine = (t: Translate, score: TryScore): string =>
  score.score >= score.max
    ? t('editor.interaction.try.correct', { s: score.score, max: score.max })
    : t('editor.interaction.try.wrong', { max: score.max });
