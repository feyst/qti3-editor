import type { rp } from '@qti3-editor/qti-model';
import { lexical } from '../preview/sitting';

/**
 * The highest score of the question just answered (info§4.5.7): the `normal-maximum` of SCORE
 * that the session reports (`SubmitResult.maximum`), also for a question with a response
 * processing template, which sets no MAXSCORE. Only without one, the MAXSCORE the question
 * itself set; `null` when there is neither.
 */
export function itemMaximum(res: Pick<rp.SubmitResult, 'maximum' | 'attempt'>): number | null {
  if (res.maximum !== undefined && res.maximum !== null) return res.maximum;
  const raw = lexical(res.attempt?.outcomes['MAXSCORE']).trim();
  return raw === '' || Number.isNaN(Number(raw)) ? null : Number(raw);
}
