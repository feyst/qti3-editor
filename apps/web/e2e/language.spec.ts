import { expect, test } from '@playwright/test';

test.use({ locale: 'nl-NL' });

test('a Dutch browser gets Dutch, and a language found in Settings is kept', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByRole('menuitem', { name: 'Bewerken', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Instellingen…' }).click();
  await page.getByRole('searchbox', { name: 'Talen zoeken' }).fill('engl');
  await page.getByRole('listbox', { name: 'Taal van de app' }).selectOption('en');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('menuitem', { name: 'File', exact: true })).toBeVisible();
});

test('from right to left the shell is mirrored and the page follows its content', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  // No right-to-left translation is there yet: the direction is set as such a language would set it.
  await page.evaluate(() => {
    document.documentElement.dir = 'rtl';
  });
  await page.getByRole('button', { name: /^Meerkeuze/ }).click();
  const sheet = page.locator('.qe-sheet-host').getByRole('document');
  await expect(sheet).toHaveAttribute('dir', 'ltr');
  const packagePanel = await page.getByRole('navigation', { name: 'Pakket' }).boundingBox();
  const properties = await page.getByRole('complementary', { name: 'Eigenschappen' }).boundingBox();
  expect(packagePanel?.x).toBeGreaterThan(properties?.x ?? Infinity);
  // The left arrow goes on along the menu bar.
  await page.getByRole('menuitem', { name: 'Bestand', exact: true }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('menuitem', { name: 'Bewerken', exact: true })).toBeFocused();
});
