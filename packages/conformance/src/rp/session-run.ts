import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPEC_DIR } from '../paths';
import { specTest } from '../spec-test';
import { RPTEMPLATE_BASE } from './build';
import { formatRpValue, rpValueEquals } from './compare';
import { buildSessionItemXml, loadSessionCaseFiles, sessionRefsOf } from './session-load';
import type { SessionCase, SessionEngine } from './session-types';

function resolveTemplate(uri: string): string {
  if (!uri.startsWith(RPTEMPLATE_BASE)) throw new Error(`unknown template URI ${uri}`);
  return readFileSync(
    join(SPEC_DIR, 'rptemplates', `${uri.slice(RPTEMPLATE_BASE.length)}.xml`),
    'utf8',
  );
}

function sessionTest(engine: SessionEngine, c: SessionCase): () => Promise<void> {
  return async () => {
    const result = await engine.runItemSession({
      itemXml: buildSessionItemXml(c),
      attempts: c.attempts.map((a) => ({
        responses: a.responses ?? {},
        ...(a.duration === undefined ? {} : { duration: a.duration }),
      })),
      seed: 1,
      ...(c.maxAttempts === undefined ? {} : { maxAttempts: c.maxAttempts }),
      resolveTemplate,
    });
    expect(result.attempts, 'one result per attempt').toHaveLength(c.attempts.length);
    c.expected.attempts.forEach((want, i) => {
      const got = result.attempts[i];
      const at = `attempt ${String(i + 1)}`;
      if (!got) throw new Error(`${at}: no result`);
      for (const [id, w] of Object.entries(want.outcomes ?? {})) {
        const g = got.outcomes[id] ?? null;
        expect(
          rpValueEquals(g, w, c.epsilon),
          `${at}: outcome ${id}: expected ${formatRpValue(w)}, got ${formatRpValue(g)}`,
        ).toBe(true);
      }
      if (want.numAttempts !== undefined)
        expect(got.numAttempts, `${at}: numAttempts`).toBe(want.numAttempts);
      if (want.duration !== undefined)
        expect(got.duration, `${at}: duration`).toBeCloseTo(want.duration, 9);
      if (want.completionStatus !== undefined)
        expect(got.completionStatus, `${at}: completionStatus`).toBe(want.completionStatus);
      if (want.counted !== undefined) expect(got.counted, `${at}: counted`).toBe(want.counted);
      if (want.state !== undefined) expect(got.state, `${at}: state`).toBe(want.state);
    });
    for (const [id, w] of Object.entries(c.expected.reportedOutcomes ?? {})) {
      const g = result.reportedOutcomes[id] ?? null;
      expect(
        rpValueEquals(g, w, c.epsilon),
        `reported outcome ${id}: expected ${formatRpValue(w)}, got ${formatRpValue(g)}`,
      ).toBe(true);
    }
  };
}

/**
 * One spec-bound test per item-session case. `null` registers one skipped test with the reason.
 * Cases with an open question (an `ambiguity` without `decision`) or `skip` are skipped with the
 * reason in their name; they are never silently dropped.
 */
export function runSessionCases(engine: SessionEngine | null): void {
  describe(`item session cases (${engine?.name ?? 'no engine'})`, () => {
    if (!engine) {
      it.skip('no item-session engine wired yet: call runSessionCases(engine)', () => {
        /* waiting for the engine */
      });
      return;
    }
    for (const file of loadSessionCaseFiles()) {
      describe(file.subject, () => {
        for (const c of file.cases) {
          const name = `${c.id}: ${c.title}`;
          const refs = sessionRefsOf(file, c);
          const skip =
            c.skip ??
            (c.ambiguity && !c.ambiguity.decision
              ? `open question: ${c.ambiguity.question}`
              : null);
          if (skip) specTest.skip(refs, `${name} (skipped: ${skip})`, () => undefined);
          else specTest(refs, name, sessionTest(engine, c));
        }
      });
    }
  });
}
