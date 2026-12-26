// The first save of a new item opens the saved package (ADR 0057, aanvulling 2026-12-12; ux P1-2
// point 3, ontwerper-a fault 6): after Save the tree shows the package, the package sheet opens,
// and Add items… of a new test sees the item. Last, a loose .xml is added to that package.
import { unzipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press } from './helpers';

async function saveAs(page: Page, path: string): Promise<string[]> {
  await press(page, 'Control+s');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, path);
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, path);
  expect(bytes, `nothing saved at ${path}`).not.toBeNull();
  return unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => f.path);
}

test('after the first Save of a new item: the tree shows the package, the sheet opens, and a new test can add the item (ADR 0057 addendum)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Bees live in a hive.');
  // Before it is saved the tree names it as the test outline does: by its first line of text
  // (documentTitle.ts), and it follows the typing.
  await expect(page.getByRole('treeitem', { name: 'Bees live in a hive.' })).toBeVisible();
  const files = await saveAs(page, '/Documents/bees.zip');
  expect(files.sort()).toEqual(['imsmanifest.xml', 'question.xml']);

  // The panel shows where the package is kept, not "Not saved yet".
  // The path in full for a screen reader; what is shown is cut in the middle when it is long.
  await expect(page.locator('.qe-pkg-where .qe-sr')).toHaveText('/Documents/bees.zip');
  await expect(page.getByRole('treeitem', { name: /^Items\s*1$/ })).toBeVisible();
  // By its title; without one, by its first line of text (woordenlijst, rule 4).
  await expect(page.getByRole('treeitem', { name: 'Bees live in a hive.' })).toBeVisible();
  // A title wins, at once in the tree.
  await page.getByRole('tab', { name: 'Item', exact: true }).click();
  await page.locator('[data-control-id="item.title"]').fill('Bees');
  await expect(page.getByRole('treeitem', { name: 'Bees', exact: true })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: 'Bees live in a hive.' })).toHaveCount(0);

  await press(page, 'Control+Shift+K');
  await expect(page.locator('[data-sheet-grid]')).toBeVisible();
  await expect(page.getByText(/^Open a package first/)).toHaveCount(0);

  await page.getByRole('tab', { name: 'Start' }).click();
  await page.locator('[data-start-tile="test"]').focus();
  await press(page, 'Enter');
  // Wait for the outline of the new test and its selected row before Add items….
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
  await expect(page.getByRole('tab', { name: /New test/ })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.getAttribute('role') ?? null))
    .toBe('row');
  await page.getByRole('button', { name: 'Add items…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add items' });
  await expect(dialog.getByRole('checkbox')).toHaveCount(1);
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(
    page.getByRole('treegrid', { name: 'Test outline' }).locator('tr[data-kind="itemRef"]'),
  ).toHaveCount(1);

  // A question opened on its own goes into the open package: it is preselected, Enter adds (A4.1).
  await page.evaluate(() => {
    window.__qti3?.controller.disk.set(
      '/Documents/wasp.xml',
      new TextEncoder().encode(
        '<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="wasp" title="Wasp" adaptive="false" time-dependent="false"><qti-item-body><p>Wasps sting.</p></qti-item-body></qti-assessment-item>',
      ),
    );
    window.__qti3?.controller.nextPick('/Documents/wasp.xml');
  });
  await press(page, 'Control+o');
  await expect(page.getByRole('tab', { name: 'Wasp' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'File' }).click();
  await page.getByRole('menuitem', { name: 'Add to package…' }).click();
  const add = page.getByRole('dialog', { name: 'Add to package' });
  await expect(add.getByRole('radio', { name: 'bees' })).toBeChecked();
  await press(page, 'Enter');
  await expect(add).toBeHidden();
  await expect(page.getByRole('treeitem', { name: /^Items\s*2$/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /^Wasp/ })).toHaveCount(1);
});
