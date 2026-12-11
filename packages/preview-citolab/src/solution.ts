/** What the solution state needs of an interaction element of the player. */
export interface SolutionTarget {
  getAttribute(name: string): string | null;
  response?: string | string[] | null;
}

type Answer = string | string[] | null;

const list = (v: Answer | undefined): string[] =>
  v === null || v === undefined || v === '' ? [] : Array.isArray(v) ? v : [v];
const same = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((x, i) => x === b[i]);
const sameSet = (a: readonly string[], b: readonly string[]): boolean =>
  same([...a].sort(), [...b].sort());

/**
 * Puts the correct values in the interactions (the solution state, info§2.2.1) and reads each one
 * back: an interaction only counts when it now holds the correct value. The order may differ from
 * the declaration, unless the candidate's own answer already had the same values: then only the
 * same order proves that the interaction took the value. An interaction that refused or ignored
 * the value gets the candidate's answer back and is left to the caller.
 *
 * Returns the response identifiers that show the solution, and per interaction the candidate's
 * answer to put back with {@link restoreAnswers}.
 */
export function applySolution<T extends SolutionTarget>(
  interactions: readonly T[],
  correct: Readonly<Record<string, readonly string[]>>,
): { shown: string[]; own: Map<T, Answer> } {
  const shown: string[] = [];
  const own = new Map<T, Answer>();
  for (const el of interactions) {
    const id = el.getAttribute('response-identifier') ?? '';
    const values = correct[id];
    if (values === undefined || values.length === 0) continue;
    const raw = el.response ?? null;
    const before: Answer = Array.isArray(raw) ? [...raw] : raw;
    const many = Array.isArray(before) || values.length > 1;
    let took = false;
    try {
      el.response = many ? [...values] : (values[0] ?? null);
      const now = list(el.response);
      took = same(now, values) || (sameSet(now, values) && !sameSet(list(before), values));
    } catch {
      // This interaction takes no value from outside.
    }
    if (took) {
      own.set(el, before);
      shown.push(id);
    } else restoreAnswers(new Map([[el, before]]));
  }
  return { shown, own };
}

/** Puts the candidate's own answers back. */
export function restoreAnswers<T extends SolutionTarget>(own: ReadonlyMap<T, Answer>): void {
  for (const [el, value] of own) {
    try {
      el.response = value;
    } catch {
      // An interaction that does not take its own answer back keeps what it shows.
    }
  }
}
