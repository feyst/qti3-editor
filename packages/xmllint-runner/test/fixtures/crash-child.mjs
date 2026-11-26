// Test double for src/xmllint-child.mjs: dies with SIGSEGV for the first N jobs, then answers.
// State (how often it ran) lives in the file named by XMLLINT_TEST_COUNTER.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

process.once('message', () => {
  const file = process.env.XMLLINT_TEST_COUNTER;
  const runs = existsSync(file) ? Number(readFileSync(file, 'utf8')) : 0;
  writeFileSync(file, String(runs + 1));
  if (runs < Number(process.env.XMLLINT_TEST_CRASHES)) process.kill(process.pid, 'SIGSEGV');
  process.send(
    { ok: true, result: { valid: true, errors: [], normalized: '', rawOutput: '' } },
    () => process.exit(0),
  );
});
