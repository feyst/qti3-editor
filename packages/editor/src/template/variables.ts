import { descendants, type ItemDocument, type XmlElement } from '@qti3-editor/qti-model';
import { checkExpr } from '../scoring/check';
import type { Expr, ExprProblem, ExprType } from '../scoring/expr';
import { exprFromXml, exprToXml } from '../scoring/exprXml';
import { FormulaError, isNCName, parseFormula, printFormula } from '../scoring/formula';
import { RESERVED, envOf, readDeclarations, writeDeclaration } from '../scoring/outcomes';
import type { Tr } from '../scoring/texts';
import { elementsOf, qel, textNode } from '../scoring/xmlUtil';

/**
 * Template variables of an item (ADR 0045, info 5.150 `qti-template-declaration`, 5.153
 * `qti-template-processing`, 5.110 `qti-printed-variable`). Pure functions on the item tree: a new
 * variable is a declaration plus one `qti-set-template-value` at the top of the template
 * processing. Rules that are already there are never rewritten.
 */

const DECLARATIONS = new Set([
  'qti-context-declaration',
  'qti-response-declaration',
  'qti-outcome-declaration',
  'qti-template-declaration',
]);

/** How a new variable gets its value, in the words of the dialog. Each kind is only a start formula. */
export type VariableKind =
  | { kind: 'integer'; min: number; max: number; step: number }
  | { kind: 'decimal'; min: number; max: number; decimals: number }
  | { kind: 'words'; words: readonly string[] }
  | { kind: 'formula'; text: string };

export type NameProblem = 'empty' | 'invalid' | 'taken' | 'reserved';
export type KindProblem =
  'range' | 'step' | 'decimals' | 'noWords' | 'emptyFormula' | 'formula' | 'formulaType';

export interface TemplateVariable {
  id: string;
  baseType: string;
  cardinality: string;
  /** The top-level `qti-set-template-value` that gives the variable its value, when there is one. */
  rule: XmlElement | null;
  /** The value of that rule in formula notation (`RANDBETWEEN(min: 2, max: 9)`). */
  formula: string;
  /** What the rule is, when it is one of the forms the dialog makes; `null` for anything else. */
  kind: VariableKind | null;
  /** Number of `qti-printed-variable` in the item that show this variable. */
  uses: number;
}

const copyRoot = (item: ItemDocument): { item: ItemDocument; root: XmlElement } => {
  const root = { ...item.root, children: [...item.root.children] };
  return { item: { ...item, root }, root };
};

export const templateProcessingOf = (root: XmlElement): XmlElement | undefined =>
  elementsOf(root).find((c) => c.name === 'qti-template-processing');

/** The template processing of the item, made at its place in the XSD order when there is none. */
/** The template processing of a copied root, itself copied so it can be changed; made when absent. */
export function ownTemplateProcessing(root: XmlElement): XmlElement {
  const found = templateProcessingOf(root);
  if (found) {
    const copy = { ...found, children: [...found.children] };
    root.children[root.children.indexOf(found)] = copy;
    return copy;
  }
  // After the declarations and before everything else (ASI 3.0.1 XSD, order of `qti-assessment-item`).
  const tp = qel('qti-template-processing');
  let at = 0;
  root.children.forEach((c, i) => {
    if (c.kind === 'element' && DECLARATIONS.has(c.name)) at = i + 1;
  });
  root.children.splice(at, 0, tp);
  return tp;
}

const allIdentifiers = (root: XmlElement): Set<string> =>
  new Set(readDeclarations(root).map((d) => d.id));

/** `a`, `b`, … `z`, then `a2`, `b2`, …: the first name no declaration of the item uses. */
export function suggestName(root: XmlElement): string {
  const taken = allIdentifiers(root);
  for (let round = 1; round < 100; round += 1) {
    for (let i = 0; i < 26; i += 1) {
      const name = String.fromCharCode(97 + i) + (round === 1 ? '' : String(round));
      if (!taken.has(name)) return name;
    }
  }
  return `v${String(taken.size + 1)}`;
}

/** DECL-01: an identifier is unique among all declarations of the item, and not a built-in name. */
export function checkName(root: XmlElement, name: string): NameProblem | null {
  const n = name.trim();
  if (n === '') return 'empty';
  if (!isNCName(n) || /^(true|false|null)$/i.test(n)) return 'invalid';
  if ((RESERVED as readonly string[]).includes(n)) return 'reserved';
  if (allIdentifiers(root).has(n)) return 'taken';
  return null;
}

const base = (type: string, value: string): XmlElement =>
  qel('qti-base-value', { 'base-type': type }, [textNode(value)]);

const num = (n: number): string => (Number.isInteger(n) ? String(n) : String(n));
const float = (n: number): string => (Number.isInteger(n) ? `${String(n)}.0` : String(n));

export interface StartValue {
  expression: XmlElement;
  baseType: string;
  cardinality: string;
}

/**
 * The expression a kind stands for, with the type the variable gets. `problem` says why a kind
 * cannot be written; for a formula `message` is the sentence of the parser or the type checker.
 */
export function startValue(
  root: XmlElement,
  kind: VariableKind,
  tr?: Tr,
): StartValue | { problem: KindProblem; message?: string } {
  switch (kind.kind) {
    case 'integer': {
      const { min, max, step } = kind;
      if (![min, max].every(Number.isInteger) || min > max) return { problem: 'range' };
      if (!Number.isInteger(step) || step < 1) return { problem: 'step' };
      return {
        expression: qel('qti-random-integer', {
          min: num(min),
          max: num(max),
          ...(step === 1 ? {} : { step: num(step) }),
        }),
        baseType: 'integer',
        cardinality: 'single',
      };
    }
    case 'decimal': {
      const { min, max, decimals } = kind;
      if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) return { problem: 'range' };
      if (!Number.isInteger(decimals) || decimals < 1 || decimals > 10)
        return { problem: 'decimals' };
      return {
        expression: qel(
          'qti-round-to',
          { 'rounding-mode': 'decimalPlaces', figures: String(decimals) },
          [qel('qti-random-float', { min: float(min), max: float(max) })],
        ),
        baseType: 'float',
        cardinality: 'single',
      };
    }
    case 'words': {
      const words = kind.words.map((w) => w.trim()).filter((w) => w !== '');
      if (words.length === 0) return { problem: 'noWords' };
      return {
        expression: qel('qti-random', {}, [
          qel(
            'qti-multiple',
            {},
            words.map((w) => base('string', w)),
          ),
        ]),
        baseType: 'string',
        cardinality: 'single',
      };
    }
    case 'formula': {
      if (kind.text.trim() === '') return { problem: 'emptyFormula' };
      let expr: Expr;
      try {
        expr = parseFormula(kind.text.replace(/^\s*=/, ''), false, tr);
      } catch (e) {
        if (e instanceof FormulaError) return { problem: 'formula', message: e.message };
        throw e;
      }
      const errs: ExprProblem[] = [];
      const type: ExprType = checkExpr(expr, envOf(root, tr), errs, tr);
      const error = errs.find((p) => p.sev !== 'warning');
      if (error) return { problem: 'formula', message: error.msg };
      const baseType = type.b === 'num' ? 'float' : type.b;
      if (type.b === 'any' || type.c === 'any' || type.c === 'record')
        return { problem: 'formulaType' };
      return { expression: exprToXml(expr), baseType, cardinality: type.c };
    }
  }
}

const attrNumber = (el: XmlElement, name: string, fallback?: number): number | null => {
  const raw = el.attributes[name];
  if (raw === undefined) return fallback ?? null;
  const n = Number(raw);
  return raw.trim() !== '' && Number.isFinite(n) ? n : null;
};

/** The kind of a start expression, when it is exactly one of the forms {@link startValue} writes. */
export function variableKindOf(expression: XmlElement): VariableKind | null {
  const kids = elementsOf(expression);
  if (expression.name === 'qti-random-integer' && kids.length === 0) {
    const min = attrNumber(expression, 'min');
    const max = attrNumber(expression, 'max');
    const step = attrNumber(expression, 'step', 1);
    return min === null || max === null || step === null
      ? null
      : { kind: 'integer', min, max, step };
  }
  const inner = kids[0];
  if (
    expression.name === 'qti-round-to' &&
    expression.attributes['rounding-mode'] === 'decimalPlaces' &&
    kids.length === 1 &&
    inner?.name === 'qti-random-float'
  ) {
    const min = attrNumber(inner, 'min', 0);
    const max = attrNumber(inner, 'max');
    const decimals = attrNumber(expression, 'figures');
    return min === null || max === null || decimals === null
      ? null
      : { kind: 'decimal', min, max, decimals };
  }
  if (expression.name === 'qti-random' && kids.length === 1 && inner?.name === 'qti-multiple') {
    const values = elementsOf(inner);
    if (
      values.length > 0 &&
      values.every((v) => v.name === 'qti-base-value' && v.attributes['base-type'] === 'string')
    )
      return {
        kind: 'words',
        words: values.map((v) =>
          v.children.map((c) => (c.kind === 'text' ? c.value : '')).join(''),
        ),
      };
  }
  return null;
}

const printedCount = (root: XmlElement, id: string): number =>
  descendants(root).filter(
    (e) => e.name === 'qti-printed-variable' && e.attributes['identifier'] === id,
  ).length;

/** Every template variable of the item, in the order of the declarations. */
export function templateVariables(root: XmlElement): TemplateVariable[] {
  const tp = templateProcessingOf(root);
  const rules = tp ? elementsOf(tp).filter((r) => r.name === 'qti-set-template-value') : [];
  return readDeclarations(root)
    .filter((d) => d.kind === 'template')
    .map((d) => {
      const rule = rules.find((r) => r.attributes['identifier'] === d.id) ?? null;
      const expression = rule ? elementsOf(rule)[0] : undefined;
      let formula = '';
      if (expression) {
        try {
          formula = printFormula(exprFromXml(expression));
        } catch {
          formula = '';
        }
      }
      return {
        id: d.id,
        baseType: d.baseType ?? '',
        cardinality: d.cardinality,
        rule,
        formula,
        kind: expression ? variableKindOf(expression) : null,
        uses: printedCount(root, d.id),
      };
    });
}

export type AddResult =
  | { ok: true; item: ItemDocument; name: string; baseType: string }
  | { ok: false; name?: NameProblem; kind?: KindProblem; message?: string };

/** A variable ready to go into an item: what its declaration says and its start rule. */
export interface NewVariable {
  id: string;
  baseType: string;
  cardinality: string;
  /** The `qti-set-template-value` that gives it a value. */
  rule: XmlElement;
}

export type BuildResult =
  | { ok: true; variable: NewVariable }
  | { ok: false; name?: NameProblem; kind?: KindProblem; message?: string };

/** Checks the name and the kind and makes the variable, without changing the item. */
export function buildVariable(
  root: XmlElement,
  name: string,
  kind: VariableKind,
  tr?: Tr,
): BuildResult {
  const id = name.trim();
  const nameProblem = checkName(root, id);
  if (nameProblem) return { ok: false, name: nameProblem };
  const start = startValue(root, kind, tr);
  if ('problem' in start)
    return {
      ok: false,
      kind: start.problem,
      ...(start.message === undefined ? {} : { message: start.message }),
    };
  return {
    ok: true,
    variable: {
      id,
      baseType: start.baseType,
      cardinality: start.cardinality,
      rule: qel('qti-set-template-value', { identifier: id }, [start.expression]),
    },
  };
}

/**
 * Puts a variable into the item: its declaration and its rule. The rule comes after the last
 * top-level `qti-set-template-value`, so a variable can use the ones before it and conditions,
 * constraints and correct answers that follow can use the new one. `null` when the name is taken.
 */
export function insertVariable(item: ItemDocument, variable: NewVariable): ItemDocument | null {
  if (checkName(item.root, variable.id)) return null;
  const { item: next, root } = copyRoot(item);
  writeDeclaration(root, {
    kind: 'template',
    id: variable.id,
    baseType: variable.baseType,
    cardinality: variable.cardinality,
    defaultValues: null,
  });
  const tp = ownTemplateProcessing(root);
  let at = 0;
  tp.children.forEach((c, i) => {
    if (c.kind === 'element' && c.name === 'qti-set-template-value') at = i + 1;
  });
  tp.children.splice(at, 0, variable.rule);
  return next;
}

/** Adds a template variable: its declaration and the rule that gives it a value. */
export function addVariable(
  item: ItemDocument,
  name: string,
  kind: VariableKind,
  tr?: Tr,
): AddResult {
  const built = buildVariable(item.root, name, kind, tr);
  if (!built.ok) return built;
  const next = insertVariable(item, built.variable);
  if (!next) return { ok: false, name: 'taken' };
  return { ok: true, item: next, name: built.variable.id, baseType: built.variable.baseType };
}

/** Whether anything outside its own declaration and start rule still names the variable. */
export function variableInUse(root: XmlElement, id: string): boolean {
  const own = templateVariables(root).find((v) => v.id === id)?.rule;
  const inRule = (e: XmlElement): boolean => own !== null && own !== undefined && isInside(own, e);
  return descendants(root).some((e) => {
    if (e.name === 'qti-template-declaration' || inRule(e)) return false;
    if (e.attributes['identifier'] === id)
      return (
        e.name === 'qti-printed-variable' ||
        e.name === 'qti-variable' ||
        e.name === 'qti-set-template-value' ||
        e.name === 'qti-template-variable'
      );
    if (e.attributes['template-identifier'] === id) return true;
    // A variable in an attribute of an operator (TPL-02): `min="a"`, `pattern="{a}"`.
    return Object.entries(e.attributes).some(
      ([k, v]) => k !== 'identifier' && (v === id || v === `{${id}}`),
    );
  });
}

function isInside(ancestor: XmlElement, el: XmlElement): boolean {
  if (ancestor === el) return true;
  return elementsOf(ancestor).some((c) => isInside(c, el));
}

/**
 * Removes a variable that nothing uses any more: its declaration, its start rule, and the template
 * processing when that leaves it empty. `null` while the variable is still in use.
 */
export function removeVariable(item: ItemDocument, id: string): ItemDocument | null {
  if (variableInUse(item.root, id)) return null;
  const variable = templateVariables(item.root).find((v) => v.id === id);
  if (!variable) return null;
  const { item: next, root } = copyRoot(item);
  const drop = (parent: XmlElement, el: XmlElement): void => {
    const i = parent.children.indexOf(el);
    if (i < 0) return;
    const before = parent.children[i - 1];
    const white = before?.kind === 'text' && /^\s*$/.test(before.value);
    parent.children.splice(white ? i - 1 : i, white ? 2 : 1);
  };
  const decl = elementsOf(root).find(
    (c) => c.name === 'qti-template-declaration' && c.attributes['identifier'] === id,
  );
  if (decl) drop(root, decl);
  const tp = templateProcessingOf(root);
  if (tp && variable.rule) {
    const copy = { ...tp, children: [...tp.children] };
    root.children[root.children.indexOf(tp)] = copy;
    drop(copy, variable.rule);
    if (elementsOf(copy).length === 0) drop(root, copy);
  }
  return next;
}

export interface PrintedOptions {
  /** `format`: a printf pattern (`%.2f`); the dialog writes it for "show it with n decimals". */
  format?: string;
}

/** The `qti-printed-variable` that shows a variable in the text. */
export function printedVariable(id: string, options: PrintedOptions = {}): XmlElement {
  return qel('qti-printed-variable', {
    identifier: id,
    ...(options.format ? { format: options.format } : {}),
  });
}

/**
 * The kind to propose for words the author selected (ADR 0045, "convert"): a whole number becomes a
 * range around it, a decimal a range with as many decimals, anything else the first of a list of
 * words. The author's own value is always inside the proposal.
 */
export function proposeKind(selected: string): VariableKind {
  const text = selected.trim().replace(',', '.');
  if (/^-?\d+$/.test(text)) {
    const n = Number(text);
    if (n >= 2 && n <= 9) return { kind: 'integer', min: 2, max: 9, step: 1 };
    if (n >= 0 && n <= 20) return { kind: 'integer', min: 1 > n ? n : 1, max: 20, step: 1 };
    const span = Math.max(5, Math.round(Math.abs(n) / 2));
    return { kind: 'integer', min: n - span, max: n + span, step: 1 };
  }
  if (/^-?\d*\.\d+$/.test(text)) {
    const n = Number(text);
    const decimals = (text.split('.')[1] ?? '').length;
    const span = Math.max(1, Math.round(Math.abs(n) / 2));
    return {
      kind: 'decimal',
      min: Math.floor(n - span),
      max: Math.ceil(n + span),
      decimals: Math.min(10, Math.max(1, decimals)),
    };
  }
  return { kind: 'words', words: selected.trim() === '' ? [] : [selected.trim()] };
}
