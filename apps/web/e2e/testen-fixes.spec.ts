// Findings of the hand test of 2026-12-23 (docs/testen.md): Check on a test says what the status bar
// says, in words of a test; Add items shows the file name on a second line.
import { expect, test } from './fixtures';
import { newItem, openApp, runCommand, saveNewItem } from './helpers';

test.describe('Hand test findings', () => {
  test('Check on a test says what the status bar says, in words of a test', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('A question without an answer key');
    // A short answer without a right answer is an error once the item is saved.
    await runCommand(page, 'Short answer', /Insert › Question › Short answer/, true);
    await page.keyboard.press('Escape'); // the popover for the accepted answers
    await saveNewItem(page);
    await page.getByRole('tab', { name: 'Start' }).click();
    await page.locator('[data-start-tile="test"]').click();
    await expect(page.getByRole('tab', { name: /New test/ })).toBeVisible();
    const status = page.locator('footer');
    await expect(status.getByRole('button', { name: /\d+ errors?/ })).toBeVisible();
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    const problems = page.locator('[data-region="problems"]');
    await expect(problems).not.toContainText('No problems in this item');
    await expect(problems.locator('[data-package-problems]')).toContainText(
      /rest of the package has \d+ things? to look at/,
    );
  });

  test('Add items shows the title, and the file name only on a second line', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Rivers of the Netherlands');
    await saveNewItem(page);
    await page.getByRole('tab', { name: 'Start' }).click();
    await page.locator('[data-start-tile="test"]').click();
    await page.getByRole('button', { name: 'Add items…' }).click();
    const row = page.locator('.qe-to-add-list li').first();
    await expect(row).toContainText('Rivers of the Netherlands');
    const title = await row.locator('span').first().boundingBox();
    const file = await row.locator('code').boundingBox();
    expect(title && file && file.y > title.y + title.height - 1).toBe(true);
  });
});
