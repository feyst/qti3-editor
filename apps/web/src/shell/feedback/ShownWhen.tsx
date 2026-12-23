import { answerFeedback, choicesOf, feedbackQuestions, kindOf } from '@qti3-editor/editor';
import type { PageEditor } from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import type { ReactNode } from 'react';
import { useShellState } from '../context';
import { editorT, type AppTextKey } from '../editorTexts';
import { Row } from '../propsParts';

type Kind = 'right' | 'wrong' | 'empty' | 'chosen' | 'own';

/** Marks of ADR 0029 section 2b: the outcome `FEEDBACK` and the identifier `<R>_RIGHT|_WRONG|_EMPTY`. */
const MARK = { right: 'RIGHT', wrong: 'WRONG', empty: 'EMPTY' } as const;

export interface FeedbackAttrs {
  readonly outcome: string;
  readonly identifier: string;
}

/** Which of the teacher's choices a feedback block's `outcome-identifier` and `identifier` are. */
export function readShownWhen(
  attrs: FeedbackAttrs,
  questions: readonly { id: string; answers: readonly string[] }[],
): { kind: Kind; question: string; answer: string } {
  for (const q of questions) {
    if (attrs.outcome === 'FEEDBACK') {
      for (const kind of ['right', 'wrong', 'empty'] as const)
        if (attrs.identifier === `${q.id}_${MARK[kind]}`)
          return { kind, question: q.id, answer: '' };
    }
    if (attrs.outcome === `FEEDBACK_${q.id}` && q.answers.includes(attrs.identifier))
      return { kind: 'chosen', question: q.id, answer: attrs.identifier };
  }
  return { kind: 'own', question: questions[0]?.id ?? '', answer: '' };
}

/** The attributes a choice writes: what the Add feedback dialog writes for the same choice. */
export function writeShownWhen(
  kind: Exclude<Kind, 'own'>,
  question: string,
  answer: string,
): FeedbackAttrs {
  return kind === 'chosen'
    ? { outcome: `FEEDBACK_${question}`, identifier: answer }
    : { outcome: 'FEEDBACK', identifier: `${question}_${MARK[kind]}` };
}

/**
 * "Shown when" for a feedback block: the teacher says when it is shown; the outcome and the
 * identifier of the rule are written for them (info§5.52, info§5.53). Own conditions stay as
 * written; the free fields show for them and with Show QTI names.
 */
export function ShownWhen({
  editor,
  outcome,
  identifier,
  onChange,
  children,
}: {
  children?: ReactNode;
  editor: PageEditor;
  outcome: string;
  identifier: string;
  onChange: (next: FeedbackAttrs) => void;
}) {
  const showQti = useShellState((s) => s.showQtiNames);
  const doc = editor.view.state.doc;
  const questions = feedbackQuestions(doc).map((q) => {
    const xml = doc.nodeAt(q.pos)?.attrs['xml'] as XmlElement | undefined;
    const answers = xml?.name === 'qti-choice-interaction' ? choicesOf(xml) : [];
    return {
      ...q,
      choices: answers,
      answers: answers.map((a) => a.attributes['identifier'] ?? ''),
    };
  });
  const now = readShownWhen({ outcome, identifier }, questions);
  const question = questions.find((q) => q.id === now.question) ?? questions[0];
  const questionName = (q: (typeof questions)[number]): string =>
    editorT('feedback.add.question', {
      n: String(q.number),
      kind: editorT(`editor.convert.kind.${kindOf(q.element)?.id ?? ''}`),
    });
  const answerName = (a: XmlElement, i: number): string => {
    const text = answerFeedback.ownText(a).trim();
    return text !== '' ? text : editorT('feedback.add.answerN', { n: String(i + 1) });
  };
  const choose = (kind: Kind, q: string, answer: string): void => {
    if (kind === 'own') return;
    onChange(writeShownWhen(kind, q, answer));
  };
  if (questions.length === 0 && now.kind !== 'own') return <>{showQti ? children : null}</>;
  const kinds: Kind[] = ['right', 'wrong', 'empty'];
  if (question && question.choices.length > 0) kinds.push('chosen');
  if (now.kind === 'own') kinds.push('own');
  const firstAnswer = question?.answers[0] ?? '';
  return (
    <>
      {questions.length > 1 ? (
        <Row id="page.feedback.about" label={editorT('feedback.add.aboutQuestion')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={now.question}
              onChange={(e) => {
                const q = questions.find((x) => x.id === e.target.value);
                choose(
                  now.kind === 'own' ? 'right' : now.kind,
                  e.target.value,
                  q?.answers[0] ?? '',
                );
              }}
            >
              {questions.map((q) => (
                <option key={q.id} value={q.id}>
                  {questionName(q)}
                </option>
              ))}
            </select>
          )}
        </Row>
      ) : null}
      <Row id="page.feedback.shownWhen" label={editorT('feedback.props.shownWhen')}>
        {(f) => (
          <select
            {...f}
            className="qe-input"
            value={now.kind}
            onChange={(e) => {
              choose(e.target.value as Kind, now.question, now.answer || firstAnswer);
            }}
          >
            {kinds.map((k) => (
              <option key={k} value={k}>
                {editorT(`feedback.props.when.${k}` as AppTextKey)}
              </option>
            ))}
          </select>
        )}
      </Row>
      {now.kind === 'chosen' && question ? (
        <Row id="page.feedback.answer" label={editorT('feedback.add.whichAnswer')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={now.answer}
              onChange={(e) => {
                choose('chosen', now.question, e.target.value);
              }}
            >
              {question.choices.map((a, i) => (
                <option key={a.attributes['identifier']} value={a.attributes['identifier']}>
                  {answerName(a, i)}
                </option>
              ))}
            </select>
          )}
        </Row>
      ) : null}
      {showQti || now.kind === 'own' ? children : null}
    </>
  );
}
