import { expect, test } from './fixtures';
import { waitForIdle } from './idle';
import { expectFocusNotBody, expectNoAxeViolations, openApp, openItemXml, press } from './helpers';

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

test('a teacher finds a word, goes to a field of Properties and replaces the word', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(page, ITEM);
  const bar = page.getByRole('dialog', { name: 'Find' });
  const what = page.locator('[data-control-id="find.what"]');
  const count = page.locator('[data-find-count]');
  const said = page.locator('[data-find-said]');
  const sheet = page.locator('.qe-sheet');

  await test.step('Ctrl+F finds while typing and says the place', async () => {
    await sheet.focus();
    await press(page, 'Control+f');
    await expect(bar).toBeVisible();
    await expect(what).toBeFocused();
    await what.fill('leaf');
    await expect(count).toHaveText('1 of 4');
    await expect(sheet.locator('.qe-find')).toHaveCount(2);
    await expect(sheet.locator('.qe-find-cur')).toHaveCount(1);
    await expect(page.getByRole('status').filter({ hasText: '1 of 4. Text.' })).toHaveCount(1);
  });

  await test.step('F3 and Ctrl+Shift+G walk the results and wrap', async () => {
    await press(page, 'F3', 'F3');
    await expect(what).toBeFocused();
    await expect(said).toHaveText('3 of 4. Question.');
    await expect(sheet.locator('.qe-find-in-cur')).toHaveCount(1);
    await press(page, 'F3', 'F3');
    await expect(said).toHaveText('Back at the first result. 1 of 4. Text.');
    await press(page, 'Control+Shift+g');
    await expect(said).toHaveText('On to the last result. 4 of 4. Correct answer.');
  });

  await test.step('K9: Enter on a result in Properties focuses the field and selects it', async () => {
    await what.fill('sun');
    await expect(said).toHaveText('1 of 1. Description of the picture, in Properties.');
    await expect(what).toBeFocused();
    await what.press('Enter');
    const field = page.locator('[data-control-id="page.image.description"]');
    await expect(field).toBeFocused();
    await expect
      .poll(
        async () =>
          await field.evaluate((el: HTMLInputElement) =>
            el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0),
          ),
      )
      .toBe('sun');
    await press(page, 'Control+f');
    await expectNoAxeViolations(page, 'the page with Find open');
    await press(page, 'Escape');
    await expect(bar).toBeHidden();
    await expect(sheet.locator('.qe-find')).toHaveCount(0);
    await expectFocusNotBody(page, 'Find closed');
  });

  const replaceAll = page.locator('[data-control-id="find.replaceAll"]');
  await test.step('Replace and Replace all; a correct answer stays', async () => {
    await sheet.focus();
    await press(page, 'Control+Shift+h');
    const withField = page.locator('[data-control-id="find.with"]');
    await what.fill('leaf');
    await withField.fill('blade');
    await withField.press('Enter');
    await expect(said).toHaveText('Replaced. 1 of 3. Text.');
    await replaceAll.click();
    await expect(said).toHaveText(
      '2 replaced. Ctrl+Z restores them. 1 not replaced: a correct answer stays as it is.',
    );
    // What the typing says a moment later never covers what the action said.
    await waitForIdle(page);
    await expect(said).toHaveText(/^2 replaced\./);
    // Nothing left to replace takes no focus away: it stays on the button or goes to the field.
    await expectFocusNotBody(page, 'after Replace all');
    await expect(sheet).toContainText('the blade sends green light back');
  });

  await test.step('Replace all and Replace are one step back each', async () => {
    await expect(replaceAll).toBeFocused();
    await press(page, 'Control+z');
    await expect(said).toHaveText('Undone: Replace all.');
    await expect(sheet).toContainText('A blade looks green: the leaf sends');
    await press(page, 'Escape');
    await sheet.focus();
    await press(page, 'Control+z');
    await expect(sheet).toContainText('A leaf looks green: the leaf sends');
  });
});
