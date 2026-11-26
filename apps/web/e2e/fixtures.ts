import { test as base, expect } from '@playwright/test';

export * from '@playwright/test';

/**
 * Every test fails on an uncaught page error (for example "Maximum call stack size exceeded"):
 * such an error is a bug even when the visible result looks right.
 */
export const test = base.extend<{ pageErrors: undefined }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => {
        errors.push(`${error.name}: ${error.message}\n${error.stack ?? ''}`);
      });
      await use(undefined);
      expect(errors, 'uncaught page errors').toEqual([]);
    },
    { auto: true },
  ],
});
