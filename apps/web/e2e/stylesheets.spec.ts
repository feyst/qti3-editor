// Stylesheets of an item (qti-stylesheet, info§7.36; XSD StyleSheetDType: href and type required,
// media and title optional): Format › Item stylesheets… (ADR 0046 §3), the editor is the one of Test › Style sheets…, the sheet goes before the item body, the undo is one
// step. The saved XML is checked in the XML view.
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  runCommand,
} from './helpers';

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

const props = (page: Page) => page.getByRole('complementary', { name: 'Properties' });

test.describe('Stylesheets of an item', () => {
  test('[asi-3.0.1:qti-stylesheet] Format › Item stylesheets… opens the dialog; a sheet is written before the item body and undone in one step', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    expect(await xml(page)).not.toContain('qti-stylesheet');

    // Format › Item stylesheets… opens the dialog of Test › Style sheets….
    await runCommand(page, 'Item stylesheets', /Format › Item stylesheets/);
    const dialog = page.getByRole('dialog', { name: 'Stylesheets of this question' });
    await expect(dialog).toContainText('relative to the question file');
    await expect(dialog).toContainText('This question has no stylesheets.');
    await dialog.getByRole('button', { name: 'Add a style sheet' }).click();
    await dialog.getByRole('textbox', { name: 'File of style sheet 1' }).fill('look.css');
    await dialog.getByRole('textbox', { name: 'Title of style sheet 1' }).fill('Look');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    await expectNoAxeViolations(page, 'item stylesheets, light');

    const written = await xml(page);
    expect(written).toMatch(/<qti-stylesheet [^>]*href="look.css"[^>]*\/>\s*<qti-item-body/);
    expect(written).toContain('type="text/css"');
    expect(written).toContain('title="Look"');

    // The Item tab of Properties lists the sheets and has a button for the same dialog.
    await props(page).getByRole('tab', { name: 'Item' }).click();
    await expect(props(page).locator('[data-styles-list]')).toContainText('look.css');
    await props(page).getByRole('button', { name: 'Edit stylesheets…' }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'File of style sheet 1' })).toHaveValue(
      'look.css',
    );
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();

    // A row without a file is left out; one undo takes the sheet back.
    await press(page, 'Control+z');
    expect(await xml(page)).not.toContain('qti-stylesheet');
  });
});
