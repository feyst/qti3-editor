import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  insertPicture,
  newItem,
  openApp,
  pasteInto,
  press,
} from './helpers';

/** Accessibility check, alt text and ARIA of the accessibility step (ADR 0043). */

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

test.describe('Accessibility check', () => {
  test('ALT-01 is listed with its two actions; Mark as decorative fixes it and keeps the focus in the panel', async ({
    page,
  }) => {
    await itemWithUndescribedPicture(page);
    const finding = page.locator('[data-finding="ALT-01"]');
    await expect(finding).toBeVisible();
    await expect(
      finding.getByRole('button', { name: /^Add a description: picture/ }),
    ).toBeVisible();
    await expectNoAxeViolations(page, 'check with ALT-01');
    await finding.getByRole('button', { name: /^Mark as decorative:/ }).click();
    await expect(page.locator('[data-finding="ALT-01"]')).toHaveCount(0);
    const inPanel = await page.evaluate(
      () => document.activeElement?.closest('[data-region="problems"]') !== null,
    );
    expect(inPanel).toBe(true);
  });

  for (const mode of [
    { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
    { name: 'forced colors', media: { forcedColors: 'active' } },
  ] as const) {
    test(`axe passes in ${mode.name}`, async ({ page }) => {
      await page.emulateMedia(mode.media);
      await itemWithUndescribedPicture(page);
      await expectNoAxeViolations(page, `check ${mode.name}`);
    });
  }

  test('Shift+F10 on a picture offers the three alt text entries', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertPicture(page, { alt: 'A leaf' });
    await press(page, 'ArrowLeft');
    await press(page, 'Shift+F10');
    const item = (id: string) => page.locator(`[data-object-menu] [data-item-id="${id}"]`);
    await expect(item('a11y.image.editAlt')).toBeVisible();
    await expect(item('a11y.image.decorative')).toBeVisible();
    await expect(item('a11y.image.longDescription')).toBeVisible();
  });
});
