// Shift+F10 in a text with a page of its own, a shared text (info§4.3) and pop-up feedback
// (info§5.29): the menu opens at the cursor, its glossary dialog writes the card (info§5.26) and
// the focus comes back to the text. The cards and the files are checked in vitest
// (shell/a11y/stimulusCatalog.test.tsx, shell/feedback/ModalFeedbackPanel.test.tsx); here the
// keys and the focus of the browser.
import { expect, test, type Page } from './fixtures';
import { insertChoice, newItem, openApp, press } from './helpers';
import { openBeesPackage } from './shared-text-package';

/** Shift+F10 on the selected word, then Glossary entry by keyboard, and back in the text. */
async function glossaryByKeys(page: Page, text: ReturnType<Page['locator']>, word: string) {
  await press(page, 'Shift+F10');
  const menu = page.locator('[data-object-menu]');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem').first()).toBeFocused();
  await press(page, 'Escape');
  await expect(menu).toBeHidden();
  await expect(text).toBeFocused();
  await press(page, 'Shift+F10');
  await menu.locator('[data-item-id="a11y.glossary"]').focus();
  await press(page, 'Enter');
  const definition = page.locator('[data-control-id="catalog.glossary.definition"]');
  await definition.fill('What it means.');
  await page.locator('[data-dialog-id="catalog-glossary"] [data-button-id="ok"]').click();
  await expect(definition).toHaveCount(0);
  await expect(text).toBeFocused();
  // The word now has its entry: the menu offers to edit it.
  await press(page, 'Shift+F10');
  await expect(menu.locator('[data-item-id="a11y.glossary"]')).toContainText(
    `Glossary entry of “${word}”`,
  );
  await press(page, 'Escape');
  await expect(text).toBeFocused();
}

test('[asi-3.0.1:qti-stimulus-body] Shift+F10 in a shared text opens the glossary of a word', async ({
  page,
}) => {
  await openBeesPackage(page);
  await page.getByRole('treeitem', { name: 'The life of a bee' }).focus();
  await press(page, 'Enter');
  const text = page.locator('[data-shared-text-view] .ProseMirror');
  await text.getByText('Bees live in a hive.').click();
  await press(page, 'Control+End');
  await page.keyboard.type(' Honey');
  for (let i = 0; i < 'Honey'.length; i++) await press(page, 'Shift+ArrowLeft');
  await glossaryByKeys(page, text, 'Honey');
});

test('[asi-3.0.1:qti-modal-feedback] Shift+F10 in pop-up feedback opens the glossary of a word', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.getByRole('button', { name: 'Mark correct, answer A' }).first().click();
  await press(page, 'Control+Shift+f');
  const dialog = page.getByRole('dialog', { name: 'Add feedback' });
  await dialog.getByRole('radio', { name: 'In a pop-up after submitting' }).check();
  await dialog.getByRole('button', { name: 'Add feedback' }).click();
  const text = page.locator('[data-modal-text] .ProseMirror');
  await expect(text).toBeFocused();
  await page.keyboard.type('Honey');
  for (let i = 0; i < 'Honey'.length; i++) await press(page, 'Shift+ArrowLeft');
  await glossaryByKeys(page, text, 'Honey');
});
