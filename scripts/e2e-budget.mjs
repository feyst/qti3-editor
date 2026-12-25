#!/usr/bin/env node
// Budget of the e2e suite of apps/web (e2e-snoeiplan step 4; the whole suite under 10 minutes):
// at most 250 tests in Chromium and at most 25 in WebKit, where only tests tagged @webkit run
// (playwright.config.ts `grep`). Counts with `playwright test --list`, which runs nothing and
// starts no server. A new e2e has to say what only a real browser shows; otherwise it belongs in
// vitest. Usage: node scripts/e2e-budget.mjs
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'apps', 'web');
const BUDGET = { chromium: 250, webkit: 25 };

/** The number of tests `playwright test --list` gives for one project. */
function count(project) {
  const args = [
    'exec',
    'playwright',
    'test',
    '--list',
    // With CI set the config picks the github reporter, which prints no total.
    '--reporter=list',
    '--pass-with-no-tests',
    `--project=${project}`,
  ];
  const run = spawnSync('pnpm', args, {
    cwd: web,
    encoding: 'utf8',
    // The listing must not depend on a build: E2E_PREBUILT would check for one.
    env: { ...process.env, E2E_PREBUILT: '' },
  });
  const out = `${run.stdout}\n${run.stderr}`;
  const total = /Total: (\d+) tests? in \d+ files?/.exec(out);
  if (run.status !== 0 || !total) {
    process.stderr.write(out);
    throw new Error(`playwright test --list --project=${project} failed`);
  }
  return Number(total[1]);
}

let over = false;
for (const [project, budget] of Object.entries(BUDGET)) {
  const n = count(project);
  const ok = n <= budget;
  if (!ok) over = true;
  console.log(
    `${project}: ${String(n)} tests (budget ${String(budget)})${ok ? '' : '  OVER BUDGET'}`,
  );
}
if (over) {
  console.error(
    'The e2e suite is over its budget. Merge tests into flows with test.step, or move what is not browser-only to vitest.',
  );
  process.exit(1);
}
