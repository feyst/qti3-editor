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

function loadFrom(dir: string): Example2[] {
  if (!existsSync(dir))
    throw new Error(`${relative(repoRoot, dir)} is missing: run spec/fetch-qti2.sh first`);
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

/** The official QTI 2.2 items that `spec/fetch-qti2.sh` put in spec/examples-qti2. */
export const loadItems2 = (): Example2[] => loadFrom(examples2Dir);

/** The QTI 2.1 sample items (QTIWorks copy of the IMS samples) in spec/examples-qti21. */
export const loadItems21 = (): Example2[] => loadFrom(examples21Dir);
