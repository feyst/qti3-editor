// A toolbar menu runs its action a moment after it closes. A key that comes in that moment must not be
// overridden by the action landing after it (WebKit, chain-pictures): Insert question > File upload,
// then at once Escape and Ctrl+Shift+3 shows the XML on the first press.
import { expect, test } from './fixtures';
import { waitForIdle } from './idle';
import { newItem, openApp } from './helpers';

test(
  'a key right after a toolbar menu action is not overridden by the action',
  { tag: '@webkit' },
  async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Leaves');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'File upload' }).click();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+Shift+3');
    const xml = page.getByRole('textbox', { name: /^XML of / });
    await expect(xml).toBeVisible();
    // It stays: nothing comes back later and puts the page over it.
    await waitForIdle(page);
    await expect(xml).toBeVisible();
    await expect(xml).toBeFocused();
  },
);
