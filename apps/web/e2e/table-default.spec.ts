// A new table starts without a header row, as in Word (thead, info§5.143); Header row in Properties › Table
// adds one, and only then does AUTH-23 (empty header cell) have something to say.
import { expect, test, type Page } from './fixtures';
import { expectXsdValid, newItem, openApp, press, sheet } from './helpers';

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text.replace(/>\s+</g, '><');
}

const EMPTY_HEADER = 'This header cell is empty';

test.describe('A new table has no header row', () => {
  test.slow();

  test('[asi-3.0.1:thead] The dialog starts with Header row off; the table has no th and no empty-header warning; Properties adds the row', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Read the table');
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: 'Table…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Table' });
    await expect(page.locator('[data-control-id="format.table.header"]')).not.toBeChecked();
    await page.locator('[data-control-id="format.table.rows"]').fill('3');
    await page.locator('[data-control-id="format.table.columns"]').fill('2');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();

    await expect(sheet(page).locator('table')).toHaveCount(1);
    await expect(sheet(page).locator('th')).toHaveCount(0);
    await expect(sheet(page).locator('td')).toHaveCount(6);
    await expect(page.getByText(EMPTY_HEADER)).toHaveCount(0);
    let xml = await itemXml(page);
    expect(xml).not.toContain('<thead>');
    expectXsdValid(xml);

    // The author asks for a header row, and leaves it empty: now it is reported.
    await sheet(page).locator('td').first().click();
    const folded = page.getByRole('complementary').first().locator('button[aria-expanded="false"]');
    while ((await folded.count()) > 0) await folded.first().click();
    await page.locator('[data-control-id="page.table.header"]').check();
    await expect(sheet(page).locator('thead th')).toHaveCount(2);
    await expect(page.getByText(EMPTY_HEADER).first()).toBeVisible();
    xml = await itemXml(page);
    expect(xml).toContain('<thead>');
    expectXsdValid(xml);
  });
});
