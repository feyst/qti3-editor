// Moving in and around a table with lists (table, td, ul, li; info§5.140, §5.147): Down in a list in a
// cell goes to its next item, a right-click on selected text keeps it, and Ctrl+End after a list at
// the end of the page goes to the end of its text, as in Word.
import { expect, test } from './fixtures';
import { openApp, openItemXml, press, sheet } from './helpers';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t" title="Table" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><table><tbody><tr><td><ul><li>one</li><li>two</li></ul></td></tr><tr><td><p>below</p></td></tr><tr><td><p>hello world</p></td></tr></tbody></table><p>After</p><ul><li>three</li><li>four</li></ul></qti-item-body>
</qti-assessment-item>`;

test('[asi-3.0.1:li | asi-3.0.1:ul | asi-3.0.1:td] the caret moves through a list in a cell, a right-click keeps the selection, Ctrl+End goes to the end of the last list', async ({
  page,
}) => {
  const items = sheet(page).locator('li');
  const cells = sheet(page).locator('td');
  await openApp(page);
  await openItemXml(page, ITEM);

  await test.step('ArrowDown goes to the next item, and from the last item to the cell below', async () => {
    await items.nth(0).click();
    await press(page, 'End', 'ArrowDown');
    await page.keyboard.type('X');
    await expect(items.nth(1)).toContainText('X');
    await expect(cells.nth(1)).toHaveText('below');
    await items.nth(1).click();
    await press(page, 'End', 'ArrowDown');
    await page.keyboard.type('Y');
    await expect(cells.nth(1)).toContainText('Y');
  });

  await test.step('a right-click on selected text keeps it selected for the menu', async () => {
    const text = cells.nth(2).locator('p');
    await text.click();
    await press(page, 'End');
    for (let i = 0; i < 5; i += 1) await press(page, 'Shift+ArrowLeft');
    // On the selected word.
    const at = await text.evaluate((p) => {
      const node = p.firstChild as Text;
      const range = document.createRange();
      range.setStart(node, 7);
      range.setEnd(node, 9);
      const r = range.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.mouse.click(at.x, at.y, { button: 'right' });
    await expect(page.getByRole('menu')).toBeVisible();
    await press(page, 'Escape');
    await expect(page.getByRole('menu')).toBeHidden();
    await page.keyboard.type('X');
    await expect(text).toHaveText('hello X');
  });

  await test.step('Ctrl+End goes to the end of the list at the end of the page', async () => {
    await sheet(page).locator(':scope > p').click();
    await press(page, 'Control+End');
    await page.keyboard.type('Z');
    await expect(items.nth(3)).toHaveText('fourZ');
    await expect(sheet(page).locator(':scope > p')).toHaveCount(1);
  });
});
