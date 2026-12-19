// Ctrl+Z after Apply in View › XML when the change is outside the item body (ADR 0062, gap G3).
// With the page not shown, `replaceItem` makes the body a step of the page but takes the parts
// outside the body (declarations, rules) as the new base without a step, or puts them in a second
// history that the page does not see. Marked `test.fail` until frontend-editor fixes it; remove
// `test.fail` with the fix.
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press } from './helpers';

const editor = (page: Page) => page.locator('[data-xml-editor] .cm-content');
const model = (page: Page) => page.locator('[data-xml-view]').inputValue();
const EXTRA =
  '<qti-outcome-declaration identifier="EXTRA" cardinality="single" base-type="float"/>';

async function applyXml(page: Page, text: string): Promise<void> {
  await editor(page).click();
  await press(page, 'Control+a');
  await page.keyboard.insertText(text);
  await press(page, 'Control+Enter');
}

async function start(page: Page): Promise<string> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Hello');
  await press(page, 'Control+Shift+3');
  await expect(editor(page)).toBeVisible();
  return model(page);
}

/** Back on the page, one Ctrl+Z, and the XML as the model has it then. */
async function undoOnPage(page: Page): Promise<string> {
  await press(page, 'Control+Shift+1');
  await expect(page.locator('#qe-doc-panel .ProseMirror')).toBeVisible();
  await page.locator('#qe-doc-panel .ProseMirror').focus();
  await press(page, 'Control+z');
  await press(page, 'Control+Shift+3');
  await expect(editor(page)).toBeVisible();
  return model(page);
}

test.describe('Ctrl+Z after an XML change outside the body (ADR 0062 G3)', () => {
  test('a new declaration goes back with one Ctrl+Z', async ({ page }) => {
    test.fail(true, 'G3: the parts outside the body get no step of the page');
    const before = await start(page);
    await applyXml(page, before.replace('<qti-item-body', `${EXTRA}\n  <qti-item-body`));
    await expect.poll(() => model(page)).toContain('identifier="EXTRA"');
    expect(await undoOnPage(page)).toBe(before);
  });

  test('a change of the body and a new declaration go back together with one Ctrl+Z', async ({
    page,
  }) => {
    test.fail(true, 'G3: only the body goes back');
    const before = await start(page);
    await applyXml(
      page,
      before.replace('Hello', 'Goodbye').replace('<qti-item-body', `${EXTRA}\n  <qti-item-body`),
    );
    await expect.poll(() => model(page)).toContain('Goodbye');
    expect(await undoOnPage(page)).toBe(before);
  });
});
