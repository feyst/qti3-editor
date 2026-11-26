import { defineConfig, devices } from '@playwright/test';

// Chromium only: the File System Access path and IndexedDB handle persistence need a real
// Chromium. Firefox/Safari behaviour (download mode) is forced with `mode: 'download'`.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github']] : 'list',
  use: { baseURL: 'http://localhost:4175' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm exec vite --config e2e/harness/vite.config.ts',
    url: 'http://localhost:4175',
    reuseExistingServer: !process.env['CI'],
  },
});
