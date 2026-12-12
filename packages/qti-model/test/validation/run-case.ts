import { expect } from 'vitest';
import { problemsOf, type RuleCase } from './builders';
import { allCases, caseKey } from './cases';

export function findCase(key: string): RuleCase {
  const c = allCases.find((x) => caseKey(x) === key);
  if (!c) throw new Error(`no rule case "${key}"`);
  return c;
}

/** Runs one case: the rule must report exactly the expected variants (none for positive cases). */
export function runCase(key: string): void {
  const c = findCase(key);
  const problems = problemsOf(c);
  // INC-02 forwards what a fragment breaks under the original rule id: `RULE-ID.variant`.
  const variants = problems.map((p) =>
    p.ruleId === c.rule
      ? p.messageKey.slice(`validation.${c.rule}.`.length)
      : p.messageKey.slice('validation.'.length),
  );
  expect(variants, problems.map((p) => p.path).join('\n')).toEqual([...(c.expect ?? [])]);
  expect(
    problems.every(
      (p) =>
        (p.ruleId === c.rule || (c.rule === 'INC-02' && p.params['fragment'] !== undefined)) &&
        p.kind === 'incomplete',
    ),
  ).toBe(true);
  if (c.severities) expect(problems.map((p) => p.severity)).toEqual([...c.severities]);
}

/** Every rule has a positive and a negative case, and a deviation case when it has a correction. */
export function checkRuleCoverage(rule: string, needsDeviation: boolean): void {
  const mine = allCases.filter((c) => c.rule === rule);
  expect(mine.filter((c) => c.polarity === 'positive').length, 'positive').toBeGreaterThan(0);
  expect(mine.filter((c) => c.polarity === 'negative').length, 'negative').toBeGreaterThan(0);
  // ADR 0007: a test that shows where we differ from the literal Schematron.
  if (needsDeviation) {
    expect(mine.filter((c) => c.polarity === 'deviation').length, 'deviation').toBeGreaterThan(0);
  }
}
