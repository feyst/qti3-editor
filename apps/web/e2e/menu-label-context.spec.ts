// A menu item can say something else in another place (menus.ts `byContext`): the gesture that puts
// a value in the text is "Drawn value…" in a question and "Value of the test…" in a test (W36).
import { expect, test, type Page } from './fixtures';
import { openApp, press } from './helpers';

async function varies(page: Page): Promise<void> {
  await page.getByRole('menuitem', { name: 'Insert', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Varies per student' }).click();
}

test('Insert › Varies per student says "Drawn value…" in a question and "Value of the test…" in a test', async ({
  page,
}) => {
  await openApp(page);
  await page.locator('[data-start-tile="item"]').click();
  await varies(page);
  await expect(page.getByRole('menuitem', { name: 'Drawn value…' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Value of the test…' })).toHaveCount(0);
  await press(page, 'Escape');
  await press(page, 'Escape');

  await page.getByRole('tab', { name: 'Start' }).click();
  await page.locator('[data-start-tile="test"]').click();
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
  await varies(page);
  await expect(page.getByRole('menuitem', { name: 'Value of the test…' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Drawn value…' })).toHaveCount(0);
  await press(page, 'Escape');
  await press(page, 'Escape');

  // Alt+Q follows the place too.
  await press(page, 'Alt+q');
  await page.keyboard.type('value of the test');
  await expect(page.getByRole('option', { name: /Value of the test…/ }).first()).toBeVisible();
});
