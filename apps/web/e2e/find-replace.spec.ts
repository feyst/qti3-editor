import { expect, test } from './fixtures';
import { waitForIdle } from './idle';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  openApp,
  openItemXml,
  press,
} from './helpers';

// Find and Replace on the page (docs/ontwerpen/find-replace; model: ADR 0061): a bar above the
// sheet, Ctrl+F, F3 and Ctrl+Shift+G, Replace, and one status region that says "3 of 12" and where.
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="find1" title="Green" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-response-declaration identifier="WORD" cardinality="single" base-type="string">
    <qti-correct-response><qti-value>leaf</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <p>A leaf looks <strong>gre</strong>en: the leaf sends green light back.</p>
    <p><img src="pic.png" alt="A plant in the sun"/></p>
    <p>The green part of a plant is the <qti-text-entry-interaction response-identifier="WORD"/>.</p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Which pigment makes a leaf green?</qti-prompt>
      <qti-simple-choice identifier="A">Xanthophyll</qti-simple-choice>
      <qti-simple-choice identifier="B">Chlorophyll</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
</qti-assessment-item>
`;

test.describe('Find and Replace on the page', () => {
  test('Ctrl+F finds while typing, F3 and Ctrl+Shift+G walk the results, and the place is said', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    const bar = page.getByRole('dialog', { name: 'Find' });
    const what = page.locator('[data-control-id="find.what"]');
    const count = page.locator('[data-find-count]');
    const said = page.locator('[data-find-said]');
    const sheet = page.locator('.qe-sheet');

    await sheet.focus();
    await press(page, 'Control+f');
    await expect(bar).toBeVisible();
    await expect(what).toBeFocused();
    await what.fill('leaf');
    // Two in the first paragraph, the question, and the correct answer of the text entry.
    await expect(count).toHaveText('1 of 4');
    await expect(sheet.locator('.qe-find')).toHaveCount(2);
    await expect(sheet.locator('.qe-find-cur')).toHaveCount(1);
    await expect(said).toHaveText('1 of 4. Text.');
    await expect(page.getByRole('status').filter({ hasText: '1 of 4. Text.' })).toHaveCount(1);

    // F3 goes on from the field; the focus stays where it is.
    await press(page, 'F3');
    await expect(count).toHaveText('2 of 4');
    await expect(what).toBeFocused();
    await press(page, 'F3');
    // A result in a question is not text of the page itself: the question is marked.
    await expect(said).toHaveText('3 of 4. Question.');
    await expect(sheet.locator('.qe-find-in-cur')).toHaveCount(1);
    await press(page, 'F3');
    // A correct answer is found and named; it is not on the page, so it comes last.
    await expect(said).toHaveText('4 of 4. Correct answer.');
    await press(page, 'F3');
    await expect(said).toHaveText('Back at the first result. 1 of 4. Text.');
    await press(page, 'Control+Shift+g');
    await expect(said).toHaveText('On to the last result. 4 of 4. Correct answer.');
    await what.press('Enter');
    await expect(count).toHaveText('1 of 4');

    // A match over formatting is one result; Match case and Whole words narrow it.
    await what.fill('green');
    await expect(count).toHaveText('1 of 5');
    await expect(sheet.locator('.qe-find').first()).toHaveText(/gre|en/);
    await page.locator('[data-control-id="find.wholeWord"]').check();
    await what.fill('gre');
    await expect(count).toHaveText('No results');
    await expect(said).toHaveText('No results for “gre” in this question.');
    await expect(page.locator('[data-control-id="find.next"]')).toBeDisabled();
    await page.locator('[data-control-id="find.wholeWord"]').uncheck();

    // Text that lives in Properties: the picture is selected and the bar says where.
    await what.fill('sun');
    await expect(said).toHaveText('1 of 1. Description of the picture, in Properties.');
    await expect(what).toBeFocused();
    await expectNoAxeViolations(page, 'the page with Find open');

    // Esc: the bar and the marks go, the page has the focus.
    await what.fill('light');
    await expect(count).toHaveText('1 of 1');
    await press(page, 'Escape');
    await expect(bar).toBeHidden();
    await expect(sheet.locator('.qe-find')).toHaveCount(0);
    await expectFocusNotBody(page, 'Find closed');
    // WebKit shows the selection of the page a moment after the focus came back.
    await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('light');

    // F3 with the bar closed goes on with the same words.
    await press(page, 'F3');
    await expect(bar).toBeVisible();
    await expect(what).toHaveValue('light');
  });

  test('Replace and Replace all are one step back each, and a correct answer stays as it is', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    const what = page.locator('[data-control-id="find.what"]');
    const withField = page.locator('[data-control-id="find.with"]');
    const said = page.locator('[data-find-said]');
    const sheet = page.locator('.qe-sheet');

    await sheet.focus();
    await press(page, 'Control+Shift+h');
    await expect(withField).toBeVisible();
    await what.fill('leaf');
    await withField.fill('blade');
    await withField.press('Enter');
    await expect(said).toHaveText('Replaced. 1 of 3. Text.');
    await expect(sheet).toContainText('A blade looks green: the leaf sends');

    // On the correct answer Replace is off; Replace all leaves it and says so.
    await press(page, 'F3');
    await press(page, 'F3');
    await expect(said).toHaveText('3 of 3. Correct answer.');
    await expect(page.locator('[data-control-id="find.replace"]')).toBeDisabled();
    await page.locator('[data-control-id="find.replaceAll"]').click();
    await expect(said).toHaveText(
      '2 replaced. Ctrl+Z restores them. 1 not replaced: a correct answer stays as it is.',
    );
    // What the typing says a moment later never covers what the action said: a screen reader
    // user must hear the result of Replace all.
    await waitForIdle(page);
    await expect(said).toHaveText(/^2 replaced\./);
    await expect(sheet).toContainText('the blade sends green light back');
    await expect(page.locator('[data-find-count]')).toHaveText('1 of 1');

    // Ctrl+Z right away, with the focus still in the bar, takes Replace all back (as in Word).
    await expect(page.locator('[data-control-id="find.replaceAll"]')).toBeFocused();
    await press(page, 'Control+z');
    await expect(said).toHaveText('Undone: Replace all.');
    await expect(sheet).toContainText('A blade looks green: the leaf sends');
    await expect(page.locator('[data-find-count]')).toHaveText('1 of 3');
    await page.locator('[data-control-id="find.replaceAll"]').click();
    await expect(sheet).toContainText('the blade sends green light back');
    await expectNoAxeViolations(page, 'the page with Replace open');

    // One Ctrl+Z takes Replace all back, a second one the single Replace.
    await press(page, 'Escape');
    await sheet.focus();
    await press(page, 'Control+z');
    await expect(sheet).toContainText('A blade looks green: the leaf sends');
    await press(page, 'Control+z');
    await expect(sheet).toContainText('A leaf looks green: the leaf sends');

    // The item itself: the answer key is as it was.
    await press(page, 'Control+Shift+3');
    await expect(page.locator('[data-xml-view]')).toHaveValue(/<qti-value>leaf<\/qti-value>/);
  });

  test('Replace all keeps the answer marked correct after the item was made, also in Structure', async ({
    page,
  }) => {
    await openApp(page);
    await page.locator('[data-start-tile="item"]').click();
    await page.keyboard.type('Rivers of the Netherlands');
    await press(page, 'Enter');
    await page.keyboard.type('Which river is the longest in the Netherlands?');
    await insertChoice(page);
    const question = page.locator('.qe-sheet [data-qe-object="interaction"]').first();
    for (const [i, name] of ['The Rhine', 'The Meuse'].entries())
      await question.locator('input.qe-ix-text').nth(i).fill(name);
    const mark = question.getByRole('button', { name: /Mark correct, answer A/ });
    await mark.click();
    await expect(mark).toHaveAttribute('aria-pressed', 'true');

    const xml = page.locator('[data-xml-view]');
    const key = /<qti-correct-response>\s*<qti-value>ChoiceA<\/qti-value>/;
    const replaceAll = async (from: string, to: string) => {
      await press(page, 'Control+Shift+h');
      await page.locator('[data-control-id="find.what"]').fill(from);
      await page.locator('[data-control-id="find.with"]').fill(to);
      await page.locator('[data-control-id="find.replaceAll"]').click();
      await expect(page.locator('[data-find-said]')).toHaveText(/replaced/);
      await press(page, 'Escape');
    };
    await page.locator('#qe-doc-panel .qe-sheet p').first().click();
    await replaceAll('Netherlands', 'Lowlands');
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await press(page, 'Control+Shift+3');
    await expect(xml).toHaveValue(/in the Lowlands/i);
    await expect(xml).toHaveValue(key);

    await press(page, 'Control+Shift+2');
    await expect(page.getByRole('tree', { name: 'Item structure' })).toBeVisible();
    await replaceAll('Lowlands', 'delta');
    await press(page, 'Control+Shift+3');
    // Replace keeps the capital of the word it found.
    await expect(xml).toHaveValue(/in the Delta/);
    await expect(xml).toHaveValue(key);
    await press(page, 'Control+Shift+1');
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
  });

  test('Structure: rows with a result are marked, the current one is selected, and Replace works there', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    await press(page, 'Control+Shift+2');
    const tree = page.getByRole('tree', { name: 'Item structure' });
    await expect(tree).toBeVisible();
    const row = (name: RegExp) => tree.getByRole('treeitem', { name });
    const said = page.locator('[data-find-said]');

    await press(page, 'Control+f');
    const what = page.locator('[data-control-id="find.what"]');
    await expect(what).toBeFocused();
    await what.fill('Chlorophyll');
    // Item text holds it, and so does the question under it; the question is the current result.
    await expect(row(/^Item text.*Found$/)).toBeVisible();
    await expect(row(/^Question 2.*Found: this result$/)).toBeVisible();
    await expect(row(/^Question 2.*Found: this result$/)).toHaveAttribute('aria-selected', 'false');
    await expect(row(/^Variables.*Found/)).toHaveCount(0);
    await expect(page.locator('[data-find-count]')).toHaveText('1 of 1');

    // A result in the text of the item selects its row; the correct answers are found, not replaced.
    await what.fill('leaf');
    await expect(row(/^Item text.*Found/)).toBeVisible();
    await expect(row(/^Variables.*Found/)).toBeVisible();
    await page.locator('[data-control-id="find.showReplace"]').click();
    await page.locator('[data-control-id="find.with"]').fill('blade');
    await page.locator('[data-control-id="find.replaceAll"]').click();
    await expect(said).toHaveText(/^\d+ replaced\. Ctrl\+Z restores them\./);
    await press(page, 'Escape');
    await press(page, 'Control+Shift+1');
    await expect(page.locator('.qe-sheet')).toContainText('A blade looks green');
    await press(page, 'Control+Shift+3');
    await expect(page.locator('[data-xml-view]')).toHaveValue(
      /<qti-prompt>Which pigment makes a blade green\?<\/qti-prompt>/,
    );
    // The correct answers are found, not replaced.
    await expect(page.locator('[data-xml-view]')).toHaveValue(/<qti-value>leaf<\/qti-value>/);
  });

  test('Replace as Word does: capitals follow the word, the title counts, nothing left is no error, focus stays', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    const sheet = page.locator('.qe-sheet');
    await sheet.focus();
    await press(page, 'Control+Shift+h');
    const what = page.locator('[data-control-id="find.what"]');
    const count = page.locator('[data-find-count]');
    // One button opens the Replace line, another replaces: two names.
    await expect(page.getByRole('button', { name: 'Replace', exact: true })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Show Replace' })).toBeVisible();
    await what.fill('green');
    // The title of the question is a result too, and the place says where it is.
    await expect(count).toHaveText('1 of 5');
    await page.locator('[data-control-id="find.with"]').fill('blue');
    await page.locator('[data-control-id="find.replaceAll"]').click();
    await expect(page.locator('[data-find-said]')).toHaveText(/^5 replaced\./);
    // Nothing left is no error, and the focus is in the field, not on a button that went off.
    await expect(count).toHaveText('Nothing left to find');
    await expect(count).not.toHaveClass(/qe-find-none/);
    await expect(what).toBeFocused();
    await expect(sheet).toContainText('A leaf looks blue: the leaf sends blue light back');
    // "Green" in the title became "Blue", not "blue".
    await press(page, 'Escape');
    await press(page, 'Control+Shift+3');
    await expect(page.locator('[data-xml-view]')).toHaveValue(/title="Blue"/);
  });

  test('K9: Enter on a result in Properties opens the field, focuses it and selects the result', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    await page.locator('.qe-sheet').focus();
    await press(page, 'Control+f');
    const what = page.locator('[data-control-id="find.what"]');
    // Typing keeps the focus in the bar; Enter goes to the field.
    await what.fill('sun');
    await expect(page.locator('[data-find-said]')).toHaveText(
      '1 of 1. Description of the picture, in Properties.',
    );
    await expect(what).toBeFocused();
    await what.press('Enter');
    const field = page.locator('[data-control-id="page.image.description"]');
    await expect(field).toBeFocused();
    expect(
      await field.evaluate((el: HTMLInputElement) =>
        el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0),
      ),
    ).toBe('sun');
    // The title is a field of Properties too.
    await press(page, 'Control+f');
    await what.fill('Green');
    await expect(page.locator('[data-find-count]')).toHaveText('1 of 5');
    await what.press('Shift+Enter');
    await expect(page.locator('[data-find-said]')).toContainText('Title, in Properties');
    const title = page.locator('[data-control-id="item.title"]');
    await expect(title).toBeFocused();
    expect(
      await title.evaluate((el: HTMLInputElement) =>
        el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0),
      ),
    ).toBe('Green');
  });
});
