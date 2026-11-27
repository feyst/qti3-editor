import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from '../paths';
import { buildItemXml } from './build';
import type { SessionCase, SessionCaseFile } from './session-types';

export const SESSION_CASES_DIR = join(REPO_ROOT, 'packages/conformance/session-cases');

export interface LoadedSessionCaseFile extends SessionCaseFile {
  readonly file: string;
}

/** Loads every `session-cases/*.json`, sorted by file name. */
export function loadSessionCaseFiles(dir: string = SESSION_CASES_DIR): LoadedSessionCaseFile[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => ({
      ...(JSON.parse(readFileSync(join(dir, file), 'utf8')) as SessionCaseFile),
      file,
    }));
}

/** The spec refs of a case: its own, else the file's. */
export const sessionRefsOf = (file: SessionCaseFile, c: SessionCase): string[] =>
  ([] as string[]).concat(c.specRef ?? file.specRef);

/** The complete item XML of a case: the file it names, else built from its parts. */
export function buildSessionItemXml(c: SessionCase): string {
  if (c.itemFile !== undefined) return readFileSync(join(REPO_ROOT, c.itemFile), 'utf8');
  return buildItemXml({
    id: `session-${c.id}`,
    ...(c.responseDeclarations && { responseDeclarations: c.responseDeclarations }),
    ...(c.outcomeDeclarations && { outcomeDeclarations: c.outcomeDeclarations }),
    ...(c.itemBody && { itemBody: c.itemBody }),
    ...(c.adaptive !== undefined && { adaptive: c.adaptive }),
    ...(c.timeDependent !== undefined && { timeDependent: c.timeDependent }),
    ...(c.responseProcessing !== undefined && { responseProcessing: c.responseProcessing }),
  });
}
