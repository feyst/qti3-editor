import { expect, test } from './fixtures';
import {
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  saveNewItem,
} from './helpers';

/** The first-use route for a teacher who sees badly (walkthrough-zicht-2026-12-23). */
test.describe('First use with low vision', () => {
  test('1.4.3 the current line of the packing list with a problem is readable in dark', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await openApp(page);
    await newItem(page);
    await saveNewItem(page);
    await press(page, 'Control+Shift+P');
    await expect(page.locator('.qe-pkg-state').first()).toBeVisible();
    await expectNoAxeViolations(page, 'packing list in dark');
  });

  test('1.4.10 at 400% the use of a line is set under its name, not in a column of letters', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 256 });
    await openApp(page);
    await newItem(page);
    await saveNewItem(page);
    await press(page, 'Control+Shift+P');
    const use = page.locator('.qe-pkg-luse').first();
    await use.scrollIntoViewIfNeeded();
    const box = await use.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(80);
  });

  test('1.4.10 at 400% an answer keeps the width of its text, its buttons go under it', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 256 });
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    const box = await page.getByRole('textbox', { name: 'Answer B' }).boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(120);
  });
});
