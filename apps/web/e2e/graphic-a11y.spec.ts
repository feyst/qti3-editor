import { expect, test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  newItem,
  openApp,
  press,
  sheet,
} from './helpers';

const frame = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');
const stage = (page: Page, i: number) => frame(page).nth(i).getByRole('application');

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

// Changing the type between graphic kinds is tested in ChangeTypeDialog.test.tsx and convertGraphic.test.ts.
test('accessibility tree of the six graphic objects (vlak.md 5.5); axe and the focus on a hotspot', async ({
  page,
  browserName,
}) => {
  const alt = 'A plant with flower and roots';
  await openApp(page);
  await newItem(page);
  for (const [i, kind] of KINDS.entries()) {
    await test.step(kind.menu, async () => {
      if (i > 0) {
        await sheet(page).focus();
        await press(page, 'Control+End');
      }
      await insertGraphic(page, kind.menu, alt);
      const group = frame(page).nth(i);
      await expect(group).toHaveAttribute('role', 'group');
      await expect(group).toHaveAttribute('aria-roledescription', /question$/);
      const label = (await group.getAttribute('aria-label')) ?? '';
      expect(label).toMatch(kind.phrase);
      expect(label).toContain(alt);
      const snapshot = await group.ariaSnapshot();
      expect(snapshot).toContain(`application "Picture: ${alt}. Pen."`);
      if (kind.rows) expect(snapshot).toMatch(/list|listitem|button|textbox/);
      // One tab stop for the picture, a description for the pen line.
      await expect(stage(page, i)).toHaveAttribute('aria-roledescription', 'picture with a pen');
      await expect(stage(page, i)).toHaveAttribute('aria-describedby', /.+/);
    });
  }
  if (browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    const { nodes } = (await cdp.send('Accessibility.getFullAXTree')) as {
      nodes: { role?: { value: string }; name?: { value: string }; ignored?: boolean }[];
    };
    const named = (role: string, re: RegExp) =>
      nodes.filter((n) => !n.ignored && n.role?.value === role && re.test(n.name?.value ?? ''));
    for (const kind of KINDS) expect(named('group', kind.phrase).length).toBeGreaterThan(0);
    expect(named('application', /^Picture: /).length).toBe(KINDS.length);
  }
  await test.step('axe, and the focus never on body after keys and clicks', async () => {
    await expectNoAxeViolations(page, 'six graphic objects');
    await stage(page, 0).focus();
    for (const key of ['ArrowRight', 'ArrowDown', 'Space', 'ArrowRight', 'Space', 'Enter'])
      await press(page, key);
    // A mouse click on the picture keeps the focus on the picture (R8). The picture may lie under
    // the sticky bars after the pen moved the focus to a row; `click` scrolls it into view first.
    await stage(page, 0).click({ position: { x: 120, y: 70 } });
    await expectFocusNotBody(page, 'click on the picture');
    await expect(stage(page, 0)).toBeFocused();
    await press(page, 'Escape', 'Escape');
    await expectFocusNotBody(page, 'Esc levels');
    // A click on the name of a row, then Esc.
    await frame(page).first().locator('.qe-gx-row [data-gx="name"]').first().click();
    await expectFocusNotBody(page, 'click on a name');
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'Esc from a name');
  });
});
