import { rp, type ItemDocument, type XmlElement } from '@qti3-editor/qti-model';
import { checkExpr } from '../scoring/check';
import type { Expr, ExprProblem } from '../scoring/expr';
import { FormulaError, parseFormula } from '../scoring/formula';
import { plainTypeTr } from '../scoring/functions';
import { envOf } from '../scoring/outcomes';
import { cloneRules, findByUid } from '../scoring/ruleOps';
import { readRules, rulesToXml } from '../scoring/rules';
import type { Rule } from '../scoring/ruleTypes';
import type { Tr } from '../scoring/texts';
import { ownTemplateProcessing, templateProcessingOf } from './variables';
import { templateOnlyProblem } from './templateOnly';
import { checkConditionText } from './visibility';

/**
 * The whole template processing as rows of the Rules workbook (ADR 0045; info §5.156
 * qti-template-processing, §5.149 qti-template-condition, §5.150 qti-template-constraint,
 * §5.130/§6.50.1 qti-set-template-value, §6.50.5 qti-set-correct-response, §6.50.4
 * qti-set-default-value, §6.50.2 qti-exit-template). The rows are the rule model of response processing (ADR 0034) read with the
 * dialect `template`, so the same operations (insert, move, delete, drafts) work on them.
 *
 * The workbook writes what the author typed and nothing else: it adds no rounding around a key,
 * and a rule the page made (a variable, `SHOW_<id>`) is a row like any other.
 */

/** The rules of the item's template processing (none: an empty list). */
export function readTemplateRules(root: XmlElement): Rule[] {
  return readRules(templateProcessingOf(root), 'template');
}

/**
 * The item with these rules as its template processing. Drafts are left out (ADR 0014 point 4).
 * Without a rule to write the element goes: the XSD wants at least one rule in it.
 */
export function withTemplateRules(item: ItemDocument, rules: readonly Rule[]): ItemDocument {
  const written = rulesToXml(rules, 'template');
  const root = { ...item.root, children: [...item.root.children] };
  if (written.length === 0) {
    const tp = templateProcessingOf(root);
    if (!tp) return item;
    root.children.splice(root.children.indexOf(tp), 1);
    return { ...item, root };
  }
  ownTemplateProcessing(root).children = written;
  return { ...item, root };
}

const RULE_NAME = {
  correct: 'qti-set-correct-response',
  default: 'qti-set-default-value',
  variable: 'qti-set-template-value',
} as const;

/**
 * What a Set rule may set, by the model (`rp.templateTargets`, TPL-01): template variables, the
 * correct answer of a response, the starting value of a response or an outcome.
 */
export function templateTargets(root: XmlElement, to: 'correct' | 'default' | undefined): string[] {
  return rp.templateTargets(root, RULE_NAME[to ?? 'variable']).map((t) => t.identifier);
}

/** The first target a new Set rule can start with, or null when the item has none of that kind. */
export const firstTemplateTarget = (
  root: XmlElement,
  to: 'correct' | 'default' | undefined,
): string | null => templateTargets(root, to)[0] ?? null;

export interface FormulaOutcome {
  rules: Rule[];
  /** Why the text stays a draft (not written to the file), or null when it was taken. */
  message: string | null;
}

/** The Set a value is typed for: what it sets, and of which variable. */
interface Target {
  id: string;
  to: 'correct' | 'default';
}

/** "multiple integer", as the model names what a variable holds, in plain words. */
function holdsInWords(holds: string | number, tr: Tr): string {
  const [c = '?', b = '?'] = String(holds).split(' ');
  return plainTypeTr(
    { b: b === '?' ? 'any' : b === 'number' ? 'num' : b, c: c === '?' ? 'single' : c },
    tr,
  );
}

function checkValueText(
  root: XmlElement,
  text: string,
  target: Target | null,
  tr?: Tr,
): Expr | string {
  let expr: Expr;
  try {
    expr = parseFormula(text.replace(/^\s*=/, ''), false, tr);
  } catch (e) {
    if (e instanceof FormulaError) return e.message;
    throw e;
  }
  const errs: ExprProblem[] = [];
  const type = checkExpr(expr, envOf(root, tr), errs, tr);
  const error = errs.find((p) => p.sev !== 'warning');
  if (error) return error.msg;
  const foreign = templateOnlyProblem(root, expr, tr);
  if (foreign) return foreign;
  // The value has the base-type and the cardinality of what it sets (info §5.130.2); an integer
  // is not silently made a float. The model decides (`rp.checkTemplateTarget`, as TPL-01); the
  // formula checker's `num` is a number written out, which fits both.
  if (target) {
    const mismatch = rp
      .checkTemplateTarget(root, RULE_NAME[target.to], target.id, {
        baseType: type.b === 'num' ? 'number' : type.b,
        ...(type.c === 'any' ? {} : { cardinality: type.c }),
      })
      .problems.find((p) => p.variant === 'type-mismatch');
    if (mismatch) {
      const { expected = '', found = '' } = mismatch.params;
      return tr
        ? tr('scoring.notice.setType', {
            id: target.id,
            wanted: holdsInWords(expected, tr),
            found: holdsInWords(found, tr),
          })
        : `${target.id}: ${expected}, not ${found}`;
    }
  }
  return expr;
}

/**
 * Puts formula text on a row: the condition of an If / Otherwise if or of a Draw again rule (it
 * must give yes or no, RP-03), or the value of a Set. Text that is not a valid formula stays on the
 * row as a draft with the reason; the file keeps the last valid one.
 */
export function setTemplateFormula(
  root: XmlElement,
  rules: readonly Rule[],
  u: string,
  text: string,
  tr?: Tr,
): FormulaOutcome | null {
  const next = cloneRules(rules as Rule[]);
  const loc = findByUid(next, u);
  if (!loc) return null;
  const holder =
    loc.branch ?? (loc.rule.t === 'set' || loc.rule.t === 'constraint' ? loc.rule : null);
  if (!holder || holder.t === 'else') return null;
  let expr: Expr | null = null;
  let message: string | null = null;
  if (holder.t === 'set') {
    const target = holder.to ? { id: holder.id, to: holder.to } : null;
    const checked = checkValueText(root, text, target, tr);
    if (typeof checked === 'string') message = checked;
    else expr = checked;
  } else {
    const checked = checkConditionText(root, text, tr);
    if (checked.ok) expr = checked.expr;
    else message = checked.message;
  }
  if (expr) {
    holder.x = expr;
    delete holder.draft;
    delete holder.draftNew;
  } else holder.draft = text;
  return { rules: next, message };
}

/** Another target for a Set rule (the kind of target stays). */
export function setTemplateTarget(rules: readonly Rule[], u: string, id: string): Rule[] | null {
  const next = cloneRules(rules as Rule[]);
  const loc = findByUid(next, u);
  if (!loc || loc.branch || loc.rule.t !== 'set') return null;
  loc.rule.id = id;
  return next;
}
