import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Compiling the 18 MB ASI schema and validating the official corpus take a while.
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
