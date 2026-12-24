import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Local runs share the machine with the author's other work: use at most a quarter of the cores.
    ...(process.env.CI ? {} : { maxWorkers: Math.max(1, Math.floor(availableParallelism() / 4)) }),
    include: ['test/**/*.test.ts'],
    // Each test starts child processes (and one a whole vitest run).
    testTimeout: 60_000,
  },
});
