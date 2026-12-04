import type { Ambiguity, RpValue } from './types';

/**
 * Engine-independent test-session cases: a walk through an assessment test (info§2.8 test
 * structure, §2.8.3 pre-conditions and branch rules, §2.9 outcome processing, ADR 0036/0037).
 * Cases live as data in `test-session-cases/*.json`.
 *
 * Every item of a case is generated: a choice interaction `RESPONSE` whose correct answer is `A`,
 * an outcome `SCORE` (float, normal-maximum = its score) set to the score of the item on a correct
 * answer and to 0 otherwise. A step answers with `"A"` (right) or `"B"` (wrong), or with an
 * explicit response map.
 */

export interface TestSessionItemSpec {
  /** Points for a correct answer (default 1); also the declared normal-maximum. */
  readonly score?: number;
  /** `false`: the SCORE declaration has no normal-maximum (the maximum is then NULL). */
  readonly normalMaximum?: boolean;
}

export type TestSessionStep =
  | { readonly submit: string | Readonly<Record<string, RpValue>>; readonly duration?: number }
  | { readonly next: true }
  | { readonly goto: string }
  | { readonly finish: true };

export type ItemStatus = 'not-selected' | 'pending' | 'presented' | 'skipped';

/** What must hold after one step. Only the listed fields are checked. */
export interface TestSessionExpectation {
  /** Identifier of the item the candidate is at; `null` when the test has ended. */
  readonly position?: string | null;
  readonly state?: 'interacting' | 'closed';
  /** Test outcome values after this step. */
  readonly outcomes?: Readonly<Record<string, RpValue>>;
  /** Items this step skipped (navigation), in order. */
  readonly skipped?: readonly string[];
  /** Status of items, by identifier. */
  readonly items?: Readonly<Record<string, ItemStatus>>;
  /** Exactly these items have been attempted so far. */
  readonly attempted?: readonly string[];
}

export interface TestSessionCase {
  readonly id: string;
  readonly title: string;
  readonly specRef?: string | readonly string[];
  readonly note?: string;
  readonly ambiguity?: Ambiguity;
  /**
   * The content of the `qti-assessment-test` element (declarations, test parts, outcome
   * processing). Item references use `href="items/<id>.xml"`.
   */
  readonly test: string;
  /** The items by identifier. */
  readonly items: Readonly<Record<string, TestSessionItemSpec>>;
  readonly seed?: number;
  readonly steps: readonly TestSessionStep[];
  readonly expected: {
    /** Items in planned order after selection and ordering (identifiers, document order of the plan). */
    readonly plan?: readonly string[];
    /** One entry per step, same order; `{}` checks nothing for that step. */
    readonly steps: readonly TestSessionExpectation[];
  };
  readonly epsilon?: number;
  readonly skip?: string;
}

export interface TestSessionCaseFile {
  readonly subject: string;
  readonly specRef: string | readonly string[];
  readonly context: 'test-session';
  readonly cases: readonly TestSessionCase[];
}

export type TestSessionEngineStep =
  | {
      readonly action: 'submit';
      readonly responses: Readonly<Record<string, RpValue>>;
      readonly duration?: number;
    }
  | { readonly action: 'next' }
  | { readonly action: 'goto'; readonly item: string }
  | { readonly action: 'finish' };

export interface TestSessionEngineInput {
  /** A complete `qti-assessment-test` document. */
  readonly testXml: string;
  /** Complete `qti-assessment-item` documents by `href`. */
  readonly items: Readonly<Record<string, string>>;
  readonly seed?: number;
  readonly steps: readonly TestSessionEngineStep[];
  /** Resolves a response-processing template URI to its XML. */
  readonly resolveTemplate?: (uri: string) => string;
}

export interface TestSessionObservation {
  readonly position: string | null;
  readonly state: 'interacting' | 'closed';
  readonly outcomes: Readonly<Record<string, RpValue>>;
  readonly skipped: readonly string[];
  readonly items: Readonly<Record<string, ItemStatus>>;
  readonly attempted: readonly string[];
  /** Engine-specific message codes; the cases do not look at them. */
  readonly messages: readonly string[];
}

export interface TestSessionEngineResult {
  /** Selected items in planned order. */
  readonly plan: readonly string[];
  /** State after each step. */
  readonly steps: readonly TestSessionObservation[];
}

/** The only thing the runner needs from a test-session engine. */
export interface TestSessionEngine {
  readonly name: string;
  runTestSession(
    input: TestSessionEngineInput,
  ): TestSessionEngineResult | Promise<TestSessionEngineResult>;
}
