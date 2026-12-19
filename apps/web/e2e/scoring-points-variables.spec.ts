import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, insertChoice, newItem, openApp, press } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

/** The item as the XML view shows it; back to the scoring view after. */
async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+4');
  await expect(page.locator('[data-scoring-view]')).toBeVisible();
  return text;
}

/** Both validators of spec/tools. A folder of its own: other runs may empty test-results meanwhile. */
function expectXsdValid(text: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-scoring-')), 'item.xml');
  writeFileSync(file, text);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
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

test.describe('Points sheet of the scoring view (ADR 0034, scoring.md section 3)', () => {
  // Both XSD validators run in each test; WebKit is slow besides.
  test.slow();
  test('points of a right answer: written as the standard form, one step of Ctrl+Z, kept on the page', async ({
    page,
  }) => {
    await scoringWithChoice(page);
    const points = page.getByRole('textbox', { name: 'Points for Question 1' });
    await expect(points).toHaveValue('1');
    await points.fill('2');
    await press(page, 'Enter');
    await expect(page.locator('[data-scoring-row-highest="RESPONSE"]')).toHaveText('2');
    await expect(page.locator('[data-scoring-highest]')).toHaveText('2');
    // ADR 0029 section 2: n other than 1 is no template; MAXSCORE 2 (ADR 0029 section 3).
    const written = await xml(page);
    expect(written).not.toContain('match_correct.xml');
    expect(written).toContain('<qti-base-value base-type="float">2</qti-base-value>');
    expectXsdValid(written);
    await press(page, 'Control+z');
    await expect(points).toHaveValue('1');
    expect(await xml(page)).toContain('match_correct.xml');
    await press(page, 'Control+y');
    await expect(points).toHaveValue('2');
    // The page keeps the same setting: its scoring is written from it (Properties of the question).
    await press(page, 'Control+Shift+1');
    await press(page, 'Control+Shift+3');
    expect(await page.locator('[data-xml-view]').inputValue()).toContain(
      '<qti-base-value base-type="float">2</qti-base-value>',
    );
  });

  test('who scores: Scored by a person writes external-scored on SCORE; the sheet passes axe', async ({
    page,
  }) => {
    await scoringWithChoice(page);
    await page
      .getByRole('combobox', { name: 'How points are given for Question 1' })
      .selectOption({ label: 'Scored by a person' });
    await expect(page.locator('[data-scoring-how] select option:checked')).toHaveText(
      'Scored by a person',
    );
    await expect(page.locator('[data-scoring-how] .qe-sc-how-words')).toHaveCount(0);
    const written = await xml(page);
    // info§4.5.10 external-scored; one question: on SCORE itself, no response processing.
    expect(written).toMatch(/<qti-outcome-declaration[^>]*external-scored="human"/);
    expect(written).not.toContain('<qti-response-processing');
    expectXsdValid(written);
    await expectNoAxeViolations(page, 'Points sheet, scored by a person');
  });
});

test.describe('Variables of the scoring view (scoring.md section 4)', () => {
  // Both XSD validators run in each test; WebKit is slow besides.
  test.slow();

  test('Add a grade…: GRADE with its conversion table and the lookup after the score (info§5.87)', async ({
    page,
  }) => {
    await scoringWithChoice(page);
    await page.getByRole('tab', { name: /Variables/ }).click();
    await page.getByRole('button', { name: 'Add a grade…' }).click();
    const table = page.getByRole('table', { name: 'Conversion table of GRADE' });
    await expect(table).toBeVisible();
    await expect(table.getByRole('textbox', { name: 'Result, row 1' })).toHaveValue('10');
    await expect(page.getByRole('button', { name: 'Add a grade…' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    const written = await xml(page);
    expect(written).toMatch(
      /<qti-lookup-outcome-value identifier="GRADE">\s*<qti-variable identifier="SCORE"\/>\s*<\/qti-lookup-outcome-value>/,
    );
    expect(written).toMatch(/<qti-interpolation-table[^>]*default-value="1"/);
    expectXsdValid(written);
    // Try scoring: the right answer gives grade 10.
    await page.getByRole('tab', { name: /Rules/ }).click();
    await page.getByRole('button', { name: 'Use correct answers' }).click();
    await expect(page.locator('[data-scoring-results]')).toContainText('GRADE');
  });

  test('[asi-3.0.1] a conversion table and the fields of a record are written XSD-valid; the sheet passes axe', async ({
    page,
  }) => {
    await scoringWithChoice(page);
    await page.getByRole('tab', { name: /Variables/ }).click();
    const toolbar = page.getByRole('toolbar', { name: 'Variables' });
    await page.getByLabel('New result').fill('LEVEL');
    await page.locator('[data-scoring-new-variable]').click();
    await page.getByRole('button', { name: 'Add a conversion table' }).click();
    await page.getByRole('button', { name: 'Add row' }).click();
    await page.getByRole('textbox', { name: 'From, row 1' }).fill('5');
    await press(page, 'Enter');
    await page.getByRole('checkbox', { name: 'The number itself counts, row 1' }).uncheck();
    await expectNoAxeViolations(page, 'Variables, a conversion table');

    await page.getByLabel('New result').fill('INFO');
    await toolbar.getByLabel('How many values').selectOption('record');
    await page.locator('[data-scoring-new-variable]').click();
    await page.getByRole('button', { name: 'Add field' }).click();
    await page.getByRole('textbox', { name: 'Value, row 1' }).fill('x');
    await press(page, 'Enter');
    await expectNoAxeViolations(page, 'Variables, the fields of a record');

    const written = await xml(page);
    expect(written).toMatch(/<qti-interpolation-table-entry [^>]*include-boundary="false"/);
    expect(written).toMatch(/<qti-value [^>]*field-identifier="field1"[^>]*>x<\/qti-value>/);
    expectXsdValid(written);
  });
});

test.describe('meanings in Variables (scoring.md section 4; info§5.35.1 interpretation)', () => {
  test.slow();

  test('the meaning of the correct answer is written and stays when the key changes on the page', async ({
    page,
  }) => {
    await scoringWithChoice(page);
    await page.getByRole('tab', { name: /Variables/ }).click();
    await page
      .locator('[data-scoring-vars]')
      .getByRole('button', { name: 'RESPONSE', exact: true })
      .click();
    const meaning = page.getByRole('textbox', { name: 'Meaning of the correct answer' });
    await meaning.fill('The first one');
    await press(page, 'Enter');
    await expect(meaning).toBeFocused();
    let written = await xml(page);
    expect(written).toMatch(/<qti-correct-response interpretation="The first one">/);
    expectXsdValid(written);
    // On the page, B becomes the right answer instead: the meaning stays with the key.
    await press(page, 'Control+Shift+1');
    await expect(page.locator('[data-scoring-view]')).toBeHidden();
    await page.getByRole('button', { name: 'Mark correct, answer B' }).first().click();
    await page
      .getByRole('group', { name: 'More than one correct answer' })
      .getByRole('button', { name: 'No, replace the correct answer' })
      .click();
    await press(page, 'Control+Shift+4');
    await expect(page.locator('[data-scoring-view]')).toBeVisible();
    written = await xml(page);
    expect(written).toMatch(
      /<qti-correct-response interpretation="The first one">\s*<qti-value>ChoiceB<\/qti-value>/,
    );
    expectXsdValid(written);
  });
});

test.describe('Fill in the value (ADR 0054 section 1; info§5.151.4, §5.151.5)', () => {
  test.slow();

  test('a template value: In formulas writes math-variable, XSD-valid; the block passes axe', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Work out ');
    await press(page, 'Control+F9');
    await page.locator('[data-control-id="template.value.name"]').fill('n');
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await press(page, 'Control+Shift+4');
    await expect(page.locator('[data-scoring-view]')).toBeVisible();
    await page.getByRole('tab', { name: /Variables/ }).click();
    await page
      .locator('[data-scoring-vars]')
      .getByRole('button', { name: 'n', exact: true })
      .click();
    await page.locator('[data-scoring-fill] summary').click();
    await expect(page.locator('[data-scoring-uses="mathVariable"]')).toHaveText(
      'No equation on the page has n.',
    );
    await page.getByRole('checkbox', { name: 'In equations' }).check();
    await expectNoAxeViolations(page, 'Variables, Fill in the value');
    const written = await xml(page);
    expect(written).toMatch(/<qti-template-declaration [^>]*math-variable="true"/);
    expect(written).not.toContain('param-variable');
    expectXsdValid(written);
  });
});
