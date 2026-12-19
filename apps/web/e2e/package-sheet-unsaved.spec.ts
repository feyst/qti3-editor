// The package sheet and the packing list of a package that is not saved yet (ux P1-2): they show
// what is in it, by name and without file paths, with Save as; after the save the same tabs are those
// of the package (ADR 0057, aanvulling 2026-12-19). A new package (File › New package) says it is not
// saved yet, and has no arrival report: it did not arrive from anywhere.
import { expect, test } from './fixtures';
import { expectNoAxeViolations, newItem, openApp, press, runCommand } from './helpers';

const sheet = (page: import('./fixtures').Page) =>
  page.locator('[data-shared-sheet][data-unsaved-package]');

test.describe('the package sheet before the package is saved', () => {
  test('shows the items and the test by name, and Save as makes it the sheet of the package', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Which bee makes honey?');
    await page.getByRole('tab', { name: 'Start' }).click();
    await page.locator('[data-start-tile="test"]').focus();
    await press(page, 'Enter');
    await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();

    await runCommand(page, 'Shared texts and tools');
    await expect(sheet(page)).toBeVisible();
    await expect(page.getByRole('tab', { name: /Shared texts and tools/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByText(/^Open a package first/)).toHaveCount(0);
    await expect(sheet(page).getByRole('heading', { name: 'Items (1)' })).toBeVisible();
    await expect(sheet(page).getByRole('listitem')).toHaveText([
      'Which bee makes honey?',
      'New test',
    ]);
    await expect(sheet(page).getByRole('heading', { name: 'Shared texts (0)' })).toBeVisible();
    await expect(sheet(page).getByRole('heading', { name: 'Tests (1)' })).toBeVisible();
    // No file paths: the names the author knows.
    await expect(sheet(page)).not.toContainText('.xml');
    // The panel lists the same package, without the sheet's own tab.
    await expect(page.getByRole('treeitem', { name: /^Items\s*1$/ })).toBeVisible();
    await expect(page.locator('.qe-pkg-where')).toHaveText('Not saved yet');
    await expectNoAxeViolations(page, 'unsaved package sheet');

    await sheet(page).getByRole('button', { name: 'Save as…' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.evaluate((p) => {
      window.__qti3?.controller.nextPick(p);
    }, '/Documents/bees.zip');
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();

    // One sheet tab, now with the grid of the saved package.
    const tabs = page.getByRole('tab', { name: /Shared texts and tools/ });
    await expect(tabs).toHaveCount(1);
    await tabs.click();
    await expect(page.locator('[data-sheet-grid]')).toBeVisible();
    await expect(sheet(page)).toHaveCount(0);
    await press(page, 'Control+Shift+K');
    await expect(tabs).toHaveCount(1);
  });

  test('without any open item there is no package: the sheet says so', async ({ page }) => {
    await openApp(page);
    await runCommand(page, 'Shared texts and tools');
    await expect(page.locator('[data-announcer]')).toHaveText(/^Open a package first/);
    await expect(page.getByRole('tab', { name: /Shared texts and tools/ })).toHaveCount(0);
  });

  test('a new package says it is not saved yet, and has no arrival report', async ({ page }) => {
    await openApp(page);
    await runCommand(page, 'New package');
    await expect(page.getByRole('tab', { name: /Packing list/ })).toBeVisible();
    await expect(page.locator('.qe-pkg-where')).toHaveText('Not saved yet');
    await expect(page.locator('[data-package-list]')).toBeVisible();
    await expect(page.locator('[data-arrival]')).toHaveCount(0);
    await expect(page.locator('[data-package-list] > .qe-to-note').first()).toHaveText(
      /^Everything that goes into the zip/,
    );
  });

  test('the packing list shows the unsaved package too, and is the packing list of the package once saved', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Which bee makes honey?');
    await press(page, 'Control+Shift+P');
    const list = page.locator('[data-package-list][data-unsaved-package]');
    await expect(list).toBeVisible();
    await expect(page.getByText(/^Open a package first/)).toHaveCount(0);
    await expect(list.getByRole('listitem')).toHaveText(['Which bee makes honey?']);
    await expect(list).not.toContainText('.xml');
    await expectNoAxeViolations(page, 'unsaved packing list');

    await list.getByRole('button', { name: 'Save as…' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.evaluate((p) => {
      window.__qti3?.controller.nextPick(p);
    }, '/Documents/bees.zip');
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const tabs = page.getByRole('tab', { name: /Packing list/ });
    await expect(tabs).toHaveCount(1);
    await tabs.click();
    await expect(page.locator('[data-package-list]')).toBeVisible();
    await expect(list).toHaveCount(0);
    // The line is called as in the tree: by its first line of text, never by its file name.
    await expect(page.locator('[data-package-list]')).toContainText('Which bee makes honey?');
    await expect(page.locator('[data-package-list]')).not.toContainText('qe-item.xml');
  });
});
