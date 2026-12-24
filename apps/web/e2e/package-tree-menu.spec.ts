// ux-jury P2-5: the package tree has a menu for a file (right click, Shift+F10, the Menu key) with
// Open, Rename…, Duplicate and Delete; the Delete key asks first. Each change is checked in the files
// of the package, and a duplicate by both validators of spec/tools.
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press, expectXsdValid } from './helpers';

const PKG = '/Documents/Tree.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (id: string, title: string, text: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>${text}</p></qti-item-body>
</qti-assessment-item>`);

function packageBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-tree' });
  cp.addItem(p, item('q1', 'Question 1', 'Capital of France?'), { path: 'items/q1.xml' });
  cp.addItem(p, item('q2', 'Question 2', 'Capital of Spain?'), { path: 'items/q2.xml' });
  cp.addItem(p, item('q3', 'Question 3', 'Capital of Italy?'), { path: 'items/q3.xml' });
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

async function start(page: Page): Promise<void> {
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [PKG, packageBytes()] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem', { name: 'Question 2' })).toBeVisible();
}

const row = (page: Page, name: string) => page.getByRole('treeitem', { name, exact: true });
const menu = (page: Page) => page.getByRole('menu');

/**
 * The files of the package as saved: Q3 is opened (so there is a document to save) and Ctrl+S writes
 * the package where it was opened from.
 */
async function saved(page: Page): Promise<Map<string, string>> {
  await row(page, 'Question 3').focus();
  await press(page, 'Enter');
  await expect(page.locator('.qe-sheet')).toBeVisible();
  await press(page, 'Control+s');
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  expect(bytes, 'nothing saved').not.toBeNull();
  return new Map(
    unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => [
      f.path,
      new TextDecoder().decode(f.bytes),
    ]),
  );
}

test('[asi-3.0.1] the menu of a file in the package tree: right click, Shift+F10, Rename, Duplicate, and Delete asks first', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await start(page);
  await test.step('right click opens it; Esc gives the focus back to the row', async () => {
    await row(page, 'Question 2').click({ button: 'right' });
    await expect(menu(page).getByRole('menuitem')).toHaveText([
      'Open',
      'Rename…',
      'Duplicate',
      'Copy',
      'PasteCopy an item first.',
      'Delete',
    ]);
    await expectNoAxeViolations(page, 'tree menu');
    await press(page, 'Escape');
    await expect(row(page, 'Question 2')).toBeFocused();
  });
  await test.step('Rename… changes the title, not the file name', async () => {
    await press(page, 'Shift+F10');
    await expect(menu(page).getByRole('menuitem').first()).toBeFocused();
    await menu(page).getByRole('menuitem', { name: 'Rename…' }).click();
    const dialog = page.getByRole('dialog');
    const name = dialog.getByRole('textbox');
    await name.fill('  ');
    await press(page, 'Enter');
    await expect(dialog.getByRole('alert')).toBeVisible();
    await name.fill('Capital of Spain');
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(row(page, 'Capital of Spain')).toBeFocused();
  });
  await test.step('Duplicate puts a copy next to it', async () => {
    await row(page, 'Question 1').focus();
    await press(page, 'Shift+F10');
    await menu(page).getByRole('menuitem', { name: 'Duplicate' }).click();
    await expect(row(page, 'Question 1 copy')).toBeFocused();
  });
  await test.step('Delete asks first and the focus goes to the next row', async () => {
    await row(page, 'Capital of Spain').focus();
    await press(page, 'Delete');
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(row(page, 'Capital of Spain')).toBeFocused();
    await press(page, 'Delete');
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await expect(dialog).toBeHidden();
    await expect(row(page, 'Capital of Spain')).toHaveCount(0);
    await expect(row(page, 'Question 1')).toBeFocused();
  });
  const files = await saved(page);
  expect([...files.keys()]).not.toContain('items/q2.xml');
  expect(files.get('imsmanifest.xml')).not.toContain('items/q2.xml');
  const xml = files.get('items/q1-copy.xml') ?? '';
  expect(xml).toContain('title="Question 1 copy"');
  expect(xml).not.toContain('identifier="q1"');
  expectXsdValid(xml, 'copy.xml');
});
