import type { rp } from '@qti3-editor/qti-model';
import { valueOf } from './format';

/**
 * The outcomes as the end of a run shows them. Outcome processing runs only when responses are
 * submitted (info§5.102): a test finished without handing in anything keeps the default of
 * MAXSCORE. Then the highest score shown is what `qti-sum(qti-outcome-maximum SCORE)` gives
 * (info§2.11.2.7), as the session computes it (desktop walkthrough 2026-12-24, M1 and M3). Only
 * what is shown changes; the session and its feedback rules keep their value.
 */
export function shownOutcomes(
  outcomes: Readonly<Record<string, rp.Value>>,
  session: Pick<rp.TestSession, 'items' | 'maximum'>,
): Readonly<Record<string, rp.Value>> {
  const declared = outcomes['MAXSCORE'];
  if (declared?.cardinality !== 'single' || session.items().some((r) => r.attempted))
    return outcomes;
  const max = session.maximum();
  return max === null ? outcomes : { ...outcomes, MAXSCORE: { ...declared, value: max } };
}

/**
 * The total of a finished run ("Score: 1 of 2 points"), or `null` when the editor has no
 * maximum.
 */
export function testTotal(
  outcomes: Readonly<Record<string, rp.Value>>,
  session: Pick<rp.TestSession, 'items' | 'maximum'>,
): { score: string; max: number } | null {
  const score = outcomes['SCORE'];
  if (score === undefined || score === null) return null;
  if (!session.items().some((r) => r.attempted)) {
    const max = session.maximum();
    return max === null ? null : { score: valueOf(score), max };
  }
  const max = outcomes['MAXSCORE'];
  if (max === undefined || max === null) return null;
  return { score: valueOf(score), max: Number(valueOf(max)) };
}
