// Insert › Table inside a table cell makes a nested table, as in Word (table, td; info§5.142). The
// selection of cells, the clipboard and the table commands then work on the inner table only.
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

async function insertTable(page: Page, rows: number, columns: number): Promise<void> {
  await page.getByRole('menuitem', { name: 'Insert' }).click();
  await page.getByRole('menuitem', { name: 'Table…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Table' });
  await page.locator('[data-control-id="format.table.rows"]').fill(String(rows));
  await page.locator('[data-control-id="format.table.columns"]').fill(String(columns));
  await page.locator('[data-control-id="format.table.bordered"]').uncheck();
  await page.locator('[data-control-id="format.table.header"]').uncheck();
  await dialog.getByRole('button', { name: 'OK' }).click();
  await expect(dialog).toBeHidden();
}

async function clipboard(
  page: Page,
  type: 'copy' | 'cut' | 'paste',
  data: { html?: string; text?: string } = {},
): Promise<{ html: string; text: string; prevented: boolean }> {
  return page.evaluate(
    ({ type: kind, html, text }) => {
      const store: Record<string, string> = { 'text/html': html ?? '', 'text/plain': text ?? '' };
      const ev = new Event(kind, { bubbles: true, cancelable: true });
      Object.defineProperty(ev, 'clipboardData', {
        value: {
          getData: (t: string) => store[t] ?? '',
          setData: (t: string, v: string) => {
            store[t] = v;
          },
        },
      });
      (document.activeElement ?? document.body).dispatchEvent(ev);
      return {
        html: store['text/html'] ?? '',
        text: store['text/plain'] ?? '',
        prevented: ev.defaultPrevented,
      };
    },
    { type, ...data },
  );
}

/** An outer table of 2 x 2 with a nested table of 2 x 2 in its first cell. */
async function nested(page: Page) {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Read the tables');
  await insertTable(page, 2, 2);
  const outerCells = sheet(page).locator('table').first().locator(':scope > tbody > tr > td');
  await outerCells.nth(0).click();
  await page.keyboard.type('outer');
  await insertTable(page, 2, 2);
  await expect(sheet(page).locator('table')).toHaveCount(2);
  const inner = sheet(page).locator('table table');
  await expect(inner).toHaveCount(1);
  return { outerCells, inner, innerCells: inner.locator('td') };
}

test.describe('A table inside a table cell', () => {
  test.slow();

  test('[asi-3.0.1:td] Insert › Table in a cell nests a table; the XML is valid and axe is clean', async ({
    page,
  }) => {
    const { outerCells, innerCells } = await nested(page);
    await innerCells.nth(0).click();
    await page.keyboard.type('i1');
    await innerCells.nth(3).click();
    await page.keyboard.type('i4');
    // The inner table is in the first outer cell, after its paragraph; the outer grid is untouched.
    await expect(outerCells.nth(0).locator('table')).toHaveCount(1);
    await expect(outerCells.nth(1).locator('table')).toHaveCount(0);
    const xml = await itemXml(page);
    expect(xml).toMatch(/<td><p>outer<\/p><table>.*<\/table><\/td>/);
    expect((xml.match(/<table>/g) ?? []).length).toBe(2);
    expectXsdValid(xml);
    await expectNoAxeViolations(page, 'a nested table');
  });

  test('[asi-3.0.1:td] cell selection, copy and paste work in the inner table and leave the outer one alone', async ({
    page,
  }) => {
    const { outerCells, innerCells } = await nested(page);
    await innerCells.nth(0).click();
    await page.keyboard.type('a');
    await innerCells.nth(1).click();
    await page.keyboard.type('b');
    await innerCells.nth(0).click();
    await press(page, 'End');
    await press(page, 'Shift+ArrowRight');
    // Only the two inner cells are selected, no outer cell.
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(2);
    await expect(sheet(page).locator('table table .qe-cell-selected')).toHaveCount(2);
    const copied = await clipboard(page, 'copy');
    expect(copied.prevented).toBe(true);
    expect(copied.text).toBe('a\tb');
    // Paste it into the second inner row.
    await innerCells.nth(2).click();
    await clipboard(page, 'paste', copied);
    let xml = await itemXml(page);
    expect(xml).toContain('<p>a</p></td><td><p>b</p></td></tr><tr><td><p>a</p></td><td><p>b</p>');
    expect((xml.match(/<table>/g) ?? []).length).toBe(2);
    expect((xml.match(/<tr>/g) ?? []).length).toBe(4);
    expect(xml).toContain('<p>outer</p>');
    expectXsdValid(xml);
    // Delete empties the selected inner cells only.
    await innerCells.nth(0).click();
    await press(page, 'End');
    await press(page, 'Shift+ArrowRight');
    await press(page, 'Delete');
    xml = await itemXml(page);
    expect(xml).toContain('<p>outer</p>');
    expect((xml.match(/<p>a<\/p>/g) ?? []).length).toBe(1);
    await expect(outerCells).toHaveCount(4);
  });

  test('[asi-3.0.1:td] the table commands act on the inner table: rows, merge, Delete table', async ({
    page,
  }) => {
    const { outerCells, inner, innerCells } = await nested(page);
    await innerCells.nth(0).click();
    await runCommand(page, 'Insert row below');
    await expect(inner.locator('tr')).toHaveCount(3);
    const outer = sheet(page).locator('table').first();
    await expect(outer.locator(':scope > tbody > tr')).toHaveCount(2);
    await runCommand(page, 'Insert column right');
    await expect(inner.locator('tr').first().locator('td')).toHaveCount(3);
    await expect(outer.locator(':scope > tbody > tr').first().locator(':scope > td')).toHaveCount(
      2,
    );
    // Merge two inner cells.
    await innerCells.nth(0).click();
    await press(page, 'Shift+ArrowRight');
    await page.getByRole('menuitem', { name: 'Format' }).click();
    await page.getByRole('menuitem', { name: 'Table', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Merge cells', exact: true }).click();
    await expect(inner.locator('td[colspan="2"]')).toHaveCount(1);
    await expect(outer.locator(':scope > tbody > tr > td[colspan]')).toHaveCount(0);
    const xml = await itemXml(page);
    expect(xml).toContain('colspan="2"');
    expectXsdValid(xml);
    // Delete table removes the inner table, and the outer one stays.
    await innerCells.nth(0).click();
    await runCommand(page, 'Delete table');
    await expect(sheet(page).locator('table')).toHaveCount(1);
    await expect(outerCells).toHaveCount(4);
    expect(await itemXml(page)).toContain('<p>outer</p>');
    // Undo brings the inner table back in one step.
    await press(page, 'Control+z');
    await expect(sheet(page).locator('table')).toHaveCount(2);
  });
});
