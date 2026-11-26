import { useTranslation } from 'react-i18next';
import { EditableText } from './EditableText';
import { useShell, useShellState } from './context';
import type { Doc } from './store';

/** Placeholder page: enough document to exercise focus, selection and problems. */
export function PageView({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { store, controller } = useShell();
  const update = store.getState().update;
  const q = doc.question;

  return (
    <article className="qe-page" aria-label={t('doc.paragraphLabel')} lang={doc.attrs['xml:lang']}>
      <div
        onFocusCapture={() => {
          update(doc.id, (d) => {
            d.selection = { kind: 'text' };
          });
        }}
      >
        <EditableText
          fieldId="paragraph"
          value={doc.paragraph}
          label={t('doc.paragraphLabel')}
          placeholder={t('doc.placeholder')}
          className="qe-page-p"
          onChange={(v) => {
            update(
              doc.id,
              (d) => {
                d.paragraph = v;
              },
              'field-paragraph',
            );
          }}
        />
      </div>

      {q ? (
        <div
          role="group"
          aria-label={t('context.multipleChoice')}
          className="qe-object"
          data-selected={
            doc.selection.kind === 'question' || doc.selection.kind === 'answer'
              ? 'true'
              : undefined
          }
          aria-current={
            doc.selection.kind === 'question' || doc.selection.kind === 'answer'
              ? 'true'
              : undefined
          }
          onBlur={(e) => {
            // Empty fields only count as problems once focus has left the whole object.
            if (e.currentTarget.contains(e.relatedTarget)) return;
            update(doc.id, (d) => {
              d.touched['prompt'] = true;
              for (const a of d.question?.answers ?? []) d.touched[`answer-${a.id}`] = true;
            });
          }}
          onFocusCapture={(e) => {
            const row = (e.target as HTMLElement).closest<HTMLElement>('[data-answer-id]');
            const answerId = row?.dataset['answerId'];
            update(doc.id, (d) => {
              d.selection = answerId ? { kind: 'answer', id: answerId } : { kind: 'question' };
            });
          }}
        >
          <span className="qe-object-tab" aria-hidden="true">
            {t('context.multipleChoice')}
          </span>
          <EditableText
            fieldId="prompt"
            value={q.prompt}
            label={t('doc.prompt')}
            placeholder={t('doc.promptPlaceholder')}
            className="qe-prompt"
            onChange={(v) => {
              update(
                doc.id,
                (d) => {
                  if (d.question) d.question.prompt = v;
                },
                'field-prompt',
              );
            }}
          />
          <ol className="qe-answers" data-has-correct={q.correctId ? 'true' : undefined}>
            {q.answers.map((answer) => {
              const correct = q.correctId === answer.id;
              return (
                <li
                  key={answer.id}
                  className="qe-answer"
                  data-answer-id={answer.id}
                  data-correct={correct ? 'true' : undefined}
                >
                  <span className="qe-answer-letter" aria-hidden="true">
                    {answer.id}
                  </span>
                  <EditableText
                    fieldId={`answer-${answer.id}`}
                    value={answer.text}
                    label={t('doc.answerLabel', { letter: answer.id })}
                    placeholder={t('doc.answerPlaceholder')}
                    className="qe-answer-text"
                    onChange={(v) => {
                      update(
                        doc.id,
                        (d) => {
                          const a = d.question?.answers.find((x) => x.id === answer.id);
                          if (a) a.text = v;
                        },
                        `field-answer-${answer.id}`,
                      );
                    }}
                  />
                  <button
                    type="button"
                    className="qe-markcorrect"
                    data-mark-correct={answer.id}
                    data-control-id="choice.markCorrect"
                    aria-label={t('doc.markCorrectAnswer', { letter: answer.id })}
                    aria-pressed={correct}
                    onClick={() => {
                      controller.markCorrect(answer.id);
                    }}
                  >
                    {correct ? t('doc.correct') : t('doc.markCorrect')}
                  </button>
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            className="qe-btn qe-addanswer"
            data-control-id="choice.addAnswer"
            onClick={() => {
              controller.addAnswer();
            }}
          >
            {t('doc.addAnswer')}
          </button>
        </div>
      ) : (
        <HowAnswer />
      )}
    </article>
  );
}

function HowAnswer() {
  const { t } = useTranslation();
  const { controller } = useShell();
  const later = (label: string) => (
    <button type="button" className="qe-btn" disabled title={t('common.notBuilt')}>
      {label}
      <span className="qe-sr"> {t('common.notBuilt')}</span>
    </button>
  );
  return (
    <div role="group" aria-labelledby="qe-how-answer" className="qe-howanswer">
      <p id="qe-how-answer" className="qe-howanswer-title">
        {t('doc.howAnswer')}
      </p>
      <div className="qe-howanswer-row">
        <button
          type="button"
          className="qe-btn"
          onClick={() => {
            controller.insertChoice();
          }}
        >
          {t('doc.multipleChoice')}
        </button>
        {later(t('doc.shortAnswer'))}
        {later(t('doc.putInOrder'))}
        {later(t('doc.matchPairs'))}
        {later(t('doc.allTypes'))}
      </div>
    </div>
  );
}

export function usePageDoc(): Doc | null {
  return useShellState((s) => s.docs.find((d) => d.id === s.activeId) ?? null);
}
