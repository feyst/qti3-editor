import { parseItem, rp, runResponseProcessing } from '@qti3-editor/qti-model';
import type { RpEngine, RpValue } from './types';

/**
 * Adapter that runs the RP cases against the engine in `@qti3-editor/qti-model` (ADR 0017: the
 * wiring lives in conformance, qti-model never imports conformance). It only translates between
 * the JSON encoding of the cases and the engine's own values.
 */
type Value = rp.Value;
type Json = NonNullable<RpValue>;

const SPECIAL: Readonly<Record<string, number>> = { INF: Infinity, '-INF': -Infinity, NaN: NaN };
const NUMERIC = new Set(['float', 'duration', 'integer']);

function decodeScalar(baseType: string, v: unknown): never {
  const special = NUMERIC.has(baseType) && typeof v === 'string' ? SPECIAL[v] : undefined;
  return (special ?? v) as never;
}

function decode(v: RpValue): Value {
  if (v === null) return null;
  if (v.cardinality === 'record') {
    return {
      cardinality: 'record',
      value: Object.fromEntries(
        Object.entries(v.value).map(([k, f]) => [
          k,
          { baseType: f.baseType, value: decodeScalar(f.baseType, f.value) },
        ]),
      ),
    };
  }
  if (v.cardinality === 'single') return { ...v, value: decodeScalar(v.baseType, v.value) };
  return { ...v, value: v.value.map((x) => decodeScalar(v.baseType, x)) };
}

function encodeScalar(baseType: string, v: unknown): never {
  if (NUMERIC.has(baseType) && typeof v === 'number') {
    if (v === Infinity) return 'INF' as never;
    if (v === -Infinity) return '-INF' as never;
    if (Number.isNaN(v)) return 'NaN' as never;
  }
  return v as never;
}

function encode(v: Value): RpValue {
  if (v === null) return null;
  if (v.cardinality === 'record') {
    return {
      cardinality: 'record',
      value: Object.fromEntries(
        Object.entries(v.value).map(([k, f]) => [
          k,
          { baseType: f.baseType, value: encodeScalar(f.baseType, f.value) },
        ]),
      ),
    } as Json;
  }
  if (v.cardinality === 'single') return { ...v, value: encodeScalar(v.baseType, v.value) } as Json;
  return { ...v, value: v.value.map((x) => encodeScalar(v.baseType, x)) } as Json;
}

const decodeAll = (r: Readonly<Record<string, RpValue>>): Record<string, Value> =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k, decode(v)]));

export const qtiModelRpEngine: RpEngine = {
  name: '@qti3-editor/qti-model',
  runResponseProcessing(input) {
    const result = runResponseProcessing(parseItem(input.itemXml).root, {
      responses: decodeAll(input.responses),
      templateValues: decodeAll(input.templateValues),
      resolveTemplate: input.resolveTemplate,
    });
    return {
      outcomes: Object.fromEntries(Object.entries(result.outcomes).map(([k, v]) => [k, encode(v)])),
    };
  },
};
