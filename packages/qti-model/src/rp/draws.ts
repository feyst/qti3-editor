import type { ModelMessage } from '../messages';
import type { XmlElement } from '../xml/nodes';
import { readDeclarations } from './declarations';
import { runResponseProcessing, runTemplateProcessing, type ProcessingOptions } from './processing';
import { seededRandom } from './engine-adapter';
import { single, type Value } from './value';

/**
 * Draws of a template item (ADR 0045, the "Draws" table; ADR 0014 "Draw again" and "Lock values"):
 * one template processing run per seed, and what a right answer scores in that draw. One engine
 * for the table, "Try it" and the preview (`runTemplateProcessing`, `runResponseProcessing`).
 *
 * - A draw is the template processing of the item with a seeded random stream (info§2.7.3).
 * - "A right answer scores": response processing with the correct response of the draw: the
 *   declared `qti-correct-response`, replaced by `qti-set-correct-response` of the template
 *   processing (info§7.10 qti-correct). A student types what is shown, so a float correct answer
 *   with a rounding tail (7.109999999999999) is answered rounded to 6 decimals; the response ids
 *   where that happened are in `roundingTails` (then a right answer may score 0).
 * - ADR 0045 nr. 5: five fixed seeds that give different draws; a draw that repeats an earlier
 *   one is skipped, the next seed is tried.
 */

export interface Draw {
  readonly seed: number;
  /** Final value of every template variable. */
  readonly templateValues: Readonly<Record<string, Value>>;
  /** Effective correct responses by response identifier (declared, then set by the template). */
  readonly correctResponses: Readonly<Record<string, Value>>;
  readonly defaults: Readonly<Record<string, Value>>;
  /** Passes of template processing (more than one when a `qti-template-constraint` was not met). */
  readonly attempts: number;
  /** The attempts ran out (ADR 0014: 100); the values are the declared defaults. */
  readonly constraintsFailed: boolean;
  /** Outcomes after response processing with the correct responses. */
  readonly rightOutcomes: Readonly<Record<string, Value>>;
  /** The `SCORE` of `rightOutcomes`: what a right answer scores in this draw (NULL if none). */
  readonly rightScore: Value;
  /** Response identifiers whose float correct answer had a rounding tail. */
  readonly roundingTails: readonly string[];
  readonly messages: readonly ModelMessage[];
}

export interface DrawOptions extends Pick<ProcessingOptions, 'policy' | 'resolveTemplate'> {
  /** Template variables to keep fixed in every draw ("Lock values"). */
  lockedTemplateValues?: Readonly<Record<string, Value>>;
}

/** The draw of one seed. */
export function drawTemplate(item: XmlElement, seed: number, options: DrawOptions = {}): Draw {
  const base: ProcessingOptions = {
    ...(options.policy ? { policy: options.policy } : {}),
    ...(options.resolveTemplate ? { resolveTemplate: options.resolveTemplate } : {}),
  };
  const t = runTemplateProcessing(item, {
    ...base,
    random: seededRandom(seed),
    ...(options.lockedTemplateValues ? { lockedTemplateValues: options.lockedTemplateValues } : {}),
  });
  const correct: Record<string, Value> = {};
  for (const [id, d] of readDeclarations(item, [])) {
    if (d.kind === 'response' && d.correctResponse !== null) correct[id] = d.correctResponse;
  }
  Object.assign(correct, t.correctResponses);
  const answers: Record<string, Value> = {};
  const roundingTails: string[] = [];
  for (const [id, v] of Object.entries(correct)) {
    if (
      v &&
      v.cardinality === 'single' &&
      v.baseType === 'float' &&
      typeof v.value === 'number' &&
      +v.value.toFixed(6) !== v.value
    ) {
      roundingTails.push(id);
      answers[id] = single('float', +v.value.toFixed(6));
    } else answers[id] = v;
  }
  const r = runResponseProcessing(item, {
    ...base,
    responses: answers,
    templateValues: t.templateValues,
    correctResponses: t.correctResponses,
    defaults: t.defaults,
  });
  return {
    seed,
    templateValues: t.templateValues,
    correctResponses: correct,
    defaults: t.defaults,
    attempts: t.attempts,
    constraintsFailed: t.constraintsFailed,
    rightOutcomes: r.outcomes,
    rightScore: r.outcomes['SCORE'] ?? null,
    roundingTails,
    messages: [...t.messages, ...r.messages],
  };
}

export interface DrawSetOptions extends DrawOptions {
  /** How many draws (default 5). */
  count?: number;
  /** Seeds kept as they are ("Lock"), first, in this order; they count for the duplicates. */
  keep?: readonly number[];
  /** First seed to try for the rest (default 1). */
  startAt?: number;
  /** Give up looking for a different draw after this many seeds (default 200). */
  maxSeeds?: number;
}

export interface DrawSet {
  readonly draws: readonly Draw[];
  /** The next seed that was not tried: pass it as `startAt` for "Draw again". */
  readonly next: number;
}

const signature = (d: Draw): string =>
  JSON.stringify([d.templateValues, d.correctResponses, d.constraintsFailed]);

/**
 * Draws with different outcomes: the kept seeds, then seeds from `startAt` on, skipping a draw that
 * equals an earlier one (ADR 0045 nr. 5). An item without variation gives one draw: the search
 * stops after `maxSeeds` seeds, so there can be fewer than `count`.
 */
export function drawSet(item: XmlElement, options: DrawSetOptions = {}): DrawSet {
  const count = options.count ?? 5;
  const maxSeeds = options.maxSeeds ?? 200;
  const draws: Draw[] = [];
  const seen = new Set<string>();
  for (const seed of options.keep ?? []) {
    const d = drawTemplate(item, seed, options);
    draws.push(d);
    seen.add(signature(d));
  }
  let seed = options.startAt ?? 1;
  const end = seed + maxSeeds;
  while (draws.length < count && seed < end) {
    const d = drawTemplate(item, seed, options);
    seed++;
    if (seen.has(signature(d))) continue;
    seen.add(signature(d));
    draws.push(d);
  }
  return { draws, next: seed };
}
