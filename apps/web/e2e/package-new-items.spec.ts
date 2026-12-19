// An item made with "New in this package" belongs to the open package (ADR 0057, aanvulling
// 2026-12-12; doorloop ontwerper-a): Ctrl+S writes it into the package without a dialog, and a save
// never drops items of the package (CP 3.0.1: every item stays a resource of the manifest).
import { unzipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press } from './helpers';

const PKG = '/Documents/three.zip';

async function itemsOnDisk(page: Page): Promise<string[]> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  expect(bytes, `nothing saved at ${PKG}`).not.toBeNull();
  return unzipPackage(new Uint8Array(bytes ?? []))
    .files.map((f) => f.path)
    .filter((p) => p !== 'imsmanifest.xml')
    .sort();
}

/** The first save of an item without a title asks for one (walkthrough H8), not where. */
async function nameIt(page: Page, title: string): Promise<void> {
  const naming = page.getByRole('dialog', { name: 'Name this item' });
  await naming.getByRole('textbox', { name: 'Title' }).fill(title);
  await naming.getByRole('button', { name: 'Save' }).click();
}
const saved = (page: Page) =>
  expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();

test('three items one after the other: each Ctrl+S keeps the others, and the package opens with three', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('First');
  await press(page, 'Control+s');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, PKG);
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await saved(page);
  expect(await itemsOnDisk(page)).toHaveLength(1);

  for (const [n, word] of [
    [2, 'Second'],
    [3, 'Third'],
  ] as const) {
    await page.getByRole('button', { name: 'New in this package' }).click();
    await expect.poll(async () => page.getByRole('tab').count()).toBeGreaterThan(n);
    await page.getByRole('document', { name: 'Item text', exact: true }).focus();
    await page.keyboard.type(word);
    await press(page, 'Control+s');
    await nameIt(page, word);
    // Into the open package: no "Save package" dialog.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await saved(page);
    expect(await itemsOnDisk(page)).toHaveLength(n);
  }

  // File › Open the same package: three items.
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, PKG);
  await press(page, 'Control+o');
  await expect(page.getByRole('treeitem', { name: /^Items\s*3$/ })).toBeVisible();
});
