import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from '../paths';
import type { ValidationCaseFile } from './types';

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
