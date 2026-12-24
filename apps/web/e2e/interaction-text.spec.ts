import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  newItem,
  openApp,
  press,
  sheet,
} from './helpers';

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

async function sentence(page: Page, text: string): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type(text);
}

const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

async function insertFromMenu(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name }).click();
}

test.describe('Gap match', () => {
  test('Make gap from a selected word; the focus is on the gap, never on body', async ({
    page,
  }) => {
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
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-gap-match-interaction');
    expect(xml).toContain('max-associations="2"');
    expect(xml).toContain('base-type="directedPair"');
    expect(xml).toContain('cardinality="multiple"');
    expect(xml).toContain('<qti-gap identifier="G1"/>');
    await expectFocusNotBody(page, 'XML view');
  });

  test('the word chooser: Enter opens it, Esc returns to the gap, Delete puts the word back', async ({
    page,
  }) => {
    await sentence(page, 'The leaves are green');
    await selectText(page, 'green');
    await page.keyboard.press('Control+g');
    const gap = page.locator('.qe-sheet .qe-gap');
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

  test('Esc on a gap selects the object; axe and the accessibility tree', async ({ page }) => {
    await sentence(page, 'The leaves are green');
    await selectText(page, 'green');
    await page.keyboard.press('Control+g');
    await press(page, 'Escape');
    await expect(frame(page, 'gap_match_interaction')).toBeFocused();
    await expect(frame(page, 'gap_match_interaction')).toHaveAttribute('role', 'group');
    await expect(frame(page, 'gap_match_interaction')).toHaveAttribute(
      'aria-label',
      /Drag words into gaps\. Drag words into gaps\. Gaps: 1/,
    );
    await expectNoAxeViolations(page, 'gap match');
    const tree = frame(page, 'gap_match_interaction');
    await expect(tree.getByRole('button', { name: /^Delete word, green/ })).toBeVisible();
    await expect(
      tree.getByRole('button', { name: /^Gap 1 · green, the correct word/ }),
    ).toBeVisible();
    await expect(tree.getByRole('button', { name: 'Add word' })).toBeVisible();
  });

  test('without a selected word the gallery says why', async ({ page }) => {
    await sentence(page, 'The leaves are green');
    // The gallery item is disabled, with the reason under it (the main menu says it on Enter).
    await page.getByRole('button', { name: 'Insert question' }).click();
    const item = page.getByRole('menuitem', { name: /Drag words into gaps/ });
    await expect(item).toBeDisabled();
    await expect(item).toContainText('Select a word in your text first');
    await page.keyboard.press('Escape');
    await expect(frame(page, 'gap_match_interaction')).toHaveCount(0);
    await expectFocusNotBody(page, 'refused');
  });

  test('Properties: the correct word and the maximum come from the same key', async ({ page }) => {
    await sentence(page, 'The leaves are green');
    await selectText(page, 'green');
    await page.keyboard.press('Control+g');
    await press(page, 'Escape');
    const max = page.locator('[data-control-id="gapMatch.maxAssociations"]');
    await expect(max).toHaveValue('1');
    await selectText(page, 'leaves');
    await page.keyboard.press('Control+g');
    await expect(page.locator('[data-control-id="gapMatch.maxAssociations"]')).toHaveValue('2');
    await expect(page.locator('select[data-control-id="gapMatch.correct"]')).toHaveCount(2);
  });
});

test.describe('Hottext', () => {
  test('Make selectable, Mark correct with Enter, the question above the maximum', async ({
    page,
  }) => {
    await sentence(page, 'Pick this word or that word');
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
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-hottext identifier="H1">this</qti-hottext>');
    expect(xml).toContain('max-choices="2"');
    expect(xml).toContain('<qti-value>H1</qti-value>');
    expect(xml).toContain('<qti-value>H2</qti-value>');
  });

  test('Delete makes a word plain text; the last one makes the object text; axe', async ({
    page,
  }) => {
    await sentence(page, 'Pick this word');
    await selectText(page, 'this');
    await insertFromMenu(page, 'Select words in a text');
    await expectNoAxeViolations(page, 'hottext');
    const word = page.locator('.qe-sheet .qe-hottext-word');
    await word.focus();
    await press(page, 'Delete');
    await expect(frame(page, 'hottext_interaction')).toHaveCount(0);
    await expect(sheet(page)).toContainText('Pick this word');
    await expectFocusNotBody(page, 'last word plain');
  });
});
