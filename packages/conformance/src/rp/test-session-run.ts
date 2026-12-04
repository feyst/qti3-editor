import { describe, expect, it } from 'vitest';
import { formatRpValue, rpValueEquals } from './compare';
import { specTest } from '../spec-test';
import {
  buildTestSessionItems,
  buildTestSessionTestXml,
  engineSteps,
  loadTestSessionCaseFiles,
  testSessionRefsOf,
} from './test-session-load';
import type { TestSessionCase, TestSessionEngine } from './test-session-types';

function testSessionTest(engine: TestSessionEngine, c: TestSessionCase): () => Promise<void> {
  return async () => {
    const result = await engine.runTestSession({
      testXml: buildTestSessionTestXml(c),
      items: buildTestSessionItems(c),
      seed: c.seed ?? 1,
      steps: engineSteps(c),
    });
    if (c.expected.plan) expect(result.plan, 'planned items').toEqual(c.expected.plan);
    expect(result.steps, 'one observation per step').toHaveLength(c.steps.length);
    c.expected.steps.forEach((want, i) => {
      const got = result.steps[i];
      const at = `step ${String(i + 1)}`;
      if (!got) throw new Error(`${at}: no observation`);
      if (want.position !== undefined) expect(got.position, `${at}: position`).toBe(want.position);
      if (want.state !== undefined) expect(got.state, `${at}: state`).toBe(want.state);
      if (want.skipped !== undefined) expect(got.skipped, `${at}: skipped`).toEqual(want.skipped);
      if (want.attempted !== undefined)
        expect([...got.attempted].sort(), `${at}: attempted`).toEqual([...want.attempted].sort());
      for (const [id, status] of Object.entries(want.items ?? {}))
        expect(got.items[id], `${at}: status of ${id}`).toBe(status);
      for (const [id, w] of Object.entries(want.outcomes ?? {})) {
        const g = got.outcomes[id] ?? null;
        expect(
          rpValueEquals(g, w, c.epsilon),
          `${at}: outcome ${id}: expected ${formatRpValue(w)}, got ${formatRpValue(g)}`,
        ).toBe(true);
      }
    });
  };
}

/**
 * One spec-bound test per test-session case. `null` registers one skipped test with the reason.
 * Cases with an open question (an `ambiguity` without `decision`) or `skip` are skipped with the
 * reason in their name; they are never silently dropped.
 */
export function runTestSessionCases(engine: TestSessionEngine | null): void {
  describe(`test session cases (${engine?.name ?? 'no engine'})`, () => {
    if (!engine) {
      it.skip('no test-session engine wired yet: call runTestSessionCases(engine)', () => {
        /* waiting for the engine */
      });
      return;
    }
    for (const file of loadTestSessionCaseFiles()) {
      describe(file.subject, () => {
        for (const c of file.cases) {
          const name = `${c.id}: ${c.title}`;
          const refs = testSessionRefsOf(file, c);
          const skip =
            c.skip ??
            (c.ambiguity && !c.ambiguity.decision
              ? `open question: ${c.ambiguity.question}`
              : null);
          if (skip) specTest.skip(refs, `${name} (skipped: ${skip})`, () => undefined);
          else specTest(refs, name, testSessionTest(engine, c));
        }
      });
    }
  });
}
