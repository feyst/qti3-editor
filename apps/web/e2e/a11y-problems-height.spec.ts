import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp, press } from './helpers';

// WCAG 1.4.10 Reflow and 2.4.11 Focus Not Obscured: the Problems panel leaves the page and the
// Scoring view their room; the panel scrolls itself.
test('1.4.10 Reflow: at 1280 wide the page and Scoring keep two thirds of the body with the Problems panel open', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await press(page, 'F7');
  await expect(page.locator('[data-region="problems"]')).toBeVisible();
  for (const [view, keys] of [
    ['page', 'Control+Shift+1'],
    ['Scoring', 'Control+Shift+4'],
  ] as const) {
    await press(page, keys);
    for (const height of [720, 600, 500]) {
      await page.setViewportSize({ width: 1280, height });
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const h = (sel: string) =>
                document.querySelector(sel)?.getBoundingClientRect().height ?? 0;
              const body = h('.qe-body');
              return (
                h('main.qe-doc') >= body * 0.65 && h('[data-region="problems"]') <= body * 0.35 + 1
              );
            }),
          { message: `${view} at 1280x${String(height)}` },
        )
        .toBe(true);
    }
  }
});
