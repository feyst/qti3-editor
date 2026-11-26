import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from '../paths';
import type { RpCase, RpCaseFile } from './types';

export const RP_CASES_DIR = join(REPO_ROOT, 'packages/conformance/rp-cases');

export interface LoadedCaseFile extends RpCaseFile {
  readonly file: string;
}

/** Loads every `rp-cases/*.json`, sorted by file name. */
export function loadRpCaseFiles(dir: string = RP_CASES_DIR): LoadedCaseFile[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => ({
      ...(JSON.parse(readFileSync(join(dir, file), 'utf8')) as RpCaseFile),
      file,
    }));
}

/** The spec refs of a case: its own, else the file's. */
export function refsOf(file: RpCaseFile, c: RpCase): string[] {
  return ([] as string[]).concat(c.specRef ?? file.specRef);
}
