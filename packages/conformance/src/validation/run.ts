import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT } from '../paths';
import { buildItemXml } from '../rp/build';
import { specTest } from '../spec-test';
import type { ValidationCaseFile, ValidationEngine } from './types';

export const VALIDATION_CASES_DIR = join(REPO_ROOT, 'packages/conformance/validation-cases');

export interface LoadedValidationFile extends ValidationCaseFile {
  readonly file: string;
}

export function loadValidationCaseFiles(
  dir: string = VALIDATION_CASES_DIR,
): LoadedValidationFile[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => ({
      ...(JSON.parse(readFileSync(join(dir, file), 'utf8')) as ValidationCaseFile),
      file,
    }));
}

/**
 * One test per validation case against `engine` (the validation layer, model-validatie).
 * `null` registers one skipped test with the reason.
 */
export function runValidationCases(engine: ValidationEngine | null): void {
  describe(`validation cases (${engine?.name ?? 'no validation layer'})`, () => {
    if (!engine) {
      it.skip('no validation layer wired yet: call runValidationCases(engine)', () => {
        /* waiting for model-validatie */
      });
      return;
    }
    for (const file of loadValidationCaseFiles()) {
      for (const c of file.cases) {
        specTest(file.specRef, `${file.rule} ${c.id}: ${c.title}`, async () => {
          const findings = await engine.validateItem(buildItemXml({ ...c, id: `val-${c.id}` }));
          const key = (f: { rule: string; severity: string }): string => `${f.rule}:${f.severity}`;
          // Only the rule under test (and rules the case names) are compared: other findings of an
          // unfinished item, such as a missing correct response, are not what this case is about.
          const relevant = new Set([file.rule, ...c.expect.map((e) => e.rule)]);
          expect(
            findings
              .filter((f) => relevant.has(f.rule))
              .map(key)
              .sort(),
          ).toEqual(c.expect.map(key).sort());
        });
      }
    }
  });
}
