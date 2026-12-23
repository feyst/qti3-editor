// Changing a table (table, info§5.142): Format › Table, the block menu and Properties › Table. Both validators of spec/tools check the XML.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, newItem, openApp, press, runCommand, sheet } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

function expectXsdValid(xml: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-tableedit-')), 'table.xml');
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

async function newTable(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Read the table');
  await page.getByRole('menuitem', { name: 'Insert' }).click();
  await page.getByRole('menuitem', { name: 'Table…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Table' });
  await page.locator('[data-control-id="format.table.rows"]').fill('3');
  await page.locator('[data-control-id="format.table.columns"]').fill('2');
  await page.locator('[data-control-id="format.table.header"]').check();
  await page.locator('[data-control-id="format.table.bordered"]').uncheck();
  await dialog.getByRole('button', { name: 'OK' }).click();
  await expect(dialog).toBeHidden();
  await expect(sheet(page).locator('table')).toHaveCount(1);
}

const flat = (xml: string) => xml.replace(/>\s+</g, '><');

test.describe('Table editing', () => {
  test.slow();

  test('Format › Table adds and deletes rows and columns, and undo takes it back', async ({
    page,
  }) => {
    await newTable(page);
    // The cursor is in the first header cell: rows and columns around it.
    await page.getByRole('menuitem', { name: 'Format' }).click();
    await page.getByRole('menuitem', { name: 'Table', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Insert column right' }).click();
    await expect(sheet(page).locator('table thead th')).toHaveCount(3);
    await runCommand(page, 'Insert row below');
    await expect(sheet(page).locator('table tr')).toHaveCount(4);
    let xml = await itemXml(page);
    expectXsdValid(xml);
    expect(flat(xml).match(/<td>/g)).toHaveLength(9);

    await runCommand(page, 'Delete column');
    await expect(sheet(page).locator('table thead th')).toHaveCount(2);
    await press(page, 'Control+z');
    await expect(sheet(page).locator('table thead th')).toHaveCount(3);

    await runCommand(page, 'Delete table');
    await expect(sheet(page).locator('table')).toHaveCount(0);
    xml = await itemXml(page);
    expect(xml).not.toContain('<table');
    expectXsdValid(xml);
  });

  test('the block menu has the table items', async ({ page }) => {
    await newTable(page);
    await press(page, 'Shift+F10');
    const menu = page.getByRole('menu');
    await expect(menu.getByRole('menuitem', { name: 'Insert row above' })).toBeVisible();
    await expectNoAxeViolations(page, 'the block menu in a table');
    await menu.getByRole('menuitem', { name: 'Insert row above' }).click();
    // The header row has a row above it in the thead: three body rows plus the new one.
    await expect(sheet(page).locator('table tr')).toHaveCount(4);
    expectXsdValid(await itemXml(page));
  });

  test('[asi-3.0.1:td] a right-click on a cell opens the same menu, with the caret in that cell', async ({
    page,
  }) => {
    await newTable(page);
    const cell = sheet(page).locator('table tbody tr').nth(1).locator('td').nth(1);
    await cell.click({ button: 'right' });
    const menu = page.getByRole('menu');
    await expect(menu.getByRole('menuitem', { name: 'Insert row below' })).toBeVisible();
    await menu.getByRole('menuitem', { name: 'Delete row' }).click();
    // The row that was clicked is gone: the header, one body row.
    await expect(sheet(page).locator('table tr')).toHaveCount(2);
    expectXsdValid(await itemXml(page));
  });

  test('Properties › Table: the header row, the caption and the scope', async ({ page }) => {
    await newTable(page);
    const props = page.getByRole('complementary').first();
    const folded = props.locator('button[aria-expanded="false"]');
    while ((await folded.count()) > 0) await folded.first().click();
    const field = (name: string) => page.locator(`[data-control-id="${name}"]`);

    await expect(field('page.table.header')).toBeChecked();
    await field('page.table.caption').fill('Islands');
    await field('page.table.caption').press('Enter');
    await expect(sheet(page).locator('table caption')).toHaveText('Islands');

    // The cursor is in a header cell: its scope.
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    await page.keyboard.press('Escape');
    await sheet(page).locator('table thead th').first().click();
    while ((await folded.count()) > 0) await folded.first().click();
    await field('page.own.th.scope').selectOption('row');
    let xml = flat(await itemXml(page));
    expect(xml).toContain('<caption>Islands</caption>');
    expect(xml).toContain('<th scope="row">');
    expectXsdValid(xml);
    await expectNoAxeViolations(page, 'Properties of a table');

    await field('page.table.header').uncheck();
    await expect(sheet(page).locator('table thead')).toHaveCount(0);
    await expect(sheet(page).locator('table tr')).toHaveCount(3);
    xml = await itemXml(page);
    expect(xml).not.toContain('<thead>');
    expectXsdValid(xml);
    await field('page.table.header').check();
    await expect(sheet(page).locator('table thead th')).toHaveCount(2);
    expectXsdValid(await itemXml(page));
  });
});
