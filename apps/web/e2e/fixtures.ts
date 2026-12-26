import { test as base, expect } from '@playwright/test';
import { SHORT_TIMER, trackTimers } from './idle';
import { settleXsdChecks } from './xsd';

export * from '@playwright/test';

/**
 * Every test fails on an uncaught page error (for example "Maximum call stack size exceeded"):
 * such an error is a bug even when the visible result looks right.
 */
export const test = base.extend<{ pageErrors: undefined }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      // For waitForIdle (idle.ts): the page counts the timers the app still has to run.
      await page.addInitScript(trackTimers, SHORT_TIMER);
      page.on('pageerror', (error) => {
        // Not a bug of the page: a ResizeObserver callback changed a size that is watched, and the
        // browser hands that change over a frame later. Only WebKit reports it here (the tooltips of
        // react-aria raise it). Exactly this text is passed over, nothing else.
        if (
          error.message.trim() === 'ResizeObserver loop completed with undelivered notifications.'
        )
          return;
        errors.push(`${error.name}: ${error.message}\n${error.stack ?? ''}`);
      });
      await use(undefined);
      // The XSD checks the test started (expectXsdValid): every document it made is valid. Waited for
      // first, so no check of this test is left for the next one.
      const invalid = await settleXsdChecks();
      expect(errors, 'uncaught page errors').toEqual([]);
      expect(invalid, 'documents that are not XSD-valid').toEqual([]);
    },
    { auto: true },
  ],
});
