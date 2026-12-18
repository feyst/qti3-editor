import { expect, test } from './fixtures';
import { expectFocusNotBody, insertChoice, newItem, openApp, press, runCommand } from './helpers';

async function xml(page: import('./fixtures').Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

test('two questions get the standard response processing and score up to 2 (ADR 0029)', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.getByRole('button', { name: 'Mark correct, answer A' }).first().click();
  // One question: the standard template.
  expect(await xml(page)).toContain('rptemplates/match_correct.xml');

  // Back to the page, after the first question, and a second one.
  await page.locator('.qe-sheet').focus();
  await press(page, 'Control+End');
  await insertChoice2(page);
  await page.getByRole('button', { name: 'Mark correct, answer B' }).nth(1).click();
  await expectFocusNotBody(page, 'second question marked');

  const text = await xml(page);
  expect(text).not.toContain('rptemplates/match_correct.xml');
  expect(text.match(/<qti-response-condition>/g)).toHaveLength(2);
  expect(text).toContain('RESPONSE_2');
  expect(text).toMatch(/identifier="MAXSCORE"/);
  expect(text).toMatch(/normal-maximum="2"/);

  // Try it on the first question scores the whole item with only this question answered: 1 of 2.
  await page.locator('.qe-ix-row input').first().focus();
  await press(page, 'Control+Shift+F2');
  await page.getByRole('button', { name: 'Fill in the correct answer' }).click();
  await page.getByRole('button', { name: 'Submit' }).last().click();
  await expect(page.locator('[data-try="result"]')).toContainText(
    'Item score with only this question answered: 1 of 2',
  );
  await press(page, 'Escape');
  await expectFocusNotBody(page, 'back from Try it');
});

/** Inserts a second multiple choice question (Alt+Q) and waits for two frames. */
async function insertChoice2(page: import('./fixtures').Page): Promise<void> {
  await runCommand(page, 'Multiple choice', /Insert › Question › Multiple choice/, true);
  await expect(page.locator('.qe-sheet [data-qe-object="interaction"]')).toHaveCount(2);
}
