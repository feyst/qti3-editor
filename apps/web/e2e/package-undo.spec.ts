// The history of the package (ADR 0062 §2b, gaps G4 and G9): the packing list and the package sheet
// change the same files, so they share one history. Ctrl+Z in either tab takes back the last change
// of the package, and says where it was made. A step that would change a file open in a tab, or a
// file that changed after the step, is not written: the author is told, and nothing changes.
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press } from './helpers';

const PKG = '/Documents/Bees.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const CALC = 'material:calculator';

const item = (n: number, extra = '') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  ${extra}
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>`);
const calc = (kind: string) =>
  `<qti-companion-materials-info><qti-calculator><qti-calculator-type>${kind}</qti-calculator-type><qti-description>A ${kind} calculator</qti-description></qti-calculator></qti-companion-materials-info>`;

const BEES_REF =
  '<qti-assessment-stimulus-ref identifier="bees" href="../stimuli/bees.xml" title="The life of a bee"/>';

/**
 * Three items with a calculator, a shared text, and a stray file the packing list reports. With
 * `withRef` question 1 shows the shared text (ADR 0062 §2d).
 */
function packageBytes(withRef = false): number[] {
  const p = cp.createPackage({ identifier: 'PKG-bees' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body><p>Bees live in a hive.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/bees.xml' },
  );
  cp.addItem(p, item(1, (withRef ? BEES_REF : '') + calc('scientific')), {
    path: 'items/q1.xml',
  });
  cp.addItem(p, item(2, calc('scientific')), { path: 'items/q2.xml' });
  cp.addItem(p, item(3, calc('basic')), { path: 'items/q3.xml' });
  const files = [
    ...cp.toPackageData(p).data.files,
    { path: 'notes.txt', bytes: new Uint8Array([104, 105]) },
  ];
  return [...zipPackage(createPackageData(files))];
}

async function openPackage(page: Page, withRef = false): Promise<void> {
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [PKG, packageBytes(withRef)] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem').first()).toBeVisible();
}

const grid = (page: Page) => page.getByRole('grid', { name: 'Items, shared texts and tools' });
const cell = (page: Page, row: string, column: string) =>
  grid(page).locator(`tr[data-sheet-row="${row}"] td[data-column="${column}"]`);
const said = (page: Page) => page.locator('[data-announcer]');
const stray = (page: Page) => page.locator('[data-attn]', { hasText: 'notes.txt' });
const sheetTab = (page: Page) => page.getByRole('tab', { name: /Shared texts and tools/ });
const listTab = (page: Page) => page.getByRole('tab', { name: /Packing list/ });

/** The sheet, with the calculator of q3 cleared there. */
async function clearCalculatorInSheet(page: Page): Promise<void> {
  await press(page, 'Control+Shift+K');
  await expect(grid(page)).toBeVisible();
  await cell(page, 'items/q3.xml', CALC).click();
  await expect(cell(page, 'items/q3.xml', CALC)).toBeFocused();
  await press(page, 'Delete');
  await expect(cell(page, 'items/q3.xml', CALC)).toHaveText(/^—None/);
}

test.describe('The history of the package (ADR 0062)', () => {
  test('the sheet and the packing list share one history: Ctrl+Z takes back the last change, wherever it was made', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openPackage(page);
    await clearCalculatorInSheet(page);

    // In the packing list: keep the stray file (the manifest changes).
    await press(page, 'Control+Shift+P');
    await expect(stray(page)).toHaveCount(1);
    await stray(page).getByRole('button', { name: 'Keep it in the package' }).click();
    await expect(stray(page)).toHaveCount(0);

    // Back in the sheet, Ctrl+Z first takes back the change of the packing list.
    await sheetTab(page).click();
    await cell(page, 'items/q3.xml', CALC).click();
    await press(page, 'Control+z');
    await expect(said(page)).toHaveText('Undone: a change made in the packing list.');
    await expect(cell(page, 'items/q3.xml', CALC)).toHaveText(/^—None/);
    // Then its own.
    await press(page, 'Control+z');
    await expect(said(page)).toHaveText('Undone.');
    await expect(cell(page, 'items/q3.xml', CALC)).toHaveText(/Basic/);

    // The packing list reports the stray file again; Ctrl+Y there redoes the sheet first.
    await listTab(page).click();
    await expect(stray(page)).toHaveCount(1);
    await press(page, 'Control+y');
    await expect(said(page)).toHaveText('Redone: a change made in Shared texts and tools.');
    await press(page, 'Control+y');
    await expect(said(page)).toHaveText('Redone.');
    await expect(stray(page)).toHaveCount(0);
  });

  test('Ctrl+Z does not write over a question that is open in a tab, and says so', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openPackage(page);
    await clearCalculatorInSheet(page);

    // Open q3 in its own tab, then go back to the sheet.
    await page.getByRole('treeitem', { name: 'Question 3' }).focus();
    await press(page, 'Enter');
    await expect(page.getByRole('document', { name: 'Item text', exact: true })).toBeVisible();
    await sheetTab(page).click();
    await cell(page, 'items/q3.xml', CALC).click();
    await press(page, 'Control+z');
    await expect(said(page)).toHaveText(
      'Question 3 is open in a tab, and this step would change it. Close the tab first, then try again.',
    );
    await expect(cell(page, 'items/q3.xml', CALC)).toHaveText(/^—None/);

    // With the tab closed, the same Ctrl+Z works.
    await page
      .locator('.qe-doctab-wrap', { has: page.getByRole('tab', { name: /Question 3/ }) })
      .locator('.qe-doctab-close')
      .click();
    // The tab has no work of its own (the package change was made in the sheet): it closes without asking.
    await expect(page.getByRole('tab', { name: /Question 3/ })).toHaveCount(0);
    await sheetTab(page).click();
    await cell(page, 'items/q3.xml', CALC).click();
    await press(page, 'Control+z');
    await expect(said(page)).toHaveText('Undone.');
    await expect(cell(page, 'items/q3.xml', CALC)).toHaveText(/Basic/);
  });

  test('[ADR 0062 §2d] a change of the sheet to a question open in a tab is a step there, Ctrl+Z in the sheet takes it back, and a later change in the tab is left alone', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    // q3 is open in a tab, with something typed that is not saved.
    await page.getByRole('treeitem', { name: 'Question 3' }).focus();
    await press(page, 'Enter');
    const body = page.getByRole('document', { name: 'Item text', exact: true });
    await expect(body).toBeVisible();
    await body.getByText('Question 3').click();
    await press(page, 'End');
    await page.keyboard.type(' typed');
    await expect(body).toContainText('Question 3 typed');

    // The sheet changes q3 in its tab; Ctrl+Z and Ctrl+Y in the sheet take it back and redo it.
    await clearCalculatorInSheet(page);
    await press(page, 'Control+z');
    await expect(said(page)).toHaveText('Undone.');
    await expect(cell(page, 'items/q3.xml', CALC)).toHaveText(/Basic/);
    await press(page, 'Control+y');
    await expect(said(page)).toHaveText('Redone.');
    await expect(cell(page, 'items/q3.xml', CALC)).toHaveText(/^—None/);

    // What was typed in the tab stayed through both.
    const tab = page.getByRole('tab', { name: /Question 3/ });
    await tab.click();
    await expect(body).toContainText('Question 3 typed');
    // Once q3 changed in its tab, the step leaves it alone and says so.
    await body.getByText('Question 3 typed').click();
    await press(page, 'End');
    await page.keyboard.type(' more');
    await sheetTab(page).click();
    await cell(page, 'items/q3.xml', CALC).click();
    await press(page, 'Control+z');
    await expect(said(page)).toHaveText(
      'Undone. Question 3 changed in its tab after this step, so it was left as it is.',
    );
    await expect(cell(page, 'items/q3.xml', CALC)).toHaveText(/^—None/);
    await tab.click();
    await expect(body).toContainText('Question 3 typed more');
  });

  test('[ADR 0062 §2d] a delete in the package tree changes a question open in a tab there, and Ctrl+Z takes both back', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page, true);
    // Question 1 is open in a tab and shows the shared text; something is typed there, not saved.
    await page.getByRole('treeitem', { name: 'Question 1' }).focus();
    await press(page, 'Enter');
    const body = page.getByRole('document', { name: 'Item text', exact: true });
    await expect(body).toBeVisible();
    const head = page.locator('[data-shared-head="bees"]');
    await expect(head).toHaveCount(1);
    await body.getByText('Question 1').click();
    await press(page, 'End');
    await page.keyboard.type(' typed');
    const tab = page.getByRole('tab', { name: /Question 1/ });

    // Deleting the shared text takes the reference out of the open question, in its tab.
    const bees = page.getByRole('treeitem', { name: 'The life of a bee' });
    await bees.focus();
    await press(page, 'Delete');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(bees).toHaveCount(0);
    await tab.click();
    await expect(head).toHaveCount(0);
    await expect(body).toContainText('Question 1 typed');

    // Ctrl+Z in the packing list: the file is back, and so is the reference in the open question.
    await press(page, 'Control+Shift+P');
    await expect(listTab(page)).toHaveAttribute('aria-selected', 'true');
    await press(page, 'Control+z');
    await expect(said(page)).toHaveText('Undone.');
    await expect(bees).toHaveCount(1);
    await tab.click();
    await expect(head).toHaveCount(1);
    await expect(body).toContainText('Question 1 typed');

    // Ctrl+Y deletes again; once the question changed in its tab, Ctrl+Z leaves it alone and says so.
    await press(page, 'Control+Shift+P');
    await press(page, 'Control+y');
    await expect(said(page)).toHaveText('Redone.');
    await tab.click();
    await expect(head).toHaveCount(0);
    await body.getByText('Question 1 typed').click();
    await press(page, 'End');
    await page.keyboard.type(' more');
    await press(page, 'Control+Shift+P');
    await press(page, 'Control+z');
    await expect(said(page)).toHaveText(
      'Undone. Question 1 changed in its tab after this step, so it was left as it is.',
    );
    await expect(bees).toHaveCount(1);
    await tab.click();
    await expect(head).toHaveCount(0);
    await expect(body).toContainText('Question 1 typed more');
  });

  test('New in this package is a step of the package: Ctrl+Z in the packing list takes the new item out once its tab is closed (G8)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openPackage(page);
    const items = (n: number) =>
      page.getByRole('treeitem', { name: new RegExp(`^Items\\s*${String(n)}$`) });
    await expect(items(3)).toBeVisible();
    await page.getByRole('button', { name: 'New in this package' }).click();
    await page
      .getByRole('menu', { name: 'New in this package' })
      .getByRole('menuitem', { name: 'Short answer', exact: true })
      .click();
    const text = page.getByRole('document', { name: 'Item text', exact: true });
    await expect(text).toBeVisible();
    await expect(items(4)).toBeVisible();

    // Ctrl+Z in the new question takes back steps of its page only: the item stays.
    await text.focus();
    await press(page, 'Control+z');
    await expect(items(4)).toBeVisible();

    // In the packing list the step waits for the tab to close.
    await press(page, 'Control+Shift+P');
    await expect(listTab(page)).toHaveAttribute('aria-selected', 'true');
    await press(page, 'Control+z');
    await expect(said(page)).toHaveText(/is open in a tab, and this step would change it/);
    await expect(items(4)).toBeVisible();

    const newTab = page.getByRole('tab', { name: /Short answer/ });
    await page.locator('.qe-doctab-wrap', { has: newTab }).locator('.qe-doctab-close').click();
    const ask = page.getByRole('dialog', { name: 'Save changes?' });
    if (await ask.isVisible()) await ask.getByRole('button', { name: "Don't save" }).click();
    await expect(newTab).toHaveCount(0);
    await listTab(page).click();
    await press(page, 'Control+z');
    await expect(said(page)).toHaveText('Undone.');
    await expect(items(3)).toBeVisible();

    await press(page, 'Control+y');
    await expect(said(page)).toHaveText('Redone.');
    await expect(items(4)).toBeVisible();
  });
});
