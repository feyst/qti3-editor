// A teacher on the desktop saves a question, closes it and finds it again (walkthrough 2026-12-23, desktop files):
// Start lists the saved file under Recent at once, and the first save of a question in an open package offers
// its name as the title instead of an empty field.
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press } from './helpers';

const QUESTION = 'Which pigment makes a leaf green?';
const pick = (page: Page, path: string) =>
  page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, path);

test.describe('Desktop: saving, closing and opening again', () => {
  test.slow();

  test('[W-desktop] a saved package is under Recent on Start as soon as its document is closed', async ({
    page,
  }) => {
    await openApp(page, 'os:linux,runtime:tauri');
    await newItem(page);
    await page.keyboard.type(QUESTION);
    await press(page, 'Control+s');
    await pick(page, '/home/teacher/Toets/plants.zip');
    await page
      .getByRole('dialog')
      .getByRole('radio', { name: /One file/ })
      .check();
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    await page.getByRole('menuitem', { name: 'File', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Close document' }).click();
    const recent = page.locator('.qe-start').getByRole('button', { name: /plants/ });
    await expect(recent).toBeVisible();
    await expect(page.locator('.qe-start')).not.toContainText('Nothing opened recently');
    await recent.click();
    await expect(page.getByRole('document', { name: 'Item text' })).toContainText(QUESTION);
  });

  test('[W-desktop] after a forced close, saving the recovered question offers its name as the title', async ({
    page,
  }) => {
    await openApp(page, 'os:linux,runtime:tauri');
    await newItem(page);
    await page.keyboard.type(QUESTION);
    await press(page, 'Control+s');
    await pick(page, '/home/teacher/Toets/plants-folder');
    await page
      .getByRole('dialog')
      .getByRole('radio', { name: /Folder of files/ })
      .check();
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    await page.locator('.qe-sheet').first().click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(' Unsaved bit.');
    await page.evaluate(() => {
      window.__qti3?.controller.goToBackground();
    });
    await page.evaluate(() => {
      window.__qti3?.crashAndRestart();
    });
    await page.locator('[data-open-recovered]').first().click();
    await expect(page.getByRole('document', { name: 'Item text' })).toContainText('Unsaved bit.');
    await press(page, 'Control+s');
    const dialog = page.getByRole('dialog', { name: 'Name this item' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveValue(
      `${QUESTION} Unsaved bit.`,
    );
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled();
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  });
});
