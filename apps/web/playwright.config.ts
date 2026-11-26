import { defineConfig, devices } from '@playwright/test';

// Chromium and WebKit: macOS and Linux run the app in a WebKit webview (ADR 0004).
export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
    // Axe measures colours mid-fade otherwise (menus fade in for 80 ms).
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'pnpm exec vite build --mode e2e && pnpm exec vite preview --mode e2e',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env['CI'],
  },
});
