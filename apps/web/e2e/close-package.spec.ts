// Closing a whole package, telling zip and folder apart on Start, naming the question in the recovery
// heading and telling two packages of the same name apart in the panel
// (walkthrough 2026-12-23, desktop files: K3, K4, K5, K6).
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press } from './helpers';

const QUESTION = 'Which pigment makes a leaf green?';
const pick = (page: Page, path: string) =>
  page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, path);

async function saveAs(page: Page, path: string, kind: RegExp): Promise<void> {
  await press(page, 'Control+s');
  await pick(page, path);
  await page.getByRole('dialog').getByRole('radio', { name: kind }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
}

async function closePackageViaMenu(page: Page): Promise<void> {
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name: /^Close package/ }).click();
}

test.describe('Desktop: closing a package', () => {
  test.slow();

  test('[K3] Close package closes the package without asking when nothing is unsaved', async ({
    page,
  }) => {
    await openApp(page, 'os:linux,runtime:tauri');
    await newItem(page);
    await page.keyboard.type(QUESTION);
    await saveAs(page, '/home/teacher/Toets/plants.zip', /One file/);
    await closePackageViaMenu(page);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('.qe-start')).toBeVisible();
    await expect(page.locator('.qe-pkg-where')).toHaveCount(0);
  });

  test("[K3] with unsaved changes Close package asks like Word: Cancel keeps it, Don't save closes it", async ({
    page,
  }) => {
    await openApp(page, 'os:linux,runtime:tauri');
    await newItem(page);
    await page.keyboard.type(QUESTION);
    await saveAs(page, '/home/teacher/Toets/plants.zip', /One file/);
    await page.keyboard.type(' More text.');
    await closePackageViaMenu(page);
    const dialog = page.getByRole('dialog', { name: 'Save changes?' });
    await expect(dialog).toContainText('has changes that are not saved');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('document', { name: 'Item text' })).toContainText('More text.');
    await closePackageViaMenu(page);
    await dialog.getByRole('button', { name: "Don't save" }).click();
    await expect(page.locator('.qe-start')).toBeVisible();
    await expect(page.getByRole('document', { name: 'Item text' })).toHaveCount(0);
  });

  test('[K3] Save in the Close package dialog saves and then closes', async ({ page }) => {
    await openApp(page, 'os:linux,runtime:tauri');
    await newItem(page);
    await page.keyboard.type(QUESTION);
    await saveAs(page, '/home/teacher/Toets/plants.zip', /One file/);
    await page.keyboard.type(' More text.');
    await closePackageViaMenu(page);
    await page
      .getByRole('dialog', { name: 'Save changes?' })
      .getByRole('button', { name: 'Save', exact: true })
      .click();
    await expect(page.locator('.qe-start')).toBeVisible();
    await page
      .locator('.qe-start')
      .getByRole('button', { name: /plants/ })
      .click();
    await expect(page.getByRole('document', { name: 'Item text' })).toContainText('More text.');
  });

  test('[K4] Recent says in words and with an icon whether it is a zip file or a folder', async ({
    page,
  }) => {
    await openApp(page, 'os:linux,runtime:tauri');
    await newItem(page);
    await page.keyboard.type(QUESTION);
    await saveAs(page, '/home/teacher/Toets/plants.zip', /One file/);
    await closePackageViaMenu(page);
    await newItem(page);
    await page.keyboard.type('Second question');
    await saveAs(page, '/home/teacher/Toets/animals-folder', /Folder of files/);
    await closePackageViaMenu(page);
    const start = page.locator('.qe-start');
    await expect(start.getByRole('button', { name: /plants, Zip file,/ })).toBeVisible();
    await expect(start.getByRole('button', { name: /animals-folder, Folder,/ })).toBeVisible();
    await expect(start).toContainText('Zip file');
    await expect(start).toContainText('Folder');
  });

  test('[K5] the recovery heading names the question and the package it is in', async ({
    page,
  }) => {
    await openApp(page, 'os:linux,runtime:tauri');
    await newItem(page);
    await page.keyboard.type(QUESTION);
    await saveAs(page, '/home/teacher/Toets/plants.zip', /One file/);
    await page.keyboard.type(' Unsaved bit.');
    await page.evaluate(() => {
      window.__qti3?.controller.goToBackground();
    });
    await page.evaluate(() => {
      window.__qti3?.crashAndRestart();
    });
    await expect(page.locator('.qe-start-h').filter({ hasText: /^Recovered:/ })).toContainText(
      /Which pigment makes a leaf green\?.* \(in plants/,
    );
  });

  test('[K6] two packages with the same name are told apart by their folder in the panel', async ({
    page,
  }) => {
    await openApp(page, 'os:linux,runtime:tauri');
    await newItem(page);
    await page.keyboard.type(QUESTION);
    await saveAs(page, '/home/teacher/Klas-A/plants.zip', /One file/);
    await expect(page.locator('.qe-pkg-where')).toContainText('Klas-A');
    await closePackageViaMenu(page);
    await newItem(page);
    await page.keyboard.type('Another question');
    await saveAs(page, '/home/teacher/Klas-B/plants.zip', /One file/);
    await expect(page.locator('.qe-pkg-where')).toContainText('Klas-B');
    // The first package opens next to it: same name, other folder.
    await pick(page, '/home/teacher/Klas-A/plants.zip');
    await press(page, 'Control+o');
    await expect(page.locator('.qe-pkg-where')).toContainText('Klas-A');
    await expect(page.locator('.qe-pkg-where')).not.toContainText('Klas-B');
  });
});
