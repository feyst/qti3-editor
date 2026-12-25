import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, newItem, openApp, pasteInto, press, regionName } from './helpers';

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

test('ALT-01 is listed with its two actions; Mark as decorative by keyboard fixes it and keeps the focus in the panel', async ({
  page,
}) => {
  await itemWithUndescribedPicture(page);
  const finding = page.locator('[data-finding="ALT-01"]');
  await expect(finding).toBeVisible();
  await expect(finding.getByRole('button', { name: /^Add a description: picture/ })).toBeVisible();
  await expectNoAxeViolations(page, 'check with ALT-01');
  // The fix by keyboard only (WCAG 2.1.1): F6 to the list of problems, Tab to the button, Enter.
  const fix = finding.getByRole('button', { name: /^Mark as decorative:/ });
  for (let i = 0; i < 8 && (await regionName(page)) !== 'problems'; i += 1) await press(page, 'F6');
  for (let i = 0; i < 8 && !(await fix.evaluate((b) => b === document.activeElement)); i += 1)
    await press(page, 'Tab');
  await expect(fix).toBeFocused();
  await press(page, 'Enter');
  await expect(page.locator('[data-finding="ALT-01"]')).toHaveCount(0);
  const inPanel = await page.evaluate(
    () => document.activeElement?.closest('[data-region="problems"]') !== null,
  );
  expect(inPanel).toBe(true);
});
