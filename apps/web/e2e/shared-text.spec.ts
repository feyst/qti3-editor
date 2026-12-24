// The package sheet (ADR 0050, from variant D "The sharing sheet") and the shared text above a
// question, by keyboard: the questions of a package as rows, the shared texts (info§4.3, info§7.6)
// and the companion materials (info§5.33) as columns. Ctrl+Shift+K opens it; Ctrl+D makes a cell
// the same as above, Enter sets a material for the selected questions, Delete clears it, Ctrl+Z
// undoes, Space shows a shared text in one more question. Above the question, Enter steps into the
// shared text, the first key asks first, Esc twice goes back. The saved files are XSD-valid.
// What the XML of each step is, is in packages/editor/test/shared-text (sheet, inItem, properties);
// the dialogs in dark and forced colours are in the axe sweep.
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, expectXsdValid, press } from './helpers';
import { openBeesPackage, resourceOf, save, savedFile, status } from './shared-text-package';

const grid = (page: Page) => page.getByRole('grid', { name: 'Items, shared texts and tools' });
const cell = (page: Page, row: string, column: string) =>
  grid(page).locator(`tr[data-sheet-row="${row}"] td[data-column="${column}"]`);
const BEES = 'stimulus:stimuli/bees.xml';
const CALC = 'material:calculator';

test.describe('Shared texts and tools', () => {
  test('[asi-3.0.1:qti-stimulus-body] the sheet sets, copies, clears and undoes tools and shows a text in one more question; above the question the text changes for all of them', async ({
    page,
  }) => {
    await openBeesPackage(page);

    await test.step('the sheet shows who uses what', async () => {
      await press(page, 'Control+Shift+K');
      await expect(grid(page)).toBeVisible();
      await expect(grid(page).locator(`[data-foot="${BEES}"]`)).toHaveText('2 of 4');
      await expect(cell(page, 'items/q1.xml', BEES)).toHaveText('✓shows it');
      await expect(cell(page, 'items/q3.xml', BEES)).toHaveText('does not show it');
      await expect(grid(page).locator(`[data-foot="${CALC}"]`)).toHaveText(
        '2 × Scientific, 1 × Basic',
      );
      await expect(cell(page, 'items/q3.xml', CALC)).toContainText('differs');
      await expect(cell(page, 'items/q1.xml', BEES)).toBeFocused();
      await expectNoAxeViolations(page, 'package sheet, light');
    });

    await test.step('Ctrl+D, Enter for two questions, Delete and Ctrl+Z', async () => {
      await cell(page, 'items/q3.xml', CALC).click();
      await press(page, 'Control+d');
      await expect(cell(page, 'items/q3.xml', CALC)).toHaveText('Scientific');
      await expect(status(page, 'made the same')).toBeAttached();
      await press(page, 'Shift+ArrowDown');
      await expect(grid(page).locator('tr[aria-selected="true"]')).toHaveCount(2);
      await press(page, 'Enter');
      const dialog = page.getByRole('dialog', { name: 'Calculator for 2 items' });
      await expect(dialog.getByRole('radio', { name: 'Different — keep each' })).toBeChecked();
      await expect(dialog.getByRole('button', { name: 'Set for 2 items' })).toBeDisabled();
      await dialog.getByRole('radio', { name: 'Graphing' }).check();
      await press(page, 'Enter');
      await expect(dialog).toBeHidden();
      await expect(grid(page).locator(`[data-foot="${CALC}"]`)).toHaveText(
        '2 × Scientific, 2 × Graphing',
      );
      await expect(grid(page).locator('td[tabindex="0"]')).toBeFocused();
      await press(page, 'Delete');
      await expect(cell(page, 'items/q4.xml', CALC)).toHaveText('—None');
      await press(page, 'Control+z');
      await expect(cell(page, 'items/q4.xml', CALC)).toHaveText(/Graphing/);
    });

    await test.step('Space shows the shared text in q4 too', async () => {
      await cell(page, 'items/q4.xml', BEES).click();
      await press(page, 'Space');
      await expect(cell(page, 'items/q4.xml', BEES)).toHaveText('✓shows it');
      await expect(grid(page).locator(`[data-foot="${BEES}"]`)).toHaveText('3 of 4');
      await expect(status(page, 'now shown in 1 item')).toBeAttached();
    });

    const head = page.locator('[data-shared-head="bees"]');
    await test.step('above the question: step in, the warning, Esc twice', async () => {
      await page.getByRole('treeitem', { name: 'Question 1' }).focus();
      await press(page, 'Enter');
      await expect(head).toHaveAccessibleName('Shared text · The life of a bee · used by 3 items');
      await expect(head).toContainText('The player decides where it shows.');
      await head.focus();
      await press(page, 'Enter');
      const text = head.locator('[contenteditable="true"]');
      await expect(text).toBeFocused();
      await expect(page.locator('article.qe-page')).toHaveAttribute('inert', '');
      // The first key asks first (ADR 0050 beslispunt 1); Enter changes it in all questions.
      await press(page, 'End');
      await press(page, 'x');
      const warn = page.getByRole('dialog', { name: 'Change the text for all items?' });
      await expect(warn).toContainText('It is used by 3 items: q1, q2, q4.');
      await expectNoAxeViolations(page, 'shared text warning, light');
      await press(page, 'Enter');
      await expect(warn).toBeHidden();
      await expect(text).toBeFocused();
      await page.keyboard.type(' They make honey.');
      await press(page, 'Escape');
      await press(page, 'Escape');
      await expect(head).toBeFocused();
      await expect(page.locator('article.qe-page')).not.toHaveAttribute('inert');
      await expect(head).toContainText('Bees live in a hive. They make honey.');
    });

    await test.step('saved: the tools per question, the link with its dependency, the new text', async () => {
      await save(page);
      const q4 = await savedFile(page, 'items/q4.xml');
      expect(q4).toContain('<qti-calculator-type>graphing</qti-calculator-type>');
      expect(q4).toContain('href="../stimuli/bees.xml"');
      expectXsdValid(q4, 'q4.xml');
      const manifest = await savedFile(page, 'imsmanifest.xml');
      expect(resourceOf(manifest, 'items/q4.xml')).toContain('<dependency');
      const bees = await savedFile(page, 'stimuli/bees.xml');
      expect(bees).toContain('<p>Bees live in a hive. They make honey.</p>');
      expectXsdValid(bees, 'bees.xml');
    });
  });
});
