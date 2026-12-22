/**
 * The QTI 3 expression language: every expression and operator of info§2.11, implemented from the
 * specification text. Each entry of {@link OPERATORS} records the paragraph it follows
 * (`specRef`, `info§<section>`; the matrix `specRef` of the element is in the comment).
 *
 * Author errors inside an expression (a wrong base type, an undeclared variable) never throw:
 * the expression evaluates to NULL and a message is recorded on the context. Where the text of the
 * specification is silent the behaviour is a field of {@link RpPolicy}.
 */
import { QTI_ASI_NAMESPACE } from '../namespaces';
import { textContent } from '../model';
import type { XmlElement } from '../xml/nodes';
import { report, type RpContext } from './context';
import { QtiProcessingError } from './errors';
import { insideArea } from './geometry';
import { mapResponse, mapResponsePoint } from './mapping';
import { roundTo } from './rounding';
import {
  bool,
  container,
  float,
  int,
  isBaseType,
  isNull,
  isNumericType,
  parseScalar,
  scalarEquals,
  scalars,
  single,
  valueEquals,
  type BaseType,
  type Scalar,
  type Value,
} from './value';

/** Identifier of the first `qti-variable` below `el`: the response a `qti-inside` looks at. */
function firstVariable(el: XmlElement): string | undefined {
  for (const c of el.children) {
    if (c.kind !== 'element') continue;
    if (c.name === 'qti-variable') return c.attributes['identifier'];
    const deeper = firstVariable(c);
    if (deeper !== undefined) return deeper;
  }
  return undefined;
}

export interface Call {
  readonly el: XmlElement;
  readonly ctx: RpContext;
  /** The evaluated sub-expressions, in document order. */
  readonly args: readonly Value[];
}

export interface Operator {
  /** Paragraph of the specification the implementation follows. */
  readonly specRef: string;
  /** Evaluate the sub-expressions lazily (and as often as needed): `qti-repeat`. */
  readonly lazy?: true;
  run(call: Call, evalChildren: () => Value[]): Value;
}

/** The expression elements among the children of `el` (QTI namespace; comments etc. skipped). */
export function expressionChildren(el: XmlElement): XmlElement[] {
  return el.children.filter(
    (c): c is XmlElement => c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE,
  );
}

/** Evaluates an expression element in a context. */
export function evaluate(el: XmlElement, ctx: RpContext): Value {
  const op = el.ns === QTI_ASI_NAMESPACE ? OPERATORS[el.name] : undefined;
  if (!op) {
    report(ctx, 'rp.unknown-expression', { element: el.name });
    ctx.trace?.expression(el, null);
    return null;
  }
  const evalChildren = (): Value[] => expressionChildren(el).map((c) => evaluate(c, ctx));
  try {
    const args = op.lazy ? [] : evalChildren();
    const result = op.run({ el, ctx, args }, evalChildren);
    ctx.trace?.expression(el, result);
    return result;
  } catch (e) {
    if (e instanceof QtiProcessingError) {
      report(ctx, e.code, { ...e.params, element: el.name });
      ctx.trace?.expression(el, null);
      return null;
    }
    throw e;
  }
}

// ---- argument helpers ----------------------------------------------------------------------------

function mismatch(call: Call, expected: string): null {
  report(call.ctx, 'rp.type-mismatch', { element: call.el.name, expected });
  return null;
}

/** A single numeric (integer/float) value as a number; NULL or a type error give `null`. */
function numOf(call: Call, v: Value | undefined): number | null {
  if (v === undefined || v === null) return null;
  if (v.cardinality !== 'single' || !isNumericType(v.baseType))
    return mismatch(call, 'single integer|float');
  return v.value as number;
}

function boolOf(call: Call, v: Value | undefined): boolean | null {
  if (v === undefined || v === null) return null;
  if (v.cardinality !== 'single' || v.baseType !== 'boolean')
    return mismatch(call, 'single boolean');
  return v.value as boolean;
}

function stringOf(call: Call, v: Value | undefined): string | null {
  if (v === undefined || v === null) return null;
  if (v.cardinality !== 'single' || v.baseType !== 'string') return mismatch(call, 'single string');
  // An empty string is NULL (info§2.11.3.34).
  return v.value === '' ? null : (v.value as string);
}

function durationOf(call: Call, v: Value | undefined): number | null {
  if (v === undefined || v === null) return null;
  if (v.cardinality !== 'single' || v.baseType !== 'duration')
    return mismatch(call, 'single duration');
  return v.value as number;
}

/**
 * Numbers of the sub-expressions that may be single, multiple or ordered (info§2.11.3.11-16,40).
 * `null` when any is NULL or not numerical (the spec says NULL in both cases).
 */
function numericPool(call: Call, ints = false): { nums: number[]; allInt: boolean } | null {
  const nums: number[] = [];
  let allInt = true;
  for (const a of call.args) {
    if (a === null) return null;
    if (
      a.cardinality === 'record' ||
      !isNumericType(a.baseType) ||
      (ints && a.baseType !== 'integer')
    ) {
      return mismatch(call, ints ? 'integer' : 'integer|float');
    }
    if (a.baseType !== 'integer') allInt = false;
    for (const s of scalars(a)) nums.push(s as number);
  }
  return nums.length === 0 || nums.some(Number.isNaN) ? null : { nums, allInt };
}

/** An integer or float result, subject to the integer value-set policy. */
function numResult(ctx: RpContext, isInt: boolean, n: number): Value {
  if (Number.isNaN(n)) return null;
  if (!isInt) return float(n);
  const limit = ctx.policy.integerRange === 'int32' ? 2147483648 : Number.MAX_SAFE_INTEGER + 1;
  if (n >= limit || n <= -limit) return null;
  return int(n);
}

const NUM = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

/** `integerOrVariableRef` / `floatOrVariableRef` attributes (info§2.7.2). */
function numberAttr(call: Call, name: string, kind: 'integer' | 'float'): number | null {
  const raw = call.el.attributes[name]?.trim();
  if (raw === undefined || raw === '') return null;
  if (kind === 'integer' ? /^[+-]?\d+$/.test(raw) : NUM.test(raw) || /^[+-]?INF$/.test(raw)) {
    return raw.endsWith('INF') ? (raw.startsWith('-') ? -Infinity : Infinity) : Number(raw);
  }
  const v = call.ctx.values.get(raw);
  if (v === undefined) {
    report(call.ctx, 'rp.undeclared-variable', { identifier: raw, element: call.el.name });
    return null;
  }
  if (v === null) return null;
  if (v.cardinality !== 'single' || !isNumericType(v.baseType))
    return mismatch(call, `variable of base type ${kind}`);
  return v.value as number;
}

/** `stringOrVariableRef` (info§2.7.2): `{identifier}` refers to a variable, else a plain string. */
function stringAttr(call: Call, name: string): string | null {
  const raw = call.el.attributes[name];
  if (raw === undefined) return null;
  const m = /^\{(.+)\}$/.exec(raw);
  const id = m?.[1];
  if (id !== undefined) {
    const v = call.ctx.values.get(id);
    if (v !== undefined) {
      if (v === null) return null;
      if (v.cardinality === 'single' && v.baseType === 'string') return v.value as string;
      return mismatch(call, 'variable of base type string');
    }
  }
  return raw;
}

const cmp = (
  name: string,
  specRef: string,
  test: (a: number, b: number) => boolean,
): [string, Operator] => [
  name,
  {
    specRef,
    run(call) {
      const a = numOf(call, call.args[0]);
      const b = numOf(call, call.args[1]);
      if (a === null || b === null || Number.isNaN(a) || Number.isNaN(b)) return null;
      return bool(test(a, b));
    },
  },
];

/** Three-valued conjunction/disjunction (info§2.11.3.10, 15). */
function logic(all: boolean, specRef: string): Operator {
  return {
    specRef,
    run(call) {
      let sawNull = false;
      for (const a of call.args) {
        const b = boolOf(call, a);
        if (b === null) sawNull = true;
        else if (b !== all) return bool(!all);
      }
      return sawNull ? null : bool(all);
    },
  };
}

function sameContainerType(call: Call, a: Value, b: Value): BaseType | null {
  if (a === null || b === null || a.cardinality === 'record' || b.cardinality === 'record')
    return null;
  if (a.baseType !== b.baseType) return mismatch(call, 'same base type');
  return a.baseType;
}

const gcd2 = (a: number, b: number): number => {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) [x, y] = [y, x % y];
  return x;
};

function containsSequence(
  hay: readonly Scalar[],
  needle: readonly Scalar[],
  bt: BaseType,
  contiguous: boolean,
): boolean {
  if (needle.length === 0) return true;
  if (!contiguous) {
    let i = 0;
    for (const h of hay) if (i < needle.length && scalarEquals(bt, h, needle[i] as Scalar)) i++;
    return i === needle.length;
  }
  for (let s = 0; s + needle.length <= hay.length; s++) {
    if (needle.every((n, k) => scalarEquals(bt, hay[s + k] as Scalar, n))) return true;
  }
  return false;
}

/** Fold a string for case-insensitive comparison (full Unicode case mapping). */
const fold = (s: string): string => s.normalize('NFC').toLowerCase().toUpperCase().toLowerCase();

/**
 * XML Schema regular expression (XSD 1.0 part 2, appendix F) mapped to JavaScript (ADR 0018 nr. 55,
 * 56): the whole string must match, `^` and `$` are ordinary characters, `\i` and `\c` are name
 * characters, character class subtraction `[a-z-[aeiou]]` is supported.
 */
function xsdRegExp(pattern: string): RegExp | null {
  const nameStart = 'A-Za-z_:\\u00C0-\\u02FF\\u0370-\\u1FFF\\u2C00-\\uD7FF';
  const nameChar = `${nameStart}0-9.\\-\\u00B7`;
  let out = '';
  let inClass = 0;
  let classStart = 0;
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern.charAt(i);
    if (c === '\\') {
      const n = pattern.charAt(i + 1);
      i++;
      if (n === 'i') out += inClass ? nameStart : `[${nameStart}]`;
      else if (n === 'c') out += inClass ? nameChar : `[${nameChar}]`;
      else if (n === 'I' && !inClass) out += `[^${nameStart}]`;
      else if (n === 'C' && !inClass) out += `[^${nameChar}]`;
      else out += c + n;
    } else if (inClass) {
      if (c === '[') {
        inClass++;
        out += '[';
      } else if (c === ']') {
        inClass--;
        out += ']';
      } else if (c === '-' && pattern.charAt(i + 1) === '[' && inClass === 1) {
        // [pos-[sub]] becomes [[pos]--[sub]] (the `v` flag wants operands in brackets).
        out = `${out.slice(0, classStart)}[${out.slice(classStart)}]--`;
      } else out += c;
    } else if (c === '[') {
      inClass = 1;
      out += '[';
      classStart = out.length;
    } else if (c === '^' || c === '$') out += `\\${c}`;
    else out += c;
  }
  for (const flags of ['v', 'u']) {
    try {
      return new RegExp(`^(?:${out})$`, flags);
    } catch {
      /* try the next dialect */
    }
  }
  return null;
}

// ---- math operator (info§2.11.3.39) -------------------------------------------------------------

const finiteOrNull = (n: number): Value => (Number.isFinite(n) ? float(n) : null);

/** 1/x with the reciprocal rules: 0 gives NULL, infinite gives 0, NaN gives NULL. */
function reciprocal(x: number): Value {
  if (Number.isNaN(x) || x === 0) return null;
  if (!Number.isFinite(x)) return float(0);
  return finiteOrNull(1 / x);
}

const MATH_FUNCTIONS: Readonly<Record<string, (x: number, y?: number) => Value>> = {
  sin: (x) => finiteOrNull(Math.sin(x)),
  cos: (x) => finiteOrNull(Math.cos(x)),
  tan: (x) => finiteOrNull(Math.tan(x)),
  sec: (x) => reciprocal(Math.cos(x)),
  csc: (x) => reciprocal(Math.sin(x)),
  cot: (x) => reciprocal(Math.tan(x)),
  asin: (x) => finiteOrNull(Math.asin(x)),
  acos: (x) => finiteOrNull(Math.acos(x)),
  atan: (x) => finiteOrNull(Math.atan(x)),
  asec: (x) => finiteOrNull(Math.acos(1 / x)),
  acsc: (x) => finiteOrNull(Math.asin(1 / x)),
  acot: (x) => finiteOrNull(Math.atan(1 / x)),
  sinh: (x) => finiteOrNull(Math.sinh(x)),
  cosh: (x) => finiteOrNull(Math.cosh(x)),
  tanh: (x) => finiteOrNull(Math.tanh(x)),
  sech: (x) => reciprocal(Math.cosh(x)),
  csch: (x) => reciprocal(Math.sinh(x)),
  coth: (x) => reciprocal(Math.tanh(x)),
  log: (x) => finiteOrNull(Math.log10(x)),
  ln: (x) => finiteOrNull(Math.log(x)),
  exp: (x) => finiteOrNull(Math.exp(x)),
  abs: (x) => finiteOrNull(Math.abs(x)),
  signum: (x) => int(Math.sign(x) + 0),
  floor: (x) => int(Math.floor(x)),
  ceil: (x) => int(Math.ceil(x) + 0),
  toDegrees: (x) => finiteOrNull((x * 180) / Math.PI),
  toRadians: (x) => finiteOrNull((x * Math.PI) / 180),
  atan2: (y, x) => (x === undefined ? null : finiteOrNull(Math.atan2(y, x))),
};

// ---- the operators -------------------------------------------------------------------------------

const entries: Array<[string, Operator]> = [
  // ---- general expressions (info§2.11.1) ----
  [
    // info§7.7#Derived_BaseValue
    'qti-base-value',
    {
      specRef: 'info§2.11.1.1',
      run({ el, ctx }) {
        const bt = el.attributes['base-type'];
        if (!isBaseType(bt)) {
          report(ctx, 'rp.invalid-base-type', { element: el.name });
          return null;
        }
        const text = textContent(el);
        if (bt === 'string' && text === '') return null;
        return single(bt, parseScalar(bt, text));
      },
    },
  ],
  [
    // info§7.47#Derived_Variable
    'qti-variable',
    {
      specRef: 'info§2.11.1.2',
      run({ el, ctx }) {
        const id = el.attributes['identifier'] ?? '';
        const own = ctx.values.get(id);
        if (own !== undefined) return own;
        const dot = id.indexOf('.');
        if (dot > 0 && ctx.environment?.itemVariable) {
          const v = ctx.environment.itemVariable(id.slice(0, dot), id.slice(dot + 1));
          if (v !== undefined) {
            const weightId = el.attributes['weight-identifier'];
            if (weightId !== undefined) {
              const w = ctx.environment.weight?.(id.slice(0, dot), weightId);
              if (
                w !== undefined &&
                v !== null &&
                v.cardinality === 'single' &&
                isNumericType(v.baseType)
              ) {
                return float((v.value as number) * w);
              }
            }
            return v;
          }
        }
        report(ctx, 'rp.undeclared-variable', { identifier: id });
        return null;
      },
    },
  ],
  [
    // info§7.12#Derived_Default
    'qti-default',
    {
      specRef: 'info§2.11.1.3',
      run({ el, ctx }) {
        const id = el.attributes['identifier'] ?? '';
        const decl = ctx.declarations.get(id);
        if (!decl) {
          report(ctx, 'rp.undeclared-variable', { identifier: id });
          return null;
        }
        return ctx.defaults.get(id) ?? decl.defaultValue;
      },
    },
  ],
  [
    // info§7.10#Derived_Correct
    'qti-correct',
    {
      specRef: 'info§2.11.1.4',
      run({ el, ctx }) {
        const id = el.attributes['identifier'] ?? '';
        const decl = ctx.declarations.get(id);
        if (!decl) {
          report(ctx, 'rp.undeclared-variable', { identifier: id });
          return null;
        }
        return ctx.correctResponses.get(id) ?? decl.correctResponse;
      },
    },
  ],
  [
    // info§7.22#Derived_MapResponse
    'qti-map-response',
    { specRef: 'info§2.11.1.5', run: ({ el, ctx }) => mapResponse(el, ctx) },
  ],
  [
    // info§7.22#Derived_MapResponse
    'qti-map-response-point',
    { specRef: 'info§2.11.1.6', run: ({ el, ctx }) => mapResponsePoint(el, ctx) },
  ],
  [
    // info§7.24#Derived_MathConstant
    'qti-math-constant',
    {
      specRef: 'info§2.11.1.7',
      run({ el, ctx }) {
        const name = el.attributes['name'];
        if (name === 'pi') return float(Math.PI);
        if (name === 'e') return float(Math.E);
        report(ctx, 'rp.unknown-constant', { name: name ?? '' });
        return null;
      },
    },
  ],
  [
    // info§6.9.19#AbstractAttribute_ExpressionGroup_qti-null
    'qti-null',
    { specRef: 'info§6.9.19', run: () => null },
  ],

  // ---- containers and logic ----
  [
    // info§5.4#Data_AnyN
    'qti-any-n',
    {
      specRef: 'info§2.11.3.1',
      run(call) {
        const min = numberAttr(call, 'min', 'integer');
        const max = numberAttr(call, 'max', 'integer');
        if (min === null || max === null) return null;
        let trues = 0;
        let nulls = 0;
        for (const a of call.args) {
          const b = boolOf(call, a);
          if (b === null) nulls++;
          else if (b) trues++;
        }
        // False when more than n-min are false (trues + nulls < min) or more than max are true;
        // true when it holds whatever the NULLs turn out to be; otherwise NULL.
        if (trues > max || trues + nulls < min) return bool(false);
        if (trues >= min && trues + nulls <= max) return bool(true);
        return null;
      },
    },
  ],
  [
    // info§5.83#Data_Logic0toMany
    'qti-multiple',
    {
      specRef: 'info§2.11.3.8',
      run(call) {
        let bt: BaseType | undefined;
        const out: Scalar[] = [];
        for (const a of call.args) {
          if (a === null) continue;
          if (a.cardinality === 'record' || a.cardinality === 'ordered')
            return mismatch(call, 'single|multiple');
          if (bt !== undefined && bt !== a.baseType) return mismatch(call, 'same base type');
          bt = a.baseType;
          out.push(...scalars(a));
        }
        return bt === undefined ? null : container('multiple', bt, out);
      },
    },
  ],
  [
    // info§5.83#Data_Logic0toMany
    'qti-ordered',
    {
      specRef: 'info§2.11.3.9',
      run(call) {
        let bt: BaseType | undefined;
        const out: Scalar[] = [];
        for (const a of call.args) {
          if (a === null) continue;
          if (a.cardinality === 'record' || a.cardinality === 'multiple')
            return mismatch(call, 'single|ordered');
          if (bt !== undefined && bt !== a.baseType) return mismatch(call, 'same base type');
          bt = a.baseType;
          out.push(...scalars(a));
        }
        return bt === undefined ? null : container('ordered', bt, out);
      },
    },
  ],
  ['qti-and', logic(true, 'info§2.11.3.10')], // info§5.84#Data_Logic1toMany
  ['qti-or', logic(false, 'info§2.11.3.15')],
  [
    // info§5.86#Data_LogicSingle
    'qti-not',
    {
      specRef: 'info§2.11.3.35',
      run(call) {
        const b = boolOf(call, call.args[0]);
        return b === null ? null : bool(!b);
      },
    },
  ],
  [
    // info§5.86#Data_LogicSingle
    'qti-is-null',
    { specRef: 'info§2.11.3.34', run: (call) => bool(isNull(call.args[0] ?? null)) },
  ],
  [
    // info§5.85#Data_LogicPair
    'qti-match',
    {
      specRef: 'info§2.11.3.28',
      run(call) {
        const [a, b] = [call.args[0] ?? null, call.args[1] ?? null];
        if (a === null || b === null) return null;
        if (a.cardinality !== b.cardinality) return mismatch(call, 'same cardinality');
        if (a.cardinality !== 'record' && b.cardinality !== 'record' && a.baseType !== b.baseType) {
          return mismatch(call, 'same base type');
        }
        return bool(valueEquals(a, b));
      },
    },
  ],
  [
    // info§5.85#Data_LogicPair
    'qti-member',
    {
      specRef: 'info§2.11.3.29',
      run(call) {
        const [a, c] = [call.args[0] ?? null, call.args[1] ?? null];
        if (a === null || c === null) return null;
        if (
          a.cardinality !== 'single' ||
          c.cardinality === 'single' ||
          c.cardinality === 'record'
        ) {
          return mismatch(call, 'single, multiple|ordered');
        }
        const bt = sameContainerType(call, a, c);
        if (bt === null) return null;
        return bool(scalars(c).some((x) => scalarEquals(bt, x, a.value)));
      },
    },
  ],
  [
    // info§5.85#Data_LogicPair
    'qti-contains',
    {
      specRef: 'info§2.11.3.17',
      run(call) {
        const [a, b] = [call.args[0] ?? null, call.args[1] ?? null];
        if (a === null || b === null) return null;
        if (
          a.cardinality !== b.cardinality ||
          (a.cardinality !== 'multiple' && a.cardinality !== 'ordered')
        ) {
          return mismatch(call, 'both multiple or both ordered');
        }
        const bt = sameContainerType(call, a, b);
        if (bt === null) return null;
        const hay = scalars(a);
        const needle = scalars(b);
        if (a.cardinality === 'ordered') {
          return bool(
            containsSequence(hay, needle, bt, call.ctx.policy.orderedContains === 'contiguous'),
          );
        }
        const rest = [...hay];
        for (const n of needle) {
          const j = rest.findIndex((h) => scalarEquals(bt, h, n));
          if (j < 0) return bool(false);
          rest.splice(j, 1);
        }
        return bool(true);
      },
    },
  ],
  [
    // info§5.85#Data_LogicPair
    'qti-delete',
    {
      specRef: 'info§2.11.3.18',
      run(call) {
        const [a, c] = [call.args[0] ?? null, call.args[1] ?? null];
        if (a === null || c === null) return null;
        if (
          a.cardinality !== 'single' ||
          c.cardinality === 'single' ||
          c.cardinality === 'record'
        ) {
          return mismatch(call, 'single, multiple|ordered');
        }
        const bt = sameContainerType(call, a, c);
        if (bt === null) return null;
        return container(
          c.cardinality,
          bt,
          scalars(c).filter((x) => !scalarEquals(bt, x, a.value)),
        );
      },
    },
  ],
  [
    // info§5.72#Data_Index
    'qti-index',
    {
      specRef: 'info§2.11.3.6',
      run(call) {
        const c = call.args[0] ?? null;
        if (c === null) return null;
        if (c.cardinality !== 'ordered') return mismatch(call, 'ordered');
        const n = numberAttr(call, 'n', 'integer');
        if (n === null || n < 1 || n > c.value.length) return null;
        return single(c.baseType, c.value[n - 1] as Scalar);
      },
    },
  ],
  [
    // info§5.86#Data_LogicSingle
    'qti-container-size',
    {
      specRef: 'info§2.11.3.32',
      run(call) {
        const c = call.args[0] ?? null;
        if (c === null) return int(0);
        if (c.cardinality !== 'multiple' && c.cardinality !== 'ordered')
          return mismatch(call, 'multiple|ordered');
        return int(c.value.length);
      },
    },
  ],
  [
    // info§5.53#Data_FieldValue
    'qti-field-value',
    {
      specRef: 'info§2.11.3.5',
      run(call) {
        const r = call.args[0] ?? null;
        if (r === null) return null;
        if (r.cardinality !== 'record') return mismatch(call, 'record');
        const id = call.el.attributes['field-identifier'] ?? '';
        const f = Object.hasOwn(r.value, id) ? r.value[id] : undefined;
        return f ? single(f.baseType, f.value) : null;
      },
    },
  ],
  [
    // info§5.86#Data_LogicSingle
    'qti-random',
    {
      specRef: 'info§2.11.3.36',
      run(call) {
        const c = call.args[0] ?? null;
        if (c === null) return null;
        if (c.cardinality !== 'multiple' && c.cardinality !== 'ordered')
          return mismatch(call, 'multiple|ordered');
        const i = Math.min(c.value.length - 1, Math.floor(call.ctx.random() * c.value.length));
        return single(c.baseType, c.value[i] as Scalar);
      },
    },
  ],
  [
    // info§5.113#Data_Repeat
    'qti-repeat',
    {
      specRef: 'info§2.11.3.42',
      lazy: true,
      run(call, evalChildren) {
        const n = numberAttr(call, 'number-repeats', 'integer');
        if (n === null || n < 1) return null;
        let bt: BaseType | undefined;
        const out: Scalar[] = [];
        for (let i = 0; i < n; i++) {
          for (const a of evalChildren()) {
            if (a === null) continue;
            if (a.cardinality !== 'single' && a.cardinality !== 'ordered')
              return mismatch(call, 'single|ordered');
            if (bt !== undefined && bt !== a.baseType) return mismatch(call, 'same base type');
            bt = a.baseType;
            out.push(...scalars(a));
          }
        }
        return bt === undefined ? null : container('ordered', bt, out);
      },
    },
  ],

  // ---- numbers ----
  [
    // info§5.94#Data_NumericLogic1toMany
    'qti-sum',
    {
      specRef: 'info§2.11.3.40',
      run(call) {
        const p = numericPool(call);
        return p
          ? numResult(
              call.ctx,
              p.allInt,
              p.nums.reduce((a, b) => a + b, 0),
            )
          : null;
      },
    },
  ],
  [
    // info§5.84#Data_Logic1toMany
    'qti-product',
    {
      specRef: 'info§2.11.3.16',
      run(call) {
        const p = numericPool(call);
        return p
          ? numResult(
              call.ctx,
              p.allInt,
              p.nums.reduce((a, b) => a * b, 1),
            )
          : null;
      },
    },
  ],
  [
    // info§5.85#Data_LogicPair
    'qti-subtract',
    {
      specRef: 'info§2.11.3.31',
      run(call) {
        const [a, b] = [call.args[0] ?? null, call.args[1] ?? null];
        const x = numOf(call, a);
        const y = numOf(call, b);
        if (x === null || y === null) return null;
        const isInt =
          a?.cardinality === 'single' &&
          b?.cardinality === 'single' &&
          a.baseType === 'integer' &&
          b.baseType === 'integer';
        return numResult(call.ctx, isInt, x - y);
      },
    },
  ],
  [
    // info§5.85#Data_LogicPair
    'qti-divide',
    {
      specRef: 'info§2.11.3.19',
      run(call) {
        const x = numOf(call, call.args[0]);
        const y = numOf(call, call.args[1]);
        if (x === null || y === null || y === 0) return null;
        return finiteOrNull(x / y);
      },
    },
  ],
  [
    // info§5.85#Data_LogicPair
    'qti-integer-divide',
    {
      specRef: 'info§2.11.3.24',
      run(call) {
        const x = intOf(call, call.args[0]);
        const y = intOf(call, call.args[1]);
        if (x === null || y === null || y === 0) return null;
        return numResult(call.ctx, true, Math.floor(x / y));
      },
    },
  ],
  [
    // info§5.85#Data_LogicPair
    'qti-integer-modulus',
    {
      specRef: 'info§2.11.3.25',
      run(call) {
        const x = intOf(call, call.args[0]);
        const y = intOf(call, call.args[1]);
        if (x === null || y === null || y === 0) return null;
        return numResult(call.ctx, true, x - Math.floor(x / y) * y);
      },
    },
  ],
  [
    // info§5.85#Data_LogicPair
    'qti-power',
    {
      specRef: 'info§2.11.3.30',
      run(call) {
        const x = numOf(call, call.args[0]);
        const y = numOf(call, call.args[1]);
        if (x === null || y === null) return null;
        return finiteOrNull(Math.pow(x, y));
      },
    },
  ],
  [
    // info§5.84#Data_Logic1toMany
    'qti-gcd',
    {
      specRef: 'info§2.11.3.11',
      run(call) {
        const p = numericPool(call, true);
        return p ? numResult(call.ctx, true, p.nums.reduce(gcd2, 0)) : null;
      },
    },
  ],
  [
    // info§5.84#Data_Logic1toMany
    'qti-lcm',
    {
      specRef: 'info§2.11.3.12',
      run(call) {
        const p = numericPool(call, true);
        if (!p) return null;
        if (p.nums.some((n) => n === 0)) return numResult(call.ctx, true, 0);
        return numResult(
          call.ctx,
          true,
          p.nums.reduce((a, b) => Math.abs((a / gcd2(a, b)) * b), 1),
        );
      },
    },
  ],
  [
    // info§5.84#Data_Logic1toMany
    'qti-min',
    {
      specRef: 'info§2.11.3.13',
      run(call) {
        const p = numericPool(call);
        if (!p || p.nums.some(Number.isNaN)) return null;
        return numResult(call.ctx, p.allInt, Math.min(...p.nums));
      },
    },
  ],
  [
    // info§5.84#Data_Logic1toMany
    'qti-max',
    {
      specRef: 'info§2.11.3.14',
      run(call) {
        const p = numericPool(call);
        if (!p || p.nums.some(Number.isNaN)) return null;
        return numResult(call.ctx, p.allInt, Math.max(...p.nums));
      },
    },
  ],
  [
    // info§5.86#Data_LogicSingle
    'qti-round',
    {
      specRef: 'info§2.11.3.37',
      run(call) {
        const x = numOf(call, call.args[0]);
        if (x === null || Number.isNaN(x)) return null;
        if (!Number.isFinite(x)) return call.ctx.policy.roundInfinity === 'inf' ? int(x) : null;
        return numResult(call.ctx, true, Math.floor(x + 0.5) + 0);
      },
    },
  ],
  [
    // info§5.86#Data_LogicSingle
    'qti-truncate',
    {
      specRef: 'info§2.11.3.38',
      run(call) {
        const x = numOf(call, call.args[0]);
        if (x === null || Number.isNaN(x)) return null;
        if (!Number.isFinite(x)) return call.ctx.policy.roundInfinity === 'inf' ? int(x) : null;
        return numResult(call.ctx, true, Math.trunc(x) + 0);
      },
    },
  ],
  [
    // info§5.119#Data_RoundTo
    'qti-round-to',
    {
      specRef: 'info§2.11.3.43',
      run(call) {
        const x = numOf(call, call.args[0]);
        const figures = numberAttr(call, 'figures', 'integer');
        if (x === null || figures === null || Number.isNaN(x)) return null;
        const r = roundTo(
          x,
          call.el.attributes['rounding-mode'] === 'decimalPlaces'
            ? 'decimalPlaces'
            : 'significantFigures',
          figures,
        );
        if (r === undefined) {
          report(call.ctx, 'rp.invalid-figures', { figures });
          return null;
        }
        return float(r);
      },
    },
  ],
  [
    // info§5.86#Data_LogicSingle
    'qti-integer-to-float',
    {
      specRef: 'info§2.11.3.33',
      run(call) {
        const a = call.args[0] ?? null;
        if (a === null) return null;
        if (a.cardinality !== 'single' || a.baseType !== 'integer')
          return mismatch(call, 'single integer');
        return float(a.value as number);
      },
    },
  ],
  [
    // info§5.91#Data_MathOperator
    'qti-math-operator',
    {
      specRef: 'info§2.11.3.39',
      run(call) {
        const name = call.el.attributes['name'] ?? '';
        const fn = Object.hasOwn(MATH_FUNCTIONS, name) ? MATH_FUNCTIONS[name] : undefined;
        if (!fn) {
          report(call.ctx, 'rp.unknown-function', { name });
          return null;
        }
        const xs = call.args.map((a) => numOf(call, a));
        const arity = name === 'atan2' ? 2 : 1;
        if (xs.length !== arity) {
          report(call.ctx, 'rp.wrong-argument-count', { name, expected: arity, found: xs.length });
          return null;
        }
        if (xs.some((x) => x === null || Number.isNaN(x))) return null;
        return fn(xs[0] as number, xs[1] ?? undefined);
      },
    },
  ],
  [
    // info§5.136#Data_StatsOperator
    'qti-stats-operator',
    {
      specRef: 'info§2.11.3.44',
      run(call) {
        const c = call.args[0] ?? null;
        if (c === null) return null;
        if (
          (c.cardinality !== 'multiple' && c.cardinality !== 'ordered') ||
          !isNumericType(c.baseType)
        ) {
          return mismatch(call, 'numeric multiple|ordered');
        }
        const xs = c.value as number[];
        const n = xs.length;
        const mean = xs.reduce((a, b) => a + b, 0) / n;
        const ss = xs.reduce((a, b) => a + (b - mean) ** 2, 0);
        switch (call.el.attributes['name']) {
          case 'mean':
            return finiteOrNull(mean);
          case 'popVariance':
            return finiteOrNull(ss / n);
          case 'popSD':
            return finiteOrNull(Math.sqrt(ss / n));
          case 'sampleVariance':
            return n < 2 ? null : finiteOrNull(ss / (n - 1));
          case 'sampleSD':
            return n < 2 ? null : finiteOrNull(Math.sqrt(ss / (n - 1)));
          default:
            report(call.ctx, 'rp.unknown-function', { name: call.el.attributes['name'] ?? '' });
            return null;
        }
      },
    },
  ],

  // ---- comparison ----
  [
    // info§5.46#Data_Equal
    'qti-equal',
    {
      specRef: 'info§2.11.3.3',
      run(call) {
        const x = numOf(call, call.args[0]);
        const y = numOf(call, call.args[1]);
        if (x === null || y === null || Number.isNaN(x) || Number.isNaN(y)) return null;
        const mode = call.el.attributes['tolerance-mode'] ?? 'exact';
        if (mode === 'exact') return bool(x === y);
        const raw = (call.el.attributes['tolerance'] ?? '')
          .trim()
          .split(/[\s,]+/)
          .filter(Boolean);
        const tol = raw.map((t) => {
          if (NUM.test(t)) return Number(t);
          const v = call.ctx.values.get(t);
          return v && v.cardinality === 'single' && isNumericType(v.baseType)
            ? (v.value as number)
            : NaN;
        });
        const t0 = tol[0];
        const t1 = tol[1] ?? t0;
        if (t0 === undefined || Number.isNaN(t0) || t1 === undefined || Number.isNaN(t1)) {
          report(call.ctx, 'rp.missing-tolerance', { mode });
          return null;
        }
        let lo = mode === 'relative' ? x * (1 - t0 / 100) : x - t0;
        let hi = mode === 'relative' ? x * (1 + t1 / 100) : x + t1;
        if (lo > hi) [lo, hi] = [hi, lo];
        const incLo = !['false', '0'].includes(
          call.el.attributes['include-lower-bound']?.trim() ?? '',
        );
        const incHi = !['false', '0'].includes(
          call.el.attributes['include-upper-bound']?.trim() ?? '',
        );
        return bool((incLo ? y >= lo : y > lo) && (incHi ? y <= hi : y < hi));
      },
    },
  ],
  [
    // info§5.47#Data_EqualRounded
    'qti-equal-rounded',
    {
      specRef: 'info§2.11.3.4',
      run(call) {
        const x = numOf(call, call.args[0]);
        const y = numOf(call, call.args[1]);
        const figures = numberAttr(call, 'figures', 'integer');
        if (x === null || y === null || figures === null || Number.isNaN(x) || Number.isNaN(y))
          return null;
        const mode =
          call.el.attributes['rounding-mode'] === 'decimalPlaces'
            ? 'decimalPlaces'
            : 'significantFigures';
        const rx = roundTo(x, mode, figures);
        const ry = roundTo(y, mode, figures);
        if (rx === undefined || ry === undefined) {
          report(call.ctx, 'rp.invalid-figures', { figures });
          return null;
        }
        return bool(rx === ry);
      },
    },
  ],
  cmp('qti-gt', 'info§2.11.3.22', (a, b) => a > b),
  cmp('qti-gte', 'info§2.11.3.23', (a, b) => a >= b),
  cmp('qti-lt', 'info§2.11.3.26', (a, b) => a < b),
  cmp('qti-lte', 'info§2.11.3.27', (a, b) => a <= b),
  [
    // info§5.85#Data_LogicPair
    'qti-duration-lt',
    {
      specRef: 'info§2.11.3.21',
      run(call) {
        const a = durationOf(call, call.args[0]);
        const b = durationOf(call, call.args[1]);
        if (a === null || b === null) return null;
        return bool(a < b - call.ctx.policy.durationWindow);
      },
    },
  ],
  [
    // info§5.85#Data_LogicPair
    'qti-duration-gte',
    {
      specRef: 'info§2.11.3.20',
      run(call) {
        const a = durationOf(call, call.args[0]);
        const b = durationOf(call, call.args[1]);
        if (a === null || b === null) return null;
        return bool(a >= b - call.ctx.policy.durationWindow);
      },
    },
  ],

  // ---- strings ----
  [
    // info§5.138#Data_StringMatch
    'qti-string-match',
    {
      specRef: 'info§2.11.3.45',
      run(call) {
        const a = stringOf(call, call.args[0]);
        const b = stringOf(call, call.args[1]);
        if (a === null || b === null) return null;
        const cs = ['true', '1'].includes(call.el.attributes['case-sensitive']?.trim() ?? '');
        const x = cs ? a : fold(a);
        const y = cs ? b : fold(b);
        // `substring` is deprecated but still in the schema (default false).
        if (['true', '1'].includes(call.el.attributes['substring']?.trim() ?? ''))
          return bool(x.includes(y));
        return bool(x === y);
      },
    },
  ],
  [
    // info§5.139#Data_Substring
    'qti-substring',
    {
      specRef: 'info§2.11.3.46',
      run(call) {
        const a = stringOf(call, call.args[0]);
        const b = stringOf(call, call.args[1]);
        if (a === null || b === null) return null;
        const cs = ['true', '1'].includes(call.el.attributes['case-sensitive']?.trim() ?? '');
        // "true if the first expression is a substring of the second expression"
        return bool((cs ? b : fold(b)).includes(cs ? a : fold(a)));
      },
    },
  ],
  [
    // info§5.104#Data_PatternMatch
    'qti-pattern-match',
    {
      specRef: 'info§2.11.3.41',
      run(call) {
        const s = stringOf(call, call.args[0]);
        if (s === null) return null;
        const pattern = stringAttr(call, 'pattern');
        if (pattern === null) return null;
        const re = xsdRegExp(pattern);
        if (!re) {
          report(call.ctx, 'rp.invalid-pattern', { pattern });
          return null;
        }
        return bool(re.test(s));
      },
    },
  ],

  // ---- geometry ----
  [
    // info§5.75#Data_Inside
    'qti-inside',
    {
      specRef: 'info§2.11.3.7',
      run(call) {
        const p = call.args[0] ?? null;
        if (p === null) return null;
        if (p.cardinality === 'record' || p.baseType !== 'point') return mismatch(call, 'point');
        const shape = call.el.attributes['shape'] ?? 'default';
        const coords = call.el.attributes['coords'] ?? '';
        // Percentages are relative to the image of the interaction the point response belongs to.
        const responseId = firstVariable(call.el);
        const size = responseId === undefined ? undefined : call.ctx.imageSizes.get(responseId);
        const results = scalars(p).map((pt) =>
          insideArea(shape, coords, pt as readonly [number, number], size),
        );
        const found = results.includes(true);
        if (!found && results.includes(undefined)) {
          report(call.ctx, 'rp.coords-percent-no-size', {
            element: 'qti-inside',
            response: responseId ?? '',
            entry: 1,
          });
          return null;
        }
        return bool(found);
      },
    },
  ],

  // ---- random, for template processing ----
  [
    // info§7.34#Derived_RandomInteger
    'qti-random-integer',
    {
      specRef: 'info§7.34',
      run(call) {
        const min =
          call.el.attributes['min'] === undefined ? 0 : numberAttr(call, 'min', 'integer');
        const max = numberAttr(call, 'max', 'integer');
        const step =
          call.el.attributes['step'] === undefined ? 1 : numberAttr(call, 'step', 'integer');
        if (min === null || max === null || step === null || step < 1 || max < min) return null;
        const k = Math.floor((max - min) / step);
        return int(min + step * Math.min(k, Math.floor(call.ctx.random() * (k + 1))));
      },
    },
  ],
  [
    // info§7.33#Derived_RandomFloat
    'qti-random-float',
    {
      specRef: 'info§7.33',
      run(call) {
        const min = call.el.attributes['min'] === undefined ? 0 : numberAttr(call, 'min', 'float');
        const max = numberAttr(call, 'max', 'float');
        if (min === null || max === null || max < min) return null;
        return float(min + call.ctx.random() * (max - min));
      },
    },
  ],

  // ---- extension point ----
  [
    // info§5.37#Data_CustomOperator
    'qti-custom-operator',
    {
      specRef: 'info§2.11.3.2',
      run({ el, ctx }) {
        // The message names the operator by `definition` (info§5.37.2), else by `class`
        // (info§5.37.1); an operator with neither gets a text without a name.
        const cls = el.attributes['class'] ?? '';
        const definition = el.attributes['definition'] ?? '';
        const name = definition || cls;
        if (name === '') report(ctx, 'rp.custom-operator-unnamed');
        else report(ctx, 'rp.custom-operator-unsupported', { class: cls, definition, name });
        return null;
      },
    },
  ],
];

// Expressions that only exist in outcome processing (info§2.11.2) need the test around them.
for (const [name, ref] of [
  ['qti-number-correct', 'info§2.11.2.1'],
  ['qti-number-incorrect', 'info§2.11.2.2'],
  ['qti-number-presented', 'info§2.11.2.3'],
  ['qti-number-responded', 'info§2.11.2.4'],
  ['qti-number-selected', 'info§2.11.2.5'],
  ['qti-outcome-minimum', 'info§2.11.2.6'],
  ['qti-outcome-maximum', 'info§2.11.2.7'],
  ['qti-test-variables', 'info§2.11.2.8'],
] as const) {
  entries.push([
    name,
    {
      specRef: ref,
      run({ el, ctx }) {
        const v = ctx.environment?.evaluate?.(el, ctx);
        if (v === undefined) {
          report(ctx, 'rp.no-test-context', { element: el.name });
          return null;
        }
        return v;
      },
    },
  ]);
}

/** Expression and operator implementations by element name. */
export const OPERATORS: Readonly<Record<string, Operator>> = Object.fromEntries(entries);

/** A single integer as number; used by the integer operators. */
function intOf(call: Call, v: Value | undefined): number | null {
  if (v === undefined || v === null) return null;
  if (v.cardinality !== 'single' || v.baseType !== 'integer')
    return mismatch(call, 'single integer');
  return v.value as number;
}
