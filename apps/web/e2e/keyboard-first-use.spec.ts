import { expect, test } from './fixtures';
import { waitForIdle } from './idle';
import { openApp } from './helpers';

/** First use with the keyboard only (walkthrough-toetsenbord-2026-12-23): no mouse anywhere. */
test.describe('First use with the keyboard only', () => {
  test(
    'start, multiple choice, correct answer, points, feedback, preview, save, reopen',
    { tag: '@webkit' },
    async ({ page }) => {
      await openApp(page);
      const announcer = page.locator('[data-announcer]');
      const focused = page.locator(':focus');

      await page.keyboard.press('Enter'); // the first tile is the item
      await expect(focused).toHaveAttribute('aria-label', 'Item text');
      await page.keyboard.type('Which river is the longest in the Netherlands?');

      await page.keyboard.press('Alt+q');
      await page.keyboard.type('Multiple choice');
      await page.keyboard.press('Enter'); // in an open item the first hit is Insert > Question
      // The question was typed on the page already: the cursor goes to the first answer, not to the prompt.
      await expect(focused).toHaveAccessibleName('Answer A');
      await page.keyboard.type('The Rhine');
      await page.keyboard.press('Enter');
      await page.keyboard.type('The Meuse');
      await page.keyboard.press('Enter');
      await page.keyboard.type('The IJssel');
      await expect(focused).toHaveAccessibleName('Answer C');

      for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+Tab');
      await expect(focused).toHaveAccessibleName('Mark correct, answer A');
      await page.keyboard.press('Space');
      await expect(focused).toHaveAttribute('aria-pressed', 'true');
      await expect(announcer).toContainText('“The Rhine” is correct. 1 correct.');

      await page.keyboard.press('Control+Shift+4');
      await expect(announcer).toContainText('Scoring view');
      // The view puts the focus a few frames later: a Tab before that is lost on a busy machine.
      await waitForIdle(page);
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await expect(focused).toHaveAccessibleName('Points for Question 1');
      await page.keyboard.type('2');

      await page.keyboard.press('Control+Shift+1');
      await page.keyboard.press('Alt+q');
      await page.keyboard.type('Add feedback');
      await page.keyboard.press('Enter');
      // The dialog always opens on its first field.
      await expect(page.getByRole('radio', { name: 'Under the question' })).toBeFocused();
      for (let i = 0; i < 2; i++) await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: 'Add feedback' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(announcer).toContainText('Feedback inserted.');

      await page.keyboard.press('Control+F2');
      // The focus is on a control of the preview, never on the page behind it.
      await expect(page.locator('[data-citolab-preview] :focus')).toHaveCount(1);
      await expect(
        page.locator('[aria-live]').filter({ hasText: 'The preview started.' }).first(),
      ).toBeAttached();
      await page.keyboard.press('Control+Shift+1');
      await expect(focused).toHaveAttribute('aria-label', 'Item text');

      await page.keyboard.press('Control+s');
      await page.keyboard.press('Control+a');
      await page.keyboard.type('rivers');
      await page.evaluate(() => {
        (
          window as unknown as { __qti3: { controller: { nextPick(p: string): void } } }
        ).__qti3.controller.nextPick('/Documents/rivers.zip');
      });
      await page.keyboard.press('Enter');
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
      await page.keyboard.press('Control+o');
      await expect(announcer).toContainText('rivers is already open.');
      await expect(page.getByRole('tab', { selected: true }).first()).toBeFocused();

      // Close it, then reopen: a package nothing was adapted in does not open its empty lists (ADR 0051).
      await page.keyboard.press('Alt+q');
      await page.keyboard.type('Close package');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('treeitem')).toHaveCount(0);
      await pickAgain();
      await page.keyboard.press('Control+o');
      const adapted = page.locator('[data-arrival] [data-report-part="adapted"]');
      await expect(adapted).toContainText('Adapted (0)');
      await expect(adapted).not.toContainText('Nothing had to be adapted.');
      await page.locator('[data-arrival] [data-report-part="adapted"] button').focus();
      await page.keyboard.press('Enter');
      await expect(adapted).toContainText('Nothing had to be adapted.');
    },
  );
});
