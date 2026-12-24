import { expect, test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  newItem,
  openApp,
  press,
  runCommand,
  sheet,
} from './helpers';

const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

const chip = (page: Page) => sheet(page).locator('.qe-chip');
const popover = (page: Page) => page.locator('.qe-popover');

async function withHint(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Stuck on the floor plan? ');
  await runCommand(page, 'Hint button');
  await expect(popover(page)).toBeVisible();
}

test.describe('Hint button', () => {
  test('one step: button, hint block, adaptive item and scoring; Ctrl+Z takes all of it back', async ({
    page,
  }) => {
    await withHint(page);
    await expect(popover(page)).toHaveAttribute('role', 'dialog');
    await expect(
      page.getByRole('group', { name: 'What happens, as a sentence with fields' }),
    ).toBeVisible();
    await expect(popover(page).getByRole('checkbox')).toBeChecked();
    await expectNoAxeViolations(page, 'hint popover open');
    await press(page, 'Escape');
    await expect(popover(page)).toHaveCount(0);
    await expect(chip(page)).toBeFocused();
    await expect(chip(page)).toHaveAccessibleName(
      /^Hint button “Show hint”\. Does not count as an attempt/,
    );
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-end-attempt-interaction');
    expect(xml).toContain('count-attempt="false"');
    expect(xml).toContain('adaptive="true"');
    expect(xml).toContain('identifier="HINT_HINTREQUEST"');
    expect(xml).toContain('completionStatus');
    await expectFocusNotBody(page, 'after the XML view');
    await expectNoAxeViolations(page, 'hint chip');
    await press(page, 'Control+z');
    const after = await xmlView(page);
    expect(after).not.toContain('qti-end-attempt');
    expect(after).not.toContain('qti-feedback-block');
    expect(after).not.toContain('adaptive="true"');
    await expectFocusNotBody(page, 'after undo');
  });

  test('keyboard: the sentence fields in order, Tab from a changed field lands on the next one', async ({
    page,
  }) => {
    await withHint(page);
    const text = popover(page).getByRole('textbox', { name: 'Text on the button' });
    await expect(text).toBeFocused();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Need a hint');
    await press(page, 'Tab');
    await expect(
      popover(page).getByRole('combobox', { name: 'What the button does' }),
    ).toBeFocused();
    await press(page, 'Tab');
    await expect(
      popover(page).getByRole('combobox', { name: 'Counts as an attempt' }),
    ).toBeFocused();
    await popover(page).getByRole('combobox', { name: 'Counts as an attempt' }).selectOption('yes');
    await press(page, 'Escape');
    const xml = await xmlView(page);
    expect(xml).toContain('title="Need a hint"');
    expect(xml).toContain('count-attempt="true"');
  });

  test('Try it in the popover: the hint does not finish the item, handing in does', async ({
    page,
  }) => {
    await withHint(page);
    await popover(page).getByRole('button', { name: 'Try it' }).click();
    await popover(page).getByRole('button', { name: 'Press the button' }).click();
    await expect(popover(page).getByRole('status')).toContainText('The item is not finished');
    await popover(page)
      .getByRole('button', { name: 'Hand in the answers (without the button)' })
      .click();
    await expect(popover(page).getByRole('status')).toContainText('The item is finished');
  });

  test('feedback after pressing: the button adds the block, the cursor types in it, Try it shows it (B3)', async ({
    page,
  }) => {
    await withHint(page);
    await popover(page).getByRole('button', { name: 'Add feedback after pressing' }).click();
    await expect(popover(page)).toHaveCount(0);
    await page.keyboard.type('Read the floor plan from left to right.');
    const xml = await xmlView(page);
    expect(xml).toContain('identifier="END_HINTREQUEST"');
    expect(xml).toMatch(/END_HINTREQUEST[\s\S]*Read the floor plan from left to right\./);
    expect(xml).toMatch(/<qti-base-value base-type="identifier">END_HINTREQUEST</);
    await chip(page).focus();
    await press(page, 'Enter');
    await expect(popover(page)).toBeVisible();
    await expect(
      popover(page).getByRole('button', { name: 'Go to the feedback after pressing' }),
    ).toBeVisible();
    await popover(page).getByRole('button', { name: 'Try it' }).click();
    await popover(page).getByRole('button', { name: 'Press the button' }).click();
    await expect(popover(page).getByRole('status')).toContainText(
      'The feedback after pressing is shown.',
    );
    await expectNoAxeViolations(page, 'hint popover with feedback after pressing');
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'after the popover');
  });

  test('finishing the question removes the hint block; Delete removes the button and the rest', async ({
    page,
  }) => {
    await withHint(page);
    await popover(page)
      .getByRole('combobox', { name: 'What the button does' })
      .selectOption('finish');
    await press(page, 'Escape');
    let xml = await xmlView(page);
    expect(xml).not.toContain('qti-feedback-block');
    expect(xml).toContain('completionStatus');
    // Finishing is an attempt that counts (info§5.45.3) and completes the item.
    expect(xml).toContain('count-attempt="true"');
    await press(page, 'Delete');
    await expect(chip(page)).toHaveCount(0);
    xml = await xmlView(page);
    expect(xml).not.toContain('qti-end-attempt');
    expect(xml).not.toContain('completionStatus');
    await expectFocusNotBody(page, 'after Delete');
  });

  test('turning "answer again" off makes the item non-adaptive and drops the hint rules', async ({
    page,
  }) => {
    await withHint(page);
    await popover(page).getByRole('checkbox').uncheck();
    await press(page, 'Escape');
    const xml = await xmlView(page);
    expect(xml).not.toContain('adaptive="true"');
    expect(xml).not.toContain('completionStatus');
  });
});
