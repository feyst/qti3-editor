import { expect, test } from './fixtures';

test('web app starts and shows the shell', { tag: '@webkit' }, async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('tablist', { name: 'Open documents' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Start' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('[data-platform]')).toHaveAttribute('data-platform', 'web');
});

test('build ships the license files required by ADR 0003', async ({ request }) => {
  for (const file of ['LICENSE.txt', 'LICENSE-MIT.txt', 'NOTICE.txt', 'THIRD-PARTY-NOTICES.txt']) {
    const response = await request.get(`/${file}`);
    expect(response.ok(), file).toBe(true);
  }
  const gpl = await (await request.get('/LICENSE.txt')).text();
  expect(gpl).toContain('GNU GENERAL PUBLIC LICENSE');
});
