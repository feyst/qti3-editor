import { expect, test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  openMore,
  press,
  runCommand,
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

test.describe('Add feedback (info§5.93, info§5.52, info§5.49; ADR 0042, Ctrl+Shift+F)', () => {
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

  test('a data attribute goes to the feedback block, not to the paragraph in it', async ({
    page,
  }) => {
    await itemWithKeyedChoice(page);
    await press(page, 'Control+Shift+f');
    const dialog = page.getByRole('dialog', { name: 'Add feedback' });
    await dialog.getByLabel('When').selectOption({ label: 'Question 1 is wrong or not answered' });
    await dialog.getByRole('button', { name: 'Add feedback' }).click();
    await page.keyboard.type('Not quite');
    await openMore(page);
    const toggle = page.getByRole('button', { name: /^Attributes/ });
    await expect(toggle).toBeVisible();
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
    await page.locator('[data-control-id="page.attr.scope"]').selectOption({ label: 'Feedback' });
    await page.locator('[data-control-id="page.attr.data-name"]').fill('data-topic');
    await page.locator('[data-control-id="page.attr.data-value"]').last().fill('leaves');
    await page.getByRole('button', { name: 'Add data attribute' }).click();
    const flat = (await xml(page)).replace(/\s*\n\s*/g, '');
    expect(flat).toMatch(/<qti-feedback-block [^>]*data-topic="leaves"/);
    expect(flat).not.toMatch(/<p [^>]*data-topic/);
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

  test('Inside every answer: a feedback field in each answer; the XML has the inline feedback and the copy rule', async ({
    page,
  }) => {
    await itemWithKeyedChoice(page);
    await press(page, 'Control+Shift+f');
    const dialog = page.getByRole('dialog', { name: 'Add feedback' });
    await dialog.getByRole('radio', { name: /Inside every answer/ }).check();
    await expect(dialog).toContainText('It is shown when the student chooses that answer.');
    await expectNoAxeViolations(page, 'add feedback dialog, inside every answer');
    await dialog.getByRole('button', { name: 'Add feedback' }).click();
    await expect(dialog).toBeHidden();
    const fields = page.locator('.qe-ix-row input.qe-ix-feedback');
    await expect(fields).toHaveCount(3);
    await expect(fields.first()).toBeFocused();
    await page.keyboard.type('Venus is right');
    const text = await xml(page);
    expect(text).toMatch(
      /<qti-feedback-inline[^>]*identifier="ChoiceA"[^>]*outcome-identifier="FEEDBACK_RESPONSE"[^>]*>Venus is right<\/qti-feedback-inline>/,
    );
    expect(text).toMatch(/<qti-outcome-declaration[^>]*identifier="FEEDBACK_RESPONSE"/);
    expect(text.replace(/\s*\n\s*/g, '')).toContain(
      '<qti-set-outcome-value identifier="FEEDBACK_RESPONSE"><qti-variable identifier="RESPONSE"/></qti-set-outcome-value>',
    );
  });

  test('In the Preview the feedback inside an answer stands apart from the answer text', async ({
    page,
  }) => {
    await itemWithKeyedChoice(page);
    await press(page, 'Control+Shift+f');
    const dialog = page.getByRole('dialog', { name: 'Add feedback' });
    await dialog.getByRole('radio', { name: /Inside every answer/ }).check();
    await dialog.getByRole('button', { name: 'Add feedback' }).click();
    await page.keyboard.type('Venus is right');
    await page.getByRole('button', { name: 'Preview', exact: true }).first().click();
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    const panel = page.locator('#qe-doc-panel');
    const gap = await panel
      .locator('qti-feedback-inline')
      .first()
      .evaluate((el) => {
        const part = el.shadowRoot?.querySelector('[part="feedback"]');
        return part ? getComputedStyle(part).marginInlineStart : 'no part';
      });
    expect(gap).not.toBe('0px');
    expect(gap).not.toBe('no part');
  });

  test('inside every answer is off for a question that is not multiple choice', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await runCommand(page, 'Long answer');
    await press(page, 'Control+Shift+f');
    const dialog = page.getByRole('dialog', { name: 'Add feedback' });
    await expect(dialog.getByRole('radio', { name: /Inside every answer/ })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
  });

  test('In a pop-up after submitting: a panel under the page; title and text end up in qti-modal-feedback; it can be removed', async ({
    page,
  }) => {
    await itemWithKeyedChoice(page);
    await press(page, 'Control+Shift+f');
    const dialog = page.getByRole('dialog', { name: 'Add feedback' });
    await dialog.getByRole('radio', { name: /In a pop-up after submitting/ }).check();
    await dialog.getByLabel('When').selectOption({ label: 'Question 1 is wrong or not answered' });
    await dialog.getByRole('button', { name: 'Add feedback' }).click();
    const panel = page.locator('[data-modal-feedback]');
    await expect(panel).toBeVisible();
    const text = panel.locator('[data-modal-text]');
    await expect(text).toBeFocused();
    await text.fill('Look at the picture again');
    await panel.getByLabel('Title (leave empty to show none)').fill('Not quite');
    await panel.getByLabel('Title (leave empty to show none)').blur();
    // A data attribute of the pop-up (the only attribute row of the panel besides its own fields).
    await panel.getByRole('button', { name: /Attributes/ }).click();
    await panel.locator('[data-control-id="page.attr.data-name"]').fill('data-topic');
    await panel.locator('[data-control-id="page.attr.data-value"]').last().fill('leaves');
    await panel.getByRole('button', { name: 'Add data attribute' }).click();
    await expectNoAxeViolations(page, 'pop-up panel');
    const flat = (await xml(page)).replace(/\s*\n\s*/g, '');
    expect(flat).toMatch(
      /<qti-modal-feedback [^>]*identifier="RESPONSE_WRONG"[^>]*title="Not quite"[^>]*>|<qti-modal-feedback [^>]*title="Not quite"[^>]*identifier="RESPONSE_WRONG"[^>]*>/,
    );
    expect(flat).toMatch(/<qti-modal-feedback [^>]*data-topic="leaves"/);
    expect(flat).toContain('<qti-content-body><p>Look at the picture again</p></qti-content-body>');
    expect(flat).toMatch(/<qti-outcome-declaration[^>]*identifier="FEEDBACK"/);
    expect(flat).toContain('RESPONSE_WRONG</qti-base-value>');
    await panel.getByRole('button', { name: 'Delete pop-up 1' }).click();
    await expect(panel).toHaveCount(0);
  });

  test('Insert › Feedback › Inline feedback puts the selected words in a qti-feedback-inline with a mark', async ({
    page,
  }) => {
    await itemWithKeyedChoice(page);
    await page.locator('.qe-sheet p').last().click();
    await page.keyboard.type('That is right');
    await expect(page.locator('.qe-sheet')).toContainText('That is right');
    await press(page, 'Shift+Home');
    await runCommand(page, 'Inline feedback');
    await expectFocusNotBody(page, 'after inline feedback');
    const flat = (await xml(page)).replace(/\s*\n\s*/g, '');
    expect(flat).toMatch(
      /<p><qti-feedback-inline [^>]*identifier="RESPONSE_RIGHT"[^>]*>That is right<\/qti-feedback-inline><\/p>/,
    );
    expect(flat).toContain('RESPONSE_RIGHT</qti-base-value>');
  });
});
