// In a package the package is the file: Ctrl+S saves every open tab of it, the dot of a tab is true
// per tab, and closing a tab with work that is not saved asks first (walkthrough B2, H8, K6).
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press, runCommand } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (id: string, title: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body><p>${title}</p></qti-item-body>
</qti-assessment-item>`);

function build(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-SAVE' });
  cp.addItem(p, item('q1', 'Mammals'), { path: 'items/q1.xml' });
  cp.addItem(p, item('q2', 'Birds'), { path: 'items/q2.xml' });
  cp.finalizePackage(p);
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

async function openPackage(page: Page): Promise<void> {
  await page.evaluate((data) => {
    const hooks = window.__qti3;
    if (!hooks) throw new Error('no hooks');
    hooks.controller.disk.set('/Documents/Save.zip', new Uint8Array(data));
    hooks.controller.nextPick('/Documents/Save.zip');
  }, build());
  await runCommand(page, 'Open…');
}

const tab = (page: Page, name: RegExp | string) => page.getByRole('tab', { name });
const pane = (page: Page) => page.locator('#qe-doc-panel .ProseMirror');

async function typeInto(page: Page, text: string): Promise<void> {
  await pane(page).click();
  await press(page, 'Control+End');
  await page.keyboard.type(text);
}

async function openBoth(page: Page): Promise<void> {
  await openPackage(page);
  await page.getByRole('treeitem', { name: /Mammals/ }).click();
  await page.getByRole('treeitem', { name: /Birds/ }).click();
  await expect(tab(page, /Mammals/)).toBeVisible();
  await expect(tab(page, /Birds/)).toBeVisible();
}

test.describe('Save in a package', () => {
  test('Ctrl+S in one tab saves the work of every open tab of the package', async ({ page }) => {
    await openApp(page);
    await openBoth(page);
    await tab(page, /Mammals/).click();
    await typeInto(page, ' one');
    await tab(page, /Birds/).click();
    await typeInto(page, ' two');
    await expect(tab(page, /Mammals.*Unsaved changes/)).toBeVisible();
    await expect(tab(page, /Birds.*Unsaved changes/)).toBeVisible();
    await press(page, 'Control+s');
    await expect(tab(page, /Mammals.*Unsaved changes/)).toHaveCount(0);
    await expect(tab(page, /Birds.*Unsaved changes/)).toHaveCount(0);
    // Both are in the package: close the first tab, open it again from the tree.
    await tab(page, /Mammals/).click();
    await page.locator('.qe-doctab-close').first().click();
    await page.getByRole('treeitem', { name: /Mammals/ }).click();
    await expect(pane(page)).toContainText('Mammals one');
  });

  test('a tab with its own work stays marked until it is saved, and closing it asks', async ({
    page,
  }) => {
    await openApp(page);
    await openBoth(page);
    await tab(page, /Mammals/).click();
    await typeInto(page, ' one');
    await tab(page, /Birds/).click();
    await typeInto(page, ' two');
    await press(page, 'Control+s');
    await typeInto(page, ' more');
    await expect(tab(page, /Birds.*Unsaved changes/)).toBeVisible();
    await expect(tab(page, /Mammals.*Unsaved changes/)).toHaveCount(0);
    await tab(page, /Birds/).focus();
    await press(page, 'Delete');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(tab(page, /Birds/)).toBeVisible();
  });

  test('a tab is closed with the keyboard: Delete on the tab, which says so', async ({ page }) => {
    await openApp(page);
    await openBoth(page);
    await expect(tab(page, /Birds/)).toHaveAttribute('aria-keyshortcuts', 'Delete');
    await tab(page, /Birds/).focus();
    await press(page, 'Delete');
    await expect(tab(page, /Birds/)).toHaveCount(0);
  });

  test('the first save of an item without a title in an open package asks for one', async ({
    page,
  }) => {
    await openApp(page);
    await openPackage(page);
    await tab(page, 'Start').click();
    await newItem(page);
    await page.keyboard.type('Some words');
    await press(page, 'Control+s');
    const dialog = page.getByRole('dialog', { name: 'Name this item' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Title' }).fill('Capital cities');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(tab(page, /Capital cities/)).toBeVisible();
  });
});
