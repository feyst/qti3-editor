import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    // jsdom has no layout or image loading: the player's hotspot code throws from a promise while it
    // places things (`naturalWidth` of a missing image, an element that is not there yet). That is no bearing on what the tests here
    // check (scores and outcomes), so only these are let through.
    onUnhandledError: (error) =>
      /naturalWidth|reading 'addEventListener'/.test(error.message) ? false : undefined,
  },
});
