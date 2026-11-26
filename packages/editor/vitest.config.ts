import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The corpus tests compile the ASI schema in WebAssembly and validate hundreds of items.
    testTimeout: 300_000,
    hookTimeout: 600_000,
  },
});
