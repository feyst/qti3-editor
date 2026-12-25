// Walkthrough 2026-12-24 (docs/team/walkthrough-adaptive-2026-12-24.md): an adaptive item with two
// hint buttons, a button that finishes the question with feedback after pressing, and a score.
// The item (adaptive-hints.xml, as the editor wrote it; building it is in
// packages/editor/test/interactions/endAttempt.test.ts) is opened and played in Try it (Citolab
// player, the engine in the margin).
// info§5.45 (end attempt), info§5.45.3 (count-attempt), info§2.2.2.3 (adaptive), ADR 0029 §2a/§2e.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { openApp, openItemXml, press, runCommand, sheet } from './helpers';

const ITEM = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'adaptive-hints.xml'),
  'utf8',
);
const margin = (page: Page) => page.getByRole('complementary', { name: 'What happened' });
const attempt = (page: Page, n: number) => margin(page).locator(`[data-attempt="${String(n)}"]`);
const player = (page: Page) => page.locator('.qe-player-host');
const button = (page: Page, n: number) =>
  page.locator('.qe-player-host qti-end-attempt-interaction').nth(n);

test('[info§5.45 | info§2.2.2.3] an adaptive item with hints: Scoring names the buttons, the finish button ends it in Try it', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(page, ITEM);
  // The blocks say what shows them, not "its own condition".
  await expect(
    sheet(page).getByText('Hint, shown after the student presses its button'),
  ).toHaveCount(2);
  await expect(
    sheet(page).getByText('Feedback, shown after the student presses the button'),
  ).toHaveCount(1);

  // The popover of a button fits in the window (WCAG 1.4.10) and says that a hint does not make a
  // wrong answer try again (K7). Properties of a button: one sentence, no scoring choice (K2).
  await sheet(page).locator('.qe-chip').first().click();
  const popover = page.locator('.qe-popover');
  await expect(popover).toContainText('Handing in an answer finishes the question');
  await expect(popover.getByRole('button', { name: 'Go to the hint' })).toBeInViewport();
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
