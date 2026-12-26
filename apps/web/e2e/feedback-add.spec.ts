// Add feedback (Ctrl+Shift+F, ADR 0042; info§5.93, info§5.52, info§5.49) as one flow: feedback
// under the question, feedback inside every answer, and the Preview that shows it apart from the
// answer text. The rules and the XML are tested in vitest (packages/editor, shell/feedback).
import { expect, test } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
} from './helpers';

test('feedback for a wrong answer and inside every answer, shown in the Preview', async ({
  page,
}) => {
  const dialog = page.getByRole('dialog', { name: 'Add feedback' });

  await test.step('Ctrl+Shift+F, When: a feedback block under the question', async () => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await page.getByRole('button', { name: 'Mark correct, answer A' }).first().click();
    await press(page, 'Control+Shift+f');
    await expect(dialog).toBeVisible();
    await expectNoAxeViolations(page, 'add feedback dialog');
    await dialog.getByLabel('When').selectOption({ label: 'Question 1 is wrong or not answered' });
    await dialog.getByRole('button', { name: 'Add feedback' }).click();
    await expect(dialog).toBeHidden();
    await expectFocusNotBody(page, 'after adding feedback');
    await page.keyboard.type('Not quite');
    await expect(page.locator('[data-qe-object="feedback_block"]')).toContainText('Not quite');
  });

  await test.step('Where: inside every answer', async () => {
    await press(page, 'Control+Shift+f');
    await dialog.getByRole('radio', { name: /Inside every answer/ }).check();
    await dialog.getByRole('button', { name: 'Add feedback' }).click();
    const fields = page.locator('.qe-ix-row input.qe-ix-feedback');
    await expect(fields).toHaveCount(3);
    await expect(fields.first()).toBeFocused();
    await page.keyboard.type('Venus is right');
  });

  await test.step('the Preview shows the feedback apart from the answer', async () => {
    await page.getByRole('button', { name: 'Preview', exact: true }).first().click();
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    const gap = await page
      .locator('#qe-doc-panel qti-feedback-inline')
      .first()
      .evaluate((el) => {
        const part = el.shadowRoot?.querySelector('[part="feedback"]');
        return part ? getComputedStyle(part).marginInlineStart : 'no part';
      });
    expect(gap).not.toBe('0px');
    expect(gap).not.toBe('no part');
  });
});

test('[info§4.4] Test score: the feedback table keeps its words whole in a narrow sheet', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openApp(page);
  await page.locator('[data-start-tile="test"]').focus();
  await press(page, 'Enter');
  await page.getByRole('tab', { name: 'Test score' }).click();
  await page.locator('[data-score-add-feedback]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add feedback' }).click();
  await press(page, 'Escape');
  const table = page.locator('[data-score-feedback]');
  const heading = await table.locator('thead th').nth(1).boundingBox();
  const value = await table.locator('tbody input').nth(1).boundingBox();
  expect(heading?.height).toBeLessThan(60);
  expect(value?.width).toBeGreaterThan(60);
});
