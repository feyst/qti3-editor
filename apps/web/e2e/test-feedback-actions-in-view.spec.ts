// Feedback on Test score (walkthrough shared text 23 Dec, K10): Text… and Delete of a feedback row
// stay in view, also when the sheet is too narrow for the whole table and it scrolls sideways.
import { expect, test } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

test('Text… and Delete of a feedback row stay in view on a narrow sheet', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await openApp(page);
  await page.locator('[data-start-tile="test"]').focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
  await page.getByRole('tab', { name: 'Test score' }).click();
  await page.locator('[data-score-add-feedback]').click();
  const dialog = page.getByRole('dialog', { name: 'Add feedback' });
  await dialog.getByRole('textbox', { name: 'Title (leave empty to show none)' }).fill('Well done');
  await dialog.getByRole('button', { name: 'Add feedback' }).click();
  await page.getByRole('button', { name: 'Back to Test score' }).click();

  const row = page.locator('[data-test-sheet="score"] [data-feedback]');
  await expect(row).toHaveCount(1);
  for (const width of [1400, 1100]) {
    await page.setViewportSize({ width, height: 900 });
    const scroll = await page.locator('.qe-to-tablescroll').boundingBox();
    for (const button of [
      row.getByRole('button', { name: 'Text of Well done…' }),
      row.getByRole('button', { name: /^Delete/ }),
    ]) {
      await expect(button).toBeInViewport({ ratio: 1 });
      const box = await button.boundingBox();
      expect(box && scroll && box.x + box.width <= scroll.x + scroll.width + 1, String(width)).toBe(
        true,
      );
    }
  }
  await expectNoAxeViolations(page, 'feedback table, narrow');
});
