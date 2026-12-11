import { templateOnlyProblem } from './templateOnly';
import { descendants, rp, type ItemDocument, type XmlElement } from '@qti3-editor/qti-model';
import { checkCondition } from '../scoring/check';
import type { Expr, ExprProblem } from '../scoring/expr';
import { exprFromXml, exprToXml } from '../scoring/exprXml';
import { FormulaError, parseFormula, printFormula } from '../scoring/formula';
import { envOf, readDeclarations, writeDeclaration } from '../scoring/outcomes';
import { sayExpr } from '../scoring/sentence';
import type { Tr } from '../scoring/texts';
import { elementsOf, qel, textNode } from '../scoring/xmlUtil';
import { ownTemplateProcessing, templateProcessingOf } from './variables';

/**
 * "Shown only when…" for one element (ADR 0045 point 2, ADR 0044; info 5.132.4 for a choice,
 * 5.145 for a template block): the element names a template variable in `template-identifier` and
 * is shown when that variable holds the element's own identifier. The editor keeps one variable per
 * element, `SHOW_<id>` (identifier, single), and one rule for it:
 *
 *   <qti-template-condition>
 *     <qti-template-if> CONDITION
 *       <qti-set-template-value identifier="SHOW_<id>"><qti-base-value base-type="identifier">id
 *
 * without an else, so the variable is NULL (hidden) when the condition is not met.
 */
export const SHOW_PREFIX = 'SHOW_';

export interface Visibility {
  /** The template variable the element names. */
  variable: string;
  /** The condition in formula notation; `''` when the rule is not in the editor's form. */
  formula: string;
  /** The condition as a sentence (`a is at least 5`). */
  reads: string;
  /** The editor wrote this rule and can change it; `false` for a rule in another form. */
  managed: boolean;
}

/** The `qti-template-condition` in the editor's form that sets `variable` to `id`, if any. */
function managedRule(
  root: XmlElement,
  variable: string,
  id: string,
): { rule: XmlElement; condition: XmlElement } | null {
  const tp = templateProcessingOf(root);
  if (!tp) return null;
  for (const rule of elementsOf(tp)) {
    if (rule.name !== 'qti-template-condition') continue;
    const branches = elementsOf(rule);
    const first = branches[0];
    if (branches.length !== 1 || first?.name !== 'qti-template-if') continue;
    const [condition, set, ...rest] = elementsOf(first);
    if (!condition || !set || rest.length > 0) continue;
    const value = elementsOf(set)[0];
    if (
      set.name === 'qti-set-template-value' &&
      set.attributes['identifier'] === variable &&
      value?.name === 'qti-base-value' &&
      value.attributes['base-type'] === 'identifier' &&
      value.children
        .map((c) => (c.kind === 'text' ? c.value : ''))
        .join('')
        .trim() === id
    )
      return { rule, condition };
  }
  return null;
}

/** When an element with `template-identifier` is shown; `null` when it has none (always shown). */
export function visibilityOf(root: XmlElement, element: XmlElement, tr?: Tr): Visibility | null {
  const variable = element.attributes['template-identifier'];
  const id = element.attributes['identifier'];
  if (variable === undefined || id === undefined) return null;
  const found = managedRule(root, variable, id);
  if (!found) return { variable, formula: '', reads: '', managed: false };
  const expr = exprFromXml(found.condition);
  return {
    variable,
    formula: printFormula(expr),
    reads: sayExpr(expr, envOf(root, tr), tr),
    managed: true,
  };
}

export type ConditionCheck =
  { ok: true; expr: Expr; reads: string } | { ok: false; message: string };

/** Parses and type-checks a condition typed by the author (RP-03: it must give yes or no). */
export function checkConditionText(root: XmlElement, text: string, tr?: Tr): ConditionCheck {
  let expr: Expr;
  try {
    expr = parseFormula(text.replace(/^\s*=/, ''), false, tr);
  } catch (e) {
    if (e instanceof FormulaError) return { ok: false, message: e.message };
    throw e;
  }
  const errs: ExprProblem[] = [];
  const env = envOf(root, tr);
  checkCondition(expr, env, errs, tr);
  const error = errs.find((p) => p.sev !== 'warning');
  if (error) return { ok: false, message: error.msg };
  const foreign = templateOnlyProblem(root, expr, tr);
  if (foreign) return { ok: false, message: foreign };
  return { ok: true, expr, reads: sayExpr(expr, env, tr) };
}

const copyRoot = (item: ItemDocument): { item: ItemDocument; root: XmlElement } => {
  const root = { ...item.root, children: [...item.root.children] };
  return { item: { ...item, root }, root };
};

/** The name of the visibility variable of an element: `SHOW_<id>`, or the next free one. */
export function showVariableFor(root: XmlElement, id: string): string {
  const declared = new Map(readDeclarations(root).map((d) => [d.id, d]));
  for (let n = 1; n < 1000; n += 1) {
    const name = `${SHOW_PREFIX}${id}${n === 1 ? '' : `_${String(n)}`}`;
    const d = declared.get(name);
    if (!d) return name;
    // A variable of ours that already shows this element is reused.
    if (d.kind === 'template' && managedRule(root, name, id)) return name;
  }
  return `${SHOW_PREFIX}${id}_x`;
}

export type VisibilityResult =
  | { ok: true; item: ItemDocument; variable: string; reads: string }
  | { ok: false; message: string };

/**
 * Makes the element with identifier `id` shown only when `text` is true: the declaration of its
 * variable and the rule, or a new condition in the rule that is already there. The caller sets
 * `template-identifier` (the returned variable) and `show-hide="show"` on the element itself.
 */
export function setVisibility(
  item: ItemDocument,
  id: string,
  text: string,
  tr?: Tr,
): VisibilityResult {
  const checked = checkConditionText(item.root, text, tr);
  if (!checked.ok) return checked;
  const variable = showVariableFor(item.root, id);
  const { item: next, root } = copyRoot(item);
  writeDeclaration(root, {
    kind: 'template',
    id: variable,
    baseType: 'identifier',
    cardinality: 'single',
    defaultValues: null,
  });
  const rule = qel('qti-template-condition', {}, [
    qel('qti-template-if', {}, [
      exprToXml(checked.expr),
      qel('qti-set-template-value', { identifier: variable }, [
        qel('qti-base-value', { 'base-type': 'identifier' }, [textNode(id)]),
      ]),
    ]),
  ]);
  const existing = managedRule(root, variable, id);
  const tp = ownTemplateProcessing(root);
  if (existing) tp.children[tp.children.indexOf(existing.rule)] = rule;
  else tp.children.push(rule);
  return { ok: true, item: next, variable, reads: checked.reads };
}

/**
 * Takes the editor's rule and variable for an element away again ("Always shown"). A variable in
 * another form is left alone; the caller removes the attributes from the element in both cases.
 */
export function clearVisibility(item: ItemDocument, id: string, variable: string): ItemDocument {
  const found = managedRule(item.root, variable, id);
  if (!found) return item;
  const { item: next, root } = copyRoot(item);
  const tp = ownTemplateProcessing(root);
  tp.children = tp.children.filter((c) => c !== found.rule);
  if (elementsOf(tp).length === 0) root.children = root.children.filter((c) => c !== tp);
  // Nothing else may still name the variable (another element, a rule the author wrote).
  const named = descendants(root).some(
    (e) =>
      ((e.name === 'qti-variable' || e.name === 'qti-set-template-value') &&
        e.attributes['identifier'] === variable) ||
      (e.attributes['template-identifier'] === variable && e.attributes['identifier'] !== id),
  );
  if (!named)
    root.children = root.children.filter(
      (c) =>
        !(
          c.kind === 'element' &&
          c.name === 'qti-template-declaration' &&
          c.attributes['identifier'] === variable
        ),
    );
  return next;
}

/**
 * Whether an element is shown with these template values (info 5.132.4, 5.145): it is visible when
 * the variable holds its identifier; `show-hide="hide"` turns that round.
 */
export function shownWith(
  element: XmlElement,
  values: Readonly<Record<string, rp.Value>>,
): boolean {
  const variable = element.attributes['template-identifier'];
  if (variable === undefined) return true;
  const id = element.attributes['identifier'] ?? '';
  const v = values[variable];
  const holds =
    v !== null &&
    v !== undefined &&
    v.cardinality !== 'record' &&
    (v.cardinality === 'single' ? v.value === id : v.value.includes(id));
  return element.attributes['show-hide'] === 'hide' ? !holds : holds;
}

/** The elements of an interaction that can be shown conditionally (info 5.132.4 and the like). */
const CONDITIONAL = new Set([
  'qti-simple-choice',
  'qti-simple-associable-choice',
  'qti-inline-choice',
  'qti-gap-text',
  'qti-gap-img',
  'qti-gap',
  'qti-hotspot-choice',
  'qti-associable-hotspot',
  'qti-hottext',
]);

export interface ConditionalChoice {
  element: XmlElement;
  /** How the author knows it: the letter of an answer, else its text or its name. */
  label: string;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const plainText = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'text' ? c.value : c.kind === 'element' ? plainText(c) : ''))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

/** Every answer, gap or area of an interaction that takes `template-identifier`, in document order. */
export function conditionalChoices(interaction: XmlElement): ConditionalChoice[] {
  const out: ConditionalChoice[] = [];
  let letter = 0;
  const walk = (el: XmlElement): void => {
    for (const c of elementsOf(el)) {
      if (CONDITIONAL.has(c.name)) {
        const text = plainText(c);
        const short = text.length > 24 ? `${text.slice(0, 23)}…` : text;
        out.push({
          element: c,
          label:
            c.name === 'qti-simple-choice'
              ? (LETTERS[letter] ?? String(letter + 1))
              : short || (c.attributes['identifier'] ?? ''),
        });
        if (c.name === 'qti-simple-choice') letter += 1;
      } else walk(c);
    }
  };
  walk(interaction);
  return out;
}

/** The interaction with one of its elements replaced, at any depth. */
export function replaceInside(parent: XmlElement, from: XmlElement, to: XmlElement): XmlElement {
  if (!parent.children.some((c) => c === from || (c.kind === 'element' && contains(c, from))))
    return parent;
  return {
    ...parent,
    children: parent.children.map((c) =>
      c === from ? to : c.kind === 'element' ? replaceInside(c, from, to) : c,
    ),
  };
}

const contains = (el: XmlElement, target: XmlElement): boolean =>
  el.children.some((c) => c === target || (c.kind === 'element' && contains(c, target)));

/** An identifier no element or declaration of the item has yet: `text1`, `text2`, … */
export function freeElementIdentifier(
  root: XmlElement,
  prefix: string,
  also: readonly string[] = [],
): string {
  const taken = new Set<string>(also);
  for (const e of [root, ...descendants(root)]) {
    const id = e.attributes['identifier'];
    if (id !== undefined) taken.add(id);
  }
  for (let n = 1; ; n += 1) {
    const id = `${prefix}${String(n)}`;
    if (!taken.has(id)) return id;
  }
}
