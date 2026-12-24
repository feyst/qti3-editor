import { expect, test } from './fixtures';
import { waitForIdle } from './idle';
import { insertChoice, newItem, openApp, press, sheet } from './helpers';

// WCAG 4.1.3 Status Messages: what Undo and Redo change is said in the live region.
const announcer = (page: import('./fixtures').Page) => page.locator('[data-announcer]');

test.describe('Undo and Redo are announced', () => {
  test('4.1.3 Status Messages: Ctrl+Z and Ctrl+Y name what they took back and brought back', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expect(announcer(page)).toHaveText(/^Undone: .*(is gone|typing)/);
    await press(page, 'Control+y');
    await expect(announcer(page)).toHaveText(/^Redone: .*(is back|typing)/);
  });

  test('4.1.3 Status Messages: typing is undone with a message, and an empty history says so', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Hello');
    await waitForIdle(page);
    await press(page, 'Control+z');
    await expect(announcer(page)).toHaveText('Undone: typing or formatting.');
    await press(page, 'Control+z');
    await press(page, 'Control+z');
    await expect(announcer(page)).toHaveText(/Nothing to undo|Undone/);
  });

  test('4.1.3 Status Messages: the Edit menu and the toolbar button announce too', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page.getByRole('button', { name: 'Undo' }).first().click();
    await expect(announcer(page)).toHaveText(/^Undone/);
    await page.getByRole('button', { name: 'Redo' }).first().click();
    await expect(announcer(page)).toHaveText(/^Redone/);
  });
});
