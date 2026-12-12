import type { validation } from '@qti3-editor/qti-model';
import { editorT } from './editorTexts';
import { inMarginOrder } from './margin/order';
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

/** Work not done yet in a draft: the validation layer marks it (`Problem.unfinished`, with `ValidateOptions.draft`). */
export const isTodo = (problem: validation.Problem): boolean =>
  problem.severity === 'note' && problem.unfinished === true;

const humanize = (name: string): string => name.replace(/^qti-/, '').replaceAll('-', ' ');

/**
 * The problems of a document, from the validation of the item as it would be saved (ADR 0013), in
 * the order of the margin and of F8: errors, warnings, notes (ADR 0052, decision 3).
 */
export function computeProblems(doc: Doc): Problem[] {
  return inMarginOrder(listProblems(doc));
}

function listProblems(doc: Doc): Problem[] {
  return doc.page.problems.map(({ problem, pos }, n) => {
    const last = problem.location.steps.at(-1);
    return {
      id: `${problem.ruleId}-${problem.path}-${String(n)}`,
      severity: problem.severity,
      category: problem.category,
      ruleId: problem.ruleId,
      message: editorT(problem.messageKey, { ...problem.params }),
      place: last
        ? editorT('page.problem.place', { element: humanize(last.name) })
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
    errors: problems.filter((p) => p.severity === 'error').length,
    warnings: problems.filter((p) => p.severity === 'warning').length,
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
