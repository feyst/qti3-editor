// The libxml2 (xmllint-wasm) validation of validate.mjs as a function, for tools and tests that check
// many documents in one process (the e2e tests): the schema set is read once per process. Same
// schema choice and same result shape as validate.mjs.

import { basename, join } from 'node:path';
import { memoryPages, runXmllint } from '../../packages/xmllint-runner/src/index.mjs';
import { readText } from './read-text.mjs';
import { NS_ROOT, XSD_DIR, loadCatalog, loadRoots, rootNamespace, schemaFromHint } from './schema-select.mjs';

const roots = loadRoots();
const catalog = loadCatalog();

// Flat in-memory file name per local schema path (basenames are unique in the set).
const flatName = (localRel) => basename(localRel);

export function loadSchemaSet(rootRel) {
  const files = new Map(); // flat name -> contents
  const queue = [rootRel];
  while (queue.length) {
    const rel = queue.shift();
    const name = flatName(rel);
    if (files.has(name)) continue;
    const remote = [...catalog].find(([, v]) => v === rel)?.[0];
    let text = readText(join(XSD_DIR, rel));
    text = text.replace(/(<xs(?:d)?:(?:import|include|redefine)\b[^>]*?schemaLocation\s*=\s*["'])([^"']+)(["'])/g, (all, a, loc, z) => {
      const abs = remote ? new URL(loc, remote).href : loc;
      const target = catalog.get(abs);
      if (!target) throw new Error(`no local copy for ${abs} (imported from ${rel})`);
      queue.push(target);
      return a + flatName(target) + z;
    });
    files.set(name, text);
  }
  const [first, ...rest] = [...files];
  return { schema: [{ fileName: first[0], contents: first[1] }], preload: rest.map(([fileName, contents]) => ({ fileName, contents })) };
}


/** The schema id (a key of spec/xsd/roots.json) for a document, or undefined. */
export function schemaIdOf(xml, forced) {
  return forced ?? schemaFromHint(xml, catalog, roots) ?? NS_ROOT[rootNamespace(xml)];
}

/** The local path of the root XSD of a schema id. */
export const rootXsdOf = (id) => join(XSD_DIR, roots[id]);

const schemaCache = new Map();

/**
 * Validates documents of one schema with xmllint in one run. Throws when a document is not
 * attributable (validate.mjs then retries one by one) and on a crash of xmllint.
 */
export async function xmllintBatch(id, docs) {
  if (!schemaCache.has(id)) schemaCache.set(id, loadSchemaSet(roots[id]));
  const { schema, preload } = schemaCache.get(id);
  const names = docs.map((_, i) => `doc${i}.xml`);
  const r = await runXmllint({
    xml: docs.map((d, i) => ({ fileName: names[i], contents: d.xml })),
    schema,
    preload,
    initialMemoryPages: 256 * 16,
    maxMemoryPages: 2 * memoryPages.GiB,
  });
  if (docs.length > 1 && r.errors.some((e) => !names.includes(e.loc?.fileName))) throw new Error('unattributed error');
  return docs.map((d, i) => {
    const errors = r.errors.filter((e) => e.loc?.fileName === names[i]).map((e) => (e.rawMessage ?? e.message).replace(names[i], basename(d.file)));
    return { file: d.file, schema: id, valid: errors.length === 0, errors };
  });
}
