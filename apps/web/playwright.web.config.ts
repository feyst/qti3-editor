// The recovery of several tabs on the real web platform (IndexedDB, Web Locks, file handles): the build
// of `vite build`, not the e2e build with its memory platform. E2E_PORT / E2E_OUT as in the other config.
import { defineConfig, devices } from '@playwright/test';

const port = process.env['E2E_PORT'] ?? '4174';
const out = process.env['E2E_OUT'] ?? 'dist-e2e-web';

export default defineConfig({
  testDir: './e2e-web',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    // The specs find things by their English texts: the app follows the browser's language.
    locale: 'en-US',
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: `pnpm exec vite build --outDir ${out} && pnpm exec vite preview --outDir ${out} --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
});
