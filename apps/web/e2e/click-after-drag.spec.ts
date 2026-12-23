// The hand test "first click after a drag or Ctrl+C in a table" (docs/team/handtest-klik-na-slepen.md),
// with real input: mouse down, moves in steps, up, then clicks (Playwright page.mouse, and in Chromium
// also CDP Input.dispatchMouseEvent directly).
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press, sheet } from './helpers';

async function insertTable(page: Page): Promise<void> {
  await page.getByRole('menuitem', { name: 'Insert' }).click();
  await page.getByRole('menuitem', { name: 'Table…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Table' });
  await page.locator('[data-control-id="format.table.rows"]').fill('2');
  await page.locator('[data-control-id="format.table.columns"]').fill('2');
  await page.locator('[data-control-id="format.table.header"]').uncheck();
  await dialog.getByRole('button', { name: 'OK' }).click();
  await expect(dialog).toBeHidden();
}

/** Preparation of the hand test: a line of text and two 2x2 tables, the lower one with c1..c4. */
async function prepare(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Two tables');
  await insertTable(page);
  const cells = sheet(page).locator('table').first().locator('td');
  for (let i = 0; i < 4; i += 1) {
    await cells.nth(i).click();
    await page.keyboard.type(`c${String(i + 1)}`);
  }
  // The second table above the first: after the line of text.
  await sheet(page).locator('p').first().click();
  await press(page, 'End');
  await insertTable(page);
  await expect(sheet(page).locator('table')).toHaveCount(2);
  await expect(sheet(page).locator('table').nth(1).locator('td').nth(3)).toHaveText('c4');
}

const top = (page: Page) => sheet(page).locator('table').nth(0).locator('td');
const lower = (page: Page) => sheet(page).locator('table').nth(1).locator('td');
const selectedCells = (page: Page) => sheet(page).locator('.qe-cell-selected');

/** The table and cell the caret is in: [table index, cell index], -1 when not in one. */
const caret = (page: Page) =>
  page.evaluate(() => {
    const s = document.getSelection();
    const n = s?.anchorNode;
    const el = n ? (n.nodeType === 1 ? (n as Element) : n.parentElement) : null;
    const tables = [...document.querySelectorAll('#qe-doc-panel .ProseMirror table')];
    const t = el?.closest('table') ?? null;
    const td = el?.closest('td') ?? null;
    return [t ? tables.indexOf(t) : -1, t && td ? [...t.querySelectorAll('td')].indexOf(td) : -1];
  });

async function centre(page: Page, which: 'top' | 'lower', i: number): Promise<[number, number]> {
  const box = await (which === 'top' ? top(page) : lower(page)).nth(i).boundingBox();
  if (!box) throw new Error('no box');
  return [box.x + box.width / 2, box.y + box.height / 2];
}

/** Step 1: drag with the mouse from c1 to c2, in steps. */
async function dragC1C2(page: Page): Promise<void> {
  const [x1, y1] = await centre(page, 'lower', 0);
  const [x2, y2] = await centre(page, 'lower', 1);
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps: 12 });
  await page.mouse.up();
  await expect(selectedCells(page)).toHaveCount(2);
}

test.describe('hand test: the first click after a drag or Ctrl+C in a table', () => {
  test('steps 1-5 with page.mouse', async ({ page, context, browserName }) => {
    test.setTimeout(120_000);
    if (browserName === 'chromium')
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await prepare(page);
    // 1
    await dragC1C2(page);
    // 2
    await press(page, 'Control+c');
    await expect(selectedCells(page)).toHaveCount(2);
    // 3: one click in the top left cell of the upper table
    const [x, y] = await centre(page, 'top', 0);
    await page.mouse.click(x, y);
    await expect(selectedCells(page)).toHaveCount(0);
    expect(await caret(page)).toEqual([0, 0]);
    // 4
    await press(page, 'Control+v');
    await expect(top(page).nth(0)).toHaveText('c1');
    await expect(top(page).nth(1)).toHaveText('c2');
    await expect(lower(page)).toHaveText(['c1', 'c2', 'c3', 'c4']);
    // 5: steps 1 and 3 without Ctrl+C, then ten clicks in turn in the two tables
    await dragC1C2(page);
    await page.mouse.click(x, y);
    await expect(selectedCells(page)).toHaveCount(0);
    expect(await caret(page)).toEqual([0, 0]);
    for (let i = 0; i < 10; i += 1) {
      const [table, cell] = i % 2 ? (['top', 3] as const) : (['lower', 2] as const);
      const [cx, cy] = await centre(page, table, cell);
      await page.mouse.click(cx, cy);
      expect(await caret(page)).toEqual([table === 'top' ? 0 : 1, cell]);
    }
  });

  test('twenty rounds of drag, Ctrl+C and one click, with page.mouse', async ({ page }) => {
    test.setTimeout(180_000);
    await prepare(page);
    const [x, y] = await centre(page, 'top', 2);
    for (let round = 0; round < 20; round += 1) {
      await dragC1C2(page);
      if (round % 2 === 0) await press(page, 'Control+c');
      await page.mouse.click(x, y);
      await expect(selectedCells(page), `round ${String(round)}`).toHaveCount(0);
      expect(await caret(page), `round ${String(round)}`).toEqual([0, 2]);
    }
  });

  test('the same with CDP Input.dispatchMouseEvent (Chromium)', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP is Chromium only');
    test.setTimeout(180_000);
    await prepare(page);
    const cdp = await page.context().newCDPSession(page);
    const mouse = (
      type: 'mousePressed' | 'mouseMoved' | 'mouseReleased',
      x: number,
      y: number,
      buttons: number,
    ) =>
      cdp.send('Input.dispatchMouseEvent', {
        type,
        x,
        y,
        button: type === 'mouseMoved' && buttons === 0 ? 'none' : 'left',
        buttons,
        clickCount: type === 'mouseMoved' ? 0 : 1,
      });
    const [x1, y1] = await centre(page, 'lower', 0);
    const [x2, y2] = await centre(page, 'lower', 1);
    const [x, y] = await centre(page, 'top', 2);
    for (let round = 0; round < 20; round += 1) {
      await mouse('mouseMoved', x1, y1, 0);
      await mouse('mousePressed', x1, y1, 1);
      for (let s = 1; s <= 12; s += 1)
        await mouse('mouseMoved', x1 + ((x2 - x1) * s) / 12, y1 + ((y2 - y1) * s) / 12, 1);
      await mouse('mouseReleased', x2, y2, 0);
      await expect(selectedCells(page), `round ${String(round)}`).toHaveCount(2);
      if (round % 2 === 0) await press(page, 'Control+c');
      await mouse('mouseMoved', x, y, 0);
      await mouse('mousePressed', x, y, 1);
      await mouse('mouseReleased', x, y, 0);
      await expect(selectedCells(page), `round ${String(round)}`).toHaveCount(0);
      expect(await caret(page), `round ${String(round)}`).toEqual([0, 2]);
    }
  });
});
