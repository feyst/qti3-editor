import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect } from 'vitest';
import { SPEC_DIR } from '../paths';
import { specTest } from '../spec-test';
import { RPTEMPLATE_BASE, buildItemXml } from './build';
import { formatRpValue, rpValueEquals } from './compare';
import { loadRpCaseFiles, refsOf } from './load';
import type { RpEngine } from './types';

function resolveTemplate(uri: string): string {
  if (!uri.startsWith(RPTEMPLATE_BASE)) throw new Error(`unknown template URI ${uri}`);
  const name = uri.slice(RPTEMPLATE_BASE.length);
  return readFileSync(join(SPEC_DIR, 'rptemplates', `${name}.xml`), 'utf8');
}

/**
 * Registers one spec-bound test per RP case and runs it against `engine`.
 *
 * Cases with an open `ambiguity` (no `decision`) and cases with `skip` are skipped with their
 * reason in the test name; they are never silently dropped.
 */
export function runRpCases(engine: RpEngine): void {
  const files = loadRpCaseFiles();
  describe(`response processing cases (${engine.name})`, () => {
    for (const file of files) {
      describe(file.subject, () => {
        for (const c of file.cases) {
          const name = `${c.id}: ${c.title}`;
          const refs = refsOf(file, c);
          const skipReason =
            c.skip ??
            (c.ambiguity && !c.ambiguity.decision
              ? `open question: ${c.ambiguity.question}`
              : null);
          if (skipReason) {
            specTest.skip(refs, `${name} (skipped: ${skipReason})`, () => {
              /* skipped */
            });
            continue;
          }
          specTest(refs, name, async () => {
            const result = await engine.runResponseProcessing({
              itemXml: buildItemXml(c),
              responses: c.responses ?? {},
              templateValues: c.templateValues ?? {},
              resolveTemplate,
              seed: 1,
            });
            for (const [id, want] of Object.entries(c.expected)) {
              const got = result.outcomes[id] ?? null;
              expect(
                rpValueEquals(got, want, c.epsilon),
                `outcome ${id}: expected ${formatRpValue(want)}, got ${formatRpValue(got)}`,
              ).toBe(true);
            }
          });
        }
      });
    }
  });
}
