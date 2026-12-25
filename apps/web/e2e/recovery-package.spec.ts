// After a crash a package comes back whole (schil.md §7, ADR 0013), and XML typed in the XML view
// of a saved package is offered again when that package is opened (ADR 0059, addendum 1). Both were
// found broken in the desktop smoke test of 2026-12-19.
import { cp } from '@qti3-editor/qti-model';
import { unzipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press, runCommand } from './helpers';

const PKG = '/Documents/Smoke.zip';
const editor = (page: Page) => page.locator('[data-xml-editor] .cm-content');
const model = (page: Page) => page.locator('[data-xml-view]').inputValue();
const items = (page: Page) =>
  page.getByRole('tree', { name: 'Package' }).getByRole('treeitem', { level: 2 });

/** An empty package saved at PKG, with one saved question that says `text`. */
async function savedPackage(page: Page, text: string): Promise<void> {
  await openApp(page);
  await runCommand(page, 'Empty package');
  await expect(page.locator('[data-contents] [data-empty]')).toBeVisible();
  await press(page, 'Control+s');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, PKG);
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('tab', { name: 'Start' }).click();
  await newItem(page);
  await page.keyboard.type(text);
  await press(page, 'Control+s');
  await nameIt(page, text);
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
}

/** The first save of an item without a title asks for one (walkthrough H8), not where. */
async function nameIt(page: Page, title: string): Promise<void> {
  const naming = page.getByRole('dialog', { name: 'Name this item' });
  await naming.getByRole('textbox', { name: 'Title' }).fill(title);
  await naming.getByRole('button', { name: 'Save' }).click();
}
async function crash(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__qti3?.controller.goToBackground();
  });
  await page.evaluate(() => {
    window.__qti3?.crashAndRestart();
  });
}

const docTab = (page: Page) => page.locator('.qe-doctabs [role="tab"]');
/**
 * The document tabs in order, without Start, by what they show: the package path of a question
 * (two new questions are both "Untitled item") or the packing list (its key is per window).
 */
async function docTabs(page: Page): Promise<string[]> {
  const ids = await docTab(page).evaluateAll((tabs) =>
    tabs.map((t) => (t.getAttribute('data-tab-id') ?? '').replace(/:\d+$/, '')),
  );
  return ids.filter((id) => id !== 'start');
}
const activeTab = (page: Page) =>
  docTab(page)
    .and(page.locator('[aria-selected="true"]'))
    .evaluate((t) => t.getAttribute('data-tab-id'));

async function diskTexts(page: Page): Promise<string[]> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : [];
  }, PKG);
  return unzipPackage(new Uint8Array(bytes))
    .files.filter((f) => f.path !== 'imsmanifest.xml')
    .map((f) => cp.bytesToText(f.bytes));
}

test('after a crash a saved package comes back whole with its tabs, and XML not applied is offered again (schil.md §7, ADR 0059)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await savedPackage(page, 'First');
  await test.step('a change, a second question, another tab in front, then a crash', async () => {
    await page.keyboard.type(' changed');
    await page.getByRole('tab', { name: 'Start' }).click();
    await newItem(page);
    await page.keyboard.type('Second');
    await runCommand(page, 'Packing list');
    await items(page)
      .filter({ hasText: /^First/ })
      .dblclick();
    await expect(page.getByRole('document', { name: 'Item text' })).toContainText('First changed');
  });
  const before = await docTabs(page);
  const active = await activeTab(page);
  await crash(page);

  await test.step('both questions, the same tabs, and saved into the same file', async () => {
    await page.getByRole('button', { name: /Open recovered version/ }).click();
    await expect.poll(() => docTabs(page)).toEqual(before);
    await expect.poll(async () => await activeTab(page)).toBe(active);
    await expect(items(page)).toHaveCount(2);
    await expect(page.locator('.qe-pkg-where')).not.toHaveText('Not saved yet');
    await items(page).filter({ hasText: 'Second' }).dblclick();
    await press(page, 'Control+s');
    await nameIt(page, 'Second');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect
      .poll(async () => (await diskTexts(page)).some((x) => x.includes('Second')))
      .toBe(true);
    expect((await diskTexts(page)).some((x) => x.includes('First changed'))).toBe(true);
  });

  await test.step('XML not applied waits for the file', async () => {
    await items(page)
      .filter({ hasText: /^First/ })
      .dblclick();
    await press(page, 'Control+s');
    await press(page, 'Control+Shift+3');
    const draft = (await model(page)).replace('changed</p>', 'changed</q>');
    await editor(page).click();
    await press(page, 'Control+a');
    await page.keyboard.insertText(draft);
    await expect(page.locator('[data-xml-pending]')).toBeVisible();
    await crash(page);
    await page.evaluate((p) => {
      window.__qti3?.controller.nextPick(p);
    }, PKG);
    await page.getByRole('button', { name: 'Open a file or package…' }).click();
    await items(page)
      .filter({ hasText: /^First/ })
      .dblclick();
    await expect(page.getByRole('document', { name: 'Item text' })).toContainText('First changed');
    await press(page, 'Control+Shift+3');
    const bar = page.locator('[data-xml-kept]');
    await bar.getByRole('button', { name: 'Restore XML' }).click();
    await expect(editor(page)).toContainText('</q>');
  });
});
