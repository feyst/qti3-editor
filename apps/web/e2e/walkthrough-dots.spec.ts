// Walkthrough of the test flow as a teacher, regression run on 844930b (docs/team/walkthrough-toets-2026-12-19),
// #4: a tab only shows the dot for unsaved changes when its own document changed or is new; adding a test or
// opening a saved package marks no saved question.
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press } from './helpers';

const PATH = '/Documents/Space test.zip';
const tabs = (page: Page) => page.getByRole('tab').allTextContents();
const dotted = async (page: Page): Promise<string[]> =>
  (await tabs(page)).filter((t) => t.includes('•')).map((t) => t.replace('•', ''));

async function saveFirst(page: Page): Promise<void> {
  await press(page, 'Control+s');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, PATH);
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
}

async function newTest(page: Page): Promise<void> {
  await page.getByRole('tab', { name: /Start/ }).click();
  await page.locator('[data-start-tile="test"]').click();
  await expect(page.getByRole('tab', { name: /New test/ })).toBeVisible();
}

test.describe('walkthrough regression 844930b, unsaved-changes dots', () => {
  test('[#4] adding a test does not mark the saved questions as changed; saving clears every dot', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Closest planet');
    await saveFirst(page);
    expect(await dotted(page)).toEqual([]);
    await newTest(page);
    // The new test is not in the package yet; the question is as it was saved.
    await expect.poll(() => dotted(page)).toEqual(['New test']);
    // Typing in the question marks that tab.
    await page.getByRole('tab', { name: /^Closest planet/ }).click();
    await expect(page.getByRole('document', { name: 'Item text' })).toBeFocused();
    await page.keyboard.type(' now');
    await expect.poll(() => dotted(page)).toEqual(['Closest planet now', 'New test']);
    await press(page, 'Control+s');
    await expect.poll(() => dotted(page)).toEqual([]);
  });

  test('[#4] opening a saved package and its parts marks no tab', async ({ page }) => {
    test.setTimeout(90_000);
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Closest planet');
    await saveFirst(page);
    await newTest(page);
    await press(page, 'Control+s');
    await expect.poll(() => dotted(page)).toEqual([]);
    const bytes = await page.evaluate(
      (p) => [...(window.__qti3?.controller.disk.get(p) ?? [])],
      PATH,
    );
    await page.reload();
    await expect(page.locator('[data-start-tile]').first()).toBeVisible();
    await page.evaluate(
      ([p, data]) => {
        window.__qti3?.controller.disk.set(p, new Uint8Array(data));
        window.__qti3?.controller.nextPick(p);
      },
      [PATH, bytes] as const,
    );
    await page.getByRole('button', { name: /^Open/ }).click();
    await expect(page.getByRole('tab', { name: /Packing list/ })).toBeVisible();
    await page.getByRole('treeitem', { name: /Closest planet/ }).dblclick();
    await page.getByRole('treeitem', { name: /New test/ }).dblclick();
    await expect(page.getByRole('tab', { name: /Outline/ })).toBeVisible();
    expect(await dotted(page)).toEqual([]);
  });
});
