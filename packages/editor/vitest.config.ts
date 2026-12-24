import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Local runs share the machine with the author's other work: use at most a quarter of the cores.
    ...(process.env.CI ? {} : { maxWorkers: Math.max(1, Math.floor(availableParallelism() / 4)) }),
    // One module graph per worker instead of one per file: the tests share no state through modules
    // (checked with --sequence.shuffle), so the imports are paid once.
    isolate: false,
    setupFiles: ['test/setup.ts'],
    // The corpus tests compile the ASI schema in WebAssembly and validate hundreds of items.
    testTimeout: 300_000,
    hookTimeout: 600_000,
  },
});
