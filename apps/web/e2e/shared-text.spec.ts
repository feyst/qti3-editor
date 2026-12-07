// The package sheet (ADR 0050, from variant D "The sharing sheet"): the questions of a package as
// rows, the shared texts (info§4.3, info§7.6) and the companion materials (info§5.33) as columns.
// Ctrl+Shift+K opens it; Enter sets a material for the selected questions, Delete clears it, Ctrl+D
// makes it the same as above, Ctrl+Z undoes; a cell that differs from most says so. The saved items
// are XSD-valid in both validators of spec/tools.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PKG = '/Documents/Bees.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (n: number, extra = '') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  ${extra}
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>`);
const CALC = (kind: string) =>
  `<qti-companion-materials-info><qti-calculator><qti-calculator-type>${kind}</qti-calculator-type><qti-description>${kind[0]?.toUpperCase() ?? ''}${kind.slice(1)} calculator</qti-description></qti-calculator></qti-companion-materials-info>`;
const REF = `<qti-assessment-stimulus-ref identifier="bees" href="../stimuli/bees.xml" title="The life of a bee"/>`;

function packageBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-bees' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body><p>Bees live in a hive.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/bees.xml' },
  );
  cp.addItem(p, item(1, `${REF}${CALC('scientific')}`), { path: 'items/q1.xml' });
  cp.addItem(p, item(2, `${REF}${CALC('scientific')}`), { path: 'items/q2.xml' });
  cp.addItem(p, item(3, CALC('basic')), { path: 'items/q3.xml' });
  cp.addItem(p, item(4), { path: 'items/q4.xml' });
  const files = cp.toPackageData(p).data.files;
  return [...zipPackage(createPackageData(files))];
}

async function openPackage(page: Page): Promise<void> {
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [PKG, packageBytes()] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem').first()).toBeVisible();
}

const grid = (page: Page) =>
  page.getByRole('grid', { name: 'Questions, shared texts and materials' });
const cell = (page: Page, row: string, column: string) =>
  grid(page).locator(`tr[data-sheet-row="${row}"] td[data-column="${column}"]`);

async function savedItem(page: Page, file: string): Promise<string> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  expect(bytes).not.toBeNull();
  const found = unzipPackage(new Uint8Array(bytes ?? [])).files.find((f) => f.path === file);
  expect(found, file).toBeDefined();
  return new TextDecoder().decode(found?.bytes);
}

function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-shared-xsd-')), name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

test.describe('Package sheet', () => {
  test('shows who uses what, sets and copies materials per question, undoes and saves valid', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    await press(page, 'Control+Shift+K');
    await expect(grid(page)).toBeVisible();
    await expect(page.getByRole('tab', { name: /Package sheet/ })).toBeVisible();
    // The shared text: q1 and q2 show it; the foot counts 2 of 4.
    await expect(grid(page).locator('[data-foot="stimulus:stimuli/bees.xml"]')).toHaveText(
      '2 of 4',
    );
    await expect(cell(page, 'items/q1.xml', 'stimulus:stimuli/bees.xml')).toHaveText('✓shows it');
    await expect(cell(page, 'items/q3.xml', 'stimulus:stimuli/bees.xml')).toHaveText(
      'does not show it',
    );
    // Calculators: 2 × Scientific, 1 × Basic; Basic and none differ from most.
    const calc = 'material:calculator';
    await expect(grid(page).locator(`[data-foot="${calc}"]`)).toHaveText(
      '2 × Scientific, 1 × Basic',
    );
    await expect(cell(page, 'items/q3.xml', calc)).toContainText('differs');
    await expect(cell(page, 'items/q1.xml', 'stimulus:stimuli/bees.xml')).toBeFocused();
    await expectNoAxeViolations(page, 'package sheet, light');

    // Ctrl+D on q3: the same calculator as q2 above.
    await cell(page, 'items/q3.xml', calc).click();
    await expect(cell(page, 'items/q3.xml', calc)).toBeFocused();
    await press(page, 'Control+d');
    await expect(cell(page, 'items/q3.xml', calc)).toHaveText('Scientific');
    await expect(page.getByRole('status').filter({ hasText: 'made the same' })).toBeAttached();
    // Shift+Down takes q4 along; Enter sets a calculator for both, in a dialog.
    await press(page, 'Shift+ArrowDown');
    await expect(grid(page).locator('tr[aria-selected="true"]')).toHaveCount(2);
    await press(page, 'Enter');
    const dialog = page.getByRole('dialog', { name: 'Calculator for 2 questions' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('radio', { name: 'Different — keep each' })).toBeChecked();
    await expect(dialog.getByRole('button', { name: 'Set for 2 questions' })).toBeDisabled();
    await expectNoAxeViolations(page, 'materials dialog, light');
    await dialog.getByRole('radio', { name: 'Graphing' }).check();
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(cell(page, 'items/q4.xml', calc)).toHaveText(/Graphing/);
    await expect(grid(page).locator(`[data-foot="${calc}"]`)).toHaveText(
      '2 × Scientific, 2 × Graphing',
    );
    await expect(grid(page).locator('td[tabindex="0"]')).toBeFocused();
    // Delete clears; Ctrl+Z brings it back.
    await press(page, 'Delete');
    await expect(cell(page, 'items/q4.xml', calc)).toHaveText('—None');
    await press(page, 'Control+z');
    await expect(cell(page, 'items/q4.xml', calc)).toHaveText(/Graphing/);

    // A ruler for q1 (metric) through the dialog, then saved.
    await cell(page, 'items/q1.xml', 'material:rule').click();
    await press(page, 'Enter');
    await page.getByRole('dialog').getByRole('radio', { name: 'Metric' }).check();
    await press(page, 'Enter');
    await expect(cell(page, 'items/q1.xml', 'material:rule')).toHaveText(/Metric/);

    // Space shows the shared text in q4 too; the foot counts 3 of 4.
    const bees = 'stimulus:stimuli/bees.xml';
    await cell(page, 'items/q4.xml', bees).click();
    await press(page, 'Space');
    await expect(cell(page, 'items/q4.xml', bees)).toHaveText('✓shows it');
    await expect(grid(page).locator(`[data-foot="${bees}"]`)).toHaveText('3 of 4');
    await expect(
      page.getByRole('status').filter({ hasText: 'now shown in 1 question' }),
    ).toBeAttached();

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const q4 = await savedItem(page, 'items/q4.xml');
    expect(q4).toContain('<qti-calculator-type>graphing</qti-calculator-type>');
    expectXsdValid(q4, 'q4.xml');
    const q1 = await savedItem(page, 'items/q1.xml');
    expect(q1).toContain('<qti-rule-system-si>');
    expectXsdValid(q1, 'q1.xml');
    const q4linked = await savedItem(page, 'items/q4.xml');
    expect(q4linked).toContain('href="../stimuli/bees.xml"');
    const manifest = await savedItem(page, 'imsmanifest.xml');
    const q4res =
      /<resource [^>]*href="items\/q4\.xml"[\s\S]*?<\/resource>/.exec(manifest)?.[0] ?? '';
    expect(q4res).toContain('<dependency');
  });

  test('does not change a question that is open in a tab', async ({ page }) => {
    await openPackage(page);
    await page.getByRole('treeitem', { name: 'Q3' }).focus();
    await press(page, 'Enter');
    await press(page, 'Control+Shift+K');
    await cell(page, 'items/q3.xml', 'material:calculator').click();
    await press(page, 'Delete');
    await expect(
      page.getByRole('status').filter({ hasText: 'Question 3 is open in a tab' }),
    ).toBeAttached();
    await expect(cell(page, 'items/q3.xml', 'material:calculator')).toContainText('Basic');
  });

  for (const scheme of ['dark', 'forced'] as const) {
    test(`axe is clean in ${scheme === 'dark' ? 'dark' : 'forced colours'}`, async ({ page }) => {
      await page.emulateMedia(
        scheme === 'dark' ? { colorScheme: 'dark' } : { forcedColors: 'active' },
      );
      await openPackage(page);
      await press(page, 'Control+Shift+K');
      await cell(page, 'items/q3.xml', 'material:calculator').click();
      await press(page, 'Shift+ArrowDown');
      await expectNoAxeViolations(page, `package sheet ${scheme}`);
      await press(page, 'Enter');
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectNoAxeViolations(page, `materials dialog ${scheme}`);
    });
  }
});
