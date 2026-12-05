import { scoreItem } from '@qti3-editor/editor';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell } from './context';
import { editorT } from './editorTexts';
import type { Doc } from './store';

/** Right panel in the preview: Result (the answers, SCORE, MAXSCORE, completionStatus). */
export function ResultPanel({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { controller } = useShell();
  const given = doc.preview.given;
  const submitted = given !== null;
  // The score is the item's own response processing (the same function Try it uses).
  const result = useMemo(() => {
    const item = controller.page.currentItem(doc.id);
    return item ? scoreItem(item, given ?? {}) : null;
  }, [controller, doc.id, given]);
  const noProcessing = result?.messages.includes('no-response-processing') ?? false;
  const max = result?.max ?? 1;
  const score = result?.score ?? 0;
  const correct = submitted && !noProcessing && score >= max;
  const answers = Object.entries(given ?? {});
  return (
    <div className="qe-result">
      <p role="status" className="qe-result-summary">
        {noProcessing
          ? editorT('editor.interaction.try.noProcessing')
          : submitted
            ? t(correct ? 'result.correct' : 'result.incorrect', { score, max })
            : t('result.none')}
      </p>
      <dl className="qe-result-list">
        <dt>{t('result.answerGiven')}</dt>
        {answers.length === 0 ? <dd>–</dd> : null}
        {answers.map(([id, value]) => (
          <dd key={id}>
            {value.join(' ') || '–'} <code className="qe-qtiname">{id}</code>
          </dd>
        ))}
        <dt>{t('result.score')}</dt>
        <dd>
          {submitted ? score : '–'} <code className="qe-qtiname">SCORE</code>
        </dd>
        <dt>{t('result.maximum')}</dt>
        <dd>
          {max} <code className="qe-qtiname">MAXSCORE</code>
        </dd>
        <dt>{t('result.completion')}</dt>
        <dd>
          {t(
            submitted
              ? 'result.completionStatus.completed'
              : 'result.completionStatus.not_attempted',
          )}{' '}
          <code className="qe-qtiname">{'completionStatus'}</code>
        </dd>
      </dl>
      <details className="qe-details">
        <summary>{t('result.howWorkedOut')}</summary>
        <p>{t('result.workedOutText')}</p>
      </details>
    </div>
  );
}
