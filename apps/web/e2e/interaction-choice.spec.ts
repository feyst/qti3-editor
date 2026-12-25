import { expect, test, type Page } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  sheet,
} from './helpers';

const frame = (page: Page) => page.locator('.qe-sheet [data-qe-object="interaction"]');

// What the answers, the key and max-choices become in XML is vitest (editor/test/interactions/choice,
// shell/interactionProps/choice); here one question is written, changed and answered in the preview.
test('multiple choice: the prompt has the focus; Enter walks the answers; Mark correct by key and by click; rows, axe and score', async ({
  page,
}) => {
  await test.step('write the question and mark the answers', async () => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    // The focus lands on the prompt of the new object (interacties.md 4.2).
    await expect(page.locator('.qe-ix-prompt')).toBeFocused();
    await page.keyboard.type('Which pigment makes leaves green?');
    // The to-do about the correct answer is there until an answer is marked.
    await expect(page.getByText('Give the correct answer.')).toBeVisible();
    await press(page, 'Enter');
    await page.keyboard.type('Xanthophyll');
    await press(page, 'Enter');
    await page.keyboard.type('Chlorophyll');
    await press(page, 'Enter');
    await page.keyboard.type('Carotene');
    await expect(page.locator('.qe-ix-row input').nth(1)).toHaveValue('Chlorophyll');

    // Ctrl+Enter in the answer text marks it correct; focus stays in the answer.
    await page.locator('.qe-ix-row input').nth(1).focus();
    await press(page, 'Control+Enter');
    const mark = page.getByRole('button', { name: 'Mark correct, answer B' });
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await active(page)).tag).toBe('INPUT');
    await expect(page.getByText('Give the correct answer.')).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: 'is correct' }).first()).toContainText(
      '“Chlorophyll” is correct. 1 correct.',
    );

    // A mouse click on the button keeps the focus out of body (R8), also in WebKit.
    await page.getByRole('button', { name: 'Mark correct, answer C' }).click();
    await expectFocusNotBody(page, 'click Mark correct');
    // At max 1 the second correct answer is asked, never silently replaced.
    const offer = page.getByRole('group', { name: 'More than one correct answer' });
    await expect(offer).toBeVisible();
    await expect(offer.getByRole('button').first()).toBeFocused();
    await offer.getByRole('button', { name: 'Let students pick up to 2' }).click();
    await expectFocusNotBody(page, 'let students pick up to 2');
    await expect(page.getByRole('button', { name: 'Mark correct, answer C' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Ctrl+Z takes back the choice and the declaration together.
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expectFocusNotBody(page, 'undo');
  });
  await test.step('a list in Properties has the whole width of the column, its label above it', async () => {
    const select = page.getByRole('combobox', { name: 'Scoring' });
    const label = page.locator('.qe-prop-label').filter({ hasText: /^Scoring$/ });
    const [s, l, panel] = await Promise.all([
      select.boundingBox(),
      label.boundingBox(),
      page.locator('.qe-props, aside').first().boundingBox(),
    ]);
    if (!s || !l || !panel) throw new Error('Scoring list, its label or the panel has no box');
    expect(l.y + l.height).toBeLessThanOrEqual(s.y + 1);
    expect(s.width).toBeGreaterThan(panel.width * 0.8);
    await expect
      .poll(async () => await select.evaluate((el) => el.scrollWidth > el.clientWidth + 1))
      .toBe(false);
  });
  await test.step('Backspace removes an empty answer, Alt+Shift+arrow moves; axe and the tree', async () => {
    const answers = page.locator('.qe-ix-row input');
    await answers.nth(2).fill('');
    await answers.nth(2).press('Backspace');
    await expect(page.locator('.qe-ix-row')).toHaveCount(2);
    await answers.nth(0).focus();
    await press(page, 'Alt+Shift+ArrowDown');
    await expect(answers.nth(1)).toHaveValue('Xanthophyll');
    await expect(answers.nth(1)).toBeFocused();
    await expectNoAxeViolations(page, 'choice object');
    const snapshot = await frame(page).ariaSnapshot();
    expect(snapshot).toContain('group "Multiple choice');
    expect(snapshot).toContain('button "Mark correct, answer A"');
    expect(snapshot).toContain('textbox "Answer A"');
  });
  await test.step('the preview scores the correct answer', async () => {
    const correct = page.getByRole('button', { name: 'Mark correct, answer A' });
    if ((await correct.getAttribute('aria-pressed')) !== 'true') await correct.click();
    await press(page, 'Control+F2');
    await expect.poll(async () => (await active(page)).tag).toBe('QTI-SIMPLE-CHOICE');
    await page.locator('.qe-player-host qti-simple-choice', { hasText: 'Chlorophyll' }).click();
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.locator('[data-attempt="1"] [data-attempt-score]')).toHaveAttribute(
      'data-attempt-score',
      '1',
    );
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'back from preview');
  });
});
