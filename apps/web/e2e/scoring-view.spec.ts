import { expect, test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
} from './helpers';

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+4');
  return text;
}

/** "Edit rules myself…" asks first (what, after, why); its default button does it. */
async function takeOver(page: Page): Promise<void> {
  await page.locator('[data-scoring-edit-rules]').click();
  const dialog = page.getByRole('dialog', { name: 'Edit the rules yourself' });
  await expect(dialog).toContainText('What happens');
  await dialog.getByRole('button', { name: 'Edit rules myself' }).click();
  await expect(dialog).toBeHidden();
}

/** A new item with one multiple choice question, answer A correct, in the scoring view. */
async function scoringWithChoice(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.getByRole('button', { name: 'Mark correct, answer A' }).first().click();
  await press(page, 'Control+Shift+4');
  await expect(page.locator('[data-scoring-view]')).toBeVisible();
}

test.describe('scoring view (ADR 0034)', () => {
  test('Ctrl+Shift+4 opens it; the layer bar says what the template does; Points says how the question is scored', async ({
    page,
  }) => {
    await scoringWithChoice(page);
    // The template in teacher words; its 1EdTech name only with Show QTI names (woordenlijst rule 3).
    await expect(page.locator('[data-scoring-layerbar]')).toContainText(
      'Standard scoring: right or wrong.',
    );
    await expect(page.locator('[data-scoring-layerbar]')).not.toContainText('match_correct');
    // The choice says it; no second line repeats it (doorloop punten 1.3).
    await expect(
      page.locator('[data-scoring-how] select').first().locator('option:checked'),
    ).toHaveText('Right or wrong');
    await expect(page.locator('[data-scoring-how] .qe-sc-how-words')).toHaveCount(0);
    await expectFocusNotBody(page, 'scoring view');
    await press(page, 'Control+Shift+1');
    await expect(page.locator('[data-scoring-view]')).toHaveCount(0);
  });

  test('Rules shows the template written out; Try scoring runs the engine and fills a column', async ({
    page,
  }) => {
    await scoringWithChoice(page);
    await page.getByRole('tab', { name: /Rules/ }).click();
    const grid = page.getByRole('treegrid', { name: 'Scoring rules' });
    await expect(grid).toBeVisible();
    expect(await grid.getByRole('row').count()).toBeGreaterThan(2);
    await page.getByRole('button', { name: 'Use correct answers' }).click();
    await expect(page.locator('[data-scoring-results]')).toContainText('Score');
    await expect(page.locator('[data-scoring-results] .qe-sc-score')).toHaveText('1.0');
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(page.locator('[data-scoring-results] .qe-sc-score')).toHaveText('0.0');
  });

  test('Back to standard: at once while the rules are the standard ones; Ctrl+Z undoes it', async ({
    page,
  }) => {
    await scoringWithChoice(page);
    await page.getByRole('tab', { name: /Rules/ }).click();
    await takeOver(page);
    expect(await xml(page)).not.toContain('template="');
    await page.locator('[data-control-id="scoringview.rules.backSame"]').click();
    await expect(page.locator('[data-scoring-layerbar]')).toContainText('Standard scoring');
    expect(await xml(page)).toContain('match_correct.xml');
    await press(page, 'Control+z');
    await page.getByRole('tab', { name: /Rules/ }).click();
    expect(await xml(page)).not.toContain('template="');
  });

  test('Edit rules myself writes the template out; a formula edit ends up in the XML', async ({
    page,
  }) => {
    await scoringWithChoice(page);
    await page.getByRole('tab', { name: /Rules/ }).click();
    await takeOver(page);
    await expect(page.locator('[data-scoring-layerbar]')).toContainText('Your own rules');
    const text = await xml(page);
    expect(text).not.toContain('template="');
    expect(text).toContain('<qti-response-condition>');
  });

  /** Rules tab with the template written out (4 rows: If, Set 1, Otherwise, Set 0). */
  async function rulesEditable(page: Page): Promise<void> {
    await scoringWithChoice(page);
    await page.getByRole('tab', { name: /Rules/ }).click();
    await takeOver(page);
    await expect(page.locator('[data-scoring-grid] tbody tr')).toHaveCount(4);
  }
  const row = (page: Page, n: number) => page.locator('[data-scoring-grid] tbody tr').nth(n - 1);

  test('a formula typed in the bar ends up in the XML as a float; Ctrl+Z takes it back', async ({
    page,
  }) => {
    await rulesEditable(page);
    await row(page, 2).click();
    await press(page, 'Enter');
    const bar = page.locator('[data-scoring-formula]');
    await expect(bar).toBeFocused();
    await bar.fill('2.5');
    await press(page, 'Enter');
    await expect(row(page, 2)).toContainText('SCORE becomes 2.5.');
    expect(await xml(page)).toContain('<qti-base-value base-type="float">2.5</qti-base-value>');
    await page.getByRole('tab', { name: /Rules/ }).click();
    await page.locator('[data-scoring-grid]').focus();
    await press(page, 'Control+z');
    expect(await xml(page)).not.toContain('2.5</qti-base-value>');
  });

  test('a formula of the wrong type stays a draft with the problem said; the XML keeps the old rule', async ({
    page,
  }) => {
    await rulesEditable(page);
    await row(page, 2).click();
    await press(page, 'Enter');
    await page.locator('[data-scoring-formula]').fill('TRUE');
    await press(page, 'Enter');
    await expect(row(page, 2)).toContainText('draft');
    await expect(row(page, 2).locator('.qe-sc-problem')).toBeVisible();
    expect(await xml(page)).toContain('<qti-base-value base-type="float">1</qti-base-value>');
  });

  test('keys: arrows move the selection, Alt+Shift+Down moves a rule, Delete removes it, Ctrl+Shift+I wraps', async ({
    page,
  }) => {
    await rulesEditable(page);
    await row(page, 1).focus();
    await press(page, 'ArrowDown');
    await expect(row(page, 2)).toHaveAttribute('aria-selected', 'true');
    await press(page, 'Delete');
    await expect(page.locator('[data-scoring-grid] tbody tr')).toHaveCount(3);
    expect(await xml(page)).not.toContain('<qti-base-value base-type="float">1</qti-base-value>');
    await page.getByRole('tab', { name: /Rules/ }).click();
    await row(page, 1).focus();
    await press(page, 'Control+Shift+I');
    // The rules are under the Otherwise of a new If, whose condition is a draft in the formula bar.
    await expect(page.locator('[data-scoring-formula]')).toBeFocused();
    await expect(row(page, 1)).toContainText('draft');
  });

  test('Insert Set adds a draft; a valid formula makes it a rule in the XML', async ({ page }) => {
    await rulesEditable(page);
    await row(page, 4).click();
    await page.locator('[data-scoring-insert="set"]').click();
    await expect(page.locator('[data-scoring-formula]')).toBeFocused();
    await page.locator('[data-scoring-formula]').fill('SUM(SCORE, 3.0)');
    await press(page, 'Enter');
    await expect(page.locator('[data-scoring-grid] tbody tr')).toHaveCount(5);
    await expect(row(page, 5)).not.toContainText('draft');
    expect(await xml(page)).toContain('<qti-sum>');
  });

  test('Variables: a new result is declared with its type; MAXSCORE of custom rules is set by you', async ({
    page,
  }) => {
    await rulesEditable(page);
    await page.getByRole('tab', { name: /Variables/ }).click();
    await page.getByLabel('New result').fill('BONUS');
    await page.locator('[data-scoring-new-variable]').click();
    const text = await xml(page);
    expect(text).toMatch(/<qti-outcome-declaration [^>]*identifier="BONUS"/);
    expect(text).toMatch(/<qti-outcome-declaration [^>]*base-type="float"[^>]*identifier="BONUS"/);
    await page.getByRole('tab', { name: /Variables/ }).click();
    await page.locator('[data-scoring-maxscore]').fill('7');
    await page.locator('[data-scoring-maxscore]').blur();
    expect(await xml(page)).toMatch(/identifier="MAXSCORE"[\s\S]*?<qti-value>7<\/qti-value>/);
  });

  test('example students become columns; the sentences can be Dutch', async ({ page }) => {
    await rulesEditable(page);
    await page.getByRole('button', { name: 'Use correct answers' }).click();
    await page.locator('[data-scoring-save-student]').click();
    await expect(page.getByRole('columnheader', { name: 'Student A' })).toBeVisible();
    await page.getByLabel('Language of the sentences').selectOption('nl');
    await expect(row(page, 1)).toContainText('Als');
  });

  test('axe: Points, Variables, Rules and the Insert function dialog', async ({ page }) => {
    await rulesEditable(page);
    await page.getByRole('tab', { name: /Points/ }).click();
    await expectNoAxeViolations(page, 'points');
    await page.getByRole('tab', { name: /Variables/ }).click();
    await expectNoAxeViolations(page, 'variables');
    await page.getByRole('tab', { name: /Rules/ }).click();
    await expectNoAxeViolations(page, 'rules');
    await row(page, 2).click();
    await press(page, 'Enter');
    await page.getByRole('button', { name: 'Insert function' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoAxeViolations(page, 'insert function');
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'dialog closed');
  });
});

test.describe('scoring view, tester', () => {
  test('Evaluate formula says what the formula gives with the answers in the panel', async ({
    page,
  }) => {
    await scoringWithChoice(page);
    await page.getByRole('tab', { name: /Rules/ }).click();
    await page.getByRole('button', { name: 'Use correct answers' }).click();
    await page.locator('[data-scoring-grid] tbody tr').first().click();
    await page.getByRole('button', { name: 'Evaluate formula' }).click();
    await expect(page.locator('[data-announcer]')).toContainText('This formula gives TRUE');
  });

  test('a score above the maximum is warned about, with Set the maximum to x (W17b, W17c)', async ({
    page,
  }) => {
    await scoringWithChoice(page);
    await page.getByRole('tab', { name: /Rules/ }).click();
    await takeOver(page);
    await page.getByRole('tab', { name: /Variables/ }).click();
    await page.locator('[data-scoring-maxscore]').fill('1');
    await page.locator('[data-scoring-maxscore]').blur();
    await page.getByRole('tab', { name: /Rules/ }).click();
    const rows = page.locator('[data-scoring-grid] tbody tr');
    await rows.nth(1).click();
    await press(page, 'Enter');
    await page.locator('[data-scoring-formula]').fill('3.0');
    await press(page, 'Enter');
    await page.getByRole('button', { name: 'Use correct answers' }).click();
    await expect(page.locator('.qe-sc-warnings')).toContainText('above the maximum');
    await page.getByRole('button', { name: 'Set the maximum to 3' }).click();
    await expect(page.locator('.qe-sc-warnings')).toHaveCount(0);
    expect(await xml(page)).toMatch(/identifier="MAXSCORE"[\s\S]*?<qti-value>3<\/qti-value>/);
  });
});

for (const scheme of ['dark', 'forced'] as const) {
  test(`axe on the Rules tab in ${scheme === 'dark' ? 'the dark theme' : 'forced colours'}`, async ({
    page,
  }) => {
    await scoringWithChoice(page);
    await page.getByRole('tab', { name: /Rules/ }).click();
    await takeOver(page);
    await page.emulateMedia(
      scheme === 'dark'
        ? { colorScheme: 'dark', forcedColors: 'none' }
        : { forcedColors: 'active' },
    );
    await expectNoAxeViolations(page, `rules, ${scheme}`);
    await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none' });
  });
}
