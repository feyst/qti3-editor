import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/**
 * Runs xmllint-wasm in a short-lived child process instead of in the test worker.
 *
 * Why: `validateXML` of xmllint-wasm starts a `worker_threads` Worker per call and terminates it
 * right after the result. On Node 24 that now and then kills the whole process with SIGSEGV in a V8
 * background `WorkerThread` (same faulting instruction every time, seen about once in a dozen
 * suite runs under load; see docs/team/conformance-tester.md). In-process that takes the vitest
 * worker, and with it every test of that file, down. In a child it only loses the child, which
 * we start again; a crash that keeps coming back fails the call loudly (no silent pass).
 */
export interface XmllintJob {
  readonly xml: readonly { fileName: string; contents: string }[];
  readonly schema: readonly { fileName: string; contents: string }[];
  readonly preload: readonly { fileName: string; contents: string }[];
  readonly initialMemoryPages: number;
  readonly maxMemoryPages: number;
}

export interface XmllintIssue {
  readonly message: string;
  readonly loc: { readonly fileName: string; readonly lineNumber: number } | null;
}

export interface XmllintRunOptions {
  /** Child script; tests use a crashing one. */
  readonly script?: string;
  /** Tries before giving up on crashes (default 3). */
  readonly attempts?: number;
}

/** Crashes of the child seen in this process (a signal or exit without reply). */
export const childCrashes: { count: number; last: string | undefined } = {
  count: 0,
  last: undefined,
};

/** Thrown when the child died every time; never a validation result. */
export class XmllintCrashError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'XmllintCrashError';
  }
}

const DEFAULT_SCRIPT = fileURLToPath(new URL('./xmllint-child.mjs', import.meta.url));

type Reply =
  | { ok: true; errors: XmllintIssue[] }
  | { ok: false; message: string; code?: number }
  | { crash: string };

function attempt(job: XmllintJob, script: string): Promise<Reply> {
  return new Promise((resolve) => {
    // Plain `node`, not the test runner's execArgv: the child must not inherit coverage or inspector.
    const child = fork(script, [], { execArgv: [], serialization: 'advanced', stdio: 'inherit' });
    let reply: Reply | undefined;
    child.once('message', (m) => {
      reply = m as Reply;
    });
    child.once('error', (e) => resolve({ crash: `could not start child: ${e.message}` }));
    child.once('exit', (code, signal) => {
      resolve(
        reply ??
          ({
            crash: `child exited without a result (${signal ? `signal ${signal}` : `code ${String(code)}`})`,
          } as Reply),
      );
    });
    child.send(job, (e) => {
      if (e) resolve({ crash: `could not send the job: ${e.message}` });
    });
  });
}

/** Validates one batch; throws the validator's own error for bad input, `XmllintCrashError` for crashes. */
export async function runXmllint(
  job: XmllintJob,
  options: XmllintRunOptions = {},
): Promise<XmllintIssue[]> {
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
    return r.errors;
  }
  throw new XmllintCrashError(
    `xmllint-wasm crashed ${String(attempts)} times in a row (${last}); not a validation result`,
  );
}
