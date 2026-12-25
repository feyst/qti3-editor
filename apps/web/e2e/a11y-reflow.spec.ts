import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
  regionName,
  saveNewItem,
  sheet,
} from './helpers';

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

test('1.4.10 Reflow: from 640x360 to 320x180 the document keeps half the window and the shell scrolls once', async ({
  page,
}) => {
  await start(page, SIZES[0].w, SIZES[0].h);
  for (const { w, h } of SIZES) {
    await test.step(`${String(w)}x${String(h)}`, async () => {
      await page.setViewportSize({ width: w, height: h });
      await expect.poll(() => docHeight(page)).toBeGreaterThanOrEqual(Math.max(h / 2, 192) - 1);
      // The bars follow the window a moment later (the menus fold into one Menu button at 320):
      // a key pressed before that lands on a bar that is about to be replaced.
      const menus = page.getByRole('menubar').getByRole('menuitem');
      await expect(menus).toHaveCount(w > 320 ? 7 : 1);
      // To the menu bar and back with the keys a user has: Esc returns the caret and scrolls to it.
      // A bare element.focus() does not: the browser only scrolls for it when it has to set the
      // selection anew, which differs from run to run.
      await press(page, 'F10');
      await expect(menus.first()).toBeFocused();
      await press(page, 'Escape');
      // The editor scrolls on the next frame.
      await expect
        .poll(() =>
          sheet(page).evaluate((el) => {
            const r = el.getBoundingClientRect();
            return r.bottom > 0 && r.top < window.innerHeight;
          }),
        )
        .toBe(true);
      // One scroll container: the page itself does not scroll as well as the shell.
      const pageScrolls = await page.evaluate(() => {
        const el = document.scrollingElement;
        return el ? el.scrollHeight - el.clientHeight : 0;
      });
      expect(pageScrolls).toBeLessThanOrEqual(1);
    });
  }
  await test.step('at 400% text keeps its width, in the answers and in the package list', async () => {
    await page.setViewportSize({ width: 320, height: 256 });
    const answer = await page.getByRole('textbox', { name: 'Answer B' }).boundingBox();
    expect(answer?.width ?? 0).toBeGreaterThan(120);
    // The word on a Picture button stays on one line.
    const picture = await page.getByRole('button', { name: /^Picture for Answer B/ }).boundingBox();
    expect(picture?.height ?? 99).toBeLessThan(32);
    await saveNewItem(page);
    await press(page, 'Control+Shift+P');
    const use = page.locator('.qe-pkg-luse').first();
    await use.scrollIntoViewIfNeeded();
    await expect.poll(async () => (await use.boundingBox())?.width ?? 0).toBeGreaterThan(80);
  });
  await test.step('1.4.10 Reflow: Try scoring goes under the rules', async () => {
    await page.getByRole('tab', { name: 'Untitled item' }).click();
    await press(page, 'Control+Shift+4');
    const main = page.locator('.qe-sc-main');
    await expect(main).toBeVisible();
    const top = (await main.boundingBox()) ?? { y: 0, height: 0, width: 0 };
    const side = (await page.locator('.qe-sc-side').boundingBox()) ?? { y: 0, width: 0 };
    expect(side.y).toBeGreaterThanOrEqual(top.y + top.height - 1);
    expect(side.width).toBeGreaterThan(200);
  });
});

test('[WCAG 1.4.10 | WCAG 2.1.1 | WCAG 2.4.3 | WCAG 2.5.8] reflow and target size: the bars and the Properties drawer at 320x256', async ({
  page,
}) => {
  await start(page, 320, 256);
  await test.step('1.4.10 Reflow: the menu bar is one Menu button with the same menus and the arrow keys', async () => {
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
  await test.step('1.4.10 Reflow: the status bar keeps the problems and the save message and folds the rest', async () => {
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
  await test.step('1.4.10 Reflow: axe is clean with the status folded and unfolded, and F6 still finds the toolbar', async () => {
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
  await test.step('2.5.8 Target Size: the targets in More are at least 24 px', async () => {
    const more = page.getByRole('button', { name: /^More/ }).first();
    await more.click();
    const small = await page.evaluate(
      () =>
        [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')]
          .map((e) => e.getBoundingClientRect())
          .filter((r) => r.height < 24 - 0.5).length,
    );
    expect(small).toBe(0);
    await press(page, 'Escape');
  });
  await test.step('2.1.1, 2.4.3: Properties is a drawer; F6 opens it with the focus inside, F6 closes it', async () => {
    const drawer = page.getByRole('complementary', { name: 'Properties' });
    await sheet(page).focus();
    await expect(drawer).toBeHidden();
    await press(page, 'F6');
    await expect.poll(() => regionName(page)).toBe('properties');
    await expect(drawer).toBeVisible();
    await press(page, 'F6');
    await expect(drawer).toBeHidden();
  });
});

// In the desktop app there is no browser zoom: the interface size is the only way to 200%.
test('[WCAG 1.4.4] at 200% interface size the toolbar wraps and everything stays reachable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openApp(page, 'os:linux,runtime:tauri');
  await newItem(page);
  for (let i = 0; i < 4; i += 1) await press(page, 'Control+=');
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(0);
  await expect(page.getByRole('button', { name: 'Preview', exact: true })).toBeInViewport();
  await expect(page.getByRole('contentinfo')).toBeInViewport();
});

// WCAG 2.4.11 Focus Not Obscured: opening the search or the menus scrolls the shell to its bars, and
// Esc has to bring back what the author was looking at, not the middle of a tall question.
test('2.4.11 Focus Not Obscured: Esc from Alt+Q and the menu bar returns the view at 427x341', async ({
  page,
}) => {
  await start(page, 427, 341);
  const focused = () =>
    page.evaluate(() => {
      const r = document.activeElement?.getBoundingClientRect();
      return r ? { top: Math.round(r.top), bottom: Math.round(r.bottom) } : null;
    });
  for (const where of ['the caret in the prompt', 'the selected question']) {
    await test.step(where, async () => {
      if (where === 'the selected question') {
        await press(page, 'Escape');
        await expect(page.locator('.qe-sheet .qe-object:focus')).toHaveCount(1);
      }
      for (const key of ['Alt+q', 'F10']) {
        // The editor scrolls on the next frame: wait until the focus is in view.
        await expect.poll(async () => (await focused())?.bottom ?? -1).toBeGreaterThan(0);
        const before = await focused();
        await press(page, key);
        await press(page, 'Escape');
        await expect.poll(focused, { message: `after ${key}, Esc` }).toEqual(before);
      }
    });
  }
});
