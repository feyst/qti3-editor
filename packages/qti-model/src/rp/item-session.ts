/**
 * An item session over several attempts (info§2.2.1 the item session lifecycle, info§2.2.2.3
 * outcome variables, info§2.5 response processing). `submit` is the end of one attempt: it runs
 * response processing once with the state the session keeps between attempts. The readings
 * where the specification is open are those of ADR 0033 (docs/besluiten/0033-item-sessie-interpretaties.md).
 *
 * - Non-adaptive item: the outcome variables are reset to their defaults before each invocation
 *   of response processing (`completionStatus` is not reset). Reported: the first set of outcomes
 *   without a limit (`maxAttempts` 0 or 1), the last set with `maxAttempts` > 1 (info§2.5,
 *   ADR 0033 nr. 3).
 * - Adaptive item (`adaptive="true"`): the outcome variables keep what the previous invocation
 *   assigned; the last set is reported. `completionStatus` `completed` closes the session
 *   (info§2.2.2.3).
 * - `numAttempts` is 0 before the first attempt and goes up by 1 at the start of each attempt
 *   (info§2.2.2); `duration` accumulates the time of all attempts; `completionStatus` starts as
 *   `not_attempted`, becomes `unknown` at the start of the first attempt and stays unless response
 *   processing sets it (info§2.2.2.3).
 * - `count-attempt="false"` on the `qti-end-attempt-interaction` that ended the attempt
 *   (info§5.45.3, ADR 0033 nr. 1): `numAttempts` goes up at the start of an attempt, so the hint
 *   attempt itself sees it raised, but the next attempt does not raise it again, and the attempt
 *   does not count towards `maxAttempts`.
 * - Template variables are fixed at the start of the session (template processing runs once,
 *   info§2.7.3) and are the same in every attempt.
 * - Response values stay between attempts (the candidate revises them), except those of an end
 *   attempt interaction: in every response processing the button that ended the attempt is
 *   `true` and every other one `false`, never NULL (info§5.45, ADR 0033 nr. 2).
 */
import type { ModelMessage } from '../messages';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import type { XmlElement } from '../xml/nodes';
import { normalMaximumOf } from './maximum';
import { readDeclarations } from './declarations';
import {
  createContext,
  runResponseProcessing,
  runTemplateProcessing,
  type ProcessingOptions,
} from './processing';
import type { TraceSink } from './trace';
import { bool, float, single, type Value } from './value';
import { parseXsBoolean } from '../model';

export type SessionState = 'initial' | 'interacting' | 'closed';

export interface ItemSessionOptions extends Pick<
  ProcessingOptions,
  | 'random'
  | 'policy'
  | 'resolveTemplate'
  | 'environment'
  | 'imageSizes'
  | 'variables'
  | 'lockedTemplateValues'
  | 'fragments'
  | 'fragmentBase'
> {
  /**
   * Template-variable values, correct responses and defaults of an earlier template processing.
   * Without them the session runs template processing itself, once.
   */
  templateValues?: Readonly<Record<string, Value>>;
  correctResponses?: Readonly<Record<string, Value>>;
  defaults?: Readonly<Record<string, Value>>;
  /**
   * `max-attempts` of a non-adaptive item (info§7.19.1): counted attempts after which the session
   * closes. Default 1, as the specification says for an unspecified value; 0 is unlimited.
   * Ignored for an adaptive item. The preview may choose another scenario, but explicitly
   * (ADR 0033 nr. 4).
   */
  maxAttempts?: number;
  /** Trace of every run; events carry `attempt` (0 for template processing). See trace.ts. */
  trace?: TraceSink;
  /**
   * Overrides of the default value of template variables (`qti-template-default`, info§5.152): used
   * as the starting point of template processing, which still runs.
   */
  templateDefaults?: Readonly<Record<string, Value>>;
}

export interface SubmitOptions {
  /** Seconds this attempt took; added to `duration` before response processing. */
  duration?: number;
}

export interface AttemptResult {
  /** 1-based number of this invocation of response processing (counted or not). */
  attempt: number;
  /** The attempt raised `numAttempts` (false for a pressed end-attempt with count-attempt false). */
  counted: boolean;
  /** Outcome variables after this invocation, `completionStatus` included. */
  outcomes: Record<string, Value>;
  messages: ModelMessage[];
  /** The session is closed after this attempt. */
  closed: boolean;
}

export interface ItemAttemptSession {
  readonly adaptive: boolean;
  readonly state: SessionState;
  /** Counted attempts so far (the built-in `numAttempts`). */
  readonly numAttempts: number;
  /** Accumulated seconds (the built-in `duration`). */
  readonly duration: number;
  /** The built-in `completionStatus`. */
  readonly completionStatus: string;
  /** The response values the next attempt starts from. */
  readonly responses: Readonly<Record<string, Value>>;
  /** Template variables, fixed for the session. */
  readonly templateValues: Readonly<Record<string, Value>>;
  readonly correctResponses: Readonly<Record<string, Value>>;
  /** Outcomes after the latest invocation (declared defaults before the first). */
  readonly outcomes: Readonly<Record<string, Value>>;
  /**
   * What the session reports (info§2.5): the first set of outcomes for a non-adaptive item, the
   * last for an adaptive one.
   */
  readonly reportedOutcomes: Readonly<Record<string, Value>>;
  /**
   * The highest score: `normal-maximum` of SCORE (info§4.5.7), `null` without one (info§2.11.2.7).
   * Response processing does not set it, a template has no MAXSCORE.
   */
  readonly maximum: number | null;
  /** Every invocation so far, in order. */
  readonly attempts: readonly AttemptResult[];
  /** Ends an attempt with these responses and runs response processing. */
  submit(responses?: Readonly<Record<string, Value>>, options?: SubmitOptions): AttemptResult;
}

const isTrue = (v: Value | undefined): boolean =>
  v !== undefined &&
  v !== null &&
  v.cardinality === 'single' &&
  (v.value === true || v.value === 'true');

function endAttemptInteractions(root: XmlElement): XmlElement[] {
  const found: XmlElement[] = [];
  const walk = (el: XmlElement): void => {
    for (const c of el.children) {
      if (c.kind !== 'element') continue;
      if (c.ns === QTI_ASI_NAMESPACE && c.name === 'qti-end-attempt-interaction') found.push(c);
      walk(c);
    }
  };
  walk(root);
  return found;
}

const asBool = (v: string | undefined): boolean => parseXsBoolean(v) === true;

/** Starts the item session of `item` (the `qti-assessment-item` element). */
export function createItemSession(
  item: XmlElement,
  options: ItemSessionOptions = {},
): ItemAttemptSession {
  const adaptive = asBool(item.attributes['adaptive']);
  // Trace events get the number of the attempt they belong to (0: template processing).
  let currentAttempt = 0;
  // The lock only applies to the template processing the session runs itself, once.
  const { trace, templateDefaults, lockedTemplateValues, ...rest } = options;
  const base: ProcessingOptions = {
    ...rest,
    ...(trace
      ? {
          trace: (e) => {
            trace({ ...e, attempt: currentAttempt });
          },
        }
      : {}),
  };

  const ownTemplate =
    options.templateValues === undefined &&
    options.correctResponses === undefined &&
    options.defaults === undefined
      ? runTemplateProcessing(item, {
          ...base,
          ...(templateDefaults ? { defaults: templateDefaults } : {}),
          ...(lockedTemplateValues ? { lockedTemplateValues } : {}),
        })
      : undefined;
  const templateValues = options.templateValues ?? ownTemplate?.templateValues ?? {};
  const correctResponses = options.correctResponses ?? ownTemplate?.correctResponses ?? {};
  const defaults = options.defaults ?? ownTemplate?.defaults ?? {};
  const effectiveCorrect: Record<string, Value> = {};
  for (const [name, d] of readDeclarations(item, [])) {
    if (d.kind === 'response' && d.correctResponse !== null)
      effectiveCorrect[name] = d.correctResponse;
  }
  Object.assign(effectiveCorrect, correctResponses);

  const declarations = readDeclarations(item, []);
  const endAttempts = endAttemptInteractions(item);
  const pressIds = new Set(endAttempts.map((e) => e.attributes['response-identifier'] ?? ''));

  const run = (
    responses: Record<string, Value>,
    outcomes: Record<string, Value> | undefined,
    numAttempts: number,
    duration: number,
    completionStatus: string,
  ): ReturnType<typeof runResponseProcessing> =>
    runResponseProcessing(item, {
      ...base,
      responses,
      templateValues,
      correctResponses,
      defaults,
      ...(outcomes ? { outcomes } : {}),
      variables: {
        ...options.variables,
        numAttempts: { cardinality: 'single', baseType: 'integer', value: numAttempts },
        duration: float(duration),
        completionStatus: single('identifier', completionStatus),
      },
    });

  // Outcome values before any attempt: the declared defaults (info§2.2.2.3), no processing yet.
  const initialContext = createContext(item, {
    ...base,
    templateValues,
    correctResponses,
    defaults,
  });
  const initialOutcomes: Record<string, Value> = {};
  for (const d of initialContext.declarations.values())
    if (d.kind === 'outcome')
      initialOutcomes[d.identifier] = initialContext.values.get(d.identifier) ?? null;

  let state: SessionState = 'initial';
  let numAttempts = 0;
  let duration = 0;
  let completionStatus = 'not_attempted';
  let responses: Record<string, Value> = {};
  let outcomes: Record<string, Value> = { ...initialOutcomes };
  const attempts: AttemptResult[] = [];
  let reported: Record<string, Value> | undefined;
  let countedAttempts = 0;
  let skipNextIncrease = false;
  const maxAttempts = options.maxAttempts ?? 1;

  return {
    adaptive,
    get state() {
      return state;
    },
    get numAttempts() {
      return numAttempts;
    },
    get duration() {
      return duration;
    },
    get completionStatus() {
      return completionStatus;
    },
    get responses() {
      return responses;
    },
    maximum: normalMaximumOf(item),
    templateValues,
    // The effective correct responses (info§7.10): the declared ones, replaced by what template
    // processing set with qti-set-correct-response. A declaration without one has no entry.
    correctResponses: effectiveCorrect,
    get outcomes() {
      return outcomes;
    },
    get reportedOutcomes() {
      return (adaptive || maxAttempts > 1 ? outcomes : reported) ?? outcomes;
    },
    attempts,
    submit(submitted = {}, submitOptions = {}) {
      if (state === 'closed') {
        const result: AttemptResult = {
          attempt: attempts.length + 1,
          counted: false,
          outcomes: { ...outcomes, completionStatus: single('identifier', completionStatus) },
          messages: [{ code: 'rp.session-closed', params: {} }],
          closed: true,
        };
        return result;
      }
      // A pressed end-attempt interaction that says count-attempt="false" does not count.
      const pressed = endAttempts.filter((e) =>
        isTrue(submitted[e.attributes['response-identifier'] ?? '']),
      );
      const counted = !(
        pressed.length > 0 &&
        pressed.every((e) => parseXsBoolean(e.attributes['count-attempt']) === false)
      );
      if (state === 'initial') {
        state = 'interacting';
        completionStatus = 'unknown';
      }
      // numAttempts goes up at the start of an attempt; after a hint that did not count it does not.
      if (skipNextIncrease) skipNextIncrease = false;
      else numAttempts += 1;
      if (counted) countedAttempts += 1;
      else skipNextIncrease = true;
      duration += submitOptions.duration ?? 0;

      // Responses stay between attempts. Each end-attempt response is true for the button that
      // ended this attempt and false for the others (info§5.45).
      const carried = Object.fromEntries(
        Object.entries(responses).filter(([k]) => !pressIds.has(k)),
      );
      const buttons = Object.fromEntries([...pressIds].map((k) => [k, bool(isTrue(submitted[k]))]));
      currentAttempt = attempts.length + 1;
      const result = run(
        { ...carried, ...submitted, ...buttons },
        adaptive ? { ...outcomes } : undefined,
        numAttempts,
        duration,
        completionStatus,
      );
      const { completionStatus: status, ...rest } = result.outcomes;
      outcomes = rest;
      if (status && status.cardinality === 'single' && typeof status.value === 'string')
        completionStatus = status.value;
      reported ??= { ...outcomes };
      responses = {};
      for (const d of declarations.values())
        if (d.kind === 'response')
          responses[d.identifier] = result.values.get(d.identifier) ?? null;
      if (adaptive && completionStatus === 'completed') state = 'closed';
      if (!adaptive && maxAttempts > 0 && countedAttempts >= maxAttempts) state = 'closed';
      const attempt: AttemptResult = {
        attempt: attempts.length + 1,
        counted,
        outcomes: { ...outcomes, completionStatus: single('identifier', completionStatus) },
        messages: result.messages,
        closed: state === 'closed',
      };
      attempts.push(attempt);
      return attempt;
    },
  };
}
