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

/**
 * The buttons for selected text take what room the toolbar has; the rest goes into a ⋯ menu, so
 * selecting text never adds a second row that would move the page under the pointer.
 */
test('selecting text never adds a toolbar row at 1024 and 1280 px', async ({ page }) => {
  const bar = page.locator('.qe-toolbar:not(.qe-toolbar-overflow)');
  const group = page.locator('.qe-contextgroup');
  const height = () => bar.evaluate((el) => el.getBoundingClientRect().height);
  await page.goto('/');
  for (const language of ['de', 'es', 'en']) {
    for (const width of [1280, 1024]) {
      await page.setViewportSize({ width, height: 768 });
      await page.evaluate((code) => {
        localStorage.setItem('qti3-editor.language', code);
      }, language);
      await page.reload();
      await page.locator('[data-start-tile="item"]').click();
      await expect(page.locator('[role="document"]')).toBeFocused();
      const before = await height();
      expect(before, `${language} ${String(width)}`).toBeLessThan(50);
      await page.keyboard.type('green leaf');
      await page.keyboard.press('Shift+Home');
      await expect(group.getByRole('button').first()).toBeVisible();
      await expect.poll(height, `${language} ${String(width)}`).toBe(before);
      // All four actions are there: on the bar or in the menu.
      const more = group.locator('[data-control-id="context.more"]');
      const shown = await group.locator('[data-control-id^="context.format."]').count();
      if (shown < 4) {
        await more.click();
        await expect(page.getByRole('menu').getByRole('menuitem')).toHaveCount(4 - shown);
        await page.keyboard.press('Escape');
      }
    }
  }
});

/**
 * The Properties panel at 1024 px in longer languages (WCAG 1.4.10): a wide table never makes the
 * panel scroll sideways, and a hint of a section never halves the lists under it.
 */
test('the Properties panel stays whole in long languages at 1024 px', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  const panel = page.locator('.qe-side-right');
  const open = async (language: string) => {
    await page.evaluate((code) => {
      localStorage.setItem('qti3-editor.language', code);
    }, language);
    await page.reload();
    await page.locator('[data-start-tile="item"]').click();
    await expect(page.locator('[role="document"]')).toBeFocused();
  };
  await page.goto('/');

  // Finnish headings are the widest over the table of a match question.
  await open('fi');
  await page.locator('[data-control-id="toolbar.insertQuestion"]').click();
  await page.getByRole('menu').getByRole('menuitem').nth(7).click();
  await page.locator('[data-control-id="toolbar.drawer.properties"]').click();
  await expect(panel.locator('table.qe-props-items')).toBeVisible();
  await expect
    .poll(() => panel.locator('.qe-tabpanel').evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBe(0);

  await open('de');
  await page.keyboard.type('text');
  await page.locator('[data-control-id="toolbar.drawer.properties"]').click();
  await panel.getByRole('tab').nth(2).click();
  // Open the sections down to the list of all ARIA attributes, closed by default.
  const list = panel.locator('select[data-control-id="page.aria.orientation"]');
  await expect(async () => {
    await panel.locator('[aria-expanded="false"]:not([aria-haspopup])').first().click();
    await expect(list).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect
    .poll(() => list.evaluate((el) => el.getBoundingClientRect().width))
    .toBeGreaterThan(200);
});
