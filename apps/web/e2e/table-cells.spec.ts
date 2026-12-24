// Selecting cells and merging them (td colspan, rowspan; info§5.140): with Shift and the arrow keys, by
// dragging the mouse over cells and with Shift+click. The spans, header column and column groups are in
// packages/editor/test/tableSpan.test.ts.
import { expect, test, type Page } from './fixtures';
import { expectXsdValid, newItem, openApp, press, sheet } from './helpers';

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

async function mergeCells(page: Page): Promise<void> {
  await page.getByRole('menuitem', { name: 'Format' }).click();
  await page.getByRole('menuitem', { name: 'Table', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Merge cells', exact: true }).click();
}

test('[asi-3.0.1:td/@colspan | asi-3.0.1:td/@rowspan] cells are selected with the keyboard and with the mouse, and merged', async ({
  page,
}) => {
  const cells = sheet(page).locator('table tbody td');
  const selected = sheet(page).locator('.qe-cell-selected');
  const merged = sheet(page).locator('td[colspan="2"][rowspan="2"]');

  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Read the table');
  await page.getByRole('menuitem', { name: 'Insert' }).click();
  await page.getByRole('menuitem', { name: 'Table…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Table' });
  await page.locator('[data-control-id="format.table.rows"]').fill('4');
  await page.locator('[data-control-id="format.table.columns"]').fill('3');
  await page.locator('[data-control-id="format.table.header"]').check();
  await dialog.getByRole('button', { name: 'OK' }).click();
  await expect(dialog).toBeHidden();

  await test.step('Shift+arrows select cells; Merge cells', async () => {
    await cells.first().click();
    // The cell is empty: Shift+Right is at the edge at once and selects the next cell, Shift+Down a row.
    await press(page, 'Shift+ArrowRight');
    await expect(selected).toHaveCount(2);
    await press(page, 'Shift+ArrowDown');
    await expect(selected).toHaveCount(4);
    await mergeCells(page);
    await expect(merged).toHaveCount(1);
    await press(page, 'Control+z');
    await expect(merged).toHaveCount(0);
  });

  await test.step('dragging over cells selects them; Merge cells', async () => {
    const centre = async (i: number) => {
      const box = await cells.nth(i).boundingBox();
      if (!box) throw new Error('cell not visible');
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const from = await centre(0);
    const to = await centre(4); // second row, second column
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
    await expect(selected).toHaveCount(4);
    await mergeCells(page);
    await expect(merged).toHaveCount(1);
    expectXsdValid(await itemXml(page));
  });

  await test.step('Shift+click extends from the cell with the cursor; an arrow key ends it', async () => {
    const last = sheet(page).locator('table tbody tr').nth(2).locator('td');
    await last.first().click();
    await last.nth(2).click({ modifiers: ['Shift'] });
    await expect(selected).toHaveCount(3);
    await press(page, 'ArrowLeft');
    await expect(selected).toHaveCount(0);
  });
});
