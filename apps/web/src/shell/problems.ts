import { validation } from '@qti3-editor/qti-model';
import { editorT } from './editorTexts';
import { inMarginOrder } from './margin/order';
import { MARGIN_VIEW_TEXTS } from './margin/texts';
import { plainParams } from './plainParams';
import type { Doc } from './store';

export type ProblemSeverity = 'error' | 'warning' | 'note';

/** A problem of the item as the shell lists it (the validation layer's problem, in words). */
export interface Problem {
  readonly id: string;
  readonly severity: ProblemSeverity;
  /** `spec`: a requirement of the specification; `authoring`: editor policy (ADR 0022). */
  readonly category: 'spec' | 'authoring';
  readonly ruleId: string;
  readonly message: string;
  /** Where it is, in words ("in simple choice"). */
  readonly place: string;
  /** Document position of the node it belongs to; `null` when it belongs to the item itself. */
  readonly pos: number | null;
  /** Control that solves it, when the problem has a field of its own (ALT-01: the description). */
  readonly controlId: string | null;
  /**
   * The problem as the validation layer has it: the fixes and the specification paragraphs.
   * Absent for a note that does not come from that layer (the accessibility check).
   */
  readonly source?: validation.Problem;
  /** Work not done yet in a new item (an empty body, an empty choice): shown as "To do", not as a problem. */
  readonly todo?: boolean;
}

/**
 * Work not done yet: "To do" wherever it is listed, saved or not. The views validate with `draft`,
 * where it is a note; the export check reports it with the severity that stops the export.
 */
export const isTodo = (problem: validation.Problem): boolean => validation.isUnfinished(problem);

/** A to-do note in plain words, when the shell has them for this rule (no QTI names, ADR 0013). */
function todoMessage(problem: validation.Problem, qti: boolean): string | null {
  if (!isTodo(problem)) return null;
  const key = `marginView.todo.${problem.ruleId}.${problem.messageKey.split('.').pop() ?? ''}`;
  const count = typeof problem.params['count'] === 'number' ? problem.params['count'] : 1;
  if (count > 1 && `${key}_other` in MARGIN_VIEW_TEXTS) return editorT(key, { count });
  const one =
    key in MARGIN_VIEW_TEXTS
      ? editorT(key)
      : count > 1
        ? editorT(problem.messageKey, plainParams(problem.params, qti))
        : null;
  // Several equal notes of one block come as one (the validation layer merges them): say how many.
  return one !== null && count > 1
    ? editorT('marginView.todo.times', { message: one, count })
    : one;
}

/** A to-do of the standard scoring that the teacher solves at the question itself (RPT-01). */
const questionTodo = (problem: validation.Problem): boolean =>
  problem.ruleId === 'RPT-01' && isTodo(problem);

/** The HTML parts of the page that have a name for the teacher (`page.problem.html.*`). */
const HTML_PARTS = new Set(['th', 'td', 'tr', 'table', 'caption', 'img', 'p', 'li', 'a']);

const humanize = (name: string): string =>
  HTML_PARTS.has(name)
    ? editorT(`page.problem.html.${name}`)
    : name.replace(/^qti-/, '').replaceAll('-', ' ');

/**
 * The problems of a document, from the validation of the item as it would be saved (ADR 0013), in
 * the order of the margin and of F8: errors, warnings, notes (ADR 0052, decision 3). The messages
 * are in teacher words; with `showQtiNames` the QTI names follow (walkthrough H4).
 */
export function computeProblems(doc: Doc, showQtiNames = false): Problem[] {
  return inMarginOrder(listProblems(doc, showQtiNames));
}

/** The problems of a document that has no page (a test), as the margin lists them. */
export function problemsOf(problems: readonly validation.Problem[], qti = false): Problem[] {
  return inMarginOrder(
    toProblems(
      problems.map((problem) => ({ problem, pos: null })),
      qti,
    ),
  );
}

function listProblems(doc: Doc, qti: boolean): Problem[] {
  return toProblems(doc.page.problems, qti);
}

function toProblems(
  list: ReadonlyArray<{ readonly problem: validation.Problem; readonly pos: number | null }>,
  qti: boolean,
): Problem[] {
  return list.map(({ problem, pos }, n) => {
    const last = problem.location.steps.at(-1);
    return {
      id: `${problem.ruleId}-${problem.path}-${String(n)}`,
      severity: problem.severity,
      category: problem.category,
      ruleId: problem.ruleId,
      // The rule code is in "Why" of the margin, with Show QTI names (woordenlijst rule 3).
      message:
        todoMessage(problem, qti) ?? editorT(problem.messageKey, plainParams(problem.params, qti)),
      // A missing key of the scoring is given at the question, not in the rules (W-L6).
      place: questionTodo(problem)
        ? editorT('page.problem.inQuestion')
        : last
          ? editorT('page.problem.place', {
              element: HTML_PARTS.has(last.name)
                ? humanize(last.name)
                : (plainParams({ element: last.name }, qti)['element'] ?? humanize(last.name)),
            })
          : editorT('page.problem.nowhere'),
      pos,
      controlId:
        problem.ruleId === 'ALT-01'
          ? 'page.image.description'
          : // ---- 3b order ----
            problem.ruleId === 'AUTH-10' && last?.name === 'qti-graphic-order-interaction'
            ? 'graphic.order.mix'
            : null,
      source: problem,
      todo: isTodo(problem),
    };
  });
}

export function countBySeverity(problems: readonly Problem[]) {
  return {
    errors: problems.filter((p) => p.severity === 'error' && p.todo !== true).length,
    warnings: problems.filter((p) => p.severity === 'warning' && p.todo !== true).length,
    todo: problems.filter((p) => p.todo === true).length,
  };
}

/** The i18n key of what the list calls a problem: a to-do note says "To do" in place of "Note". */
export function severityKey(problem: {
  readonly severity: ProblemSeverity;
  readonly todo?: boolean;
}): 'problems.todo' | `problems.severity.${ProblemSeverity}` {
  return problem.todo === true ? 'problems.todo' : `problems.severity.${problem.severity}`;
}
