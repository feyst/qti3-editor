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
const stage = (page: Page) => frame(page).getByRole('application');

const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

/** Insert › Question › <menu>: the dialog asks for the picture and its description first. */
async function insertGraphic(page: Page, menu: string, alt: string): Promise<void> {
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: menu }).click();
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

const KINDS = [
  { menu: 'Click areas on a picture', phrase: /Click areas on a picture/, rows: true },
  {
    menu: 'Put areas of a picture in order',
    phrase: /Put areas of a picture in order/,
    rows: true,
  },
  { menu: 'Connect areas of a picture', phrase: /Connect areas of a picture/, rows: true },
  { menu: 'Drag pictures onto a picture', phrase: /Drag pictures onto a picture/, rows: true },
  { menu: 'Click a point on a picture', phrase: /Click a point on a picture/, rows: false },
  { menu: 'Place an object on a picture', phrase: /Place an object on a picture/, rows: false },
] as const;

test.describe('accessibility tree of the graphic objects (vlak.md 5.5)', () => {
  for (const kind of KINDS) {
    test(`${kind.menu}: group, picture with a pen, rows`, async ({ page, browserName }) => {
      const alt = 'A plant with flower and roots';
      await openApp(page);
      await newItem(page);
      await insertGraphic(page, kind.menu, alt);
      const group = frame(page);
      await expect(group).toHaveAttribute('role', 'group');
      await expect(group).toHaveAttribute('aria-roledescription', /question$/);
      const label = (await group.getAttribute('aria-label')) ?? '';
      expect(label).toMatch(kind.phrase);
      expect(label).toContain(alt);

      const snapshot = await group.ariaSnapshot();
      expect(snapshot).toMatch(/group "/);
      expect(snapshot).toContain(`application "Picture: ${alt}. Pen."`);
      if (kind.rows) expect(snapshot).toMatch(/list|listitem|button|textbox/);
      // One tab stop for the picture, a description for the pen line.
      await expect(stage(page)).toHaveAttribute('aria-roledescription', 'picture with a pen');
      await expect(stage(page)).toHaveAttribute('aria-describedby', /.+/);

      if (browserName === 'chromium') {
        const cdp = await page.context().newCDPSession(page);
        const { nodes } = (await cdp.send('Accessibility.getFullAXTree')) as {
          nodes: { role?: { value: string }; name?: { value: string }; ignored?: boolean }[];
        };
        const named = (role: string, re: RegExp) =>
          nodes.filter((n) => !n.ignored && n.role?.value === role && re.test(n.name?.value ?? ''));
        expect(named('group', kind.phrase).length).toBeGreaterThan(0);
        expect(named('application', /^Picture: /).length).toBe(1);
      }
    });
  }
});

test.describe('hotspot: axe in light, dark and forced colours, and the focus', () => {
  for (const mode of [
    { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
    { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
    { name: 'forced colors', media: { forcedColors: 'active' } },
  ] as const) {
    test(`axe, ${mode.name}`, async ({ page }) => {
      await page.emulateMedia(mode.media);
      await openApp(page);
      await newItem(page);
      await insertGraphic(page, 'Click areas on a picture', 'A plant');
      await expectNoAxeViolations(page, `${mode.name}: hotspot inserted`);
      await press(page, 'Escape');
      await expectNoAxeViolations(page, `${mode.name}: hotspot selected`);
    });
  }

  test('focus never on body after keys and mouse clicks on the picture', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertGraphic(page, 'Click areas on a picture', 'A plant');
    await stage(page).focus();
    for (const key of ['ArrowRight', 'ArrowDown', 'Space', 'ArrowRight', 'Space', 'Enter']) {
      await press(page, key);
    }
    // A mouse click on the picture keeps the focus on the picture (R8). The picture may lie under
    // the sticky bars after the pen moved the focus to a row; `click` scrolls it into view first.
    await stage(page).click({ position: { x: 120, y: 70 } });
    await expectFocusNotBody(page, 'click on the picture');
    await expect(stage(page)).toBeFocused();
    await press(page, 'Escape', 'Escape');
    await expectFocusNotBody(page, 'Esc levels');
    // A click on the name of a row, on a button of a row, then Esc.
    await frame(page).locator('.qe-gx-row [data-gx="name"]').first().click();
    await expectFocusNotBody(page, 'click on a name');
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'Esc from a name');
  });
});

test.describe('change question type between graphic kinds', () => {
  test('hotspot to graphic order: dialog, focus on the first row, XML, Ctrl+Z', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertGraphic(page, 'Click areas on a picture', 'A plant');
    await press(page, 'Escape');
    await runCommand(page, 'Change question type');
    const dialog = page.getByRole('dialog', { name: 'Change question type' });
    await expect(dialog).toBeVisible();
    const select = dialog.getByRole('combobox', { name: 'Change into' });
    // Gap match and position object are listed as not possible, with a reason.
    await expect(
      select.locator('option', { hasText: 'Drag pictures onto a picture' }),
    ).toContainText('(not possible)');
    await select.selectOption({ label: 'Put areas of a picture in order' });
    const table = dialog.getByRole('table', { name: 'What changes' });
    await expect(table).toContainText('the current order of the areas becomes the correct order');
    await expectNoAxeViolations(page, 'graphic change type dialog');
    await dialog.getByRole('button', { name: 'Change' }).click();
    await expect(dialog).toBeHidden();
    await expect(frame(page)).toHaveAttribute('aria-roledescription', /question$/);
    await expect(frame(page)).toHaveAttribute('aria-label', /Put areas of a picture in order/);
    await expectFocusNotBody(page, 'after the change');
    const text = await xmlView(page);
    expect(text).toContain('<qti-graphic-order-interaction');
    expect(text).toContain('cardinality="ordered"');
    await page.locator('.qe-sheet').focus();
    await press(page, 'Control+z');
    expect(await xmlView(page)).toContain('<qti-hotspot-interaction');
  });

  test('a select point cannot be changed into anything: every target says why', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await insertGraphic(page, 'Click a point on a picture', 'A sun');
    await press(page, 'Escape');
    await runCommand(page, 'Change question type');
    const dialog = page.getByRole('dialog', { name: 'Change question type' });
    const select = dialog.getByRole('combobox', { name: 'Change into' });
    await select.selectOption({ label: 'Click areas on a picture (not possible)' });
    await expect(dialog).toContainText('scoring areas for a point');
    await expect(dialog.getByRole('button', { name: 'Change' })).toBeDisabled();
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'dialog closed');
  });
});
