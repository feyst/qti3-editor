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

/** Types a sentence and selects its last word with the keyboard. */
async function sentenceWithSelectedWord(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Leaves use sunlight');
  await press(page, 'Shift+Control+ArrowLeft');
}

const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

const chip = (page: Page) => sheet(page).locator('.qe-chip');
const popover = (page: Page) => page.locator('.qe-popover');

test.describe('Dropdown in text', () => {
  test('made from a selected word: popover on option 2, Esc back to the chip', async ({ page }) => {
    await sentenceWithSelectedWord(page);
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
    const xml = await xmlView(page);
    expect(xml).toMatch(/<qti-inline-choice identifier="ChoiceA">sunlight<\/qti-inline-choice>/);
    expect(xml).toMatch(/<qti-inline-choice identifier="ChoiceB">water<\/qti-inline-choice>/);
    expect(xml).toMatch(/<qti-correct-response>\s*<qti-value>ChoiceA<\/qti-value>/);
    expect(xml).toContain('base-type="identifier"');
    await expectFocusNotBody(page, 'after the XML view');
  });

  test('an option has no Picture button; the hint says the answers are words only (ASI 3.0.1 InlineChoiceDType)', async ({
    page,
  }) => {
    await sentenceWithSelectedWord(page);
    await runCommand(page, 'Dropdown in text');
    await expect(popover(page).getByRole('button', { name: /^Picture/ })).toHaveCount(0);
    await expect(popover(page)).toContainText('hold words only');
    await expectNoAxeViolations(page, 'dropdown popover without Picture buttons');
    expect(await xmlView(page)).not.toContain('<img');
  });

  test('the radio marks another option correct; axe is clean with the chip selected', async ({
    page,
  }) => {
    await sentenceWithSelectedWord(page);
    await runCommand(page, 'Dropdown in text');
    await page.getByRole('radio', { name: 'Answer 2 is correct' }).check();
    await expect(page.getByRole('radio', { name: 'Answer 2 is correct' })).toBeChecked();
    await press(page, 'Escape');
    await expectNoAxeViolations(page, 'dropdown chip');
    expect(await xmlView(page)).toMatch(/<qti-value>ChoiceB<\/qti-value>/);
  });

  test('Enter opens the popover, Delete removes the object and its declaration', async ({
    page,
  }) => {
    await sentenceWithSelectedWord(page);
    await runCommand(page, 'Dropdown in text');
    await press(page, 'Escape');
    await press(page, 'Enter');
    await expect(popover(page)).toBeVisible();
    await press(page, 'Escape');
    await press(page, 'Delete');
    await expect(chip(page)).toHaveCount(0);
    await expectFocusNotBody(page, 'after Delete');
    expect(await xmlView(page)).not.toContain('qti-response-declaration');
    await press(page, 'Control+z');
    await expect(chip(page)).toHaveCount(1);
    expect(await xmlView(page)).toContain('qti-response-declaration');
  });

  test('without a selection the empty dropdown is inserted; Properties shows Answer required', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Pick ');
    await runCommand(page, 'Dropdown in text');
    await expect(popover(page)).toBeVisible();
    await press(page, 'Escape');
    await expect(chip(page)).toHaveAccessibleName(/no correct answer yet/);
    await expect(page.locator('[data-control-id="inlineChoice.required"]')).toBeVisible();
  });

  test('the chip is in the accessibility tree with a name and a role', async ({ page }) => {
    await sentenceWithSelectedWord(page);
    await runCommand(page, 'Dropdown in text');
    await press(page, 'Escape');
    // Role and name come from the accessibility tree (Playwright's role queries use it).
    await expect(
      sheet(page).getByRole('button', {
        name: 'Dropdown, 3 answers, correct: sunlight. Enter to edit.',
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByRole('document', { name: 'Item text' })).toBeVisible();
  });
});

test.describe('Short answer (answer box)', () => {
  test('made from a word: accepted answers, Ignore capitals, mapping in the XML', async ({
    page,
  }) => {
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
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-mapping default-value="0">');
    expect(xml).toContain('map-key="sunlight"');
    expect(xml).toContain('map-key="light"');
    expect(xml.match(/case-sensitive="false"/g)).toHaveLength(2);
    expect(xml).toMatch(/<qti-correct-response>\s*<qti-value>sunlight<\/qti-value>/);
    expect(xml).toContain('expected-length="10"');
    expect(xml).toContain('base-type="string"');
  });

  test('Try it checks an answer in the popover', async ({ page }) => {
    await sentenceWithSelectedWord(page);
    await runCommand(page, 'Short answer');
    await page.getByRole('textbox', { name: 'Type an answer' }).fill('water');
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(popover(page).getByRole('status')).toContainText('not correct');
    await page.getByRole('button', { name: 'Fill in the correct answer' }).click();
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(popover(page).getByRole('status')).toContainText('correct');
    await expectFocusNotBody(page, 'Try it');
  });

  test('Try it says how many more accepted answers the fill button fills in the first of', async ({
    page,
  }) => {
    await sentenceWithSelectedWord(page);
    await runCommand(page, 'Short answer');
    await expect.poll(async () => (await active(page)).label).toBe('The correct answer');
    await expect(page.getByRole('button', { name: 'Fill in the correct answer' })).toBeVisible();
    await press(page, 'Enter');
    await page.keyboard.type('light');
    await press(page, 'Enter');
    await expect(
      page.getByRole('button', { name: 'Fill in the correct answer (and 1 more accepted answer)' }),
    ).toBeVisible();
    await page.keyboard.type('glow');
    await press(page, 'Enter');
    await expect(
      page.getByRole('button', {
        name: 'Fill in the correct answer (and 2 more accepted answers)',
      }),
    ).toBeVisible();
  });

  test('Tab stays inside the popover', async ({ page }) => {
    await sentenceWithSelectedWord(page);
    await runCommand(page, 'Short answer');
    for (let i = 0; i < 14; i += 1) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('.qe-popover'))).toBe(
        true,
      );
    }
  });
});

test.describe('Long answer', () => {
  test('block object with a prompt, no key, valid XML pieces', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await runCommand(page, 'Long answer');
    const frame = sheet(page).locator('[data-qe-object="interaction"]');
    await expect(frame).toHaveCount(1);
    await expect.poll(async () => (await active(page)).label).toContain('Question or instruction');
    await page.keyboard.type('Explain photosynthesis.');
    await expectNoAxeViolations(page, 'long answer');
    await expect(frame).toHaveAccessibleName(/Long answer/);
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-extended-text-interaction');
    expect(xml).toContain('expected-lines="8"');
    expect(xml).toContain('Explain photosynthesis.');
    expect(xml).not.toContain('qti-correct-response');
    await press(page, 'Escape');
    await expect(frame).toBeFocused();
  });
});
