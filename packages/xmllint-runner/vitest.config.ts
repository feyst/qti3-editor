import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // Each test starts child processes (and one a whole vitest run).
    testTimeout: 60_000,
  },
});
