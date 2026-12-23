// ux-jury P2-5: the package tree has a menu for a file (right click, Shift+F10, the Menu key) with
// Open, Rename…, Duplicate and Delete; the Delete key asks first. Each change is checked in the files
// of the package, and a duplicate by both validators of spec/tools.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, newItem, openApp, press } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PKG = '/Documents/Tree.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const MODES = [
  { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
  { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
  { name: 'forced colors', media: { forcedColors: 'active' } },
] as const;

test.describe.configure({ timeout: 120_000 });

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

test.describe('The menu of a file in the package tree', () => {
  test('right click opens a menu with Open, Rename…, Duplicate and Delete; Esc closes it and the focus returns to the row', async ({
    page,
  }) => {
    await start(page);
    await row(page, 'Question 2').click({ button: 'right' });
    await expect(menu(page)).toBeVisible();
    await expect(menu(page).getByRole('menuitem')).toHaveText([
      'Open',
      'Rename…',
      'Duplicate',
      'Copy',
      'PasteCopy an item first.',
      'Delete',
    ]);
    await press(page, 'Escape');
    await expect(menu(page)).toBeHidden();
    await expect(row(page, 'Question 2')).toBeFocused();
  });

  test('Shift+F10 on a row opens the same menu', async ({ page }) => {
    await start(page);
    await row(page, 'Question 2').focus();
    await press(page, 'Shift+F10');
    await expect(menu(page).getByRole('menuitem')).toHaveCount(6);
    await expect(menu(page).getByRole('menuitem').first()).toBeFocused();
  });

  test('Rename… changes the title in the file and in the tree, not the file name; an empty name is refused', async ({
    page,
  }) => {
    await start(page);
    await row(page, 'Question 2').click({ button: 'right' });
    await menu(page).getByRole('menuitem', { name: 'Rename…' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const name = dialog.getByRole('textbox');
    await expect(name).toHaveValue('Question 2');
    await name.fill('  ');
    await press(page, 'Enter');
    await expect(dialog.getByRole('alert')).toBeVisible();
    await name.fill('Capital of Spain');
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(row(page, 'Capital of Spain')).toBeVisible();
    await expect(row(page, 'Question 2')).toHaveCount(0);
    await expect(row(page, 'Capital of Spain')).toBeFocused();
    const files = await saved(page);
    expect([...files.keys()]).toContain('items/q2.xml');
    expect(files.get('items/q2.xml')).toContain('title="Capital of Spain"');
    expect(files.get('items/q2.xml')).toContain('Capital of Spain?');
    expect(files.get('imsmanifest.xml')).toContain('items/q2.xml');
  });

  test('Rename… on a question that is open in a tab changes the title there', async ({ page }) => {
    await start(page);
    await row(page, 'Question 3').focus();
    await press(page, 'Enter');
    await expect(page.locator('.qe-sheet')).toBeVisible();
    await row(page, 'Question 3').focus();
    await press(page, 'Shift+F10');
    await menu(page).getByRole('menuitem', { name: 'Rename…' }).click();
    await page.getByRole('dialog').getByRole('textbox').fill('Capital of Italy');
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(row(page, 'Capital of Italy')).toBeVisible();
    await press(page, 'Control+Shift+3');
    await expect(page.locator('[data-xml-view]')).toHaveValue(/title="Capital of Italy"/);
  });

  test('[asi-3.0.1] Duplicate makes a copy next to it, with its own identifier; the copy is XSD-valid', async ({
    page,
  }) => {
    await start(page);
    await row(page, 'Question 1').focus();
    await press(page, 'Shift+F10');
    await menu(page).getByRole('menuitem', { name: 'Duplicate' }).click();
    await expect(row(page, 'Question 1 copy')).toBeVisible();
    await expect(page.getByRole('treeitem', { name: /^Items\s*4$/ })).toBeVisible();
    await expect(row(page, 'Question 1 copy')).toBeFocused();
    const all = await saved(page);
    expect([...all.keys()]).toContain('items/q1.xml');
    const xml = all.get('items/q1-copy.xml') ?? '';
    expect(xml).toContain('title="Question 1 copy"');
    expect(xml, [...all.keys()].join(', ')).not.toBe('');
    expect(xml).toContain('Capital of France?');
    expect(xml).not.toContain('identifier="q1"');
    const file = join(mkdtempSync(join(tmpdir(), 'qe-tree-')), 'copy.xml');
    writeFileSync(file, xml);
    for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
      const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
        cwd: REPO,
        encoding: 'utf8',
      });
      expect(out, tool).toMatch(/1 valid, 0 invalid/);
    }
  });

  test('the Delete key asks first; Cancel keeps the file, Delete takes it out of the package, and the focus goes to the next row', async ({
    page,
  }) => {
    await start(page);
    await row(page, 'Question 2').focus();
    await press(page, 'Delete');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Question 2');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(row(page, 'Question 2')).toBeFocused();
    await press(page, 'Delete');
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await expect(dialog).toBeHidden();
    await expect(row(page, 'Question 2')).toHaveCount(0);
    await expect(row(page, 'Question 3')).toBeFocused();
    const after = await saved(page);
    expect([...after.keys()]).not.toContain('items/q2.xml');
    expect(after.get('imsmanifest.xml')).not.toContain('items/q2.xml');
    await expect(page.getByRole('status').filter({ hasText: 'Question 2 deleted' })).toBeVisible();
  });

  test('in a package that is not saved yet: Rename sets the title, Duplicate says to save first, Delete closes the question', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    const untitled = page.getByRole('treeitem', { name: 'Untitled item' });
    await expect(untitled).toBeVisible();
    await untitled.click({ button: 'right' });
    await expect(menu(page).getByRole('menuitem', { name: 'Duplicate' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await expect(menu(page)).toContainText('Save the package first.');
    await menu(page).getByRole('menuitem', { name: 'Rename…' }).click();
    await page.getByRole('dialog').getByRole('textbox').fill('Capital');
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(row(page, 'Capital')).toBeVisible();
    await row(page, 'Capital').focus();
    await press(page, 'Delete');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(row(page, 'Capital')).toHaveCount(0);
  });

  for (const mode of MODES) {
    test(`axe passes with the menu and the dialogs open (${mode.name})`, async ({ page }) => {
      await page.emulateMedia(mode.media);
      await start(page);
      await row(page, 'Question 2').click({ button: 'right' });
      await expect(menu(page)).toBeVisible();
      await expectNoAxeViolations(page, `tree menu ${mode.name}`);
      await menu(page).getByRole('menuitem', { name: 'Rename…' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectNoAxeViolations(page, `tree rename ${mode.name}`);
      await press(page, 'Escape');
      await row(page, 'Question 2').focus();
      await press(page, 'Delete');
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectNoAxeViolations(page, `tree delete ${mode.name}`);
    });
  }
});
