// Many open documents (walkthrough QTI 2.x corpus 24 Dec, H7): the tab bar stays on one line, the
// strip scrolls, the selected tab is always in view and "More tabs" lists every tab. Keyboard and
// screen reader follow the tabs pattern (WAI-ARIA APG, Tabs; WCAG 2.2 SC 2.1.1, 2.4.3, 4.1.2).
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { active, expectNoAxeViolations, newItem, openApp, press } from './helpers';

const COUNT = 14;
const titleOf = (n: number) => `Question ${String(n)} about the water cycle in the mountains`;

const tablist = (page: Page) => page.getByRole('tablist', { name: 'Open documents' });
const more = (page: Page) => page.getByRole('button', { name: 'More tabs' });

/** The tab stands wholly inside the strip, not scrolled out of it. */
async function expectInStrip(page: Page, tab: Locator): Promise<void> {
  await expect
    .poll(async () => {
      const strip = await tablist(page).boundingBox();
      const box = await tab.boundingBox();
      if (!strip || !box) return 'no box';
      return box.x >= strip.x - 1 && box.x + box.width <= strip.x + strip.width + 1
        ? 'in view'
        : `out of view: ${String(box.x)}..${String(box.x + box.width)} in ${String(strip.x)}..${String(strip.x + strip.width)}`;
    })
    .toBe('in view');
}

async function openMany(page: Page): Promise<void> {
  await openApp(page);
  for (let n = 1; n <= COUNT; n += 1) {
    await tablist(page).getByRole('tab', { name: 'Start' }).click();
    await newItem(page);
    await page.keyboard.type(titleOf(n));
    if (n === 2) await expect(more(page)).toHaveCount(0);
  }
  await expect(tablist(page).getByRole('tab')).toHaveCount(COUNT + 1);
}

test.describe('Document tabs with many open documents', () => {
  test('one line, the selected tab in view, More tabs lists them all', async ({ page }) => {
    await openMany(page);

    // One line: every tab has the same top, and the bar is as high as with one tab.
    const tops = await tablist(page)
      .getByRole('tab')
      .evaluateAll((tabs) => [
        ...new Set(tabs.map((t) => Math.round(t.getBoundingClientRect().y))),
      ]);
    expect(tops).toHaveLength(1);
    const bar = await page.locator('.qe-doctabs-bar').boundingBox();
    const tab = await tablist(page).getByRole('tab', { selected: true }).boundingBox();
    expect(bar?.height ?? 99).toBeLessThanOrEqual((tab?.height ?? 0) + 8);
    // The page is not pushed sideways either.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);

    // The newest tab is selected and in view; a long title is cut, the whole title is its tooltip.
    const last = tablist(page).getByRole('tab', { selected: true });
    await expect(last).toHaveAccessibleName(new RegExp(`^${titleOf(COUNT)}`));
    await expect(last).toHaveAttribute('title', titleOf(COUNT));
    await expectInStrip(page, last);
    await expectNoAxeViolations(page, 'many tabs');

    // More tabs: every tab, the selected one checked; a choice selects that tab and brings it in view.
    await more(page).click();
    const menu = page.getByRole('menu', { name: 'More tabs' });
    await expect(menu.getByRole('menuitemradio')).toHaveCount(COUNT + 1);
    await expect(menu.getByRole('menuitemradio', { checked: true })).toHaveAccessibleName(
      new RegExp(`^${titleOf(COUNT)}, Unsaved changes$`),
    );
    await expectNoAxeViolations(page, 'More tabs open');
    await menu.getByRole('menuitemradio', { name: new RegExp(`^${titleOf(2)},`) }).click();
    await expect(menu).toBeHidden();
    const second = tablist(page).getByRole('tab', { name: new RegExp(`^${titleOf(2)},`) });
    await expect(second).toHaveAttribute('aria-selected', 'true');
    await expectInStrip(page, second);
    await expect(page.locator('#qe-doc-panel .qe-sheet')).toContainText(titleOf(2));

    // A narrow window keeps the selected tab in view; a wide one needs no button.
    await page.setViewportSize({ width: 700, height: 700 });
    await expectInStrip(page, second);
    await expect(more(page)).toBeVisible();
  });

  test('keyboard: arrows, Home and End scroll the strip; More tabs opens with Enter', async ({
    page,
  }) => {
    await openMany(page);
    const tabs = tablist(page).getByRole('tab');
    await tablist(page).getByRole('tab', { selected: true }).focus();

    // Home and End reach the ends, each brought into view; the selection does not follow the focus.
    await press(page, 'Home');
    await expect(tabs.first()).toBeFocused();
    await expectInStrip(page, tabs.first());
    await expect(tabs.last()).toHaveAttribute('aria-selected', 'true');
    await press(page, 'ArrowRight', 'ArrowRight', 'ArrowRight');
    await expect(tabs.nth(3)).toBeFocused();
    await press(page, 'End');
    await expect(tabs.last()).toBeFocused();
    await expectInStrip(page, tabs.last());

    // Enter selects the tab with the focus.
    await press(page, 'Home', 'ArrowRight', 'Enter');
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expectInStrip(page, tabs.nth(1));

    // The tab list is one tab stop; the next one is More tabs. Esc closes its menu and gives the focus back.
    await tabs.nth(1).focus();
    await press(page, 'Tab');
    await expect(more(page)).toBeFocused();
    await expect(more(page)).toHaveAttribute('aria-expanded', 'false');
    await press(page, 'Enter');
    const menu = page.getByRole('menu', { name: 'More tabs' });
    await expect(menu).toBeVisible();
    await press(page, 'Escape');
    await expect(menu).toBeHidden();
    await expect(more(page)).toBeFocused();

    // Chosen by keyboard: End, Enter selects the last tab, and the focus does not fall on the body.
    await press(page, 'Enter');
    await expect(menu).toBeVisible();
    await press(page, 'End', 'Enter');
    await expect(menu).toBeHidden();
    await expect(tabs.last()).toHaveAttribute('aria-selected', 'true');
    await expectInStrip(page, tabs.last());
    await expect.poll(async () => (await active(page)).tag).not.toBe('BODY');

    // Closing tabs until they fit takes the button away.
    for (let n = 0; n < COUNT - 2; n += 1) {
      await tablist(page).getByRole('tab', { selected: true }).focus();
      await press(page, 'Delete');
      await page.getByRole('button', { name: "Don't save" }).click();
    }
    await expect(tabs).toHaveCount(3);
    await expect(more(page)).toHaveCount(0);
  });
});
