import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Local runs share the machine with the author's other work: use at most a quarter of the cores.
    ...(process.env.CI ? {} : { maxWorkers: Math.max(1, Math.floor(availableParallelism() / 4)) }),
    include: ['src/**/*.test.ts'],
    // Compiling the 18 MB ASI schema and validating the official corpus take a while.
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
