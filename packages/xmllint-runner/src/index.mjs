import { fork } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Runs xmllint-wasm in a short-lived child process instead of in the calling process.
 *
 * Why: `validateXML` of xmllint-wasm starts a `worker_threads` Worker per call and terminates it
 * right after the result. On Node 24 that now and then kills the whole process with SIGSEGV in a V8
 * background `WorkerThread` (same faulting instruction every time, seen about once in a dozen
 * suite runs under load; see docs/team/conformance-tester.md). In-process that takes the vitest
 * worker, and with it every test of that file, down. In a child it only loses the child, which
 * we start again; a crash that keeps coming back fails the call loudly (no silent pass).
 *
 * Node only, for tests and tools; never imported by `packages/qti-model/src` (ADR 0017, addendum).
 */

/** Memory page constants of xmllint-wasm (one page is 64 KiB), re-exported for the job options. */
export const memoryPages = createRequire(import.meta.url)('xmllint-wasm').memoryPages;

/** Crashes of the child seen in this process (a signal or exit without reply). */
export const childCrashes = { count: 0, last: undefined };

/** Thrown when the child died every time; never a validation result. */
export class XmllintCrashError extends Error {
  constructor(message) {
    super(message);
    this.name = 'XmllintCrashError';
  }
}

// Not `new URL(..., import.meta.url)`: under vitest's jsdom environment the global `URL` is jsdom's,
// which turns that into an http URL ("The URL must be of scheme file").
const DEFAULT_SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'child.mjs');

function attempt(job, script) {
  return new Promise((resolve) => {
    // Plain `node`, not the caller's execArgv: the child must not inherit coverage or inspector.
    const child = fork(script, [], { execArgv: [], serialization: 'advanced', stdio: 'inherit' });
    let reply;
    child.once('message', (m) => {
      reply = m;
    });
    child.once('error', (e) => {
      resolve({ crash: `could not start child: ${e.message}` });
    });
    child.once('exit', (code, signal) => {
      const how = signal ? `signal ${signal}` : `code ${String(code)}`;
      resolve(reply ?? { crash: `child exited without a result (${how})` });
    });
    child.send(job, (e) => {
      if (e) resolve({ crash: `could not send the job: ${e.message}` });
    });
  });
}

const XMLLINT_VERSION = createRequire(import.meta.url)('xmllint-wasm/package.json').version;

export { loadSchemaSet } from './schema-set.mjs';

/**
 * Result cache. A run of xmllint is a pure function of its job and the xmllint-wasm version, and one
 * run costs seconds because the ASI schema is parsed again every time (about 4 s of CPU, whatever the
 * number of documents). A validation against a schema is cached per document: a batch only runs the
 * documents that were not seen with this schema before, so two tests that validate overlapping sets
 * share the work. Other jobs (C14N) are cached whole. Any change to a document, a schema file or the
 * version is a miss and runs xmllint for real. Also on in CI (a pure function; the workflow keeps the
 * directory between runs, and the Xerces job validates independently). Off with XMLLINT_CACHE=0; the
 * directory is XMLLINT_CACHE_DIR (default `node_modules/.cache/xmllint-runner` of this package).
 */
const cacheOn = process.env.XMLLINT_CACHE !== '0';
const cacheDir =
  process.env.XMLLINT_CACHE_DIR ??
  join(dirname(fileURLToPath(import.meta.url)), '../node_modules/.cache/xmllint-runner');

/** Cache hits and misses (documents, or whole jobs) seen in this process. */
export const cacheStats = { hits: 0, misses: 0 };

const sha = (...parts) => {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(part).update('\0');
  return hash.digest('hex');
};

/** The hash of a schema (18 MB for ASI), computed once per process for the same object. */
const schemaHashes = new WeakMap();
function schemaHash(value) {
  if (value === undefined || typeof value !== 'object') return sha(JSON.stringify(value ?? null));
  let hash = schemaHashes.get(value);
  if (!hash) schemaHashes.set(value, (hash = sha(JSON.stringify(value))));
  return hash;
}

function readCache(key) {
  try {
    return JSON.parse(readFileSync(join(cacheDir, `${key}.json`), 'utf8'));
  } catch {
    return undefined;
  }
}

function writeCache(key, value) {
  try {
    mkdirSync(cacheDir, { recursive: true });
    const file = join(cacheDir, `${key}.json`);
    const tmp = `${file}.${String(process.pid)}.tmp`;
    writeFileSync(tmp, JSON.stringify(value));
    renameSync(tmp, file);
  } catch {
    // A cache that cannot be written only costs time.
  }
}

/** The job in a child process, again after a crash. */
async function run(job, { script = DEFAULT_SCRIPT, attempts = 3 }) {
  let last = '';
  for (let i = 1; i <= attempts; i++) {
    const r = await attempt(job, script);
    if ('crash' in r) {
      last = r.crash;
      childCrashes.count++;
      childCrashes.last = r.crash;
      console.warn(
        `xmllint-wasm child crashed (attempt ${String(i)}/${String(attempts)}): ${last}`,
      );
      continue;
    }
    if (!r.ok) throw Object.assign(new Error(r.message), { code: r.code });
    return r.result;
  }
  throw new XmllintCrashError(
    `xmllint-wasm crashed ${String(attempts)} times in a row (${last}); not a validation result`,
  );
}

/** The documents of a job that can be cached one by one: named, each name once, against a schema. */
function namedDocuments(job) {
  if (job.schema === undefined || job.normalization || !Array.isArray(job.xml)) return undefined;
  if (job.xml.some((d) => typeof d !== 'object')) return undefined;
  if (new Set(job.xml.map((d) => d.fileName)).size !== job.xml.length) return undefined;
  return job.xml;
}

/** The name of a document does not change its result: stored as a placeholder in the messages. */
const NAME = '\u0001';

async function runPerDocument(job, docs, options) {
  const base = sha(XMLLINT_VERSION, schemaHash(job.schema), schemaHash(job.preload));
  const keys = docs.map((d) => sha(base, d.contents));
  const found = keys.map(readCache);
  const misses = docs.filter((_, i) => !found[i]);
  cacheStats.hits += docs.length - misses.length;
  cacheStats.misses += misses.length;
  let stray = [];
  if (misses.length > 0) {
    const r = await run({ ...job, xml: misses }, options);
    const names = new Set(misses.map((d) => d.fileName));
    stray = r.errors.filter((e) => !names.has(e.loc?.fileName));
    // An error that names no document cannot be stored with one: then nothing of this run is kept.
    const attributed = stray.every((e) => /fails to validate$/.test(e.rawMessage.trim()));
    docs.forEach((d, i) => {
      if (found[i]) return;
      found[i] = r.errors
        .filter((e) => e.loc?.fileName === d.fileName)
        .map((e) => ({
          rawMessage: e.rawMessage.replaceAll(d.fileName, NAME),
          message: e.message.replaceAll(d.fileName, NAME),
          lineNumber: e.loc.lineNumber,
        }));
      if (attributed) writeCache(keys[i], found[i]);
    });
  }
  const errors = docs.flatMap((d, i) =>
    found[i].map((e) => ({
      rawMessage: e.rawMessage.replaceAll(NAME, d.fileName),
      message: e.message.replaceAll(NAME, d.fileName),
      loc: { fileName: d.fileName, lineNumber: e.lineNumber },
    })),
  );
  errors.push(...stray);
  return { valid: errors.length === 0, errors, normalized: '', rawOutput: '' };
}

/**
 * Runs xmllint once (validation, or C14N with `normalization`). Throws xmllint's own error for input
 * it cannot handle (a schema that does not compile), `XmllintCrashError` when the child crashed on
 * every try.
 * @param {import('./index.d.mts').XmllintJob} job
 * @param {import('./index.d.mts').XmllintRunOptions} [options]
 * @returns {Promise<import('./index.d.mts').XmllintResult>}
 */
export async function runXmllint(job, options = {}) {
  // A test of the runner itself passes its own child script: never cached.
  if (!cacheOn || (options.script ?? DEFAULT_SCRIPT) !== DEFAULT_SCRIPT) return run(job, options);
  const docs = namedDocuments(job);
  if (docs) return runPerDocument(job, docs, options);
  const key = sha(XMLLINT_VERSION, JSON.stringify(job));
  const hit = readCache(key);
  if (hit) {
    cacheStats.hits++;
    return hit;
  }
  cacheStats.misses++;
  const result = await run(job, options);
  writeCache(key, result);
  return result;
}
