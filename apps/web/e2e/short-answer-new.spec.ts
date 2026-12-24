// A new short answer question starts with the question, not with the answer: an empty line above the
// answer box, the cursor in it, and no popover until the teacher picks the box (walkthrough H4).
import { expect, test, type Page } from './fixtures';
import { newItem, openApp } from './helpers';

const QUESTION = 'Name the capital of the Netherlands.';

async function typeQuestion(page: Page): Promise<void> {
  const sheet = page.locator('#qe-doc-panel .qe-sheet');
  await expect(sheet.locator('[data-qe-object="interaction_inline"]')).toHaveCount(1);
  await page.keyboard.type(QUESTION);
  // The words are a line of the page, above the line with the answer box.
  await expect(sheet.locator(':scope > p').first()).toHaveText(QUESTION);
  await expect(
    sheet.locator(':scope > p').nth(1).locator('[data-qe-object="interaction_inline"]'),
  ).toHaveCount(1);
  await expect(page.locator('.qe-popover input.qe-ix-text:visible')).toHaveCount(0);
}

test('Start › Short answer: the cursor is in the line above the answer box', async ({ page }) => {
  await openApp(page);
  await page
    .locator('[data-start-tile]', { hasText: /^Short answer/ })
    .first()
    .click();
  await typeQuestion(page);
});

test('New in this package › Short answer: the same', async ({ page }) => {
  await openApp(page);
  await page.locator('[data-start-tile="item"]').click();
  await page.keyboard.type('Rivers');
  await page.getByRole('button', { name: 'New in this package' }).click();
  await page
    .getByRole('menuitem', { name: /Short answer/ })
    .first()
    .click();
  await expect(page.getByRole('tab', { name: /Short answer/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await typeQuestion(page);
});

test('Insert question › Short answer on an empty page: the same', async ({ page }) => {
  await openApp(page);
  await newItem(page);
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: /^Short answer/ }).click();
  await typeQuestion(page);
});
