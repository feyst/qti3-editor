import {
  answerFeedback,
  answerFeedbackOutcome,
  choicesOf,
  feedbackPlace,
  feedbackQuestions,
  kindOf,
  modalFeedback,
  writeItem,
  type FeedbackQuestion,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import type { DialogRequest } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useMemo, useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { afterDialogFrame } from '../focus';
import { hasRightAnswer } from './keyed';

type Kind = 'RIGHT' | 'WRONG' | 'EMPTY';
type Where = 'under' | 'here' | 'popup' | 'every' | 'one';

/** The `<R>_<KIND>` marks of ADR 0029 section 2b, in the order of the *When* list. */
const KINDS: readonly Kind[] = ['RIGHT', 'WRONG', 'EMPTY'];

/**
 * Add feedback (Ctrl+Shift+F, ADR 0042): *Where* the feedback goes and *When* it is shown. Under
 * the question or at the cursor it becomes a feedback block with the mark of ADR 0029 section 2b;
 * inside the answers of a multiple choice question it becomes inline feedback that is shown when
 * that answer is chosen. The rule that sets it is written when the item is saved.
 */
export function FeedbackDialog({
  doc,
  request,
}: {
  doc: Doc;
  request: Extract<DialogRequest, { kind: 'feedback' }>;
}) {
  const { env, controller } = useShell();
  const editor = controller.page.editor(doc.id);
  const item = controller.page.currentItem(doc.id);
  const questions = useMemo<FeedbackQuestion[]>(
    () => (editor ? feedbackQuestions(editor.view.state.doc) : []),
    [editor],
  );
  const [questionId, setQuestionId] = useState(questions[0]?.id ?? '');
  const question = questions.find((q) => q.id === questionId) ?? questions[0];
  const xmlOf = (q: FeedbackQuestion): XmlElement | null =>
    (editor?.view.state.doc.nodeAt(q.pos)?.attrs['xml'] as XmlElement | undefined) ?? null;
  const questionXml = question ? xmlOf(question) : null;
  /** Feedback inside an answer is for multiple choice questions. */
  const hasAnswers = questionXml?.name === 'qti-choice-interaction';
  const answers = questionXml && hasAnswers ? choicesOf(questionXml) : [];
  const [answerId, setAnswerId] = useState('');
  const answer = answers.find((a) => a.attributes['identifier'] === answerId) ?? answers[0];

  /** Whether the question has a right answer: only then "right" and "wrong" mean anything. */
  const keyed = (q: FeedbackQuestion): boolean => hasRightAnswer(item, q.id);
  const options = question
    ? KINDS.map((kind) => ({
        value: `${question.id}_${kind}`,
        kind,
        disabled: kind !== 'EMPTY' && !keyed(question),
      }))
    : [];
  const firstFree = options.find((o) => !o.disabled);
  const [when, setWhen] = useState(firstFree?.value ?? '');
  const [where, setWhere] = useState<Where>(request.where ?? 'under');
  const insideAnswer = where === 'every' || where === 'one';
  const chosen = options.find((o) => o.value === when) ?? firstFree;
  const ready =
    question !== undefined && (insideAnswer ? answers.length > 0 : chosen !== undefined);

  const close = (inserted: boolean) => {
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
      if (inserted || document.activeElement === document.body || !document.activeElement)
        controller.focusDocument();
    });
  };
  const apply = () => {
    if (!ready || !editor) return;
    controller.page.closeDialog(doc.id);
    if (insideAnswer && questionXml) {
      const ids =
        where === 'every'
          ? answers.map((a) => a.attributes['identifier'] ?? '')
          : [answer?.attributes['identifier'] ?? ''];
      const next = answerFeedback.addAnswerFeedback(questionXml, ids, `FEEDBACK_${question.id}`);
      // Written into the question, then the focus goes to the first feedback field.
      window.requestAnimationFrame(() => {
        editor.setNodeAttrs(question.pos, { xml: next });
        window.requestAnimationFrame(() => {
          const sheet = editor.view.dom;
          sheet
            .querySelector<HTMLElement>(
              where === 'one' && answer
                ? `[data-id="${CSS.escape(answer.attributes['identifier'] ?? '')}"] .qe-ix-feedback`
                : '.qe-ix-feedback',
            )
            ?.focus();
        });
      });
      return;
    }
    if (!chosen) return;
    if (where === 'popup') {
      const pm = editor.view.state.doc;
      controller.page.editItem(
        doc.id,
        (it) =>
          writeItem(
            modalFeedback.addModalFeedback(it, {
              // Try again: the answer feedback of the last submission (ADR 0029 section 2c).
              outcome: answerFeedbackOutcome(it.root),
              identifier: chosen.value,
            }),
            pm,
          ),
        'modal-add',
      );
      controller.announce(editorT('feedback.add.popupAdded'));
      // The focus goes to the text of the new pop-up under the page.
      window.requestAnimationFrame(() => {
        const fields = document.querySelectorAll<HTMLElement>('[data-modal-text] .ProseMirror');
        fields[fields.length - 1]?.focus();
      });
      return;
    }
    const at = where === 'under' ? feedbackPlace(editor.view.state.doc, question) : undefined;
    // The focus goes back to the page first, so the new block takes it and typing lands in it.
    afterDialogFrame(() => {
      controller.focusDocument();
      controller.page.run(doc.id, 'insert.feedbackBlock', {
        outcomeIdentifier: answerFeedbackOutcome(item?.root),
        identifier: chosen.value,
        ...(at === undefined ? {} : { at }),
      });
    });
  };

  const buttons: DialogButton[] = [
    {
      id: 'add',
      label: editorT('feedback.add.insert'),
      role: 'default',
      disabled: !ready,
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('feedback.add.cancel'), role: 'cancel' },
  ];
  const label = (o: (typeof options)[number]): string => {
    const text = editorT(`feedback.add.when.${o.kind.toLowerCase()}`, {
      n: String(question?.number ?? 1),
    });
    return o.disabled
      ? `${text} (${editorT('feedback.add.noKey', { n: String(question?.number ?? 1) })})`
      : text;
  };
  const answerName = (a: XmlElement, i: number): string => {
    const text = answerFeedback.ownText(a).trim();
    return text !== '' ? text : editorT('feedback.add.answerN', { n: String(i + 1) });
  };
  const questionName = (q: FeedbackQuestion): string =>
    editorT('feedback.add.question', {
      n: String(q.number),
      kind: editorT(`editor.convert.kind.${kindOf(q.element)?.id ?? ''}`),
    });
  const none = questions.length === 0;

  return (
    <ShellDialog
      isOpen
      title={editorT('feedback.add.title')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close(false);
      }}
      dialogId="feedback-add"
    >
      <p id="qe-feedback-add-intro" className="qe-hint">
        {none ? editorT('feedback.add.noQuestion') : editorT('feedback.add.intro')}
      </p>
      {questions.length > 1 ? (
        <label className="qe-field">
          <span className="qe-field-label">{editorT('feedback.add.aboutQuestion')}</span>
          <select
            className="qe-input"
            data-autofocus
            value={question?.id ?? ''}
            onChange={(e) => {
              setQuestionId(e.target.value);
              setWhen(`${e.target.value}_RIGHT`);
              setAnswerId('');
              if (where === 'every' || where === 'one') setWhere('under');
            }}
          >
            {questions.map((q) => (
              <option key={q.id} value={q.id}>
                {questionName(q)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <fieldset className="qe-field">
        <legend className="qe-field-label">{editorT('feedback.add.where')}</legend>
        {(['under', 'here', 'popup', 'every', 'one'] as const).map((w) => {
          const answerMode = w === 'every' || w === 'one';
          const off = none || (answerMode && !hasAnswers);
          return (
            <label key={w} className="qe-radio">
              <input
                type="radio"
                name="qe-feedback-where"
                // Always the first field: the question list when there is one, else the first choice.
                {...(w === 'under' && questions.length <= 1 ? { 'data-autofocus': true } : {})}
                checked={where === w}
                disabled={off}
                onChange={() => {
                  setWhere(w);
                }}
              />{' '}
              {editorT(`feedback.add.where.${w}`)}
              {answerMode && !hasAnswers && !none
                ? ` (${editorT('feedback.add.answersOnly')})`
                : ''}
            </label>
          );
        })}
      </fieldset>
      {where === 'one' ? (
        <label className="qe-field">
          <span className="qe-field-label">{editorT('feedback.add.whichAnswer')}</span>
          <select
            className="qe-input"
            data-control-id="feedback.add.answer"
            value={answer?.attributes['identifier'] ?? ''}
            onChange={(e) => {
              setAnswerId(e.target.value);
            }}
          >
            {answers.map((a, i) => (
              <option key={a.attributes['identifier']} value={a.attributes['identifier']}>
                {answerName(a, i)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {insideAnswer ? (
        <p className="qe-hint">{editorT('feedback.add.whenChosen')}</p>
      ) : (
        <label className="qe-field">
          <span className="qe-field-label">{editorT('feedback.add.when')}</span>
          <select
            className="qe-input"
            data-control-id="feedback.add.when"
            aria-describedby="qe-feedback-add-intro"
            value={chosen?.value ?? ''}
            disabled={none}
            onChange={(e) => {
              setWhen(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                apply();
              }
            }}
          >
            {options.map((o) => (
              <option key={o.value} value={o.value} disabled={o.disabled}>
                {label(o)}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="qe-hint">{editorT('feedback.add.hint')}</p>
    </ShellDialog>
  );
}
