# @qti3-editor/xmllint-runner

libxml2 in a child process, started again after a crash. MIT, Node only,
for tests and tools (`packages/conformance`, `packages/qti-model/test`, `spec/tools/validate.mjs`).
Never imported by `packages/qti-model/src` or by app code (ADR 0017, addendum); ESLint enforces it.

```js
import { runXmllint, memoryPages, XmllintCrashError } from '@qti3-editor/xmllint-runner';

const { valid, errors, normalized } = await runXmllint({ xml, schema, preload }); // validateXML options
const c14n = (await runXmllint({ xml, normalization: 'c14n' })).normalized;
```

Two engines, both libxml2. Named documents against one schema are validated by a long-lived child
with libxml2-wasm (`validator.mjs`), which compiles the schema once per process; the xmllint tool
parses the 18 MB ASI schema again on every run (about 4 s). Errors are worded as xmllint words them.
An attribute or element with an undeclared namespace prefix is refused as a parser error. All other
jobs (C14N) run xmllint-wasm in a short-lived child (`child.mjs`).

Why a child: xmllint-wasm 5.3.0 starts a `worker_threads` Worker per call and terminates it right after the
result. On Node 24 that now and then kills the process with SIGSEGV in a V8 `WorkerThread`. In a
child only the child is lost: the call is retried (3 tries, each logged as a warning and counted in
`childCrashes`); if every try crashes it throws `XmllintCrashError`, which is never a validation
result. Background and measurements: docs/team/conformance-tester.md.

`spec/tools/validate.mjs` imports the runner by relative path, so `pnpm install` must have run.
