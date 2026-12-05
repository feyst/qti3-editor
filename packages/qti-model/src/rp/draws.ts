import type { ModelMessage } from '../messages';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import type { XmlElement } from '../xml/nodes';
import { readDeclarations } from './declarations';
import { seededRandom } from './engine-adapter';
import { runResponseProcessing, runTemplateProcessing } from './processing';
import { single, type Value } from './value';

/**
 * Draws of a template item (ADR 0045 "Draws", ADR 0014 "Draw again" and "Lock values"): one
 * template processing run per seed, the correct answers it sets, and what a right answer scores.
 * One engine for the Draws table, "Try it" and the preview; nothing here evaluates an expression
 * itself (`runTemplateProcessing`, `runResponseProcessing`).
 *
 * - A draw is the template processing of the item with a seeded random stream (info§2.7.3).
 * - Correct response of a draw: the declared `qti-correct-response`, replaced by
 *   `qti-set-correct-response` of the template processing (info§7.10 qti-correct).
 * - `rightScore` / `maxScore`: SCORE and MAXSCORE after response processing with exactly the correct
 *   responses (no attempt counter is touched: a fresh evaluation, not a session). A student types
 *   what is shown, so a float correct answer with a rounding tail (7.109999999999999) is answered
 *   rounded to 6 decimals in `typedScore`; `roundingTails` names those responses.
 * - ADR 0045 point 5: five fixed seeds that give different draws; a draw equal to an earlier one
 *   (same values and same correct responses) moves on to the next seed.
 */

export interface Draw {
  readonly seed: number;
  /** The author keeps this draw: Draw again leaves it alone and edits keep its drawn values. */
  readonly locked: boolean;
  /** Every template variable after template processing. */
  readonly values: Readonly<Record<string, Value>>;
  /** Correct responses of this draw: set by a rule, else the one of the declaration. */
  readonly correct: Readonly<Record<string, Value>>;
  /** Passes template processing needed (more than one when a constraint was not met). */
  readonly attempts: number;
  /** No pass met the constraints (ADR 0014: 100 tries); the values are the defaults. */
  readonly failed: boolean;
  /** SCORE after answering with `correct`; `undefined` without a correct response or SCORE. */
  readonly rightScore: Value | undefined;
  /** MAXSCORE of that run, when the item has it. */
  readonly maxScore: Value | undefined;
  /** Score when the student types what is shown (float answers rounded to 6 decimals). */
  readonly typedScore: Value | undefined;
  /** Responses whose float correct answer has a rounding tail. */
  readonly roundingTails: readonly string[];
  readonly messages: readonly ModelMessage[];
}

/** The seeds of the first draws (ADR 0045 point 5); a draw equal to an earlier one moves on. */
export const FIRST_SEEDS = [1, 2, 3, 4, 5] as const;

const RANDOM = new Set(['qti-random-integer', 'qti-random-float', 'qti-random']);

const q = (e: XmlElement, name: string): XmlElement[] =>
  e.children.filter(
    (c): c is XmlElement => c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE && c.name === name,
  );

const descendantsOf = (e: XmlElement): XmlElement[] =>
  e.children.flatMap((c) => (c.kind === 'element' ? [c, ...descendantsOf(c)] : []));

/**
 * The variables whose value is drawn: a `qti-set-template-value` with a random expression. Only
 * these are held fixed in a locked draw, so a value computed from them follows a changed formula.
 */
export function drawnVariables(item: XmlElement): string[] {
  const tp = q(item, 'qti-template-processing')[0];
  if (!tp) return [];
  const names = new Set<string>();
  for (const rule of descendantsOf(tp)) {
    if (rule.name !== 'qti-set-template-value') continue;
    const id = rule.attributes['identifier'];
    if (id !== undefined && descendantsOf(rule).some((e) => RANDOM.has(e.name))) names.add(id);
  }
  return [...names];
}

/**
 * One draw. `held` are template values to keep fixed (`lockedTemplateValues` of the engine): the
 * drawn values of a locked draw, so the rest of the template processing runs around them.
 */
export function drawOnce(
  item: XmlElement,
  seed: number,
  held?: Readonly<Record<string, Value>>,
): Draw {
  const lock = held && Object.keys(held).length > 0 ? { lockedTemplateValues: held } : {};
  const t = runTemplateProcessing(item, { random: seededRandom(seed), ...lock });
  const correct: Record<string, Value> = {};
  for (const [id, d] of readDeclarations(item, [])) {
    if (d.kind === 'response' && d.correctResponse !== null) correct[id] = d.correctResponse;
  }
  for (const [id, v] of Object.entries(t.correctResponses)) {
    if (v === null) Reflect.deleteProperty(correct, id);
    else correct[id] = v;
  }
  const messages = [...t.messages];
  const run = (responses: Record<string, Value>): Record<string, Value> => {
    const r = runResponseProcessing(item, {
      responses,
      templateValues: t.templateValues,
      correctResponses: t.correctResponses,
      defaults: t.defaults,
    });
    messages.push(...r.messages);
    return r.outcomes;
  };
  let rightScore: Value | undefined;
  let maxScore: Value | undefined;
  let typedScore: Value | undefined;
  const roundingTails: string[] = [];
  if (Object.keys(correct).length > 0) {
    const right = run({ ...correct });
    rightScore = right['SCORE'];
    maxScore = right['MAXSCORE'];
    const typed: Record<string, Value> = {};
    for (const [id, v] of Object.entries(correct)) {
      if (
        v?.cardinality === 'single' &&
        v.baseType === 'float' &&
        typeof v.value === 'number' &&
        +v.value.toFixed(6) !== v.value
      ) {
        roundingTails.push(id);
        typed[id] = single('float', +v.value.toFixed(6));
      } else typed[id] = v;
    }
    typedScore = roundingTails.length > 0 ? run(typed)['SCORE'] : rightScore;
  }
  return {
    seed,
    locked: held !== undefined,
    values: t.templateValues,
    correct,
    attempts: t.attempts,
    failed: t.constraintsFailed,
    rightScore,
    maxScore,
    typedScore,
    roundingTails,
    messages,
  };
}

/** What makes two draws the same for the author: the values and the correct answers. */
export const drawKey = (d: Draw): string => JSON.stringify([d.values, d.correct]);

/**
 * The next draw that differs from `others`, starting at `seed`. After `tries` seeds that all
 * repeat an earlier draw (an item with fewer outcomes than columns) the last one is returned.
 */
function distinctFrom(item: XmlElement, seed: number, others: readonly Draw[], tries = 40): Draw {
  const seen = new Set(others.map(drawKey));
  let draw = drawOnce(item, seed);
  for (let i = 1; i < tries && seen.has(drawKey(draw)); i += 1) draw = drawOnce(item, seed + i);
  return draw;
}

/** The first draws of an item: fixed seeds, each with an outcome the earlier ones did not have. */
export function firstDraws(item: XmlElement, count: number = FIRST_SEEDS.length): Draw[] {
  const draws: Draw[] = [];
  for (let i = 0; i < count; i += 1) {
    const last = draws[draws.length - 1];
    const seed = Math.max(FIRST_SEEDS[i] ?? i + 1, last ? last.seed + 1 : 1);
    draws.push(distinctFrom(item, seed, draws));
  }
  return draws;
}

const heldOf = (item: XmlElement, draw: Draw): Record<string, Value> => {
  const held: Record<string, Value> = {};
  for (const id of drawnVariables(item)) {
    const value = draw.values[id];
    if (value !== undefined) held[id] = value;
  }
  return held;
};

/**
 * The same columns for the item as it is now (after an edit): an open draw runs its seed again, a
 * locked draw keeps its drawn values and has the rest computed around them.
 */
export function refreshDraws(item: XmlElement, draws: readonly Draw[]): Draw[] {
  return draws.map((d) =>
    d.locked ? drawOnce(item, d.seed, heldOf(item, d)) : drawOnce(item, d.seed),
  );
}

/** Draw again (F9): every draw that is not locked gets a new seed and a new outcome. */
export function drawAgain(item: XmlElement, draws: readonly Draw[]): Draw[] {
  let seed = Math.max(0, ...draws.map((d) => d.seed)) + 1;
  const next: Draw[] = draws.map((d) => (d.locked ? drawOnce(item, d.seed, heldOf(item, d)) : d));
  draws.forEach((d, i) => {
    if (d.locked) return;
    const others = next.filter((_, j) => j !== i && (draws[j]?.locked === true || j < i));
    const fresh = distinctFrom(item, seed, others);
    seed = fresh.seed + 1;
    next[i] = fresh;
  });
  return next;
}

/** Locks or opens one draw. The values stay as they are shown until the next Draw again or edit. */
export function setLocked(draws: readonly Draw[], index: number, locked: boolean): Draw[] {
  return draws.map((d, i) => (i === index ? { ...d, locked } : d));
}
