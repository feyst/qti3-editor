// After Multiple choice is inserted the caret is where the teacher goes on: in the first answer when the
// question is already typed above, in the question field of the block when the page has no text yet
// (first-use walkthrough H3; interacties.md 4.2).
import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp } from './helpers';

const object = (page: import('@playwright/test').Page) =>
  page.locator('#qe-doc-panel [data-qe-object="interaction"]');

test('with the question typed above, the caret is in the first answer', async ({ page }) => {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Which pigment makes a leaf green?');
  await insertChoice(page);
  await page.keyboard.type('Chlorophyll');
  await expect(object(page).locator('.qe-ix-row .qe-ix-text').first()).toHaveValue('Chlorophyll');
  await expect(object(page).locator('.qe-ix-prompt')).toHaveValue('');
});

test('on an empty page the caret is in the question field of the block', async ({ page }) => {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.keyboard.type('Which pigment?');
  await expect(object(page).locator('.qe-ix-prompt')).toHaveValue('Which pigment?');
});
