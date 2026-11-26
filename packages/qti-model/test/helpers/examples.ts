import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
export const examplesDir = join(repoRoot, 'spec/examples/qti-examples');

export interface Example {
  /** Path relative to the examples directory. */
  name: string;
  path: string;
  xml: string;
  root:
    | 'qti-assessment-item'
    | 'qti-assessment-stimulus'
    | 'qti-assessment-test'
    | 'qti-assessment-section';
}

const ASI_ROOT =
  /^\s*(?:<\?xml[^>]*\?>\s*)?(?:<!--[\s\S]*?-->\s*)*<(qti-assessment-(?:item|stimulus|test|section))[\s>]/;

/**
 * All official ASI documents (items, stimuli, tests, sections) from the fetched 1EdTech example
 * repository. Fails loudly when `spec/fetch.sh` has not been run: a silently empty corpus would
 * make every round-trip test vacuously green.
 */
export function loadExamples(): Example[] {
  if (!existsSync(examplesDir)) {
    throw new Error('spec/examples is missing: run spec/fetch.sh first');
  }
  const out: Example[] = [];
  for (const entry of readdirSync(examplesDir, { recursive: true })) {
    const path = join(examplesDir, String(entry));
    if (!path.endsWith('.xml') || !statSync(path).isFile()) continue;
    const xml = readFileSync(path, 'utf8');
    const m = ASI_ROOT.exec(xml);
    if (m)
      out.push({ name: relative(examplesDir, path), path, xml, root: m[1] as Example['root'] });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
