import { it } from 'vitest';

/**
 * Spec-bound tests (06-teststrategie, "Afspraken"): every test that pins down spec behaviour
 * names the spec paragraph it covers, so the coverage test can link tests to matrix rows.
 *
 * A reference is one of
 * - a matrix `specRef`, e.g. `info§5.30#DataCharacteristic_ChoiceInteraction.Attr_shuffle`
 *   (covers every matrix row with exactly that specRef);
 * - a prefix pattern ending in `*`, e.g. `info§5.30#DataCharacteristic_ChoiceInteraction.*`
 *   (covers all rows whose specRef starts with the part before the `*`);
 * - a matrix row `id`, e.g. `asi-3.0.1:qti-choice-interaction/@shuffle`;
 * - a section reference without anchor, e.g. `info§2.5.1`, for behaviour that has no matrix
 *   row (response-processing semantics, session lifecycle). It is recorded but links to no row.
 *
 * The coverage test finds `specTest(...)` calls by scanning the source, so refs and name must
 * be string literals (no variables or template substitutions).
 */
export type SpecRef = string;

type TestFn = () => void | Promise<void>;

/** Prefix of the vitest test name: `[ref1 | ref2] `. Playwright tests use the same form. */
export function specTitle(refs: SpecRef | readonly SpecRef[], name: string): string {
  const list = ([] as SpecRef[]).concat(refs);
  if (list.length === 0) throw new Error('specTest needs at least one spec reference');
  return `[${list.join(' | ')}] ${name}`;
}

/** Declares a test that is bound to one or more spec references. */
export function specTest(
  refs: SpecRef | readonly SpecRef[],
  name: string,
  fn: TestFn,
  timeout?: number,
): void {
  it(specTitle(refs, name), fn, timeout);
}

/** Like `specTest`, runs concurrently with other concurrent tests in the file. */
specTest.concurrent = (refs: SpecRef | readonly SpecRef[], name: string, fn: TestFn): void => {
  it.concurrent(specTitle(refs, name), fn);
};

/** Skipped spec test. It does not count as coverage in the coverage scan. */
specTest.skip = (refs: SpecRef | readonly SpecRef[], name: string, fn: TestFn): void => {
  it.skip(specTitle(refs, name), fn);
};

/** Placeholder for a test that has to be written; never counts as coverage. */
specTest.todo = (refs: SpecRef | readonly SpecRef[], name: string): void => {
  it.todo(specTitle(refs, name));
};
