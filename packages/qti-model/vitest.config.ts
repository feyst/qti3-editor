import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The XSD tests compile the 18 MB ASI schema in WebAssembly and validate ~340 documents.
    testTimeout: 300_000,
    hookTimeout: 600_000,
  },
});
