import { expect, test, type Page } from '@playwright/test';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  runCommand,
} from './helpers';

async function questionSelected(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.keyboard.type('Which pigment?');
  await press(page, 'Enter');
  await page.keyboard.type('Xanthophyll');
  await press(page, 'Enter');
  await page.keyboard.type('Chlorophyll');
  await press(page, 'Control+Enter');
  // Esc selects the object (R4); the command works on the selected question.
  await press(page, 'Escape');
}

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

test.describe('change question type', () => {
  test('choice to order: table, focus on the key, the check note, Ctrl+Z', async ({ page }) => {
    await questionSelected(page);
    await runCommand(page, 'Change question type');
    const dialog = page.getByRole('dialog', { name: 'Change question type' });
    await expect(dialog).toBeVisible();
    const select = dialog.getByRole('combobox', { name: 'Change into' });
    await expect(select).toBeFocused();
    await select.selectOption('order');
    const table = dialog.getByRole('table', { name: 'What changes' });
    await expect(table.getByRole('columnheader')).toHaveText(['What', 'After the change', 'Why']);
    await expectNoAxeViolations(page, 'change type dialog');
    await dialog.getByRole('button', { name: 'Change' }).click();
    await expect(dialog).toBeHidden();

    // The focus is on the key of the new object: the first answer in order.
    await expect(page.locator('.qe-ix-row input').first()).toBeFocused();
    await expect(page.locator('[data-ix="check-order"]')).toBeVisible();
    await expect(
      page.getByRole('status').filter({ hasText: 'changed into' }).first(),
    ).toContainText('Multiple choice changed into Put in order');
    await expectFocusNotBody(page, 'after the change');
    const text = await xml(page);
    expect(text).toContain('<qti-order-interaction');
    expect(text).toContain('cardinality="ordered"');

    // Ctrl+Z puts the question back, with its answer.
    await page.locator('.qe-sheet').focus();
    await press(page, 'Control+z');
    await expect(page.locator('.qe-sheet [data-qe-object="interaction"]')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Mark correct, answer B' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(await xml(page)).toContain('<qti-choice-interaction');
  });

  test('"The order is right" clears the check note', async ({ page }) => {
    await questionSelected(page);
    await runCommand(page, 'Change question type');
    await page.getByRole('combobox', { name: 'Change into' }).selectOption('order');
    await page.getByRole('button', { name: 'Change' }).click();
    await page.getByRole('button', { name: 'The order is right' }).click();
    await expect(page.locator('[data-ix="check-order"]')).toHaveCount(0);
    await expectFocusNotBody(page, 'order is right');
  });

  test('a type that is not possible says why and Change stays off', async ({ page }) => {
    await questionSelected(page);
    await runCommand(page, 'Change question type');
    const dialog = page.getByRole('dialog', { name: 'Change question type' });
    await expect(
      dialog.getByRole('option', { name: 'Select words in a text (not possible)' }),
    ).toBeAttached();
    await dialog.getByRole('combobox', { name: 'Change into' }).selectOption('hottext');
    await expect(dialog).toContainText('Selectable words live in a text');
    await expect(dialog.getByRole('button', { name: 'Change' })).toBeDisabled();
    await expectNoAxeViolations(page, 'change type, not possible');
    await press(page, 'Escape');
    await expect(dialog).toBeHidden();
    await expectFocusNotBody(page, 'dialog closed');
  });
});
