// The status bar speaks for the tab that is open, as Word does: a tab without work of its own is
// not "unsaved" because another tab of the package is (walkthrough smoke test 2026-12-19; schil.md
// "Opslagstatus"). Also: a long path under Recent is cut in the middle and stays inside its column.
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press } from './helpers';

const PKG = '/Documents/two.zip';
const status = (page: Page) => page.getByRole('status').filter({ hasText: /Saved|Unsaved/ });

test('a tab without changes of its own does not say "Unsaved changes"', async ({ page }) => {
  test.setTimeout(90_000);
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('First');
  await page.evaluate((p) => {
    window.__qti3?.controller.nextPick(p);
  }, PKG);
  await press(page, 'Control+s');
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(status(page)).toContainText(/^Saved \d\d:\d\d/);

  await page.getByRole('button', { name: 'New in this package' }).click();
  await page
    .getByRole('menu', { name: 'New in this package' })
    .getByRole('menuitem', { name: 'Short answer', exact: true })
    .click();
  await page.getByRole('document', { name: 'Item text', exact: true }).focus();
  await page.keyboard.type('Second');
  await expect(status(page)).toContainText('Unsaved changes');
  await expect(page.getByRole('tab', { name: /Unsaved changes/ })).toHaveCount(1);

  // Back in the first tab, which has no dot: its own text says it is saved.
  const first = page.getByRole('tab', { name: 'Untitled item', exact: true });
  await first.click();
  await expect(first).toHaveAttribute('aria-selected', 'true');
  await expect(status(page)).toContainText('Saved · other tabs have changes');
  await expect(status(page)).not.toContainText('Unsaved changes');
});

test.describe('Recent on Start with a long path', () => {
  const LONG =
    '/Users/someone/Documents/Assessments/Spring term 2027/Year 4 mathematics/Draft versions/capital.xml';

  async function recentWith(page: Page, w: number, h: number): Promise<void> {
    await page.setViewportSize({ width: w, height: h });
    await openApp(page);
    await page.evaluate(
      ([p, xml]) => {
        const hooks = window.__qti3;
        if (!hooks) throw new Error('no hooks');
        hooks.controller.disk.set(p, new TextEncoder().encode(xml));
        hooks.controller.nextPick(p);
      },
      [
        LONG,
        '<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q1" title="Capital" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>Capital?</p></qti-item-body></qti-assessment-item>',
      ] as const,
    );
    await page.getByRole('button', { name: /^Open/ }).click();
    await expect(page.getByRole('tab', { name: /Capital/ })).toBeVisible();
    await page.locator('.qe-doctab-close').first().click();
    await page.getByRole('tab', { name: 'Start' }).click();
  }

  for (const [w, h] of [
    [1280, 800],
    [320, 256],
  ] as const) {
    test(`1.4.10 Reflow: at ${String(w)}x${String(h)} the path is cut in the middle, the full path is the tooltip and the name`, async ({
      page,
    }) => {
      await recentWith(page, w, h);
      const entry = page.locator('[data-open-recent]').first();
      await expect(entry).toBeVisible();
      // The whole path is the name of the button and the tooltip of the place; the place shown is cut.
      await expect(entry).toHaveAccessibleName(`capital, ${LONG}`);
      const place = page.locator('.qe-start-place').first();
      await expect(place).toHaveAttribute('title', LONG);
      await expect(place.locator('[aria-hidden="true"]')).toContainText('…');
      // Nothing scrolls sideways.
      const overflow = await page.evaluate(() => {
        const wide = (el: Element | null) => (el ? el.scrollWidth > el.clientWidth + 1 : false);
        return {
          page: document.documentElement.scrollWidth > window.innerWidth,
          start: wide(document.querySelector('.qe-start')),
          panel: wide(document.getElementById('qe-doc-panel')),
        };
      });
      expect(overflow).toEqual({ page: false, start: false, panel: false });
    });
  }
});
