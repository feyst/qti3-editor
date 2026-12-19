// One history per item (ADR 0062, G1 to G3): what the author does to the item as one action is one
// step of the page, whatever view it was done in.
import { expect, test, type Page } from './fixtures';
import { insertChoice, newItem, openApp, press } from './helpers';

const model = (page: Page) => page.locator('[data-xml-view]').inputValue();
const pane = (page: Page) => page.locator('#qe-doc-panel .ProseMirror');
const xmlEditor = (page: Page) => page.locator('[data-xml-editor] .cm-content');

async function applyXml(page: Page, change: (xml: string) => string): Promise<void> {
  await press(page, 'Control+Shift+3');
  await expect(xmlEditor(page)).toBeVisible();
  const before = await model(page);
  await xmlEditor(page).click();
  await press(page, 'Control+a');
  await page.keyboard.insertText(change(before));
  await press(page, 'Control+Enter');
  await expect.poll(() => model(page)).not.toBe(before);
}

async function undoOnPage(page: Page): Promise<void> {
  await press(page, 'Control+Shift+1');
  await pane(page).click();
  await press(page, 'Control+z');
}

test.describe('undo of the item', () => {
  test('G1: the title typed in the Item tab is taken back by Ctrl+Z on the page', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Hello');
    await page.getByRole('tab', { name: 'Item', exact: true }).click();
    await page.locator('[data-control-id="item.title"]').fill('A new title');
    await expect(page.locator('[data-control-id="item.title"]')).toHaveValue('A new title');
    await pane(page).click();
    await press(page, 'Control+z');
    await expect(page.locator('[data-control-id="item.title"]')).toHaveValue('');
    await press(page, 'Control+y');
    await expect(page.locator('[data-control-id="item.title"]')).toHaveValue('A new title');
  });

  test('G1: a title applied from the XML is taken back by Ctrl+Z on the page', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Hello');
    await press(page, 'Control+Shift+3');
    const first = await model(page);
    await press(page, 'Control+Shift+1');
    await applyXml(page, (xml) =>
      xml.includes('title="')
        ? xml.replace(/title="[^"]*"/, 'title="From the XML"')
        : xml.replace('<qti-assessment-item', '<qti-assessment-item title="From the XML"'),
    );
    await expect.poll(() => model(page)).toContain('title="From the XML"');
    await undoOnPage(page);
    await press(page, 'Control+Shift+3');
    await expect.poll(() => model(page)).toBe(first);
  });

  test('G3: an XML Apply that changes the body and a part outside it is one step', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Hello');
    await insertChoice(page);
    await press(page, 'Control+Shift+3');
    const first = await model(page);
    await press(page, 'Control+Shift+1');
    await applyXml(page, (xml) =>
      xml
        .replace('Hello', 'Goodbye')
        .replace(
          '<qti-item-body',
          '<qti-stylesheet href="style.css" type="text/css"/>\n  <qti-item-body',
        ),
    );
    await expect.poll(() => model(page)).toContain('qti-stylesheet');
    await undoOnPage(page);
    await press(page, 'Control+Shift+3');
    await expect.poll(() => model(page)).toBe(first);
  });

  test('G2: a change outside the body made while the page is not shown is a step of the page', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Hello');
    await press(page, 'Control+Shift+3');
    const first = await model(page);
    await press(page, 'Control+Shift+1');
    await applyXml(page, (xml) =>
      xml.replace(
        '<qti-item-body',
        '<qti-stylesheet href="style.css" type="text/css"/>\n  <qti-item-body',
      ),
    );
    await expect.poll(() => model(page)).toContain('qti-stylesheet');
    // Back on the page, one Ctrl+Z; the page has only one history for the item.
    await undoOnPage(page);
    await press(page, 'Control+Shift+3');
    await expect.poll(() => model(page)).toBe(first);
  });
});
