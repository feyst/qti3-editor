import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from '../paths';
import type { OutcomeCaseFile, TemplateCaseFile } from './extra-types';

export const TEMPLATE_CASES_DIR = join(REPO_ROOT, 'packages/conformance/template-cases');
export const OUTCOME_CASES_DIR = join(REPO_ROOT, 'packages/conformance/outcome-cases');

function loadDir<T extends { cases: readonly unknown[] }>(dir: string): (T & { file: string })[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => ({ ...(JSON.parse(readFileSync(join(dir, file), 'utf8')) as T), file }));
}

export const loadTemplateCaseFiles = (dir = TEMPLATE_CASES_DIR) => loadDir<TemplateCaseFile>(dir);
export const loadOutcomeCaseFiles = (dir = OUTCOME_CASES_DIR) => loadDir<OutcomeCaseFile>(dir);
