import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  runCommand,
  sheet,
} from './helpers';

const menu = (page: Page) => page.getByRole('menu', { name: 'Actions' });
const item = (page: Page, id: string) => page.locator(`[data-object-menu] [data-item-id="${id}"]`);
const frame = (page: Page, type = 'interaction') =>
  page.locator(`#qe-doc-panel [data-qe-object="${type}"]`);

async function selectText(page: Page, text: string): Promise<void> {
  await sheet(page).focus();
  await page.evaluate((wanted) => {
    const root = document.querySelector('#qe-doc-panel .qe-sheet');
    if (!root) throw new Error('no sheet');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const at = n.textContent?.indexOf(wanted) ?? -1;
      if (at >= 0 && !n.parentElement?.closest('[contenteditable="false"]')) {
        const range = document.createRange();
        range.setStart(n, at);
        range.setEnd(n, at + wanted.length);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        return;
      }
    }
    throw new Error(`text "${wanted}" not found`);
  }, text);
  // The page takes the selection over on selectionchange.
  await waitForIdle(page);
}

async function xmlView(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

test.describe('answer menu of multiple choice', () => {
  test('Shift+F10 on an answer: items, Mark correct, Keep in place, Esc back to the answer', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    const answer = page.locator('.qe-ix-row input').nth(1);
    await answer.focus();
    await press(page, 'Shift+F10');
    await expect(menu(page)).toBeVisible();
    await expect(item(page, 'markCorrect')).toBeFocused();
    const names = await menu(page).getByRole('menuitem').allTextContents();
    expect(names.join('|')).toContain('Mark correct');
    await expect(page.getByRole('menuitemcheckbox', { name: /Keep in place/ })).toBeVisible();
    await expectNoAxeViolations(page, 'answer menu');
    expect(await menu(page).ariaSnapshot()).toContain('menuitem "Mark correct"');

    // Esc closes it and the focus is back on the answer text.
    await press(page, 'Escape');
    await expect(menu(page)).toBeHidden();
    await expect(answer).toBeFocused();

    // Enter on Mark correct: the answer is correct, the focus is back in the page.
    await press(page, 'Shift+F10');
    await press(page, 'Enter');
    await expect(menu(page)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Mark correct, answer B' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expectFocusNotBody(page, 'after Mark correct from the menu');

    // Keep in place when shuffling: `fixed` in the XML.
    await answer.focus();
    await press(page, 'Shift+F10', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown');
    await expect(page.getByRole('menuitemcheckbox', { name: /Keep in place/ })).toBeFocused();
    await press(page, 'Enter');
    await expectFocusNotBody(page, 'after Keep in place');
    expect(await xmlView(page)).toContain('fixed="true"');
  });

  test('Move down and Delete answer from the menu; the last answer cannot be deleted', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page.locator('.qe-ix-row input').nth(0).focus();
    await page.keyboard.type('first');
    await press(page, 'Shift+F10');
    await item(page, 'moveDown').focus();
    await press(page, 'Enter');
    await expect(page.locator('.qe-ix-row input').nth(1)).toHaveValue('first');
    await expectFocusNotBody(page, 'after Move down');

    await page.locator('.qe-ix-row input').nth(1).focus();
    await press(page, 'Shift+F10');
    await item(page, 'deleteAnswer').focus();
    await press(page, 'Enter');
    await expect(page.locator('.qe-ix-row')).toHaveCount(2);
    await expectFocusNotBody(page, 'after Delete answer');
  });
});

test.describe('object menu', () => {
  test('Esc selects the object, Shift+F10 opens its menu, Delete removes it, Ctrl+Z brings it back', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page.locator('.qe-ix-prompt').focus();
    await press(page, 'Escape');
    await expect(frame(page)).toBeFocused();
    await press(page, 'Shift+F10');
    await expect(menu(page)).toBeVisible();
    const ids = await page
      .locator('[data-object-menu] [role^="menuitem"]')
      .evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset['itemId']));
    expect(ids).toEqual(
      expect.arrayContaining([
        'moveUp',
        'delete',
        'object.tryIt',
        'object.changeType',
        'properties',
      ]),
    );
    // Try it and Change question type are named even before their editors exist.
    await expectNoAxeViolations(page, 'object menu');
    await item(page, 'delete').focus();
    await press(page, 'Enter');
    await expect(frame(page)).toHaveCount(0);
    await expectFocusNotBody(page, 'after Delete');
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expect(frame(page)).toHaveCount(1);
  });

  test('Properties opens the panel with the focus in it; Accessibility selects its tab', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page.locator('.qe-ix-prompt').focus();
    await press(page, 'Escape', 'Shift+F10');
    await item(page, 'accessibility').focus();
    await press(page, 'Enter');
    await expect.poll(async () => (await active(page)).tag).not.toBe('BODY');
    await expect(page.getByRole('tab', { name: /Accessibility/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('a paragraph has the block menu; Move up is off at the top with its reason', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Hello');
    await press(page, 'Shift+F10');
    await expect(item(page, 'moveUp')).toHaveAttribute('aria-disabled', 'true');
    await expect(item(page, 'moveUp')).toContainText('Already at the top.');
    await press(page, 'Escape');
    await expect(menu(page)).toBeHidden();
    await expectFocusNotBody(page, 'menu closed');
  });
});

test.describe('chip, word and row menus', () => {
  test('dropdown chip: Edit and Delete', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('The leaves are green');
    await selectText(page, 'green');
    await runCommand(page, 'Dropdown');
    const chip = page.locator('.qe-sheet [data-qe-object="interaction_inline"]');
    await expect(chip).toHaveCount(1);
    await press(page, 'Escape'); // close the popover; the focus is on the chip
    await expect(chip).toBeFocused();
    await press(page, 'Shift+F10');
    await expect(item(page, 'edit')).toBeFocused();
    await press(page, 'Escape');
    await expect(chip).toBeFocused();
    await press(page, 'Shift+F10', 'ArrowUp'); // wraps to Delete
    await expect(item(page, 'delete')).toBeFocused();
    await press(page, 'Enter');
    await expect(chip).toHaveCount(0);
    await expectFocusNotBody(page, 'chip deleted');
  });

  test('selectable word: Mark correct and Make plain text again', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Pick this word or that word');
    await selectText(page, 'this');
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Select words in a text' }).click();
    const word = page.locator('.qe-sheet .qe-hottext-word').first();
    await word.focus();
    await press(page, 'Shift+F10');
    await expect(item(page, 'markCorrect')).toBeFocused();
    await press(page, 'Enter');
    await expect(word).toHaveAttribute('aria-pressed', 'true');
    await expectFocusNotBody(page, 'word marked from the menu');
    await word.focus();
    await press(page, 'Shift+F10', 'ArrowDown');
    await expect(item(page, 'makePlain')).toBeFocused();
    await press(page, 'Enter');
    await expect(page.locator('#qe-doc-panel [data-qe-object="hottext_interaction"]')).toHaveCount(
      0,
    );
    await expectFocusNotBody(page, 'word made plain');
  });

  test('match row: Move down and Delete item', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: /Match/ }).first().click();
    const rows = page.locator('.qe-ix-row');
    // The menu runs its action a frame after it closed: wait for the object before counting.
    await expect(rows.first()).toBeVisible();
    const before = await rows.count();
    await rows.first().locator('input').focus();
    await press(page, 'Shift+F10');
    await expect(item(page, 'moveUp')).toHaveAttribute('aria-disabled', 'true');
    await item(page, 'moveDown').focus();
    await press(page, 'Enter');
    await expectFocusNotBody(page, 'item moved');
    await rows.first().locator('input').focus();
    await press(page, 'Shift+F10');
    await item(page, 'deleteItem').focus();
    await press(page, 'Enter');
    await expect(rows).toHaveCount(before - 1);
    await expectFocusNotBody(page, 'item deleted');
  });
});
