// Insert › Table… (table, info§5.142): rows, columns, header row and caption in one dialog; Tab in the
// last cell adds a row. Both validators of spec/tools check the XML.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, newItem, openApp, press, sheet } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

function expectXsdValid(xml: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-table-')), 'table.xml');
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

test.describe('Table', () => {
  test.slow();

  test('Insert › Table… makes a table with a header row and a caption; Tab in the last cell adds a row', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Read the table');
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: 'Table…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Table' });
    await expect(dialog).toBeVisible();
    await expectNoAxeViolations(page, 'the table dialog');
    await page.locator('[data-control-id="format.table.rows"]').fill('3');
    await page.locator('[data-control-id="format.table.columns"]').fill('2');
    await page.locator('[data-control-id="format.table.header"]').check();
    await page.locator('[data-control-id="format.table.caption"]').fill('Islands');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    await expect(sheet(page).locator('table caption')).toHaveText('Islands');
    await expect(sheet(page).locator('table thead th')).toHaveCount(2);
    await expect(sheet(page).locator('table tbody tr')).toHaveCount(2);
    // The cursor is in the first cell.
    await page.keyboard.type('Name');
    const xml = await itemXml(page);
    expect(xml.replace(/>\s+</g, '><')).toMatch(/<th [^>]*scope="col"[^>]*><p>Name<\/p><\/th>/);
    expectXsdValid(xml);

    // Five Tabs reach the last of the six cells; the sixth adds a row.
    for (let i = 0; i < 6; i += 1) await press(page, 'Tab');
    await expect(sheet(page).locator('table tbody tr')).toHaveCount(3);
  });

  test('without a header row the table has body rows only; a size out of range is refused', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Read the table');
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: 'Table…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Table' });
    await page.locator('[data-control-id="format.table.rows"]').fill('40');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog.getByRole('alert')).toContainText('Rows: 1 to 30');
    await page.locator('[data-control-id="format.table.rows"]').fill('2');
    await page.locator('[data-control-id="format.table.columns"]').fill('2');
    await page.locator('[data-control-id="format.table.header"]').uncheck();
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    await expect(sheet(page).locator('table thead')).toHaveCount(0);
    await expect(sheet(page).locator('table td')).toHaveCount(4);
    const xml = await itemXml(page);
    expect(xml).not.toContain('<thead>');
    expectXsdValid(xml);
  });
});
