import { useTranslation } from 'react-i18next';
import { ReadAloudButton } from './a11y/ReadAloud'; // ---- a11y speech ----
import { useShell } from './context';
import { scoreItem } from '@qti3-editor/editor';
import { useMemo } from 'react';
import { editorT } from './editorTexts';
import { deriveChoice } from './itemModel';
import type { Doc } from './store';

/** The first multiple choice question of the item as it would be saved now. */
function useQuestion(doc: Doc) {
  const { controller } = useShell();
  return useMemo(() => {
    const item = controller.page.currentItem(doc.id);
    return item ? deriveChoice(item) : null;
  }, [controller, doc.id]);
}

/** Placeholder preview (the Citolab renderer comes in design step 11): a plain choice list. */
export function PreviewView({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { store, controller } = useShell();
  const q = useQuestion(doc);
  const set = (fn: (d: Doc) => void) => {
    store.getState().update(doc.id, fn);
  };
  return (
    <div className="qe-preview">
      <div className="qe-previewbar" role="group" aria-label={t('preview.bar')}>
        <button
          type="button"
          className="qe-btn"
          onClick={() => {
            set((d) => {
              d.preview = { answerId: null, submitted: false };
            });
          }}
        >
          {t('preview.startAgain')}
        </button>
        <button
          type="button"
          className="qe-btn"
          data-back-to-editing
          onClick={() => {
            controller.backToEditing();
          }}
        >
          {t('preview.backToEditing')}
        </button>
        <ReadAloudButton doc={doc} />
      </div>
      <article className="qe-page qe-page-preview">
        {q ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              set((d) => {
                d.preview.submitted = d.preview.answerId !== null;
              });
            }}
          >
            <fieldset className="qe-fieldset">
              <legend>{q.prompt || t('doc.prompt')}</legend>
              {q.answers.map((answer, i) => (
                <label key={answer.id} className="qe-choice-row">
                  <input
                    type="radio"
                    name={`preview-${doc.id}`}
                    value={answer.id}
                    checked={doc.preview.answerId === answer.id}
                    {...(i === 0 ? { 'data-preview-choice': '' } : {})}
                    onChange={() => {
                      set((d) => {
                        d.preview = { answerId: answer.id, submitted: false };
                      });
                    }}
                  />
                  <span>{answer.text || t('doc.answerLabel', { letter: answer.id })}</span>
                </label>
              ))}
            </fieldset>
            <button type="submit" className="qe-btn qe-submit">
              {t('preview.submit')}
            </button>
          </form>
        ) : (
          <p className="qe-muted">{t('preview.noQuestion')}</p>
        )}
      </article>
    </div>
  );
}

/** Right panel in the preview: Result (RESPONSE, SCORE, MAXSCORE, completionStatus). */
export function ResultPanel({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { controller } = useShell();
  const q = useQuestion(doc);
  const given = q?.answers.find((a) => a.id === doc.preview.answerId);
  const submitted = doc.preview.submitted;
  // The score is the item's own response processing (the same function Try it uses).
  const result = useMemo(() => {
    const item = controller.page.currentItem(doc.id);
    if (!item || !q || !submitted) return null;
    return scoreItem(item, { [q.responseId]: doc.preview.answerId ? [doc.preview.answerId] : [] });
  }, [controller, doc.id, q, submitted, doc.preview.answerId]);
  const noProcessing = result?.messages.includes('no-response-processing') ?? false;
  const max = result?.max ?? 1;
  const score = result?.score ?? 0;
  const correct = result !== null && !noProcessing && score >= max;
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
        <dd>
          {submitted && given ? given.id : '–'} <code className="qe-qtiname">RESPONSE</code>
        </dd>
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
