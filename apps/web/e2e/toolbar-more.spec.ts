import { expect, test, type Page } from './fixtures';
import { expectXsdValid, newItem, openApp, press, sheet } from './helpers';

// B1 (inventaris "later"): in the compact toolbar "More" holds the commands of the buttons that are
// hidden there. They are the real commands with the state of the buttons, not "later" items.
const COMMANDS: Record<string, string> = {
  Undo: 'edit.undo',
  Redo: 'edit.redo',
  Bold: 'format.bold',
  Italic: 'format.italic',
  Underline: 'format.underline',
  Picture: 'insert.picture',
  Table: 'insert.table',
  Equation: 'insert.equation',
};
const NAMES = Object.keys(COMMANDS);

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

async function openMore(page: Page): Promise<void> {
  await page.locator('[data-control-id="toolbar.more"]').click();
  await expect(page.getByRole('menu')).toBeVisible();
}

test.describe('the More menu of the compact toolbar', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 520, height: 700 });
  });

  test('has no later item, and everything is off without a document', async ({ page }) => {
    await openApp(page);
    await openMore(page);
    for (const name of NAMES) {
      const item = page.getByRole('menuitem', { name, exact: true });
      await expect(item).toBeDisabled();
      await expect(item).not.toContainText('Later');
    }
  });

  test('every item is on or off like its toolbar button, on the page and in XML view', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Hello');
    for (const view of ['Control+Shift+1', 'Control+Shift+3']) {
      await press(page, view);
      await page.setViewportSize({ width: 1280, height: 700 });
      const buttons: boolean[] = [];
      for (const name of NAMES) {
        const button = page.locator(`[data-control-id="toolbar.${COMMANDS[name] ?? name}"]`);
        await expect(button).toBeVisible();
        buttons.push(await button.isEnabled());
      }
      await page.setViewportSize({ width: 520, height: 700 });
      await openMore(page);
      for (const [index, name] of NAMES.entries()) {
        const item = page.getByRole('menuitem', { name, exact: true });
        await expect(item).toBeEnabled({ enabled: buttons[index] ?? false });
      }
      await page.keyboard.press('Escape');
    }
  });

  test('Bold, Undo, Redo and Table do what their buttons do', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Hello');
    await press(page, 'Control+a');
    await openMore(page);
    await page.getByRole('menuitem', { name: 'Bold', exact: true }).click();
    await expect(sheet(page).locator('strong')).toHaveText('Hello');
    const xml = await itemXml(page);
    expect(xml).toContain('<strong>Hello</strong>');
    expectXsdValid(xml);
    await openMore(page);
    await page.getByRole('menuitem', { name: 'Undo', exact: true }).click();
    await expect(sheet(page).locator('strong')).toHaveCount(0);
    await openMore(page);
    await page.getByRole('menuitem', { name: 'Redo', exact: true }).click();
    await expect(sheet(page).locator('strong')).toHaveText('Hello');
    await openMore(page);
    await page.getByRole('menuitem', { name: 'Table', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});
