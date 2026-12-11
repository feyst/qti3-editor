import { expect, test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
} from './helpers';

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

async function itemWithKeyedChoice(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.getByRole('button', { name: 'Mark correct, answer A' }).first().click();
}

test.describe('Add feedback (ADR 0042, Ctrl+Shift+F)', () => {
  test('Where and When become a feedback block with its mark and its rule, XSD-shaped', async ({
    page,
  }) => {
    await itemWithKeyedChoice(page);
    await press(page, 'Control+Shift+f');
    const dialog = page.getByRole('dialog', { name: 'Add feedback' });
    await expect(dialog).toBeVisible();
    await expectNoAxeViolations(page, 'add feedback dialog');
    await dialog.getByLabel('When').selectOption({ label: 'Question 1 is wrong or not answered' });
    await dialog.getByRole('button', { name: 'Add feedback' }).click();
    await expect(dialog).toBeHidden();
    await expectFocusNotBody(page, 'after adding feedback');
    await expect(page.locator('[data-qe-object="feedback_block"]')).toHaveCount(1);
    await page.keyboard.type('Not quite');
    await expect(page.locator('[data-qe-object="feedback_block"]')).toContainText('Not quite');
    const text = await xml(page);
    expect(text).toContain('Not quite');
    expect(text).toMatch(/<qti-feedback-block[^>]*identifier="RESPONSE_WRONG"/);
    expect(text).toContain('outcome-identifier="FEEDBACK"');
    expect(text).toContain('RESPONSE_WRONG</qti-base-value>');
  });

  test('a question without a right answer offers only "not answered", with the reason', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await press(page, 'Control+Shift+f');
    const dialog = page.getByRole('dialog', { name: 'Add feedback' });
    const right = dialog.getByRole('option', { name: /is answered right/ });
    await expect(right).toBeDisabled();
    await expect(right).toContainText('Mark the right answer of question 1 first.');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  });
});
