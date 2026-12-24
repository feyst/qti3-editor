// Closing a whole package (walkthrough 2026-12-23, desktop files: K3). What Recent and the recovery
// heading say is tested in src/shell/shellFlows.test.tsx.
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press } from './helpers';

const pick = (page: Page, path: string) =>
  page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, path);

/** The answer of the system's Save window is queued first: it opens at once, without a dialog. */
async function saveAs(page: Page, path: string): Promise<void> {
  await pick(page, path);
  await press(page, 'Control+s');
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
}

async function closePackageViaMenu(page: Page): Promise<void> {
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name: /^Close package/ }).click();
}

test("[K3] Close package asks like Word: Cancel keeps it, Save saves and closes, Don't save closes", async ({
  page,
}) => {
  await openApp(page, 'os:linux,runtime:tauri');
  await newItem(page);
  await page.keyboard.type('Which pigment makes a leaf green?');
  await saveAs(page, '/home/teacher/Toets/plants.zip');
  await page.keyboard.type(' More text.');
  const text = page.getByRole('document', { name: 'Item text' });
  const dialog = page.getByRole('dialog', { name: 'Save changes?' });
  const start = page.locator('.qe-start');

  await closePackageViaMenu(page);
  await expect(dialog).toContainText('has changes that are not saved');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(text).toContainText('More text.');

  await closePackageViaMenu(page);
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(start).toBeVisible();
  await start.getByRole('button', { name: /plants/ }).click();
  await expect(text).toContainText('More text.');

  await text.click();
  await page.keyboard.type(' Not kept.');
  await closePackageViaMenu(page);
  await dialog.getByRole('button', { name: "Don't save" }).click();
  await expect(start).toBeVisible();
  await expect(text).toHaveCount(0);
});
