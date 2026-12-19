// After a crash a package comes back whole (schil.md §7, ADR 0013), and XML typed in the XML view
// of a saved package is offered again when that package is opened (ADR 0059, addendum 1). Both were
// found broken in the desktop smoke test of 2026-12-19.
import { cp } from '@qti3-editor/qti-model';
import { unzipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press, runCommand } from './helpers';

test.describe.configure({ timeout: 120_000 });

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

test('a package with a saved and an unsaved question comes back whole after a crash', async ({
  page,
}) => {
  await savedPackage(page, 'Saved question');
  await page.getByRole('tab', { name: 'Start' }).click();
  await newItem(page);
  await page.keyboard.type('Unsaved question');
  await crash(page);

  await expect(page.getByRole('heading', { name: /Recovered:/ })).toBeVisible();
  await page.getByRole('button', { name: /Open recovered version/ }).click();
  // Both questions, and the package still knows where it lives.
  await expect(items(page)).toHaveCount(2);
  await expect(items(page).filter({ hasText: /^Saved question/ })).toHaveCount(1);
  await expect(items(page).filter({ hasText: 'Unsaved question' })).toHaveCount(1);
  await expect(page.locator('.qe-pkg-where')).not.toHaveText('Not saved yet');

  // Saving writes both into the same file, without asking where.
  await items(page).filter({ hasText: 'Unsaved question' }).dblclick();
  await press(page, 'Control+s');
  await nameIt(page, 'Unsaved question');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect
    .poll(async () => (await diskTexts(page)).some((x) => x.includes('Unsaved question')))
    .toBe(true);
  expect((await diskTexts(page)).some((x) => x.includes('Saved question'))).toBe(true);
});

test('unsaved changes in another tab of the package are in the recovery copy too', async ({
  page,
}) => {
  await savedPackage(page, 'First');
  await page.keyboard.type(' changed');
  // A second question is the tab the package was attached to last.
  await page.getByRole('tab', { name: 'Start' }).click();
  await newItem(page);
  await page.keyboard.type('Second');
  await crash(page);

  await page.getByRole('button', { name: /Open recovered version/ }).click();
  await expect(items(page)).toHaveCount(2);
  await items(page)
    .filter({ hasText: /^First/ })
    .dblclick();
  await expect(page.getByRole('document', { name: 'Item text' })).toContainText('First changed');
});

test('the package comes back with the tabs that were open and the one that was active (schil.md §7)', async ({
  page,
}) => {
  await savedPackage(page, 'First');
  await page.keyboard.type(' changed');
  await page.getByRole('tab', { name: 'Start' }).click();
  await newItem(page);
  await page.keyboard.type('Second');
  await runCommand(page, 'Packing list');
  // The tab in front at the crash is the first question, not the last one opened.
  await items(page)
    .filter({ hasText: /^First/ })
    .dblclick();
  await expect(page.getByRole('document', { name: 'Item text' })).toContainText('First changed');
  const before = await docTabs(page);
  const active = await activeTab(page);
  expect(before).toHaveLength(3);
  await crash(page);

  await page.getByRole('button', { name: /Open recovered version/ }).click();
  await expect.poll(() => docTabs(page)).toEqual(before);
  expect(await activeTab(page)).toBe(active);
  await expect(page.getByRole('document', { name: 'Item text' })).toContainText('First changed');
});

test('XML not applied in a saved package is offered again when the package is opened after a crash', async ({
  page,
}) => {
  await savedPackage(page, 'Hello');
  await press(page, 'Control+Shift+3');
  await expect(editor(page)).toBeVisible();
  const draft = (await model(page)).replace('Hello</p>', 'Hello</q>');
  await editor(page).click();
  await press(page, 'Control+a');
  await page.keyboard.insertText(draft);
  await expect(page.locator('[data-xml-pending]')).toBeVisible();
  await crash(page);

  // The package was saved: nothing to recover on Start, the draft waits for the file.
  await expect(page.locator('[data-start-tile]').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: /Recovered:/ })).toHaveCount(0);
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, PKG);
  await page.getByRole('button', { name: 'Open a file or package…' }).click();
  await expect(page.getByRole('document', { name: 'Item text' })).toContainText('Hello');
  await press(page, 'Control+Shift+3');
  const bar = page.locator('[data-xml-kept]');
  await expect(bar).toContainText('Restore it?');
  await bar.getByRole('button', { name: 'Restore XML' }).click();
  await expect(editor(page)).toContainText('</q>');
  await expect(bar).toBeHidden();
});

test('a draft nothing can find again is removed at start', async ({ page }) => {
  await openApp(page);
  // A draft under a key of before addendum 1, of a window that is gone, without a recovery copy.
  await page.evaluate(() => {
    window.__qti3?.controller.world.xmlDrafts.set('0f0f:qe-item.xml', {
      docKey: '0f0f:qe-item.xml',
      ownerId: 'gone',
      title: '',
      text: '<x/>',
      base: '<y/>',
      savedAt: Date.now(),
    });
  });
  await page.evaluate(() => {
    window.__qti3?.crashAndRestart();
  });
  await expect(page.locator('[data-start-tile]').first()).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.__qti3?.controller.world.xmlDrafts.size))
    .toBe(0);
});
