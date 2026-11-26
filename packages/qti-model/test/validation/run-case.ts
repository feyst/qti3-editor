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
  const variants = problems.map((p) => p.messageKey.slice(`validation.${c.rule}.`.length));
  expect(variants, problems.map((p) => p.path).join('\n')).toEqual([...(c.expect ?? [])]);
  expect(problems.every((p) => p.ruleId === c.rule && p.kind === 'incomplete')).toBe(true);
  if (c.severities) expect(problems.map((p) => p.severity)).toEqual([...c.severities]);
}
