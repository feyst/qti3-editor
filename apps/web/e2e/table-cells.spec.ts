// Finishing the table (table, info§5.140): merge and split cells (td/th colspan, rowspan), a header column
// (th scope="row") and column groups (colgroup, col, span). Both validators of spec/tools check the XML.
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
  return text.replace(/>\s+</g, '><');
}

async function newTable(page: Page, rows: number, columns: number): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Read the table');
  await page.getByRole('menuitem', { name: 'Insert' }).click();
  await page.getByRole('menuitem', { name: 'Table…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Table' });
  await page.locator('[data-control-id="format.table.rows"]').fill(String(rows));
  await page.locator('[data-control-id="format.table.columns"]').fill(String(columns));
  await page.locator('[data-control-id="format.table.header"]').check();
  await page.locator('[data-control-id="format.table.bordered"]').uncheck();
  await dialog.getByRole('button', { name: 'OK' }).click();
  await expect(dialog).toBeHidden();
  await expect(sheet(page).locator('table')).toHaveCount(1);
}

async function unfold(page: Page): Promise<void> {
  const folded = page.getByRole('complementary').first().locator('button[aria-expanded="false"]');
  while ((await folded.count()) > 0) await folded.first().click();
}
const field = (page: Page, id: string) => page.locator(`[data-control-id="${id}"]`);

test.describe('Table cells, header column and column groups', () => {
  test.slow();

  test('[asi-3.0.1:td/@colspan | asi-3.0.1:td/@rowspan] Format › Table and Properties merge and split cells; the XML stays valid', async ({
    page,
  }) => {
    await newTable(page, 4, 3); // header + 3 body rows, 3 columns
    await sheet(page).locator('table tbody td').first().click();
    await page.getByRole('menuitem', { name: 'Format' }).click();
    await page.getByRole('menuitem', { name: 'Table', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Merge cell with the cell to the right' }).click();
    let xml = await itemXml(page);
    expect(xml).toContain('<td colspan="2">');
    expectXsdValid(xml);

    // Merge down with the block menu (Shift+F10), then undo takes both steps back one by one.
    await press(page, 'Shift+F10');
    await page.getByRole('menuitem', { name: 'Merge cell with the cell below' }).click();
    xml = await itemXml(page);
    expect(xml).toMatch(/<td (colspan="2" rowspan="2"|rowspan="2" colspan="2")>/);
    expectXsdValid(xml);
    await press(page, 'Control+z');
    expect(await itemXml(page)).not.toContain('rowspan');

    // The spans in Properties, and Split.
    await unfold(page);
    await field(page, 'page.table.td.rowspan').fill('2');
    await field(page, 'page.table.td.rowspan').press('Enter');
    xml = await itemXml(page);
    expect(xml).toMatch(/<td (colspan="2" rowspan="2"|rowspan="2" colspan="2")>/);
    expectXsdValid(xml);
    await expectNoAxeViolations(page, 'Properties of a merged cell');
    await unfold(page);
    await field(page, 'page.table.split').click();
    xml = await itemXml(page);
    expect(xml).not.toMatch(/colspan|rowspan/);
    expect((xml.match(/<td>/g) ?? []).length).toBe(9);
    expectXsdValid(xml);

    // A merge that does not fit says so and changes nothing.
    await sheet(page).locator('table tbody td').nth(2).click();
    await unfold(page);
    await expect(field(page, 'page.table.mergeRight')).toHaveAttribute('aria-disabled', 'true');
    expect(await itemXml(page)).not.toMatch(/colspan|rowspan/);
  });

  test('[asi-3.0.1:th/@scope] Properties › Table: a header column, and the scope of a header cell', async ({
    page,
  }) => {
    await newTable(page, 3, 2);
    await sheet(page).locator('table tbody td').first().click();
    await unfold(page);
    await field(page, 'page.table.headerColumn').check();
    let xml = await itemXml(page);
    expect((xml.match(/<th scope="row">/g) ?? []).length).toBe(2);
    expect((xml.match(/<th scope="col">/g) ?? []).length).toBe(2);
    expectXsdValid(xml);
    await expect(sheet(page).locator('table tbody th')).toHaveCount(2);
    await unfold(page);
    await field(page, 'page.table.headerColumn').uncheck();
    xml = await itemXml(page);
    expect(xml).not.toContain('scope="row"');
    expectXsdValid(xml);
  });

  test('[asi-3.0.1:colgroup/@span | asi-3.0.1:col/@span | asi-3.0.1:col/@class | asi-3.0.1:colgroup/@class | vocab§2.8] Properties › Table: column groups with span, col and a width class', async ({
    page,
  }) => {
    await newTable(page, 3, 4);
    await sheet(page).locator('table tbody td').first().click();
    await unfold(page);
    await field(page, 'page.table.colgroup.add').click();
    await unfold(page);
    await field(page, 'page.table.colgroup.span').fill('2');
    await field(page, 'page.table.colgroup.span').press('Enter');
    let xml = await itemXml(page);
    expect(xml).toContain('<colgroup span="2"/>');
    expectXsdValid(xml);

    await unfold(page);
    await field(page, 'page.table.colgroup.add').click();
    await unfold(page);
    await field(page, 'page.table.col.add').last().click();
    await unfold(page);
    await field(page, 'page.table.col.span').first().fill('2');
    await field(page, 'page.table.col.span').first().press('Enter');
    xml = await itemXml(page);
    expect(xml).toMatch(/<colgroup span="2"\/><colgroup><col span="2"\/><\/colgroup>/);
    expect(xml.indexOf('<colgroup')).toBeLessThan(xml.indexOf('<thead>'));
    expectXsdValid(xml);
    await unfold(page);
    await field(page, 'page.table.col.width').first().selectOption('qti-width-1-4');
    await unfold(page);
    await field(page, 'page.table.colgroup.width').first().selectOption('qti-width-1-2');
    xml = await itemXml(page);
    expect(xml).toContain('<col class="qti-width-1-4" span="2"/>');
    expect(xml).toContain('<colgroup class="qti-width-1-2" span="2"/>');
    expectXsdValid(xml);
    await expectNoAxeViolations(page, 'Properties of column groups');

    await unfold(page);
    await field(page, 'page.table.colgroup.remove').first().click();
    await unfold(page);
    await field(page, 'page.table.colgroup.remove').first().click();
    xml = await itemXml(page);
    expect(xml).not.toContain('colgroup');
    expectXsdValid(xml);
  });

  test('[asi-3.0.1:td/@colspan | asi-3.0.1:td/@rowspan] rows and columns in a table with merged cells: the spans grow and shrink with them', async ({
    page,
  }) => {
    await newTable(page, 4, 3); // header + 3 body rows, 3 columns
    const cells = sheet(page).locator('table tbody td');
    await cells.first().click();
    await page.getByRole('menuitem', { name: 'Format' }).click();
    await page.getByRole('menuitem', { name: 'Table', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Merge cell with the cell below' }).click();
    let xml = await itemXml(page);
    expect(xml).toContain('<td rowspan="2">');

    // A row above the second row goes through the tall cell: it spans three rows now.
    await cells.nth(3).click(); // second body row, the first cell after the tall one
    await runCommand(page, 'Insert row above');
    xml = await itemXml(page);
    expect(xml).toContain('<td rowspan="3">');
    expectXsdValid(xml);

    // Delete the new row again: back to two rows.
    await runCommand(page, 'Delete row');
    xml = await itemXml(page);
    expect(xml).toContain('<td rowspan="2">');
    expectXsdValid(xml);

    // A column left of the second column goes next to the tall cell.
    await sheet(page).locator('table tbody tr').nth(2).locator('td').first().click();
    await runCommand(page, 'Insert column left');
    xml = await itemXml(page);
    expect((xml.match(/<th scope="col">/g) ?? []).length).toBe(4);
    expect(xml).toContain('<td rowspan="2">');
    expectXsdValid(xml);

    // Undo takes the column back; the table is valid and the span stays.
    await press(page, 'Control+z');
    xml = await itemXml(page);
    expect((xml.match(/<th scope="col">/g) ?? []).length).toBe(3);
    expectXsdValid(xml);

    // Merge to the right, then delete a column the wide cell covers: it shrinks.
    await cells.nth(3).click();
    await page.getByRole('menuitem', { name: 'Format' }).click();
    await page.getByRole('menuitem', { name: 'Table', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Merge cell with the cell to the right' }).click();
    expect(await itemXml(page)).toContain('colspan="2"');
    await sheet(page).locator('table tbody tr').nth(2).locator('td').nth(1).click();
    await runCommand(page, 'Delete column');
    xml = await itemXml(page);
    expect(xml).not.toContain('colspan');
    expectXsdValid(xml);
    await expectNoAxeViolations(page, 'a table after row and column changes');
  });

  test('[asi-3.0.1:td/@colspan | asi-3.0.1:td/@rowspan] a selection of cells with the keyboard: Shift+arrows, Merge cells, Delete empties them; axe is clean', async ({
    page,
  }) => {
    await newTable(page, 4, 3); // header + 3 body rows, 3 columns
    const cells = sheet(page).locator('table tbody td');
    await cells.first().click();
    // The cell is empty: Shift+Right is at the edge at once and selects the next cell, Shift+Down a row.
    await press(page, 'Shift+ArrowRight');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(2);
    await press(page, 'Shift+ArrowDown');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(4);
    await expectNoAxeViolations(page, 'a selection of cells');
    await page.getByRole('menuitem', { name: 'Format' }).click();
    await page.getByRole('menuitem', { name: 'Table', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Merge cells', exact: true }).click();
    let xml = await itemXml(page);
    expect(xml).toMatch(/<td (colspan="2" rowspan="2"|rowspan="2" colspan="2")>/);
    expectXsdValid(xml);

    // Delete empties the selected cells; the cells stay.
    await cells.first().click();
    await page.keyboard.type('one');
    await sheet(page).locator('table tbody tr').nth(2).locator('td').first().click();
    await page.keyboard.type('two');
    await press(page, 'Shift+ArrowRight');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(2);
    await press(page, 'Delete');
    xml = await itemXml(page);
    expect(xml).toContain('one');
    expect(xml).not.toContain('two');
    expectXsdValid(xml);
    // An arrow key ends the selection.
    await press(page, 'Shift+ArrowRight');
    await press(page, 'ArrowLeft');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(0);
  });

  test('[asi-3.0.1:td/@colspan | asi-3.0.1:td/@rowspan] a selection of cells with the mouse: drag over cells, Shift+click, Merge cells in Properties', async ({
    page,
  }) => {
    await newTable(page, 4, 3);
    const cells = sheet(page).locator('table tbody td');
    const centre = async (i: number) => {
      const box = await cells.nth(i).boundingBox();
      if (!box) throw new Error('cell not visible');
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const from = await centre(0);
    const to = await centre(4); // second row, second column
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
    await page.mouse.move(to.x, to.y, { steps: 4 });
    await page.mouse.up();
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(4);
    await unfold(page);
    await field(page, 'page.table.merge').click();
    let xml = await itemXml(page);
    expect(xml).toMatch(/<td (colspan="2" rowspan="2"|rowspan="2" colspan="2")>/);
    expectXsdValid(xml);

    // Shift+click extends from the cell the cursor is in.
    const last = sheet(page).locator('table tbody tr').nth(2).locator('td');
    await last.first().click();
    await last.nth(2).click({ modifiers: ['Shift'] });
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(3);
    await press(page, 'Control+z');
    xml = await itemXml(page);
    expect(xml).not.toMatch(/colspan|rowspan/);
    expectXsdValid(xml);
  });

  test('[asi-3.0.1:thead] Header row on and off in a table with merged cells', async ({ page }) => {
    await newTable(page, 4, 3);
    await unfold(page);
    await field(page, 'page.table.header').uncheck();
    // The old header row is the first body row now: merge it with the row below, then the header goes on again.
    await sheet(page).locator('table tbody td').first().click();
    await page.getByRole('menuitem', { name: 'Format' }).click();
    await page.getByRole('menuitem', { name: 'Table', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Merge cell with the cell below' }).click();
    let xml = await itemXml(page);
    expect(xml).not.toContain('<thead>');
    expect(xml).toContain('rowspan="2"');
    expectXsdValid(xml);
    await unfold(page);
    await field(page, 'page.table.header').check();
    xml = await itemXml(page);
    // The merged cell is cut at the header: its rest goes on below.
    expect(xml).toContain('<thead>');
    expect(xml).not.toContain('rowspan');
    expectXsdValid(xml);
  });
});
