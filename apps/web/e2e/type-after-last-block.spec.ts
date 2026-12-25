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

/** A further new item, in a tab of its own. */
async function anotherItem(page: Page): Promise<void> {
  await page.getByRole('tab', { name: 'Start' }).click();
  await newItem(page);
}

test(
  'Ctrl+End and ArrowDown after a picture, question, formula or table at the end lead to a paragraph to type in',
  { tag: '@webkit' },
  async ({ page, browserName }) => {
    await openApp(page);
    // WebKit: the caret after a question and after MathML, and out of a table cell (the last step);
    // the picture and Ctrl+End after a table are the same code and run in Chromium.
    const inWebKit = ['a question', 'a formula'];
    for (const [name, insert] of kinds) {
      if (browserName === 'webkit' && !inWebKit.includes(name)) continue;
      await test.step(`after ${name}: Ctrl+End`, async () => {
        await anotherItem(page);
        await insert(page);
        await sheet(page).focus();
        await press(page, 'Control+End');
        await page.keyboard.type('ZZ');
        const last = await lastBlock(page);
        expect(last.text).toContain('ZZ');
        expect(last.tag).toBe('P');
      });
      await test.step(`after ${name}: ArrowDown`, async () => {
        await press(page, 'ArrowUp');
        for (let i = 0; i < 4; i += 1) await press(page, 'ArrowDown');
        await page.keyboard.type('YY');
        await expect.poll(async () => (await lastBlock(page)).text).toContain('YY');
      });
    }
    await test.step('ArrowDown in the last cell of a table goes after the table', async () => {
      await anotherItem(page);
      await insertTable(page);
      await sheet(page).locator('table tbody td').last().click();
      for (let i = 0; i < 3; i += 1) await press(page, 'ArrowDown');
      await page.keyboard.type('ZZ');
      const last = await lastBlock(page);
      expect(last.tag).toBe('P');
      expect(last.text).toContain('ZZ');
    });
  },
);
