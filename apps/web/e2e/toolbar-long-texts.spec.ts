import { expect, test } from '@playwright/test';

// German has the longest button texts of the translations.
test.use({ locale: 'de-DE', viewport: { width: 1366, height: 768 } });

test('the buttons of the test outline are never cut off', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Test/ }).click();
  const bar = page.locator('.qe-toolbar-overflow');
  await expect(bar.getByRole('button').first()).toBeVisible();
  await expect
    .poll(() =>
      bar.evaluate((el) =>
        [...el.querySelectorAll(':scope > button')]
          .filter(
            (b) =>
              b.scrollWidth > b.clientWidth ||
              b.getBoundingClientRect().right > el.getBoundingClientRect().right,
          )
          .map((b) => b.textContent),
      ),
    )
    .toEqual([]);
});
