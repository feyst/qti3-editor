import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // The XSD tests compile the 18 MB ASI schema in WebAssembly.
    testTimeout: 300_000,
    hookTimeout: 600_000,
  },
});
