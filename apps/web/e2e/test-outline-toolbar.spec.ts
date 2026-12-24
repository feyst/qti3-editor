// The toolbar of the test outline (ADR 0046 aanvulling 2026-12-19): one tab stop with the arrow
// keys along it, More actions when the panel is narrow (Add and Delete never go), Delete that
// says what happened and where the focus went, and the row menu (Shift+F10 and the ⋯ of a row).
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import { active, expectNoAxeViolations, openApp, press } from './helpers';

const PKG = '/Documents/Exam package.zip';

const item = (n: number, points: number) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="${String(points)}"/>
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>
`;

const EXAM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0_v1p0.xsd"
  identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-item-session-control max-attempts="2"/>
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="B" title="Section B" visible="true">
      <qti-selection select="1"/>
      <qti-assessment-item-ref identifier="q3" href="../items/q3.xml"/>
      <qti-assessment-item-ref identifier="q4" href="../items/q4.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

/** A section file (info§7.5): `q1` clashes with the test, so a copy renames it (TEST-04). */
const EXTRA = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-section xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="extra" title="Extra questions" visible="true">
  <qti-item-session-control show-feedback="true"/>
  <qti-assessment-item-ref identifier="q1" href="../items/q5.xml"/>
  <qti-assessment-item-ref identifier="q6" href="../items/q6.xml"/>
</qti-assessment-section>
`;

async function openPackage(page: Page): Promise<void> {
  const files = [
    textFile('imsmanifest.xml', '<manifest/>'),
    textFile('tests/exam.xml', EXAM),
    textFile('sections/extra.xml', EXTRA),
  ];
  for (let n = 1; n <= 6; n += 1)
    files.push(textFile(`items/q${String(n)}.xml`, item(n, n % 2 ? 1 : 2)));
  const bytes = zipPackage(createPackageData(files));
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data as number[]));
      hooks.controller.nextPick(path);
    },
    [PKG, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem').filter({ hasText: /exam/i }).first()).toBeVisible();
}

const grid = (page: Page) => page.getByRole('treegrid', { name: 'Test outline' });
const rowOf = (page: Page, kind: string, text: string) =>
  grid(page).locator(`tr[data-kind="${kind}"]`).filter({ hasText: text });
const toolbar = (page: Page) => page.getByRole('toolbar', { name: 'Outline' });
const more = (page: Page) => toolbar(page).getByRole('button', { name: 'More actions' });
const activeName = (page: Page) =>
  page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');

async function openTest(page: Page): Promise<void> {
  await openPackage(page);
  await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
  await press(page, 'Enter');
  await expect(grid(page)).toBeVisible();
  await expect.poll(async () => (await active(page)).role).toBe('row');
}

async function select(page: Page, kind: string, text: string): Promise<void> {
  const row = rowOf(page, kind, text);
  await row.click();
  await expect(row).toHaveAttribute('aria-selected', 'true');
  await row.focus();
}

const GROUPS = [
  ['Add test part', 'Add section', 'Add items…', 'Insert from file…', 'Add instructions'],
  ['Move up', 'Move down', 'Into section above', 'Out of section', 'Delete'],
  ['Jump after this…', 'Only show this if…', 'Style sheets…'],
  ['Show', 'Show settings'],
];

const MODES = [
  { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
  { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
  { name: 'forced colors', media: { forcedColors: 'active' } },
] as const;

test.describe('Test outline toolbar', () => {
  test('[asi-3.0.1:qti-test-part] [asi-3.0.1:qti-assessment-section] [asi-3.0.1:qti-assessment-item-ref] the four groups in a fixed order, each button with its word', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 2400, height: 900 });
    await openTest(page);
    await expect(more(page)).toHaveCount(0);
    const names = await toolbar(page)
      .getByRole('button')
      .evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label')));
    expect(names).toEqual(GROUPS.flat());
    await expect(toolbar(page).getByRole('separator')).toHaveCount(3);
    await expect(
      toolbar(page).locator('[data-control-id="test.toolbar.addPart"]'),
    ).toHaveAccessibleName('Add test part');
    await expectNoAxeViolations(page, 'outline toolbar, light');
  });

  test('one tab stop: the arrows, Home and End run along the buttons, a button that is off stays on the path and says why', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 2400, height: 900 });
    await openTest(page);
    await expect(more(page)).toHaveCount(0);
    await toolbar(page).getByRole('button', { name: 'Add test part' }).focus();
    await press(page, 'ArrowRight');
    expect(await activeName(page)).toBe('Add section');
    await press(page, 'End');
    expect(await activeName(page)).toBe('Show settings');
    await press(page, 'Home');
    expect(await activeName(page)).toBe('Add test part');
    // The root row is selected: nothing can move, and the buttons say why.
    for (let i = 0; i < 5; i += 1) await press(page, 'ArrowRight');
    expect(await activeName(page)).toBe('Move up');
    const moveUp = toolbar(page).getByRole('button', { name: 'Move up' });
    await expect(moveUp).toHaveAttribute('aria-disabled', 'true');
    await expect(moveUp).toHaveAccessibleDescription(/Select a part, section or item/);
    // Tab leaves the toolbar in one step.
    await press(page, 'Tab');
    expect((await active(page)).role).not.toBe('');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="toolbar"]'))).toBe(
      false,
    );
    // Shift+Tab comes back to the button where the arrows left it.
    await press(page, 'Shift+Tab');
    expect(await activeName(page)).toBe('Move up');
  });

  test('a laptop of 1280 px with Properties open: Add, Jump after this… and Show settings are on the bar', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openTest(page);
    expect(page.viewportSize()?.width).toBe(1280);
    const buttons = (name: string) => toolbar(page).getByRole('button', { name, exact: true });
    for (const name of [
      'Add test part',
      'Add section',
      'Add items…',
      'Insert from file…',
      'Jump after this…',
      'Show settings',
    ])
      await expect(buttons(name), name).toBeVisible();
    await expect(more(page)).toBeVisible();
    // What does not fit is in More actions, not lost.
    await expect(buttons('Style sheets…')).toHaveCount(0);
    await more(page).click();
    await expect(
      page
        .getByRole('menu', { name: 'More actions' })
        .getByRole('menuitem', { name: /^Style sheets…/ }),
    ).toBeVisible();
    await press(page, 'Escape');
  });

  test('narrow: Show goes into More actions first, then Rules, then Move and Delete, with the same working; Add, Jump and Show settings stay', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 2400, height: 900 });
    await openTest(page);
    await expect(more(page)).toHaveCount(0);
    const all = [
      'Add test part',
      'Add section',
      'Add items…',
      'Insert from file…',
      'Add instructions',
      'Move up',
      'Move down',
      'Into section above',
      'Out of section',
      'Delete',
      'Jump after this…',
      'Only show this if…',
      'Style sheets…',
      'Show',
      'Show settings',
    ];
    const limit = (px: number) =>
      toolbar(page).evaluate((el, w) => (el.style.maxWidth = `${String(w)}px`), px);
    const onBar = () =>
      toolbar(page)
        .getByRole('button')
        .evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? ''));
    const full = (await toolbar(page).boundingBox())?.width ?? 0;
    // Walk the bar narrower and note when each button goes: it never comes back at a smaller width.
    const goneAt = new Map<string, number>();
    for (let w = Math.floor(full); w >= 640; w -= 25) {
      await limit(w);
      const shown = await onBar();
      for (const name of all) if (!shown.includes(name) && !goneAt.has(name)) goneAt.set(name, w);
    }
    const when = (name: string) => goneAt.get(name) ?? 0;
    // Wider limits are tried first, so a larger number means: went earlier.
    expect(when('Show')).toBeGreaterThanOrEqual(when('Style sheets…'));
    for (const rule of ['Only show this if…', 'Style sheets…'])
      for (const move of ['Move up', 'Move down', 'Into section above', 'Out of section', 'Delete'])
        expect(when(rule), `${rule} before ${move}`).toBeGreaterThanOrEqual(when(move));
    for (const never of [
      'Add test part',
      'Add section',
      'Add items…',
      'Insert from file…',
      'Add instructions',
      'Jump after this…',
      'Show settings',
    ])
      expect(goneAt.has(never), never).toBe(false);
    const buttons = (name: string) => toolbar(page).getByRole('button', { name, exact: true });
    await limit(700);
    await expect(more(page)).toBeVisible();

    // The menu lists what went, in the order of the bar, and works: Jump after this… on a section.
    await select(page, 'section', 'Section A');
    await more(page).click();
    const menu = page.getByRole('menu', { name: 'More actions' });
    const items = await menu.getByRole('menuitem').allTextContents();
    expect(items.some((t) => t.includes('Only show this if…'))).toBe(true);
    const order = [
      'Move up',
      'Move down',
      'Into section above',
      'Out of section',
      'Delete',
      'Only show this if…',
      'Style sheets…',
      'Show: Everything',
    ];
    const positions = order.map((o) => items.findIndex((t) => t.includes(o)));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    await expectNoAxeViolations(page, 'More actions open, light');
    await menu.getByRole('menuitem', { name: /Only show this if…/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(rowOf(page, 'section', 'Section A')).toBeFocused();
    // The row keeps the focus for a few frames after a dialog (focusRow); let that pass.
    await waitForIdle(page);

    // Esc closes the menu and gives the focus back to More actions.
    await more(page).focus();
    await press(page, 'Enter');
    await expect(menu).toBeVisible();
    await press(page, 'Escape');
    await expect(menu).toBeHidden();
    expect(await activeName(page)).toBe('More actions');

    // Back to wide: everything is on the bar again, and More actions is gone.
    await limit(5000);
    await expect(more(page)).toHaveCount(0);
    await expect(buttons('Style sheets…')).toBeVisible();
  });

  test('Show is a menu of two choices; Delete says what happened and puts the focus on the next row', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 2400, height: 900 });
    await openTest(page);
    await toolbar(page).getByRole('button', { name: 'Show', exact: true }).click();
    await page.getByRole('menuitemradio', { name: /Parts and sections only/ }).click();
    await expect(grid(page).locator('tr[data-kind="itemRef"]')).toHaveCount(0);
    await toolbar(page).getByRole('button', { name: 'Show', exact: true }).click();
    await page.getByRole('menuitemradio', { name: /Everything/ }).click();
    await expect(grid(page).locator('tr[data-kind="itemRef"]')).toHaveCount(4);

    await select(page, 'itemRef', 'Question 2');
    await toolbar(page).getByRole('button', { name: 'Delete' }).click();
    await expect(
      page.locator('[role="status"]').filter({ hasText: 'q2 deleted. Ctrl+Z restores it.' }),
    ).toHaveCount(1);
    await expect(grid(page).locator('tr[data-kind="itemRef"]')).toHaveCount(3);
    // q2 was last in Section A: the focus goes to the row that took its place, Section B.
    await expect.poll(async () => (await active(page)).role).toBe('row');
    await expect(grid(page).locator('tr[aria-selected="true"]')).toHaveCount(1);
    await press(page, 'Control+z');
    await expect(grid(page).locator('tr[data-kind="itemRef"]')).toHaveCount(4);
  });

  test('the row menu: Shift+F10, right click and the ⋯ of a row; fixed order; Esc gives the focus back', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openTest(page);
    await select(page, 'section', 'Section A');
    await press(page, 'Shift+F10');
    const menu = page.getByRole('menu', { name: 'Row actions' });
    await expect(menu).toBeVisible();
    const order = [
      'Jump after this…',
      'Only show this if…',
      'Add instructions',
      'Move up',
      'Move down',
      'Delete',
      'Paste items',
      'Properties',
      'Accessibility',
    ];
    const texts = await menu.getByRole('menuitem').allTextContents();
    // Each item starts with its name; a shortcut or a reason may follow.
    expect(texts.map((t) => order.find((o) => t.startsWith(o)))).toEqual(order);
    await expectNoAxeViolations(page, 'row menu, light');
    await press(page, 'Escape');
    await expect(menu).toBeHidden();
    await expect(rowOf(page, 'section', 'Section A')).toBeFocused();

    // The ⋯ of a row, then a choice: Delete takes the row away.
    await rowOf(page, 'itemRef', 'Question 4').hover();
    await rowOf(page, 'itemRef', 'Question 4').getByRole('button', { name: 'Row actions' }).click();
    await expect(menu).toBeVisible();
    await menu.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(rowOf(page, 'itemRef', 'Question 4')).toHaveCount(0);

    // Right click on a rule-less item row opens the same menu.
    await rowOf(page, 'itemRef', 'Question 3').click({ button: 'right' });
    await expect(menu).toBeVisible();
    await press(page, 'Escape');
  });

  for (const mode of MODES) {
    test(`the toolbar, More actions and the row menu are axe-clean (${mode.name})`, async ({
      page,
    }) => {
      test.setTimeout(150_000);
      await page.emulateMedia(mode.media);
      await page.setViewportSize({ width: 2400, height: 900 });
      await openTest(page);
      await select(page, 'section', 'Section A');
      await expectNoAxeViolations(page, `outline toolbar, ${mode.name}`);
      await toolbar(page).evaluate((el) => (el.style.maxWidth = '900px'));
      await expect(more(page)).toBeVisible();
      await more(page).click();
      await expect(page.getByRole('menu', { name: 'More actions' })).toBeVisible();
      await expectNoAxeViolations(page, `More actions open, ${mode.name}`);
      await press(page, 'Escape');
      await expect(page.getByRole('menu', { name: 'More actions' })).toBeHidden();
      await rowOf(page, 'section', 'Section A').focus();
      await press(page, 'Shift+F10');
      await expect(page.getByRole('menu', { name: 'Row actions' })).toBeVisible();
      await expectNoAxeViolations(page, `row menu open, ${mode.name}`);
    });
  }
});
