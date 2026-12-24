// The walkthrough of 2026-12-19 (docs/team/walkthrough-toets-2026-12-19): a new package with five
// questions of different kinds, then one Ctrl+S. All five are in the zip with their text, the tabs
// are clean, the package panel names the package and the tree names the tests (walkthrough B2,
// 3, 4 and 11).
import { unzipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press, runCommand } from './helpers';

const ZIP = '/Documents/Space test.zip';

async function files(page: Page): Promise<{ path: string; text: string }[]> {
  const bytes = await page.evaluate((p) => {
    const d = window.__qti3?.controller.disk.get(p);
    return d ? [...d] : null;
  }, ZIP);
  if (!bytes) return [];
  return unzipPackage(new Uint8Array(bytes)).files.map((f) => ({
    path: f.path,
    text: new TextDecoder().decode(f.bytes),
  }));
}

const page0 = (page: Page) => page.locator('[role="document"]').first();

async function insert(page: Page, kind: string): Promise<void> {
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: new RegExp(`^${kind}`) }).click();
}

async function title(page: Page, text: string): Promise<void> {
  await page.getByRole('tab', { name: 'Item', exact: true }).click();
  const box = page.getByRole('textbox', { name: 'Title' });
  await box.fill(text);
  await box.press('Tab');
  await page.getByRole('tab', { name: 'Selection', exact: true }).click();
}

/** A blank item: File › New › Item, by keyboard (New in this package offers the kinds of question). */
async function newBlank(page: Page): Promise<void> {
  await runCommand(page, 'Item', /File › New › Item/, true);
}

async function newInPackage(page: Page, intro: string): Promise<void> {
  await newBlank(page);
  await page.locator('[role="document"]').first().click();
  await page.keyboard.type(intro);
  await page.keyboard.press('Enter');
}

test('a new package with five questions: one Ctrl+S saves them all', async ({ page }) => {
  test.setTimeout(180_000);
  await openApp(page);
  await page.getByRole('button', { name: 'Multiple choice' }).click();
  await page.keyboard.type('Which planet is closest to the sun?');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Mercury');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Venus');
  await page.getByRole('button', { name: 'Mark correct, answer A' }).click();
  await title(page, 'Closest planet');
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, ZIP);
  await press(page, 'Control+s');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();

  await newBlank(page);
  await page.locator('[role="document"]').first().click();
  await page.keyboard.type('The capital of France is ');
  await insert(page, 'Short answer');
  await page.keyboard.type('Paris');
  await page.getByRole('button', { name: 'Close' }).click();
  await title(page, 'Capital of France');

  await newInPackage(page, 'Explain why Mars looks red.');
  await insert(page, 'Long answer');
  await title(page, 'Why Mars is red');

  await newInPackage(page, 'Put the planets in order from the sun.');
  await insert(page, 'Put in order');
  for (const [i, t] of ['Mercury', 'Venus', 'Earth'].entries()) {
    await page0(page).getByPlaceholder('Answer').nth(i).fill(t);
  }
  await title(page, 'Planets in order');

  await newInPackage(page, 'Match each planet with its moon.');
  await insert(page, 'Match pairs');
  for (const [i, t] of ['Earth', 'Mars', 'Moon', 'Phobos', 'Titan'].entries()) {
    await page0(page).getByPlaceholder('Item').nth(i).fill(t);
  }
  await title(page, 'Planets and moons');

  await expect(page.getByRole('tab', { name: /Unsaved changes/ }).first()).toBeVisible();
  await press(page, 'Control+s');
  await expect(page.getByRole('tab', { name: /Unsaved changes/ })).toHaveCount(0);
  const saved = (await files(page)).filter((f) => /<qti-assessment-item/.test(f.text));
  expect(saved).toHaveLength(5);
  const titles = saved.map((f) => /title="([^"]*)"/.exec(f.text)?.[1]);
  expect(titles.sort()).toEqual(
    [
      'Capital of France',
      'Closest planet',
      'Planets and moons',
      'Planets in order',
      'Why Mars is red',
    ].sort(),
  );
  const all = saved.map((f) => f.text).join('\n');
  for (const tag of [
    'qti-choice-interaction',
    'qti-text-entry-interaction',
    'qti-extended-text-interaction',
    'qti-order-interaction',
    'qti-match-interaction',
  ])
    expect(all, tag).toContain(tag);

  // The package panel is headed by the name of the package, not of the first item (walkthrough 3).
  await expect(page.getByRole('heading', { name: 'Space test', exact: true })).toBeVisible();

  // A test is added: the question tabs stay clean, the tree follows the name of the test (4, 11).
  await page.getByRole('tab', { name: 'Start' }).click();
  await page.locator('[data-start-tile="test"]').focus();
  await press(page, 'Enter');
  await expect(page.getByRole('tab', { name: /New test/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Unsaved changes/ })).toHaveCount(1);
  await page.getByLabel('Title', { exact: true }).fill('Space quiz');
  await expect(page.getByRole('tab', { name: /Space quiz/ })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: /Space quiz/ })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: /New test/ })).toHaveCount(0);
  await press(page, 'Control+s');
  await expect(page.getByRole('tab', { name: /Unsaved changes/ })).toHaveCount(0);

  // Opened again, nothing is marked (4).
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, ZIP);
  await runCommand(page, 'Open…');
  await expect(page.getByRole('treeitem', { name: /Space quiz/ })).toBeVisible();
  await page.getByRole('treeitem', { name: /Closest planet/ }).click();
  await expect(page.getByRole('tab', { name: /Closest planet/ }).last()).toBeVisible();
  await expect(page.getByRole('tab', { name: /Unsaved changes/ })).toHaveCount(0);
});
