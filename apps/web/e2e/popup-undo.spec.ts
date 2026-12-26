// Ctrl+Z in pop-up feedback after a change that also touches the item, a card in the catalog
// (info§5.29, info§5.26): the text of the pop-up starts its own history again, so the key goes on
// to the history of the item and takes card and reference back in one step. Browser behaviour:
// where the focus and the keys are after the dialog. The XML is checked in vitest
// (shell/feedback/ModalFeedbackPanel.test.tsx).
import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp, press } from './helpers';

test(
  '[asi-3.0.1:qti-modal-feedback] an alternative added in a pop-up goes with one Ctrl+Z',
  { tag: '@webkit' },
  async ({ page }) => {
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
    await page.keyboard.type('Well done');

    const alternatives = page.locator('[data-control-id="feedback.modal.alternatives"]');
    await alternatives.click();
    const card = page.locator('[data-control-id="catalog.alt.text"]');
    await page
      .locator('[data-control-id="catalog.alt.support"]')
      .selectOption('simplified-language-portions');
    await card.fill('Good.');
    await page.locator('[data-dialog-id="catalog-alternative"] [data-button-id="ok"]').click();
    await expect(card).toHaveCount(0);
    await expect(text).toBeFocused();

    await press(page, 'Control+z');
    await expect(text).toContainText('Well done');
    await expect(text).toBeFocused();
    // The card is gone: the dialog offers a new one.
    await alternatives.click();
    await page
      .locator('[data-control-id="catalog.alt.support"]')
      .selectOption('simplified-language-portions');
    await expect(card).toHaveValue('');
    await page.keyboard.press('Escape');

    await text.focus();
    await press(page, 'Control+y');
    // The card is back: its kind cannot be added a second time.
    await alternatives.click();
    await expect(
      page.locator(
        '[data-control-id="catalog.alt.support"] option[value="simplified-language-portions"]',
      ),
    ).toBeDisabled();

    // Delete takes one click too, straight from the text of the pop-up (testen.md step 25).
    await page.keyboard.press('Escape');
    await text.click();
    await page.keyboard.type(' More');
    await page.locator('[data-control-id="feedback.modal.remove"]').click();
    await expect(page.locator('[data-modal]')).toHaveCount(0);
  },
);
