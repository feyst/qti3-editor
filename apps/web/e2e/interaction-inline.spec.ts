import { expect, test, type Page } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  newItem,
  openApp,
  press,
  runCommand,
  sheet,
} from './helpers';

// What the answers become in XML (and that deleting takes the declaration along) is vitest
// (editor/test/interactions/inline*, menus, shell/interactionProps/inline).

/** Types a sentence and selects its last word with the keyboard. */
async function sentenceWithSelectedWord(page: Page): Promise<void> {
  await runCommand(page, 'New item');
  await expect.poll(async () => (await active(page)).role).toBe('document');
  await page.keyboard.type('Leaves use sunlight');
  await press(page, 'Shift+Control+ArrowLeft');
}

const chip = (page: Page) => sheet(page).locator('.qe-chip');
const popover = (page: Page) => page.locator('.qe-popover');

test('a dropdown and a short answer in the text: popover, Esc back to the chip, Delete, Try it, Tab stays inside, axe', async ({
  page,
}) => {
  await test.step('popover on option 2, Esc back to the chip', async () => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Leaves use sunlight');
    await press(page, 'Shift+Control+ArrowLeft');
    await runCommand(page, 'Dropdown in text');
    await expect(popover(page)).toBeVisible();
    await expect(popover(page)).toHaveAttribute('role', 'dialog');
    await expect.poll(async () => (await active(page)).label).toBe('Answer 2');
    await page.keyboard.type('water');
    await press(page, 'Enter');
    await page.keyboard.type('soil');
    await expectNoAxeViolations(page, 'dropdown popover open');
    await press(page, 'Escape');
    await expect(popover(page)).toHaveCount(0);
    await expect(chip(page)).toBeFocused();
    await expect(chip(page)).toHaveAccessibleName(/^Dropdown, 3 answers, correct: sunlight/);
    await expect(chip(page)).toHaveText('sunlight ✓');
    await expectFocusNotBody(page, 'after Esc');
  });
  await test.step('the chip has a name and a role; the options are words only', async () => {
    // Role and name come from the accessibility tree (Playwright's role queries use it).
    await expect(
      sheet(page).getByRole('button', {
        name: 'Dropdown, 3 answers, correct: sunlight. Enter to edit.',
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByRole('document', { name: 'Item text' })).toBeVisible();
    await chip(page).focus();
    await press(page, 'Enter');
    await expect(popover(page).getByRole('button', { name: /^Picture/ })).toHaveCount(0);
    await expect(popover(page)).toContainText('hold words only');
  });
  await test.step('Delete removes the object and its declaration, Ctrl+Z brings both back', async () => {
    await press(page, 'Escape');
    await press(page, 'Delete');
    await expect(chip(page)).toHaveCount(0);
    await expectFocusNotBody(page, 'after Delete');
    await press(page, 'Control+z');
    await expect(chip(page)).toHaveCount(1);
  });
  await test.step('accepted answers', async () => {
    await sentenceWithSelectedWord(page);
    await runCommand(page, 'Short answer');
    await expect(popover(page)).toBeVisible();
    await expect.poll(async () => (await active(page)).label).toBe('The correct answer');
    await press(page, 'Enter');
    await page.keyboard.type('light');
    await press(page, 'Enter'); // a new row: the popover is drawn again
    // A new answer box ignores capitals from the start: teachers expect "Light" to count.
    await expect(page.getByRole('checkbox', { name: 'Ignore capitals' })).toBeChecked();
    await expect(popover(page).getByText(/Each one gives full points/)).toBeVisible();
    await expectNoAxeViolations(page, 'answer box popover');
    await press(page, 'Escape');
    await expect(chip(page)).toBeFocused();
    await expect(chip(page)).toHaveAccessibleName(
      /^Answer box, sunlight \+1: accepts sunlight, light/,
    );
  });
  await test.step('Try it in the popover, and Tab stays inside', async () => {
    await chip(page).focus();
    await press(page, 'Enter');
    await expect(popover(page)).toBeVisible();
    await page.getByRole('textbox', { name: 'Type an answer' }).fill('water');
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(popover(page).getByRole('status')).toContainText('not correct');
    await page.getByRole('button', { name: 'Fill in the correct answer' }).click();
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(popover(page).getByRole('status')).toContainText('correct');
    await expectFocusNotBody(page, 'Try it');
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press('Tab');
      await expect
        .poll(
          async () => await page.evaluate(() => !!document.activeElement?.closest('.qe-popover')),
        )
        .toBe(true);
    }
  });
  await test.step('with the mouse: a click opens the answer box, typing never replaces it (walkthrough web H1)', async () => {
    await press(page, 'Escape');
    await runCommand(page, 'New item');
    await expect.poll(async () => (await active(page)).role).toBe('document');
    await runCommand(page, 'Short answer');
    await page.keyboard.type('What is the capital?');

    // The problem in the list opens the answer box too.
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await page.locator('.qe-problem', { hasText: 'correct answer' }).click();
    await expect(popover(page)).toBeVisible();
    await expect.poll(async () => (await active(page)).label).toBe('The correct answer');
    await press(page, 'Escape');

    await chip(page).click();
    await expect(popover(page)).toBeVisible();
    await expect.poll(async () => (await active(page)).label).toBe('The correct answer');
    await page.keyboard.type('Amsterdam');
    await press(page, 'Escape');
    await expect(chip(page)).toHaveAccessibleName(/^Answer box, Amsterdam/);
    await press(page, 'Enter');
    await expect(popover(page)).toBeVisible();
    await press(page, 'Escape');

    await sheet(page).locator('p').first().click();
    const panel = page.locator('[data-control-id="textEntry.correct"]');
    await chip(page).click();
    await press(page, 'Escape');
    await expect(panel).toBeVisible();
    await panel.click();
    await expect(popover(page)).toBeVisible();
    await press(page, 'Escape');
    await expect(chip(page)).toHaveCount(1);
    await expect(chip(page)).toHaveAccessibleName(/^Answer box, Amsterdam/);
  });
});
