import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp, press } from './helpers';

// WCAG 1.4.10 Reflow and 2.4.11 Focus Not Obscured: the Problems panel leaves the page and the
// Scoring view their room; the panel scrolls itself.
for (const height of [720, 600, 500]) {
  for (const view of [
    { name: 'page', keys: 'Control+Shift+1' },
    { name: 'Scoring', keys: 'Control+Shift+4' },
  ]) {
    test(`1.4.10 Reflow: at 1280x${String(height)} the ${view.name} keeps two thirds of the body with the Problems panel open`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height });
      await openApp(page);
      await newItem(page);
      await insertChoice(page);
      await press(page, view.keys);
      await press(page, 'F7');
      await expect(page.locator('[data-region="problems"]')).toBeVisible();
      const sizes = await page.evaluate(() => {
        const h = (sel: string) => document.querySelector(sel)?.getBoundingClientRect().height ?? 0;
        return { body: h('.qe-body'), doc: h('main.qe-doc'), panel: h('[data-region="problems"]') };
      });
      expect(sizes.doc).toBeGreaterThanOrEqual(sizes.body * 0.65);
      expect(sizes.panel).toBeLessThanOrEqual(sizes.body * 0.35 + 1);
    });
  }
}
