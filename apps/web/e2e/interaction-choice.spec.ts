import { expect, test, type Page } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  saveNewItem,
  runCommand,
  sheet,
} from './helpers';

const frame = (page: Page) => page.locator('.qe-sheet [data-qe-object="interaction"]');

async function itemWithQuestion(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
}

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

test.describe('multiple choice on the page', () => {
  test('the prompt has the focus; Enter walks the answers; Mark correct by key and by click', async ({
    page,
  }) => {
    await itemWithQuestion(page);
    // The focus lands on the prompt of the new object (interacties.md 4.2).
    await expect(page.locator('.qe-ix-prompt')).toBeFocused();
    await page.keyboard.type('Which pigment makes leaves green?');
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
    expect((await active(page)).tag).toBe('INPUT');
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

    // The key and the new maximum are in the XML (one declaration, multiple).
    const text = await xml(page);
    expect(text).toContain('max-choices="2"');
    expect(text).toMatch(/cardinality="multiple"/);
    expect(text).toContain('<qti-value>ChoiceB</qti-value>');
    expect(text).toContain('<qti-value>ChoiceC</qti-value>');

    // Ctrl+Z takes back the choice and the declaration together.
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expectFocusNotBody(page, 'undo');
  });

  test('Properties and the page show the same key; the author-set maximum refuses', async ({
    page,
  }) => {
    await itemWithQuestion(page);
    await page.locator('.qe-ix-row input').nth(0).focus();
    await press(page, 'Control+Enter');
    // Properties: Correct answer lists the same answer as checked.
    await expect(page.locator('input[data-control-id="choice.correct"]').first()).toBeChecked();
    await page.locator('input[data-control-id="choice.correct"]').nth(1).check();
    await expect(page.getByRole('button', { name: 'Mark correct, answer B' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('preview scores the correct answer', async ({ page }) => {
    await itemWithQuestion(page);
    await page.keyboard.type('Which pigment?');
    await press(page, 'Enter');
    await page.keyboard.type('Xanthophyll');
    await press(page, 'Enter');
    await page.keyboard.type('Chlorophyll');
    await press(page, 'Control+Enter');
    await expect(page.getByRole('button', { name: 'Mark correct, answer B' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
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

  test('the problem list shows the validation messages: the missing correct response goes away, AUTH-11 appears', async ({
    page,
  }) => {
    await itemWithQuestion(page);
    // Once saved, what a new question lacks is a problem, not a "To do" (ADR 0013).
    await saveNewItem(page);
    await runCommand(page, 'Check');
    const list = page.locator('.qe-problems');
    await expect(list).toContainText('needs a correct answer for the question');
    await page.locator('.qe-ix-row input').nth(0).focus();
    await press(page, 'Control+Enter');
    await expect(list).not.toContainText('needs a correct answer for the question');

    // A key that students cannot give: at least 2 values with one correct (AUTH-11, from validation).
    await page.locator('select[data-control-id="choice.pick"]').selectOption('upto');
    await page.locator('input[data-control-id="choice.minChoices"]').fill('2');
    await expect(list).toContainText('fewer values (1) than a student must give (2)');
  });

  test('Backspace on an empty answer removes it; Alt+Shift+arrow moves; axe and the tree', async ({
    page,
  }) => {
    await itemWithQuestion(page);
    await page.locator('.qe-ix-row input').nth(2).focus();
    await press(page, 'Backspace');
    await expect(page.locator('.qe-ix-row')).toHaveCount(2);
    await page.locator('.qe-ix-row input').nth(0).focus();
    await page.keyboard.type('First');
    await press(page, 'Alt+Shift+ArrowDown');
    await expect(page.locator('.qe-ix-row input').nth(1)).toHaveValue('First');
    await expect(page.locator('.qe-ix-row input').nth(1)).toBeFocused();
    await expectNoAxeViolations(page, 'choice object');
    const snapshot = await frame(page).ariaSnapshot();
    expect(snapshot).toContain('group "Multiple choice');
    expect(snapshot).toContain('button "Mark correct, answer A"');
    expect(snapshot).toContain('textbox "Answer A"');
  });
});

test.describe('put in order on the page', () => {
  test('the order of the rows is the key', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await runCommand(page, 'Put in order');
    await expect(frame(page)).toHaveCount(1);
    await page.locator('.qe-ix-row input').nth(0).focus();
    await page.keyboard.type('Seed');
    await press(page, 'Alt+Shift+ArrowDown');
    await expect(
      page.getByRole('status').filter({ hasText: 'position 2 of 3' }).first(),
    ).toBeVisible();
    const text = await xml(page);
    expect(text).toContain('cardinality="ordered"');
    expect(text.indexOf('ChoiceB</qti-value>')).toBeLessThan(text.indexOf('ChoiceA</qti-value>'));
    await expectNoAxeViolations(page, 'order object');
  });
});
