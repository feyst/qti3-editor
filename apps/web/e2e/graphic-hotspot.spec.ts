import { expect, test, type Page } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  newItem,
  openApp,
  press,
} from './helpers';

const frame = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');
const stage = (page: Page) => frame(page).getByRole('application');
const rows = (page: Page) => frame(page).locator('.qe-gx-row');

const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

/** Insert › Question › Click areas on a picture: the dialog asks for the picture first. */
async function insertHotspot(
  page: Page,
  alt = 'A plant with flower, leaves and roots',
): Promise<void> {
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: 'Click areas on a picture' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.locator('[data-control-id="graphic.dialog.src"]').fill('images/plant.png');
  await page.locator('[data-control-id="graphic.dialog.alt"]').fill(alt);
  await page.locator('[data-control-id="graphic.dialog.width"]').fill('600');
  await page.locator('[data-control-id="graphic.dialog.height"]').fill('380');
  await dialog.getByRole('button', { name: 'Insert' }).click();
  await expect(dialog).toBeHidden();
  await expect(frame(page)).toHaveCount(1);
}

/** Two points with the pen from the keyboard, then Enter: a rectangle. */
async function drawRect(page: Page, right = 8, down = 4): Promise<void> {
  await stage(page).focus();
  await press(page, 'Space');
  for (let i = 0; i < right; i += 1) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < down; i += 1) await page.keyboard.press('ArrowDown');
  await press(page, 'Space');
  await press(page, 'Enter');
}

test.describe('hotspot on the page', () => {
  test('the dialog asks for the picture and its description first; nothing exists before', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Click areas on a picture' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // No "decorative": students answer on the picture.
    await expect(dialog.getByText(/decorative/i)).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog.getByRole('alert').first()).toBeVisible();
    await expect(frame(page)).toHaveCount(0);
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'dialog cancelled');
    await expect(frame(page)).toHaveCount(0);
  });

  test('inserting makes one area that is not drawn yet; the problem is listed; XML is valid', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertHotspot(page);
    await expect(frame(page)).toHaveAttribute('role', 'group');
    await expect(frame(page)).toHaveAttribute(
      'aria-label',
      /Click areas on a picture.*A plant with flower/,
    );
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('not drawn yet');
    await expect(page.locator('.qe-gx-prompt')).toBeFocused();
    await press(page, 'F7');
    await expect(page.locator('.qe-problems')).toContainText('not drawn yet');
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-hotspot-interaction');
    expect(xml).toContain('data-qte-not-drawn="true"');
    expect(xml).toContain('alt="A plant with flower, leaves and roots"');
  });

  test('the pen draws from the keyboard into the first row; Mark correct by key', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertHotspot(page);
    await drawRect(page);
    await expectFocusNotBody(page, 'after drawing');
    // The focus is on the name of the row that got the drawing.
    await expect(rows(page).first().locator('[data-gx="name"]')).toBeFocused();
    await expect(page.locator('[data-announcer]')).toContainText('added as area 1');
    await page.keyboard.type('Roots');
    await press(page, 'Control+Enter');
    const mark = page.getByRole('button', { name: /Mark correct, “Roots”/ });
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    expect((await active(page)).tag).toBe('INPUT');
    const xml = await xmlView(page);
    expect(xml).toContain('hotspot-label="Roots"');
    expect(xml).toMatch(/shape="rect"/);
    expect(xml).toContain('<qti-value>A1</qti-value>');
    expect(xml).not.toContain('data-qte-not-drawn');
    // The problem of the undrawn area is gone.
    await press(page, 'F7');
    await expect(page.locator('.qe-problems')).not.toContainText('not drawn yet');
  });

  test('a mouse drag draws a rectangle; focus stays in the page (R8)', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertHotspot(page);
    const svg = frame(page).locator('svg').first();
    const box = await svg.boundingBox();
    if (!box) throw new Error('no picture');
    await page.mouse.move(box.x + 80, box.y + 60);
    await page.mouse.down();
    await page.mouse.move(box.x + 200, box.y + 140, { steps: 6 });
    await page.mouse.up();
    await expectFocusNotBody(page, 'after the drag');
    await expect(rows(page).first().locator('[data-gx="name"]')).toBeFocused();
    expect(await xmlView(page)).toMatch(/shape="rect"/);
  });

  test('rows: Enter adds a row, Backspace on an empty not drawn name removes it, the last stays', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertHotspot(page);
    await rows(page).first().locator('[data-gx="name"]').focus();
    await page.keyboard.type('Flower');
    await press(page, 'Enter');
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).nth(1).locator('[data-gx="name"]')).toBeFocused();
    await press(page, 'Backspace');
    await expect(rows(page)).toHaveCount(1);
    // The last area cannot go.
    await rows(page).first().locator('[data-gx="name"]').focus();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Backspace');
    await press(page, 'Backspace');
    await expect(rows(page)).toHaveCount(1);
  });

  test('Esc goes back one level: field to the object; Done also; then the block keys work', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertHotspot(page);
    await rows(page).first().locator('[data-gx="name"]').focus();
    await press(page, 'Escape');
    await expect(frame(page)).toBeFocused();
    await expect(frame(page)).toHaveClass(/qe-selected/);
    await rows(page).first().locator('[data-gx="name"]').focus();
    await frame(page).getByRole('button', { name: 'Close' }).click();
    await expect(frame(page)).toBeFocused();
    // Delete on the selected block removes the object, Ctrl+Z puts it back.
    await press(page, 'Delete');
    await expect(frame(page)).toHaveCount(0);
    await press(page, 'Control+z');
    await expect(frame(page)).toHaveCount(1);
  });

  test('the shape menu changes the shape; the row menu opens with Shift+F10', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertHotspot(page);
    await drawRect(page);
    await rows(page).first().locator('[data-gx="shape"]').click();
    const menu = page.getByRole('menu', { name: 'Shape' });
    await expect(menu).toBeVisible();
    await press(page, 'ArrowDown');
    await press(page, 'Enter');
    await expectFocusNotBody(page, 'shape chosen');
    expect(await xmlView(page)).toContain('shape="circle"');
    await rows(page).first().locator('[data-gx="name"]').focus();
    await press(page, 'Shift+F10');
    await expect(page.getByRole('menu')).toBeVisible();
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'menu closed');
  });

  test("Try it: the picture with its areas, names never shown; the score is the engine's", async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertHotspot(page);
    await drawRect(page);
    await page.keyboard.type('Roots');
    await press(page, 'Control+Enter');
    await press(page, 'Control+Shift+F2');
    // The student sees the picture with the outline of the area (user test #4), not its name.
    const picture = frame(page).locator('.qe-try-areas');
    await expect(picture.locator('img')).toHaveAttribute('src', 'images/plant.png');
    await expect(picture).not.toContainText('Roots');
    const area = frame(page).getByRole('button', { name: 'Roots' });
    await expect(area).toHaveAttribute('aria-pressed', 'false');
    await expectNoAxeViolations(page, 'hotspot Try it');
    await area.focus();
    await press(page, 'Space');
    await expect(area).toHaveAttribute('aria-pressed', 'true');
    await frame(page).getByRole('button', { name: 'Submit' }).click();
    await expect(frame(page).getByRole('status')).toContainText(/1 of 1|correct/i);
    await press(page, 'Escape');
    await expect(frame(page)).toBeFocused();
  });

  test('axe and the accessibility tree of the object', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertHotspot(page);
    await drawRect(page);
    await page.keyboard.type('Roots');
    await expectNoAxeViolations(page, 'hotspot object');
    const snapshot = await frame(page).ariaSnapshot();
    expect(snapshot).toContain('group "Click areas on a picture');
    expect(snapshot).toContain('application');
    expect(snapshot).toContain('textbox "Name of area 1"');
    expect(snapshot).toMatch(/button "Mark correct, “Roots”"/);
    expect(snapshot).toMatch(/button "Shape of “Roots”: rectangle/);
  });
});
