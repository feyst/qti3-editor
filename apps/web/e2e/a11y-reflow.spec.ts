import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, insertChoice, newItem, openApp, press, sheet } from './helpers';

// WCAG 1.4.10 Reflow: at 400% zoom (320 CSS px wide) the document stays usable.
const SIZES = [
  { w: 640, h: 360 },
  { w: 427, h: 341 },
  { w: 320, h: 256 },
  { w: 320, h: 180 },
] as const;

async function start(page: Page, w: number, h: number): Promise<void> {
  await page.setViewportSize({ width: w, height: h });
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
}

const docHeight = (page: Page) =>
  page.evaluate(() => document.querySelector('main.qe-doc')?.getBoundingClientRect().height ?? 0);

for (const { w, h } of SIZES) {
  test.describe(`${String(w)}x${String(h)}`, () => {
    test(`1.4.10 Reflow: at ${String(w)}x${String(h)} the document is at least half the window and 12rem`, async ({
      page,
    }) => {
      await start(page, w, h);
      expect(await docHeight(page)).toBeGreaterThanOrEqual(Math.max(h / 2, 192) - 1);
    });

    test(`1.4.10 Reflow: at ${String(w)}x${String(h)} focus brings the page into view and the shell scrolls once`, async ({
      page,
    }) => {
      await start(page, w, h);
      await sheet(page).focus();
      const visible = await page.evaluate(() => {
        const r = document.querySelector('#qe-doc-panel .qe-sheet')?.getBoundingClientRect();
        return r ? r.bottom > 0 && r.top < window.innerHeight : false;
      });
      expect(visible).toBe(true);
      // One scroll container: the page itself does not scroll as well as the shell.
      const scrolls = await page.evaluate(() => {
        const el = document.scrollingElement;
        return el ? el.scrollHeight - el.clientHeight : 0;
      });
      expect(scrolls).toBeLessThanOrEqual(1);
    });
  });
}

test.describe('the bars at 320x256', () => {
  test('1.4.10 Reflow: the menu bar is one Menu button with the same menus and the arrow keys', async ({
    page,
  }) => {
    await start(page, 320, 256);
    const bar = page.getByRole('menubar', { name: 'Main menu' });
    const button = bar.getByRole('menuitem', { name: 'Menu' });
    await expect(button).toHaveCount(1);
    await expect(button).toHaveAttribute('aria-haspopup', 'menu');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await button.focus();
    await press(page, 'Enter');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    for (const name of ['File', 'Edit', 'View', 'Insert', 'Format', 'Item', 'Help'])
      await expect(page.getByRole('menuitem', { name })).toHaveCount(1);
    await page.getByRole('menuitem', { name: 'File' }).focus();
    await press(page, 'ArrowDown');
    await press(page, 'ArrowRight');
    await expect(page.getByRole('menu', { name: 'Edit' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Undo' })).toBeVisible();
    await press(page, 'Escape');
    await press(page, 'Escape');
    await expect(
      page
        .getByRole('searchbox')
        .or(page.getByRole('combobox', { name: /Search/ }))
        .first(),
    ).toBeVisible();
  });

  test('1.4.10 Reflow: the status bar keeps the problems and the save message and folds the rest', async ({
    page,
  }) => {
    await start(page, 320, 256);
    const status = page.locator('.qe-statusbar');
    await expect(status.locator('.qe-problem-counter').first()).toBeVisible();
    // The counts are in a moment after the question went in (a debounce): the bar re-renders once, so
    // wait for that state before toggling it, not for a time.
    await expect(status.locator('.qe-problem-counter').first()).toContainText(/\d+ to do|problem/);
    await expect(status.locator('[data-save-status]')).toBeAttached();
    const more = status.getByRole('button', { name: 'Status' });
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    // Folded segments are not in the tab order: no focusable element is hidden.
    expect(await status.locator('.qe-status-more').getAttribute('hidden')).not.toBeNull();
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    await expect(status.getByRole('group', { name: 'View' })).toBeVisible();
    await more.click();
    await expect(status.getByRole('group', { name: 'View' })).toBeHidden();
  });

  test('1.4.10 Reflow: axe is clean with the status folded and unfolded, and F6 still finds the toolbar', async ({
    page,
  }) => {
    await start(page, 320, 256);
    await expect(page.locator('.qe-statusbar .qe-problem-counter').first()).toContainText(
      /\d+ to do|problem/,
    );
    await expectNoAxeViolations(page, 'status folded at 320x256');
    await page.locator('.qe-statusbar').getByRole('button', { name: 'Status' }).click();
    await expectNoAxeViolations(page, 'status unfolded at 320x256');
    const regions: string[] = [];
    await sheet(page).focus();
    for (let i = 0; i < 8; i += 1) {
      await press(page, 'F6');
      regions.push(
        await page.evaluate(() => {
          const el = document.activeElement?.closest(
            '[role="region"],[data-region],nav,main,footer',
          );
          return el?.getAttribute('aria-label') ?? el?.getAttribute('data-region') ?? '';
        }),
      );
    }
    expect(regions.join('|')).toMatch(/Commands|toolbar|Toolbar/i);
  });

  test('2.5.8 Target Size: the targets in More are at least 24 px', async ({ page }) => {
    await start(page, 320, 256);
    const more = page.getByRole('button', { name: /^More/ }).first();
    await more.click();
    const small = await page.evaluate(
      () =>
        [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')]
          .map((e) => e.getBoundingClientRect())
          .filter((r) => r.height < 24 - 0.5).length,
    );
    expect(small).toBe(0);
  });
});
