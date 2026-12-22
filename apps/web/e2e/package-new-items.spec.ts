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
    // The same choice as Insert › Question; the question comes with its example content and a
    // title from its kind, never its file name (toetsflow-walkthrough 13).
    await page.getByRole('button', { name: 'New in this package' }).click();
    await page
      .getByRole('menu', { name: 'New in this package' })
      .getByRole('menuitem', { name: 'Short answer', exact: true })
      .click();
    await expect(
      page.getByRole('tab', { name: new RegExp(`Short answer ${String(n - 1)}`) }),
    ).toHaveAttribute('aria-selected', 'true');
    await expect(
      page.locator('#qe-doc-panel [data-qe-object="interaction"], #qe-doc-panel .qe-chip'),
    ).not.toHaveCount(0);
    await page.getByRole('document', { name: 'Item text', exact: true }).focus();
    await page.keyboard.type(word);
    await press(page, 'Control+s');
    // It has a title from its kind, so the first save asks for no name (walkthrough H8), and it
    // goes into the open package: no "Save package" dialog either.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await saved(page);
    expect(await itemsOnDisk(page)).toHaveLength(n);
  }

  // The new questions are named after their title, not qe-item-N (walkthrough 12); the package
  // is not called PKG-qe-item.
  expect(await itemsOnDisk(page)).toEqual([
    'qe-item.xml',
    'short-answer-1.xml',
    'short-answer-2.xml',
  ]);
  const manifest = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : [];
  }, PKG);
  const manifestText = new TextDecoder().decode(
    unzipPackage(new Uint8Array(manifest)).files.find((f) => f.path === 'imsmanifest.xml')?.bytes,
  );
  expect(manifestText).not.toContain('PKG-qe-item');
  expect(manifestText).toContain('href="short-answer-1.xml"');
  expect(manifestText).toContain('identifier="RES-short-answer-1"');
  expect(manifestText).toContain('identifier="PKG-first"');

  // File › Open the same package: three items.
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, PKG);
  await press(page, 'Control+o');
  await expect(page.getByRole('treeitem', { name: /^Items\s*3$/ })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: 'Short answer 1' })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: 'Short answer 2' })).toBeVisible();
});
