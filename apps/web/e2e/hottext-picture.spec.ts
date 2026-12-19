// ux-jury P1-1: a picture in a selectable word of "Select words in a text", from the menu of the word
// (Shift+F10) with the dialog of Insert > Picture. QTI 3.0 XSD: HotTextDType holds inline content,
// img included. Checked with both validators of spec/tools.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, newItem, openApp, press, sheet } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test.describe.configure({ timeout: 120_000 });

const itemXml = async (page: Page): Promise<string> => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

function expectXsdValid(xml: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-hot-')), 'hottext-picture.xml');
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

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
  await page.waitForTimeout(80);
}

test.describe('A picture in a selectable word', () => {
  test('the menu of the word adds, changes and deletes the picture; the XML is valid; axe is clean', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Pick this word');
    await selectText(page, 'this');
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Select words in a text' }).click();
    const word = sheet(page).locator('.qe-hottext-word');
    await word.focus();

    await press(page, 'Shift+F10');
    await page.locator('[data-control-id="hottext.picture"]').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page
      .locator('[data-control-id="page.image.file"]')
      .setInputFiles({ name: 'this.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue(/^images\//);
    await page.locator('[data-control-id="page.image.alt"]').fill('The word this, pointing');
    await page.locator('[data-control-id="page.image.width"]').fill('48');
    await page.locator('[data-control-id="page.image.height"]').fill('32');
    await dialog.getByRole('button', { name: /^(Insert|Apply)$/ }).click();
    await expect(dialog).toBeHidden();

    await expect(word.locator('img')).toHaveCount(1);
    await expect(word).toHaveAttribute(
      'aria-label',
      'Mark correct, selectable word “this”, with a picture: The word this, pointing',
    );
    await expectNoAxeViolations(page, 'a selectable word with a picture');
    const xml = await itemXml(page);
    expect(xml).toMatch(
      /<qti-hottext identifier="H1">this<img [^>]*alt="The word this, pointing"[^>]*\/><\/qti-hottext>/,
    );
    expect(xml).toMatch(/<img [^>]*height="32"[^>]*width="48"[^>]*\/>/);
    expectXsdValid(xml);
    // The dialog opens again with the size the picture has.
    await word.focus();
    await press(page, 'Shift+F10');
    await page.locator('[data-control-id="hottext.picture"]').click();
    await expect(page.locator('[data-control-id="page.image.width"]')).toHaveValue('48');
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    // Plain text again is refused while the word has a picture.
    await word.focus();
    await press(page, 'Delete');
    await expect(sheet(page).locator('.qe-hottext-word')).toHaveCount(1);

    await press(page, 'Shift+F10');
    await page.locator('[data-control-id="hottext.picture.delete"]').click();
    await expect(word.locator('img')).toHaveCount(0);
    expect(await itemXml(page)).toContain('<qti-hottext identifier="H1">this</qti-hottext>');
  });
});
