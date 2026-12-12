import { describe, expect, it } from 'vitest';
import { validationMessagesEn } from '../../src/validation';
import { RULE_IDS } from '../../src/validation';
import { allCases } from './cases';

/**
 * Every rule has a case that triggers it and a near-identical case that does not, and every message
 * variant of a rule is triggered by at least one case.
 */
describe('rule cases cover every rule and variant', () => {
  it.each([...RULE_IDS])(
    '%s has a triggering and a passing case, and triggers each variant',
    (id) => {
      const cases = allCases.filter((c) => c.rule === id);
      expect(
        cases.filter((c) => c.polarity === 'negative').length,
        'triggering case',
      ).toBeGreaterThan(0);
      expect(cases.filter((c) => c.polarity === 'positive').length, 'passing case').toBeGreaterThan(
        0,
      );
      const prefix = `validation.${id}.`;
      const variants = Object.keys(validationMessagesEn)
        .filter((k) => k.startsWith(prefix))
        .map((k) => k.slice(prefix.length));
      // INC-02 forwards the problems of a fragment under their own ids (`RULE.variant`).
      const hit = new Set(
        cases.flatMap((c) => [
          ...(c.expect ?? []),
          ...(c.rule === 'INC-02' && c.expect?.length ? ['fragment-problem'] : []),
        ]),
      );
      expect(
        variants.filter((v) => !hit.has(v)),
        'variants no case triggers',
      ).toEqual([]);
    },
  );
});
