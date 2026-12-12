import { defineConfig, devices } from '@playwright/test';

// E2E_PORT / E2E_OUT let parallel agents each build and serve their own copy.
const port = process.env['E2E_PORT'] ?? '4173';
const out = process.env['E2E_OUT'] ?? 'dist-e2e';

// Chromium and WebKit: macOS and Linux run the app in a WebKit webview (ADR 0004).
export default defineConfig({
  testDir: './e2e',
  // Ten agents share one machine at load 40 and more: a key press can take 30 s there. Only failing
  // tests get slower, passing ones are as fast as before.
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
    // Axe measures colours mid-fade otherwise (menus fade in for 80 ms).
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: `pnpm exec vite build --mode e2e --outDir ${out} && pnpm exec vite preview --mode e2e --outDir ${out} --port ${port}`,
    url: `http://localhost:${port}`,
    // Never reuse: a vite preview left on the port would serve an old build to the run. A busy port fails hard.
    reuseExistingServer: false,
  },
});
