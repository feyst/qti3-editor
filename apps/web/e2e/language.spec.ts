import { expect, test } from '@playwright/test';

test.use({ locale: 'nl-NL' });

test('a Dutch browser gets Dutch, and a language chosen in Settings is kept', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await page.getByRole('menuitem', { name: 'Bewerken', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Instellingen…' }).click();
  await page.getByRole('combobox', { name: 'Taal van de app' }).selectOption('en');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('menuitem', { name: 'File', exact: true })).toBeVisible();
});
