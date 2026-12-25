import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  newItem,
  openApp,
  press,
  runCommand,
  sheet,
} from './helpers';

// What a gap or a selectable word becomes in XML is vitest (editor/test/interactions/gapMatch,
// hottext); here the selection, the focus and the keys.
const frame = (page: Page, type: string) =>
  page.locator(`#qe-doc-panel [data-qe-object="${type}"]`);

/** Selects `text` inside the page by setting the DOM selection; ProseMirror follows `selectionchange`. */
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
  // give ProseMirror its selectionchange
  // The page takes the selection over on selectionchange.
  await waitForIdle(page);
}

/** A new item with `text`; the app is open. */
async function sentence(page: Page, text: string): Promise<void> {
  await newItem(page);
  await page.keyboard.type(text);
}

async function insertFromMenu(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name }).click();
}

test('gap match and hottext: from selected words, the word chooser, mark with Enter, Delete makes plain text; the focus never on body', async ({
  page,
}) => {
  await test.step('Make gap from a selected word', async () => {
    await openApp(page);
    await sentence(page, 'The leaves are green');
    await selectText(page, 'green');
    await page.keyboard.press('Control+g');
    await expect(frame(page, 'gap_match_interaction')).toHaveCount(1);
    const gap = page.locator('.qe-sheet .qe-gap');
    await expect(gap).toHaveCount(1);
    await expect(gap).toBeFocused();
    await expect(gap).toHaveAttribute('aria-label', /^Gap 1 · green, the correct word/);
    await expectFocusNotBody(page, 'Make gap');
    await expect(page.locator('[data-announcer]')).toContainText(
      'Gap match made from this sentence',
    );

    // a second gap from the text of the gap match
    await selectText(page, 'leaves');
    await page.keyboard.press('Control+g');
    await expect(page.locator('.qe-sheet .qe-gap')).toHaveCount(2);
    await expect(page.locator('[data-announcer]')).toContainText('Gap 2 made');
  });
  await test.step('the word chooser; Delete puts the word back; axe', async () => {
    const gap = page.locator('.qe-sheet .qe-gap').first();
    // The second gap goes first; the first one stays.
    await page.locator('.qe-sheet .qe-gap').nth(1).focus();
    await press(page, 'Delete');
    await expect(page.locator('.qe-sheet .qe-gap')).toHaveCount(1);
    await gap.focus();
    await press(page, 'Enter');
    const panel = page.getByRole('group', { name: 'Correct word for gap 1' });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('radio', { checked: true })).toHaveCount(1);
    await expectNoAxeViolations(page, 'word chooser');
    await press(page, 'Escape');
    await expect(panel).toBeHidden();
    await expect(gap).toBeFocused();
    // the last gap goes: plain text again, in one step
    await press(page, 'Delete');
    await expect(frame(page, 'gap_match_interaction')).toHaveCount(0);
    await expect(sheet(page)).toContainText('The leaves are green');
    await expectFocusNotBody(page, 'last gap removed');
    await expect(page.locator('[data-announcer]')).toContainText('plain text again');
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expect(frame(page, 'gap_match_interaction')).toHaveCount(1);
    await expectFocusNotBody(page, 'undo');
  });
  await test.step('Make selectable and Mark correct', async () => {
    await runCommand(page, 'New item');
    await expect.poll(async () => (await active(page)).role).toBe('document');
    await page.keyboard.type('Pick this word or that word');
    await selectText(page, 'this');
    await insertFromMenu(page, 'Select words in a text');
    await expect(frame(page, 'hottext_interaction')).toHaveCount(1);
    const first = page.locator('.qe-sheet .qe-hottext-word').first();
    await expect(first).toHaveAttribute('aria-label', 'Mark correct, selectable word “this”');
    await expect(first).toHaveAttribute('aria-pressed', 'false');
    await first.focus();
    await press(page, 'Enter');
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    await expect(first).toBeFocused();

    await selectText(page, 'that');
    await insertFromMenu(page, 'Select words in a text');
    const second = page.locator('.qe-sheet .qe-hottext-word').nth(1);
    await second.focus();
    await press(page, 'Control+Enter');
    const offer = page.getByRole('group', { name: 'More than one correct answer' });
    await expect(offer).toBeVisible();
    await expect.poll(async () => (await active(page)).text).toContain('Let students pick up to 2');
    await press(page, 'Enter');
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await expect(second).toBeFocused();
  });
  await test.step('Delete makes plain text again; axe', async () => {
    await expectNoAxeViolations(page, 'hottext');
    const word = page.locator('.qe-sheet .qe-hottext-word');
    await word.nth(1).focus();
    await press(page, 'Delete');
    await expect(word).toHaveCount(1);
    await word.focus();
    await press(page, 'Delete');
    await expect(frame(page, 'hottext_interaction')).toHaveCount(0);
    await expect(sheet(page)).toContainText('Pick this word or that word');
    await expectFocusNotBody(page, 'last word plain');
  });
});
