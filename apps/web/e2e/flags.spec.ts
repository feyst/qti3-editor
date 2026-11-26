import { expect, test, type Page } from '@playwright/test';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
} from './helpers';

const frame = (page: Page) => page.locator('.qe-sheet [data-qe-object="interaction"]');

async function insertFromMenu(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name }).click();
}

test.describe('flags on objects', () => {
  test('the flag shows the first problem and goes away when it is solved', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    // The first problem of the object (errors first; the missing correct response belongs to the
    // response processing, so it is in the list but not on the frame).
    await expect(frame(page)).toHaveClass(/qe-flagged/);
    await expect(frame(page)).toHaveClass(/qe-flag-error/);
    await expect(frame(page)).toHaveAttribute('data-flag', /./);
    // The flag is not in the tree: the frame keeps its own name.
    await expect(frame(page)).toHaveAttribute('role', 'group');
    await expect(frame(page).locator('.qe-flag')).toHaveCount(0);

    // Fill the answers and mark one correct: nothing is left to flag.
    const rows = page.locator('.qe-ix-row input');
    for (const [i, text] of ['One', 'Two', 'Three'].entries()) await rows.nth(i).fill(text);
    await rows.nth(0).focus();
    await press(page, 'Control+Enter');
    await expect(frame(page)).not.toHaveClass(/qe-flagged/);
    await expectFocusNotBody(page, 'flag solved');
    await expectNoAxeViolations(page, 'flagged choice');
  });

  test('the placeholder sentence of a new gap match is a warning until the text is changed', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertFromMenu(page, 'Drag words into gaps');
    await expectFocusNotBody(page, 'gap match from the gallery');
    await page
      .getByRole('button', { name: /Problems|warning|error/i })
      .first()
      .click();
    const list = page.locator('.qe-problems');
    await expect(list).toContainText('still the example sentence');
    await expect(page.locator('.qe-sheet [data-qe-object]').first()).toHaveClass(/qe-flagged/);

    // Replacing the sentence takes the warning away.
    const text = page.locator('.qe-sheet p', { hasText: 'Type your sentence' }).first();
    await text.click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Home');
    for (let i = 0; i < 'Type your sentence; '.length; i += 1) await page.keyboard.press('Delete');
    await page.keyboard.type('Plants make ');
    console.log('PARA', await page.locator('.qe-sheet .qe-gm-paragraph').first().innerText());
    await expect(list).not.toContainText('still the example sentence');
    await expectFocusNotBody(page, 'placeholder replaced');
  });
});
