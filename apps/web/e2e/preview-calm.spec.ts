import { expect, test } from './fixtures';
import { expectNoAxeViolations, insertChoice, newItem, openApp, press } from './helpers';

/**
 * The Preview panel shows what a teacher checks when trying a question (Student needs first, then
 * attempts, feedback and solution); the rest is folded under More settings, and the name of the player is in About only (first-use walkthrough 2026-12-23, H7).
 */
test('Preview: what a teacher checks in sight, the rest under More settings, no product name', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.keyboard.type('Which pigment?');
  await press(page, 'Control+F2');
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
  await expect(page.locator('.qe-try')).not.toContainText('Citolab');

  const panel = page.locator('[data-sitting-props]');
  await expect(panel.locator('[data-sitting-needs]')).toBeVisible();
  await expect(panel.locator('[data-control-id="sitting.maxAttempts"]')).toBeVisible();
  await expect(panel.locator('[data-control-id="sitting.showFeedback"]')).toBeVisible();
  await expect(panel.locator('[data-control-id="sitting.showSolution"]')).toBeVisible();
  const more = panel.locator('[data-sitting-more]');
  await expect(more).not.toHaveAttribute('open', '');
  await expect(panel.locator('[data-control-id="sitting.allowReview"]')).toBeHidden();
  await expect(panel.locator('[data-control-id="sitting.validateResponses"]')).toBeHidden();
  await expect(panel.getByText('Values from outside', { exact: true })).toBeHidden();
  await expectNoAxeViolations(page, 'preview settings folded');

  // A setting under it that is not the usual one keeps the fold open, so nothing set is out of sight.
  await more.locator('summary').click();
  await panel.locator('[data-control-id="sitting.validateResponses"]').check();
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
  await expect(more).toHaveAttribute('open', '');
  await panel.getByRole('button', { name: 'Back to the usual settings' }).click();
  await expect(more).not.toHaveAttribute('open', '');

  // The player is named in About.
  await page.getByRole('menuitem', { name: 'Help' }).click();
  await page.getByRole('menuitem', { name: /^About/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Citolab qti-components');
});
