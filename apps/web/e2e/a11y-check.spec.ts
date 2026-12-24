import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, newItem, openApp, pasteInto, press } from './helpers';

/** Accessibility check, alt text and ARIA of the accessibility step (ADR 0043).
 * The other actions of the check are tested in a11y/check.test.tsx. */

async function itemWithUndescribedPicture(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await pasteInto(page, '<p>Look</p><img src="media/leaf.png">', 'Look');
  await page
    .getByRole('region', { name: 'Paste report' })
    .getByRole('button', { name: 'OK' })
    .click();
  await press(page, 'F7');
}

test('ALT-01 is listed with its two actions; Mark as decorative fixes it and keeps the focus in the panel', async ({
  page,
}) => {
  await itemWithUndescribedPicture(page);
  const finding = page.locator('[data-finding="ALT-01"]');
  await expect(finding).toBeVisible();
  await expect(finding.getByRole('button', { name: /^Add a description: picture/ })).toBeVisible();
  await expectNoAxeViolations(page, 'check with ALT-01');
  await finding.getByRole('button', { name: /^Mark as decorative:/ }).click();
  await expect(page.locator('[data-finding="ALT-01"]')).toHaveCount(0);
  const inPanel = await page.evaluate(
    () => document.activeElement?.closest('[data-region="problems"]') !== null,
  );
  expect(inPanel).toBe(true);
});
