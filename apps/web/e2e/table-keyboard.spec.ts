// A table by keyboard alone (table, td; info§5.142): moving between cells says where the caret is, and
// selecting cells, merging them and the row and column commands need no mouse (WCAG 2.1.1).
import { expect, test, type Page } from './fixtures';
import { expectXsdValid, newItem, openApp, press, runCommand, sheet } from './helpers';

const announcer = (page: Page) => page.locator('[data-announcer]');

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text.replace(/>\s+</g, '><');
}

test.describe('A table by keyboard', () => {
  test.slow();

  test('[asi-3.0.1:td] Tab and the arrow keys name the row and the column; cells are selected, merged and added without the mouse', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Read the table');
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: 'Table…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Table' });
    await page.locator('[data-control-id="format.table.rows"]').fill('3');
    await page.locator('[data-control-id="format.table.columns"]').fill('3');
    await page.locator('[data-control-id="format.table.header"]').uncheck();
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();

    // The browser's own table semantics stay: no role overrides on the cells.
    await expect(sheet(page).locator('table')).not.toHaveAttribute('role', /.+/);
    await expect(sheet(page).locator('td[role]')).toHaveCount(0);

    // The cursor is in the first cell. Tab goes on, Shift+Tab back, the arrows go down.
    await press(page, 'Tab');
    await expect(announcer(page)).toHaveText('Row 1 of 3, column 2 of 3.');
    await press(page, 'ArrowDown');
    await expect(announcer(page)).toHaveText('Row 2 of 3, column 2 of 3.');
    await press(page, 'Shift+Tab');
    await expect(announcer(page)).toHaveText('Row 2 of 3, column 1 of 3.');

    // Select two cells with Shift+arrow, merge them from the command palette.
    await press(page, 'Shift+ArrowRight');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(2);
    await runCommand(page, 'Merge cells');
    await expect(sheet(page).locator('td[colspan="2"]')).toHaveCount(1);
    await expect(announcer(page)).toContainText('Cells merged');

    // In the merged cell, the next cell is column 3.
    await press(page, 'Tab');
    await expect(announcer(page)).toHaveText('Row 2 of 3, column 3 of 3.');

    // Rows and columns by keyboard: the command palette, and the block menu with Shift+F10.
    await press(page, 'ArrowUp');
    await runCommand(page, 'Insert row below');
    await expect(sheet(page).locator('table tr')).toHaveCount(4);
    await press(page, 'Shift+F10');
    await page.getByRole('menuitem', { name: 'Delete row' }).click();
    await expect(sheet(page).locator('table tr')).toHaveCount(3);

    const xml = await itemXml(page);
    expect(xml).toContain('colspan="2"');
    expectXsdValid(xml);
  });

  test('[asi-3.0.1:table] with the table as the last block, Arrow down in the last row and Ctrl+End go to a paragraph under it', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Read the table');
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: 'Table…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Table' });
    await page.locator('[data-control-id="format.table.rows"]').fill('2');
    await page.locator('[data-control-id="format.table.columns"]').fill('2');
    await page.locator('[data-control-id="format.table.header"]').uncheck();
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    const cells = sheet(page).locator('table td');
    await cells.nth(3).click();
    await press(page, 'ArrowDown');
    await page.keyboard.type('under');
    let xml = await itemXml(page);
    expect(xml).toMatch(/<\/table><p>under<\/p>/);
    expectXsdValid(xml);
    // Ctrl+End from the top of the table: the same paragraph, none is added.
    await cells.nth(0).click();
    await press(page, 'Control+End');
    await page.keyboard.type('!');
    xml = await itemXml(page);
    expect(xml).toMatch(/<\/table><p>under!<\/p>/);
    // Undo takes the typing and the paragraph away again.
    await press(page, 'Control+z');
    await press(page, 'Control+z');
    expect(await itemXml(page)).not.toContain('under');
    // No paragraph yet: Ctrl+End adds one.
    await cells.nth(0).click();
    await press(page, 'Control+End');
    await page.keyboard.type('end');
    const last = await itemXml(page);
    expect(last.slice(last.indexOf('<qti-item-body')), last).toMatch(/<\/table><p>end<\/p>/);
  });

  test('[asi-3.0.1:td] Select row, Select column and Select table in Format › Table; the messages use the singular', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Read the table');
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: 'Table…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Table' });
    await page.locator('[data-control-id="format.table.rows"]').fill('2');
    await page.locator('[data-control-id="format.table.columns"]').fill('3');
    await page.locator('[data-control-id="format.table.header"]').uncheck();
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    await expect(announcer(page)).toHaveText('Table inserted, 2 rows and 3 columns.');
    const cells = sheet(page).locator('table td');
    await cells.nth(1).click();
    await runCommand(page, 'Select column');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(2);
    await expect(announcer(page)).toHaveText('2 cells selected: 2 rows and 1 column.');
    await cells.nth(1).click();
    await runCommand(page, 'Select row');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(3);
    await expect(announcer(page)).toHaveText('3 cells selected: 1 row and 3 columns.');
    await runCommand(page, 'Select table');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(6);
    // Merging the row: "spans 3 columns and 1 row".
    await cells.nth(1).click();
    await runCommand(page, 'Select row');
    await runCommand(page, 'Merge cells');
    await expect(announcer(page)).toContainText('The cell spans 3 columns and 1 row.');
  });

  test('[asi-3.0.1:td] Escape in a cell selects that cell, the next Escape the table; Select cell is in Format › Table', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Read the table');
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: 'Table…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Table' });
    await page.locator('[data-control-id="format.table.header"]').uncheck();
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    const cells = sheet(page).locator('table td');
    await cells.nth(4).click();
    await press(page, 'Escape');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(1);
    await expect(announcer(page)).toHaveText('1 cell selected: 1 row and 1 column.');
    await press(page, 'Escape');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(0);
    await expect(announcer(page)).toContainText('Table');
    // Back into the text, then the menu item.
    await cells.nth(2).click();
    await page.getByRole('menuitem', { name: 'Format' }).click();
    await page.getByRole('menuitem', { name: 'Table', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Select cell' }).click();
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(1);
  });
});
