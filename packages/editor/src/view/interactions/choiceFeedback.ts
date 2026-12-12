import { createElement, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { isRowEditable, withRowText } from './answerPicture';
import { elementsOf, isPlainText, mapChildren, textOf, withChildren, withText } from './model';

/**
 * Feedback inside an answer (ADR 0042, *Inside the answer*; ADR 0029 section 2b): a
 * `qti-feedback-inline` in a `qti-simple-choice`, shown when the student chose that answer. The
 * answer then holds its own text and the feedback: `answer text<qti-feedback-inline>…`.
 */

const FEEDBACK = 'qti-feedback-inline';
const CHOICE = 'qti-simple-choice';

const isFeedback = (n: XmlNode): n is XmlElement => n.kind === 'element' && n.name === FEEDBACK;

/** The inline feedback of an answer, if it has one. */
export const feedbackOf = (choice: XmlElement): XmlElement | undefined =>
  choice.children.find(isFeedback);

/** The text of the answer itself, without its feedback. */
export const ownText = (choice: XmlElement): string =>
  choice.children
    .filter((n) => !isFeedback(n))
    .map(textOf)
    .join('');

/** The text of the feedback of an answer, `''` when it has none. */
export const feedbackText = (choice: XmlElement): string => {
  const f = feedbackOf(choice);
  return f ? textOf(f) : '';
};

/** Whether the row editor can change the answer without losing anything. */
export const isEditableAnswer = (choice: XmlElement): boolean => isRowEditable(choice);

/** The answer with other text; its picture and its feedback stay after it. */
export const withOwnText = (choice: XmlElement, value: string): XmlElement =>
  withRowText(choice, value);

/** The feedback of one answer with other text. */
export function withFeedbackText(choice: XmlElement, value: string): XmlElement {
  return withChildren(
    choice,
    choice.children.map((n) => (isFeedback(n) && isPlainText(n) ? withText(n, value) : n)),
  );
}

/**
 * Gives the answers `ids` feedback for the outcome `outcome` (value = the identifier of the
 * answer, which is what `FEEDBACK_<R> := R` makes of the response). An answer that has feedback
 * keeps it.
 */
export function addAnswerFeedback(
  xml: XmlElement,
  ids: readonly string[],
  outcome: string,
): XmlElement {
  return mapChildren(
    xml,
    (c) =>
      ids.includes(c.attributes['identifier'] ?? '') && !feedbackOf(c)
        ? withChildren(c, [
            ...c.children,
            createElement(
              FEEDBACK,
              {
                'outcome-identifier': outcome,
                identifier: c.attributes['identifier'] ?? '',
                'show-hide': 'show',
              },
              [],
            ),
          ])
        : c,
    CHOICE,
  );
}

/** The identifiers of the answers of the question that have no feedback yet. */
export const answersWithoutFeedback = (xml: XmlElement): string[] =>
  elementsOf(xml, CHOICE)
    .filter((c) => !feedbackOf(c))
    .map((c) => c.attributes['identifier'] ?? '');
