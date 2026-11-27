import type { Ambiguity, RpValue } from './types';

/**
 * Engine-independent item-session cases: several attempts at one item, with the state of the
 * session after each (info§2.2.1 item session states, §2.2.2.3 outcome variables, §2.5 response
 * processing and attempts). Cases live as data in `session-cases/*.json`.
 */

export interface SessionAttempt {
  /**
   * What the candidate submits when the attempt ends, by response identifier. A response that is
   * not listed is not submitted in this attempt (whether it keeps its earlier value is a question
   * the spec does not answer, see the `ambiguity` of the cases that depend on it).
   */
  readonly responses?: Readonly<Record<string, RpValue>>;
  /** Seconds this attempt took (default 0). */
  readonly duration?: number;
}

export type SessionState = 'initial' | 'interacting' | 'closed';
export type CompletionStatus = 'not_attempted' | 'unknown' | 'completed' | 'incomplete';

/** What must hold after one attempt. Only the listed fields are checked. */
export interface SessionExpectation {
  /** Outcome values after this attempt's response processing (`completionStatus` included). */
  readonly outcomes?: Readonly<Record<string, RpValue>>;
  /** Value of the built-in variable numAttempts after this attempt. */
  readonly numAttempts?: number;
  /** Accumulated duration in seconds after this attempt. */
  readonly duration?: number;
  readonly completionStatus?: CompletionStatus;
  /** Whether this submission counted as an attempt. */
  readonly counted?: boolean;
  readonly state?: SessionState;
}

export interface SessionCase {
  readonly id: string;
  readonly title: string;
  readonly specRef?: string | readonly string[];
  readonly note?: string;
  readonly ambiguity?: Ambiguity;
  /**
   * The item: either a complete item file (path from the repository root, for the examples of the
   * ADRs) or built from the parts below like an RP case.
   */
  readonly itemFile?: string;
  readonly adaptive?: boolean;
  readonly timeDependent?: boolean;
  readonly itemBody?: string;
  readonly responseDeclarations?: readonly string[];
  readonly outcomeDeclarations?: readonly string[];
  readonly responseProcessing?: string;
  /** Attempt limit the delivery system applies (info§7.19.1 max-attempts); default none. */
  readonly maxAttempts?: number;
  readonly attempts: readonly SessionAttempt[];
  readonly expected: {
    /** One entry per attempt, same order; `{}` checks nothing for that attempt. */
    readonly attempts: readonly SessionExpectation[];
    /** What the session reports at the end: the first outcomes if non-adaptive, the last if adaptive. */
    readonly reportedOutcomes?: Readonly<Record<string, RpValue>>;
  };
  readonly epsilon?: number;
  readonly skip?: string;
}

export interface SessionCaseFile {
  readonly subject: string;
  readonly specRef: string | readonly string[];
  readonly context: 'session';
  readonly cases: readonly SessionCase[];
}

export interface SessionEngineInput {
  /** A complete XSD-valid `qti-assessment-item`. */
  readonly itemXml: string;
  /** One entry per attempt, in order: the responses submitted when the attempt ended. */
  readonly attempts: readonly {
    readonly responses: Readonly<Record<string, RpValue>>;
    readonly duration?: number;
  }[];
  /** Seed for random expressions (always 1 for now). */
  readonly seed?: number;
  readonly maxAttempts?: number;
  /** Resolves a response-processing template URI to its XML. */
  readonly resolveTemplate?: (uri: string) => string;
}

export interface SessionEngineAttempt {
  readonly outcomes: Readonly<Record<string, RpValue>>;
  readonly numAttempts: number;
  readonly duration: number;
  readonly completionStatus: string;
  readonly counted: boolean;
  readonly state: SessionState;
  /** Engine-specific message codes; the cases do not look at them. */
  readonly messages: readonly string[];
}

export interface SessionEngineResult {
  /** State after each submit, in the order of the input attempts. */
  readonly attempts: readonly SessionEngineAttempt[];
  readonly reportedOutcomes: Readonly<Record<string, RpValue>>;
}

/** The only thing the runner needs from an item-session engine. */
export interface SessionEngine {
  readonly name: string;
  runItemSession(input: SessionEngineInput): SessionEngineResult | Promise<SessionEngineResult>;
}
