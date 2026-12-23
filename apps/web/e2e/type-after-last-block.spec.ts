// Typing after the last block: Ctrl+End and ArrowDown after a picture, a question, a formula or a
// table end up in a paragraph after it, where text can be typed (WCAG 2.1.1 Keyboard).
import { expect, test, type Page } from './fixtures';
import {
  insertChoice,
  insertFormula,
  insertPicture,
  newItem,
  openApp,
  press,
  sheet,
} from './helpers';

async function insertTable(page: Page): Promise<void> {
  await page.getByRole('menuitem', { name: 'Insert' }).click();
  await page.getByRole('menuitem', { name: 'Table…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Table' });
  await dialog.getByRole('button', { name: 'OK' }).click();
  await expect(dialog).toBeHidden();
  await expect(sheet(page).locator('table')).toHaveCount(1);
}

const lastBlock = (page: Page) =>
  sheet(page).evaluate((el) => {
    const last = el.lastElementChild;
    return { tag: last?.tagName ?? '', text: last?.textContent ?? '' };
  });

const kinds: [string, (page: Page) => Promise<void>][] = [
  ['a picture', (page) => insertPicture(page, { alt: 'A leaf' })],
  ['a question', insertChoice],
  ['a formula', (page) => insertFormula(page, 'x^2')],
  ['a table', insertTable],
];

for (const [name, insert] of kinds) {
  test.describe(`after ${name} at the end`, () => {
    test('Ctrl+End and typing put the text in a paragraph after it', async ({ page }) => {
      await openApp(page);
      await newItem(page);
      await insert(page);
      await sheet(page).focus();
      await press(page, 'Control+End');
      await page.keyboard.type('ZZ');
      const last = await lastBlock(page);
      expect(last.text).toContain('ZZ');
      expect(last.tag).toBe('P');
    });

    test('ArrowDown from the cell or the block at the end goes on to a place to type', async ({
      page,
    }) => {
      await openApp(page);
      await newItem(page);
      await insert(page);
      await sheet(page).focus();
      await press(page, 'Control+End');
      await press(page, 'ArrowUp');
      for (let i = 0; i < 4; i += 1) await press(page, 'ArrowDown');
      await page.keyboard.type('ZZ');
      expect((await lastBlock(page)).text).toContain('ZZ');
    });
  });
}

test('ArrowDown in the last cell of a table at the end of the page goes after the table', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await insertTable(page);
  await sheet(page).locator('table tbody td').last().click();
  for (let i = 0; i < 3; i += 1) await press(page, 'ArrowDown');
  await page.keyboard.type('ZZ');
  const last = await lastBlock(page);
  expect(last.tag).toBe('P');
  expect(last.text).toContain('ZZ');
});
