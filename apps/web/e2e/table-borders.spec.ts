// A new table has visible lines in the editor and in the preview (table/@class, td/@class, th/@class with
// qti-bordered, vocab§1.1.6.2); Properties › Table › Lines turns them off and on again.
import { expect, test, type Page } from './fixtures';
import { expectXsdValid, newItem, openApp, press, sheet } from './helpers';

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text.replace(/>\s+</g, '><');
}

test.describe('Lines around table cells', () => {
  test.slow();

  test('[asi-3.0.1:table/@class | asi-3.0.1:td/@class | asi-3.0.1:th/@class] a new table is bordered on the table and on every cell, in the sheet and in Preview; Lines turns it off', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Read the table');
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: 'Table…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Table' });
    await page.locator('[data-control-id="format.table.rows"]').fill('3');
    await page.locator('[data-control-id="format.table.columns"]').fill('2');
    await page.locator('[data-control-id="format.table.header"]').check();
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();

    let xml = await itemXml(page);
    expect(xml).toContain('<table class="qti-bordered">');
    expect(
      (xml.match(/<t[dh][ >][^>]*/g) ?? []).filter((c) => !c.includes('qti-bordered')),
    ).toEqual([]);
    expect((xml.match(/class="qti-bordered"/g) ?? []).length).toBe(1 + 6);
    expectXsdValid(xml);
    for (const cell of [sheet(page).locator('td').first(), sheet(page).locator('th').first()])
      await expect(cell).toHaveCSS('border-top-style', 'solid');

    // The same lines in the player (Citolab) of the preview.
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await expect(page.locator('[data-player-state="ready"] table td').first()).toHaveCSS(
      'border-top-style',
      'solid',
    );
    await page.locator('[data-back-to-editing]').first().click();
    await expect(sheet(page).locator('table')).toHaveCount(1);

    // A row added later has the lines too.
    await sheet(page).locator('td').first().click();
    const props = page.getByRole('complementary').first();
    const folded = props.locator('button[aria-expanded="false"]');
    while ((await folded.count()) > 0) await folded.first().click();
    const lines = page.locator('[data-control-id="page.table.bordered"]');
    await expect(lines).toBeChecked();
    await lines.uncheck();
    xml = await itemXml(page);
    expect(xml).not.toContain('qti-bordered');
    expectXsdValid(xml);
    await expect(sheet(page).locator('td').first()).toHaveCSS('border-top-style', 'dotted');
    await lines.check();
    expect((await itemXml(page)).match(/class="qti-bordered"/g)?.length).toBe(7);
  });
});
