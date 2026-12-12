// Doorloop samenhang 2026-12-12, fout (6): a teacher makes an item, saves it, makes a new test and
// opens Add questions… The item is not there: before File › Open there is no shared package, each
// tab saves on its own. Decision of the lead (addendum ADR 0057): an item saved for the first time
// becomes the open package, so the test that follows sees its questions. ontwerper-b builds it
// (package takeover, part 3); until then this test is expected to fail.
import { expect, test } from './fixtures';
import { openApp, press } from './helpers';

const PKG = '/Documents/First package.zip';

test('a new test sees the item that was saved just before (ADR 0057 addendum)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openApp(page);

  // A new multiple choice item, with a key.
  await page.getByRole('button', { name: 'Multiple choice' }).click();
  await page.keyboard.type('Which number is prime?');
  await page.keyboard.press('Enter');
  await page.keyboard.type('7');
  await page.keyboard.press('Enter');
  await page.keyboard.type('8');
  await page.getByRole('button', { name: 'Mark correct, answer A' }).click();

  // Save for the first time: a package on the memory disk.
  await press(page, 'Control+s');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate((path) => {
    window.__qti3?.controller.nextPick(path);
  }, PKG);
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();

  // A new test from Start, then Add questions… in its first section.
  await page.getByRole('tab', { name: 'Start' }).click();
  await page.locator('[data-start-tile="test"]').focus();
  await press(page, 'Enter');
  const grid = page.getByRole('treegrid', { name: 'Test outline' });
  await expect(grid).toBeVisible();
  await grid.locator('tr[data-kind="section"]').filter({ hasText: 'Section A' }).click();
  await page.getByRole('button', { name: 'Add questions…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add questions' });
  await expect(dialog).toBeVisible();

  // The saved item is offered, and adding it puts it in the section.
  const offered = dialog.getByRole('checkbox');
  await expect(offered).toHaveCount(1, { timeout: 5_000 });
  await offered.first().check();
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog).toBeHidden();
  await expect(grid.locator('tr[data-kind="itemRef"]')).toHaveCount(1);
});
