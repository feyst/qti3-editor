import type { Ambiguity, RpValue } from './types';

/**
 * Template-processing and outcome-processing cases (06-teststrategie, laag 4, next to the
 * response-processing cases of `types.ts`). Same principles: data in JSON, declarations as XML
 * strings (single-quoted attributes), every built document XSD-valid, spec refs and spec quotes
 * on every case, open questions as `ambiguity` until the spec-analist decides.
 */

// ---------------------------------------------------------------- template processing

/**
 * What a template variable (or correct response or default value) is expected to hold.
 * - an `RpValue` (or `null`): exactly that value;
 * - `{ oneOf }`: one of these values;
 * - `{ integerRange }`: an integer min <= v <= max, and (min + k * step) for step (default 1);
 * - `{ floatRange }`: a float min <= v <= max.
 * Random operators are checked this way, over `runs` seeds.
 */
export type TemplateCheck =
  | RpValue
  | { readonly oneOf: readonly RpValue[] }
  | {
      readonly integerRange: {
        readonly min: number;
        readonly max: number;
        readonly step?: number;
      };
    }
  | { readonly floatRange: { readonly min: number; readonly max: number } };

export interface TemplateCase {
  readonly id: string;
  readonly title: string;
  readonly specRef?: string | readonly string[];
  readonly note?: string;
  readonly ambiguity?: Ambiguity;
  readonly responseDeclarations?: readonly string[];
  readonly outcomeDeclarations?: readonly string[];
  /** `qti-template-declaration` elements. */
  readonly templateDeclarations?: readonly string[];
  /** The `qti-template-processing` element as an XML string. */
  readonly templateProcessing: string;
  /**
   * Number of seeds to run (seeds 1..runs); default 1. Use more for random operators so that
   * range checks mean something.
   */
  readonly runs?: number;
  /**
   * Expected values after template processing. Only listed variables are checked.
   * `templateValues`: template variables; `correctResponses`: correct responses set by
   * qti-set-correct-response; `defaultValues`: default values set by qti-set-default-value.
   */
  readonly expected: {
    readonly templateValues?: Readonly<Record<string, TemplateCheck>>;
    readonly correctResponses?: Readonly<Record<string, TemplateCheck>>;
    readonly defaultValues?: Readonly<Record<string, TemplateCheck>>;
  };
  /**
   * Template variables that must take at least two distinct values over the runs (the operator
   * really is random). Needs `runs` of 30 or more.
   */
  readonly varies?: readonly string[];
  readonly epsilon?: number;
  readonly skip?: string;
}

export interface TemplateCaseFile {
  readonly subject: string;
  readonly specRef: string | readonly string[];
  readonly context: 'template';
  readonly cases: readonly TemplateCase[];
}

export interface TemplateEngineInput {
  /** A complete XSD-valid `qti-assessment-item` with `qti-template-processing`. */
  readonly itemXml: string;
  /**
   * Seed for every random choice of this run. The same seed must give the same result (the
   * runner checks that); the spec does not define a generator, so cases only check ranges.
   */
  readonly seed: number;
}

export interface TemplateEngineResult {
  /** Final value of every template variable. */
  readonly templateValues: Readonly<Record<string, RpValue>>;
  /** Correct responses as set by qti-set-correct-response, per response identifier. */
  readonly correctResponses: Readonly<Record<string, RpValue>>;
  /** Default values as set by qti-set-default-value, per variable identifier. */
  readonly defaultValues: Readonly<Record<string, RpValue>>;
}

export interface TemplateEngine {
  readonly name: string;
  runTemplateProcessing(
    input: TemplateEngineInput,
  ): TemplateEngineResult | Promise<TemplateEngineResult>;
}

// ---------------------------------------------------------------- outcome processing

/** One item of the test as the outcome processing sees it. */
export interface OutcomeItem {
  /** `qti-response-declaration` elements of the item (correct responses, defaults, mappings). */
  readonly responseDeclarations?: readonly string[];
  /** `qti-outcome-declaration` elements of the item (normal-minimum, normal-maximum, ...). */
  readonly outcomeDeclarations?: readonly string[];
  /** Candidate responses of the item session (missing = NULL, the declared default applies). */
  readonly responses?: Readonly<Record<string, RpValue>>;
  /** Final outcome values of the item after its response processing. */
  readonly outcomes?: Readonly<Record<string, RpValue>>;
  /** Item attempted at least once (default true). */
  readonly attempted?: boolean;
  /** Item selected for presentation (default true). */
  readonly selected?: boolean;
}

export interface OutcomeCase {
  readonly id: string;
  readonly title: string;
  readonly specRef?: string | readonly string[];
  readonly note?: string;
  readonly ambiguity?: Ambiguity;
  /** Test-level `qti-outcome-declaration` elements. */
  readonly outcomeDeclarations?: readonly string[];
  /**
   * One or more `qti-test-part` elements as XML strings. Item references must be
   * `<qti-assessment-item-ref identifier='I1' href='items/I1.xml' .../>` with the identifier used
   * as key in `items`.
   */
  readonly testStructure: readonly string[];
  /** The `qti-outcome-processing` element as an XML string. */
  readonly outcomeProcessing: string;
  /** Items by item-ref identifier. */
  readonly items: Readonly<Record<string, OutcomeItem>>;
  /** Expected final test-level outcome values. Only listed outcomes are checked. */
  readonly expected: Readonly<Record<string, RpValue>>;
  readonly epsilon?: number;
  readonly skip?: string;
}

export interface OutcomeCaseFile {
  readonly subject: string;
  readonly specRef: string | readonly string[];
  readonly context: 'outcome';
  readonly cases: readonly OutcomeCase[];
}

export interface OutcomeEngineItem {
  /** Complete item XML (declarations only; no item body semantics needed). */
  readonly itemXml: string;
  readonly responses: Readonly<Record<string, RpValue>>;
  readonly outcomes: Readonly<Record<string, RpValue>>;
  readonly attempted: boolean;
  readonly selected: boolean;
}

export interface OutcomeEngineInput {
  /** A complete XSD-valid `qti-assessment-test`. */
  readonly testXml: string;
  /** Item sessions by item-ref identifier. */
  readonly items: Readonly<Record<string, OutcomeEngineItem>>;
  readonly seed: number;
}

export interface OutcomeEngineResult {
  /** Final value of every test-level outcome variable. */
  readonly outcomes: Readonly<Record<string, RpValue>>;
}

export interface OutcomeEngine {
  readonly name: string;
  runOutcomeProcessing(
    input: OutcomeEngineInput,
  ): OutcomeEngineResult | Promise<OutcomeEngineResult>;
}
