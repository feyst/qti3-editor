import { templateOnlyProblem } from './templateOnly';
import type { ItemDocument, XmlElement } from '@qti3-editor/qti-model';
import { checkExpr } from '../scoring/check';
import type { Expr, ExprProblem } from '../scoring/expr';
import { exprFromXml, exprToXml } from '../scoring/exprXml';
import { FormulaError, parseFormula, printFormula } from '../scoring/formula';
import { envOf } from '../scoring/outcomes';
import { sayExpr } from '../scoring/sentence';
import type { Tr } from '../scoring/texts';
import { elementsOf, qel } from '../scoring/xmlUtil';
import { ownTemplateProcessing, templateProcessingOf } from './variables';

/**
 * The correct answer as a formula over the variables (ADR 0045; info 5.131 qti-set-correct-response):
 * `= a * b` for an answer box. The editor writes one top-level rule per response. For a float
 * response the formula is wrapped in `qti-round-to rounding-mode="decimalPlaces"` (ADR 0029 section
 * 2d), so the key is the number a student types, without a rounding tail; the formula the author
 * typed stays as typed inside it.
 */
export interface CorrectFormula {
  /** The formula in the notation of the formula bar, without the rounding the editor adds. */
  formula: string;
  /** The formula as a sentence. */
  reads: string;
  /** Decimals the key is rounded to; `null` when the rule has no rounding of the editor. */
  decimals: number | null;
}

/** Decimals of a computed float key (ADR 0029 section 2d; the scoring rule uses the same number). */
export const KEY_DECIMALS = 2;

const declarationOf = (root: XmlElement, response: string): XmlElement | undefined =>
  elementsOf(root).find(
    (c) => c.name === 'qti-response-declaration' && c.attributes['identifier'] === response,
  );

const ruleOf = (root: XmlElement, response: string): XmlElement | undefined => {
  const tp = templateProcessingOf(root);
  return tp
    ? elementsOf(tp).find(
        (r) => r.name === 'qti-set-correct-response' && r.attributes['identifier'] === response,
      )
    : undefined;
};

/** The editor's rounding around a key: `qti-round-to decimalPlaces` with a fixed number. */
function unwrapRounding(expression: XmlElement): { inner: XmlElement; decimals: number | null } {
  const [only, ...rest] = elementsOf(expression);
  const figures = Number(expression.attributes['figures']);
  if (
    expression.name === 'qti-round-to' &&
    expression.attributes['rounding-mode'] === 'decimalPlaces' &&
    Number.isInteger(figures) &&
    only &&
    rest.length === 0
  )
    return { inner: only, decimals: figures };
  return { inner: expression, decimals: null };
}

/** The formula that sets the correct answer of a response, when template processing has one. */
export function correctFormulaOf(
  root: XmlElement,
  response: string,
  tr?: Tr,
): CorrectFormula | null {
  const expression = ruleOf(root, response);
  const first = expression ? elementsOf(expression)[0] : undefined;
  if (!first) return null;
  const float = declarationOf(root, response)?.attributes['base-type'] === 'float';
  const { inner, decimals } = float ? unwrapRounding(first) : { inner: first, decimals: null };
  const expr = exprFromXml(inner);
  return { formula: printFormula(expr), reads: sayExpr(expr, envOf(root, tr), tr), decimals };
}

export type CorrectProblem =
  /** Not a formula; `message` says why. */
  | 'formula'
  /** The formula gives another kind of value than the answer takes (TPL-01). */
  | 'type'
  /** The formula gives more than one value, the answer takes one (or the other way round). */
  | 'count'
  | 'noResponse';

export type CorrectResult =
  | { ok: true; item: ItemDocument; reads: string }
  | { ok: false; problem: CorrectProblem; message?: string; wanted?: string; found?: string };

const NUMERIC = new Set(['integer', 'float', 'num']);

/**
 * Makes `text` the formula of the correct answer of a response. The type must fit the declaration
 * (TPL-01): a number for a number, text for text. A whole-number formula for a float answer is
 * fine; a formula with decimals for a whole-number answer is refused (round it first).
 */
export function setCorrectFormula(
  item: ItemDocument,
  response: string,
  text: string,
  tr?: Tr,
): CorrectResult {
  const decl = declarationOf(item.root, response);
  if (!decl) return { ok: false, problem: 'noResponse' };
  let expr: Expr;
  try {
    expr = parseFormula(text.replace(/^\s*=/, ''), false, tr);
  } catch (e) {
    if (e instanceof FormulaError) return { ok: false, problem: 'formula', message: e.message };
    throw e;
  }
  const errs: ExprProblem[] = [];
  const env = envOf(item.root, tr);
  const type = checkExpr(expr, env, errs, tr);
  const error = errs.find((p) => p.sev !== 'warning');
  if (error) return { ok: false, problem: 'formula', message: error.msg };
  const foreign = templateOnlyProblem(item.root, expr, tr);
  if (foreign) return { ok: false, problem: 'formula', message: foreign };
  const wanted = decl.attributes['base-type'] ?? 'string';
  const cardinality = decl.attributes['cardinality'] ?? 'single';
  const fits =
    type.b === 'any' ||
    type.b === wanted ||
    (wanted === 'float' && NUMERIC.has(type.b)) ||
    (wanted === 'integer' && type.b === 'num');
  if (!fits) return { ok: false, problem: 'type', wanted, found: type.b };
  if (type.c !== 'any' && type.c !== cardinality)
    return { ok: false, problem: 'count', wanted: cardinality, found: type.c };

  const written = exprToXml(expr);
  const value =
    wanted === 'float' && cardinality === 'single'
      ? qel('qti-round-to', { 'rounding-mode': 'decimalPlaces', figures: String(KEY_DECIMALS) }, [
          written,
        ])
      : written;
  const rule = qel('qti-set-correct-response', { identifier: response }, [value]);
  const root = { ...item.root, children: [...item.root.children] };
  const existing = ruleOf(root, response);
  const tp = ownTemplateProcessing(root);
  if (existing) tp.children[tp.children.indexOf(existing)] = rule;
  else tp.children.push(rule);
  return { ok: true, item: { ...item, root }, reads: sayExpr(expr, env, tr) };
}

/** Takes the formula of a correct answer away again; the template processing goes when it is empty. */
export function clearCorrectFormula(item: ItemDocument, response: string): ItemDocument {
  const existing = ruleOf(item.root, response);
  if (!existing) return item;
  const root = { ...item.root, children: [...item.root.children] };
  const tp = ownTemplateProcessing(root);
  tp.children = tp.children.filter((c) => c !== existing);
  if (elementsOf(tp).length === 0) root.children = root.children.filter((c) => c !== tp);
  return { ...item, root };
}
