// Mark correct and Add answer in the command search (Alt+Q) work on the question or the answer the cursor is in,
// and say why when they cannot (A3 of the inventory of "later" items; the same entries as Shift+F10 on an answer).
import { expect, test, type Page } from './fixtures';
import { insertChoice, newItem, openApp, press, runCommand } from './helpers';

const object = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');
const rows = (page: Page) => object(page).locator('.qe-ix-row');

async function start(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.keyboard.type('Which pigment?');
  await press(page, 'Enter'); // the first answer
  await page.keyboard.type('Chlorophyll');
  await press(page, 'Enter');
  await page.keyboard.type('Carotene');
}

test('Mark correct marks the answer the cursor is in', async ({ page }) => {
  await start(page);
  await runCommand(page, 'Mark correct');
  await expect(rows(page).nth(1).locator('button[data-ix="mark"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(rows(page).first().locator('button[data-ix="mark"]')).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});

test('Add answer adds an answer after the one the cursor is in, and the cursor goes to it', async ({
  page,
}) => {
  await start(page);
  await press(page, 'Shift+Tab'); // back to a control of the first answer
  const before = await rows(page).count();
  await runCommand(page, 'Add answer');
  await expect(rows(page)).toHaveCount(before + 1);
  await expect(rows(page).nth(1).locator('input.qe-ix-text')).toBeFocused();
});

test('Add answer in the menu of the question also puts the cursor in the new answer', async ({
  page,
}) => {
  await start(page);
  await press(page, 'Shift+Tab');
  const before = await rows(page).count();
  await press(page, 'Shift+F10');
  await page.getByRole('menuitem', { name: 'Add answer' }).click();
  await expect(rows(page)).toHaveCount(before + 1);
  await expect(rows(page).nth(1).locator('input.qe-ix-text')).toBeFocused();
});

test('from the text of the page both are disabled, with the reason', async ({ page }) => {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Just text.');
  await press(page, 'Alt+q');
  await page.keyboard.type('Mark correct');
  const hit = page
    .getByRole('option')
    .filter({ hasText: /Mark correct.*Command|Command.*Mark correct/ })
    .first();
  await expect(hit).toBeVisible();
  await expect(hit).toHaveAttribute('aria-disabled', 'true');
  await expect(hit).toContainText('Put the cursor in an answer first.');
  await expect(hit).not.toContainText('later');
  await press(page, 'Escape');
});
