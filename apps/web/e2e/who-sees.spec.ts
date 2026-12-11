// Who sees what (ADR 0042, variant D; View > Who sees what): a table under the page, a row per
// feedback and a column per example student, read from the item session of the model.
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  runCommand,
} from './helpers';

async function addFeedback(page: Page, when: string, text: string): Promise<void> {
  await press(page, 'Control+Shift+f');
  const dialog = page.getByRole('dialog', { name: 'Add feedback' });
  await dialog.getByRole('radio', { name: 'Under the question' }).check();
  await dialog.getByLabel('When').selectOption({ label: when });
  await dialog.getByRole('button', { name: 'Add feedback' }).click();
  await expect(dialog).toBeHidden();
  await page.keyboard.type(text);
}

test.describe('Who sees what (ADR 0042)', () => {
  test('shows each feedback to the example students the item session picks', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page.getByRole('button', { name: 'Mark correct, answer A' }).first().click();
    await addFeedback(page, 'Question 1 is answered right', 'Well done');
    await addFeedback(page, 'Question 1 is wrong or not answered', 'Not quite');
    await runCommand(page, 'Who sees what');
    const table = page.locator('[data-who-sees] table');
    await expect(table).toBeVisible();
    const columns = table.locator('thead th[data-student]');
    await expect(columns).toHaveText([
      'All right',
      'Nothing answered',
      'Question 1 wrong',
      /Chose “.*”/,
    ]);
    const row = (text: string) => table.locator('tbody tr').filter({ hasText: text });
    await expect(row('Well done').locator('td[data-shown="true"]')).toHaveCount(1);
    await expect(row('Well done')).toContainText('Question 1 is answered right');
    await expect(row('Not quite').locator('td[data-shown="true"]')).toHaveCount(3);
    await expect(row('Not quite').locator('td').first()).toContainText('not shown');
    // The foot: the score of each student, from the session.
    await expect(table.locator('tfoot td')).toHaveText(['1', '0', '0', '0']);
    await expectNoAxeViolations(page, 'who sees what');
    // It follows the page: more feedback adds a row.
    await expect(table.locator('tbody tr')).toHaveCount(2);
  });
});
