// Doorloop samenhang 2026-12-12: a teacher looked for points per answer on a multiple choice
// question and did not find them. They were designed (kaart.md section 2, scoring.md section 3,
// ADR 0034) but not built: Points only offered who scores. Now Properties of the question has
// "Points per answer…", which opens Scoring › Points on that question, where "How points are given"
// offers Points per answer: a qti-mapping with a qti-map-entry per answer (info§5.88, info§7.21).
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  return text;
}

async function choiceQuestion(page: Page): Promise<void> {
  await openApp(page);
  await page.getByRole('button', { name: 'Multiple choice' }).click();
  await page.keyboard.type('Which number is prime?');
  for (const answer of ['7', '8', '9']) {
    await page.keyboard.press('Enter');
    await page.keyboard.type(answer);
  }
  await page.getByRole('button', { name: 'Mark correct, answer A' }).click();
}

test('points per answer of a multiple choice question: from Properties to the table, in the XML', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await choiceQuestion(page);
  // Properties of the question: the way in.
  const scoring = page.getByRole('button', { name: /^Correct answer and points/ });
  if ((await scoring.getAttribute('aria-expanded')) !== 'true') await scoring.click();
  const open = page.locator('[data-control-id="scoring.perAnswer"]');
  await expect(open).toHaveText('Points per answer…');
  await open.click();
  await expect(page.locator('[data-scoring-view]')).toBeVisible();
  const how = page.locator('[data-scoring-how="RESPONSE"] select');
  await expect(how).toBeFocused();
  await how.selectOption({ label: 'Points per answer' });

  // One field per answer, the key keeps its point.
  const table = page.getByRole('table', { name: 'Points per answer of Question 1' });
  await expect(table).toBeVisible();
  const fields = table.locator('[data-control-id="scoringview.points.answer"]');
  await expect(fields).toHaveCount(3);
  await expect(fields.nth(0)).toHaveValue('1');
  await expect(fields.nth(1)).toHaveValue('0');
  await fields.nth(1).fill('0.5');
  await fields.nth(1).press('Enter');
  await fields.nth(2).fill('-1');
  await fields.nth(2).press('Enter');
  await expect(page.locator('[data-scoring-row-highest="RESPONSE"]')).toHaveText('1');
  // A negative answer can take the score below 0 (nothing stops it): the table says how low.
  await expect(page.locator('[data-scoring-lowest]')).toHaveText('Lowest possible score: \u22121');
  await expectNoAxeViolations(page, 'points per answer');

  const written = await xml(page);
  expect(written).toMatch(/<qti-mapping default-value="0">/);
  expect(written).toMatch(/<qti-map-entry map-key="[^"]+" mapped-value="1"\/>/);
  expect(written).toMatch(/<qti-map-entry map-key="[^"]+" mapped-value="0.5"\/>/);
  expect(written).toMatch(/<qti-map-entry map-key="[^"]+" mapped-value="-1"\/>/);
  expect(written).toContain('rptemplates/map_response.xml');

  // Back on the page, Properties says so; the single points field is gone.
  await press(page, 'Control+Shift+1');
  await page.getByRole('textbox', { name: 'Answer A' }).click();
  const section = page.getByRole('button', { name: /^Correct answer and points/ });
  if ((await section.getAttribute('aria-expanded')) !== 'true') await section.click();
  await expect(page.getByText('Each answer has its own points.')).toBeVisible();
  await expect(page.locator('[data-control-id="scoring.autoPoints"]')).toHaveCount(0);
});

test('the search finds Points per answer and lands on the Points sheet', async ({ page }) => {
  await choiceQuestion(page);
  await press(page, 'Alt+q');
  await page.keyboard.type('points per answer');
  await page
    .getByRole('option', { name: /Points per answer.*Scoring/ })
    .first()
    .click();
  await expect(page.locator('[data-scoring-view]')).toBeVisible();
  await expect(page.getByRole('tab', { name: /Points/, selected: true })).toBeVisible();
  await expect(page.locator('[data-scoring-how="RESPONSE"] select')).toBeFocused();
});
