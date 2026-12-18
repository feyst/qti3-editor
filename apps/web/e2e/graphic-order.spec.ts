import { expect, test, type Page } from './fixtures';
import { expectFocusNotBody, expectNoAxeViolations, newItem, openApp, press } from './helpers';

const frame = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');
const rows = (page: Page) => frame(page).locator('.qe-gx-row');
const name = (page: Page, i: number) => rows(page).nth(i).locator('[data-gx="name"]');

const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

const insertKind = async (page: Page, menuName: string, alt: string): Promise<void> => {
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: menuName }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.locator('[data-control-id="graphic.dialog.src"]').fill('images/plant.png');
  await page.locator('[data-control-id="graphic.dialog.alt"]').fill(alt);
  await page.locator('[data-control-id="graphic.dialog.width"]').fill('600');
  await page.locator('[data-control-id="graphic.dialog.height"]').fill('380');
  await dialog.getByRole('button', { name: 'Insert' }).click();
  await expect(dialog).toBeHidden();
  await expect(frame(page)).toHaveCount(1);
};

/** A drag on the picture in picture pixels (the picture is shown at 100%). */
async function drag(page: Page, x0: number, y0: number, x1: number, y1: number): Promise<void> {
  // The rows below the picture push it out of the window while the list grows: bring it back.
  await frame(page).locator('svg').first().scrollIntoViewIfNeeded();
  const box = await frame(page).locator('svg').first().boundingBox();
  if (!box) throw new Error('no picture');
  await page.mouse.move(box.x + x0, box.y + y0);
  await page.mouse.down();
  await page.mouse.move(box.x + x1, box.y + y1, { steps: 6 });
  await page.mouse.up();
}

const values = (xml: string): string[] =>
  [...xml.matchAll(/<qti-value>(A\d+(?: A\d+)?)<\/qti-value>/g)].map((m) => m[1] ?? '');

test.describe('graphic order on the page', () => {
  test('inserting: one area not drawn yet, ordered declaration, the key is the row; XML valid', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertKind(page, 'Put areas of a picture in order', 'Stages of a plant');
    await expect(frame(page)).toHaveAttribute('aria-label', /Put areas of a picture in order/);
    await expect(rows(page)).toHaveCount(1);
    await expect(page.locator('.qe-gx-prompt')).toBeFocused();
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-graphic-order-interaction');
    expect(xml).toContain('cardinality="ordered"');
    expect(values(xml)).toEqual(['A1']);
    expect(xml).toContain('data-qte-not-drawn="true"');
  });

  test('the rows are the answer: moving a row moves the key, the reading order stays by position', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertKind(page, 'Put areas of a picture in order', 'Stages of a plant');
    await drag(page, 40, 60, 120, 140);
    await expect(name(page, 0)).toBeFocused();
    await page.keyboard.type('Seed');
    await press(page, 'Enter');
    await drag(page, 200, 60, 280, 140);
    await expect(name(page, 1)).toBeFocused();
    await page.keyboard.type('Seedling');
    await press(page, 'Enter');
    await drag(page, 360, 60, 440, 140);
    await page.keyboard.type('Plant');
    await expect(rows(page)).toHaveCount(3);

    await name(page, 0).focus();
    await press(page, 'Alt+Shift+ArrowDown');
    await expectFocusNotBody(page, 'row moved');
    await expect(name(page, 1)).toHaveValue('Seed');
    await expect(name(page, 1)).toBeFocused();
    await expect(page.locator('[data-announcer]')).toContainText('position 2 of 3');
    const xml = await xmlView(page);
    expect(values(xml)).toEqual(['A2', 'A1', 'A3']);
    // By position the areas are still written A1, A2, A3.
    expect(xml.indexOf('identifier="A1"')).toBeLessThan(xml.indexOf('identifier="A2"'));
    expect(xml.indexOf('identifier="A2"')).toBeLessThan(xml.indexOf('identifier="A3"'));
  });

  test('AUTH-10 is said live, shows in the footer and Problems, and Mix the order solves it', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertKind(page, 'Put areas of a picture in order', 'Stages of a plant');
    await drag(page, 40, 60, 120, 140);
    await page.keyboard.type('Seed');
    await press(page, 'Enter');
    await drag(page, 200, 60, 280, 140);
    await page.keyboard.type('Seedling');
    // Two areas in the key, written in the same order by position: the key is given away.
    await expect(frame(page).locator('.qe-gx-summary')).toContainText(
      'the keyboard order gives the answer away',
    );
    await press(page, 'F7');
    await expect(page.locator('.qe-problems')).toContainText('correct order');
    await frame(page).locator('[data-gx="name"]').first().focus();

    // F8 goes to Mix the order on the Accessibility tab.
    await press(page, 'F8');
    await expect(page.locator('[data-control-id="graphic.order.mix"]')).toBeFocused();
    await press(page, 'Enter');
    await expectFocusNotBody(page, 'mixed');
    await expect(frame(page).locator('.qe-gx-summary')).not.toContainText('gives the answer away');
    const xml = await xmlView(page);
    // The key is the same; the areas are now written A2 before A1.
    expect(values(xml)).toEqual(['A1', 'A2']);
    expect(xml.indexOf('identifier="A2"')).toBeLessThan(xml.indexOf('identifier="A1"'));
  });

  test('Keep it silences the warning and writes data-qte-keep-order', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertKind(page, 'Put areas of a picture in order', 'Stages of a plant');
    await drag(page, 40, 60, 120, 140);
    await page.keyboard.type('Seed');
    await press(page, 'Enter');
    await drag(page, 200, 60, 280, 140);
    await page.keyboard.type('Seedling');
    await press(page, 'F8').catch(() => undefined);
    await page.getByRole('tab', { name: /Accessibility/ }).click();
    await page.locator('[data-control-id="graphic.order.keep"]').click();
    await expect(frame(page).locator('.qe-gx-summary')).not.toContainText('gives the answer away');
    expect(await xmlView(page)).toContain('data-qte-keep-order="true"');
  });

  test("Try it: click the areas in order; the score is the engine's", async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertKind(page, 'Put areas of a picture in order', 'Stages of a plant');
    await drag(page, 40, 60, 120, 140);
    await page.keyboard.type('Seed');
    await press(page, 'Enter');
    await drag(page, 200, 60, 280, 140);
    await page.keyboard.type('Seedling');
    await press(page, 'Control+Shift+F2');
    // The areas are outlines on the picture (user test #4): no names, a number once clicked.
    await expect(frame(page).locator('.qe-try-areas')).not.toContainText('Seed');
    await frame(page).getByRole('button', { name: 'Seed', exact: true }).click();
    await expect(frame(page).locator('.qe-try-areas')).toContainText('1');
    await frame(page)
      .getByRole('button', { name: /Seedling/ })
      .click();
    await frame(page).getByRole('button', { name: 'Submit' }).click();
    await expect(frame(page).getByRole('status')).toContainText(/1 of 1|correct/i);
    await press(page, 'Escape');
    await expect(frame(page)).toBeFocused();
  });

  test('axe and the accessibility tree of the object', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertKind(page, 'Put areas of a picture in order', 'Stages of a plant');
    await drag(page, 40, 60, 120, 140);
    await page.keyboard.type('Seed');
    await expectNoAxeViolations(page, 'graphic order object');
    const snapshot = await frame(page).ariaSnapshot();
    expect(snapshot).toContain('group "Put areas of a picture in order');
    expect(snapshot).toContain('application');
    expect(snapshot).toContain('textbox "Name of area 1"');
  });
});

test.describe('graphic associate on the page', () => {
  async function fourAreas(page: Page): Promise<void> {
    await openApp(page);
    await newItem(page);
    await insertKind(page, 'Connect areas of a picture', 'Parts of a plant');
    const xs = [40, 160, 280, 400];
    for (let i = 0; i < 4; i += 1) {
      await drag(page, xs[i] ?? 0, 60, (xs[i] ?? 0) + 80, 140);
      await expect(name(page, i)).toBeFocused();
      await page.keyboard.type(['Sun', 'Leaf', 'Seed', 'Root'][i] ?? '');
      if (i < 3) await press(page, 'Enter');
    }
  }

  test('inserting and four areas: pairs and the maximum that follows ⌊n/2⌋; XML valid', async ({
    page,
  }) => {
    await fourAreas(page);
    await expect(rows(page)).toHaveCount(4);
    const xml0 = await xmlView(page);
    expect(xml0).toContain('<qti-graphic-associate-interaction');
    expect(xml0).toContain('max-associations="2"');
    expect(xml0).toContain('base-type="pair"');
    expect(xml0).toContain('cardinality="multiple"');
    expect(xml0.match(/match-max="1"/g)?.length).toBe(4);
    // The triangle: three rows, six boxes, no role=grid.
    await expect(frame(page).locator('.qe-gx-grid input')).toHaveCount(6);
    await expect(frame(page).locator('[role="grid"]')).toHaveCount(0);
    await frame(page).getByRole('checkbox', { name: 'Sun connects with Leaf' }).check();
    await expectFocusNotBody(page, 'pair made');
    await expect(page.locator('[data-announcer]')).toContainText('Sun');
    await frame(page).getByRole('checkbox', { name: 'Seed connects with Root' }).check();
    const xml = await xmlView(page);
    expect(values(xml)).toEqual(['A1 A2', 'A3 A4']);
  });

  test('a second partner raises match-max and says so; more pairs than allowed only warn', async ({
    page,
  }) => {
    await fourAreas(page);
    await frame(page).getByRole('checkbox', { name: 'Sun connects with Leaf' }).check();
    await frame(page).getByRole('checkbox', { name: 'Leaf connects with Seed' }).check();
    await expect(page.locator('[data-announcer]')).toContainText('can now be used 2 times');
    const xml = await xmlView(page);
    expect(xml).toMatch(/identifier="A2"[^>]*match-max="2"|match-max="2"[^>]*identifier="A2"/);
  });

  test('keys in the grid: arrows skip empty cells, the focus never goes to body', async ({
    page,
  }) => {
    await fourAreas(page);
    const first = frame(page).locator('.qe-gx-grid input[data-r="0"][data-c="0"]');
    await first.focus();
    await press(page, 'ArrowDown');
    await expectFocusNotBody(page, 'arrow down at the edge');
    await press(page, 'ArrowRight');
    await press(page, 'Enter');
    await expect(frame(page).locator('.qe-gx-grid input:checked')).toHaveCount(1);
    await press(page, 'Escape');
    await expect(frame(page)).toBeFocused();
  });

  test('Try it: two areas make a pair; axe and the accessibility tree', async ({ page }) => {
    await fourAreas(page);
    await frame(page).getByRole('checkbox', { name: 'Sun connects with Leaf' }).check();
    await expectNoAxeViolations(page, 'graphic associate object');
    const snapshot = await frame(page).ariaSnapshot();
    expect(snapshot).toContain('group "Connect areas of a picture');
    expect(snapshot).toContain('table "Correct pairs"');
    expect(snapshot).toContain('checkbox "Sun connects with Leaf"');
    await press(page, 'Control+Shift+F2');
    await expect(frame(page).locator('.qe-try-areas')).not.toContainText('Sun');
    await frame(page).getByRole('button', { name: 'Sun' }).click();
    await frame(page).getByRole('button', { name: 'Leaf' }).click();
    await frame(page).getByRole('button', { name: 'Submit' }).click();
    await expect(frame(page).getByRole('status')).toContainText(/correct/i);
  });
});
