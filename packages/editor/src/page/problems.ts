import {
  type ItemDocument,
  type Problem,
  resolvePath,
  validation,
  type XmlElement,
} from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { applyDocToItem } from './mapping';

/** A validation problem with the place in the page it belongs to (`pos`: a document position). */
export interface PageProblem {
  readonly problem: Problem;
  readonly pos: number | null;
}

/**
 * Validates the item as it would be saved: the document is written back into the item (the same
 * path as Save) and `validation.validate` runs on the result. Each problem is mapped to the
 * nearest node of the page, so the problem list and F8 can go there (ADR 0013: problems are
 * ordinary, they never block Save).
 */
export function pageProblems(
  item: ItemDocument,
  doc: PMNode,
  options: validation.ValidateOptions = {},
): PageProblem[] {
  const positions = new Map<XmlElement, number>();
  const written = applyDocToItem(item, doc, {
    onElement: (el, pos) => {
      positions.set(el, pos);
    },
  });
  return validation.validate(written, options).map((problem) => {
    const steps = problem.location.steps;
    // The element itself, or the nearest ancestor that is a node of the page.
    for (let n = steps.length; n > 0; n -= 1) {
      const el = resolvePath(written, { steps: steps.slice(0, n) });
      const pos = el ? positions.get(el) : undefined;
      if (pos !== undefined) return { problem, pos };
    }
    // The scoring asks for an answer to RESPONSE: that is solved in its question (web H1).
    return { problem, pos: NEEDS_ANSWER.test(problem.messageKey) ? responsePos(positions) : null };
  });
}

/** RPT-01 reports these on the response processing, which is no node of the page. */
const NEEDS_ANSWER = /^validation\.RPT-01\.needs-/;

function responsePos(positions: ReadonlyMap<XmlElement, number>): number | null {
  for (const [el, pos] of positions)
    if (el.attributes['response-identifier'] === 'RESPONSE') return pos;
  return null;
}
