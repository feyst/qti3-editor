import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Repository root (this file lives in packages/conformance/src). */
export const REPO_ROOT = resolve(import.meta.dirname, '../../..');
export const SPEC_DIR = join(REPO_ROOT, 'spec');
export const XSD_DIR = join(SPEC_DIR, 'xsd');
export const EXAMPLES_DIR = join(SPEC_DIR, 'examples');
export const COVERAGE_DIR = join(SPEC_DIR, 'coverage');

/** True when spec/fetch.sh has downloaded the XSDs. */
export function xsdAvailable(): boolean {
  return existsSync(join(XSD_DIR, 'catalog.xml'));
}

/** True when spec/fetch.sh has downloaded the official examples. */
export function examplesAvailable(): boolean {
  return existsSync(EXAMPLES_DIR);
}

/**
 * Whether tests that need the fetched 1EdTech sources should be skipped.
 *
 * Locally, a checkout without `spec/fetch.sh` run skips them (with a hint in the test name).
 * In CI (`CI` set) they never skip: a missing spec/ directory must fail the build instead of
 * silently turning the conformance suite green.
 */
export function skipWithoutSpec(kind: 'xsd' | 'examples' = 'xsd'): boolean {
  if (process.env['CI']) return false;
  return !(kind === 'xsd' ? xsdAvailable() : examplesAvailable());
}
