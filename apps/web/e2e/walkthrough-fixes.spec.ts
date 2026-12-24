import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp, press, runCommand } from './helpers';

// The findings of the teacher walkthrough of 2026-12-19 (docs/team/walkthrough-2026-12-19.md).

test.describe('walkthrough H10 (typing without a pause)', () => {
  test('the list of problems follows long typing: it does not wait for the pause', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await openApp(page);
    await newItem(page);
    await runCommand(page, 'Put in order');
    await press(page, 'F7');
    // A new item is a draft: the empty answers are one "To do" note with a count (walkthrough H2).
    const empty = page
      .locator('[data-region="problems"] .qe-problem')
      .filter({ hasText: /answers are empty/ });
    await expect(empty).toBeVisible();
    const before = Number(/(\d+) answers are empty/.exec((await empty.textContent()) ?? '')?.[1]);
    expect(before).toBeGreaterThan(1);
    await page.locator('.qe-ix-row input').nth(0).focus();
    // Keys 80 ms apart for four seconds: no pause of a quarter of a second ever comes.
    const typing = page.keyboard.type('a'.repeat(50), { delay: 80 });
    await expect(
      page
        .locator('[data-region="problems"] .qe-problem')
        .filter({ hasText: `${String(before - 1)} answers are empty` }),
    ).toBeVisible({ timeout: 3000 });
    await typing;
  });
});

test.describe('walkthrough H2 (first use): a fresh question is not a pile of notes', () => {
  test('a new Multiple choice has one to-do for the empty answers and one for the correct answer', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await press(page, 'F7');
    const notes = page.locator('[data-region="problems"] .qe-problem');
    await expect(notes).toHaveCount(2);
    await expect(notes.filter({ hasText: /3 answers are empty/ })).toHaveCount(1);
    await expect(notes.filter({ hasText: /Mark the correct answer/ })).toHaveCount(1);
    await expect(
      page.locator('.qe-statusbar').getByRole('button', { name: /2 to do/i }),
    ).toBeVisible();
  });
});

test.describe('walkthrough H2 (first use): the fix of a merged note holds for every empty answer', () => {
  test('Delete the 3 empty answers takes all three away in one step; Ctrl+Z brings them back', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    const margin = page.locator('[data-problem-margin]');
    const rows = page.locator('.qe-ix-row');
    await expect(rows).toHaveCount(3);
    await expect(margin.locator('[data-note]', { hasText: /3 answers are empty/ })).toHaveCount(1);
    await margin.locator('[data-fix-main]', { hasText: 'Delete the 3 empty answers' }).click();
    await expect(rows).toHaveCount(0);
    await expect(margin.locator('[data-note]', { hasText: /answers? (are|is) empty/ })).toHaveCount(
      0,
    );
    await page.locator('.qe-sheet').focus();
    await page.keyboard.press('Control+z');
    await expect(rows).toHaveCount(3);
  });
});

test.describe('walkthrough H10: the list of problems keeps up with typing', () => {
  test('the "empty answer" warnings go while the author is still in the field', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await runCommand(page, 'Put in order');
    await press(page, 'F7');
    const empty = page
      .locator('[data-region="problems"] .qe-problem')
      .filter({ hasText: /answers? (are|is) empty/ });
    await expect(empty).toBeVisible();
    const rows = page.locator('.qe-ix-row input');
    const count = await rows.count();
    for (let i = 0; i < count; i += 1) {
      await rows.nth(i).focus();
      await page.keyboard.type(`Step ${String(i + 1)}`);
    }
    // Enter in the last answer adds one; the author types in it at once, as a teacher would.
    await page.keyboard.press('Enter');
    await page.keyboard.type('Step last');
    await expect(rows).toHaveCount(count + 1);
    // Still in the last field: nothing has left it.
    await expect(rows.nth(count)).toBeFocused();
    await expect(empty).toHaveCount(0, { timeout: 3000 });
  });
});

test.describe('walkthrough K1, K2, K9: a package made from Start', () => {
  test('both tiles work, the new package page starts clean, ', async ({ page }) => {
    await openApp(page);
    // K1: nothing on Start is "not built yet".
    for (const tile of ['stimulus', 'emptyPackage']) {
      const t = page.locator(`[data-start-tile="${tile}"]`);
      await expect(t).toBeEnabled();
      await expect(t).not.toContainText('Not built yet');
    }
    await page.locator('[data-start-tile="emptyPackage"]').focus();
    await press(page, 'Enter');
    const list = page.locator('[data-package-list]');
    await expect(list).toBeVisible();
    // K2: no stray full stop in front of the explanation, no arrival report for a package made here,
    // and no "Item 1 of 1" in the status bar.
    await expect(list.locator('.qe-to-note').first()).not.toHaveText(/^\./);
    await expect(page.locator('[data-arrival]')).toHaveCount(0);
    await expect(page.locator('.qe-statusbar')).not.toContainText('Item 1 of 1');
    // K9: the name is not "Package".
    await expect(list.locator('.qe-pkg-title')).toContainText('My package');
    await expect(list.locator('.qe-pkg-title')).not.toHaveText(/Packing listPackage$/);
    // H5: the status bar and the Problems panel say the same, and neither says "item".
    await expect(page.locator('.qe-statusbar')).toContainText('No problems');
    await page.locator('.qe-statusbar').getByRole('button', { name: 'No problems' }).click();
    const panel = page.locator('[data-region="problems"]');
    await expect(panel).toContainText('No problems in this package.');
    await expect(panel).not.toContainText('in this item');
  });

  test('Start › Shared text says what to do first when there is no package', async ({ page }) => {
    await openApp(page);
    await page.locator('[data-start-tile="stimulus"]').focus();
    await press(page, 'Enter');
    await expect(page.locator('[data-announcer]')).toContainText(/package/i);
  });
});
