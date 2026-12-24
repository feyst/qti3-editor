// ADR 0070: a gap match whose sentences sit in a blockquote is edited as text, and the quote is
// written back. Spec: info§5.57#Data_GapMatchInteraction (block content around the gaps); the
// item that is written is XSD-valid (ASI 3.0.0, the schema of the example).
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  expectXsdValid,
  openApp,
  openItemXml,
  press,
  sheet,
} from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const EXAMPLE = join(
  REPO,
  'spec/examples/qti-examples/qtiv3-examples/packaging/items/gap_match.xml',
);

const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

/** Puts the caret right after `text` in the page; ProseMirror follows `selectionchange`. */
async function caretAfter(page: Page, text: string): Promise<void> {
  await sheet(page).focus();
  await page.evaluate((wanted) => {
    const root = document.querySelector('#qe-doc-panel .qe-sheet');
    if (!root) throw new Error('no sheet');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const at = n.textContent?.indexOf(wanted) ?? -1;
      if (at >= 0 && !n.parentElement?.closest('[contenteditable="false"]')) {
        const range = document.createRange();
        range.setStart(n, at + wanted.length);
        range.collapse(true);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        return;
      }
    }
    throw new Error(`text "${wanted}" not found`);
  }, text);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const sel = window.getSelection();
        return sel?.isCollapsed === true && sel.anchorNode?.textContent?.includes('buried.');
      }),
    )
    .toBe(true);
}

test('a gap match with its text in a quote is edited as text and keeps the quote', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(page, readFileSync(EXAMPLE, 'utf8'), '/Documents/gap_match.xml');

  const frame = page.locator('#qe-doc-panel [data-qe-object="gap_match_interaction"]');
  await expect(frame).toHaveCount(1);
  await expect(page.locator('#qe-doc-panel .qe-in-quote')).toHaveCount(1);
  await expect(sheet(page)).not.toContainText('kept as it is');
  await expectNoAxeViolations(page, 'gap match in a quote');

  // The correct word of gap 1 becomes "spring".
  const gap = page.locator('.qe-sheet .qe-gap').first();
  await gap.focus();
  await press(page, 'Enter');
  const panel = page.getByRole('group', { name: 'Correct word for gap 1' });
  await expect(panel).toBeVisible();
  await panel.getByRole('radio', { name: 'spring' }).check();
  await press(page, 'Escape');
  await expect(gap).toBeFocused();

  // A new sentence after the last one stays in the quote.
  await caretAfter(page, 'buried.');
  await press(page, 'Enter');
  await page.keyboard.type('A new line.');
  await expect(page.locator('#qe-doc-panel .qe-in-quote')).toHaveCount(2);
  await expectFocusNotBody(page, 'typing in the quote');

  const xml = await xmlView(page);
  expect(xml).toMatch(
    /<blockquote>\s*<p>Now is the [^]*buried\.<\/p>\s*<p>A new line\.<\/p>\s*<\/blockquote>/,
  );
  expect(xml).toContain('<qti-value>Sp G1</qti-value>');
  expect(xml).not.toContain('<qti-value>W G1</qti-value>');
  expectXsdValid(xml);
});

test('gap matches in the divs of a layout grid are text as well (Gap_Match_03)', async ({
  page,
}) => {
  await openApp(page);
  const file = join(
    REPO,
    'spec/examples/qti-examples/qtiv3-examples/items/shared-vocabulary/Items/Item_QTI3_Gap_Match_03/gap-match-qti3.xml',
  );
  await openItemXml(page, readFileSync(file, 'utf8'), '/Documents/gap-match-qti3.xml');
  await expect(page.locator('#qe-doc-panel [data-qe-object="gap_match_interaction"]')).toHaveCount(
    4,
  );
  await expect(page.locator('#qe-doc-panel [data-qe-object="interaction"]')).toHaveCount(0);
  await expect(sheet(page)).not.toContainText('kept as it is');
  await expectNoAxeViolations(page, 'gap matches in a grid');
  const xml = await xmlView(page);
  expect(xml).toMatch(/<div class="span5">\s*[^]*?<qti-gap-match-interaction[^]*?<blockquote>/);
  expectXsdValid(xml);
});
