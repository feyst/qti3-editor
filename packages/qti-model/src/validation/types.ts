import type { XmlDocument, XmlElement } from '../xml/nodes';

/** Severity as the rule catalog (`spec/rules/catalog.json`) defines it; `note` is informational. */
export type Severity = 'error' | 'warning' | 'note';

/**
 * ADR 0013, "onvoltooid is niet ongeldig":
 * - `incomplete`: an ordinary problem in the problem list. The document is still XSD-valid, Save
 *   is allowed; an `error` blocks only "Export for delivery" and "Check package".
 * - `invalid-qti`: the model could not be written as XSD-valid QTI. Never hand such a model to the
 *   serializer. Only {@link checkSerializable} produces these.
 */
export type ProblemKind = 'incomplete' | 'invalid-qti';

/** One step of a {@link ModelPath}: the n-th (0-based) element with this name below its parent. */
export interface PathStep {
  readonly name: string;
  readonly index: number;
}

/**
 * Where a problem is: the element (and optionally one of its attributes) in the model, as steps
 * from the document root. Deterministic for a given tree, so the UI can jump to it (F8) and
 * compare the problem list between runs; {@link resolvePath} finds the element again.
 */
export interface ModelPath {
  readonly steps: readonly PathStep[];
  readonly attribute?: string;
}

export type MessageParams = Readonly<Record<string, string | number>>;

export interface Problem {
  /** Rule id from the catalog (`NEST-01`), or `XSD` for {@link checkSerializable}. */
  readonly ruleId: string;
  /** `spec`: a requirement of the specification; `authoring`: editor policy (ADR 0022). */
  readonly category: 'spec' | 'authoring';
  readonly severity: Severity;
  readonly kind: ProblemKind;
  /**
   * Set (to `true`) by `validate` with `ValidateOptions.draft` on a problem that reports work not
   * done yet (`RuleDef.unfinished`): shown as "To do". Absent otherwise.
   */
  readonly unfinished?: true;
  /** Stable text form of {@link location}: `/qti-assessment-item[1]/qti-item-body[1]@id`. */
  readonly path: string;
  readonly location: ModelPath;
  /**
   * With `ValidateOptions.draft`: the places of the equal to-do notes merged into this one (the
   * other places; this note stands at {@link location}). `params.count` is the number of places.
   */
  readonly also?: readonly ModelPath[];
  /** `identifier` (or `id`) of the element, when it has one: a handle that survives reordering. */
  readonly elementIdentifier?: string;
  /** i18n key, `validation.<rule id>.<variant>`; English text in `messages.en.ts`. */
  readonly messageKey: string;
  readonly params: MessageParams;
  /** Spec paragraphs of the rule (from the catalog). */
  readonly specRef: readonly string[];
  /**
   * ADR 0007: the document is valid by the spec but a literal reading of the embedded Schematron
   * rejects it. Set on the three deliberate deviations (PCI-02, MINMAX-04, BIND-02).
   */
  readonly literalSchematron?: true;
}

/** Everything a rule may use besides the document itself, for rules that cross files. */
export interface PackageInfo {
  /** Paths of all files in the zip (forward slashes, no directories), as the zip lists them. */
  readonly entries: readonly string[];
  /** The parsed `imsmanifest.xml`, when present and well-formed. */
  readonly manifest?: XmlDocument;
  /** Parsed XML documents by package path (items, tests, sections, stimuli). */
  readonly documents?: ReadonlyMap<string, XmlDocument>;
  /**
   * Text of the non-XML files that rules read (the module resolution files of a PCI), by package
   * path. A file in `entries` without text here is one the caller did not read: rules do not judge it.
   */
  readonly texts?: ReadonlyMap<string, string>;
}

export type DocumentKind = 'item' | 'stimulus' | 'test' | 'section' | 'manifest' | 'other';

export interface ValidateOptions {
  /** Run only these rules (ids). Default: all. */
  readonly only?: readonly string[];
  /** Skip these rules (ids). */
  readonly except?: readonly string[];
  /** The package the document is part of; enables the rules that look at other files. */
  readonly package?: PackageInfo;
  /** Path of this document in the package, to resolve relative references. */
  readonly documentPath?: string;
  /**
   * The document is a draft that has not been saved yet (a new item): the variants a rule lists in
   * `RuleDef.unfinished` come out as severity `note` ("To do"), not as the error or warning of the
   * catalog. Check, Export for delivery and Check package run without it and keep blocking.
   */
  readonly draft?: boolean;
  /**
   * Per-rule caching for the incremental validator (ADR 0005): lets it skip a rule whose result it
   * still holds and learn which package files each rule read. Not for other callers.
   */
  readonly trace?: RuleTrace;
}

/** A problem as a rule reported it, with its place in document order. */
export interface FoundProblem {
  readonly problem: Problem;
  readonly order: number;
}

export interface RuleTrace {
  /** The held result of this rule, to be used instead of running it; `undefined` runs it. */
  reuse(ruleId: string): readonly FoundProblem[] | undefined;
  /** The rule is about to run: what it reads from now on belongs to it. */
  begin(ruleId: string): void;
  /** The rule ran and reported these problems. */
  end(ruleId: string, found: readonly FoundProblem[]): void;
}

export type RuleScope = DocumentKind;

export interface RuleDef {
  readonly id: string;
  /** Message variants this rule can report (`validation.<id>.<variant>`). */
  readonly messages: readonly string[];
  /** Document kinds the rule looks at; others are skipped. */
  readonly scopes: readonly RuleScope[];
  /**
   * Variants of the generic schema check (`XSD.<variant>`) that this rule says better, in plain
   * language and with a fix. `mergeProblems` drops such a schema problem when this rule reports the
   * same place.
   */
  readonly supersedes?: readonly string[];
  /**
   * Variants that report work not done yet (an empty body, an empty choice, an area not drawn).
   * With `ValidateOptions.draft` they are reported as a note.
   */
  readonly unfinished?: readonly string[];
  readonly check: (ctx: RuleContext, report: Reporter) => void;
}

export interface ReportOptions {
  readonly attribute?: string;
  readonly severity?: Severity;
  readonly literalSchematron?: boolean;
  /**
   * Report a problem found elsewhere (INC-02: in an included fragment) as it was found, with its
   * own rule id, message and severity, at this element.
   */
  readonly forward?: Problem;
}

export type Reporter = (
  el: XmlElement,
  variant: string,
  params?: MessageParams,
  options?: ReportOptions,
) => void;

/** Read-only view of the document handed to every rule. See `context.ts`. */
export interface RuleContext {
  readonly doc: XmlDocument;
  readonly root: XmlElement;
  readonly kind: DocumentKind;
  /** All elements in document order, root included. */
  readonly elements: readonly XmlElement[];
  readonly options: ValidateOptions;
  parent(el: XmlElement): XmlElement | undefined;
  /** Ancestors, nearest first. */
  ancestors(el: XmlElement): XmlElement[];
  /** The nearest ancestor that is a QTI element with one of these names. */
  closest(el: XmlElement, ...names: string[]): XmlElement | undefined;
  /** Variable declarations of the item or test (empty for other documents). */
  readonly variables: VariableTable;
  /** Document-order index of an element. */
  order(el: XmlElement): number;
}

export type Cardinality = 'single' | 'multiple' | 'ordered' | 'record';
export type VariableKind = 'response' | 'outcome' | 'template' | 'context';

export interface VariableDecl {
  readonly kind: VariableKind;
  readonly el: XmlElement;
  readonly identifier: string;
  readonly baseType: string | undefined;
  readonly cardinality: string | undefined;
}

export interface VariableTable {
  readonly all: readonly VariableDecl[];
  find(identifier: string, ...kinds: VariableKind[]): VariableDecl | undefined;
  ofKind(kind: VariableKind): readonly VariableDecl[];
}
