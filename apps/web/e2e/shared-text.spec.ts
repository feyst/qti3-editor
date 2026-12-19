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

function packageBytes(missing = false): number[] {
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
  // q5 points to a file that is not there (other capitals): STIM-01.
  if (missing)
    cp.addItem(p, item(5, REF.replace('bees.xml', 'Bees.xml')), { path: 'items/q5.xml' });
  const files = cp.toPackageData(p).data.files;
  return [...zipPackage(createPackageData(files))];
}

async function openPackage(page: Page, missing = false): Promise<void> {
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [PKG, packageBytes(missing)] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem').first()).toBeVisible();
}

const grid = (page: Page) => page.getByRole('grid', { name: 'Items, shared texts and tools' });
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

test.describe('Shared texts and tools', () => {
  test('shows who uses what, sets and copies materials per question, undoes and saves valid', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await press(page, 'Control+Shift+K');
    await expect(grid(page)).toBeVisible();
    await expect(page.getByRole('tab', { name: /Shared texts and tools/ })).toBeVisible();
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
    const dialog = page.getByRole('dialog', { name: 'Calculator for 2 items' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('radio', { name: 'Different — keep each' })).toBeChecked();
    await expect(dialog.getByRole('button', { name: 'Set for 2 items' })).toBeDisabled();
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
      page.getByRole('status').filter({ hasText: 'now shown in 1 item' }),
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

  test('changes a question that is open in a tab, as one step of that tab (walkthrough B1)', async ({
    page,
  }) => {
    await openPackage(page);
    await page.getByRole('treeitem', { name: 'Question 3' }).focus();
    await press(page, 'Enter');
    await press(page, 'Control+Shift+K');
    await cell(page, 'items/q3.xml', 'material:calculator').click();
    await press(page, 'Delete');
    await expect(cell(page, 'items/q3.xml', 'material:calculator')).not.toContainText('Basic');
    // Ctrl+Z in the tab of the question brings the calculator back.
    await page.getByRole('tab', { name: /Question 3/ }).click();
    await press(page, 'Control+z');
    await press(page, 'Control+Shift+K');
    await expect(cell(page, 'items/q3.xml', 'material:calculator')).toContainText('Basic');
  });

  test('dialogs: use in other items, repair a missing text, materials for a selection', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page, true);
    await press(page, 'Control+Shift+K');
    const bees = 'stimulus:stimuli/bees.xml';
    const gone = 'stimulus:stimuli/Bees.xml';
    await expect(grid(page).locator(`[data-foot="${bees}"]`)).toHaveText('2 of 5');

    // Enter on a shared text: Use in other items, the selected row ticked to start with.
    await cell(page, 'items/q3.xml', bees).click();
    await press(page, 'Enter');
    const use = page.getByRole('dialog', { name: 'Use “The life of a bee” in other items' });
    await expect(use).toBeVisible();
    await expect(use.getByRole('checkbox', { name: /Question 3/ })).toBeChecked();
    await expect(use.getByRole('checkbox', { name: /Question 4/ })).not.toBeChecked();
    await expect(use.getByRole('checkbox', { name: /Question 1/ })).toHaveCount(0);
    await use.getByRole('checkbox', { name: /Question 4/ }).check();
    await expectNoAxeViolations(page, 'use in other items, light');
    await use.getByRole('button', { name: 'Use it in 2 items' }).click();
    await expect(use).toBeHidden();
    await expect(grid(page).locator(`[data-foot="${bees}"]`)).toHaveText('4 of 5');
    await expect(
      page.getByRole('status').filter({ hasText: 'is now used by 4 items' }),
    ).toBeAttached();
    await expect(grid(page).locator('td[tabindex="0"]')).toBeFocused();

    // Enter on the red column (STIM-01): point to the text that looks like it; PKG-03 follows.
    await cell(page, 'items/q5.xml', gone).click();
    await press(page, 'Enter');
    const missing = page.getByRole('dialog', { name: 'Missing shared text' });
    await expect(missing).toBeVisible();
    const point = missing.getByRole('radio', { name: /Point to “The life of a bee”/ });
    await expect(point).toBeChecked();
    await expect(missing).toContainText('looks like it');
    await expectNoAxeViolations(page, 'missing shared text, light');
    await press(page, 'Enter');
    await expect(missing).toBeHidden();
    await expect(grid(page).locator(`[data-foot="${gone}"]`)).toHaveCount(0);
    await expect(grid(page).locator(`[data-foot="${bees}"]`)).toHaveText('5 of 5');
    // Ctrl+Z brings the broken reference back, Ctrl+Y repairs it again.
    await press(page, 'Control+z');
    await expect(grid(page).locator(`[data-foot="${gone}"]`)).toHaveText('1 of 5');
    await press(page, 'Control+y');
    await expect(grid(page).locator(`[data-foot="${bees}"]`)).toHaveText('5 of 5');

    // Materials for q1–q3: the calculator differs; Make the same gives q3 what most have.
    const calc = 'material:calculator';
    await cell(page, 'items/q1.xml', calc).click();
    await press(page, 'Shift+ArrowDown');
    await press(page, 'Shift+ArrowDown');
    await page.getByRole('button', { name: 'Tools for 3 items…' }).click();
    const mats = page.getByRole('dialog', { name: 'Tools for 3 items' });
    await expect(mats).toBeVisible();
    await expect(mats.getByRole('combobox', { name: 'Calculator' })).toHaveValue(/different/);
    await expect(mats.getByRole('button', { name: 'Apply to 3 items' })).toBeDisabled();
    await expectNoAxeViolations(page, 'materials for 3 items, light');
    await mats.getByRole('button', { name: /Make the same for Question 3/ }).click();
    await expect(mats.getByRole('combobox', { name: 'Calculator' })).toHaveValue('scientific');
    await mats.getByRole('combobox', { name: 'Ruler' }).selectOption('si');
    await mats.getByRole('button', { name: 'Apply to 3 items' }).click();
    await expect(mats).toBeHidden();
    await expect(cell(page, 'items/q3.xml', calc)).toHaveText('Scientific');
    await expect(grid(page).locator('[data-foot="material:rule"]')).toHaveText('3 × Metric');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const q3 = await savedItem(page, 'items/q3.xml');
    expect(q3).toContain('<qti-calculator-type>scientific</qti-calculator-type>');
    expect(q3).toContain('href="../stimuli/bees.xml"');
    expectXsdValid(q3, 'q3.xml');
    const q5 = await savedItem(page, 'items/q5.xml');
    expect(q5).toContain('href="../stimuli/bees.xml"');
    expectXsdValid(q5, 'q5.xml');
    const manifest = await savedItem(page, 'imsmanifest.xml');
    const q5res =
      /<resource [^>]*href="items\/q5\.xml"[\s\S]*?<\/resource>/.exec(manifest)?.[0] ?? '';
    expect(q5res).toContain('<dependency');
  });

  test('the shared text above the question: step in, the warning, change it in all items', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await page.getByRole('treeitem', { name: 'Question 1' }).focus();
    await press(page, 'Enter');
    const head = page.locator('[data-shared-head="bees"]');
    await expect(head).toHaveAccessibleName('Shared text · The life of a bee · used by 2 items');
    await expect(head).toContainText('Bees live in a hive.');
    await expect(head).toContainText('The player decides where it shows.');
    await expectNoAxeViolations(page, 'shared text head, light');
    // Enter steps in: the text is editable, the question inert.
    await head.focus();
    await press(page, 'Enter');
    const text = head.locator('[contenteditable="true"]');
    await expect(text).toBeFocused();
    await expect(page.locator('article.qe-page')).toHaveAttribute('inert', '');
    await expect(head).toContainText('used by: q1, q2');
    // The first key asks first (ADR 0050 beslispunt 1); Enter changes it in all questions.
    await press(page, 'End');
    await press(page, 'x');
    const warn = page.getByRole('dialog', { name: 'Change the text for all items?' });
    await expect(warn).toBeVisible();
    await expect(warn).toContainText('It is used by 2 items: q1, q2.');
    await expectNoAxeViolations(page, 'shared text warning, light');
    await press(page, 'Enter');
    await expect(warn).toBeHidden();
    await expect(text).toBeFocused();
    await page.keyboard.type(' They make honey.');
    // Esc selects the block, Esc again goes back to the question.
    await press(page, 'Escape');
    await press(page, 'Escape');
    await expect(head).toBeFocused();
    await expect(page.locator('article.qe-page')).not.toHaveAttribute('inert');
    await expect(head).toContainText('Bees live in a hive. They make honey.');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const bees = await savedItem(page, 'stimuli/bees.xml');
    expect(bees).toContain('<p>Bees live in a hive. They make honey.</p>');
    expectXsdValid(bees, 'bees.xml');

    // q2 shows the new text; the same text does not ask again in this session.
    await page.getByRole('treeitem', { name: 'Question 2' }).focus();
    await press(page, 'Enter');
    const head2 = page.locator('[data-shared-head="bees"]');
    await expect(head2).toContainText('They make honey.');
  });

  test('the text typed in the head is one step of the question: Ctrl+Z puts it back, Ctrl+Y again (ADR 0062 G6)', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await page.getByRole('treeitem', { name: 'Question 1' }).focus();
    await press(page, 'Enter');
    const head = page.locator('[data-shared-head="bees"]');
    await head.focus();
    await press(page, 'Enter');
    await press(page, 'End');
    await press(page, 'x');
    await page
      .getByRole('dialog', { name: 'Change the text for all items?' })
      .getByRole('button', { name: /^Change it in all/ })
      .click();
    await expect(head.locator('[contenteditable="true"]')).toBeFocused();
    await page.keyboard.type(' They make honey.');
    await press(page, 'Escape');
    await press(page, 'Escape');
    await expect(head).toContainText('Bees live in a hive. They make honey.');

    const editor = page.getByRole('document', { name: 'Item text', exact: true });
    await editor.focus();
    await press(page, 'Control+z');
    await expect(head).not.toContainText('They make honey.');
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    expect(await savedItem(page, 'stimuli/bees.xml')).not.toContain('They make honey.');

    await editor.focus();
    await press(page, 'Control+y');
    await expect(head).toContainText('Bees live in a hive. They make honey.');
  });

  test('Ctrl+Z after Only in this item: the copy goes and the question shows the shared text again (ADR 0062 G6)', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await page.getByRole('treeitem', { name: 'Question 2' }).focus();
    await press(page, 'Enter');
    const head = page.locator('[data-shared-head="bees"]');
    await head.focus();
    await press(page, 'Enter');
    await press(page, 'End');
    await press(page, 'x');
    const warn = page.getByRole('dialog', { name: 'Change the text for all items?' });
    await warn.getByRole('button', { name: 'Only in this item: make a copy' }).click();
    await expect(warn).toBeHidden();
    await page.keyboard.type(' Only for q2.');
    await press(page, 'Escape');
    await press(page, 'Escape');
    await expect(head).toHaveAccessibleName('Shared text · The life of a bee · only this item');

    // Two steps: the text typed in the copy, then the copy itself.
    const editor = page.getByRole('document', { name: 'Item text', exact: true });
    await editor.focus();
    await press(page, 'Control+z');
    await expect(head).not.toContainText('Only for q2.');
    await press(page, 'Control+z');
    await expect(head).toHaveAccessibleName('Shared text · The life of a bee · used by 2 items');
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const q2 = await savedItem(page, 'items/q2.xml');
    expect(q2).toContain('href="../stimuli/bees.xml"');
    expect(q2).not.toContain('bees-copy.xml');
    expect(await savedItem(page, 'imsmanifest.xml')).not.toContain('bees-copy.xml');
  });

  test('Ctrl+Z leaves a file alone that is open in another tab, and says so (ADR 0062 §2c, G9 rule)', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await page.getByRole('treeitem', { name: 'Question 2' }).focus();
    await press(page, 'Enter');
    const head = page.locator('[data-shared-head="bees"]');
    await head.focus();
    await press(page, 'Enter');
    await press(page, 'End');
    await press(page, 'x');
    const warn = page.getByRole('dialog', { name: 'Change the text for all items?' });
    await warn.getByRole('button', { name: 'Only in this item: make a copy' }).click();
    await expect(warn).toBeHidden();
    await page.keyboard.type(' Only for q2.');
    await press(page, 'Escape');
    await press(page, 'Escape');
    await expect(head).toHaveAccessibleName('Shared text · The life of a bee · only this item');

    // The copy open in a tab of its own.
    await page.locator('[data-row-id="item:stimuli/bees-copy.xml"]').focus();
    await press(page, 'Enter');
    const copy = page.locator('[data-shared-text-view] .ProseMirror');
    await expect(copy).toContainText('Only for q2.');

    // Back in the question, Ctrl+Z takes back the step, but not the file under the open tab.
    await page.getByRole('tab', { name: /Question 2/ }).click();
    const editor = page.getByRole('document', { name: 'Item text', exact: true });
    await editor.focus();
    await press(page, 'Control+z');
    await expect(page.locator('[data-announcer]')).toHaveText(
      /is open in a tab, and this step would change it\. Close the tab first/,
    );
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    expect(await savedItem(page, 'stimuli/bees-copy.xml')).toContain('Only for q2.');
  });

  test('the shared text above the question: only in this item, make a copy', async ({ page }) => {
    test.setTimeout(240_000);
    await openPackage(page);
    await page.getByRole('treeitem', { name: 'Question 2' }).focus();
    await press(page, 'Enter');
    const head = page.locator('[data-shared-head="bees"]');
    await head.focus();
    await press(page, 'Enter');
    const text = head.locator('[contenteditable="true"]');
    await expect(text).toBeFocused();
    await press(page, 'End');
    await press(page, 'x');
    const warn = page.getByRole('dialog', { name: 'Change the text for all items?' });
    await warn.getByRole('button', { name: 'Only in this item: make a copy' }).click();
    await expect(warn).toBeHidden();
    await expect(
      page.getByRole('status').filter({ hasText: 'This item now has its own copy' }),
    ).toBeAttached();
    await expect(text).toBeFocused();
    await page.keyboard.type(' Only for q2.');
    await press(page, 'Escape');
    await press(page, 'Escape');
    await expect(head).toHaveAccessibleName('Shared text · The life of a bee · only this item');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const q2 = await savedItem(page, 'items/q2.xml');
    expect(q2).toContain('href="../stimuli/bees-copy.xml"');
    expectXsdValid(q2, 'q2.xml');
    const copy = await savedItem(page, 'stimuli/bees-copy.xml');
    expect(copy).toContain('Bees live in a hive. Only for q2.');
    expectXsdValid(copy, 'bees-copy.xml');
    expect(await savedItem(page, 'stimuli/bees.xml')).not.toContain('Only for q2');
    const manifest = await savedItem(page, 'imsmanifest.xml');
    expect(manifest).toContain('href="stimuli/bees-copy.xml"');
  });

  for (const scheme of ['dark', 'forced'] as const) {
    test(`axe is clean in ${scheme === 'dark' ? 'dark' : 'forced colours'}`, async ({ page }) => {
      test.setTimeout(120_000);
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
      await press(page, 'Escape');
      // The shared text above a question, read and being edited (ADR 0050 step 3).
      await page.getByRole('treeitem', { name: 'Question 1' }).focus();
      await press(page, 'Enter');
      const head = page.locator('[data-shared-head="bees"]');
      await expect(head).toBeVisible();
      await expectNoAxeViolations(page, `shared text head ${scheme}`);
      await head.focus();
      await press(page, 'Enter');
      await expect(head.locator('[contenteditable="true"]')).toBeFocused();
      await expectNoAxeViolations(page, `shared text head editing ${scheme}`);
    });
  }
});
