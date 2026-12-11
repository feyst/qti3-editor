/**
 * Static typing of the QTI expression language (info §2.11, "Expressions"). Every expression has
 * a base type and a cardinality; either can be unknown (a variable that is not declared, a
 * `qti-null`, a custom operator), and an unknown type never causes a problem: the rules only
 * report what is certain.
 */
import { attr, createContext, isQ, kids } from './context';
import type { RuleContext } from './types';
import type { XmlDocument, XmlElement } from '../xml/nodes';

export interface Ty {
  readonly base?: string;
  readonly card?: string;
}

export const NUMERIC = ['integer', 'float'] as const;

/** The 64 expressions of content set set-11 (the response/outcome/template expression language). */
export const EXPRESSION_NAMES: ReadonlySet<string> = new Set([
  'qti-variable',
  'qti-correct',
  'qti-default',
  'qti-base-value',
  'qti-null',
  'qti-math-constant',
  'qti-random-integer',
  'qti-random-float',
  'qti-map-response',
  'qti-map-response-point',
  'qti-and',
  'qti-or',
  'qti-not',
  'qti-any-n',
  'qti-match',
  'qti-equal',
  'qti-equal-rounded',
  'qti-lt',
  'qti-lte',
  'qti-gt',
  'qti-gte',
  'qti-duration-lt',
  'qti-duration-gte',
  'qti-string-match',
  'qti-substring',
  'qti-pattern-match',
  'qti-is-null',
  'qti-inside',
  'qti-sum',
  'qti-product',
  'qti-subtract',
  'qti-divide',
  'qti-power',
  'qti-integer-divide',
  'qti-integer-modulus',
  'qti-integer-to-float',
  'qti-round',
  'qti-round-to',
  'qti-truncate',
  'qti-min',
  'qti-max',
  'qti-gcd',
  'qti-lcm',
  'qti-math-operator',
  'qti-stats-operator',
  'qti-multiple',
  'qti-ordered',
  'qti-container-size',
  'qti-member',
  'qti-contains',
  'qti-delete',
  'qti-index',
  'qti-random',
  'qti-repeat',
  'qti-field-value',
  'qti-number-correct',
  'qti-number-incorrect',
  'qti-number-presented',
  'qti-number-responded',
  'qti-number-selected',
  'qti-outcome-minimum',
  'qti-outcome-maximum',
  'qti-test-variables',
  'qti-custom-operator',
]);

/** The test-level expressions that only make sense in outcome processing of a test (EXPR-02). */
export const TEST_LEVEL_EXPRESSIONS: readonly string[] = [
  'qti-number-correct',
  'qti-number-incorrect',
  'qti-number-presented',
  'qti-number-responded',
  'qti-number-selected',
  'qti-outcome-minimum',
  'qti-outcome-maximum',
  'qti-test-variables',
];

export function isExpression(el: XmlElement): boolean {
  return isQ(el) && EXPRESSION_NAMES.has(el.name);
}

/** The expression children of an element, in order. */
export function operands(el: XmlElement): XmlElement[] {
  return kids(el).filter(isExpression);
}

const BUILT_IN: Readonly<Record<string, Ty>> = {
  completionStatus: { base: 'identifier', card: 'single' },
  numAttempts: { base: 'integer', card: 'single' },
  duration: { base: 'duration', card: 'single' },
  QTI_CONTEXT: { card: 'record' },
};

const BOOL: Ty = { base: 'boolean', card: 'single' };
const INT: Ty = { base: 'integer', card: 'single' };
const FLOAT: Ty = { base: 'float', card: 'single' };

const CONTAINER = ['multiple', 'ordered'];

/** Describes what an operand position expects, for the message. */
interface Expect {
  readonly base?: readonly string[];
  readonly card?: readonly string[];
}

const exp = (base: readonly string[] | undefined, card: readonly string[] | undefined): Expect => ({
  ...(base ? { base } : {}),
  ...(card ? { card } : {}),
});
const E_BOOL = exp(['boolean'], ['single']);
const E_NUM = exp(NUMERIC, ['single']);
const E_NUM_ANY = exp(NUMERIC, ['single', 'multiple', 'ordered']);
const E_INT = exp(['integer'], ['single']);
const E_INT_ANY = exp(['integer'], ['single', 'multiple', 'ordered']);
const E_STR = exp(['string'], ['single']);
const E_DUR = exp(['duration'], ['single']);

export function describeExpect(e: Expect): string {
  const card = e.card ? e.card.join('/') : 'any cardinality';
  const base = e.base ? e.base.join('/') : 'any type';
  return `${card} ${base}`;
}

export function describeTy(t: Ty): string {
  return `${t.card ?? '?'} ${t.base ?? '?'}`;
}

/** Whether a known type contradicts the expectation (unknown parts never do). */
export function violates(t: Ty, e: Expect): boolean {
  if (e.base && t.base !== undefined && !e.base.includes(t.base)) return true;
  if (e.card && t.card !== undefined && !e.card.includes(t.card)) return true;
  return false;
}

interface OperatorSpec {
  /** Minimum and maximum number of operands (`null` = unbounded). */
  readonly count: readonly [min: number, max: number | null];
  /** Expectation per operand position; the last entry repeats. */
  readonly operand?: readonly Expect[];
  /** Relation between operands, reported as `operand-mismatch`. */
  readonly relation?: 'same-type' | 'member' | 'same-container';
  readonly result: (args: Ty[], el: XmlElement) => Ty;
}

const allInteger = (args: Ty[]): boolean =>
  args.length > 0 && args.every((a) => a.base === 'integer');
const anyUnknownBase = (args: Ty[]): boolean => args.some((a) => a.base === undefined);
const numArrow = (args: Ty[]): Ty =>
  anyUnknownBase(args) ? { card: 'single' } : allInteger(args) ? INT : FLOAT;
const firstBase = (args: Ty[]): string | undefined => args.find((a) => a.base !== undefined)?.base;

const boolOp = (min: number, max: number | null): OperatorSpec => ({
  count: [min, max],
  operand: [E_BOOL],
  result: () => BOOL,
});
const cmp = (operand: Expect): OperatorSpec => ({
  count: [2, 2],
  operand: [operand],
  result: () => BOOL,
});

export const OPERATORS: Readonly<Record<string, OperatorSpec>> = {
  'qti-and': boolOp(1, null),
  'qti-or': boolOp(1, null),
  'qti-not': boolOp(1, 1),
  'qti-any-n': boolOp(1, null),
  'qti-match': { count: [2, 2], relation: 'same-type', result: () => BOOL },
  'qti-equal': cmp(E_NUM),
  'qti-equal-rounded': cmp(E_NUM),
  'qti-lt': cmp(E_NUM),
  'qti-lte': cmp(E_NUM),
  'qti-gt': cmp(E_NUM),
  'qti-gte': cmp(E_NUM),
  'qti-duration-lt': cmp(E_DUR),
  'qti-duration-gte': cmp(E_DUR),
  'qti-string-match': cmp(E_STR),
  'qti-substring': cmp(E_STR),
  'qti-pattern-match': { count: [1, 1], operand: [E_STR], result: () => BOOL },
  'qti-is-null': { count: [1, 1], result: () => BOOL },
  'qti-inside': {
    count: [1, 1],
    operand: [exp(['point'], ['single', 'multiple', 'ordered'])],
    result: () => BOOL,
  },
  'qti-sum': { count: [1, null], operand: [E_NUM_ANY], result: (a) => numArrow(a) },
  'qti-product': { count: [1, null], operand: [E_NUM_ANY], result: (a) => numArrow(a) },
  'qti-subtract': { count: [2, 2], operand: [E_NUM], result: (a) => numArrow(a) },
  'qti-divide': { count: [2, 2], operand: [E_NUM], result: () => FLOAT },
  'qti-power': { count: [2, 2], operand: [E_NUM], result: () => FLOAT },
  'qti-integer-divide': { count: [2, 2], operand: [E_INT], result: () => INT },
  'qti-integer-modulus': { count: [2, 2], operand: [E_INT], result: () => INT },
  'qti-integer-to-float': { count: [1, 1], operand: [E_INT], result: () => FLOAT },
  'qti-round': { count: [1, 1], operand: [E_NUM], result: () => INT },
  'qti-round-to': { count: [1, 1], operand: [E_NUM], result: () => FLOAT },
  'qti-truncate': { count: [1, 1], operand: [E_NUM], result: () => INT },
  'qti-min': { count: [1, null], operand: [E_NUM_ANY], result: (a) => numArrow(a) },
  'qti-max': { count: [1, null], operand: [E_NUM_ANY], result: (a) => numArrow(a) },
  'qti-gcd': { count: [1, null], operand: [E_INT_ANY], result: () => INT },
  'qti-lcm': { count: [1, null], operand: [E_INT_ANY], result: () => INT },
  'qti-math-operator': {
    count: [1, null],
    operand: [E_NUM],
    result: (_a, el) =>
      ['signum', 'floor', 'ceil'].includes(attr(el, 'name') ?? '') ? INT : FLOAT,
  },
  'qti-stats-operator': { count: [1, 1], operand: [exp(NUMERIC, CONTAINER)], result: () => FLOAT },
  'qti-multiple': {
    count: [0, null],
    operand: [exp(undefined, ['single', 'multiple'])],
    relation: 'same-type',
    result: (a) => ({
      card: 'multiple',
      ...(firstBase(a) ? { base: firstBase(a) as string } : {}),
    }),
  },
  'qti-ordered': {
    count: [0, null],
    operand: [exp(undefined, ['single', 'ordered'])],
    relation: 'same-type',
    result: (a) => ({ card: 'ordered', ...(firstBase(a) ? { base: firstBase(a) as string } : {}) }),
  },
  'qti-container-size': {
    count: [1, 1],
    operand: [exp(undefined, CONTAINER)],
    result: () => INT,
  },
  'qti-member': {
    count: [2, 2],
    operand: [exp(undefined, ['single']), exp(undefined, CONTAINER)],
    relation: 'member',
    result: () => BOOL,
  },
  'qti-contains': {
    count: [2, 2],
    operand: [exp(undefined, CONTAINER)],
    relation: 'same-container',
    result: () => BOOL,
  },
  'qti-delete': {
    count: [2, 2],
    operand: [exp(undefined, ['single']), exp(undefined, CONTAINER)],
    relation: 'member',
    result: (a) => ({ ...(a[1] ?? {}) }),
  },
  'qti-index': {
    count: [1, 1],
    operand: [exp(undefined, ['ordered'])],
    result: (a) => ({ card: 'single', ...(a[0]?.base ? { base: a[0].base } : {}) }),
  },
  'qti-random': {
    count: [1, 1],
    operand: [exp(undefined, CONTAINER)],
    result: (a) => ({ card: 'single', ...(a[0]?.base ? { base: a[0].base } : {}) }),
  },
  'qti-repeat': {
    count: [0, null],
    operand: [exp(undefined, ['single', 'ordered'])],
    result: (a) => ({ card: 'ordered', ...(firstBase(a) ? { base: firstBase(a) as string } : {}) }),
  },
  'qti-field-value': {
    count: [1, 1],
    operand: [exp(undefined, ['record'])],
    result: () => ({ card: 'single' }),
  },
};

/** Expressions without operands and their types. */
function leafType(ctx: RuleContext, el: XmlElement): Ty {
  const id = attr(el, 'identifier');
  switch (el.name) {
    case 'qti-variable':
    case 'qti-correct':
    case 'qti-default': {
      if (id === undefined) return {};
      const decl = ctx.variables.find(
        id,
        ...(el.name === 'qti-correct' ? (['response'] as const) : []),
      );
      if (decl) {
        return {
          ...(decl.baseType ? { base: decl.baseType } : {}),
          ...(decl.cardinality ? { card: decl.cardinality } : {}),
        };
      }
      return el.name === 'qti-variable' ? (BUILT_IN[id] ?? {}) : {};
    }
    case 'qti-base-value': {
      const base = attr(el, 'base-type');
      return { card: 'single', ...(base ? { base } : {}) };
    }
    case 'qti-math-constant':
    case 'qti-random-float':
    case 'qti-map-response':
    case 'qti-map-response-point':
      return FLOAT;
    case 'qti-random-integer':
    case 'qti-number-correct':
    case 'qti-number-incorrect':
    case 'qti-number-presented':
    case 'qti-number-responded':
    case 'qti-number-selected':
      return INT;
    case 'qti-outcome-minimum':
    case 'qti-outcome-maximum':
      return { base: 'float', card: 'multiple' };
    case 'qti-test-variables': {
      const base = attr(el, 'base-type');
      return base ? { base } : {};
    }
    default:
      return {};
  }
}

const cache = new WeakMap<RuleContext, WeakMap<XmlElement, Ty>>();

/** Static type of an expression element. */
export function typeOf(ctx: RuleContext, el: XmlElement): Ty {
  let perCtx = cache.get(ctx);
  if (!perCtx) {
    perCtx = new WeakMap();
    cache.set(ctx, perCtx);
  }
  const hit = perCtx.get(el);
  if (hit) return hit;
  const spec = OPERATORS[el.name];
  const t = spec
    ? spec.result(
        operands(el).map((o) => typeOf(ctx, o)),
        el,
      )
    : leafType(ctx, el);
  perCtx.set(el, t);
  return t;
}

export interface OperandProblem {
  readonly variant: 'operand-count' | 'operand-type' | 'operand-mismatch';
  readonly params: Record<string, string | number>;
  /** The operand the problem is about (the operator itself for a wrong count). */
  readonly at: XmlElement;
}

/** Operand count and type problems of one operator (EXPR-01). */
export function operandProblems(ctx: RuleContext, el: XmlElement): OperandProblem[] {
  const spec = OPERATORS[el.name];
  if (!spec || !isQ(el)) return [];
  const out: OperandProblem[] = [];
  const ops = operands(el);
  const [min, max] = spec.count;
  if (ops.length < min || (max !== null && ops.length > max)) {
    out.push({
      variant: 'operand-count',
      params: {
        operator: el.name,
        found: ops.length,
        expected:
          max === null
            ? `${String(min)} or more`
            : min === max
              ? String(min)
              : `${String(min)}-${String(max)}`,
      },
      at: el,
    });
  }
  const types = ops.map((o) => typeOf(ctx, o));
  ops.forEach((o, i) => {
    const e = spec.operand ? (spec.operand[i] ?? spec.operand[spec.operand.length - 1]) : undefined;
    const t = types[i];
    if (e && t && violates(t, e)) {
      out.push({
        variant: 'operand-type',
        params: {
          operator: el.name,
          position: i + 1,
          expected: describeExpect(e),
          found: describeTy(t),
        },
        at: o,
      });
    }
  });
  if (spec.relation && ops.length >= 2 && out.length === 0) {
    const [a, b] = types;
    if (a && b) {
      const baseDiffers = a.base !== undefined && b.base !== undefined && a.base !== b.base;
      const cardDiffers =
        spec.relation === 'same-type' &&
        a.card !== undefined &&
        b.card !== undefined &&
        a.card !== b.card &&
        el.name === 'qti-match';
      const containerDiffers =
        spec.relation === 'same-container' &&
        a.card !== undefined &&
        b.card !== undefined &&
        a.card !== b.card;
      if (baseDiffers || cardDiffers || containerDiffers) {
        out.push({
          variant: 'operand-mismatch',
          params: { operator: el.name, first: describeTy(a), second: describeTy(b) },
          at: el,
        });
      }
    }
    if (spec.relation === 'same-type' && el.name !== 'qti-match' && ops.length > 2) {
      const base = firstBase(types);
      const bad = types.findIndex(
        (t) => t.base !== undefined && base !== undefined && t.base !== base,
      );
      if (bad !== -1) {
        out.push({
          variant: 'operand-mismatch',
          params: { operator: el.name, first: base ?? '?', second: types[bad]?.base ?? '?' },
          at: ops[bad] ?? el,
        });
      }
    }
  }
  return out;
}

/**
 * The static type of an expression, for a caller that has no rule context (a formula editor): the
 * base type and cardinality `expression` gives in the item or test `root`, using the declarations
 * of `root`. A part that is unknown (an undeclared variable, `qti-null`, a custom operator) is left
 * out; an unknown type is never a problem (see the note at the top of this file).
 */
export function expressionType(root: XmlElement, expression: XmlElement): Ty {
  const doc: XmlDocument = { declaration: null, prologue: [], root, epilogue: [] };
  return typeOf(createContext(doc, {}), expression);
}
