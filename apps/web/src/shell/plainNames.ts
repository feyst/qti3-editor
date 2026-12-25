/**
 * Names for the teacher instead of QTI names (user test #11, ADR 0034 decision 3, specs/01): a
 * question type in words ("Multiple choice", not `choice`) and an answer as the student saw it
 * ("Question 1: B. Amsterdam", not `RESPONSE = ChoiceB`). With "Show QTI names" the QTI name is
 * added after the plain one, never instead of it.
 */
import type { XmlElement } from '@qti3-editor/qti-model';
import { readDeclarations } from '@qti3-editor/editor';
import { questionsOf, type Question } from './scoring/model';
import { s } from './scoring/useScoring';
import { i18n } from '../i18n';

/** The question types that have a plain name (`scoringView.kind.*`). */
const KINDS = new Set([
  'choice',
  'order',
  'match',
  'associate',
  'gap-match',
  'hottext',
  'inline-choice',
  'text-entry',
  'extended-text',
  'hotspot',
  'graphic-order',
  'graphic-associate',
  'graphic-gap-match',
  'select-point',
  'position-object',
  'slider',
  'upload',
  'drawing',
  'media',
  'end-attempt',
  'portable-custom',
  'custom',
]);

/** "Multiple choice" for `choice`; with QTI names "Multiple choice (choice)". */
export function kindName(kind: string, showQtiNames = false): string {
  const plain = KINDS.has(kind) ? s(`kind.${kind}`) : s('kind.other');
  return showQtiNames ? `${plain} (${kind})` : plain;
}

/** "A", "B", ... "Z", "AA": the letter of an answer option by its place. */
export function optionLetter(index: number): string {
  let n = index;
  let out = '';
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

/** One value of an answer in words: "B. Amsterdam" for an option, the value itself otherwise. */
function valueName(q: Question, value: string, showQtiNames: boolean): string {
  const at = q.options.findIndex((o) => o.id === value);
  const option = q.options[at];
  if (!option) return value;
  const plain = option.text ? `${optionLetter(at)}. ${option.text}` : optionLetter(at);
  return showQtiNames ? `${plain} (${value})` : plain;
}

/**
 * The name of a response in the margin (walkthrough adaptive K3): "Question 1", or for a button
 * `pressed` with its text; the identifier only with Show QTI names, after the plain name. A response
 * that is no question of the item keeps its identifier.
 */
export function responseName(
  root: XmlElement,
  id: string,
  showQtiNames: boolean,
): { name: string; button: boolean } {
  const q = questionsOf(root, readDeclarations(root)).find((x) => x.id === id);
  if (!q) return { name: id, button: false };
  const name =
    q.button !== undefined
      ? s('try.buttonName', { button: q.button })
      : s('try.question', { n: q.n });
  return { name: showQtiNames ? `${name} (${id})` : name, button: q.button !== undefined };
}

/**
 * The answers given, per question in words: `[{ question: "Question 1", answer: "B. Amsterdam" }]`.
 * Values of a pair (`A1 B2`) are named one by one. A response that is no question of the item
 * keeps its identifier.
 */
export function plainAnswers(
  root: XmlElement,
  given: Readonly<Record<string, readonly string[]>>,
  showQtiNames = false,
): { question: string; answer: string }[] {
  const questions = questionsOf(root, readDeclarations(root));
  return Object.entries(given)
    .filter(([, values]) => values.length > 0)
    .map(([id, values]) => {
      const q = questions.find((x) => x.id === id);
      if (!q) return { question: id, answer: values.join(', ') };
      if (q.button !== undefined) {
        const button = s('try.buttonName', { button: q.button });
        return {
          question: showQtiNames ? `${button} (${id})` : button,
          answer: values.includes('true') ? s('try.wasPressed') : s('try.notPressed'),
        };
      }
      const answer = values
        .map((v) =>
          v
            .split(' ')
            .map((part) => valueName(q, part, showQtiNames))
            .join(' – '),
        )
        .join(', ');
      const question = s('try.question', { n: q.n });
      return { question: showQtiNames ? `${question} (${id})` : question, answer };
    });
}

/** A translated name inside a sentence: lower case, except where the language capitalises nouns. */
export function inSentence(name: string, language = i18n.language): string {
  return language.startsWith('de') ? name : name.toLocaleLowerCase(language);
}
