import { expect, test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  newItem,
  openApp,
  press,
  runCommand,
} from './helpers';

const frame = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');
const stage = (page: Page) => frame(page).getByRole('application').first();
const rows = (page: Page) => frame(page).locator('.qe-gx-row');

const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

async function insertWith(page: Page, menu: string, src: string, alt: string): Promise<void> {
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: menu }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.locator('[data-control-id="graphic.dialog.src"]').fill(src);
  await page.locator('[data-control-id="graphic.dialog.alt"]').fill(alt);
  await page.locator('[data-control-id="graphic.dialog.width"]').fill('600');
  await page.locator('[data-control-id="graphic.dialog.height"]').fill('400');
  await dialog.getByRole('button', { name: 'Insert' }).click();
  await expect(dialog).toBeHidden();
  await expect(frame(page)).toHaveCount(1);
}

const insertSelectPoint = (page: Page) =>
  insertWith(page, 'Click a point on a picture', 'images/sun.png', 'The sun over a field');
const insertPosition = (page: Page) =>
  insertWith(page, 'Place an object on a picture', 'images/room.png', 'A room with a floor');

/** `T` on the pen: the correct point is here (a new row with a circle when no area is here). */
async function putPoint(page: Page, right: number, down: number): Promise<void> {
  await stage(page).focus();
  for (let i = 0; i < right; i += 1) await page.keyboard.press('Shift+ArrowRight');
  for (let i = 0; i < down; i += 1) await page.keyboard.press('Shift+ArrowDown');
  await press(page, 't');
}

test.describe('select point on the page', () => {
  test('inserting needs a picture and a description; there is no area to start with', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertSelectPoint(page);
    await expect(frame(page)).toHaveAttribute('role', 'group');
    await expect(frame(page)).toHaveAttribute(
      'aria-label',
      /Click a point on a picture.*The sun over a field/,
    );
    await expect(rows(page)).toHaveCount(0);
    await expect(page.locator('.qe-gx-prompt')).toBeFocused();
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-select-point-interaction');
    expect(xml).toContain('max-choices="1"');
    expect(xml).toContain('base-type="point"');
    expect(xml).not.toContain('qti-area-mapping');
    expect(xml).not.toContain('qti-correct-response');
  });

  test('T puts the correct point: a row with its circle, the key and the area mapping', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertSelectPoint(page);
    await putPoint(page, 4, 3);
    await expect(rows(page)).toHaveCount(1);
    // Rows have no name field: the row describes the shape and its correct point.
    await expect(rows(page).first().locator('[data-gx="name"]')).toHaveCount(0);
    await expect(rows(page).first()).toContainText('correct point');
    await expectFocusNotBody(page, 'correct point set');
    const xml = await xmlView(page);
    expect(xml).toMatch(/<qti-value>\d+ \d+<\/qti-value>/);
    expect(xml).toContain('<qti-area-mapping default-value="0" upper-bound="1">');
    expect(xml).toMatch(
      /<qti-area-map-entry coords="\d+,\d+,30" mapped-value="1" shape="circle"\/>/,
    );
    expect(xml).toContain('map_response_point');
  });

  test('a double click puts a point with a circle; the key and rows follow, Ctrl+Z takes it back', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertSelectPoint(page);
    await frame(page)
      .locator('.qe-canvas-svg')
      .dblclick({ position: { x: 200, y: 150 } });
    await expect(rows(page)).toHaveCount(1);
    await expectFocusNotBody(page, 'double click');
    expect(await xmlView(page)).toContain('qti-area-map-entry');
    await press(page, 'Control+z');
    await expectFocusNotBody(page, 'undo');
    await expect(rows(page)).toHaveCount(0);
  });

  test('Up to 2: three rows give three entries and two points, 0.500001 each', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertSelectPoint(page);
    await page.locator('[data-control-id="graphic.selectPoint.pick"]').selectOption('upto');
    await expect(page.locator('[data-control-id="graphic.selectPoint.maxChoices"]')).toHaveValue(
      '2',
    );
    for (const [r, d] of [
      [0, 0],
      [8, 0],
      [8, 6],
    ] as const) {
      await putPoint(page, r, d);
    }
    await expect(rows(page)).toHaveCount(3);
    const xml = await xmlView(page);
    expect(xml).toContain('max-choices="2"');
    expect(xml).toContain('cardinality="multiple"');
    expect(xml.match(/mapped-value="0\.500001"/g)).toHaveLength(3);
    expect(xml.match(/<qti-value>\d+ \d+<\/qti-value>/g)).toHaveLength(2);
  });

  test('Properties: the correct point can be typed and moved inside its area', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertSelectPoint(page);
    await putPoint(page, 2, 2);
    await rows(page).first().locator('[data-gx="pen"]').focus();
    await expect(page.locator('[data-control-id="graphic.selectPoint.pointX"]')).toBeVisible();
    await page.locator('[data-control-id="graphic.selectPoint.pointX"]').fill('590');
    await expect(page.locator('[data-control-id="graphic.selectPoint.moveInside"]')).toBeVisible();
    await page.locator('[data-control-id="graphic.selectPoint.moveInside"]').click();
    await expect(page.locator('[data-control-id="graphic.selectPoint.moveInside"]')).toHaveCount(0);
    await expectFocusNotBody(page, 'moved inside');
  });

  test("Try it: click a point; the explanation and the engine's score", async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertSelectPoint(page);
    await putPoint(page, 0, 0);
    await press(page, 'Control+Shift+F2');
    const check = page.locator('[data-try="check"]');
    await expect(check).toBeVisible();
    await page.locator('[data-try="fill"]').click();
    await check.click();
    await expect(page.locator('[data-try="result"]')).toContainText('1');
    await expect(page.locator('.qe-try-info')).toContainText('inside correct area 1');
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'back to editing');
  });

  test('axe and the accessibility tree', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertSelectPoint(page);
    await putPoint(page, 3, 3);
    await expectNoAxeViolations(page, 'select point');
    const snapshot = await frame(page).ariaSnapshot();
    expect(snapshot).toContain('group "Click a point on a picture');
    expect(snapshot).toContain('application');
  });
});

test.describe('position object on the page', () => {
  test('inserting makes a stage with one object that is not placed yet', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertPosition(page);
    await expect(frame(page)).toHaveAttribute(
      'aria-label',
      /Place an object on a picture.*A room with a floor/,
    );
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('not placed yet');
    await runCommand(page, 'Check');
    // The object's picture has no description yet (ALT-01).
    await expect(page.locator('.qe-problems')).toContainText(/describe|description|alt/i);
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-position-object-stage');
    expect(xml).toContain('<qti-position-object-interaction');
    expect(xml).not.toContain('qti-area-mapping');
    expect(xml).toContain('data-qte-needs-description="true"');
  });

  test('T places the object: a circle around the point, key and mapping; Close enough by Properties', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertPosition(page);
    await stage(page).focus();
    for (let i = 0; i < 3; i += 1) await page.keyboard.press('Shift+ArrowRight');
    await press(page, 't');
    await expectFocusNotBody(page, 'placed');
    await expect(rows(page).first()).toContainText('within');
    await rows(page).first().locator('[data-gx="pen"]').focus();
    await page.locator('[data-control-id="graphic.position.tolerance"]').fill('40');
    const xml = await xmlView(page);
    expect(xml).toMatch(/<qti-value>\d+ \d+<\/qti-value>/);
    expect(xml).toMatch(
      /<qti-area-map-entry coords="\d+,\d+,40" mapped-value="1" shape="circle"\/>/,
    );
    expect(xml).toContain('upper-bound="1"');
    expect(xml).not.toContain('center-point');
  });

  test('Add object… asks for its picture; a second object has its own declaration', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertPosition(page);
    await page.getByRole('button', { name: 'Add object…' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.locator('[data-control-id="graphic.dialog.src"]').fill('images/pot.png');
    await page.locator('[data-control-id="graphic.dialog.alt"]').fill('A plant in a pot');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog).toBeHidden();
    await expect(rows(page)).toHaveCount(2);
    await expectFocusNotBody(page, 'object added');
    const xml = await xmlView(page);
    expect(xml.match(/<qti-position-object-interaction/g)).toHaveLength(2);
    expect(xml.match(/<qti-response-declaration/g)).toHaveLength(2);
  });

  test('axe and the accessibility tree', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertPosition(page);
    await expectNoAxeViolations(page, 'position object');
    const snapshot = await frame(page).ariaSnapshot();
    expect(snapshot).toContain('group "Place an object on a picture');
  });
});
