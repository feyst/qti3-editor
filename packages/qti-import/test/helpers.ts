import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export const examples21Dir = join(repoRoot, 'spec/examples-qti21');
export const examples2Dir = join(repoRoot, 'spec/examples-qti2/qtiv2p2-examples');

// The XSD validation of the model tests (libxml2/wasm against spec/xsd), shared on purpose: one way
// to validate output.
export { validateXsd } from '../../qti-model/test/helpers/validate';

export interface Example2 {
  name: string;
  xml: string;
}

/**
 * Is a path of the fetched QTI 2.x corpus there? In CI (CI set) a missing path is an error: a corpus test that
 * skips itself there would pass without testing anything. Locally it warns, once per path, and the caller
 * skips. Fetch with `node spec/tools/fetch-qti2.mjs`.
 */
const warned = new Set<string>();
export function requireCorpus(path: string): boolean {
  if (existsSync(path)) return true;
  const msg = `${relative(repoRoot, path)} is missing: run \`node spec/tools/fetch-qti2.mjs\` to fetch the QTI 2.x corpus`;
  if (process.env['CI']) throw new Error(`${msg} (CI must never skip the corpus tests)`);
  if (!warned.has(path)) {
    warned.add(path);
    console.warn(`SKIPPED, ${msg}`);
  }
  return false;
}

function loadFrom(dir: string): Example2[] {
  if (!requireCorpus(dir)) return [];
  const out: Example2[] = [];
  const walk = (d: string): void => {
    for (const f of readdirSync(d).sort()) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f.endsWith('.xml')) {
        const xml = readFileSync(p, 'utf8');
        if (/<(?:\w+:)?assessmentItem[\s>]/.test(xml.slice(0, 3000)))
          out.push({ name: relative(dir, p), xml });
      }
    }
  };
  walk(dir);
  return out;
}

/** The official QTI 2.2 items that `node spec/tools/fetch-qti2.mjs` put in spec/examples-qti2. */
export const loadItems2 = (): Example2[] => loadFrom(examples2Dir);

/** The QTI 2.1 sample items (QTIWorks copy of the IMS samples) in spec/examples-qti21. */
export const loadItems21 = (): Example2[] => loadFrom(examples21Dir);
