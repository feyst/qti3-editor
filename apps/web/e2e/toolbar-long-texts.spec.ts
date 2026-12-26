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

/**
 * Longer languages (the pseudo language is 40% longer than English; Chinese has the narrowest
 * measure) at the laptop sizes: nothing of the menu bar or a toolbar is cut off (WCAG 1.4.10).
 */
test('the menu bar and the toolbars stay whole in long languages at 1024 and 1280 px', async ({
  page,
}) => {
  const open = async (language: string, tile: 'item' | 'test', width: number) => {
    await page.setViewportSize({ width, height: 768 });
    await page.evaluate((code) => {
      localStorage.setItem('qti3-editor.language', code);
    }, language);
    await page.reload();
    await page.locator(`[data-start-tile="${tile}"]`).click();
  };
  /** The names of what is cut off or sticks out, the height of the bar and the page's overflow. */
  const measure = (selector: string) =>
    page.locator(selector).evaluate((bar) => {
      const edge = bar.getBoundingClientRect();
      return {
        cut: [...bar.querySelectorAll<HTMLElement>(':scope > button, [role="menuitem"]')]
          .filter((b) => {
            const box = b.getBoundingClientRect();
            return box.width > 0 && (b.scrollWidth > b.clientWidth || box.right > edge.right + 0.5);
          })
          .map((b) => b.textContent),
        oneRow: edge.height < 50,
        sideways: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
  const whole = { cut: [], oneRow: true, sideways: false };
  await page.goto('/');

  await open('en-XA', 'item', 1024);
  await expect.poll(() => measure('.qe-menubar')).toEqual(whole);
  await open('de', 'item', 1024);
  await expect.poll(() => measure('.qe-toolbar:not(.qe-toolbar-overflow)')).toEqual(whole);
  // The toolbar of the test outline: its buttons move into More actions instead of being cut off.
  for (const language of ['zh-Hans', 'nl', 'de', 'fr', 'es']) {
    await open(language, 'test', 1024);
    await expect.poll(() => measure('.qe-toolbar-overflow'), language).toEqual(whole);
  }
  // The packing list: the three tabs of the Properties panel wrap.
  await open('en-XA', 'item', 1280);
  await expect(page.locator('[role="document"]')).toBeFocused();
  await page.keyboard.press('Control+Shift+P');
  await expect(page.locator('.qe-side-right [role="tab"]')).toHaveCount(3);
  await expect.poll(() => measure('.qe-menubar')).toEqual(whole);
});
