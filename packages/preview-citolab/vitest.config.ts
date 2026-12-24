import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Local runs share the machine with the author's other work: use at most a quarter of the cores.
    ...(process.env.CI ? {} : { maxWorkers: Math.max(1, Math.floor(availableParallelism() / 4)) }),
    environment: 'jsdom',
    // jsdom has no layout or image loading: the player's hotspot code throws from a promise while it
    // places things (`naturalWidth` of a missing image, an element that is not there yet). That is no bearing on what the tests here
    // check (scores and outcomes), so only these are let through.
    onUnhandledError: (error) =>
      /naturalWidth|reading 'addEventListener'/.test(error.message) ? false : undefined,
  },
});
