import { execFileSync } from 'node:child_process';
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
 * A path of the QTI 2.x corpus, which is not committed: spec/tools/ensure-qti2.mjs gets it when this
 * checkout lacks it. A corpus test never skips: what is still missing after that is an error.
 */
export function requireCorpus(path: string): true {
  if (!existsSync(path))
    execFileSync(process.execPath, [join(repoRoot, 'spec/tools/ensure-qti2.mjs')], {
      stdio: 'inherit',
    });
  if (existsSync(path)) return true;
  throw new Error(`${relative(repoRoot, path)} is missing after spec/tools/ensure-qti2.mjs`);
}

function loadFrom(dir: string): Example2[] {
  requireCorpus(dir);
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
