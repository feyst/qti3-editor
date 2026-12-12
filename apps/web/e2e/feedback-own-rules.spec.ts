// Doorloop samenhang 2026-12-12 (task a): feedback added after *Edit rules myself* got no rule, so
// the page warned that FEEDBACK is never given a value. With own rules only the scoring is the
// author's; the feedback rules stay the editor's (ADR 0042 beslispunt 2, ADR 0029 §2b).
import { expect, test } from './fixtures';
import { openApp } from './helpers';

test('feedback added after Edit rules myself is shown by a rule', async ({ page }) => {
  test.setTimeout(120_000);
  await openApp(page);
  await page.getByRole('button', { name: 'Multiple choice' }).click();
  await page.keyboard.type('Which number is prime?');
  await page.keyboard.press('Enter');
  await page.keyboard.type('7');
  await page.keyboard.press('Enter');
  await page.keyboard.type('8');
  await page.getByRole('button', { name: 'Mark correct, answer A' }).click();

  const view = page.getByRole('group', { name: 'View' });
  await view.getByRole('button', { name: 'Scoring' }).click();
  await page.getByRole('button', { name: 'Edit rules myself…' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Edit rules myself' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await view.getByRole('button', { name: 'Page' }).click();

  await page.getByRole('menuitem', { name: 'Insert' }).click();
  await page.getByRole('menuitem', { name: 'Feedback', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Add feedback…' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add feedback' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.keyboard.type('Well done.');

  await expect(page.getByText('Well done.')).toBeVisible();
  // The XML: the feedback mark is set by a rule after the author's own rules.
  await view.getByRole('button', { name: 'XML' }).click();
  const xml = page.locator('#qe-doc-panel');
  await expect(xml).toContainText('<qti-base-value base-type="float">');
  await expect(xml).toContainText(/<qti-base-value base-type="identifier">RESPONSE_RIGHT</);
});
