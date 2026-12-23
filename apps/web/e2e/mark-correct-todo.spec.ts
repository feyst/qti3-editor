import { expect, test } from './fixtures';
import { openApp } from './helpers';

/** K6 of the vision walkthrough: the to-do "Mark the correct answer" goes as soon as the answer is marked (a short delay, not a stale state). */
test('the to-do about the correct answer goes after marking, and so does the count in the status bar', async ({
  page,
}) => {
  await openApp(page);
  await page.keyboard.press('Enter');
  await page.keyboard.type('Which river?');
  await page.keyboard.press('Alt+q');
  await page.keyboard.type('Multiple choice');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator(':focus')).toHaveAccessibleName('Answer A');
  await page.keyboard.type('Rhine');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Meuse');
  await page.keyboard.press('Enter');
  await page.keyboard.type('IJssel');
  await expect(page.getByText('Mark the correct answer.')).toBeVisible();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+Tab');
  await expect(page.locator(':focus')).toHaveAccessibleName('Mark correct, answer A');
  await page.keyboard.press('Space');
  await expect(page.getByText('Mark the correct answer.')).toHaveCount(0);
  await expect(page.locator('.qe-statusbar')).toContainText('No problems');
});

test('a list in Properties has the whole width of the column, its label above it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openApp(page);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Alt+q');
  await page.keyboard.type('Multiple choice');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const select = page.getByRole('combobox', { name: 'Scoring' });
  await expect(select).toBeVisible();
  const label = page.locator('.qe-prop-label').filter({ hasText: /^Scoring$/ });
  const [s, l, panel] = await Promise.all([
    select.boundingBox(),
    label.boundingBox(),
    page.locator('.qe-props, aside').first().boundingBox(),
  ]);
  if (!s || !l || !panel) throw new Error('Scoring list, its label or the panel has no box');
  expect(l.y + l.height).toBeLessThanOrEqual(s.y + 1);
  expect(s.width).toBeGreaterThan(panel.width * 0.8);
  // The chosen text fits in the list: nothing is cut off.
  const cut = await select.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  expect(cut).toBe(false);
});
