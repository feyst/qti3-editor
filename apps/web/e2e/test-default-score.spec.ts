// A new test counts from the start (ADR 0046, addendum 2026-12-12; doorloop punten geven): its
// test score is the sum of the item scores, so the preview of the test gives a total for three questions
// without a visit to the Test score sheet. The saved test is valid in both validators of
// spec/tools (info§5.152 outcome processing, info§5.157 qti-sum, qti-test-variables).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PKG = '/Documents/Three questions.zip';

/**
 * A multiple choice question, right or wrong, worth 1 point (template match_correct). Question 3
 * has no title: it is named by its prompt (documentTitle.ts, woordenlijst rule 4).
 */
const item = (n: number) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q${String(n)}" title="${n === 3 ? '' : `Question ${String(n)}`}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Pick the right answer, number ${String(n)}</qti-prompt>
      <qti-simple-choice identifier="A">Right</qti-simple-choice>
      <qti-simple-choice identifier="B">Wrong</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;

async function openPackage(page: Page): Promise<void> {
  const files = [textFile('imsmanifest.xml', '<manifest/>')];
  for (const n of [1, 2, 3]) files.push(textFile(`items/q${String(n)}.xml`, item(n)));
  const bytes = zipPackage(createPackageData(files));
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data as number[]));
      hooks.controller.nextPick(path);
    },
    [PKG, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem', { name: 'Items 3' })).toBeVisible();
}

/** A row of the Outcomes table of the preview, by its name in teacher words (woordenlijst rule 3). */
const outcome = (page: Page, name: string) =>
  page
    .locator('[data-try-outcomes]')
    .getByRole('row', { name: new RegExp(`^${name} `) })
    .getByRole('cell');

test('a new test sums the item scores: Try the test gives a total for three questions', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openPackage(page);
  await page.getByRole('tab', { name: 'Start' }).click();
  await page.locator('[data-start-tile="test"]').focus();
  await press(page, 'Enter');
  const grid = page.getByRole('treegrid', { name: 'Test outline' });
  await expect(grid).toBeVisible();
  await grid.locator('tr[data-kind="section"]').filter({ hasText: 'Section A' }).click();
  await page.getByRole('button', { name: 'Add items…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add items' });
  for (const name of [/Question 1/, /Question 2/, /Pick the right answer, number 3/])
    await dialog.getByRole('checkbox', { name }).check();
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog).toBeHidden();
  await expect(grid.locator('tr[data-kind="itemRef"]')).toHaveCount(3);
  // The untitled question is named by its first line, not by its identifier.
  await expect(grid.locator('tr[data-kind="itemRef"]').nth(2)).toContainText(
    'Pick the right answer, number 3',
  );

  // Test score: Sum is already chosen; there is no "no score yet".
  await page.getByRole('tab', { name: 'Test score' }).click();
  const sheet = page.locator('[data-test-sheet="score"]');
  await expect(sheet.getByRole('radio', { name: 'Sum of the item scores' })).toBeChecked();
  await expect(sheet).not.toContainText('The test has no score yet');
  await expect(sheet.locator('[data-score-max]')).toHaveText('3');
  await expect(sheet.locator('[data-score-item="q3"]')).toContainText(
    'Pick the right answer, number 3',
  );

  // Preview (Ctrl+F2, ADR 0052 aanvulling 2026-12-19): the test in the player, question by
  // question; the editor's own session follows and both give the same score.
  await press(page, 'Control+F2');
  const where = page.locator('[data-test-where]');
  await expect(where).toContainText('Question 1 of 3');
  const player = page.locator('[data-test-player]');
  // Student needs (ADR 0052 aanvulling, point 6): below the question what it offers for them and
  // what the voice reads; the player goes on where it was.
  const gets = page.getByRole('region', { name: 'What this student gets' });
  await expect(gets).toHaveCount(0);
  // Student needs are under More settings (walkthrough Try the test, K4).
  await page.locator('[data-test-preview-more] > summary').click();
  await page.locator('[data-test-preview-settings] [data-sitting-preset="screenReader"]').check();
  await expect(gets.locator('[data-simulated-blocks] > li').first()).toContainText(
    'Pick the right answer, number 1',
  );
  await expect(gets.locator('[data-voice-reads]')).toBeVisible();
  await expect(where).toContainText('Question 1 of 3');
  await expectNoAxeViolations(page, 'preview of a test with student needs');
  await player.locator('qti-simple-choice[identifier="A"]').first().click();
  await page.locator('[data-test-submit]').click();
  await expect(page.locator('[data-happened-item="q1"]')).toContainText('Question 1: 1 of 1 point');
  await expect(page.locator('[data-happened-item="q1"]')).not.toContainText('Players can differ');
  await page.locator('[data-test-next]').click();
  await expect(where).toContainText('Question 2 of 3');
  await player.locator('qti-simple-choice[identifier="B"]').first().click();
  await page.locator('[data-test-submit]').click();
  await expect(page.locator('[data-happened-item="q2"]')).toContainText('Question 2: 0 of 1 point');
  // Ending before the last question asks first, and says what is still open.
  await expect(page.locator('[data-test-finish]')).toHaveText('End the test');
  await page.locator('[data-test-finish]').click();
  const confirm = page.getByRole('dialog', { name: 'Finish the test?' });
  await expect(confirm).toContainText('1 question has no answer yet.');
  await confirm.getByRole('button', { name: 'Finish test' }).click();
  await expect(page.locator('[data-test-ended]')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'The test is over.' })).toBeFocused();
  // The result says the total in one sentence and lists each question, before the table; the one
  // not handed in too (walkthrough Try the test, H4).
  await expect(page.locator('[data-test-total]')).toHaveText('Score: 1 of 3 points.');
  await expect(page.locator('[data-test-end-questions] li')).toHaveText([
    /^Question 1: 1 of 1 point$/,
    /^Question 2: 0 of 1 point$/,
    /^Pick the right answer, number 3: not handed in$/,
  ]);
  // This editor and Citolab side by side: 1 point each. The maximum is where they differ:
  // Citolab 9.6.2 has no qti-outcome-maximum (citolab-issues.md, issue 12), so its outcome
  // processing stops there and the margin says so, in teacher words (walkthrough Try the test, H3).
  await expect(outcome(page, 'Score')).toHaveText([/^1(\.0)?$/, /^1(\.0)?$/]);
  await expect(page.locator('[data-test-ended] [data-outcome="SCORE"]')).not.toHaveAttribute(
    'data-differs',
  );
  await expect(page.locator('[data-test-ended] [data-outcome="MAXSCORE"]')).toContainText(
    'Players can differ',
  );
  // In teacher words (walkthrough Try the test, H3); the XML name only with Show QTI names
  // (walkthrough shared text, K11).
  await expect(page.locator('[data-what-happened]')).toContainText(
    'The Citolab player cannot work out all results of this test: it does not know every rule that works them out.',
  );
  await expect(page.locator('[data-what-happened]')).not.toContainText('qti-outcome-maximum');

  // Start again: the focus goes to the first question, not to the button that was pressed.
  await page.locator('[data-start-again]').click();
  await expect(page.locator('[data-test-where]')).toContainText('Question 1 of 3');
  await expect(page.locator('[data-test-where]')).toBeFocused();
  await page.locator('[data-test-finish]').click();
  await page
    .getByRole('dialog', { name: 'Finish the test?' })
    .getByRole('button', { name: 'Finish test' })
    .click();
  await expect(page.locator('[data-test-ended]')).toBeVisible();

  // Run to the end in Preview settings, all right: the total is 3 of 3; all wrong: 0.
  const settings = page.locator('[data-test-preview-settings]');
  await settings.getByRole('combobox', { name: 'Answers' }).selectOption({ label: 'All right' });
  await settings.getByRole('button', { name: 'Run to the end' }).click();
  await expect(outcome(page, 'Score')).toHaveText('3');
  await expect(outcome(page, 'Maximum points')).toHaveText('3');
  await settings.getByRole('combobox', { name: 'Answers' }).selectOption({ label: 'All wrong' });
  await settings.getByRole('button', { name: 'Run to the end' }).click();
  await expect(outcome(page, 'Score')).toHaveText('0');
  // Nothing answered: each question was shown, not answered (doorloop punten geven 4.6).
  await settings
    .getByRole('combobox', { name: 'Answers' })
    .selectOption({ label: 'Nothing answered' });
  await settings.getByRole('button', { name: 'Run to the end' }).click();
  await expect(page.locator('[data-try-items] li')).toHaveText([
    /· shown, not answered$/,
    /· shown, not answered$/,
    /· shown, not answered$/,
  ]);
  await page.locator('[data-back-to-editing]').click();

  // Saved: the rules of the sum are in the test, valid in both validators.
  await press(page, 'Control+s');
  if (await page.getByRole('dialog').isVisible()) {
    await page.evaluate((path) => {
      window.__qti3?.controller.nextPick(path);
    }, PKG);
    await press(page, 'Enter');
  }
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  const saved = unzipPackage(new Uint8Array(bytes ?? [])).files.find((f) =>
    new TextDecoder().decode(f.bytes).includes('<qti-assessment-test'),
  );
  const xml = new TextDecoder().decode(saved?.bytes);
  expect(xml).toContain('<qti-test-variables variable-identifier="SCORE"/>');
  const file = join(mkdtempSync(join(tmpdir(), 'qe-default-score-')), 'new-test.xml');
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
});
