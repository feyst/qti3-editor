// The toolbar of the test outline (ADR 0046 aanvulling 2026-12-19), as only a browser shows it: one tab
// stop with the arrow keys along it, Delete that says what happened and where the focus went, the row
// menu (Shift+F10, right click and the ⋯ of a row), and what goes into More actions when the panel is
// narrow. The order and names of the buttons, the overflow order and the reasons are vitest
// (apps/web/src/shell/test/outlineToolbar.test.ts); axe in the colour modes is the sweep.
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import { active, expectNoAxeViolations, openApp, press, runCommand } from './helpers';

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

test.describe('Test outline toolbar', () => {
  test('[asi-3.0.1:qti-test-part | asi-3.0.1:qti-assessment-section | asi-3.0.1:qti-assessment-item-ref] [WCAG 1.4.10 | WCAG 1.4.12] wide and narrow: groups, one tab stop, Show, Delete, the row menu, More actions, no overlap (WCAG audit 2026-12-25, F6)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 2400, height: 900 });
    await openTest(page);

    await test.step('the four groups in a fixed order, nothing in More actions', async () => {
      await expect(more(page)).toHaveCount(0);
      const names = await toolbar(page)
        .getByRole('button')
        .evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label')));
      expect(names).toEqual(GROUPS.flat());
      await expect(toolbar(page).getByRole('separator')).toHaveCount(3);
    });

    await test.step('one tab stop: arrows, Home and End; a button that is off says why', async () => {
      await toolbar(page).getByRole('button', { name: 'Add test part' }).focus();
      await press(page, 'ArrowRight');
      await expect.poll(async () => await activeName(page)).toBe('Add section');
      await press(page, 'End');
      await expect.poll(async () => await activeName(page)).toBe('Show settings');
      await press(page, 'Home');
      for (let i = 0; i < 5; i += 1) await press(page, 'ArrowRight');
      await expect.poll(async () => await activeName(page)).toBe('Move up');
      const moveUp = toolbar(page).getByRole('button', { name: 'Move up' });
      await expect(moveUp).toHaveAttribute('aria-disabled', 'true');
      await expect(moveUp).toHaveAccessibleDescription(/Select a part, section or item/);
      // Tab leaves the toolbar in one step; Shift+Tab comes back where the arrows left it.
      await press(page, 'Tab');
      await expect
        .poll(
          async () =>
            await page.evaluate(() => !!document.activeElement?.closest('[role="toolbar"]')),
        )
        .toBe(false);
      await press(page, 'Shift+Tab');
      await expect.poll(async () => await activeName(page)).toBe('Move up');
    });

    await test.step('Show is a menu of two choices', async () => {
      await toolbar(page).getByRole('button', { name: 'Show', exact: true }).click();
      await page.getByRole('menuitemradio', { name: /Parts and sections only/ }).click();
      await expect(grid(page).locator('tr[data-kind="itemRef"]')).toHaveCount(0);
      await toolbar(page).getByRole('button', { name: 'Show', exact: true }).click();
      await page.getByRole('menuitemradio', { name: /Everything/ }).click();
      await expect(grid(page).locator('tr[data-kind="itemRef"]')).toHaveCount(4);
    });

    await test.step('Delete says what happened and puts the focus on the next row', async () => {
      await select(page, 'itemRef', 'Question 2');
      await toolbar(page).getByRole('button', { name: 'Delete' }).click();
      await expect(
        page.locator('[role="status"]').filter({ hasText: 'q2 deleted. Ctrl+Z restores it.' }),
      ).toHaveCount(1);
      await expect(grid(page).locator('tr[data-kind="itemRef"]')).toHaveCount(3);
      await expect.poll(async () => (await active(page)).role).toBe('row');
      await expect(grid(page).locator('tr[aria-selected="true"]')).toHaveCount(1);
      await press(page, 'Control+z');
      await expect(grid(page).locator('tr[data-kind="itemRef"]')).toHaveCount(4);
    });

    await test.step('the row menu: Shift+F10, the ⋯ of a row and a right click', async () => {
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
      expect(texts.map((t) => order.find((o) => t.startsWith(o)))).toEqual(order);
      await expectNoAxeViolations(page, 'row menu, light');
      await press(page, 'Escape');
      await expect(menu).toBeHidden();
      await expect(rowOf(page, 'section', 'Section A')).toBeFocused();
      await rowOf(page, 'itemRef', 'Question 4').hover();
      await rowOf(page, 'itemRef', 'Question 4')
        .getByRole('button', { name: 'Row actions' })
        .click();
      await menu.getByRole('menuitem', { name: 'Delete' }).click();
      await expect(rowOf(page, 'itemRef', 'Question 4')).toHaveCount(0);
      await rowOf(page, 'itemRef', 'Question 3').click({ button: 'right' });
      await expect(menu).toBeVisible();
      await press(page, 'Escape');
    });

    const buttons = (name: string) => toolbar(page).getByRole('button', { name, exact: true });

    await test.step('a laptop of 1280 px with Properties open', async () => {
      await page.setViewportSize({ width: 1280, height: 720 });
      expect(page.viewportSize()?.width).toBe(1280);
      for (const name of ['Add test part', 'Add section', 'Add items…', 'Show settings'])
        await expect(buttons(name), name).toBeVisible();
      await expect(more(page)).toBeVisible();
      await expect(buttons('Style sheets…')).toHaveCount(0);
      // What stays is on one line (walkthrough 2026-12-25c, M5; more widths in walkthrough-25c.spec.ts).
      const tops = await toolbar(page)
        .locator('button:visible')
        .evaluateAll(
          (els) => new Set(els.map((el) => Math.round(el.getBoundingClientRect().top))).size,
        );
      expect(tops).toBe(1);
    });

    await test.step('More actions lists what went, in the order of the bar, and works', async () => {
      await toolbar(page).evaluate((el) => (el.style.maxWidth = '700px'));
      await select(page, 'section', 'Section A');
      await more(page).click();
      const menu = page.getByRole('menu', { name: 'More actions' });
      const items = await menu.getByRole('menuitem').allTextContents();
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
      await expect.poll(async () => await activeName(page)).toBe('More actions');
      await toolbar(page).evaluate((el) => (el.style.maxWidth = ''));
    });

    await test.step('at 320 px and with wider text spacing no button lies over another', async () => {
      // Every button keeps the width of its label, none sticks out past the window and no two overlap.
      const noOverlap = async (where: string) => {
        await waitForIdle(page);
        const boxes = await toolbar(page)
          .locator('button:visible')
          .evaluateAll((els) =>
            els.map((el) => {
              const r = el.getBoundingClientRect();
              return {
                name: el.getAttribute('aria-label') ?? el.textContent,
                left: r.left,
                right: r.right,
                top: r.top,
                bottom: r.bottom,
                clipped: el.scrollWidth > el.clientWidth + 1,
              };
            }),
          );
        expect(boxes.length, where).toBeGreaterThan(0);
        const width = page.viewportSize()?.width ?? 0;
        for (const [i, a] of boxes.entries()) {
          expect(a.clipped, `${where}: ${a.name} keeps its label`).toBe(false);
          expect(a.right, `${where}: ${a.name} inside the window`).toBeLessThanOrEqual(width + 0.5);
          for (const b of boxes.slice(i + 1)) {
            const overlap =
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
            expect(overlap, `${where}: ${a.name} over ${b.name}`).toBe(false);
          }
        }
      };

      await page.setViewportSize({ width: 320, height: 256 });
      await noOverlap('320 x 256');

      await page.setViewportSize({ width: 1280, height: 720 });
      const spacing = await page.addStyleTag({
        content:
          '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }',
      });
      await noOverlap('text spacing at 1280 x 720');
      await spacing.evaluate((tag) => {
        (tag as HTMLElement).remove();
      });
      await page.setViewportSize({ width: 1280, height: 720 });
    });

    await test.step('Test score: Text… and Delete of a feedback row stay in view on a narrow sheet', async () => {
      // A new test has the standard test score, where feedback is added.
      await runCommand(page, 'New test');
      await page.getByRole('tab', { name: 'Test score' }).click();
      await page.locator('[data-score-add-feedback]').click();
      const dialog = page.getByRole('dialog', { name: 'Add feedback' });
      await dialog
        .getByRole('textbox', { name: 'Title (leave empty to show none)' })
        .fill('Well done');
      await dialog.getByRole('button', { name: 'Add feedback' }).click();
      await page.getByRole('button', { name: 'Back to Test score' }).click();
      const row = page.locator('[data-test-sheet="score"] [data-feedback]');
      await expect(row).toHaveCount(1);
      for (const width of [1400, 1100]) {
        await page.setViewportSize({ width, height: 900 });
        const scroll = await page.locator('.qe-to-tablescroll').boundingBox();
        for (const button of [
          row.getByRole('button', { name: 'Text of Well done…' }),
          row.getByRole('button', { name: /^Delete/ }),
        ]) {
          await expect(button).toBeInViewport({ ratio: 1 });
          const box = await button.boundingBox();
          expect(
            box && scroll && box.x + box.width <= scroll.x + scroll.width + 1,
            String(width),
          ).toBe(true);
        }
      }
    });
  });
});
