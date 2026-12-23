// Moving in and around a table with lists (table, td, ul, li; info§5.140, §5.147): Down in a list in a
// cell goes to its next item, a right-click on selected text keeps it, and Ctrl+End after a list at
// the end of the page goes to the end of its text, as in Word.
import { expect, test, type Page } from './fixtures';
import { openApp, openItemXml, press, sheet } from './helpers';

const item = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t" title="Table" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`;

async function open(page: Page, body: string): Promise<void> {
  await openApp(page);
  await openItemXml(page, item(body));
}

/** The caret at the end of the text of `el`. */
async function caretAtEnd(page: Page, selector: string): Promise<void> {
  await sheet(page).locator(selector).first().click();
  await press(page, 'End');
}

test('[asi-3.0.1:li] ArrowDown in the first item of a list in a cell goes to the next item, not to the cell below', async ({
  page,
}) => {
  await open(
    page,
    '<table><tbody><tr><td><ul><li>one</li><li>two</li></ul></td></tr><tr><td><p>below</p></td></tr></tbody></table>',
  );
  await caretAtEnd(page, 'td li >> nth=0');
  await press(page, 'ArrowDown');
  await page.keyboard.type('X');
  await expect(sheet(page).locator('td li').nth(1)).toContainText('X');
  await expect(sheet(page).locator('td').nth(1)).toHaveText('below');
  // From the last item, Down goes on to the cell below.
  await caretAtEnd(page, 'td li >> nth=1');
  await press(page, 'ArrowDown');
  await page.keyboard.type('Y');
  await expect(sheet(page).locator('td').nth(1)).toContainText('Y');
});

test('[asi-3.0.1:td] a right-click on selected text in a cell keeps it selected for the menu', async ({
  page,
}) => {
  await open(page, '<table><tbody><tr><td><p>hello world</p></td></tr></tbody></table>');
  const cell = sheet(page).locator('td p').first();
  await cell.click();
  await press(page, 'End');
  for (let i = 0; i < 5; i += 1) await press(page, 'Shift+ArrowLeft');
  // On the selected word.
  const at = await cell.evaluate((p) => {
    const text = p.firstChild as Text;
    const range = document.createRange();
    range.setStart(text, 7);
    range.setEnd(text, 9);
    const r = range.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await expect(page.getByRole('menu')).toBeVisible();
  await press(page, 'Escape');
  await expect(page.getByRole('menu')).toBeHidden();
  await page.keyboard.type('X');
  await expect(cell).toHaveText('hello X');
});

test('[asi-3.0.1:ul] Ctrl+End after a list at the end of the page goes to the end of its last item', async ({
  page,
}) => {
  await open(page, '<p>Before</p><ul><li>one</li><li>two</li></ul>');
  await sheet(page).locator('p').first().click();
  await press(page, 'Control+End');
  await page.keyboard.type('Z');
  await expect(sheet(page).locator('li').nth(1)).toHaveText('twoZ');
  await expect(sheet(page).locator(':scope > p')).toHaveCount(1);
});
