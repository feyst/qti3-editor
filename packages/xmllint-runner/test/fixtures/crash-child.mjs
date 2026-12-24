// Test double for src/xmllint-child.mjs: dies on a signal for the first N jobs, then answers. SIGKILL, not SIGSEGV: a core dump
// of the child takes tens of seconds on some machines (WSL) and tests nothing more.
// State (how often it ran) lives in the file named by XMLLINT_TEST_COUNTER.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

process.once('message', () => {
  const file = process.env.XMLLINT_TEST_COUNTER;
  const runs = existsSync(file) ? Number(readFileSync(file, 'utf8')) : 0;
  writeFileSync(file, String(runs + 1));
  if (runs < Number(process.env.XMLLINT_TEST_CRASHES)) process.kill(process.pid, 'SIGKILL');
  process.send(
    { ok: true, result: { valid: true, errors: [], normalized: '', rawOutput: '' } },
    () => process.exit(0),
  );
});
