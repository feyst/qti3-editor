/**
 * Engine-independent response-processing (RP) test cases (06-teststrategie, laag 4).
 *
 * Cases live as data in `rp-cases/*.json`. A case carries the declarations and the
 * response-processing XML as plain strings, so every case can be validated against the XSD
 * and fed to any engine that can read QTI XML.
 */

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
  | 'uri';

export type Cardinality = 'single' | 'multiple' | 'ordered' | 'record';

/** Scalar encodings (JSON): see {@link RpValue}. */
export type RpScalar =
  boolean | number | string | readonly [number, number] | readonly [string, string];

export interface RpField {
  readonly baseType: BaseType;
  readonly value: RpScalar;
}

/**
 * A QTI value. `null` is NULL. Encodings of `value` by base type:
 * - integer: JSON integer, also `"INF"`, `"-INF"` (qti-round, -truncate, floor give INF, ADR 0018);
 * float: JSON number or `"INF"`, `"-INF"`, `"NaN"` as strings;
 * - boolean: JSON boolean; string, identifier, uri: JSON string;
 * - duration: number of seconds;
 * - point: `[x, y]` (integers); pair, directedPair: `[idA, idB]`.
 * `multiple` and `ordered`: array of scalars (`baseType` required). `record`: object field name
 * -> `{ baseType, value }` (no `baseType` on the record itself).
 * An empty container equals NULL (info§2.11: an empty container is treated as NULL).
 */
export type RpValue =
  | null
  | {
      readonly cardinality: 'single';
      readonly baseType: BaseType;
      readonly value: RpScalar;
    }
  | {
      readonly cardinality: 'multiple' | 'ordered';
      readonly baseType: BaseType;
      readonly value: readonly RpScalar[];
    }
  | {
      readonly cardinality: 'record';
      readonly value: Readonly<Record<string, RpField>>;
    };

/** What the author of a case asks the spec-analist, and the answer once there is one. */
export interface Ambiguity {
  readonly question: string;
  /** Interpretation the expected values assume. Absent while the question is open. */
  readonly decision?: string;
  /** Where the decision is recorded (ADR number or "spec-analist <date>"). */
  readonly decidedBy?: string;
}

export interface RpCase {
  /** Unique within the file; used in test ids. */
  readonly id: string;
  readonly title: string;
  /** Spec reference(s) this case pins down (see specTest). Falls back to the file's `specRef`. */
  readonly specRef?: string | readonly string[];
  /** Free text: which sentence of the spec the expectation comes from. */
  readonly note?: string;
  readonly ambiguity?: Ambiguity;
  /**
   * `qti-response-declaration` elements as XML strings (use single quotes for attributes, the
   * strings sit in JSON). Default namespace is the QTI ASI namespace.
   */
  readonly responseDeclarations?: readonly string[];
  /**
   * The `qti-item-body` element as an XML string. Default: one paragraph. Set it when the case
   * needs an interaction, for example the image whose size percent coordinates refer to.
   */
  readonly itemBody?: string;
  /** `qti-outcome-declaration` elements. */
  readonly outcomeDeclarations?: readonly string[];
  /** `qti-template-declaration` elements. */
  readonly templateDeclarations?: readonly string[];
  /**
   * The `qti-response-processing` element as an XML string, or a template reference
   * (`{ "template": "match_correct" }`), which is built into
   * `<qti-response-processing template='https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct'/>`.
   */
  readonly responseProcessing: string | { readonly template: string };
  /** Candidate responses by response identifier. Missing = NULL (no response given). */
  readonly responses?: Readonly<Record<string, RpValue>>;
  /** Template-variable values as they stand after template processing (default: declared). */
  readonly templateValues?: Readonly<Record<string, RpValue>>;
  /** Expected final outcome values by outcome identifier. Only the listed outcomes are checked. */
  readonly expected: Readonly<Record<string, RpValue>>;
  /**
   * Absolute tolerance when comparing floats (default 1e-9). Not a spec tolerance: that is
   * part of the case when the spec has one (qti-equal).
   */
  readonly epsilon?: number;
  /** Reason to skip this case for now (never silently dropped; shown in the test name). */
  readonly skip?: string;
}

export interface RpCaseFile {
  /** Operator or template the file covers, e.g. `qti-equal`, `template:match_correct`. */
  readonly subject: string;
  /** Default specRef for the cases of this file. */
  readonly specRef: string | readonly string[];
  readonly context: 'response';
  readonly cases: readonly RpCase[];
}

export interface RpEngineInput {
  /** A complete, XSD-valid `qti-assessment-item` built from the case. */
  readonly itemXml: string;
  /** Candidate responses by identifier; identifiers not present are NULL. */
  readonly responses: Readonly<Record<string, RpValue>>;
  /** Template-variable values, if the case sets them (otherwise the declared defaults apply). */
  readonly templateValues: Readonly<Record<string, RpValue>>;
  /** Resolves a template URI (`.../rptemplates/<name>`) to its XML. */
  readonly resolveTemplate: (uri: string) => string;
  /**
   * Seed for random expressions (qti-random, qti-random-integer, qti-random-float). The runner
   * always passes 1, and a second seed would add nothing: no case in `rp-cases` has a random
   * expression. Those are run over many seeds in `template-cases`, through the same operator code.
   */
  readonly seed: number;
}

export interface RpEngineResult {
  /** Final value of every outcome variable (declared defaults included). */
  readonly outcomes: Readonly<Record<string, RpValue>>;
}

/**
 * The only thing the conformance runner needs from an RP engine. Implementations (model-dev)
 * adapt their own API to this; the runner does not know the model types.
 */
export interface RpEngine {
  readonly name: string;
  /** Runs the item's response processing once (one attempt) and returns the outcomes. */
  runResponseProcessing(input: RpEngineInput): RpEngineResult | Promise<RpEngineResult>;
}
