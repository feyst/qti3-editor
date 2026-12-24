// Walkthrough 23 Dec: a test with a shared reading text for three questions, feedback per score
// band and instructions for the scorer (ADR 0046, 0050). Tries the test, exports it for delivery and
// opens the export again. With WALK_SHOTS=<dir> every step leaves a screenshot there.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press, runCommand } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const SHOTS = process.env['WALK_SHOTS'];
const BEES = '/Documents/Bees.zip';
const DELIVERY = '/Documents/Bees-delivery.zip';

test.describe.configure({ timeout: 240_000 });

const REF = `<qti-assessment-stimulus-ref identifier="bees" href="../stimuli/bees.xml" title="The life of a bee"/>`;
const choice = (id: string, title: string, q: string, right: string, wrong: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  ${REF}
  <qti-item-body><p>${q}</p><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">${right}</qti-simple-choice><qti-simple-choice identifier="B">${wrong}</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`);

const zip = (build: (p: cp.QtiPackage) => void): number[] => {
  const p = cp.createPackage({ identifier: 'PKG' });
  build(p);
  cp.finalizePackage(p, { prune: false });
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
};

async function open(page: Page, path: string, data: number[]): Promise<void> {
  await page.evaluate(
    ([p, d]) => {
      const h = window.__qti3;
      if (!h) throw new Error('no hooks');
      h.controller.disk.set(p, new Uint8Array(d));
      h.controller.nextPick(p);
    },
    [path, data] as const,
  );
  await runCommand(page, 'Open…');
}

let n = 0;
async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  n += 1;
  await page.screenshot({ path: join(SHOTS, `${String(n).padStart(2, '0')}-${name}.png`) });
}

function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-walk-')), name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

test('a teacher makes a test with a shared text, feedback per score band and a scorer rubric, tries it, exports it and opens the export', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await openApp(page);
  const outline = (kind: string, text: string) =>
    page.locator(`tr[data-kind="${kind}"]`).filter({ hasText: text });
  const tree = (name: string) => page.getByRole('treeitem', { name, exact: true });
  const bees = zip((p) => {
    cp.addStimulus(
      p,
      parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body><p>Bees live in a hive and make honey.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
      { path: 'stimuli/bees.xml' },
    );
    cp.addItem(
      p,
      choice('q1', 'Where do bees live', 'Where do bees live?', 'In a hive', 'In a nest'),
      {
        path: 'items/q1.xml',
      },
    );
    cp.addItem(p, choice('q2', 'What bees make', 'What do bees make?', 'Honey', 'Milk'), {
      path: 'items/q2.xml',
    });
    cp.addItem(
      p,
      choice('q3', 'Who is the queen', 'Who lays the eggs?', 'The queen', 'The drone'),
      {
        path: 'items/q3.xml',
      },
    );
  });
  await open(page, BEES, bees);
  await expect(tree('What bees make')).toBeVisible();
  await shot(page, 'package-open');

  await runCommand(page, 'New test');
  await page.getByRole('textbox', { name: 'Title' }).first().fill('Bees test');
  await page.getByRole('button', { name: /^Add items/ }).click();
  const dialog = page.getByRole('dialog');
  for (const t of ['Where do bees live', 'What bees make', 'Who is the queen'])
    await dialog.getByLabel(t).check();
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(outline('itemRef', 'What bees make')).toBeVisible();
  // K5: an item with a shared text shows a quiet sign with a tooltip
  await expect(page.locator('[data-row-stimulus]')).toHaveCount(3);
  await expect(page.locator('[data-row-stimulus]').first()).toHaveAttribute(
    'title',
    'Uses the shared text “The life of a bee”',
  );
  await shot(page, 'items-added');

  // The rubric for the teacher: instructions in the section, for scorers only
  await outline('section', 'Section A').click();
  await page.getByRole('button', { name: 'Add instructions', exact: true }).click();
  await shot(page, 'instructions-added');
  await press(page, 'Enter');
  await page.keyboard.type('Give one point for each right answer; half a point is not allowed.');
  await press(page, 'Escape');
  const panel = page.locator('[data-instructions-props]');
  await panel.getByRole('checkbox', { name: 'Scorers' }).check();
  await panel.getByRole('checkbox', { name: 'Students' }).uncheck();
  await shot(page, 'rubric-for-scorers');

  // Feedback per score band, at the end of the test
  await page.getByRole('tab', { name: 'Test score' }).click();
  for (const [percent, title, text] of [
    ['40', 'Almost there', 'Read the text about the hive again.'],
    ['80', 'Very good', 'You know your bees.'],
  ] as const) {
    await page.locator('[data-score-add-feedback]').click();
    const add = page.getByRole('dialog', { name: 'Add feedback' });
    if (title === 'Almost there') {
      // K6: the score is a sum, so the band is in points; one sentence and a button switch it
      await expect(add.locator('[data-feedback-percent]')).toBeVisible();
      await shot(page, 'add-feedback-in-points');
      await add.getByRole('button', { name: 'Use percentage' }).click();
    }
    await expect(add.locator('[data-feedback-percent]')).toHaveCount(0);
    await add.getByLabel('The score is at least, in percent').fill(percent);
    await add.getByRole('textbox', { name: 'Title (leave empty to show none)' }).fill(title);
    await add.getByRole('button', { name: 'Add feedback' }).click();
    await page.keyboard.type(text);
    await press(page, 'Escape');
  }
  await expect(page.getByRole('radio', { name: 'Percentage of the maximum' })).toBeChecked();
  // K7: the rows are sorted by threshold, and Add feedback… stays in view
  const titles = page.getByLabel(/^Title of feedback/);
  await expect(titles.nth(0)).toHaveValue('Very good');
  await expect(titles.nth(1)).toHaveValue('Almost there');
  await expect(page.locator('[data-score-add-feedback]')).toBeInViewport();
  await expect(page.locator('[data-test-sheet="score"] [data-feedback]')).toHaveCount(2);
  await shot(page, 'feedback-bands');
  await page.getByRole('tab', { name: 'Outline' }).click();

  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'No problems' })).toBeVisible();
  await shot(page, 'check');

  // Try the test: the shared text above each question; the scorer rubric is not shown to students
  await page.getByRole('button', { name: 'Preview' }).first().click();
  await expect(page.getByText(/Question 1 of 3/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Bees live in a hive and make honey.')).toBeVisible();
  await shot(page, 'try-the-test');
  await expect(page.locator('qti-assessment-item').getByText('half a point')).toHaveCount(0);
  await page.getByText('In a hive', { exact: true }).click();
  await page.getByRole('button', { name: 'Submit' }).click();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByText('Honey', { exact: true }).click();
  await page.getByRole('button', { name: 'Submit' }).click();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByText('The drone', { exact: true }).click();
  await page.getByRole('button', { name: 'Submit' }).click();
  await page.locator('[data-test-finish]').click();
  await page
    .getByRole('dialog', { name: 'Finish the test?' })
    .getByRole('button', { name: 'Finish test' })
    .click();
  await shot(page, 'try-the-test-ended');
  await expect(page.locator('[data-test-total]')).toHaveText('Score: 2 of 3 points.');
  await expect(page.locator('[data-try-outcomes]')).toContainText('66.67');
  await expect(page.getByText('Read the text about the hive again.').first()).toBeVisible();
  await page.getByRole('button', { name: 'Back to editing' }).click();

  // Export for delivery and open the export again
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, DELIVERY);
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
  await expect
    .poll(() => page.evaluate((p) => window.__qti3?.controller.disk.has(p), DELIVERY), {
      timeout: 30_000,
    })
    .toBe(true);
  await shot(page, 'exported');
  const bytes = await page.evaluate(
    (p) => [...(window.__qti3?.controller.disk.get(p) ?? [])],
    DELIVERY,
  );
  const files = new Map(
    unzipPackage(new Uint8Array(bytes)).files.map((f) => [
      f.path,
      new TextDecoder().decode(f.bytes),
    ]),
  );
  const t = [...files].find(([k]) => /(^|\/)new-test[^/]*\.xml$/.test(k))?.[1] ?? '';
  expect(t).toContain('view="scorer"');
  expect(t).not.toMatch(/view="[^"]*candidate[^"]*"/);
  expect((t.match(/<qti-test-feedback/g) ?? []).length).toBe(2);
  expect(files.has('stimuli/bees.xml')).toBe(true);
  expectXsdValid(files.get('imsmanifest.xml') ?? '', 'imsmanifest.xml');
  expectXsdValid(t, 'test.xml');

  await open(page, '/Documents/Bees-again.zip', bytes);
  await expect(tree('Bees test')).toBeVisible();
  await tree('Bees test').dblclick();
  await expect(outline('instructions', 'For: scorers')).toBeVisible();
  await page.getByRole('tab', { name: 'Test score' }).click();
  await expect(page.locator('[data-test-sheet="score"] [data-feedback]')).toHaveCount(2);
  await shot(page, 'export-reopened');
});
