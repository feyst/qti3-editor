// Shortcuts and menus say the same thing (toegankelijkheid P1-5, "Eén betekenis per toets"): a key
// that is in a menu works, and a menu item does what its key does. Move is Alt+Shift+arrows on the
// page, in the rules table and in the test outline; F9 is Calculate score in Scoring and Shift+F9
// is Draw again. Spec: info§2.3 (item body blocks), WCAG 2.2 3.2.4 Consistent Identification.
import { expect, test, type Page } from './fixtures';
import { insertChoice, newItem, openApp, press } from './helpers';

const menuItem = (page: Page, name: string | RegExp) => page.getByRole('menuitem', { name });

async function openMenu(page: Page, key: string): Promise<void> {
  await press(page, key);
  await expect(page.getByRole('menu').first()).toBeVisible();
}

test.describe('shortcuts in the menus', () => {
  test('Edit › Move up and Move down move the block like Alt+Shift+arrows do', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('one');
    await press(page, 'Enter');
    await page.keyboard.type('two');
    const paragraphs = page.locator('.qe-sheet p');
    await expect(paragraphs.nth(1)).toHaveText('two');

    await openMenu(page, 'Alt+e');
    const up = menuItem(page, /^Move up/);
    await expect(up).toBeEnabled();
    await expect(up).toHaveAttribute('aria-keyshortcuts', /Alt\+Shift\+ArrowUp/);
    await up.click();
    await expect(paragraphs.first()).toHaveText('two');

    await press(page, 'Alt+Shift+ArrowDown');
    await expect(paragraphs.first()).toHaveText('one');
    await openMenu(page, 'Alt+e');
    await expect(menuItem(page, /^Move down/)).toHaveAttribute(
      'aria-keyshortcuts',
      /Alt\+Shift\+ArrowDown/,
    );
    await press(page, 'Escape');
  });

  test('Move in the rules table: the menu item is ready where the keys work', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await press(page, 'Control+Shift+4');
    await page.getByRole('tab', { name: /Rules/ }).click();
    await page.locator('[data-scoring-edit-rules]').click();
    await page
      .getByRole('dialog', { name: 'Edit the rules yourself' })
      .getByRole('button', { name: 'Edit rules myself' })
      .click();
    const rows = page.locator('[data-scoring-grid] tbody tr');
    await expect(rows).toHaveCount(4);
    await rows.nth(2).click();
    await openMenu(page, 'Alt+e');
    await expect(menuItem(page, /^Move up/)).toBeEnabled();
    await press(page, 'Escape');
  });

  test('F9 is Calculate score from anywhere in Scoring, and is in the Item menu with its key', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page.getByRole('button', { name: 'Mark correct, answer A' }).first().click();
    await press(page, 'Control+Shift+4');
    await expect(page.locator('[data-scoring-view]')).toBeVisible();

    await openMenu(page, 'Alt+t');
    await expect(menuItem(page, /^Calculate score/)).toHaveAttribute('aria-keyshortcuts', 'F9');
    await expect(menuItem(page, /^Draw again/)).toHaveAttribute('aria-keyshortcuts', 'Shift+F9');
    await press(page, 'Escape');

    // From the tab bar of Scoring, not from the Try panel.
    await page.getByRole('tab', { name: /Rules/ }).focus();
    await page.keyboard.press('F9');
    await expect(page.locator('[data-announcer]')).toContainText('Result:');

    await openMenu(page, 'Alt+t');
    await menuItem(page, /^Calculate score/).click();
    await expect(page.locator('[data-announcer]')).toContainText('Result:');
  });

  test('Item › Try it and View › Previous region are in the menus with their keys', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await openMenu(page, 'Alt+t');
    await expect(menuItem(page, /^Try it/)).toHaveAttribute(
      'aria-keyshortcuts',
      'Control+Shift+F2',
    );
    await press(page, 'Escape');
    await openMenu(page, 'Alt+v');
    await expect(menuItem(page, /^Previous region/)).toHaveAttribute(
      'aria-keyshortcuts',
      'Shift+F6',
    );
    await press(page, 'Escape');
  });

  test('Redo says both of its keys, and the rules-table keys are Item menu commands with their keys', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await openMenu(page, 'Alt+e');
    // On Windows and Linux Redo has two keys; the menu says both.
    await expect(menuItem(page, /^Redo/)).toHaveAttribute(
      'aria-keyshortcuts',
      /Control\+Y.*Control\+Shift\+Z|Control\+Shift\+Z.*Control\+Y/,
    );
    await press(page, 'Escape');

    await press(page, 'Control+Shift+4');
    await page.getByRole('tab', { name: /Rules/ }).click();
    await page.locator('[data-scoring-edit-rules]').click();
    await page
      .getByRole('dialog', { name: 'Edit the rules yourself' })
      .getByRole('button', { name: 'Edit rules myself' })
      .click();
    const rows = page.locator('[data-scoring-grid] tbody tr');
    await rows.nth(2).click();
    await openMenu(page, 'Alt+t');
    // Ctrl+Shift+I and R are the browser's on the web: the item is there, the key is the desktop's.
    await expect(menuItem(page, /^Put the rule in If/)).toBeEnabled();
    await expect(menuItem(page, /^Insert function/)).toHaveAttribute(
      'aria-keyshortcuts',
      'Shift+F3',
    );
    const read = menuItem(page, /^Read this rule/);
    await expect(read).toBeEnabled();
    await read.click();
    await expect(page.locator('[data-announcer]')).not.toHaveText('');
  });

  test('View › Test outline shows what the outline shows and does what Alt+Shift+1, A and S do', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openApp(page);
    await page.locator('[data-start-tile="test"]').focus();
    await press(page, 'Enter');
    await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
    await openMenu(page, 'Alt+v');
    await menuItem(page, /^Test outline/).click();
    const all = page.getByRole('menuitemradio', { name: /^Show everything/ });
    const headings = page.getByRole('menuitemradio', { name: /^Show parts and sections only/ });
    const settings = page.getByRole('menuitemcheckbox', { name: /^Show settings/ });
    await expect(all).toBeChecked();
    await expect(all).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+A');
    await expect(headings).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+1');
    await expect(settings).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+S');
    await headings.click();
    await openMenu(page, 'Alt+v');
    await menuItem(page, /^Test outline/).click();
    await expect(headings).toBeChecked();
    await press(page, 'Escape');
    await press(page, 'Escape');

    await page.getByRole('treegrid', { name: 'Test outline' }).locator('tr').nth(1).focus();
    await press(page, 'Alt+Shift+s');
    await openMenu(page, 'Alt+v');
    await menuItem(page, /^Test outline/).click();
    await expect(settings).toBeChecked();
    await press(page, 'Escape');
    await press(page, 'Escape');
  });

  test('every key has its menu item: Start again, Back to editing and Context menu are there', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await openMenu(page, 'Alt+v');
    await expect(menuItem(page, /^Start again/)).toBeDisabled();
    await expect(menuItem(page, /^Back to editing/)).toBeDisabled();
    await press(page, 'Escape');
    await openMenu(page, 'Alt+e');
    await expect(menuItem(page, /^Context menu/)).toHaveAttribute('aria-keyshortcuts', 'Shift+F10');
    await press(page, 'Escape');
  });
});
