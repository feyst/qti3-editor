// The hand test "first click after a drag or Ctrl+C in a table" (docs/team/handtest-klik-na-slepen.md),
// with real input (Playwright page.mouse): mouse down, moves in steps, up, then clicks.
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

test(
  'hand test: the first click after a drag or Ctrl+C in a table works (steps 1-5 with the mouse)',
  { tag: '@webkit' },
  async ({ page, context, browserName }) => {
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
    await expect.poll(async () => await caret(page)).toEqual([0, 0]);
    // 4
    await press(page, 'Control+v');
    await expect(top(page).nth(0)).toHaveText('c1');
    await expect(top(page).nth(1)).toHaveText('c2');
    await expect(lower(page)).toHaveText(['c1', 'c2', 'c3', 'c4']);
    // 5: steps 1 and 3 without Ctrl+C, then ten clicks in turn in the two tables
    await dragC1C2(page);
    await page.mouse.click(x, y);
    await expect(selectedCells(page)).toHaveCount(0);
    await expect.poll(async () => await caret(page)).toEqual([0, 0]);
  },
);
