import {
  descendants,
  type ItemDocument,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { defaultScenario, startSitting } from '../preview/sitting';
import { isAnswerFeedbackOutcome } from '@qti3-editor/editor';

/**
 * Who sees what (ADR 0042, variant D): every feedback of the item as a row, a handful of example
 * students as columns. A cell is what the item session of `packages/qti-model` says after that
 * student handed in his answers (ADR 0033): this module only chooses the students and reads the
 * answer; it decides nothing about the feedback itself.
 */

/** The most example students the table shows. */
const MAX_STUDENTS = 12;

export type StudentKind = 'allRight' | 'nothing' | 'wrong' | 'notAnswered' | 'chose';

export interface Student {
  readonly id: string;
  readonly kind: StudentKind;
  /** Number of the question this student differs on. */
  readonly question?: number;
  /** For `chose`: the text of the answer. */
  readonly answer?: string;
  /** The answers handed in, by response identifier. */
  readonly given: Readonly<Record<string, readonly string[]>>;
}

/** What a feedback is about, so the row can say it in words. */
export type RowWhen =
  | { kind: 'right' | 'wrong' | 'empty'; question: number }
  | { kind: 'chosen'; answer: string }
  | { kind: 'other' };

export interface Row {
  readonly element: 'qti-modal-feedback' | 'qti-feedback-block' | 'qti-feedback-inline';
  /** The first words of the feedback text. */
  readonly text: string;
  readonly when: RowWhen;
  /** Per student: does the item session show it. */
  readonly shown: readonly boolean[];
}

export interface WhoSees {
  readonly students: readonly Student[];
  readonly rows: readonly Row[];
  /** SCORE per student after the answers; null: no value. */
  readonly scores: readonly (number | null)[];
  /** The session could not run (the reason in the engine's words), else null. */
  readonly error: string | null;
}

interface Question {
  readonly number: number;
  readonly response: string;
  readonly element: XmlElement;
  /** The identifiers and texts of the answers of a choice question. */
  readonly answers: readonly { readonly id: string; readonly text: string }[];
}

const FEEDBACK = new Set(['qti-modal-feedback', 'qti-feedback-block', 'qti-feedback-inline']);
const CHOICES = new Set(['qti-simple-choice', 'qti-inline-choice']);

/** The text of a feedback element without the text of feedback inside it, in one line. */
function ownText(el: XmlElement): string {
  const out: string[] = [];
  const walk = (n: XmlNode): void => {
    if (n.kind === 'text') out.push(n.value);
    else if (n.kind === 'element' && !FEEDBACK.has(n.name)) n.children.forEach(walk);
  };
  el.children.forEach(walk);
  return out.join(' ').replaceAll(/\s+/g, ' ').trim();
}

/** The answer text without the feedback written inside the answer. */
const answerText = (el: XmlElement): string => ownText(el);

function questionsOf(item: ItemDocument): Question[] {
  const interactions = descendants(item.root).filter(
    (e) => e.name.endsWith('-interaction') && e.attributes['response-identifier'] !== undefined,
  );
  return interactions.map((element, i) => ({
    number: i + 1,
    response: element.attributes['response-identifier'] ?? '',
    element,
    answers:
      element.name === 'qti-choice-interaction'
        ? descendants(element)
            .filter((c) => CHOICES.has(c.name))
            .map((c) => ({ id: c.attributes['identifier'] ?? '', text: answerText(c) }))
        : [],
  }));
}

/** The feedback elements in the order of the model (a walk down the document), with their answer. */
function feedbackElements(
  item: ItemDocument,
): { element: XmlElement; answer: string | undefined }[] {
  const out: { element: XmlElement; answer: string | undefined }[] = [];
  const visit = (e: XmlElement, answer: string | undefined): void => {
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      if (FEEDBACK.has(c.name)) out.push({ element: c, answer });
      visit(c, CHOICES.has(c.name) ? (c.attributes['identifier'] ?? answer) : answer);
    }
  };
  visit(item.root, undefined);
  return out;
}

/** The example students of this item: what the author can tell apart from the questions. */
export function studentsOf(item: ItemDocument): Student[] {
  const probe = startSitting(item, defaultScenario());
  const key: Record<string, readonly string[]> = {};
  for (const s of probe.solution)
    if (s.hasSolution && s.values.length > 0) key[s.identifier] = s.values;
  const questions = questionsOf(item);
  const out: Student[] = [];
  const seen = new Set<string>();
  const add = (s: Student): void => {
    const signature = JSON.stringify(Object.entries(s.given).sort());
    if (out.length >= MAX_STUDENTS || seen.has(signature)) return;
    seen.add(signature);
    out.push(s);
  };
  if (Object.keys(key).length > 0) add({ id: 'all-right', kind: 'allRight', given: key });
  add({ id: 'nothing', kind: 'nothing', given: {} });
  for (const q of questions) {
    const right = key[q.response];
    if (!right) continue;
    const others = Object.fromEntries(Object.entries(key).filter(([r]) => r !== q.response));
    const wrong = q.answers.find((a) => !right.includes(a.id));
    if (wrong)
      add({
        id: `wrong-${String(q.number)}`,
        kind: 'wrong',
        question: q.number,
        given: { ...others, [q.response]: [wrong.id] },
      });
    else
      add({
        id: `empty-${String(q.number)}`,
        kind: 'notAnswered',
        question: q.number,
        given: others,
      });
  }
  for (const q of questions) {
    const single = q.element.attributes['max-choices'] === '1';
    if (!single) continue;
    const others = Object.fromEntries(Object.entries(key).filter(([r]) => r !== q.response));
    for (const a of q.answers)
      add({
        id: `chose-${q.response}-${a.id}`,
        kind: 'chose',
        question: q.number,
        answer: a.text || a.id,
        given: { ...others, [q.response]: [a.id] },
      });
  }
  return out;
}

const whenOf = (
  identifier: string,
  outcome: string,
  answer: string | undefined,
  qs: Question[],
): RowWhen => {
  if (answer !== undefined) return { kind: 'chosen', answer };
  const m = /^(.+)_(RIGHT|WRONG|EMPTY)$/.exec(identifier);
  const q = m ? qs.find((x) => x.response === m[1]) : undefined;
  if (m && q && isAnswerFeedbackOutcome(outcome))
    return { kind: (m[2] ?? '').toLowerCase() as 'right' | 'wrong' | 'empty', question: q.number };
  return { kind: 'other' };
};

/** The table for this item; never throws on an author's error. */
export function whoSees(item: ItemDocument): WhoSees {
  const students = studentsOf(item);
  const questions = questionsOf(item);
  const elements = feedbackElements(item);
  const shown: boolean[][] = elements.map(() => []);
  const scores: (number | null)[] = [];
  let error: string | null = null;
  for (const s of students) {
    const sitting = startSitting(item, defaultScenario());
    if (sitting.error !== null) {
      error = sitting.error;
      break;
    }
    const entry = sitting.submit(s.given);
    scores.push(entry.score);
    elements.forEach((_, i) => shown[i]?.push(entry.feedback[i]?.visible === true));
  }
  const rows: Row[] = elements.map(({ element, answer }, i) => ({
    element: element.name as Row['element'],
    text: ownText(element),
    when: whenOf(
      element.attributes['identifier'] ?? '',
      element.attributes['outcome-identifier'] ?? '',
      answer === undefined
        ? undefined
        : questions.flatMap((q) => q.answers).find((a) => a.id === answer)?.text || answer,
      questions,
    ),
    shown: shown[i] ?? [],
  }));
  return { students, rows, scores, error };
}
