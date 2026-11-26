import { expect, test, type Page } from '@playwright/test';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  runCommand,
} from './helpers';

const frame = (page: Page) => page.locator('.qe-sheet [data-qe-object="interaction"]');

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

async function choiceWithKey(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.keyboard.type('Which pigment?');
  await press(page, 'Enter');
  await page.keyboard.type('Xanthophyll');
  await press(page, 'Enter');
  await page.keyboard.type('Chlorophyll');
  await press(page, 'Control+Enter');
}

test.describe('Try it on a multiple choice object', () => {
  test('Ctrl+Shift+F2 turns the object into the student view and back; the XML never changes', async ({
    page,
  }) => {
    await choiceWithKey(page);
    const before = await xml(page);
    await page.locator('.qe-ix-row input').nth(1).focus();
    await press(page, 'Control+Shift+F2');
    await expect(frame(page)).toHaveClass(/qe-trying/);
    await expect(frame(page).locator('.qe-object-tab')).toContainText('trying as a student');
    // Focus goes to the first control of the student view.
    expect((await active(page)).tag).toBe('INPUT');
    await expect(page.getByRole('status').filter({ hasText: 'Trying' }).first()).toContainText(
      'Esc returns to editing',
    );

    // A wrong answer, then the correct one.
    await page.getByRole('radio', { name: 'Xanthophyll' }).check();
    await page.getByRole('button', { name: 'Check answer' }).last().click();
    await expectFocusNotBody(page, 'check');
    await expect(frame(page).locator('[data-try="result"]')).toContainText('not correct');
    await page.getByRole('button', { name: 'Fill in the correct answer' }).click();
    await page.getByRole('button', { name: 'Check answer' }).last().click();
    await expect(frame(page).locator('[data-try="result"]')).toContainText(
      'Score 1 of 1 · correct',
    );
    await expectNoAxeViolations(page, 'try it');

    // Esc returns to editing, focus on the object.
    await press(page, 'Escape');
    await expect(frame(page)).not.toHaveClass(/qe-trying/);
    await expect.poll(async () => (await active(page)).role).toBe('group');
    expect(await xml(page)).toBe(before);
  });

  test('Back to editing and the object menu entry work, in Chromium and WebKit', async ({
    page,
  }) => {
    await choiceWithKey(page);
    await runCommand(page, 'Try this question');
    await expect(frame(page)).toHaveClass(/qe-trying/);
    await page.getByRole('button', { name: 'Back to editing' }).click();
    await expectFocusNotBody(page, 'back to editing');
    await expect(frame(page)).not.toHaveClass(/qe-trying/);
  });
});

test.describe('Try it on other kinds', () => {
  test('order: move buttons, fill in the correct order, score', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await runCommand(page, 'Put in order');
    await page.locator('.qe-ix-row input').nth(0).focus();
    await press(page, 'Control+Shift+F2');
    await expect(frame(page)).toHaveClass(/qe-trying/);
    await expect(page.getByRole('button', { name: /^Move down/ }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Fill in the correct answer' }).click();
    await page.getByRole('button', { name: 'Check answer' }).last().click();
    await expect(frame(page).locator('[data-try="result"]')).toContainText('Score 1 of 1');
    await expectNoAxeViolations(page, 'try it order');
  });

  test('long answer is scored by a person', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await runCommand(page, 'Long answer');
    await page.keyboard.press('Escape');
    await press(page, 'Control+Shift+F2');
    await expect(frame(page)).toHaveClass(/qe-trying/);
    await page.getByRole('button', { name: 'Check answer' }).last().click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Scored by a person' }).first(),
    ).toBeVisible();
  });
});

test.describe('Try it on a dropdown', () => {
  test("Ctrl+Shift+F2 on the chip opens its popover on the student control; the score is the engine's", async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await runCommand(page, 'Dropdown');
    // The popover opens on the first empty option; mark option 1 correct and name the options.
    await page.getByRole('radio', { name: 'Option 1 is correct' }).check();
    await page.getByRole('button', { name: 'Done' }).click();
    await expectFocusNotBody(page, 'popover closed');
    await press(page, 'Control+Shift+F2');
    const select = page.locator('.qe-ix-try-select');
    await expect(select).toBeFocused();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(page.locator('.qe-ix-try-status')).toContainText('Score');
  });
});
