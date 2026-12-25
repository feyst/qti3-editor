// Try it in the browser: focus, keys and axe. The other question kinds are tested in
// packages/editor/test/interactions/tryit.test.ts.
import { expect, test, type Page } from './fixtures';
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

test(
  'Ctrl+Shift+F2 turns the object into the student view and back, as does the menu; the XML never changes',
  { tag: '@webkit' },
  async ({ page }) => {
    await choiceWithKey(page);
    const before = await xml(page);
    await page.locator('.qe-ix-row input').nth(1).focus();
    await press(page, 'Control+Shift+F2');
    await expect(frame(page)).toHaveClass(/qe-trying/);
    await expect(frame(page).locator('.qe-object-tab')).toContainText('trying as a student');
    // Focus goes to the first control of the student view.
    await expect.poll(async () => (await active(page)).tag).toBe('INPUT');
    await expect(page.getByRole('status').filter({ hasText: 'Trying' }).first()).toContainText(
      'Esc returns to editing',
    );

    // A wrong answer, then the correct one.
    await page.getByRole('radio', { name: 'Xanthophyll' }).check();
    await page.getByRole('button', { name: 'Submit' }).last().click();
    await expectFocusNotBody(page, 'check');
    await expect(frame(page).locator('[data-try="result"]')).toContainText('not correct');
    await page.getByRole('button', { name: 'Fill in the correct answer' }).click();
    await page.getByRole('button', { name: 'Submit' }).last().click();
    await expect(frame(page).locator('[data-try="result"]')).toContainText(
      'Score 1 of 1 · correct',
    );
    await expectNoAxeViolations(page, 'try it');

    // Esc returns to editing, focus on the object.
    await press(page, 'Escape');
    await expect(frame(page)).not.toHaveClass(/qe-trying/);
    await expect.poll(async () => (await active(page)).role).toBe('group');
    expect(await xml(page)).toBe(before);

    // The menu entry and the button do the same.
    await runCommand(page, 'Try it');
    await expect(frame(page)).toHaveClass(/qe-trying/);
    await page.getByRole('button', { name: 'Back to editing' }).click();
    await expectFocusNotBody(page, 'back to editing');
    await expect(frame(page)).not.toHaveClass(/qe-trying/);
  },
);
