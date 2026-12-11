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

// The margin of the page (ADR 0052, decisions 3 and 5): the problems as notes beside the sheet.
const margin = (page: Page) => page.locator('[data-problem-margin]');
const notes = (page: Page) => margin(page).locator('[data-note]');
const rows = (page: Page) => page.locator('.qe-ix-row');
const severities = (page: Page) =>
  notes(page).evaluateAll((els) => els.map((el) => el.getAttribute('data-note-severity')));
const focusedNote = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    const all = [...document.querySelectorAll('[data-problem-margin] [data-note]')];
    return el ? all.indexOf(el) : -1;
  });

async function choiceItem(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  // A new question: no correct answer yet (error) and three empty choices (warnings).
  await expect(notes(page)).toHaveCount(4);
  await expect(notes(page).locator('[data-fix-main]')).toHaveCount(3);
}

test.describe('the margin of the page', () => {
  test('lists the errors first and F8 walks the notes in that order', async ({ page }) => {
    await choiceItem(page);
    expect(await severities(page)).toEqual(['error', 'warning', 'warning', 'warning']);
    await expect(margin(page)).toHaveAccessibleName('In the margin');
    await expect(notes(page).first()).toHaveAttribute('aria-label', /^Error: .*correct response/);

    await press(page, 'F8');
    await expect.poll(() => focusedNote(page)).toBe(0);
    // The page shows the place: the question is selected, the focus stays on the note.
    await expect(sheet(page).locator('[data-qe-object="interaction"]')).toHaveClass(
      /ProseMirror-selectednode|qe-selected/,
    );
    await press(page, 'F8');
    await expect.poll(() => focusedNote(page)).toBe(1);
    await press(page, 'Shift+F8');
    await expect.poll(() => focusedNote(page)).toBe(0);
    await expectNoAxeViolations(page, 'page with notes in the margin');
  });

  test('Tab and Enter solve a note; the focus and F8 go on to the next one', async ({ page }) => {
    await choiceItem(page);
    await expect(rows(page)).toHaveCount(3);
    await press(page, 'F8', 'F8');
    await expect.poll(() => focusedNote(page)).toBe(1);
    await press(page, 'Tab');
    expect((await active(page)).text).toBe('Remove the empty choice');
    await press(page, 'Enter');

    await expect(rows(page)).toHaveCount(2);
    await expect(notes(page)).toHaveCount(3);
    // The note that followed, not the toolbar and not the first note.
    await expect.poll(() => focusedNote(page)).toBe(1);
    await expect(margin(page).locator('[data-margin-status]')).toHaveText(
      'Solved. 3 notes are left.',
    );
    await press(page, 'F8');
    await expect.poll(() => focusedNote(page)).toBe(2);

    // One step of the page: Ctrl+Z brings the choice and its note back.
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expect(rows(page)).toHaveCount(3);
    await expect(notes(page)).toHaveCount(4);
  });

  test('Show where goes to the place in the page; Why names the rule', async ({ page }) => {
    await choiceItem(page);
    const first = notes(page).first();
    await first.locator('summary', { hasText: 'Why' }).click();
    await expect(first).toContainText('Rule RPT-01.');
    // A note about the item as a whole has no place to show.
    await expect(first.locator('[data-note-show]')).toHaveCount(0);
    await notes(page).nth(1).locator('[data-note-show]').click();
    await expectFocusNotBody(page, 'Show where');
    await expect.poll(async () => (await active(page)).role).toBe('group');
    expect((await active(page)).label).toContain('Multiple choice question');
  });

  test('the last note solved leaves the focus in the page', async ({ page }) => {
    await choiceItem(page);
    // Mark a correct answer and fill the choices but one; the last note is solved from the margin.
    await page.locator('input[data-control-id="choice.correct"]').first().check();
    await page.locator('.qe-ix-row input[type="text"]').nth(0).fill('One');
    await page.locator('.qe-ix-row input[type="text"]').nth(1).fill('Two');
    await expect(notes(page)).toHaveCount(1);
    await notes(page).locator('[data-fix-main]').click();
    await expect(notes(page)).toHaveCount(0);
    await expect(rows(page)).toHaveCount(2);
    await expectFocusNotBody(page, 'last note solved');
    await expect(margin(page).locator('[data-margin-status]')).toHaveText(
      'Solved. Nothing is left in the margin.',
    );
  });
});
