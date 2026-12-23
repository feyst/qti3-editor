// A dialog gives the focus back in the next animation frame. A search started right after it
// (Alt+Q) must keep the focus: the late return must not empty the search field (WCAG 2.4.3).
import { expect, test } from './fixtures';
import { insertFormula, newItem, openApp, press } from './helpers';

test('Alt+Q right after a dialog keeps the search field and its hits', async ({ page }) => {
  await openApp(page);
  await newItem(page);
  for (let i = 0; i < 5; i += 1) {
    await insertFormula(page, 'x^2');
    await press(page, 'Alt+q');
    await page.keyboard.type('Picture');
    await expect(page.getByRole('option', { name: /^Picture/ }).first()).toBeVisible();
    await expect(page.locator('[data-control-id="shell.search"]')).toBeFocused();
    await press(page, 'Escape');
  }
});
