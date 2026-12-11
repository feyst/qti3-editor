import { rp, type XmlElement } from '@qti3-editor/qti-model';
import type { Expr } from '../scoring/expr';
import { exprToXml } from '../scoring/exprXml';
import type { Tr } from '../scoring/texts';

/** A mapped response reads the value of a response (TPL-04). */
const MAPPED = new Set(['map-response', 'map-response-point']);

function mapped(expr: Expr): string | null {
  if (MAPPED.has(expr.q)) return expr.a['identifier'] ?? '';
  for (const k of expr.k) {
    const id = mapped(k);
    if (id !== null) return id;
  }
  return null;
}

/**
 * An expression in template processing "must not refer to the value of a response variable or
 * outcome variable. It may only refer to the values of the template variables" (info §6.50). The
 * XSD does not hold this, so it is checked where the author types a formula. Returns why the
 * formula cannot be taken, or null. What is read from a file is never changed by this.
 *
 * The model says what a formula reads (`rp.templateFormulaViolations`, as rule TPL-04): a variable
 * that is a response, an outcome, a context variable or built in. `qti-correct` and `qti-default`
 * are left alone, because the spec is silent; a name that is not declared is the type checker's.
 */
export function templateOnlyProblem(root: XmlElement, expr: Expr, tr?: Tr): string | null {
  const read = rp
    .templateFormulaViolations(root, exprToXml(expr))
    .find(
      (v) =>
        (v.kind === 'variable' || v.kind === 'attribute') &&
        v.found !== 'template' &&
        v.found !== 'undeclared',
    );
  const id = read?.identifier ?? mapped(expr);
  if (id === null) return null;
  return tr
    ? tr('scoring.notice.templateOnly', { id })
    : `${id} is not a variable of this question.`;
}
