// "After a wrong answer, the student can try again" (ADR 0029 section 2c, ADR 0042 point 1): set in
// Item properties, written XSD-valid, and played in Try it: the feedback about the answer is that
// of the last attempt, and the question ends when it is right. info§2.2.2.3, info§7.19.1.
import { expect, test, type Page } from './fixtures';
import { expectXsdValid, insertChoice, newItem, openApp, press } from './helpers';

async function addFeedback(page: Page, when: string, text: string): Promise<void> {
  await page.getByRole('menuitem', { name: 'Item', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Feedback…' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /Under the question/ }).check();
  await dialog.locator('select').selectOption({ label: when });
  await dialog.getByRole('button', { name: 'Add feedback' }).click();
  await page.keyboard.type(text);
}

const margin = (page: Page) => page.getByRole('complementary', { name: 'What happened' });
const attempt = (page: Page, n: number) => margin(page).locator(`[data-attempt="${String(n)}"]`);
const player = (page: Page) => page.locator('.qe-player-host');
const choice = (page: Page, text: string) =>
  page.locator('.qe-player-host qti-simple-choice', { hasText: text });

test('try again: wrong, then right; only the last feedback shows and the question ends', async ({
  page,
}) => {
  test.slow();
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Which planet is red?');
  await press(page, 'Enter');
  await insertChoice(page);
  await page.keyboard.type('Venus');
  await press(page, 'Enter');
  await page.keyboard.type('Mars');
  await press(page, 'Control+Enter');
  await addFeedback(page, 'Question 1 is answered right', 'Right: Mars.');
  await addFeedback(page, 'Question 1 is wrong or not answered', 'Not right yet.');

  // Item properties: on, with the limit of 3 attempts.
  await page.getByRole('tab', { name: 'Item', exact: true }).click();
  const setting = page.getByRole('checkbox', {
    name: 'After a wrong answer, the student can try again',
  });
  await expect(setting).not.toBeChecked();
  await expect(page.getByRole('combobox', { name: 'Stop after' })).toBeDisabled();
  await setting.check();
  await expect(setting).toBeChecked();
  const limit = page.getByRole('combobox', { name: 'Stop after' });
  await expect(limit).toHaveValue('3');
  await expect(page.getByText('or after 3 attempts.')).toBeVisible();

  await press(page, 'Control+Shift+3');
  const xml = await page.locator('[data-xml-view]').inputValue();
  expect(xml).toContain('adaptive="true"');
  expect(xml).toContain('outcome-identifier="ATTEMPT_FEEDBACK"');
  expect(xml).toMatch(/<qti-set-outcome-value identifier="ATTEMPT_FEEDBACK">\s*<qti-null\/>/);
  expect(xml).toContain('<qti-variable identifier="numAttempts"/>');
  expectXsdValid(xml);
  await press(page, 'Control+Shift+1');

  await press(page, 'Control+F2');
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
  await choice(page, 'Venus').click();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(attempt(page, 1)).toContainText('Score: 0.');
  await expect(player(page).getByText('Not right yet.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit' })).toBeEnabled();
  await choice(page, 'Mars').click();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(attempt(page, 2)).toContainText('Score: 1.');
  await expect(player(page).getByText('Right: Mars.')).toBeVisible();
  await expect(player(page).getByText('Not right yet.')).toBeHidden();
  await expect(page.locator('[data-sitting-left]')).toHaveText(
    'The preview is over: the question is done.',
  );
  await expect(margin(page).getByText(/Players can differ/)).toHaveCount(0);

  // Off again: one answer finishes the question.
  await press(page, 'Escape');
  await page.getByRole('tab', { name: 'Item', exact: true }).click();
  await setting.uncheck();
  await press(page, 'Control+Shift+3');
  const off = await page.locator('[data-xml-view]').inputValue();
  expect(off).toContain('adaptive="false"');
  expect(off).not.toContain('ATTEMPT_FEEDBACK');
  expectXsdValid(off);
});
