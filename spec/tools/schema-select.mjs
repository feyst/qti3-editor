// Shared by validate.mjs (libxml2) and validate-xerces.mjs (Xerces): locating the fetched
// XSDs, choosing the schema per document, collecting input files and printing results in
// one format, so both validators can be compared file by file.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SPEC = join(dirname(fileURLToPath(import.meta.url)), '..');
export const XSD_DIR = join(SPEC, 'xsd');

export function requireXsd() {
  if (!existsSync(join(XSD_DIR, 'catalog.xml'))) {
    console.error('spec/xsd is missing: run spec/fetch.sh first');
    process.exit(2);
  }
}

export const loadRoots = () => JSON.parse(readFileSync(join(XSD_DIR, 'roots.json'), 'utf8'));
export const loadCatalog = () =>
  new Map([...readFileSync(join(XSD_DIR, 'catalog.xml'), 'utf8').matchAll(/<uri name="([^"]+)" uri="([^"]+)"/g)].map((m) => [m[1], m[2]]));

// Namespace of the document element -> schema root id.
export const NS_ROOT = {
  'http://www.imsglobal.org/xsd/imsqtiasi_v3p0': 'asi-3.0.1',
  'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1': 'cp-3.0.1',
  'http://www.imsglobal.org/xsd/imsqti_metadata_v3p0': 'md-3.0',
  'http://www.imsglobal.org/xsd/imsqti_result_v3p0': 'result-3.0',
  'http://www.imsglobal.org/xsd/imsqti_usagedata_v3p0': 'usagedata-3.0',
  'http://www.imsglobal.org/xsd/qti/qtiv3p0/imsafa3p0pnp_v1p0': 'pnp-3.0',
};

export function collect(paths) {
  const out = [];
  for (const p of paths) {
    if (statSync(p).isDirectory()) {
      for (const e of readdirSync(p, { recursive: true })) if (String(e).endsWith('.xml')) out.push(join(p, String(e)));
    } else out.push(p);
  }
  return out.sort();
}

export function rootNamespace(xml) {
  const m = xml.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>/g, '').match(/<([\w.-]+:)?[\w.-]+\b[^>]*>/);
  if (!m) return null;
  const prefix = m[1] ? m[1].slice(0, -1) : '';
  const ns = m[0].match(new RegExp(`xmlns${prefix ? ':' + prefix : ''}\\s*=\\s*["']([^"']+)["']`));
  return ns ? ns[1] : null;
}

// If the document's xsi:schemaLocation names one of our root XSDs (e.g. the 3.0.0
// instead of the 3.0.1 version), validate against exactly that one.
export function schemaFromHint(xml, catalog, roots) {
  const m = xml.match(/schemaLocation\s*=\s*["']([^"']+)["']/);
  if (!m) return null;
  const locs = m[1].trim().split(/\s+/).filter((_, i) => i % 2 === 1);
  const nsId = NS_ROOT[rootNamespace(xml)];
  for (const loc of locs) {
    const local = catalog.get(loc) ?? catalog.get(loc.replace(/^http:/, 'https:'));
    const id = local && Object.entries(roots).find(([, rel]) => rel === local)?.[0];
    if (id && nsId && id.split('-')[0] === nsId.split('-')[0]) return id;
  }
  return null;
}

export function parseArgs(argv, usage) {
  let forced = null;
  let asJson = false;
  const inputs = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--schema') forced = argv[++i];
    else if (argv[i] === '--json') asJson = true;
    else inputs.push(argv[i]);
  }
  if (!inputs.length) {
    console.error(usage);
    process.exit(2);
  }
  return { forced, asJson, inputs };
}

// Result shape shared by both validators: { file, schema, valid, errors[] } or
// { file, schema: null, valid: null, skipped }. Exit code: 0 all valid, 1 any invalid.
export function report(results, asJson) {
  results.sort((a, b) => a.file.localeCompare(b.file));
  if (asJson) console.log(JSON.stringify(results, null, 2));
  else {
    for (const r of results) {
      const name = relative(process.cwd(), r.file);
      if (r.valid === null) console.log(`SKIP  ${name}  (${r.skipped})`);
      else if (r.valid) console.log(`OK    ${name}  [${r.schema}]`);
      else {
        console.log(`FAIL  ${name}  [${r.schema}]`);
        for (const e of r.errors.slice(0, 5)) console.log(`      ${e}`);
        if (r.errors.length > 5) console.log(`      ... ${r.errors.length - 5} more`);
      }
    }
    const n = (f) => results.filter(f).length;
    console.log(`\n${n((r) => r.valid)} valid, ${n((r) => r.valid === false)} invalid, ${n((r) => r.valid === null)} skipped`);
  }
  process.exit(results.some((r) => r.valid === false) ? 1 : 0);
}
