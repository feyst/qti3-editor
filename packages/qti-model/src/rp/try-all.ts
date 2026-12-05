import type { ModelMessage } from '../messages';
import type { XmlElement } from '../xml/nodes';
import {
  previewScenarios,
  type PreviewSignal,
  type PreviewSignalKind,
  type PreviewSignalOptions,
} from './preview-signals';

/**
 * *Try every question now* (ADR 0052, "Overnemen uit B"): every question of the package run through
 * the preview signals (`previewScenarios`: FB-01, PREV-01 to PREV-03), in pieces so that the page
 * stays usable. The state is plain data; a step runs a few questions (or as many as fit in a time
 * budget) and returns the new state with what that step found. Pure: nothing runs on its own.
 */

export interface TryAllQuestion {
  /** Package path of the item file. */
  readonly path: string;
  readonly item: XmlElement;
}

export interface TryAllOptions {
  /** The attempts of each scenario (`previewScenarios`); default one attempt without responses. */
  readonly scenarios?: ReadonlyArray<NonNullable<PreviewSignalOptions['attempts']>>;
  readonly previewOptions?: Omit<PreviewSignalOptions, 'attempts'>;
}

export interface TryAllResult {
  readonly path: string;
  readonly identifier: string;
  readonly title: string;
  readonly signals: readonly PreviewSignal[];
  /** The run itself failed (the engine threw): the question is reported, the rest goes on. */
  readonly failed?: ModelMessage;
}

export interface TryAllState {
  readonly questions: readonly TryAllQuestion[];
  readonly options: TryAllOptions;
  /** Results by path; a question without an entry is not tried yet. */
  readonly results: ReadonlyMap<string, TryAllResult>;
}

export interface TryAllLimit {
  /** At most this many questions in one step (default 1). */
  readonly count?: number;
  /** Stop after this many milliseconds, once at least one question ran. */
  readonly budgetMs?: number;
  /** The clock, for the budget (default `Date.now`). */
  readonly now?: () => number;
}

export function startTryAll(
  questions: readonly TryAllQuestion[],
  options: TryAllOptions = {},
): TryAllState {
  return { questions, options, results: new Map() };
}

function run(q: TryAllQuestion, options: TryAllOptions): TryAllResult {
  const base = {
    path: q.path,
    identifier: q.item.attributes['identifier'] ?? '',
    title: q.item.attributes['title'] ?? '',
  };
  try {
    return {
      ...base,
      signals: previewScenarios(q.item, options.scenarios ?? [], options.previewOptions ?? {}),
    };
  } catch (error) {
    return {
      ...base,
      signals: [],
      failed: {
        code: 'try-all.failed',
        params: { message: error instanceof Error ? error.message : String(error) },
      },
    };
  }
}

/** Runs the next questions that are not tried yet. Returns the new state and the results of this step. */
export function stepTryAll(
  state: TryAllState,
  limit: TryAllLimit = {},
): { state: TryAllState; done: TryAllResult[] } {
  const { count = 1, budgetMs, now = Date.now } = limit;
  const started = now();
  const results = new Map(state.results);
  const done: TryAllResult[] = [];
  for (const q of state.questions) {
    if (results.has(q.path)) continue;
    if (done.length >= Math.max(1, count)) break;
    if (budgetMs !== undefined && done.length > 0 && now() - started >= budgetMs) break;
    const r = run(q, state.options);
    results.set(q.path, r);
    done.push(r);
  }
  return { state: { ...state, results }, done };
}

export interface TryAllProgress {
  readonly total: number;
  readonly tried: number;
  readonly remaining: number;
  readonly finished: boolean;
}

export function tryAllProgress(state: TryAllState): TryAllProgress {
  const total = state.questions.length;
  const tried = state.questions.filter((q) => state.results.has(q.path)).length;
  return { total, tried, remaining: total - tried, finished: tried === total };
}

/** Forgets the results of these questions (after a fix), so the next steps run them again. */
export function restartTryAll(state: TryAllState, paths: readonly string[]): TryAllState {
  const results = new Map(state.results);
  for (const p of paths) results.delete(p);
  return { ...state, results };
}

/** Replaces the item of a question (after an edit) and forgets its result. */
export function replaceTryAllItem(state: TryAllState, path: string, item: XmlElement): TryAllState {
  return restartTryAll(
    { ...state, questions: state.questions.map((q) => (q.path === path ? { ...q, item } : q)) },
    [path],
  );
}

export interface TryAllKindSummary {
  readonly kind: PreviewSignalKind;
  readonly ruleId: string;
  /** Number of signals. */
  readonly places: number;
  /** Number of questions they stand in: "15 places in 10 questions". */
  readonly questions: number;
}

export interface TryAllSummary {
  readonly progress: TryAllProgress;
  readonly kinds: readonly TryAllKindSummary[];
  /** Tried questions with at least one signal. */
  readonly withSignals: number;
  /** Tried questions the run failed for. */
  readonly failed: number;
}

/** What the questions tried so far found, per kind of signal. */
export function summarizeTryAll(state: TryAllState): TryAllSummary {
  const kinds = new Map<
    PreviewSignalKind,
    { ruleId: string; places: number; paths: Set<string> }
  >();
  let withSignals = 0;
  let failed = 0;
  for (const r of state.results.values()) {
    if (r.failed) failed += 1;
    if (r.signals.length > 0) withSignals += 1;
    for (const s of r.signals) {
      const hit = kinds.get(s.kind) ?? { ruleId: s.ruleId, places: 0, paths: new Set<string>() };
      hit.places += 1;
      hit.paths.add(r.path);
      kinds.set(s.kind, hit);
    }
  }
  return {
    progress: tryAllProgress(state),
    kinds: [...kinds].map(([kind, v]) => ({
      kind,
      ruleId: v.ruleId,
      places: v.places,
      questions: v.paths.size,
    })),
    withSignals,
    failed,
  };
}

/** English text of the messages of this file (the UI registers them as i18n keys, ADR 0002). */
export const tryAllMessagesEn: Readonly<Record<string, string>> = {
  'try-all.failed': 'This question could not be tried: {message}',
};
