#!/usr/bin/env node
// Second XSD validator based on Xerces (JDK), with the same interface as validate.mjs:
//   node validate-xerces.mjs [--schema asi-3.0.1|cp-3.0.1|...] [--json] <file|dir>...
// Same schema choice, same result shape ({file, schema, valid, errors[]}) and exit codes
// (0 all valid, 1 any invalid, 2 usage error / spec/xsd or java missing), so the conformance
// tester can compare both validators per file. Needs Java 11+ on PATH (single-file launch).
// Unlike libxml2, Xerces checks ID/IDREF integrity (see rule IDREF-01, ADR 0007).
// Schema compilation takes ~10 s per schema; pass all files in one call.

import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readText } from './read-text.mjs';
import { NS_ROOT, XSD_DIR, collect, loadCatalog, loadRoots, parseArgs, report, requireXsd, rootNamespace, schemaFromHint } from './schema-select.mjs';

const TOOLS = dirname(fileURLToPath(import.meta.url));
requireXsd();
const roots = loadRoots();
const catalog = loadCatalog();
const { forced, asJson, inputs } = parseArgs(process.argv.slice(2), 'usage: validate-xerces.mjs [--schema id] [--json] <file|dir>...');

const java = spawnSync('java', ['-version'], { encoding: 'utf8' });
if (java.error) {
  console.error('java not found: install a JDK 11+ (e.g. Temurin) to use the Xerces validator');
  process.exit(2);
}

const results = [];
const groups = new Map();
for (const file of collect(inputs)) {
  const xml = readText(file);
  const ns = rootNamespace(xml);
  const id = forced ?? schemaFromHint(xml, catalog, roots) ?? NS_ROOT[ns];
  if (!id) {
    results.push({ file, schema: null, valid: null, skipped: `unknown root namespace ${ns}` });
    continue;
  }
  if (!groups.has(id)) groups.set(id, []);
  groups.get(id).push(file);
}

for (const [id, files] of groups) {
  const r = spawnSync(
    'java',
    ['-Xss8m', '-Djdk.xml.maxOccurLimit=0', join(TOOLS, 'XercesValidate.java'), join(XSD_DIR, 'catalog.xml'), join(XSD_DIR, roots[id]), ...files.map((f) => resolve(f))],
    { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
  );
  if (r.status !== 0) {
    console.error(r.stderr || `java exited with ${r.status}`);
    process.exit(2);
  }
  const byPath = new Map(files.map((f) => [resolve(f), f]));
  for (const line of r.stdout.split('\n').filter(Boolean)) {
    const o = JSON.parse(line);
    results.push({ file: byPath.get(o.file) ?? o.file, schema: id, valid: o.valid, errors: o.errors });
  }
}
report(results, asJson);
