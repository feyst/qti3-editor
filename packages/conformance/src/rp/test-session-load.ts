import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ASI } from '../fixtures';
import { REPO_ROOT } from '../paths';
import { buildItemXml } from './build';
import type {
  TestSessionCase,
  TestSessionCaseFile,
  TestSessionEngineStep,
  TestSessionItemSpec,
} from './test-session-types';

export const TEST_SESSION_CASES_DIR = join(REPO_ROOT, 'packages/conformance/test-session-cases');

export interface LoadedTestSessionCaseFile extends TestSessionCaseFile {
  readonly file: string;
}

/** Loads every `test-session-cases/*.json`, sorted by file name. */
export function loadTestSessionCaseFiles(
  dir: string = TEST_SESSION_CASES_DIR,
): LoadedTestSessionCaseFile[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => ({
      ...(JSON.parse(readFileSync(join(dir, file), 'utf8')) as TestSessionCaseFile),
      file,
    }));
}

/** The spec refs of a case: its own, else the file's. */
export const testSessionRefsOf = (file: TestSessionCaseFile, c: TestSessionCase): string[] =>
  ([] as string[]).concat(c.specRef ?? file.specRef);

/** The generated item of a case (see the header of test-session-types.ts). */
export function buildTestSessionItem(id: string, spec: TestSessionItemSpec): string {
  const score = spec.score ?? 1;
  const max = spec.normalMaximum === false ? '' : ` normal-maximum='${String(score)}'`;
  return buildItemXml({
    id,
    responseDeclarations: [
      "<qti-response-declaration identifier='RESPONSE' cardinality='single' base-type='identifier'><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>",
    ],
    outcomeDeclarations: [
      `<qti-outcome-declaration identifier='SCORE' cardinality='single' base-type='float'${max}><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>`,
    ],
    itemBody:
      "<qti-item-body><qti-choice-interaction response-identifier='RESPONSE' max-choices='1'><qti-simple-choice identifier='A'>a</qti-simple-choice><qti-simple-choice identifier='B'>b</qti-simple-choice></qti-choice-interaction></qti-item-body>",
    responseProcessing: `<qti-response-processing><qti-response-condition><qti-response-if><qti-match><qti-variable identifier='RESPONSE'/><qti-correct identifier='RESPONSE'/></qti-match><qti-set-outcome-value identifier='SCORE'><qti-base-value base-type='float'>${String(score)}</qti-base-value></qti-set-outcome-value></qti-response-if><qti-response-else><qti-set-outcome-value identifier='SCORE'><qti-base-value base-type='float'>0</qti-base-value></qti-set-outcome-value></qti-response-else></qti-response-condition></qti-response-processing>`,
  });
}

/** The complete `qti-assessment-test` document of a case. */
export const buildTestSessionTestXml = (c: TestSessionCase): string =>
  `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${ASI}" identifier="ts-${c.id}" title="${c.id}">
${c.test}
</qti-assessment-test>
`;

/** The items of a case by `href` (`items/<id>.xml`). */
export const buildTestSessionItems = (c: TestSessionCase): Record<string, string> =>
  Object.fromEntries(
    Object.entries(c.items).map(([id, spec]) => [
      `items/${id}.xml`,
      buildTestSessionItem(`ts-${c.id}-${id}`.replace(/[^A-Za-z0-9_-]/g, '-'), spec),
    ]),
  );

/** The steps of a case as the engine takes them. */
export const engineSteps = (c: TestSessionCase): TestSessionEngineStep[] =>
  c.steps.map((s): TestSessionEngineStep => {
    if ('submit' in s) {
      const responses =
        typeof s.submit === 'string'
          ? {
              RESPONSE: {
                cardinality: 'single' as const,
                baseType: 'identifier' as const,
                value: s.submit,
              },
            }
          : s.submit;
      return {
        action: 'submit',
        responses,
        ...(s.duration === undefined ? {} : { duration: s.duration }),
      };
    }
    if ('next' in s) return { action: 'next' };
    if ('goto' in s) return { action: 'goto', item: s.goto };
    return { action: 'finish' };
  });
