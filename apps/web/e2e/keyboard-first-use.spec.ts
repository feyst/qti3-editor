import { expect, test } from './fixtures';
import { openApp, press } from './helpers';

/** First use with the keyboard only (walkthrough-toetsenbord-2026-12-23): no mouse anywhere. */
test.describe('First use with the keyboard only', () => {
  test(
    'start, multiple choice, correct answer, points, feedback, preview, save, reopen',
    { tag: '@webkit' },
    async ({ page }) => {
      await openApp(page);
      const announcer = page.locator('[data-announcer]');
      const focused = page.locator(':focus');

      await press(page, 'Enter'); // the first tile is the item
      await expect(focused).toHaveAttribute('aria-label', 'Item text');
      await page.keyboard.type('Which river is the longest in the Netherlands?');

      await press(page, 'Alt+q');
      await page.keyboard.type('Multiple choice');
      await press(page, 'Enter'); // in an open item the first hit is Insert > Question
      // The question was typed on the page already: the cursor goes to the first answer, not to the prompt.
      await expect(focused).toHaveAccessibleName('Answer A');
      await page.keyboard.type('The Rhine');
      await press(page, 'Enter');
      await page.keyboard.type('The Meuse');
      await press(page, 'Enter');
      await page.keyboard.type('The IJssel');
      await expect(focused).toHaveAccessibleName('Answer C');

      for (let i = 0; i < 4; i++) await press(page, 'Shift+Tab');
      await expect(focused).toHaveAccessibleName('Mark correct, answer A');
      await press(page, 'Space');
      await expect(focused).toHaveAttribute('aria-pressed', 'true');
      await expect(announcer).toContainText('“The Rhine” is correct. 1 correct.');

      await press(page, 'Control+Shift+4');
      await expect(announcer).toContainText('Scoring view');
      await press(page, 'Tab');
      await press(page, 'Tab');
      await expect(focused).toHaveAccessibleName('Points for Question 1');
      await page.keyboard.type('2');

      await press(page, 'Control+Shift+1');
      await press(page, 'Alt+q');
      await page.keyboard.type('Add feedback');
      await press(page, 'Enter');
      // The dialog always opens on its first field.
      await expect(page.getByRole('radio', { name: 'Under the question' })).toBeFocused();
      for (let i = 0; i < 2; i++) await press(page, 'Tab');
      await expect(page.getByRole('button', { name: 'Add feedback' })).toBeFocused();
      await press(page, 'Enter');
      await expect(announcer).toContainText('Feedback inserted.');

      await press(page, 'Control+F2');
      // The focus is on a control of the preview, never on the page behind it.
      await expect(page.locator('[data-citolab-preview]:focus-within')).toHaveCount(1);
      await expect(
        page.locator('[aria-live]').filter({ hasText: 'The preview started.' }).first(),
      ).toBeAttached();
      await press(page, 'Control+Shift+1');
      await expect(focused).toHaveAttribute('aria-label', 'Item text');

      await press(page, 'Control+s');
      await press(page, 'Control+a');
      await page.keyboard.type('rivers');
      await page.evaluate(() => {
        (
          window as unknown as { __qti3: { controller: { nextPick(p: string): void } } }
        ).__qti3.controller.nextPick('/Documents/rivers.zip');
      });
      await press(page, 'Enter');
      await expect(
        page
          .locator('footer, [role="status"]')
          .getByText(/^Saved/)
          .first(),
      ).toBeVisible();
      await expect(focused).toHaveAttribute('aria-label', 'Item text');

      const pickAgain = () =>
        page.evaluate(() => {
          (
            window as unknown as { __qti3: { controller: { nextPick(p: string): void } } }
          ).__qti3.controller.nextPick('/Documents/rivers.zip');
        });
      // What is open already is not opened a second time.
      await pickAgain();
      await press(page, 'Control+o');
      await expect(announcer).toContainText('rivers is already open.');
      await expect(page.getByRole('tab', { selected: true }).first()).toBeFocused();

      // Close it, then reopen: a package nothing was adapted in does not open its empty lists (ADR 0051).
      await press(page, 'Alt+q');
      await page.keyboard.type('Close package');
      await press(page, 'Enter');
      await expect(page.getByRole('treeitem')).toHaveCount(0);
      await pickAgain();
      await press(page, 'Control+o');
      const adapted = page.locator('[data-arrival] [data-report-part="adapted"]');
      await expect(adapted).toContainText('Adapted (0)');
      await expect(adapted).not.toContainText('Nothing had to be adapted.');
      await page.locator('[data-arrival] [data-report-part="adapted"] button').focus();
      await press(page, 'Enter');
      await expect(adapted).toContainText('Nothing had to be adapted.');
    },
  );
});
