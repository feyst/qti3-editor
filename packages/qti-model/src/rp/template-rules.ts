import { QTI_ASI_NAMESPACE } from '../namespaces';
import type { XmlElement, XmlNode } from '../xml/nodes';
import { readDeclarations, type Declaration, type VariableKind } from './declarations';
import { clone } from './section-score';

/**
 * Support for editing the rules of template processing (ADR 0045, plate 3; spec brief §4). Pure
 * functions on an item or on its `qti-template-processing`; they do not run anything.
 *
 * Spec: info§6.50 (template processing rules; "an expression … may only refer to the values of
 * the template variables"), info§6.50.1 set-template-value, §6.50.4 set-default-value, §6.50.5
 * set-correct-response, §5.130 (SetValue: the value has the base type and cardinality of the
 * variable, no silent conversion), §5.149 template condition, §5.150 template constraint ("may
 * occur anywhere as a child of qti-template-processing. It may not be used as a child of any other
 * element"; the XSD allows it in a branch, the specification does not), §5.156
 * qti-template-processing. TPL-01 and TPL-03 of the rule catalogue are the same checks as a
 * validation rule; the variants and parameters here are those of TPL-01 so one text serves both.
 */

export type TemplateAssignmentRule =
  'qti-set-template-value' | 'qti-set-correct-response' | 'qti-set-default-value';

/** The kinds of variable each assignment rule may target (TPL-01). */
export const TEMPLATE_TARGET_KINDS: Readonly<
  Record<TemplateAssignmentRule, readonly VariableKind[]>
> = {
  'qti-set-template-value': ['template'],
  'qti-set-correct-response': ['response'],
  'qti-set-default-value': ['response', 'outcome'],
};

export interface TemplateTarget {
  readonly identifier: string;
  readonly kind: VariableKind;
  readonly cardinality: Declaration['cardinality'];
  /** Absent for records. */
  readonly baseType?: string;
}

const q = (el: XmlElement, name?: string): XmlElement[] =>
  el.children.filter(
    (c): c is XmlElement =>
      c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE && (name === undefined || c.name === name),
  );

const DECLARATION_ELEMENTS = new Set([
  'qti-response-declaration',
  'qti-outcome-declaration',
  'qti-template-declaration',
  'qti-context-declaration',
]);

/** The declarations of the item in document order. */
function declarationsOf(item: XmlElement): Declaration[] {
  const all = readDeclarations(item, []);
  return q(item)
    .filter((e) => DECLARATION_ELEMENTS.has(e.name))
    .flatMap((e) => {
      const d = all.get(e.attributes['identifier'] ?? '');
      return d ? [d] : [];
    });
}

const asTarget = (d: Declaration): TemplateTarget => ({
  identifier: d.identifier,
  kind: d.kind,
  cardinality: d.cardinality,
  ...(d.baseType === undefined ? {} : { baseType: d.baseType }),
});

/** The variables an assignment rule may target, in document order (info§6.50, TPL-01). */
export function templateTargets(item: XmlElement, rule: TemplateAssignmentRule): TemplateTarget[] {
  const kinds = TEMPLATE_TARGET_KINDS[rule];
  return declarationsOf(item)
    .filter((d) => kinds.includes(d.kind))
    .map(asTarget);
}

/** The variables a formula in template processing may read: the template variables (info§6.50). */
export function templateReadableVariables(item: XmlElement): TemplateTarget[] {
  return templateTargets(item, 'qti-set-template-value');
}

// ---- what a formula reads ----------------------------------------------------------------------

export interface FormulaViolation {
  readonly element: XmlElement;
  /**
   * `variable`: `qti-variable`; `correct` / `default`: `qti-correct` / `qti-default` (the
   * specification is silent on them; advice: do not offer them, keep them when read);
   * `attribute`: a variable named in an attribute such as `min` of `qti-random-integer`.
   */
  readonly kind: 'variable' | 'correct' | 'default' | 'attribute';
  readonly identifier: string;
  /** `template` only for `correct` / `default` (a template variable has no key or default to read). */
  readonly found: 'template' | 'response' | 'outcome' | 'context' | 'builtin' | 'undeclared';
}

const BUILTINS = new Set(['numAttempts', 'duration', 'completionStatus']);
const NUMBER_LITERAL = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;
const VARIABLE_ATTRIBUTES: ReadonlyArray<readonly [string, string]> = [
  ['qti-random-integer', 'min'],
  ['qti-random-integer', 'max'],
  ['qti-random-integer', 'step'],
  ['qti-random-float', 'min'],
  ['qti-random-float', 'max'],
  ['qti-any-n', 'min'],
  ['qti-any-n', 'max'],
  ['qti-equal-rounded', 'figures'],
  ['qti-round-to', 'figures'],
  ['qti-index', 'n'],
  ['qti-repeat', 'number-repeats'],
];

/**
 * The places where a formula in template processing refers to something that is not a template
 * variable (info§6.50: it "must not refer to the value of a response variable or outcome
 * variable. It may only refer to the values of the template variables"). The XSD does not
 * enforce this. Empty for a formula that only reads template variables and constants.
 */
export function templateFormulaViolations(
  item: XmlElement,
  expression: XmlElement,
): FormulaViolation[] {
  const decls = new Map(declarationsOf(item).map((d) => [d.identifier, d]));
  const out: FormulaViolation[] = [];
  const found = (id: string): FormulaViolation['found'] => {
    const d = decls.get(id);
    if (d) return d.kind === 'template' ? 'template' : d.kind;
    if (id === 'QTI_CONTEXT') return 'context';
    return BUILTINS.has(id) ? 'builtin' : 'undeclared';
  };
  const visit = (e: XmlElement): void => {
    const id = e.attributes['identifier'];
    if (e.ns === QTI_ASI_NAMESPACE && id !== undefined) {
      const kind =
        e.name === 'qti-variable'
          ? 'variable'
          : e.name === 'qti-correct'
            ? 'correct'
            : e.name === 'qti-default'
              ? 'default'
              : undefined;
      if (kind) {
        const f = found(id);
        // qti-correct and qti-default read a response or outcome by nature: always reported.
        if (f !== 'template' || kind !== 'variable')
          out.push({
            element: e,
            kind,
            identifier: id,
            found: f,
          });
      }
    }
    for (const [name, attribute] of VARIABLE_ATTRIBUTES) {
      const v =
        e.ns === QTI_ASI_NAMESPACE && e.name === name ? e.attributes[attribute]?.trim() : '';
      if (v === undefined || v === '' || NUMBER_LITERAL.test(v)) continue;
      const f = found(v);
      if ((f as string) !== 'template')
        out.push({ element: e, kind: 'attribute', identifier: v, found: f });
    }
    for (const c of q(e)) visit(c);
  };
  visit(expression);
  return out;
}

// ---- the type of a value against its target -----------------------------------------------------

export interface ValueType {
  /**
   * A QTI base type, or `number` for a written-out number that fits integer and float (a literal
   * the author typed), or `any` / absent for unknown. Neither of the last two gives a problem.
   */
  readonly baseType?: string;
  readonly cardinality?: string;
}

export interface TargetProblem {
  /** The variants of TPL-01. */
  readonly variant: 'undeclared' | 'wrong-kind' | 'type-mismatch';
  readonly params: Readonly<Record<string, string>>;
}

export interface TargetCheck {
  readonly ok: boolean;
  /** The targets the rule allows (for a picker). */
  readonly targets: TemplateTarget[];
  readonly problems: TargetProblem[];
}

/**
 * Checks a target and, when given, the type of the value against it (info§5.130: base type and
 * cardinality of the variable, integer and float are not converted silently; `qti-truncate`,
 * `qti-round` or `qti-integer-to-float` do it). A part of the value type that is unknown never
 * gives a problem. Same variants and parameters as TPL-01.
 */
export function checkTemplateTarget(
  item: XmlElement,
  rule: TemplateAssignmentRule,
  targetId: string,
  value?: ValueType,
): TargetCheck {
  const targets = templateTargets(item, rule);
  const kinds = TEMPLATE_TARGET_KINDS[rule];
  const decl = declarationsOf(item).find((d) => d.identifier === targetId);
  const problems: TargetProblem[] = [];
  if (!decl) {
    problems.push({
      variant: 'undeclared',
      params: { identifier: targetId, expected: kinds.join(' or ') },
    });
  } else if (!kinds.includes(decl.kind)) {
    problems.push({
      variant: 'wrong-kind',
      params: { identifier: targetId, expected: kinds.join(' or '), found: decl.kind },
    });
  } else if (value) {
    const known = value.baseType !== undefined && value.baseType !== 'any';
    const fits =
      value.baseType === 'number'
        ? decl.baseType === 'integer' || decl.baseType === 'float'
        : value.baseType === decl.baseType;
    const baseDiffers = known && decl.baseType !== undefined && !fits;
    const cardDiffers = value.cardinality !== undefined && value.cardinality !== decl.cardinality;
    if (baseDiffers || cardDiffers) {
      problems.push({
        variant: 'type-mismatch',
        params: {
          identifier: targetId,
          expected: `${decl.cardinality} ${decl.baseType ?? '?'}`,
          found: `${value.cardinality ?? '?'} ${value.baseType ?? '?'}`,
        },
      });
    }
  }
  return { ok: problems.length === 0, targets, problems };
}

// ---- where a rule may stand ----------------------------------------------------------------------

const RULES = [
  'qti-set-template-value',
  'qti-set-correct-response',
  'qti-set-default-value',
  'qti-template-condition',
  'qti-template-constraint',
  'qti-exit-template',
] as const;
const BRANCHES = ['qti-template-if', 'qti-template-else-if', 'qti-template-else'] as const;

/**
 * Whether `rule` may be a child of `parent`. Rules go in `qti-template-processing` or a branch of
 * a condition; a `qti-template-constraint` only directly in `qti-template-processing` (info§5.150,
 * stricter than the XSD, TPL-03).
 */
export function templateRuleAllowedIn(rule: string, parent: string): boolean {
  if (!(RULES as readonly string[]).includes(rule)) return false;
  if (parent === 'qti-template-processing') return true;
  if ((BRANCHES as readonly string[]).includes(parent)) return rule !== 'qti-template-constraint';
  return false;
}

/** Path of element-child indices from `qti-template-processing` to a node ([] is the root). */
export type RulePath = readonly number[];

const elementAt = (parent: XmlElement, index: number): XmlElement | undefined => q(parent)[index];

function resolve(root: XmlElement, path: RulePath): XmlElement | undefined {
  let cur: XmlElement | undefined = root;
  for (const i of path) {
    cur = cur ? elementAt(cur, i) : undefined;
  }
  return cur;
}

/** The constraints that stand anywhere but directly in `qti-template-processing` (TPL-03). */
export function nestedTemplateConstraints(processing: XmlElement): RulePath[] {
  const out: number[][] = [];
  const walk = (e: XmlElement, path: number[]): void => {
    q(e).forEach((c, i) => {
      const here = [...path, i];
      if (c.name === 'qti-template-constraint' && path.length > 0) out.push(here);
      walk(c, here);
    });
  };
  walk(processing, []);
  return out;
}

export interface InsertResult {
  readonly processing: XmlElement;
  /** A constraint was moved from a branch to the top level, directly after the outer condition. */
  readonly redirected: boolean;
  /** `false`: nothing was inserted (unknown or unsuitable container, or not a template rule). */
  readonly placed: boolean;
}

/**
 * Inserts `rule` as the `index`-th element child of the container at `path` (default: last).
 * A `qti-template-constraint` aimed at a branch goes instead directly after the outermost
 * condition at the top level (`redirected`). In a branch the first child is the expression of an
 * If or Otherwise if, so a rule never lands in front of it.
 */
export function insertTemplateRule(
  processing: XmlElement,
  path: RulePath,
  rule: XmlElement,
  index?: number,
): InsertResult {
  const unchanged: InsertResult = { processing, redirected: false, placed: false };
  const next = clone(processing);
  let container = resolve(next, path);
  if (!container) return unchanged;
  const owner = container.name;
  if (owner !== 'qti-template-processing' && !(BRANCHES as readonly string[]).includes(owner))
    return unchanged;
  if (!templateRuleAllowedIn(rule.name, 'qti-template-processing')) return unchanged;
  let redirected = false;
  let at = index;
  if (rule.name === 'qti-template-constraint' && container !== next) {
    const outer = elementAt(next, path[0] ?? 0);
    if (!outer) return unchanged;
    container = next;
    at = (path[0] ?? 0) + 1;
    redirected = true;
  }
  const elements = q(container);
  let position = Math.min(Math.max(at ?? elements.length, 0), elements.length);
  if (
    !redirected &&
    (container.name === 'qti-template-if' || container.name === 'qti-template-else-if')
  )
    position = Math.max(position, 1);
  const before = elements[position];
  const children: XmlNode[] = container.children;
  const where = before ? children.indexOf(before) : children.length;
  children.splice(where, 0, clone(rule));
  return { processing: next, redirected, placed: true };
}

// ---- the author's duty before a constraint --------------------------------------------------------

export interface MissingDefault {
  readonly identifier: string;
  /** Position of the constraint among the top-level rules. */
  readonly constraintIndex: number;
}

/**
 * Template variables that a rule sets before a top-level constraint and that have no
 * `qti-default-value`: "It is the responsibility of the author to provide default values for any
 * variables assigned under a qti-template-constraint" (info§5.150). After the maximum number of
 * attempts those variables fall back to their declared default, which would then be NULL.
 */
export function constraintVariablesWithoutDefault(
  processing: XmlElement,
  item: XmlElement,
): MissingDefault[] {
  const noDefault = new Set(
    q(item, 'qti-template-declaration')
      .filter((d) => q(d, 'qti-default-value').length === 0)
      .map((d) => d.attributes['identifier'] ?? ''),
  );
  const assigned: string[] = [];
  const out: MissingDefault[] = [];
  const collect = (e: XmlElement): void => {
    for (const c of q(e)) {
      if (c.name === 'qti-set-template-value') {
        const id = c.attributes['identifier'];
        if (id !== undefined && !assigned.includes(id)) assigned.push(id);
      } else collect(c);
    }
  };
  q(processing).forEach((rule, index) => {
    if (rule.name === 'qti-template-constraint') {
      for (const id of assigned)
        if (noDefault.has(id)) out.push({ identifier: id, constraintIndex: index });
    } else if (rule.name === 'qti-set-template-value') {
      const id = rule.attributes['identifier'];
      if (id !== undefined && !assigned.includes(id)) assigned.push(id);
    } else collect(rule);
  });
  return out;
}
