// An item with XML comments in its body opens, can be worked on and keeps them on saving. One such item
// used to take the whole app down (the page asked every node for its question).
import { expect, test } from './fixtures';
import { openApp, openItemXml, press } from './helpers';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="note1" title="Note" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <!-- between blocks -->
    <p>Text <!-- a note --> more.</p>
  </qti-item-body>
</qti-assessment-item>
`;

test('an item with comments in its body opens, takes a question and keeps the comments', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openApp(page);
  await openItemXml(page, ITEM);
  const sheet = page.locator('#qe-doc-panel .qe-sheet');
  await expect(sheet).toContainText('more.');
  await sheet.getByText('more.').click();
  await press(page, 'End');
  await page.keyboard.type(' And on.');
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: /^Multiple choice/ }).click();
  await expect(sheet.locator('[data-qe-object="interaction"]')).toHaveCount(1);
  await press(page, 'Control+Shift+3');
  const xml = page.locator('[data-xml-view]');
  await expect(xml).toHaveValue(/<!-- between blocks -->/);
  await expect(xml).toHaveValue(/Text <!-- a note --> more\. And on\./);
  await press(page, 'Control+s');
  await press(page, 'Control+Shift+1');
  await expect(sheet).toContainText('And on.');
  expect(errors).toEqual([]);
});
