import { fork } from 'node:child_process';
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

/**
 * Runs xmllint once (validation, or C14N with `normalization`). Throws xmllint's own error for input it cannot handle (a schema that does
 * not compile), `XmllintCrashError` when the child crashed on every try.
 * @param {import('./index.d.mts').XmllintJob} job
 * @param {import('./index.d.mts').XmllintRunOptions} [options]
 * @returns {Promise<import('./index.d.mts').XmllintResult>}
 */
export async function runXmllint(job, options = {}) {
  const { script = DEFAULT_SCRIPT, attempts = 3 } = options;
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
