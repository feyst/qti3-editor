import {
  QTI_ASI_NAMESPACE,
  descendants,
  textContent,
  type XmlElement,
  type XmlNode,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import { checkCondition, checkExpr, fits, plainTypeA } from './check';
import type { ExprDecl, ExprEnv, ExprProblem } from './expr';
import type { Branch, Rule } from './ruleTypes';
import { trEn, type Tr } from './texts';
import { elementsOf, fmtNum, qel, textNode } from './xmlUtil';

/**
 * Declarations as the Variables tab and the type checker need them (scoring.md sections 4, 10
 * and 11, ADR 0034 nr. 4). `readDeclarations` reads the declarations that are children of the
 * item; `writeDeclaration` writes one back into the item's `XmlElement`, changing only what
 * differs and leaving unknown attributes and children (correct response, mappings, anything
 * else) as they are.
 */

export type DeclKind = 'context' | 'response' | 'outcome' | 'template';

export const RESERVED = ['completionStatus', 'numAttempts', 'duration', 'QTI_CONTEXT'] as const;
/** The values of `view`, in the order of the enumeration (the UI offers them in this order). */
export const VIEWS = [
  'author',
  'candidate',
  'proctor',
  'scorer',
  'testConstructor',
  'tutor',
] as const;

export interface DeclValue {
  text: string;
  /** Attributes of the `qti-value` (`field-identifier`, `base-type` of a record field). */
  attributes: Record<string, string>;
}

export interface TableEntry {
  source: string;
  target: string;
  /** Only meaningful for an interpolation table: `'false'` when the boundary itself does not count. */
  includeBoundary?: string;
}

export interface DeclTable {
  kind: 'interpolation' | 'match';
  defaultValue?: string;
  entries: TableEntry[];
}

export interface Declaration {
  kind: DeclKind;
  id: string;
  baseType?: string;
  cardinality: string;
  /** `qti-default-value` values; null when there is no `qti-default-value`. */
  defaultValues: DeclValue[] | null;
  defaultInterpretation?: string;
  interpretation?: string;
  longInterpretation?: string;
  normalMinimum?: string;
  normalMaximum?: string;
  masteryValue?: string;
  /** `view` as read (a list); undefined = attribute absent. */
  view?: string[];
  externalScored?: string;
  variableIdentifierRef?: string;
  paramVariable?: boolean;
  mathVariable?: boolean;
  /** Lookup table of an outcome (a match table is read and kept, ADR 0014). */
  table?: DeclTable;
  /** A response has a `qti-mapping` / `qti-area-mapping` (read only). */
  hasMapping?: boolean;
  hasAreaMapping?: boolean;
  /** The element this was read from (set by `readDeclarations` and `writeDeclaration`). */
  element?: XmlElement;
}

const KIND_OF_ELEMENT: Record<string, DeclKind> = {
  'qti-context-declaration': 'context',
  'qti-response-declaration': 'response',
  'qti-outcome-declaration': 'outcome',
  'qti-template-declaration': 'template',
};
const ELEMENT_OF_KIND: Record<DeclKind, string> = {
  context: 'qti-context-declaration',
  response: 'qti-response-declaration',
  outcome: 'qti-outcome-declaration',
  template: 'qti-template-declaration',
};
/** The order of the declarations in the item (XSD sequence). */
const RANK: Record<DeclKind, number> = { context: 0, response: 1, outcome: 2, template: 3 };

const named = (el: XmlElement, name: string): XmlElement | undefined =>
  elementsOf(el).find((c) => c.ns === QTI_ASI_NAMESPACE && c.name === name);

function readValues(holder: XmlElement | undefined): DeclValue[] | null {
  if (!holder) return null;
  return elementsOf(holder)
    .filter((v) => v.ns === QTI_ASI_NAMESPACE && v.name === 'qti-value')
    .map((v) => ({
      text: textContent(v),
      attributes: Object.fromEntries(
        Object.entries(v.attributes).filter((e): e is [string, string] => e[1] !== undefined),
      ),
    }));
}

function readTable(el: XmlElement | undefined): DeclTable | undefined {
  if (!el) return undefined;
  const match = el.name === 'qti-match-table';
  const entry = match ? 'qti-match-table-entry' : 'qti-interpolation-table-entry';
  const defaultValue = el.attributes['default-value'];
  return {
    kind: match ? 'match' : 'interpolation',
    ...(defaultValue === undefined ? {} : { defaultValue }),
    entries: elementsOf(el)
      .filter((e) => e.name === entry)
      .map((e) => {
        const incl = e.attributes['include-boundary'];
        return {
          source: e.attributes['source-value'] ?? '',
          target: e.attributes['target-value'] ?? '',
          ...(incl === undefined ? {} : { includeBoundary: incl }),
        };
      }),
  };
}

function readOne(el: XmlElement, kind: DeclKind): Declaration {
  const at = el.attributes;
  const dv = named(el, 'qti-default-value');
  const view = at['view']?.split(/\s+/).filter(Boolean);
  const d: Declaration = {
    kind,
    id: at['identifier'] ?? '',
    cardinality: at['cardinality'] ?? 'single',
    defaultValues: readValues(dv),
    element: el,
  };
  const set = <K extends keyof Declaration>(k: K, v: Declaration[K] | undefined): void => {
    if (v !== undefined) d[k] = v;
  };
  set('baseType', at['base-type']);
  set('defaultInterpretation', dv?.attributes['interpretation']);
  set('interpretation', at['interpretation']);
  set('longInterpretation', at['long-interpretation']);
  set('normalMinimum', at['normal-minimum']);
  set('normalMaximum', at['normal-maximum']);
  set('masteryValue', at['mastery-value']);
  set('view', view?.length ? view : undefined);
  set('externalScored', at['external-scored']);
  set('variableIdentifierRef', at['variable-identifier-ref']);
  if (at['param-variable'] !== undefined)
    d.paramVariable = parseXsBoolean(at['param-variable']) === true;
  if (at['math-variable'] !== undefined)
    d.mathVariable = parseXsBoolean(at['math-variable']) === true;
  const table = readTable(named(el, 'qti-interpolation-table') ?? named(el, 'qti-match-table'));
  if (table) d.table = table;
  if (kind === 'response') {
    if (named(el, 'qti-mapping')) d.hasMapping = true;
    if (named(el, 'qti-area-mapping')) d.hasAreaMapping = true;
  }
  return d;
}

/** The context, response, outcome and template declarations of an item, in document order. */
export function readDeclarations(root: XmlElement): Declaration[] {
  const out: Declaration[] = [];
  for (const el of elementsOf(root)) {
    const kind = el.ns === QTI_ASI_NAMESPACE ? KIND_OF_ELEMENT[el.name] : undefined;
    if (kind) out.push(readOne(el, kind));
  }
  return out;
}

// ---- writing ---------------------------------------------------------------------------------------

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function setAttr(el: XmlElement, name: string, value: string | undefined): void {
  if (value === undefined || value === '') Reflect.deleteProperty(el.attributes, name);
  else el.attributes[name] = value;
}

function valuesElement(
  values: readonly DeclValue[],
  interpretation: string | undefined,
): XmlElement {
  return qel(
    'qti-default-value',
    { interpretation: interpretation || undefined },
    values.map((v) => qel('qti-value', v.attributes, v.text === '' ? [] : [textNode(v.text)])),
  );
}

function tableElement(t: DeclTable): XmlElement {
  const match = t.kind === 'match';
  return qel(
    match ? 'qti-match-table' : 'qti-interpolation-table',
    { 'default-value': t.defaultValue },
    t.entries.map((e) =>
      match
        ? qel('qti-match-table-entry', { 'source-value': e.source, 'target-value': e.target })
        : qel('qti-interpolation-table-entry', {
            'source-value': e.source,
            'include-boundary': e.includeBoundary,
            'target-value': e.target,
          }),
    ),
  );
}

/** Index of the element in `children` that `el` is, or -1. */
const indexOfEl = (root: XmlElement, el: XmlElement | undefined): number =>
  el ? root.children.indexOf(el) : -1;

/** Where a new declaration of `kind` goes: after the last declaration of the same or an earlier kind. */
function insertionIndex(root: XmlElement, kind: DeclKind): number {
  let at = -1;
  root.children.forEach((c, i) => {
    const k =
      c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE ? KIND_OF_ELEMENT[c.name] : undefined;
    if (k && RANK[k] <= RANK[kind]) at = i;
  });
  return at + 1;
}

/** Whitespace text that precedes the first element child, to copy the layout of the file. */
function indentOf(root: XmlElement): string | undefined {
  for (let i = 1; i < root.children.length; i++) {
    const c = root.children[i];
    const prev = root.children[i - 1];
    if (c?.kind === 'element' && prev?.kind === 'text' && prev.value.trim() === '')
      return prev.value;
  }
  return undefined;
}

function putChild(el: XmlElement, name: string, next: XmlElement | null, first: boolean): void {
  const old =
    named(el, name) ??
    (name === 'qti-interpolation-table' ? named(el, 'qti-match-table') : undefined);
  const i = indexOfEl(el, old);
  if (i >= 0) {
    if (next) el.children[i] = next;
    else el.children.splice(i, 1);
  } else if (next) {
    if (first) el.children.splice(0, 0, next);
    else el.children.push(next);
  }
}

/**
 * Writes a declaration into the item. An existing one (`decl.element`, else the same kind and
 * identifier) is changed in place: attributes the editor knows are set or removed, the default
 * value and the table are replaced only when they differ from what is there, everything else
 * stays. A new one is inserted at its place in the XSD order. Returns the element and sets
 * `decl.element`.
 */
export function writeDeclaration(root: XmlElement, decl: Declaration): XmlElement {
  let el = decl.element && root.children.includes(decl.element) ? decl.element : undefined;
  el ??= elementsOf(root).find(
    (c) => c.name === ELEMENT_OF_KIND[decl.kind] && c.attributes['identifier'] === decl.id,
  );
  if (!el) {
    el = qel(ELEMENT_OF_KIND[decl.kind]);
    const at = insertionIndex(root, decl.kind);
    const indent = indentOf(root);
    root.children.splice(at, 0, ...(indent === undefined ? [el] : [textNode(indent), el]));
  }
  setAttr(el, 'identifier', decl.id);
  setAttr(el, 'cardinality', decl.cardinality);
  setAttr(el, 'base-type', decl.cardinality === 'record' ? undefined : decl.baseType);
  setAttr(el, 'interpretation', decl.interpretation);
  setAttr(el, 'long-interpretation', decl.longInterpretation);
  setAttr(el, 'normal-minimum', decl.normalMinimum);
  setAttr(el, 'normal-maximum', decl.normalMaximum);
  setAttr(el, 'mastery-value', decl.masteryValue);
  setAttr(el, 'view', decl.view?.join(' '));
  setAttr(el, 'external-scored', decl.externalScored);
  setAttr(el, 'variable-identifier-ref', decl.variableIdentifierRef);
  setAttr(
    el,
    'param-variable',
    decl.paramVariable === undefined ? undefined : String(decl.paramVariable),
  );
  setAttr(
    el,
    'math-variable',
    decl.mathVariable === undefined ? undefined : String(decl.mathVariable),
  );

  const dv = named(el, 'qti-default-value');
  if (!decl.defaultValues) putChild(el, 'qti-default-value', null, true);
  else if (
    !dv ||
    !same(readValues(dv), decl.defaultValues) ||
    dv.attributes['interpretation'] !== (decl.defaultInterpretation || undefined)
  )
    putChild(
      el,
      'qti-default-value',
      valuesElement(decl.defaultValues, decl.defaultInterpretation),
      true,
    );

  if (decl.kind === 'outcome') {
    const old = named(el, 'qti-interpolation-table') ?? named(el, 'qti-match-table');
    if (!decl.table) putChild(el, 'qti-interpolation-table', null, false);
    else if (!same(readTable(old), decl.table))
      putChild(el, old?.name ?? 'qti-interpolation-table', tableElement(decl.table), false);
  }
  decl.element = el;
  return el;
}

/** Removes the declaration (and the whitespace before it) from the item. */
export function removeDeclaration(root: XmlElement, decl: Declaration): boolean {
  // The element it was read from, if it is still this item's (else: by kind and identifier).
  const el =
    (decl.element && root.children.includes(decl.element) ? decl.element : undefined) ??
    elementsOf(root).find(
      (c) => c.name === ELEMENT_OF_KIND[decl.kind] && c.attributes['identifier'] === decl.id,
    );
  const i = indexOfEl(root, el);
  if (i < 0) return false;
  const prev: XmlNode | undefined = root.children[i - 1];
  const drop = prev?.kind === 'text' && prev.value.trim() === '' ? 2 : 1;
  root.children.splice(i - (drop - 1), drop);
  return true;
}

// ---- MAXSCORE (scoring.md section 11, ADR 0034 nr. 4) -------------------------------------------------

/**
 * Sets MAXSCORE (default value) and `normal-maximum` of SCORE to `value`; an empty value removes the
 * MAXSCORE declaration and the `normal-maximum` of SCORE ("a test cannot scale this item", ADR 0021).
 * Returns false (nothing changed) when `value` is not a number. SCORE is not created.
 */
export function setMaxScore(root: XmlElement, value: string | number | null | undefined): boolean {
  const decls = readDeclarations(root);
  const score = decls.find((d) => d.kind === 'outcome' && d.id === 'SCORE');
  const max = decls.find((d) => d.kind === 'outcome' && d.id === 'MAXSCORE');
  const text = typeof value === 'number' ? fmtNum(value) : (value ?? '').trim();
  if (text === '') {
    if (max) removeDeclaration(root, max);
    if (score) {
      delete score.normalMaximum;
      writeDeclaration(root, score);
    }
    return true;
  }
  if (Number.isNaN(Number(text))) return false;
  const shown = fmtNum(Number(text));
  writeDeclaration(root, {
    ...(max ?? { kind: 'outcome', id: 'MAXSCORE', baseType: 'float', cardinality: 'single' }),
    defaultValues: [{ text: shown, attributes: {} }],
  });
  if (score) writeDeclaration(root, { ...score, normalMaximum: shown });
  return true;
}

/** MAXSCORE as it stands: the default value of the MAXSCORE declaration, if any. */
export function maxScoreOf(root: XmlElement): string | undefined {
  const max = readDeclarations(root).find((d) => d.kind === 'outcome' && d.id === 'MAXSCORE');
  return max?.defaultValues?.[0]?.text;
}

// ---- the checker's view ---------------------------------------------------------------------------

const BUILTIN: ReadonlyArray<readonly [string, ExprDecl]> = [
  ['numAttempts', { kind: 'builtin', b: 'integer', c: 'single' }],
  ['duration', { kind: 'builtin', b: 'duration', c: 'single' }],
  ['completionStatus', { kind: 'builtin', b: 'identifier', c: 'single' }],
  ['QTI_CONTEXT', { kind: 'builtin', b: 'record', c: 'record' }],
];

/** Every variable an expression may name: the built-ins, then the declarations of the item. */
export function declMap(root: XmlElement): Map<string, ExprDecl> {
  const m = new Map<string, ExprDecl>(BUILTIN);
  for (const d of readDeclarations(root)) {
    const e: ExprDecl = {
      kind: d.kind,
      b: d.cardinality === 'record' ? 'record' : (d.baseType ?? ''),
      c: d.cardinality,
    };
    if (d.hasMapping) e.mapping = true;
    if (d.hasAreaMapping) e.area = true;
    if (d.table) e.table = d.table.kind;
    if (d.externalScored) e.externalScored = true;
    m.set(d.id, e);
  }
  return m;
}

const OPTION_ELEMENTS = new Set([
  'qti-simple-choice',
  'qti-inline-choice',
  'qti-hottext',
  'qti-gap-text',
  'qti-gap-img',
  'qti-simple-associable-choice',
  'qti-simple-match-set',
]);

/**
 * The environment of the type checker: `decl` from the declarations, `label` ("question 2", the
 * position of the interaction in the item body) and `optLabel` (the text of an answer option).
 * Without `tr` a response is labelled by its identifier.
 */
export function envOf(root: XmlElement, tr?: Tr): ExprEnv {
  const m = declMap(root);
  const interactions = descendants(root).filter(
    (e) => e.name.endsWith('-interaction') && e.attributes['response-identifier'] !== undefined,
  );
  const number = new Map<string, number>();
  interactions.forEach((e, i) => {
    const id = e.attributes['response-identifier'];
    if (id !== undefined && !number.has(id)) number.set(id, i + 1);
  });
  const options = new Map<string, string>();
  for (const e of descendants(root)) {
    const id = e.attributes['identifier'];
    if (id !== undefined && OPTION_ELEMENTS.has(e.name) && !options.has(id))
      options.set(id, textContent(e).replace(/\s+/g, ' ').trim());
  }
  return {
    decl: (id) => m.get(id),
    label: (id) => {
      const n = number.get(id);
      return m.get(id)?.kind === 'response' && n !== undefined && tr
        ? tr('scoring.say.question', { n })
        : id;
    },
    optLabel: (id) => {
      const t = options.get(id);
      return t ? (tr ?? trEn)('scoring.say.quoted', { text: t }) : id;
    },
  };
}

// ---- problems --------------------------------------------------------------------------------------

const P = 'scoring.problem.';

/** Problems with a declaration: DECL-01, DECL-02, OUT-01, OUTCOME-01, VAL-01 and table warnings. */
export function declProblems(decls: readonly Declaration[], d: Declaration, tr: Tr): ExprProblem[] {
  const p: ExprProblem[] = [];
  const add = (
    rule: string,
    key: string,
    params?: Record<string, string | number>,
    sev?: 'warning',
  ): void => {
    p.push({ rule, msg: tr(`${P}${rule}.${key}`, params), ...(sev ? { sev } : {}) });
  };
  if (!/^[A-Za-z_][\w.-]*$/.test(d.id)) add('DECL-01', 'name');
  if (decls.filter((x) => x.id === d.id).length > 1) add('DECL-01', 'twice', { id: d.id });
  if ((RESERVED as readonly string[]).includes(d.id)) add('DECL-01', 'reserved', { id: d.id });
  const single = d.cardinality === 'single';
  if ((d.id === 'SCORE' || d.id === 'MAXSCORE') && (d.baseType !== 'float' || !single))
    add('OUT-01', 'number', { id: d.id });
  if (d.id === 'PASSED' && (d.baseType !== 'boolean' || !single)) add('OUT-01', 'passed');
  if (d.cardinality === 'record' && d.baseType) add('DECL-02', 'record');
  if (d.cardinality !== 'record' && !d.baseType) add('DECL-02', 'type');
  const { normalMinimum: nmin, normalMaximum: nmax, masteryValue: mv } = d;
  if (nmax !== undefined && Number(nmax) < 0) add('OUTCOME-01', 'negativeMax');
  if (nmin !== undefined && nmax !== undefined && Number(nmin) > Number(nmax))
    add('OUTCOME-01', 'minAboveMax');
  if (
    mv !== undefined &&
    ((nmin !== undefined && Number(mv) < Number(nmin)) ||
      (nmax !== undefined && Number(mv) > Number(nmax)))
  )
    add('OUTCOME-01', 'masteryOutside');
  for (const v of d.defaultValues ?? []) {
    const t = v.text.trim();
    const bad =
      (d.baseType === 'integer' && !/^-?\d+$/.test(t)) ||
      (d.baseType === 'float' && Number.isNaN(Number(t))) ||
      (d.baseType === 'boolean' && !/^(true|false|1|0)$/.test(t));
    if (bad && d.baseType)
      add('VAL-01', 'value', {
        value: v.text,
        type: plainTypeA({ b: d.baseType, c: 'single' }, tr),
      });
  }
  if (d.table?.kind === 'interpolation') {
    const entries = d.table.entries;
    const sources = entries.map((e) => Number(e.source));
    sources.forEach((s, i) => {
      if (
        sources
          .slice(0, i)
          .some(
            (x) =>
              x <= s && !(x === s && parseXsBoolean(entries[i - 1]?.includeBoundary) === false),
          )
      )
        add('TABLE', 'unusedRow', { row: i + 1, from: s }, 'warning');
    });
  }
  return p;
}

/**
 * Problems of a rule in place: RP-02 (what a Set or Look up may set, and with which type) and RP-03
 * (a condition is true or false), plus the expression checks of `checkExpr`. Give the branch for an
 * If / Otherwise if row (an Otherwise has nothing to check).
 */
export function ruleProblems(env: ExprEnv, rule: Rule, tr: Tr, branch?: Branch): ExprProblem[] {
  const errs: ExprProblem[] = [];
  const add = (
    code: string,
    key: string,
    params?: Record<string, string | number>,
    extra: Partial<ExprProblem> = {},
  ): void => {
    errs.push({ rule: code, msg: tr(`${P}${code}.${key}`, params), sev: 'error', ...extra });
  };
  if (branch) {
    if (branch.t === 'else' || !branch.x) return errs;
    checkCondition(branch.x, env, errs, tr); // RP-03 included
    return errs;
  }
  if (rule.t !== 'set' && rule.t !== 'lookup') return errs;
  const d = env.decl(rule.id);
  if (!rule.id) add('RP-02', 'chooseTarget');
  else if (!d) add('RP-02', 'noVariable', { id: rule.id });
  else if (d.kind === 'builtin' && rule.id === 'completionStatus' && rule.t === 'set') {
    /* adaptive items set it (ADR 0029 section 2a) */
  } else if (d.kind !== 'outcome') {
    if (d.kind === 'response') add('RP-02', 'isResponse', { id: rule.id });
    else add('RP-02', `isOther.${d.kind}`, { id: rule.id });
  } else if (d.externalScored) add('RP-02', 'external', { id: rule.id });
  if (!rule.x) return errs;
  const t = checkExpr(rule.x, env, errs, tr);
  if (
    rule.t === 'set' &&
    d &&
    (d.kind === 'outcome' || rule.id === 'completionStatus') &&
    !fits(t, { b: d.b, c: d.c }, true)
  ) {
    const fix =
      t.b === 'integer' && d.b === 'float'
        ? 'TOFLOAT'
        : t.b === 'float' && d.b === 'integer'
          ? 'ROUND'
          : null;
    const params = {
      id: rule.id,
      have: plainTypeA({ b: d.b, c: d.c }, tr),
      got: plainTypeA(t, tr),
      ...(fix ? { fix } : {}),
    };
    add('RP-02', fix ? 'mismatchFix' : 'mismatch', params, { fix });
  }
  if (rule.t === 'lookup' && d && d.kind === 'outcome') {
    if (!d.table) add('RP-02', 'noTable', { id: rule.id });
    else if (
      !['integer', 'float', 'duration', 'any', 'num'].includes(t.b) ||
      (t.c !== 'single' && t.c !== 'any')
    )
      add('RP-02', 'tableNumber', { type: plainTypeA(t, tr) });
    else if (d.table === 'match' && t.b === 'float') add('RP-02', 'matchFloat');
  }
  return errs;
}
