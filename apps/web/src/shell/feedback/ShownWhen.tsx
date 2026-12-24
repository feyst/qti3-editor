import {
  answerFeedback,
  answerFeedbackOutcome,
  choicesOf,
  feedbackQuestions,
  isAnswerFeedbackOutcome,
  kindOf,
} from '@qti3-editor/editor';
import type { PageEditor } from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { ReactNode } from 'react';
import { useShellState } from '../context';
import { editorT, type AppTextKey } from '../editorTexts';
import { Row } from '../propsParts';
import { hasRightAnswer } from './keyed';
import { parseXsBoolean } from '@qti3-editor/qti-model';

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
    if (isAnswerFeedbackOutcome(attrs.outcome)) {
      for (const kind of ['right', 'wrong', 'empty'] as const)
        if (attrs.identifier === `${q.id}_${MARK[kind]}`)
          return { kind, question: q.id, answer: '' };
    }
    if (attrs.outcome === `FEEDBACK_${q.id}` && q.answers.includes(attrs.identifier))
      return { kind: 'chosen', question: q.id, answer: attrs.identifier };
  }
  return { kind: 'own', question: questions[0]?.id ?? '', answer: '' };
}

/**
 * The button a feedback block belongs to: outcome FEEDBACK with `HINT_<H>` (the hint) or `END_<H>`
 * (feedback after pressing) where H is an end attempt button of the page (ADR 0029 section 2a).
 * `null` when the block is not one of those.
 */
export function pressedButton(
  doc: PMNode,
  attrs: FeedbackAttrs,
): { kind: 'hint' | 'end'; title: string } | null {
  if (attrs.outcome !== 'FEEDBACK') return null;
  const m = /^(HINT|END)_(.+)$/.exec(attrs.identifier);
  if (!m?.[2]) return null;
  const titles: string[] = [];
  doc.descendants((n) => {
    const xml = n.attrs['xml'] as XmlElement | null | undefined;
    if (
      xml?.name === 'qti-end-attempt-interaction' &&
      xml.attributes['response-identifier'] === m[2]
    )
      titles.push(xml.attributes['title'] ?? '');
    return titles.length === 0;
  });
  const title = titles[0];
  return title === undefined ? null : { kind: m[1] === 'HINT' ? 'hint' : 'end', title };
}

/** The attributes a choice writes: what the Add feedback dialog writes for the same choice. */
export function writeShownWhen(
  kind: Exclude<Kind, 'own'>,
  question: string,
  answer: string,
  /** FEEDBACK, or ATTEMPT_FEEDBACK when students try again (ADR 0029 section 2c). */
  outcome = 'FEEDBACK',
): FeedbackAttrs {
  return kind === 'chosen'
    ? { outcome: `FEEDBACK_${question}`, identifier: answer }
    : { outcome, identifier: `${question}_${MARK[kind]}` };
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
  showHide = 'show',
  onChange,
  children,
}: {
  children?: ReactNode;
  editor: PageEditor;
  outcome: string;
  identifier: string;
  /** `show-hide` of the block: with `hide` the block is hidden, not shown, when the condition holds. */
  showHide?: string;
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
  // A block of a hint button: its condition is the button, set by the button itself.
  const button = pressedButton(doc, { outcome, identifier });
  if (button)
    return (
      <>
        <Row
          id="page.feedback.shownWhen"
          label={editorT(
            showHide === 'hide' ? 'feedback.props.hiddenWhen' : 'feedback.props.shownWhen',
          )}
          extra={{
            hint: editorT(
              // An adaptive item keeps FEEDBACK over attempts (info§2.2.2.3).
              parseXsBoolean(editor.currentItem().root.attributes['adaptive']) === true
                ? 'feedback.props.pressed.stays'
                : 'feedback.props.pressed.once',
              { button: button.title },
            ),
          }}
        >
          {(f) => (
            <select {...f} className="qe-input" value="pressed" onChange={() => undefined}>
              <option value="pressed">
                {editorT('feedback.props.when.pressed', { button: button.title })}
              </option>
            </select>
          )}
        </Row>
        {showQti ? children : null}
      </>
    );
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
    onChange(writeShownWhen(kind, q, answer, answerFeedbackOutcome(editor.currentItem().root)));
  };
  // No question to be about: nothing to choose, so no mark is written; the free fields stay.
  if (questions.length === 0) return <>{children}</>;
  const item = editor.currentItem();
  const keyed = (id: string | undefined): boolean => hasRightAnswer(item, id ?? '');
  /** Right and wrong mean something only for a question with a right answer (as in the dialog). */
  const offFor = (k: Kind, id: string | undefined): boolean =>
    (k === 'right' || k === 'wrong') && !keyed(id);
  /** The mark kept when the question changes: what still fits the new question. */
  const fit = (kind: Kind, q: (typeof questions)[number] | undefined): Exclude<Kind, 'own'> => {
    const want = kind === 'own' ? 'right' : kind;
    if (want === 'chosen') return q && q.answers[0] ? 'chosen' : 'empty';
    return offFor(want, q?.id) ? 'empty' : want;
  };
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
                choose(fit(now.kind, q), e.target.value, q?.answers[0] ?? '');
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
      <Row
        id="page.feedback.shownWhen"
        label={editorT(
          showHide === 'hide' ? 'feedback.props.hiddenWhen' : 'feedback.props.shownWhen',
        )}
      >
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
              <option key={k} value={k} disabled={offFor(k, question?.id) && now.kind !== k}>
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
