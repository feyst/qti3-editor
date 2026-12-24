import {
  rp,
  validation,
  type ItemDocument,
  type ModelMessage,
  type XmlElement,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import { PRESETS, type SimProfile } from '../a11y/simulate';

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
  /** The supports this student asks for (PNP, ADR 0043); they do not change the score. */
  supports: SimProfile;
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
  supports: PRESETS.nothing,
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

/** Every text entry and extended text interaction of the item, in document order. */
function textInteractions(el: XmlElement): XmlElement[] {
  const out: XmlElement[] = [];
  for (const c of el.children) {
    if (c.kind !== 'element') continue;
    if (c.name === 'qti-text-entry-interaction' || c.name === 'qti-extended-text-interaction')
      out.push(c);
    else out.push(...textInteractions(c));
  }
  return out;
}

/**
 * What the candidate typed, read by the model (info§5.48.1 `base`, info§5.48.2
 * `string-identifier`): an integer is read in the base of the interaction, and the second variable
 * gets the text as typed. Only for a single value handed in; a box per value of a container keeps
 * the lexical form.
 */
function enteredText(
  root: XmlElement,
  given: Readonly<Record<string, readonly string[]>>,
): rp.EnteredText & { notes: TypedNote[] } {
  const responses: Record<string, rp.Value> = {};
  const messages: ModelMessage[] = [];
  const notes: TypedNote[] = [];
  const cardinality = new Map(
    elementsOf(root, 'qti-response-declaration').map((d) => [
      d.attributes['identifier'],
      d.attributes['cardinality'] ?? 'single',
    ]),
  );
  for (const interaction of textInteractions(root)) {
    const id = interaction.attributes['response-identifier'];
    const answer = id === undefined ? undefined : given[id];
    if (id === undefined || answer === undefined || cardinality.get(id) !== 'single') continue;
    const read = rp.enteredTextResponses(root, interaction, answer[0] ?? '');
    Object.assign(responses, read.responses);
    messages.push(...read.messages);
    for (const m of read.messages) {
      const base = m.params?.['base'];
      notes.push({
        code: m.code,
        text: (answer[0] ?? '').trim(),
        base: base === undefined ? '10' : String(base),
      });
    }
  }
  return { responses, messages, notes };
}

/**
 * What the model said about a typed answer, for the account of the attempt: the code, the text
 * as typed and the number base. The view says it in words, without the names of variables.
 */
export interface TypedNote {
  code: string;
  text: string;
  base: string;
}

/** The notes about the typed answers of one attempt. */
export const typedNotes = (
  item: ItemDocument,
  given: Readonly<Record<string, readonly string[]>>,
): TypedNote[] => enteredText(item.root, given).notes;

/** What the model said about the typed answers (`rp.entered-text-*`), as codes. */
export const enteredTextMessages = (
  item: ItemDocument,
  given: Readonly<Record<string, readonly string[]>>,
): string[] => enteredText(item.root, given).messages.map((m) => m.code);

/** The answers of the candidate as values of the response declarations. */
export function responseValues(
  item: ItemDocument,
  given: Readonly<Record<string, readonly string[]>>,
): Record<string, rp.Value> {
  return responseValuesOf(item.root, given);
}

/** {@link responseValues} for the root element of an item (an item of a test). */
export function responseValuesOf(
  root: XmlElement,
  given: Readonly<Record<string, readonly string[]>>,
): Record<string, rp.Value> {
  const out: Record<string, rp.Value> = {};
  const typed = enteredText(root, given).responses;
  for (const decl of elementsOf(root, 'qti-response-declaration')) {
    const id = decl.attributes['identifier'];
    const answer = id === undefined ? undefined : given[id];
    // Not handed in: left out, so the engine keeps the default of the declaration (info§2.2.2.2).
    if (id === undefined || answer === undefined) continue;
    const read = typed[id];
    if (read !== undefined) {
      out[id] = read;
      continue;
    }
    out[id] = valueOf(
      decl.attributes['base-type'] ?? '',
      decl.attributes['cardinality'] ?? 'single',
      answer,
    );
  }
  // The second variable of `string-identifier` is not handed in by the player: the model fills it.
  for (const [id, value] of Object.entries(typed)) if (!(id in out)) out[id] = value;
  return out;
}

/** The values of a variable in the lexical form of the XML, one entry per value. */
export const lexicalValues = (v: rp.Value | undefined): string[] => {
  if (v === null || v === undefined || v.cardinality === 'record') return [];
  const base = v.baseType;
  return rp.scalars(v).map((s) => rp.formatScalar(base, s));
};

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
/** The way to solve an empty score (PREV-02), as the model offers it. */
export interface EmptyScoreFix {
  readonly problem: validation.Problem;
  readonly fix: validation.Fix;
}

/**
 * The fix for a score that stayed empty after `given` was handed in (ADR 0052, supplement B):
 * the shape of the template, 0 when the score is empty. `null` when the model has none here (a
 * response processing with a template, a score that is not a number).
 */
export function emptyScoreFix(
  item: ItemDocument,
  given: Readonly<Record<string, readonly string[]>>,
): EmptyScoreFix | null {
  try {
    const signal = rp
      .previewSignals(item.root, { attempts: [responseValues(item, given)] })
      .find((s) => s.kind === 'null-score');
    const problem = signal ? rp.previewSignalProblem(signal) : undefined;
    const fix = problem ? validation.fixesFor(item, problem)[0] : undefined;
    return problem && fix ? { problem, fix } : null;
  } catch {
    // Without a fix the note still says what happened.
    return null;
  }
}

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
  /**
   * Which feedback element of the item, counted in document order: outcome and identifier do not
   * tell them apart (a block that shows, one that hides and a pop-up may share both).
   */
  position: number;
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
  /** What the model said about typed answers (a text that is no number, a wrong number base). */
  typed: TypedNote[];
  trace: TraceLine[];
  /** Every feedback of the item, in document order, as the model says the student sees it. */
  feedback: FeedbackLine[];
  closed: boolean;
  numAttempts: number;
  completionStatus: string;
  /** Seconds this attempt took, and the built-in `duration` after it (all attempts together). */
  seconds: number;
  duration: number;
}

/** The correct value of one response, as the solution state shows it (info§2.2.1). */
export interface SolutionLine {
  readonly identifier: string;
  /** False: no correct response was declared, so there is nothing to show. */
  readonly hasSolution: boolean;
  /** The correct value in the lexical form of the XML; empty without a solution. */
  readonly text: string;
  /** The same, one entry per value of a container (a pair is one entry). */
  readonly values: readonly string[];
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
  /**
   * Ends an attempt with these answers. `seconds` is the time the attempt took: it is added to the
   * built-in `duration` before the rules run (info§2.2.2.2).
   */
  submit(given: Readonly<Record<string, readonly string[]>>, seconds?: number): AttemptEntry;
  /**
   * Ends the sitting as the candidate can at any time (info§2.2.2.3); the way out of an adaptive
   * item that no rule completes. Returns the feedback as the student sees it once it is over.
   */
  end(): FeedbackLine[];
  /**
   * What the student may see now: the question again after the last attempt (allow-review,
   * info§7.19.3) and the solution (show-solution, info§7.19.4), as the model decides.
   */
  readonly views: rp.ItemViews;
  /** The correct value of every response variable, in the order of the declarations. */
  readonly solution: readonly SolutionLine[];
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
  const adaptive = parseXsBoolean(item.root.attributes['adaptive']) === true;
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
  // Every attempt that ended, also a hint that does not count: its feedback shows (info§5.45.3).
  let submitted = 0;
  // The candidate ended the sitting (an adaptive item); the session of the model has no such step.
  let ended = false;
  const isClosed = (): boolean => ended || session === null || session.state === 'closed';
  const feedbackLines = (closedNow: boolean): FeedbackLine[] => {
    const open = session;
    return open === null
      ? []
      : rp
          .itemFeedbackVisibility(item.root, {
            outcomes: open.outcomes,
            startOutcomes: firstOutcomes,
            attempts: counted,
            submissions: submitted,
            maxAttempts: scenario.maxAttempts,
            adaptive,
            completionStatus: open.completionStatus,
            showFeedback: scenario.showFeedback,
            allowReview: scenario.allowReview,
            closed: closedNow,
          })
          .map((f, position) => ({
            position,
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
  };

  return {
    adaptive,
    error,
    firstOutcomes,
    get closed() {
      return isClosed();
    },
    end() {
      ended = true;
      return feedbackLines(true);
    },
    get views() {
      return rp.itemViews({
        attempts: counted,
        maxAttempts: scenario.maxAttempts,
        adaptive,
        closed: ended || session?.state === 'closed',
        allowReview: scenario.allowReview,
        showSolution: scenario.showSolution,
        ...(session ? { completionStatus: session.completionStatus } : {}),
      });
    },
    get solution() {
      if (!session) return [];
      return rp.solutionView(item.root, session.correctResponses).map((s) => ({
        identifier: s.identifier,
        hasSolution: s.hasSolution,
        text: lexical(s.value),
        values: lexicalValues(s.value),
      }));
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
    submit(given, seconds = 0) {
      if (ended) throw new Error('The sitting is over.');
      if (!session) throw new Error(error ?? 'The sitting did not start.');
      events = [];
      const result = session.submit(responseValues(item, given), { duration: seconds });
      if (result.counted) counted += 1;
      submitted += 1;
      const outcomes: Record<string, string> = {};
      for (const [id, value] of Object.entries(result.outcomes)) outcomes[id] = lexical(value);
      return {
        attempt: result.attempt,
        counted: result.counted,
        given: Object.fromEntries(Object.entries(given).map(([id, v]) => [id, [...v]])),
        score: scoreOf(result.outcomes['SCORE']),
        outcomes,
        messages: [...enteredTextMessages(item, given), ...result.messages.map((m) => m.code)],
        typed: typedNotes(item, given),
        trace: traceLines(events),
        feedback: feedbackLines(result.closed),
        closed: result.closed,
        numAttempts: session.numAttempts,
        completionStatus: session.completionStatus,
        seconds,
        duration: session.duration,
      };
    },
  };
}

/** Feedback is off after this attempt (`show-feedback`, ADR 0033): the model said so for a feedback. */
export const feedbackOff = (entry: AttemptEntry): boolean =>
  entry.feedback.some((f) => f.feedbackOff);
