/**
 * QTI values as the expression language sees them (info§2.2 variables, info§8 data types).
 *
 * The encoding is plain JSON-able data: `null` is NULL, scalars are JS values (float and duration
 * may hold `Infinity`/`NaN`), a point is `[x, y]`, a pair `[idA, idB]`, a duration is a number of
 * seconds. Containers never hold containers and are never empty: an empty container is NULL
 * (info§2.11.3.34, "empty containers and empty strings are both treated as NULL"; constructors
 * below normalise).
 */
import { QtiProcessingError } from './errors';

export type BaseType =
  | 'identifier'
  | 'boolean'
  | 'integer'
  | 'float'
  | 'string'
  | 'point'
  | 'pair'
  | 'directedPair'
  | 'duration'
  | 'uri'
  | 'file';

export type Cardinality = 'single' | 'multiple' | 'ordered' | 'record';

export type Scalar =
  boolean | number | string | readonly [number, number] | readonly [string, string];

export interface Field {
  readonly baseType: BaseType;
  readonly value: Scalar;
}

export interface SingleValue {
  readonly cardinality: 'single';
  readonly baseType: BaseType;
  readonly value: Scalar;
}
export interface ContainerValue {
  readonly cardinality: 'multiple' | 'ordered';
  readonly baseType: BaseType;
  readonly value: readonly Scalar[];
}
export interface RecordValue {
  readonly cardinality: 'record';
  readonly value: Readonly<Record<string, Field>>;
}
export type Value = SingleValue | ContainerValue | RecordValue | null;

export const BASE_TYPES: readonly BaseType[] = [
  'identifier',
  'boolean',
  'integer',
  'float',
  'string',
  'point',
  'pair',
  'directedPair',
  'duration',
  'uri',
  'file',
];

export const isBaseType = (s: string | undefined): s is BaseType =>
  s !== undefined && (BASE_TYPES as readonly string[]).includes(s);

export const isNumericType = (t: BaseType): boolean => t === 'integer' || t === 'float';

export function single(baseType: BaseType, value: Scalar): SingleValue {
  return { cardinality: 'single', baseType, value };
}
export const bool = (b: boolean): SingleValue => single('boolean', b);
export const int = (n: number): SingleValue => single('integer', n);
export const float = (n: number): SingleValue => single('float', n);

/** A container value; an empty one is NULL. */
export function container(
  cardinality: 'multiple' | 'ordered',
  baseType: BaseType,
  value: readonly Scalar[],
): Value {
  return value.length === 0 ? null : { cardinality, baseType, value };
}

/** A record value; a record without fields is NULL. */
export function record(fields: Readonly<Record<string, Field>>): Value {
  return Object.keys(fields).length === 0 ? null : { cardinality: 'record', value: fields };
}

/** Whether the value is NULL (NULL itself, an empty container, or the empty string). */
export function isNull(v: Value): v is null {
  if (v === null) return true;
  if (v.cardinality === 'single') return v.baseType === 'string' && v.value === '';
  if (v.cardinality === 'record') return Object.keys(v.value).length === 0;
  return v.value.length === 0;
}

/** The scalars of a single or container value (records and NULL have none). */
export function scalars(v: Value): readonly Scalar[] {
  if (v === null || v.cardinality === 'record') return [];
  return v.cardinality === 'single' ? [v.value] : v.value;
}

export function isPair(s: Scalar): s is readonly [string, string] | readonly [number, number] {
  return Array.isArray(s);
}

/** Equality of two scalars of the same base type (`pair` is unordered, `directedPair` ordered). */
export function scalarEquals(baseType: BaseType, a: Scalar, b: Scalar): boolean {
  if (isPair(a) && isPair(b)) {
    const [a0, a1] = a;
    const [b0, b1] = b;
    if (baseType === 'pair') return (a0 === b0 && a1 === b1) || (a0 === b1 && a1 === b0);
    return a0 === b0 && a1 === b1;
  }
  return a === b;
}

/** Whether two values are the same value (`qti-match`): same cardinality, content equal. */
export function valueEquals(a: Value, b: Value): boolean {
  if (a === null || b === null) return a === b;
  if (a.cardinality !== b.cardinality) return false;
  if (a.cardinality === 'record' && b.cardinality === 'record') {
    const ka = Object.keys(a.value);
    if (ka.length !== Object.keys(b.value).length) return false;
    return ka.every((k) => {
      const fa = a.value[k];
      const fb = b.value[k];
      return (
        fa !== undefined &&
        fb !== undefined &&
        fa.baseType === fb.baseType &&
        scalarEquals(fa.baseType, fa.value, fb.value)
      );
    });
  }
  if (a.cardinality === 'record' || b.cardinality === 'record') return false;
  if (a.baseType !== b.baseType) return false;
  const av = scalars(a);
  const bv = scalars(b);
  if (av.length !== bv.length) return false;
  if (a.cardinality === 'ordered' || a.cardinality === 'single') {
    return av.every((x, i) => scalarEquals(a.baseType, x, bv[i] as Scalar));
  }
  const rest = [...bv];
  for (const x of av) {
    const j = rest.findIndex((y) => scalarEquals(a.baseType, x, y));
    if (j < 0) return false;
    rest.splice(j, 1);
  }
  return true;
}

// ---- lexical forms (info§8, XSD datatypes) -----------------------------------------------------

/** Parses the lexical form of a scalar (the text of a `qti-value`/`qti-base-value`). */
export function parseScalar(baseType: BaseType, text: string): Scalar {
  const t = text.trim();
  const bad = (): never => {
    throw new QtiProcessingError('rp.invalid-value', { baseType, text });
  };
  switch (baseType) {
    case 'integer':
      return /^[+-]?\d+$/.test(t) ? Number(t) : bad();
    case 'float':
    case 'duration':
      if (t === 'INF' || t === '+INF') return Infinity;
      if (t === '-INF') return -Infinity;
      if (t === 'NaN') return NaN;
      return /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t) ? Number(t) : bad();
    case 'boolean':
      return t === 'true' || t === '1' ? true : t === 'false' || t === '0' ? false : bad();
    case 'point': {
      const m = /^([+-]?\d+)\s+([+-]?\d+)$/.exec(t);
      return m ? [Number(m[1]), Number(m[2])] : bad();
    }
    case 'pair':
    case 'directedPair': {
      const m = /^(\S+)\s+(\S+)$/.exec(t);
      return m ? [m[1] ?? '', m[2] ?? ''] : bad();
    }
    case 'string':
      return text;
    default:
      return t;
  }
}

/** Lexical form of a scalar, the inverse of {@link parseScalar}. */
export function formatScalar(baseType: BaseType, v: Scalar): string {
  if (isPair(v)) return `${String(v[0])} ${String(v[1])}`;
  if (typeof v === 'number' && (baseType === 'float' || baseType === 'duration')) {
    if (v === Infinity) return 'INF';
    if (v === -Infinity) return '-INF';
    if (Number.isNaN(v)) return 'NaN';
  }
  return String(v);
}
