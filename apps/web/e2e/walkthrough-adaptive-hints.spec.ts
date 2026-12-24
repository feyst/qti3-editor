// Walkthrough 2026-12-24 (docs/team/walkthrough-adaptive-2026-12-24.md): an adaptive item with two
// hint buttons, a button that finishes the question with feedback after pressing, and a score.
// Built as a teacher does, then played in Try it (Citolab player, the engine in the margin).
// info§5.45 (end attempt), info§5.45.3 (count-attempt), info§2.2.2.3 (adaptive), ADR 0029 §2a/§2e.
import { expect, test, type Page } from './fixtures';
import {
  expectXsdValid,
  insertChoice,
  newItem,
  openApp,
  press,
  runCommand,
  sheet,
} from './helpers';

const popover = (page: Page) => page.locator('.qe-popover');
const margin = (page: Page) => page.getByRole('complementary', { name: 'What happened' });
const attempt = (page: Page, n: number) => margin(page).locator(`[data-attempt="${String(n)}"]`);
const player = (page: Page) => page.locator('.qe-player-host');
const button = (page: Page, n: number) =>
  page.locator('.qe-player-host qti-end-attempt-interaction').nth(n);

async function newParagraph(page: Page, text: string): Promise<void> {
  await sheet(page).focus();
  await press(page, 'Control+End');
  await press(page, 'Enter');
  await page.keyboard.type(text);
}

async function hint(page: Page, lead: string, title: string, text: string): Promise<void> {
  await newParagraph(page, lead);
  await runCommand(page, 'Hint button');
  await popover(page).getByRole('textbox', { name: 'Text on the button' }).fill(title);
  await press(page, 'Tab');
  // The popover fits in the window, also low on the page (WCAG 1.4.10).
  // A hint does not make a wrong answer try again: the popover says so (K7).
  await expect(popover(page)).toContainText('Handing in an answer finishes the question');
  const go = popover(page).getByRole('button', { name: 'Go to the hint' });
  await expect(go).toBeInViewport();
  await go.click();
  await page.keyboard.type(text);
}

async function build(page: Page): Promise<string> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Which gas do plants take in?');
  await press(page, 'Enter');
  await insertChoice(page);
  await page.keyboard.type('Oxygen');
  await press(page, 'Enter');
  await page.keyboard.type('Carbon dioxide');
  await press(page, 'Control+Enter');
  await hint(page, 'Stuck? ', 'Hint 1', 'Think of what you breathe out.');
  await hint(page, 'Still stuck? ', 'Hint 2', 'Its formula is CO2.');
  await newParagraph(page, 'Give up? ');
  await runCommand(page, 'Hint button');
  await popover(page).getByRole('textbox', { name: 'Text on the button' }).fill('Show the answer');
  await press(page, 'Tab');
  await popover(page)
    .getByRole('combobox', { name: 'What the button does' })
    .selectOption('finish');
  // The setting of the item says what it does for this button (K5).
  await expect(
    popover(page).getByText('Students can answer again until they press this button'),
  ).toBeVisible();
  await popover(page).getByRole('button', { name: 'Add feedback after pressing' }).click();
  await page.keyboard.type('The answer is carbon dioxide.');
  await press(page, 'Control+Shift+3');
  const xml = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return xml;
}

test('[info§4.1#Root_AssessmentItem] an adaptive item with hints: built, exported XSD-valid, played in Try it', async ({
  page,
}) => {
  test.slow();
  const xml = await build(page);
  // The blocks say what shows them, not "its own condition".
  await expect(
    sheet(page).getByText('Hint, shown after the student presses its button'),
  ).toHaveCount(2);
  await expect(
    sheet(page).getByText('Feedback, shown after the student presses the button'),
  ).toHaveCount(1);
  expect(xml).toContain('count-attempt="true" response-identifier="HINTREQUEST_3"');
  expectXsdValid(xml);

  // Properties of a button: one sentence, no scoring choice (K2).
  await sheet(page).locator('.qe-chip').first().click();
  await press(page, 'Escape');
  await expect(page.locator('[data-end-attempt-no-score]')).toContainText(
    'A button gives no points',
  );
  await expect(page.getByRole('combobox', { name: 'Scoring' })).toHaveCount(0);

  // Scoring: one question; the buttons give no points and are named under it (K1), and the
  // Maximum column is visible as a whole at 1280 px (K6).
  await runCommand(page, 'Scoring');
  await expect(page.locator('[data-scoring-question]')).toHaveCount(1);
  await expect(page.locator('[data-scoring-buttons]')).toContainText(
    'The buttons “Hint 1”, “Hint 2”, “Show the answer” give no points',
  );
  const maximum = page
    .locator('[data-scoring-points]')
    .getByRole('columnheader', { name: 'Maximum', exact: true });
  await expect(maximum).toBeInViewport({ ratio: 1 });
  await expect(page.locator('[data-try-buttons]')).toContainText('Pressed “Hint 1”');
  await page.getByRole('button', { name: 'Go to the page' }).click();

  await press(page, 'Control+F2');
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
  // A hint button in the player ends an attempt that does not count; the engine shows the hint too.
  await button(page, 0).click();
  await expect(attempt(page, 1)).toContainText('This did not count as an attempt.');
  // In words, not XML names (K3).
  await expect(attempt(page, 1)).toContainText('Answered: Button “Hint 1” pressed.');
  await expect(attempt(page, 1)).toContainText('“Think of what you breathe out.” shows.');
  await expect(player(page).getByText('Think of what you breathe out.')).toBeVisible();
  // The right answer: only this submission, without the earlier press; both players say done.
  await page.locator('.qe-player-host qti-simple-choice', { hasText: 'Carbon dioxide' }).click();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(attempt(page, 2)).toContainText('Answered: Question 1 = Carbon dioxide.');
  await expect(attempt(page, 2)).not.toContainText('pressed');
  await expect(attempt(page, 2)).toContainText('Score: 1.');
  await expect(margin(page).getByText(/Players can differ/)).toHaveCount(0);

  // The finish button ends the question at once, with its feedback.
  await page.getByRole('button', { name: 'Start again' }).click();
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
  await button(page, 2).click();
  await expect(attempt(page, 1)).toContainText('“The answer is carbon dioxide.” shows.');
  await expect(attempt(page, 1)).not.toContainText('did not count');
  await expect(player(page).getByText('The answer is carbon dioxide.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit' })).toBeDisabled();
  // An adaptive item has no number of attempts (K4).
  await expect(page.locator('[data-sitting-left]')).toHaveText(
    'The preview is over: the question is done.',
  );
  await expect(margin(page).getByText(/Players can differ/)).toHaveCount(0);
});
