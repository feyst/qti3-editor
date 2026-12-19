// Tabs per package: a file with the same path in two packages is two tabs, and each package has a
// packing list tab and a package sheet tab of its own (P2-6 follow-up).
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { expect, test, type Page } from './fixtures';
import { openApp, press, runCommand } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (id: string, title: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body><p>${title}</p></qti-item-body>
</qti-assessment-item>`);

/** A package with two questions at the same paths in every package (`items/q1.xml`, `items/q2.xml`). */
function build(prefix: string): number[] {
  const p = cp.createPackage({ identifier: `PKG-${prefix}` });
  cp.addItem(p, item('q1', `${prefix} one`), { path: 'items/q1.xml' });
  cp.addItem(p, item('q2', `${prefix} two`), { path: 'items/q2.xml' });
  cp.finalizePackage(p);
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

async function open(page: Page, path: string, bytes: number[]): Promise<void> {
  await page.evaluate(
    ([p, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(p, new Uint8Array(data));
      hooks.controller.nextPick(p);
    },
    [path, bytes] as const,
  );
  await runCommand(page, 'Open…');
}

const tab = (page: Page, name: RegExp | string) => page.getByRole('tab', { name });

test.describe('tabs per package', () => {
  test('the same path in two packages is two tabs with their own content', async ({ page }) => {
    await openApp(page);
    await open(page, '/Documents/Alpha.zip', build('Alpha'));
    await page.getByRole('treeitem', { name: /Alpha one/ }).click();
    await expect(tab(page, /Alpha one/)).toHaveAttribute('aria-selected', 'true');
    await open(page, '/Documents/Beta.zip', build('Beta'));
    await page.getByRole('treeitem', { name: /Beta one/ }).click();
    await expect(tab(page, /Beta one/)).toHaveAttribute('aria-selected', 'true');
    await expect(tab(page, /Alpha one/)).toBeVisible();
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Beta one');
    await tab(page, /Alpha one/).click();
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Alpha one');
    // The package panel follows the tab.
    await expect(page.getByRole('treeitem', { name: /Alpha two/ })).toBeVisible();
    await expect(page.getByRole('treeitem', { name: /Beta two/ })).toHaveCount(0);
  });

  test('each package has a packing list tab and a package sheet tab of its own', async ({
    page,
  }) => {
    await openApp(page);
    await open(page, '/Documents/Alpha.zip', build('Alpha'));
    await page.getByRole('treeitem', { name: /Alpha one/ }).click();
    await press(page, 'Control+Shift+p');
    await press(page, 'Control+Shift+k');
    await open(page, '/Documents/Beta.zip', build('Beta'));
    await page.getByRole('treeitem', { name: /Beta one/ }).click();
    await press(page, 'Control+Shift+p');
    await press(page, 'Control+Shift+k');
    // Two lists, two sheets: the tabs are not shared.
    const lists = page.getByRole('tab', { name: /packing list/i });
    const sheets = page.getByRole('tab', { name: /package sheet|shared/i });
    await expect(lists).toHaveCount(2);
    await expect(sheets).toHaveCount(2);
    // Each tab shows the package it belongs to.
    await lists.first().click();
    await expect(page.getByRole('treeitem', { name: /Alpha two/ })).toBeVisible();
    await lists.last().click();
    await expect(page.getByRole('treeitem', { name: /Beta two/ })).toBeVisible();
  });

  test('a file open in a tab of one package can be renamed in the other package', async ({
    page,
  }) => {
    await openApp(page);
    await open(page, '/Documents/Alpha.zip', build('Alpha'));
    await page.getByRole('treeitem', { name: /Alpha one/ }).click();
    await open(page, '/Documents/Beta.zip', build('Beta'));
    // Beta's packing list is in front: its items/q1.xml is not open, so it can be renamed.
    const line = page.locator('[data-line-item="items/q1.xml"]');
    await page.locator('[data-line="items/q1.xml"]').focus();
    await press(page, 'Enter');
    await press(page, 'F2');
    const name = page.getByLabel('New name for q1.xml');
    await name.fill('q9');
    await press(page, 'Enter');
    await expect(page.locator('[data-line-item="items/q9.xml"]')).toBeVisible();
    await expect(line).toHaveCount(0);
    // Alpha still has its question in the tab, under the old path.
    await tab(page, /Alpha one/).click();
    await expect(page.locator('#qe-doc-panel .ProseMirror')).toContainText('Alpha one');
    await expect(page.getByRole('treeitem', { name: /Alpha two/ })).toBeVisible();
    await expect(page.getByRole('treeitem', { name: /Beta/ })).toHaveCount(0);
  });

  test('the tree marks the question in front, also when its tab has an @ id', async ({ page }) => {
    await openApp(page);
    await open(page, '/Documents/Alpha.zip', build('Alpha'));
    await page.getByRole('treeitem', { name: /Alpha one/ }).click();
    const current = page.locator('[role="treeitem"][aria-current="page"]');
    await expect(current).toHaveCount(1);
    await expect(current).toContainText('Alpha one');
    await open(page, '/Documents/Beta.zip', build('Beta'));
    // Beta has nothing open: its tree marks nothing, though Alpha's items/q1.xml is in front elsewhere.
    await expect(current).toHaveCount(0);
    await page.getByRole('treeitem', { name: /Beta one/ }).click();
    await expect(current).toContainText('Beta one');
    await expect(tab(page, /Beta one/)).toHaveAttribute('aria-selected', 'true');
    // Back in Alpha, its row is marked again and the focus is where it was.
    await tab(page, /Alpha one/).click();
    await expect(current).toContainText('Alpha one');
    await expect(current).not.toBeFocused();
  });
});
