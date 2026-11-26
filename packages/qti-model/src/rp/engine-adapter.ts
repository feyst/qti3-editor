/**
 * JSON encoding of values and an engine object with the shape the conformance harness expects
 * (`RpEngine` of `@qti3-editor/conformance`, wired there: ADR 0017). The types are declared
 * structurally here so that qti-model never imports the harness.
 *
 * Encoding: `null` is NULL; floats and durations may be `"INF"`, `"-INF"`, `"NaN"` strings.
 */
import { parseItem } from '../item';
import { runResponseProcessing } from './processing';
import type { BaseType, Value } from './value';

export type JsonScalar =
  boolean | number | string | readonly [number, number] | readonly [string, string];
export type JsonValue =
  | null
  | { readonly cardinality: 'single'; readonly baseType: BaseType; readonly value: JsonScalar }
  | {
      readonly cardinality: 'multiple' | 'ordered';
      readonly baseType: BaseType;
      readonly value: readonly JsonScalar[];
    }
  | {
      readonly cardinality: 'record';
      readonly value: Readonly<
        Record<string, { readonly baseType: BaseType; readonly value: JsonScalar }>
      >;
    };

const SPECIAL: Readonly<Record<string, number>> = { INF: Infinity, '-INF': -Infinity, NaN: NaN };
const isNum = (t: string): boolean => t === 'float' || t === 'duration';

const dec = (t: string, v: JsonScalar): JsonScalar =>
  isNum(t) && typeof v === 'string' && v in SPECIAL ? (SPECIAL[v] as number) : v;
const enc = (t: string, v: JsonScalar): JsonScalar => {
  if (isNum(t) && typeof v === 'number') {
    if (v === Infinity) return 'INF';
    if (v === -Infinity) return '-INF';
    if (Number.isNaN(v)) return 'NaN';
  }
  return v;
};

/** JSON value -> engine value. */
export function decodeValue(v: JsonValue): Value {
  if (v === null) return null;
  if (v.cardinality === 'record') {
    return {
      cardinality: 'record',
      value: Object.fromEntries(
        Object.entries(v.value).map(([k, f]) => [
          k,
          { baseType: f.baseType, value: dec(f.baseType, f.value) },
        ]),
      ),
    };
  }
  if (v.cardinality === 'single') return { ...v, value: dec(v.baseType, v.value) };
  return { ...v, value: v.value.map((x) => dec(v.baseType, x)) };
}

/** Engine value -> JSON value. */
export function encodeValue(v: Value): JsonValue {
  if (v === null) return null;
  if (v.cardinality === 'record') {
    return {
      cardinality: 'record',
      value: Object.fromEntries(
        Object.entries(v.value).map(([k, f]) => [
          k,
          { baseType: f.baseType, value: enc(f.baseType, f.value) },
        ]),
      ),
    };
  }
  if (v.cardinality === 'single') return { ...v, value: enc(v.baseType, v.value) };
  return { ...v, value: v.value.map((x) => enc(v.baseType, x)) };
}

export interface RpEngineInputLike {
  readonly itemXml: string;
  readonly responses: Readonly<Record<string, JsonValue>>;
  readonly templateValues: Readonly<Record<string, JsonValue>>;
  readonly resolveTemplate: (uri: string) => string;
}

const decodeAll = (r: Readonly<Record<string, JsonValue>>): Record<string, Value> =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k, decodeValue(v)]));

/** Structurally an `RpEngine` of the conformance harness. */
export const rpEngine = {
  name: '@qti3-editor/qti-model',
  runResponseProcessing(input: RpEngineInputLike): { outcomes: Record<string, JsonValue> } {
    const result = runResponseProcessing(parseItem(input.itemXml).root, {
      responses: decodeAll(input.responses),
      templateValues: decodeAll(input.templateValues),
      resolveTemplate: input.resolveTemplate,
    });
    return {
      outcomes: Object.fromEntries(
        Object.entries(result.outcomes).map(([k, v]) => [k, encodeValue(v)]),
      ),
    };
  },
};
