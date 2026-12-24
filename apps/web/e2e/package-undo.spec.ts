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
});
