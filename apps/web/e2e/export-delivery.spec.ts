// File > Export in a real browser: the dialog of the export gate and the download of one item.
// Export for delivery of a package (what is written, what stops it) is vitest
// (src/shell/package/deliveryFlow.test.tsx).
import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';
import {
  expectNoAxeViolations,
  expectXsdValid,
  insertChoice,
  newItem,
  openApp,
  runCommand,
} from './helpers';

test('Export of one item: an error says what to fix and goes there; the clean item is downloaded as XML', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await test.step('no correct answer yet', async () => {
    await page.getByRole('menuitem', { name: 'File', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Export', exact: true }).click();
    await page.getByRole('menuitem', { name: /This item as \.xml/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Fix these before exporting' });
    await expect(dialog.locator('[data-export-errors] li').first()).toContainText(/correct answer/);
    await expectNoAxeViolations(page, 'export blocked');
    await dialog.getByRole('button', { name: 'Go to the first one' }).click();
    await expect(dialog).toBeHidden();
  });
  await test.step('the clean item is downloaded', async () => {
    await page.getByRole('button', { name: /^Mark correct, answer A/ }).click();
    const download = page.waitForEvent('download');
    await runCommand(page, 'Export item');
    const naming = page.getByRole('dialog', { name: 'Name this item' });
    await naming.getByLabel('Title').fill('Clean item');
    await naming.getByRole('button', { name: 'Export' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.xml$/);
    expectXsdValid(readFileSync(await file.path(), 'utf8'), 'item.xml');
  });
});
