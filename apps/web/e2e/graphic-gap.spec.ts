import { expect, test, type Page } from './fixtures';
import { expectFocusNotBody, expectNoAxeViolations, newItem, openApp, press } from './helpers';

const frame = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');
const stage = (page: Page) => frame(page).getByRole('application');
const rows = (page: Page) => frame(page).locator('.qe-gx-row');
const pieces = (page: Page) => frame(page).locator('.qe-gg-piece');
const cells = (page: Page) => frame(page).locator('[data-gg-cell]');

const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

/** Insert › Question › Drag pictures onto a picture; the dialog asks for the picture first. */
async function insertGapMatch(page: Page, withPictures = false): Promise<void> {
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: 'Drag pictures onto a picture' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.locator('[data-control-id="graphic.dialog.src"]').fill('images/leaf.png');
  await page.locator('[data-control-id="graphic.dialog.alt"]').fill('A leaf');
  await page.locator('[data-control-id="graphic.dialog.width"]').fill('600');
  await page.locator('[data-control-id="graphic.dialog.height"]').fill('380');
  if (withPictures)
    await page
      .locator('[data-control-id="graphic.dialog.pieces"]')
      .fill('images/sun.svg\nimages/co2.svg');
  await dialog.getByRole('button', { name: 'Insert' }).click();
  await expect(dialog).toBeHidden();
  await expect(frame(page)).toHaveCount(1);
}

/** Two points with the pen from the keyboard, then Enter: a rectangle in the first not drawn row. */
async function drawRect(page: Page, right = 8, down = 4): Promise<void> {
  await stage(page).focus();
  await press(page, 'Space');
  for (let i = 0; i < right; i += 1) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < down; i += 1) await page.keyboard.press('ArrowDown');
  await press(page, 'Space');
  await press(page, 'Enter');
}

test.describe('graphic gap match on the page', () => {
  test('the dialog asks for the picture first; inserting makes one label and one area not drawn yet', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Drag pictures onto a picture' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/decorative/i)).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog.getByRole('alert').first()).toBeVisible();
    await expect(frame(page)).toHaveCount(0);
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'dialog cancelled');

    await insertGapMatch(page);
    await expect(frame(page)).toHaveAttribute('role', 'group');
    await expect(frame(page)).toHaveAttribute('aria-label', /Drag pictures onto a picture.*A leaf/);
    await expect(page.locator('.qe-gx-prompt')).toBeFocused();
    await expect(pieces(page)).toHaveCount(1);
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('not drawn yet');
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-graphic-gap-match-interaction');
    expect(xml).toContain('max-associations="1"');
    expect(xml).toContain('data-qte-not-drawn="true"');
    expect(xml).toMatch(/<qti-gap-text[^>]*match-max="1"[^>]*>Label<\/qti-gap-text>/);
  });

  test('ticked pictures start undescribed (ALT-01): the row asks, the problem is listed, typing fixes it', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertGapMatch(page, true);
    await expect(pieces(page)).toHaveCount(2);
    const first = pieces(page).first().locator('[data-gg="text"]');
    await expect(first).toHaveAttribute('placeholder', 'Describe this picture');
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await expect(page.locator('.qe-problems')).toContainText(/description|alt/i);
    await first.focus();
    await page.keyboard.type('Sun');
    expect(await xmlView(page)).toContain('alt="Sun"');
  });

  test('the grid of pairs: native checkboxes, arrows move, Space toggles; match-max and max-associations follow', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertGapMatch(page);
    await drawRect(page, 8, 4);
    await rows(page).first().locator('[data-gx="name"]').fill('Top of the leaf');
    // a second area
    await frame(page).getByRole('button', { name: 'Add area' }).click();
    await stage(page).focus();
    await press(page, 'Space');
    for (let i = 0; i < 20; i += 1) await page.keyboard.press('ArrowRight');
    await press(page, 'Space');
    await press(page, 'Enter');
    await expect(rows(page)).toHaveCount(2);
    await expect(cells(page)).toHaveCount(2);
    const table = frame(page).getByRole('table', { name: 'Correct pairs' });
    await expect(table).toBeVisible();
    const first = cells(page).first();
    await expect(first).toHaveAccessibleName(/goes on/);
    await first.focus();
    await press(page, 'Space');
    await expect(first).toBeChecked();
    await expect(page.locator('[data-announcer]')).toContainText('Pair added');
    await press(page, 'ArrowRight');
    await expect(cells(page).nth(1)).toBeFocused();
    // The same label on a second area raises its match-max (MINMAX-03).
    await press(page, 'Space');
    await expect(page.locator('[data-announcer]')).toContainText(/can now be used 2 times/);
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-value>P1 A1</qti-value>');
    expect(xml).toContain('<qti-value>P1 A2</qti-value>');
    expect(xml).toMatch(/<qti-gap-text[^>]*match-max="2"/);
    expect(xml).toContain('max-associations="2"');
    expect(xml).toContain('base-type="directedPair"');
    await expectFocusNotBody(page, 'grid');
  });

  test('pieces: Enter adds a label, Alt+Shift moves, Backspace on an empty label removes, the last stays', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertGapMatch(page);
    const first = pieces(page).first().locator('[data-gg="text"]');
    await first.fill('CO₂');
    await press(page, 'Enter');
    await expect(pieces(page)).toHaveCount(2);
    await page.keyboard.type('Sun');
    await press(page, 'Alt+Shift+ArrowUp');
    await expect(pieces(page).first().locator('[data-gg="text"]')).toHaveValue('Sun');
    await expect(pieces(page).first().locator('[data-gg="text"]')).toBeFocused();
    await pieces(page).nth(1).locator('[data-gg="text"]').fill('');
    await pieces(page).nth(1).locator('[data-gg="text"]').press('Backspace');
    await expect(pieces(page)).toHaveCount(1);
    await pieces(page).first().locator('[data-gg="text"]').fill('');
    await pieces(page).first().locator('[data-gg="text"]').press('Backspace');
    await expect(pieces(page)).toHaveCount(1);
    await expect(frame(page).locator('[data-gg="remove"]')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  test('whole picture is not offered (HOT-01), with its reason', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertGapMatch(page);
    // By keyboard: a click on a row below the fold is moved by the scroll that focus causes.
    await rows(page).first().locator('[data-gx="shape"]').focus();
    await press(page, 'Enter');
    const whole = page.getByRole('menuitemradio', { name: /whole picture/i });
    await expect(whole).toHaveAttribute('aria-disabled', 'true');
    await expect(whole).toContainText(/cannot have a whole-picture/);
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'shape menu closed');
  });

  test('Properties: the tables of numbers have column heads (walkthrough 8)', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertGapMatch(page);
    await press(page, 'Escape');
    const heads = page.locator('.qe-props-items thead th[scope="col"]');
    await expect(heads.first()).toBeVisible();
    await expect(heads.filter({ hasText: 'Starts at top' }).first()).toBeVisible();
    await expect(heads.filter({ hasText: 'At most' }).first()).toBeVisible();
  });

  test('Properties: max-associations follows the areas until it is set, then follows again', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertGapMatch(page);
    await press(page, 'Escape');
    const max = page.locator('[data-control-id="graphic.gap.maxAssociations"]');
    await expect(max).toHaveValue('1');
    await max.fill('3');
    expect(await xmlView(page)).toContain('max-associations="3"');
    await press(page, 'Escape');
    await page.locator('[data-control-id="graphic.gap.followAreas"]').click();
    expect(await xmlView(page)).toContain('max-associations="1"');
  });

  test("Try it: choose a piece, then an area; the score is the engine's", async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertGapMatch(page);
    await drawRect(page);
    await rows(page).first().locator('[data-gx="name"]').fill('Top of the leaf');
    await cells(page).first().check();
    await press(page, 'Control+Shift+F2');
    await frame(page).getByRole('button', { name: 'Label', pressed: false }).click();
    await frame(page).getByRole('button', { name: 'Top of the leaf' }).click();
    await frame(page).getByRole('button', { name: 'Submit' }).click();
    await expect(frame(page).getByRole('status')).toContainText(/1 of 1|correct/i);
    await press(page, 'Escape');
    await expect(frame(page)).toBeFocused();
  });

  test('axe and the accessibility tree of the object', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertGapMatch(page, true);
    await drawRect(page);
    await rows(page).first().locator('[data-gx="name"]').fill('Top of the leaf');
    await expectNoAxeViolations(page, 'graphic gap match object');
    const snapshot = await frame(page).ariaSnapshot();
    expect(snapshot).toContain('group "Drag pictures onto a picture');
    expect(snapshot).toContain('application');
    expect(snapshot).toContain('table "Correct pairs"');
    expect(snapshot).toMatch(/columnheader/);
    expect(snapshot).toMatch(/rowheader/);
    expect(snapshot).toMatch(/checkbox "[^"]* goes on [^"]*"/);
  });
});
