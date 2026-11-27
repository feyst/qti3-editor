/**
 * JSON encoding of values and an engine object with the shape the conformance harness expects
 * (`RpEngine` of `@qti3-editor/conformance`, wired there: ADR 0017). The types are declared
 * structurally here so that qti-model never imports the harness.
 *
 * Encoding: `null` is NULL; floats and durations may be `"INF"`, `"-INF"`, `"NaN"` strings.
 */
import { parseItem } from '../item';
import { parseXml } from '../xml/parse';
import { createItemSession } from './item-session';
import { runOutcomeProcessing, runResponseProcessing, runTemplateProcessing } from './processing';
import { createTestEnvironment, type ItemSession } from './test-environment';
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

/** A seeded generator (mulberry32) with values in [0, 1): repeatable random choices for tests. */
export function seededRandom(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const encodeAll = (r: Readonly<Record<string, Value>>): Record<string, JsonValue> =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k, encodeValue(v)]));

/** Structurally a `TemplateEngine` of the conformance harness. */
export const templateEngine = {
  name: '@qti3-editor/qti-model',
  runTemplateProcessing(input: { readonly itemXml: string; readonly seed: number }): {
    templateValues: Record<string, JsonValue>;
    correctResponses: Record<string, JsonValue>;
    defaultValues: Record<string, JsonValue>;
  } {
    const r = runTemplateProcessing(parseItem(input.itemXml).root, {
      random: seededRandom(input.seed),
    });
    return {
      templateValues: encodeAll(r.templateValues),
      correctResponses: encodeAll(r.correctResponses),
      defaultValues: encodeAll(r.defaults),
    };
  },
};

export interface OutcomeEngineItemLike {
  readonly itemXml: string;
  readonly responses: Readonly<Record<string, JsonValue>>;
  readonly outcomes: Readonly<Record<string, JsonValue>>;
  readonly attempted: boolean;
  readonly selected: boolean;
}

/** Structurally an `OutcomeEngine` of the conformance harness. */
export const outcomeEngine = {
  name: '@qti3-editor/qti-model',
  runOutcomeProcessing(input: {
    readonly testXml: string;
    readonly items: Readonly<Record<string, OutcomeEngineItemLike>>;
    readonly seed: number;
  }): { outcomes: Record<string, JsonValue> } {
    const test = parseXml(input.testXml).root;
    const sessions: Record<string, ItemSession> = {};
    for (const [ref, it] of Object.entries(input.items)) {
      sessions[ref] = {
        item: parseXml(it.itemXml).root,
        responses: decodeAll(it.responses),
        outcomes: decodeAll(it.outcomes),
        attempted: it.attempted,
        selected: it.selected,
      };
    }
    const r = runOutcomeProcessing(test, {
      environment: createTestEnvironment(test, sessions),
      random: seededRandom(input.seed),
    });
    return { outcomes: encodeAll(r.outcomes) };
  },
};

export interface SessionEngineInputLike {
  readonly itemXml: string;
  /** One entry per attempt, in order: the responses submitted when the attempt ended. */
  readonly attempts: ReadonlyArray<{
    readonly responses: Readonly<Record<string, JsonValue>>;
    /** Seconds this attempt took (default 0). */
    readonly duration?: number;
  }>;
  readonly seed?: number;
  readonly maxAttempts?: number;
  readonly resolveTemplate?: (uri: string) => string;
}

export interface SessionEngineResultLike {
  /** State after each submit, in the order of `attempts`. */
  readonly attempts: ReadonlyArray<{
    /** Outcomes after this attempt, `completionStatus` included. */
    readonly outcomes: Record<string, JsonValue>;
    readonly numAttempts: number;
    readonly duration: number;
    readonly completionStatus: string;
    readonly counted: boolean;
    readonly state: 'initial' | 'interacting' | 'closed';
    readonly messages: readonly string[];
  }>;
  /** What the session reports at the end (first outcomes if non-adaptive, last if adaptive). */
  readonly reportedOutcomes: Record<string, JsonValue>;
}

/**
 * Structurally a `SessionEngine` for multi-attempt cases of the conformance harness: runs the
 * attempts of an item session (info§2.2.1, §2.2.2.3, §2.5) and returns the state after each.
 */
export const sessionEngine = {
  name: '@qti3-editor/qti-model',
  runItemSession(input: SessionEngineInputLike): SessionEngineResultLike {
    const session = createItemSession(parseItem(input.itemXml).root, {
      random: seededRandom(input.seed ?? 0),
      ...(input.maxAttempts === undefined ? {} : { maxAttempts: input.maxAttempts }),
      ...(input.resolveTemplate ? { resolveTemplate: input.resolveTemplate } : {}),
    });
    const attempts = input.attempts.map((a) => {
      const r = session.submit(decodeAll(a.responses), { duration: a.duration ?? 0 });
      return {
        outcomes: encodeAll(r.outcomes),
        numAttempts: session.numAttempts,
        duration: session.duration,
        completionStatus: session.completionStatus,
        counted: r.counted,
        state: session.state,
        messages: r.messages.map((m) => m.code),
      };
    });
    return { attempts, reportedOutcomes: encodeAll(session.reportedOutcomes) };
  },
};
