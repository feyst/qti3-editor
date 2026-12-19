// Walkthrough of the test flow as a teacher, regression run on 844930b (docs/team/walkthrough-toets-2026-12-19):
// #3 the package panel names a new package as soon as it is saved, #11 the package tree follows the title
// of an open test.
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press } from './helpers';

const PATH = '/Documents/Space test.zip';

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

const region = (page: Page) => page.locator('[data-region="package"]');

test.describe('walkthrough regression 844930b', () => {
  test('[#3] a new package is called by the name it was saved under, at once', async ({ page }) => {
    test.setTimeout(60_000);
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Closest planet');
    await expect(region(page)).toContainText('Untitled package');
    await saveFirst(page);
    await expect(region(page)).toContainText('Space test');
    await expect(region(page)).not.toContainText('Untitled');
    await expect(region(page)).toContainText(PATH);
  });

  test('[#11] the package tree follows the title of an open test before it is saved', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Closest planet');
    await saveFirst(page);
    await newTest(page);
    await expect(region(page).getByRole('treeitem', { name: /New test/ })).toBeVisible();
    await page.getByRole('treegrid').getByRole('row').first().focus();
    await press(page, 'Enter');
    const props = page.getByRole('complementary', { name: 'Properties' });
    const title = props.getByLabel('Title', { exact: true });
    await title.fill('Space quiz');
    await title.blur();
    await expect(page.getByRole('tab', { name: /Space quiz/ })).toBeVisible();
    await expect(region(page).getByRole('treeitem', { name: /Space quiz/ })).toBeVisible();
    await expect(region(page).getByRole('treeitem', { name: /New test/ })).toHaveCount(0);
  });
});
