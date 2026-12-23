// Copy, cut and paste of cells (td/th; info§5.140): an HTML table on the clipboard, so it also works with
// Word and Excel. The clipboard events are sent by hand (a real clipboard needs permissions that differ
// per browser); the page reads and writes the same data it would get from a real one.
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, expectXsdValid, newItem, openApp, press, sheet } from './helpers';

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
  await page.locator('[data-control-id="format.table.bordered"]').uncheck();
  await page.locator('[data-control-id="format.table.header"]').uncheck();
  await dialog.getByRole('button', { name: 'OK' }).click();
  await expect(dialog).toBeHidden();
  await expect(sheet(page).locator('table')).toHaveCount(1);
}

/** Sends a clipboard event to the editor and returns what the page put on the clipboard. */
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

test.describe('Cells on the clipboard', () => {
  test.slow();

  test('[asi-3.0.1:td] copy and paste a block of cells between two places; the XML is valid; axe is clean', async ({
    page,
  }) => {
    await newTable(page, 3, 3);
    const cells = sheet(page).locator('table td');
    await cells.nth(0).click();
    await page.keyboard.type('a');
    await cells.nth(1).click();
    await page.keyboard.type('b');
    await cells.nth(3).click();
    await page.keyboard.type('c');
    await cells.nth(4).click();
    await page.keyboard.type('d');

    // Select the block a b / c d with Shift and the arrow keys, and copy it.
    await cells.nth(0).click();
    await press(page, 'End');
    await press(page, 'Shift+ArrowRight');
    await press(page, 'Shift+ArrowDown');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(4);
    const copied = await clipboard(page, 'copy');
    expect(copied.prevented).toBe(true);
    expect(copied.text).toBe('a\tb\nc\td');
    expect(copied.html).toMatch(/^<table><tbody><tr><td>/);

    // Paste it from the last cell: the table grows by a row and a column.
    await cells.nth(8).click();
    const pasted = await clipboard(page, 'paste', copied);
    expect(pasted.prevented).toBe(true);
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(4);
    await expect(sheet(page).locator('table tr')).toHaveCount(4);
    let xml = await itemXml(page);
    expect((xml.match(/<td>/g) ?? []).length).toBe(16);
    expect(xml).toContain('<p>a</p>');
    expectXsdValid(xml);
    await expectNoAxeViolations(page, 'a pasted block of cells');

    // Cut: the text goes, the cells stay, and Undo brings the text back.
    await press(page, 'Control+z');
    await cells.nth(0).click();
    await press(page, 'End');
    await press(page, 'Shift+ArrowRight');
    await clipboard(page, 'cut');
    xml = await itemXml(page);
    expect(xml).not.toContain('<p>a</p>');
    expect((xml.match(/<tr>/g) ?? []).length).toBe(3);
    expectXsdValid(xml);
    await press(page, 'Control+z');
    expect(await itemXml(page)).toContain('<p>a</p>');
  });

  test('[asi-3.0.1:td] paste a table from Excel or Word over selected cells, and one cell over all of them', async ({
    page,
  }) => {
    await newTable(page, 3, 3);
    const cells = sheet(page).locator('table td');
    await cells.nth(0).click();
    // From a spreadsheet: HTML with a table (with its styles) and tab separated text.
    const excel =
      '<html><body><!--StartFragment--><table style="border:0"><tr><td class=xl65 style="width:48pt">1</td><td class=xl66>2</td></tr><tr><td class=xl65>3</td><td class=xl66>4</td></tr></table><!--EndFragment--></body></html>';
    await press(page, 'Shift+ArrowRight');
    await press(page, 'Shift+ArrowDown');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(4);
    await clipboard(page, 'paste', { html: excel, text: '1\t2\n3\t4' });
    let xml = await itemXml(page);
    expect(xml).toContain('<p>1</p></td><td><p>2</p>');
    expect(xml).toContain('<p>4</p>');
    expect((xml.match(/<tr>/g) ?? []).length).toBe(3);
    expectXsdValid(xml);

    // One cell of text over a selection fills all of them.
    await cells.nth(6).click();
    await press(page, 'Shift+ArrowRight');
    await press(page, 'Shift+ArrowRight');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(3);
    await clipboard(page, 'paste', { html: '<table><tr><td>x</td></tr></table>', text: 'x' });
    xml = await itemXml(page);
    expect((xml.match(/<p>x<\/p>/g) ?? []).length).toBe(3);
    expectXsdValid(xml);

    // Plain text with tabs, no HTML table, over a selection.
    await cells.nth(0).click();
    await press(page, 'Shift+ArrowRight');
    await clipboard(page, 'paste', { text: 'left\tright' });
    xml = await itemXml(page);
    expect(xml).toContain('<p>left</p></td><td><p>right</p>');
    expectXsdValid(xml);
  });

  test('[asi-3.0.1:td/@colspan | asi-3.0.1:td/@rowspan] merged cells from Word or Excel stay merged; a block that does not fit a selection is refused with the reason', async ({
    page,
  }) => {
    await newTable(page, 3, 3);
    const cells = sheet(page).locator('table td');
    const merged =
      '<html><body><!--StartFragment--><table><tr><td colspan=2 class=xl65>wide</td><td>z</td></tr><tr><td rowspan=2>tall</td><td>y</td><td>x</td></tr><tr><td>w</td><td>v</td></tr></table><!--EndFragment--></body></html>';
    await cells.nth(0).click();
    await clipboard(page, 'paste', { html: merged, text: 'wide\tz' });
    const xml = await itemXml(page);
    expect(xml).toContain('<td colspan="2"><p>wide</p></td>');
    expect(xml).toContain('<td rowspan="2"><p>tall</p></td>');
    expectXsdValid(xml);
    await expectNoAxeViolations(page, 'merged cells pasted');

    // Over a smaller selection (2 by 2, no merged cells in it): nothing changes and the reason is said.
    const before = await itemXml(page);
    await cells.nth(3).click();
    await press(page, 'Shift+ArrowRight');
    await press(page, 'Shift+ArrowDown');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(4);
    await clipboard(page, 'paste', { html: merged, text: 'wide\tz' });
    await expect(
      page.getByRole('status').filter({ hasText: 'Nothing pasted' }).first(),
    ).toBeVisible();
    expect(await itemXml(page)).toBe(before);
  });
});
