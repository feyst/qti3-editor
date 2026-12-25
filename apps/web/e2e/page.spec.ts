import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  insertFormula,
  insertPicture,
  newItem,
  openApp,
  pasteInto,
  press,
  runCommand,
  sheet,
} from './helpers';

const fixture = (name: string) =>
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../../../packages/editor/test/fixtures', name),
    'utf8',
  );

const announcer = (page: Page) => page.locator('[data-announcer]');
const frame = (page: Page) => page.locator('.qe-sheet [data-qe-object="interaction"]');

/** Show as the first role whose option starts with `role`. */
async function showAs(page: Page, role: string): Promise<void> {
  const select = page.locator('[data-control-id="page.showAs"]');
  const option = select.locator('option', { hasText: new RegExp(`^${role}`) }).first();
  await expect(option).toBeAttached();
  await select.selectOption({ label: await option.innerText() });
}

test('the focus is never on body while a teacher works on a question (vlak.md section 5.5)', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('first block');
  await press(page, 'Enter');
  await insertChoice(page);

  await test.step('select, move, delete, undo, mouse', async () => {
    await press(page, 'Escape');
    await expect(frame(page)).toHaveClass(/qe-selected/);
    await press(page, 'Enter', 'Escape');
    await press(page, 'Alt+Shift+ArrowUp');
    await expect(announcer(page)).toContainText('Moved up');
    await press(page, 'Alt+Shift+ArrowDown');
    await expect(announcer(page)).toContainText('Moved down');
    await press(page, 'Delete');
    await expect(frame(page)).toHaveCount(0);
    await expect(announcer(page)).toContainText('Ctrl+Z restores it');
    await press(page, 'Control+z');
    await expect(frame(page)).toHaveCount(1);
    await frame(page).click({ position: { x: 8, y: 8 } });
    await expectFocusNotBody(page, 'click on the frame');
    await sheet(page).locator('p').first().click();
    await expectFocusNotBody(page, 'click on text');
  });

  await test.step('Show as and Show everything', async () => {
    await sheet(page).focus();
    await press(page, 'Control+End');
    await runCommand(page, 'Feedback block');
    await expectFocusNotBody(page, 'insert feedback');
    await showAs(page, 'Student');
    await expectFocusNotBody(page, 'Show as');
    await expect(announcer(page)).toContainText('Page now shows');
    const banner = page.locator('[data-show-banner]');
    await banner.getByRole('button', { name: 'Show everything' }).click();
    await expectFocusNotBody(page, 'Show everything');
    await expect(banner).toBeHidden();
    await expect(page.locator('[data-control-id="page.showAs"]')).toHaveValue('author');
  });

  await test.step('dialog, panel and menu', async () => {
    await sheet(page).focus();
    await press(page, 'Alt+=');
    await expect(page.getByRole('dialog')).toBeVisible();
    await press(page, 'Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expectFocusNotBody(page, 'dialog closed');
    await press(page, 'F7');
    await page.getByRole('button', { name: 'Close problems' }).click();
    await expectFocusNotBody(page, 'panel closed');
    await press(page, 'F10', 'Enter', 'Escape', 'Escape');
    await expectFocusNotBody(page, 'menu closed');
  });
});

test('the page works block by block with the keyboard', async ({ page }) => {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('one');
  await press(page, 'Enter');
  await page.keyboard.type('two');
  await press(page, 'Enter');
  await page.keyboard.type('three');
  const paragraphs = () => sheet(page).locator('> p');
  await expect(paragraphs()).toHaveCount(3);

  await test.step('Esc and the arrows walk the blocks', async () => {
    await press(page, 'Escape');
    await expect(announcer(page)).toContainText('Block 3 of 3');
    await press(page, 'ArrowDown');
    await expect(announcer(page)).toContainText('Last block.');
    await press(page, 'ArrowUp');
    await expect(announcer(page)).toContainText('Block 2 of 3');
    await press(page, 'ArrowUp', 'ArrowUp');
    await expect(announcer(page)).toContainText('First block.');
  });

  await test.step('move, type again, delete and undo', async () => {
    await press(page, 'Alt+Shift+ArrowUp');
    await expect(announcer(page)).toContainText('Already at the top.');
    await press(page, 'Alt+Shift+ArrowDown');
    await expect(paragraphs().nth(1)).toHaveText('one');
    await expect(paragraphs().first()).toHaveText('two');
    await press(page, 'Enter');
    await page.keyboard.type('!');
    await expect(paragraphs().nth(1)).toHaveText('one!');
    await press(page, 'Escape', 'Delete');
    await expect(paragraphs()).toHaveCount(2);
    await expect(announcer(page)).toContainText('Ctrl+Z restores it');
    await press(page, 'Control+z');
    await expect(paragraphs()).toHaveCount(3);
  });

  await test.step('the caret reaches the question and the last block', async () => {
    await sheet(page).focus();
    await press(page, 'Control+End');
    await insertChoice(page);
    await sheet(page).focus();
    await press(page, 'Control+Home', 'Escape');
    // By arrows down to the object and on to the end, however many it takes.
    for (let i = 0; i < 6; i += 1) {
      if (await frame(page).evaluate((el) => el.classList.contains('qe-selected'))) break;
      await press(page, 'ArrowDown');
    }
    await expect(frame(page)).toHaveClass(/qe-selected/);
    for (let i = 0; i < 6; i += 1) {
      if (/Last block/.test(await announcer(page).innerText())) break;
      await press(page, 'ArrowDown');
    }
    await expect(announcer(page)).toContainText('Last block.');
    await expect.poll(async () => (await active(page)).role).toBe('document');
  });

  await test.step('Shift+F10 asks for the block menu', async () => {
    await press(page, 'Shift+F10');
    await expect(page.getByRole('complementary', { name: 'Properties' })).toBeVisible();
    await expectFocusNotBody(page, 'block menu');
  });
});

test('every state of the page passes axe, and the object tab reads in forced colours', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);

  await test.step('empty, question, formula and picture, feedback', async () => {
    await expectNoAxeViolations(page, 'empty item');
    await insertChoice(page);
    await expectNoAxeViolations(page, 'question');
    await sheet(page).focus();
    await press(page, 'Control+End');
    await insertFormula(page, 'a/b');
    await insertPicture(page, { alt: 'A leaf' });
    await expectNoAxeViolations(page, 'formula and picture');
    await runCommand(page, 'Feedback block');
    await expectNoAxeViolations(page, 'feedback block');
  });

  await test.step('Show as Student', async () => {
    await showAs(page, 'Student');
    await expectNoAxeViolations(page, 'Show as Student');
    await page
      .locator('[data-show-banner]')
      .getByRole('button', { name: 'Show everything' })
      .click();
  });

  await test.step('the Link window', async () => {
    await sheet(page).focus();
    await press(page, 'Control+End');
    await page.keyboard.type('map');
    await press(page, 'Shift+Control+ArrowLeft', 'Control+Shift+l');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoAxeViolations(page, 'Link window');
    await press(page, 'Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expectFocusNotBody(page, 'Link window closed');
  });

  await test.step('a pasted picture without description: F8 goes to its Description', async () => {
    await sheet(page).focus();
    await press(page, 'Control+End');
    await pasteInto(page, '<p>Hello</p><img src="https://example.org/a.png">', 'Hello');
    await expect(page.getByRole('region', { name: 'Paste report' })).toContainText(
      'needs a description',
    );
    await press(page, 'F7', 'F8');
    for (let i = 0; i < 8; i += 1) {
      if ((await active(page)).controlId === 'page.image.description') break;
      await press(page, 'F8');
    }
    await expect.poll(async () => (await active(page)).controlId).toBe('page.image.description');
    await sheet(page).focus();
  });

  await test.step('paste report, Undo paste and Esc', async () => {
    await sheet(page).focus();
    await press(page, 'Control+End');
    await pasteInto(page, fixture('word-windows.html'), 'text');
    const report = page.getByRole('region', { name: 'Paste report' });
    await expect(report).toBeVisible();
    await expectNoAxeViolations(page, 'paste report');
    await report.getByRole('button', { name: 'Undo paste' }).click();
    await expectFocusNotBody(page, 'undo paste');
    await pasteInto(page, '<p>Hello <b>bold</b></p>', 'Hello');
    await report.getByRole('button', { name: 'Undo paste' }).waitFor();
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'Esc on the report');
  });

  await test.step('forced colours: the object tab is readable, also selected', async () => {
    await page.emulateMedia({ forcedColors: 'active' });
    const tab = page.locator('.qe-sheet .qe-object-tab').first();
    for (const selected of [false, true]) {
      if (selected) {
        await frame(page).click({ position: { x: 8, y: 8 } });
        await expect(frame(page)).toHaveClass(/qe-selected/);
      }
      const colors = await tab.evaluate((el) => {
        const style = getComputedStyle(el);
        return { color: style.color, background: style.backgroundColor };
      });
      expect(colors.color).not.toBe(colors.background);
    }
  });
});
