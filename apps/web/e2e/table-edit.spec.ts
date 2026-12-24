// Making and changing a table (table, info§5.142): Insert › Table…, Tab in the last cell, Format › Table
// and the menu of a right-click, undo, and the lines around the cells as the browser draws them.
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  expectXsdValid,
  newItem,
  openApp,
  press,
  runCommand,
  sheet,
} from './helpers';

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

test('[asi-3.0.1:td] a table is inserted, filled and changed: Tab adds a row, Format › Table and a right-click add and delete, undo takes it back', async ({
  page,
}) => {
  const table = sheet(page).locator('table');

  await test.step('Insert › Table…: a size out of range is refused, then the table is there', async () => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Read the table');
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: 'Table…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Table' });
    await expect(dialog).toBeVisible();
    await expectNoAxeViolations(page, 'the table dialog');
    await page.locator('[data-control-id="format.table.rows"]').fill('40');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog.getByRole('alert')).toContainText('Rows: 1 to 30');
    await page.locator('[data-control-id="format.table.rows"]').fill('3');
    await page.locator('[data-control-id="format.table.columns"]').fill('2');
    await page.locator('[data-control-id="format.table.header"]').check();
    await page.locator('[data-control-id="format.table.caption"]').fill('Islands');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    await expect(table.locator('caption')).toHaveText('Islands');
    await expect(table.locator('thead th')).toHaveCount(2);
    await expect(table.locator('tbody tr')).toHaveCount(2);
    // A new table has lines, on header cells and on body cells.
    for (const cell of [table.locator('th').first(), table.locator('td').first()])
      await expect(cell).toHaveCSS('border-top-style', 'solid');
  });

  await test.step('the cursor is in the first cell; Tab in the last cell adds a row', async () => {
    await page.keyboard.type('Name');
    await expect(table.locator('th').first()).toHaveText('Name');
    for (let i = 0; i < 6; i += 1) await press(page, 'Tab');
    await expect(table.locator('tbody tr')).toHaveCount(3);
  });

  await test.step('Format › Table and the commands add and delete; undo takes it back', async () => {
    await page.getByRole('menuitem', { name: 'Format' }).click();
    await page.getByRole('menuitem', { name: 'Table', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Insert column right' }).click();
    await expect(table.locator('thead th')).toHaveCount(3);
    await runCommand(page, 'Insert row below');
    await expect(table.locator('tr')).toHaveCount(5);
    await runCommand(page, 'Delete column');
    await expect(table.locator('thead th')).toHaveCount(2);
    await press(page, 'Control+z');
    await expect(table.locator('thead th')).toHaveCount(3);
  });

  await test.step('a right-click on a cell opens the menu with the caret in that cell', async () => {
    const cell = table.locator('tbody tr').first().locator('td').nth(1);
    await cell.click();
    await page.keyboard.type('gone');
    await cell.click({ button: 'right' });
    await page.getByRole('menu').getByRole('menuitem', { name: 'Delete row' }).click();
    // The row that was clicked is the one that went.
    await expect(table.locator('tr')).toHaveCount(4);
    await expect(table).not.toContainText('gone');
    expectXsdValid(await itemXml(page));
  });
});
