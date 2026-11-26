#!/usr/bin/env node
// Validates XML files against the official QTI 3.0 XSDs with libxml2 (xmllint-wasm),
// fully offline. Schema documents are loaded from spec/xsd (fetched by spec/fetch.sh);
// remote schemaLocation values are redirected in memory to the local copies via
// spec/xsd/catalog.xml. The XSD files on disk are never modified.
//
// Usage: node validate.mjs [--schema asi-3.0.1|cp-3.0.1|...] [--json] <file|dir>...
//   Without --schema the root is chosen from the document element namespace.
//   Directories are searched recursively for *.xml.

import { basename, join } from 'node:path';
// xmllint-wasm crashes Node now and then; the runner restarts it in a child process (see its README).
import { XmllintCrashError, memoryPages, runXmllint } from '../../packages/xmllint-runner/src/index.mjs';
import { readText } from './read-text.mjs';
import { NS_ROOT, XSD_DIR, collect, loadCatalog, loadRoots, parseArgs, report, requireXsd, rootNamespace, schemaFromHint } from './schema-select.mjs';

requireXsd();
const roots = loadRoots();
const catalog = loadCatalog();

// Flat in-memory file name per local schema path (basenames are unique in the set).
const flatName = (localRel) => basename(localRel);

function loadSchemaSet(rootRel) {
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

const { forced, asJson, inputs } = parseArgs(process.argv.slice(2), 'usage: validate.mjs [--schema id] [--json] <file|dir>...');

const schemaCache = new Map();
const results = [];
const groups = new Map(); // schema id -> [{ file, xml }]
for (const file of collect(inputs)) {
  const xml = readText(file);
  const ns = rootNamespace(xml);
  const id = forced ?? schemaFromHint(xml, catalog, roots) ?? NS_ROOT[ns];
  if (!id) {
    results.push({ file, schema: null, valid: null, skipped: `unknown root namespace ${ns}` });
    continue;
  }
  if (!groups.has(id)) groups.set(id, []);
  groups.get(id).push({ file, xml });
}

// Compiling the 18 MB ASI schema dominates the run time, so documents are validated in
// batches per schema. A batch that throws (e.g. a non-well-formed document) is retried
// one document at a time so the failure is attributed to the right file.
async function runBatch(id, docs) {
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

const BATCH = 40;
for (const [id, docs] of groups) {
  for (let i = 0; i < docs.length; i += BATCH) {
    const chunk = docs.slice(i, i + BATCH);
    try {
      results.push(...(await runBatch(id, chunk)));
    } catch (batchError) {
      // A crashing xmllint is not an invalid document: fail instead of blaming the files.
      if (batchError instanceof XmllintCrashError) throw batchError;
      for (const d of chunk) {
        try {
          results.push(...(await runBatch(id, [d])));
        } catch (e) {
          if (e instanceof XmllintCrashError) throw e;
          results.push({ file: d.file, schema: id, valid: false, errors: [String(e.message).trim()] });
        }
      }
    }
  }
}
report(results, asJson);
