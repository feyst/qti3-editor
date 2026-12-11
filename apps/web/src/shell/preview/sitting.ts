import { rp, type ItemDocument, type XmlElement } from '@qti3-editor/qti-model';

/**
 * One sitting of Try it (ADR 0052): the scenario the author chose and the item session of
 * `packages/qti-model` that runs every attempt. The player shows the question; this is the editor's
 * own account of what happened, in the values of the engine. No scoring or validation of its own.
 */

/** The settings of a sitting: item session control and the values from outside the item. */
export interface Scenario {
  /** `max-attempts`; 0 is as many as wanted. Ignored by an adaptive item. */
  maxAttempts: number;
  showFeedback: boolean;
  allowReview: boolean;
  showSolution: boolean;
  validateResponses: boolean;
  /** Lexical value per context variable; a field of QTI_CONTEXT is `QTI_CONTEXT.<field>`. */
  context: Record<string, string>;
}

/**
 * The scenario of a question on its own (ADR 0015): the defaults of the specification, with
 * feedback, review and solution on.
 */
export const defaultScenario = (): Scenario => ({
  maxAttempts: 1,
  showFeedback: true,
  allowReview: true,
  showSolution: true,
  validateResponses: false,
  context: {},
});

export const CONTEXT_FIELDS = [
  'candidateIdentifier',
  'testIdentifier',
  'environmentIdentifier',
] as const;

const elementsOf = (el: XmlElement, name: string): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element' && c.name === name);

const textOf = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'text' ? c.value : c.kind === 'element' ? textOf(c) : ''))
    .join('');

/** A context variable the item declares, with the default value of its declaration. */
export interface ContextVariable {
  identifier: string;
  baseType: string;
  cardinality: string;
  defaultValue: string;
}

export function contextVariables(item: ItemDocument): ContextVariable[] {
  return elementsOf(item.root, 'qti-context-declaration').map((decl) => ({
    identifier: decl.attributes['identifier'] ?? '',
    baseType: decl.attributes['base-type'] ?? '',
    cardinality: decl.attributes['cardinality'] ?? 'single',
    defaultValue: elementsOf(decl, 'qti-default-value')
      .flatMap((d) => elementsOf(d, 'qti-value'))
      .map((v) => textOf(v).trim())
      .join(' '),
  }));
}

/** The value of a context variable in this scenario: what the author typed, else the default. */
export const contextValue = (scenario: Scenario, variable: ContextVariable): string =>
  scenario.context[variable.identifier] ?? variable.defaultValue;

/** The values from outside in the lexical form the player adapter takes (`contextValues`). */
export function playerContext(
  item: ItemDocument,
  scenario: Scenario,
): Record<string, string | string[] | null> {
  const out: Record<string, string | string[] | null> = {};
  for (const v of contextVariables(item)) {
    const text = contextValue(scenario, v).trim();
    if (text === '') out[v.identifier] = null;
    else out[v.identifier] = v.cardinality === 'single' ? text : text.split(/\s+/);
  }
  for (const field of CONTEXT_FIELDS) {
    const text = scenario.context[`QTI_CONTEXT.${field}`]?.trim();
    if (text) out[`QTI_CONTEXT.${field}`] = text;
  }
  return out;
}

const baseTypeOf = (text: string | undefined): rp.BaseType | undefined =>
  rp.BASE_TYPES.find((b) => b === text);

function valueOf(baseText: string, cardinality: string, lexical: readonly string[]): rp.Value {
  const base = baseTypeOf(baseText);
  const given = lexical.filter((v) => v !== '');
  if (!base || cardinality === 'record' || given.length === 0) return null;
  try {
    const scalars = given.map((v) => rp.parseScalar(base, v));
    if (cardinality === 'multiple' || cardinality === 'ordered')
      return rp.container(cardinality, base, scalars);
    const first = scalars[0];
    return first === undefined ? null : rp.single(base, first);
  } catch {
    // Not a value of its type (letters in a number box): the engine gets no value.
    return null;
  }
}

/** The values from outside as the engine takes them (`variables`). */
function engineContext(item: ItemDocument, scenario: Scenario): Record<string, rp.Value> {
  const out: Record<string, rp.Value> = {};
  for (const v of contextVariables(item)) {
    const text = contextValue(scenario, v).trim();
    out[v.identifier] = valueOf(v.baseType, v.cardinality, text === '' ? [] : text.split(/\s+/));
  }
  const record: Record<string, { baseType: 'string'; value: string }> = {};
  for (const field of CONTEXT_FIELDS) {
    const text = scenario.context[`QTI_CONTEXT.${field}`]?.trim();
    if (text) record[field] = { baseType: 'string', value: text };
  }
  if (Object.keys(record).length > 0) out['QTI_CONTEXT'] = { cardinality: 'record', value: record };
  return out;
}

/** The answers of the candidate as values of the response declarations. */
export function responseValues(
  item: ItemDocument,
  given: Readonly<Record<string, readonly string[]>>,
): Record<string, rp.Value> {
  const out: Record<string, rp.Value> = {};
  for (const decl of elementsOf(item.root, 'qti-response-declaration')) {
    const id = decl.attributes['identifier'];
    const answer = id === undefined ? undefined : given[id];
    // Not handed in: left out, so the engine keeps the default of the declaration (info§2.2.2.2).
    if (id === undefined || answer === undefined) continue;
    out[id] = valueOf(
      decl.attributes['base-type'] ?? '',
      decl.attributes['cardinality'] ?? 'single',
      answer,
    );
  }
  return out;
}

export const lexical = (v: rp.Value | undefined): string => {
  if (v === null || v === undefined || v.cardinality === 'record') return '';
  const base = v.baseType;
  return rp
    .scalars(v)
    .map((s) => rp.formatScalar(base, s))
    .join(' ');
};

/** An answer the candidate may not hand in (`validate-responses`), in the model's own terms. */
export interface Invalid {
  response: string;
  kind: rp.ResponseViolation['kind'];
  /** The code of the engine's message (`response.<kind>`) and its values. */
  code: string;
  params: Record<string, string | number>;
  /** The author's own message for the student, when the interaction has one. */
  custom?: string;
}

/** One step of the rules that ran, for the details of an attempt. */
export interface TraceLine {
  kind: 'branch' | 'rule';
  path: string;
  element: string;
  /** For a branch: which part was taken; null: none. */
  taken?: 'if' | 'else-if' | 'else' | null;
  /** For a rule that assigns: the variable and its new value. */
  variable?: string;
  value?: string;
}

/** One feedback of the item after an attempt: what the student sees and why (ADR 0033). */
export interface FeedbackLine {
  identifier: string;
  outcome: string;
  kind: 'modal' | 'block' | 'inline';
  visible: boolean;
  reason: rp.FeedbackVisibilityReason;
  /** The value of the outcome that decided, in its lexical form; empty: no value. */
  value: string;
  hides: boolean;
  /** Feedback is off at this moment: the values at the start of the attempt decide. */
  feedbackOff: boolean;
}

/** What happened in one attempt, as the engine has it. */
export interface AttemptEntry {
  attempt: number;
  /** False for a pressed end-attempt that does not count. */
  counted: boolean;
  given: Record<string, string[]>;
  /** SCORE after this attempt; null: the rules gave it no value. */
  score: number | null;
  /** Every outcome in its lexical form; an empty string is NULL. */
  outcomes: Record<string, string>;
  /** Codes of what the engine reported about this attempt. */
  messages: string[];
  trace: TraceLine[];
  /** Every feedback of the item, in document order, as the model says the student sees it. */
  feedback: FeedbackLine[];
  closed: boolean;
  numAttempts: number;
  completionStatus: string;
}

export interface Sitting {
  readonly adaptive: boolean;
  /** No more attempts: the session is closed. */
  readonly closed: boolean;
  readonly numAttempts: number;
  /** Attempts left; null: as many as wanted (or an adaptive item). */
  readonly attemptsLeft: number | null;
  /** The outcomes before the first attempt (the declared defaults). */
  readonly firstOutcomes: Readonly<Record<string, rp.Value>>;
  readonly outcomes: Readonly<Record<string, rp.Value>>;
  /** Why the answers may not be handed in; empty: they may. Always empty without validate-responses. */
  invalid(given: Readonly<Record<string, readonly string[]>>): Invalid[];
  /** Ends an attempt with these answers. */
  submit(given: Readonly<Record<string, readonly string[]>>): AttemptEntry;
  /** Set when the session could not start (the reason, as the engine says it). */
  readonly error: string | null;
}

const KIND = {
  'qti-modal-feedback': 'modal',
  'qti-feedback-block': 'block',
  'qti-feedback-inline': 'inline',
} as const;

const scoreOf = (v: rp.Value | undefined): number | null => {
  const s = v === undefined ? undefined : rp.scalars(v)[0];
  return typeof s === 'number' ? s : null;
};

function traceLines(events: readonly rp.TraceEvent[]): TraceLine[] {
  const out: TraceLine[] = [];
  for (const e of events) {
    if (e.kind === 'branch')
      out.push({ kind: 'branch', path: e.path, element: e.element, taken: e.taken });
    else if (e.kind === 'rule' && e.assigned)
      out.push({
        kind: 'rule',
        path: e.path,
        element: e.element,
        variable: e.assigned.variable,
        value: lexical(e.assigned.value),
      });
  }
  return out;
}

/** Starts a sitting of this item with this scenario. Never throws on an author's error. */
export function startSitting(item: ItemDocument, scenario: Scenario): Sitting {
  const adaptive = item.root.attributes['adaptive'] === 'true';
  let events: rp.TraceEvent[] = [];
  let session: rp.ItemAttemptSession | null = null;
  let error: string | null = null;
  try {
    session = rp.createItemSession(item.root, {
      maxAttempts: scenario.maxAttempts,
      variables: engineContext(item, scenario),
      trace: (e) => {
        events.push(e);
      },
    });
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const firstOutcomes = session ? { ...session.outcomes } : {};
  // The attempts that count for max-attempts: a hint with count-attempt="false" does not.
  let counted = 0;

  return {
    adaptive,
    error,
    firstOutcomes,
    get closed() {
      return session === null || session.state === 'closed';
    },
    get numAttempts() {
      return session?.numAttempts ?? 0;
    },
    get attemptsLeft() {
      if (!session || adaptive || scenario.maxAttempts === 0) return null;
      return Math.max(0, scenario.maxAttempts - counted);
    },
    get outcomes() {
      return session?.outcomes ?? {};
    },
    invalid(given) {
      if (!scenario.validateResponses) return [];
      return rp
        .checkResponses(item.root, responseValues(item, given))
        .filter((v) => v.blocking)
        .map((v) => ({
          response: v.response,
          kind: v.kind,
          code: v.code,
          params: { ...v.params },
          ...(v.customMessage === undefined ? {} : { custom: v.customMessage }),
        }));
    },
    submit(given) {
      const open = session;
      const feedbackLines = (closedNow: boolean): FeedbackLine[] =>
        open === null
          ? []
          : rp
              .itemFeedbackVisibility(item.root, {
                outcomes: open.outcomes,
                startOutcomes: firstOutcomes,
                attempts: counted,
                maxAttempts: scenario.maxAttempts,
                adaptive,
                completionStatus: open.completionStatus,
                showFeedback: scenario.showFeedback,
                allowReview: scenario.allowReview,
                closed: closedNow,
              })
              .map((f) => ({
                identifier: f.identifier,
                outcome: f.outcomeIdentifier,
                kind: KIND[f.element],
                visible: f.visible,
                reason: f.reason,
                value: lexical(
                  (f.basis === 'start-values' ? firstOutcomes : open.outcomes)[f.outcomeIdentifier],
                ),
                hides: f.showHide === 'hide',
                feedbackOff: f.feedbackOff,
              }));
      if (!session) throw new Error(error ?? 'The sitting did not start.');
      events = [];
      const result = session.submit(responseValues(item, given));
      if (result.counted) counted += 1;
      const outcomes: Record<string, string> = {};
      for (const [id, value] of Object.entries(result.outcomes)) outcomes[id] = lexical(value);
      return {
        attempt: result.attempt,
        counted: result.counted,
        given: Object.fromEntries(Object.entries(given).map(([id, v]) => [id, [...v]])),
        score: scoreOf(result.outcomes['SCORE']),
        outcomes,
        messages: result.messages.map((m) => m.code),
        trace: traceLines(events),
        feedback: feedbackLines(result.closed),
        closed: result.closed,
        numAttempts: session.numAttempts,
        completionStatus: session.completionStatus,
      };
    },
  };
}

/** Feedback is off after this attempt (`show-feedback`, ADR 0033): the model said so for a feedback. */
export const feedbackOff = (entry: AttemptEntry): boolean =>
  entry.feedback.some((f) => f.feedbackOff);
