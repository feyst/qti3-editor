// A table by keyboard alone (table, td; info§5.142): moving between cells says where the caret is, and
// selecting cells, merging them and the row and column commands need no mouse (WCAG 2.1.1). Only the
// table is inserted through the menu.
import { expect, test, type Page } from './fixtures';
import { active, expectXsdValid, newItem, openApp, press, runCommand, sheet } from './helpers';

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

test('[asi-3.0.1:td] Tab and the arrow keys name the row and the column; cells are selected, merged and added without the mouse; Escape selects the cell, then the table', async ({
  page,
}) => {
  const announcer = page.locator('[data-announcer]');
  const selected = sheet(page).locator('.qe-cell-selected');
  const rows = sheet(page).locator('table tr');

  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Read the table');
  await page.getByRole('menuitem', { name: 'Insert' }).click();
  await page.getByRole('menuitem', { name: 'Table…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Table' });
  await page.locator('[data-control-id="format.table.rows"]').fill('3');
  await page.locator('[data-control-id="format.table.columns"]').fill('3');
  await dialog.getByRole('button', { name: 'OK' }).click();
  await expect(dialog).toBeHidden();

  await test.step('Tab, Shift+Tab and the arrows say the row and the column', async () => {
    // The browser's own table semantics stay: no role overrides on the cells.
    await expect(sheet(page).locator('table')).not.toHaveAttribute('role', /.+/);
    await expect(sheet(page).locator('td[role]')).toHaveCount(0);
    // The cursor is in the first cell.
    await press(page, 'Tab');
    await expect(announcer).toHaveText('Row 1 of 3, column 2 of 3.');
    await press(page, 'ArrowDown');
    await expect(announcer).toHaveText('Row 2 of 3, column 2 of 3.');
    await press(page, 'Shift+Tab');
    await expect(announcer).toHaveText('Row 2 of 3, column 1 of 3.');
  });

  await test.step('select two cells with Shift+arrow and merge them', async () => {
    await press(page, 'Shift+ArrowRight');
    await expect(selected).toHaveCount(2);
    await runCommand(page, 'Merge cells');
    await expect(sheet(page).locator('td[colspan="2"]')).toHaveCount(1);
    await expect(announcer).toContainText('Cells merged');
    // In the merged cell, the next cell is column 3.
    await press(page, 'Tab');
    await expect(announcer).toHaveText('Row 2 of 3, column 3 of 3.');
  });

  await test.step('add a row from the search, delete one from the menu of Shift+F10', async () => {
    await press(page, 'ArrowUp');
    await runCommand(page, 'Insert row below');
    await expect(rows).toHaveCount(4);
    await press(page, 'Shift+F10');
    await page.getByRole('menuitem', { name: 'Delete row' }).press('Enter');
    await expect(rows).toHaveCount(3);
    await expect.poll(async () => (await active(page)).role).toBe('document');
  });

  await test.step('Escape selects the cell, the next Escape the table', async () => {
    await press(page, 'Escape');
    await expect(selected).toHaveCount(1);
    await expect(announcer).toHaveText('1 cell selected: 1 row and 1 column.');
    await press(page, 'Escape');
    await expect(selected).toHaveCount(0);
    await expect(announcer).toContainText('Table');
    expectXsdValid(await itemXml(page));
  });
});
