import type { RpField, RpScalar, RpValue } from './types';

const DEFAULT_EPSILON = 1e-9;

function parseFloatToken(v: RpScalar): number | null {
  if (typeof v === 'number') return v;
  if (v === 'INF') return Infinity;
  if (v === '-INF') return -Infinity;
  if (v === 'NaN') return NaN;
  return null;
}

function scalarEqual(
  baseType: string,
  a: RpScalar,
  b: RpScalar,
  epsilon: number,
  unorderedPair: boolean,
): boolean {
  if (baseType === 'float' || baseType === 'duration' || baseType === 'integer') {
    const x = parseFloatToken(a);
    const y = parseFloatToken(b);
    if (x === null || y === null) return false;
    if (Number.isNaN(x) || Number.isNaN(y)) return Number.isNaN(x) && Number.isNaN(y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return x === y;
    return baseType === 'integer' ? x === y : Math.abs(x - y) <= epsilon;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const [a0, a1] = a as [RpScalar, RpScalar];
    const [b0, b1] = b as [RpScalar, RpScalar];
    if (baseType === 'point') return a0 === b0 && a1 === b1;
    if (unorderedPair) return (a0 === b0 && a1 === b1) || (a0 === b1 && a1 === b0);
    return a0 === b0 && a1 === b1;
  }
  return a === b;
}

function isEmpty(v: RpValue): boolean {
  if (v === null) return true;
  if (v.cardinality === 'single') return false;
  return (v.cardinality === 'record' ? Object.keys(v.value) : v.value).length === 0;
}

function fieldEqual(a: RpField, b: RpField, epsilon: number): boolean {
  return a.baseType === b.baseType && scalarEqual(a.baseType, a.value, b.value, epsilon, true);
}

/**
 * Compares two QTI values. NULL equals an empty container. `multiple` compares as a multiset,
 * `ordered` in order, `record` by field. `pair` is unordered, `directedPair` ordered. Floats and
 * durations compare within `epsilon`; integers are exact.
 */
export function rpValueEquals(a: RpValue, b: RpValue, epsilon = DEFAULT_EPSILON): boolean {
  if (isEmpty(a) || isEmpty(b)) return isEmpty(a) && isEmpty(b);
  if (a === null || b === null || a.cardinality !== b.cardinality) return false;
  if (a.cardinality === 'record' && b.cardinality === 'record') {
    const ka = Object.keys(a.value).sort();
    const kb = Object.keys(b.value).sort();
    if (ka.join('\u0000') !== kb.join('\u0000')) return false;
    return ka.every((k) => {
      const fa = a.value[k];
      const fb = b.value[k];
      return fa !== undefined && fb !== undefined && fieldEqual(fa, fb, epsilon);
    });
  }
  if (a.cardinality === 'record' || b.cardinality === 'record') return false;
  if (a.baseType !== b.baseType) return false;
  const av: readonly RpScalar[] = a.cardinality === 'single' ? [a.value] : a.value;
  const bv: readonly RpScalar[] = b.cardinality === 'single' ? [b.value] : b.value;
  if (av.length !== bv.length) return false;
  const eq = (x: RpScalar, y: RpScalar): boolean =>
    scalarEqual(a.baseType, x, y, epsilon, a.baseType === 'pair');
  if (a.cardinality === 'ordered') return av.every((x, i) => eq(x, bv[i] as RpScalar));
  const rest = [...bv];
  for (const x of av) {
    const j = rest.findIndex((y) => eq(x, y));
    if (j < 0) return false;
    rest.splice(j, 1);
  }
  return true;
}

/** Compact one-line rendering for failure messages. */
export function formatRpValue(v: RpValue): string {
  return v === null ? 'NULL' : JSON.stringify(v);
}

const BASE_TYPES = new Set([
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
]);

function scalarProblem(baseType: string, v: unknown): string | null {
  switch (baseType) {
    case 'integer':
      return Number.isInteger(v) || v === 'INF' || v === '-INF'
        ? null
        : 'integer must be a JSON integer (or "INF"/"-INF", ADR 0018)';
    case 'float':
    case 'duration':
      return typeof v === 'number' || v === 'INF' || v === '-INF' || v === 'NaN'
        ? null
        : `${baseType} must be a number or "INF"/"-INF"/"NaN"`;
    case 'boolean':
      return typeof v === 'boolean' ? null : 'boolean must be true/false';
    case 'point':
      return Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n))
        ? null
        : 'point must be [x, y] with integers';
    case 'pair':
    case 'directedPair':
      return Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'string')
        ? null
        : `${baseType} must be [idA, idB]`;
    default:
      return typeof v === 'string' ? null : `${baseType} must be a string`;
  }
}

/** Structural check of a JSON-encoded value; returns a problem description or `null`. */
export function rpValueProblem(v: unknown): string | null {
  if (v === null) return null;
  if (typeof v !== 'object') return 'value must be null or an object';
  const o = v as { cardinality?: unknown; baseType?: unknown; value?: unknown };
  if (o.cardinality === 'record') {
    if (typeof o.value !== 'object' || o.value === null || Array.isArray(o.value))
      return 'record value must be an object';
    for (const [k, f] of Object.entries(o.value)) {
      const field = f as { baseType?: unknown; value?: unknown };
      if (typeof field.baseType !== 'string' || !BASE_TYPES.has(field.baseType))
        return `record field ${k}: unknown baseType`;
      const p = scalarProblem(field.baseType, field.value);
      if (p) return `record field ${k}: ${p}`;
    }
    return null;
  }
  if (typeof o.baseType !== 'string' || !BASE_TYPES.has(o.baseType)) return 'unknown baseType';
  if (o.cardinality === 'single') return scalarProblem(o.baseType, o.value);
  if (o.cardinality === 'multiple' || o.cardinality === 'ordered') {
    if (!Array.isArray(o.value)) return `${o.cardinality} value must be an array`;
    for (const x of o.value) {
      const p = scalarProblem(o.baseType, x);
      if (p) return p;
    }
    return null;
  }
  return 'unknown cardinality';
}
