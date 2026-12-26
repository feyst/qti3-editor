import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

// E2E_PORT / E2E_OUT let parallel agents each build and serve their own copy.
const port = process.env['E2E_PORT'] ?? '4173';
const out = process.env['E2E_OUT'] ?? 'dist-e2e';

// E2E_PREBUILT=1 serves an existing build of E2E_OUT (made by `vite build --mode e2e --outDir <E2E_OUT>`)
// and does not build: the build takes a minute or more on a busy machine. It fails hard when the build is
// missing or older than the source it was made from, so a run never tests an old build.
const here = dirname(fileURLToPath(import.meta.url));
const prebuilt = process.env['E2E_PREBUILT'] === '1';
const outDir = resolve(here, out);

function newestSource(dir: string): number {
  let newest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('dist-'))
      continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) newest = Math.max(newest, newestSource(path));
    else if (!/\.(test|spec)\.[tj]sx?$/.test(entry.name))
      newest = Math.max(newest, statSync(path).mtimeMs);
  }
  return newest;
}

function checkPrebuilt(): void {
  const marker = join(outDir, 'index.html');
  if (!existsSync(marker))
    throw new Error(
      `E2E_PREBUILT=1 but there is no build in ${outDir}: run vite build --mode e2e first.`,
    );
  const built = statSync(marker).mtimeMs;
  const repo = resolve(here, '../..');
  const sources = [
    join(here, 'src'),
    ...readdirSync(join(repo, 'packages')).map((p) => join(repo, 'packages', p, 'src')),
  ].filter(existsSync);
  const newest = Math.max(
    ...sources.map(newestSource),
    statSync(join(here, 'index.html')).mtimeMs,
    statSync(join(here, 'vite.config.ts')).mtimeMs,
  );
  if (newest > built)
    throw new Error(
      `E2E_PREBUILT=1 but the build in ${outDir} is older than the source: build again.`,
    );
}
if (prebuilt) checkPrebuilt();

// E2E_PART=k/n runs every n-th spec file, starting at the k-th: CI's shards. --shard cuts the files in
// alphabetical blocks, which put 60% of the test time in the first half (the a11y sweeps); taking
// turns gives parts of about the same length.
const [part = 1, parts = 1] = (process.env['E2E_PART'] ?? '1/1').split('/').map(Number);
if (!(part >= 1 && part <= parts)) throw new Error('E2E_PART must be k/n with 1 <= k <= n');
const specs = readdirSync(join(here, 'e2e'))
  .filter((name) => name.endsWith('.spec.ts'))
  .sort()
  .filter((_, i) => i % parts === part - 1);

// Chromium and WebKit: macOS and Linux run the app in a WebKit webview (ADR 0004).
export default defineConfig({
  testDir: './e2e',
  ...(parts > 1 ? { testMatch: specs.map((name) => `**/${name}`) } : {}),
  // Ten agents share one machine at load 40 and more: a key press can take 30 s there. Only failing
  // tests get slower, passing ones are as fast as before.
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env['CI'],
  // Tests tagged @slow run only with E2E_SLOW=1.
  ...(process.env['E2E_SLOW'] ? {} : { grepInvert: /@slow/ }),
  retries: process.env['CI'] ? 1 : 0,
  // In CI a run over the time budget fails (e2e/budget-reporter.ts).
  reporter: process.env['CI']
    ? [['github'], ['html', { open: 'never' }], ['./e2e/budget-reporter.ts']]
    : 'list',
  use: {
    // The specs find things by their English texts: the app follows the browser's language.
    locale: 'en-US',
    baseURL: `http://localhost:${port}`,
    // A click on something that is not there fails in 15 s, not at the end of the test (60–120 s); 15 s is
    // still more than the expect timeout, so a busy machine is not a reason to fail.
    actionTimeout: 15_000,
    navigationTimeout: 15_000,
    trace: 'on-first-retry',
    // Axe measures colours mid-fade otherwise (menus fade in for 80 ms).
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // WebKit runs only the tests tagged @webkit: the places where it differed before (focus after a
    // dialog, menus, caret and selection, scrolling, dragging, the Citolab player, downloads, SVG).
    // Tag with test(title, { tag: '@webkit' }, ...); the title and its spec refs stay as they are.
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, grep: /@webkit/ },
  ],
  webServer: {
    command: prebuilt
      ? `pnpm exec vite preview --mode e2e --outDir ${out} --port ${port}`
      : `pnpm exec vite build --mode e2e --outDir ${out} && pnpm exec vite preview --mode e2e --outDir ${out} --port ${port}`,
    url: `http://localhost:${port}`,
    // Never reuse: a vite preview left on the port would serve an old build to the run. A busy port fails hard.
    reuseExistingServer: false,
  },
});
