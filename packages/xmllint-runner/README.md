# @qti3-editor/xmllint-runner

Runs xmllint-wasm in a short-lived child process and starts it again after a crash. MIT, Node only,
for tests and tools (`packages/conformance`, `packages/qti-model/test`, `spec/tools/validate.mjs`).
Never imported by `packages/qti-model/src` or by app code (ADR 0017, addendum); ESLint enforces it.

```js
import { runXmllint, memoryPages, XmllintCrashError } from '@qti3-editor/xmllint-runner';

const { valid, errors, normalized } = await runXmllint({ xml, schema, preload }); // validateXML options
const c14n = (await runXmllint({ xml, normalization: 'c14n' })).normalized;
```

Why: xmllint-wasm 5.3.0 starts a `worker_threads` Worker per call and terminates it right after the
result. On Node 24 that now and then kills the process with SIGSEGV in a V8 `WorkerThread`. In a
child only the child is lost: the call is retried (3 tries, each logged as a warning and counted in
`childCrashes`); if every try crashes it throws `XmllintCrashError`, which is never a validation
result. Background and measurements: docs/team/conformance-tester.md.

`spec/tools/validate.mjs` imports the runner by relative path, so `pnpm install` must have run.
