import type { ItemDocument } from '@qti3-editor/qti-model';
import { scoreItem } from '../scoreItem';
import type { Translate } from '../types';

/** The text of a score: "Score 1 of 1 · correct" (interacties.md 4.3, `try.result`). */
export const scoreLine = (t: Translate, score: { score: number; max: number | null }): string =>
  score.max === null
    ? t('editor.interaction.try.scoreOnly', { s: score.score })
    : score.score >= score.max
      ? t('editor.interaction.try.correct', { s: score.score, max: score.max })
      : score.score > 0
        ? t('editor.interaction.try.partly', { s: score.score, max: score.max })
        : t('editor.interaction.try.wrong', { s: score.score, max: score.max });

/**
 * The line Try it says for one object: the score of the item's own response processing for what
 * the student gave in this object (the same function the preview uses), or why there is none.
 */
export function tryLine(
  t: Translate,
  item: ItemDocument | undefined,
  responseIdentifier: string,
  /** One response, or (3b point: a stage with several objects) the responses by identifier. */
  given: readonly string[] | Readonly<Record<string, readonly string[]>>,
): string {
  if (!item) return '';
  const result = scoreItem(
    item,
    Array.isArray(given)
      ? { [responseIdentifier]: given as readonly string[] }
      : (given as Record<string, readonly string[]>),
  );
  if (result.messages.includes('no-response-processing'))
    return t('editor.interaction.try.noProcessing');
  // With more than one question the score is the item's: the share of this question cannot be
  // read reliably from template response processing, so the label says what the number is.
  const questions = item.root.children.filter(
    (c) => c.kind === 'element' && c.name === 'qti-response-declaration',
  ).length;
  if (questions > 1)
    return result.max === null
      ? t('editor.interaction.try.itemScoreOnly', { s: result.score })
      : t('editor.interaction.try.itemScore', { s: result.score, max: result.max });
  return scoreLine(t, result);
}
