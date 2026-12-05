import type { ModelMessage } from '../messages';
import type { XmlElement } from '../xml/nodes';
import type { Declaration } from './declarations';
import type { ImageSize } from './geometry';
import type { Tracer } from './trace';
import type { Value } from './value';

/**
 * Where the specification is silent, ambiguous or contradicts itself, the engine follows one
 * documented reading. Every such reading that has a plausible alternative is a field here. The
 * defaults are the decisions of ADR 0018 (docs/besluiten/0018-rp-interpretaties.md); a later
 * decision of the spec analyst changes the default here and nothing else.
 */
export interface RpPolicy {
  /**
   * qti-contains on ordered containers (info§2.11.3.17): "strict sub-sequence". `contiguous`:
   * [A,B,C] does not contain [A,C]; `subsequence`: it does. Case `qti-contains/ordered-gap`.
   */
  readonly orderedContains: 'contiguous' | 'subsequence';
  /**
   * qti-duration-gte (info§2.11.3.20): durations closer than this many seconds count as equal
   * ("within the limits imposed by truncation"; the resolution is unspecified). ADR 0018 nr. 3 (exact).
   */
  readonly durationWindow: number;
  /**
   * Integer value set (info§8, ADR 0018 nr. 29). `safe`: exact integers up to +-(2^53-1), a
   * result outside is NULL; `int32`: results outside the 32-bit range are NULL.
   */
  readonly integerRange: 'safe' | 'int32';
  /**
   * qti-map-response / qti-map-response-point (info§7.22): do lower-bound/upper-bound also limit a
   * single-cardinality result (`all`), or only containers (`containers`)? Cases
   * `qti-map-response/single-above-upper-bound` and friends.
   */
  readonly mapBounds: 'all' | 'containers';
  /**
   * qti-map-response(-point) with a NULL response: `null` (NULL), `zero` (the mapping's
   * default-value) or `skip` is not offered. Cases named `null-response`.
   */
  readonly mapNullResponse: 'null' | 'zero';
  /**
   * lookupOutcomeValue (info§5.87) with a NULL source: `null` sets the outcome to NULL,
   * `default` uses the table's default-value. Cases `qti-lookup-outcome-value/*-null-source`.
   */
  readonly lookupNullSource: 'null' | 'default';
  /**
   * qti-round, qti-truncate with INF (info§2.11.3.37/38): the spec says the result is INF but the
   * result is an integer. `null`: NULL; `inf`: keep the infinite value. Cases
   * `qti-round/inf`, `qti-truncate/inf`.
   */
  readonly roundInfinity: 'null' | 'inf';
  /**
   * Assigning a float to an integer outcome (info§5.130 forbids it, defines no behaviour):
   * `reject` leaves the variable alone and reports; `truncate` truncates. (integer -> float is
   * always a lossless conversion.) Case `qti-set-outcome-value/direct-float-to-integer-assignment`.
   */
  readonly floatToInteger: 'reject' | 'truncate';
  /**
   * Template processing (ADR 0014): attempts before `qti-template-constraint` gives up.
   */
  readonly maxTemplateAttempts: number;
}

export const DEFAULT_POLICY: RpPolicy = {
  orderedContains: 'contiguous',
  durationWindow: 0,
  integerRange: 'safe',
  mapBounds: 'containers',
  mapNullResponse: 'null',
  lookupNullSource: 'default',
  roundInfinity: 'inf',
  floatToInteger: 'reject',
  maxTemplateAttempts: 100,
};

/**
 * What outcome processing needs from the test around it (info§2.11.2). All optional: an item on its
 * own has none, and the expressions that need them then report `rp.no-test-context` and are NULL.
 */
export interface TestEnvironment {
  /** Value of `<itemRefIdentifier>.<variable>` (item identifier prefixing, info§2.11.1.2). */
  itemVariable?(itemRef: string, variable: string): Value | undefined;
  /** Weight `weightIdentifier` of an item reference (info§7.50). */
  weight?(itemRef: string, weightIdentifier: string): number | undefined;
  /** Test-level expressions: qti-number-*, qti-outcome-minimum/-maximum, qti-test-variables. */
  evaluate?(el: XmlElement, ctx: RpContext): Value | undefined;
}

/** Mutable state of one processing run. */
export interface RpContext {
  readonly declarations: Map<string, Declaration>;
  /** Current value of every variable. */
  readonly values: Map<string, Value>;
  /** Correct responses set by template processing (`qti-set-correct-response`). */
  readonly correctResponses: Map<string, Value>;
  /** Default values set by template processing (`qti-set-default-value`). */
  readonly defaults: Map<string, Value>;
  readonly random: () => number;
  readonly policy: RpPolicy;
  readonly messages: ModelMessage[];
  readonly environment: TestEnvironment | undefined;
  /** Present only when the caller asked for a trace (trace.ts); every use is guarded by it. */
  readonly trace: Tracer | undefined;
  /**
   * Pixel size of the image of the interaction bound to a response, by response identifier: read
   * from the item body (`readImageSizes`) or given in the options. Percentages in an area mapping
   * or `qti-inside` are converted against it (ADR 0030 §2).
   */
  readonly imageSizes: ReadonlyMap<string, ImageSize>;
  /** Template processing: how often `qti-template-constraint` has restarted the run. */
  readonly state: { restarts: number; exhausted: boolean };
  /** Template variables kept fixed (`ProcessingOptions.lockedTemplateValues`). */
  readonly locked: Map<string, Value>;
}

export function report(
  ctx: RpContext,
  code: string,
  params: Readonly<Record<string, string | number>> = {},
): void {
  ctx.messages.push({ code, params });
}
