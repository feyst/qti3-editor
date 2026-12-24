#!/usr/bin/env node
// Validates XML files against the official QTI 3.0 XSDs with libxml2 (xmllint-wasm),
// fully offline. Schema documents are loaded from spec/xsd (fetched by spec/fetch.sh);
// remote schemaLocation values are redirected in memory to the local copies via
// spec/xsd/catalog.xml. The XSD files on disk are never modified.
//
// Usage: node validate.mjs [--schema asi-3.0.1|cp-3.0.1|...] [--json] <file|dir>...
//   Without --schema the root is chosen from the document element namespace.
//   Directories are searched recursively for *.xml.

// xmllint-wasm crashes Node now and then; the runner restarts it in a child process (see its README).
import { XmllintCrashError } from '../../packages/xmllint-runner/src/index.mjs';
import { schemaIdOf, xmllintBatch } from './validate-lib.mjs';
import { readText } from './read-text.mjs';
import { collect, parseArgs, report, requireXsd, rootNamespace } from './schema-select.mjs';

requireXsd();

const { forced, asJson, inputs } = parseArgs(process.argv.slice(2), 'usage: validate.mjs [--schema id] [--json] <file|dir>...');

const results = [];
const groups = new Map(); // schema id -> [{ file, xml }]
for (const file of collect(inputs)) {
  const xml = readText(file);
  const id = schemaIdOf(xml, forced);
  if (!id) {
    results.push({ file, schema: null, valid: null, skipped: `unknown root namespace ${rootNamespace(xml)}` });
    continue;
  }
  if (!groups.has(id)) groups.set(id, []);
  groups.get(id).push({ file, xml });
}

// Compiling the 18 MB ASI schema dominates the run time, so documents are validated in
// batches per schema. A batch that throws (e.g. a non-well-formed document) is retried
// one document at a time so the failure is attributed to the right file.
const runBatch = xmllintBatch;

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
