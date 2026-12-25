// Copy and paste of cells (td; info§5.140). The clipboard events are sent by hand (a real clipboard needs
// permissions that differ per browser); the page reads and writes the same data it would get from a real
// one. Tables from Word and Excel are in packages/editor/test/tableClipboard.test.ts. Chromium only:
// Ctrl+C in a table with the real clipboard runs in WebKit in click-after-drag.spec.ts.
import { expect, test, type Page } from './fixtures';
import { expectXsdValid, newItem, openApp, press, sheet } from './helpers';

/** Sends a clipboard event to the editor and returns what the page put on the clipboard. */
async function clipboard(
  page: Page,
  type: 'copy' | 'paste',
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

test('[asi-3.0.1:td] copy and paste a block of cells selected with the keyboard', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Read the table');
  await page.getByRole('menuitem', { name: 'Insert' }).click();
  await page.getByRole('menuitem', { name: 'Table…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Table' });
  await dialog.getByRole('button', { name: 'OK' }).click();
  await expect(dialog).toBeHidden();
  const cells = sheet(page).locator('table td');
  for (const [at, letter] of [
    [0, 'a'],
    [1, 'b'],
    [3, 'c'],
    [4, 'd'],
  ] as const) {
    await cells.nth(at).click();
    await page.keyboard.type(letter);
  }

  const copied = await test.step('select the block a b / c d and copy it', async () => {
    await cells.nth(0).click();
    await press(page, 'End', 'Shift+ArrowRight', 'Shift+ArrowDown');
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(4);
    const result = await clipboard(page, 'copy');
    expect(result.prevented).toBe(true);
    expect(result.text).toBe('a\tb\nc\td');
    return result;
  });

  await test.step('paste it from the last cell: the table grows by a row and a column', async () => {
    await cells.nth(8).click();
    expect((await clipboard(page, 'paste', copied)).prevented).toBe(true);
    await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(4);
    await expect(sheet(page).locator('table tr')).toHaveCount(4);
    await expect(cells).toHaveCount(16);
    await press(page, 'Control+Shift+3');
    expectXsdValid(await page.locator('[data-xml-view]').inputValue());
  });
});
