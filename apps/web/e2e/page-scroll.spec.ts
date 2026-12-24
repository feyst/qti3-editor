// The app fills the window and never scrolls as a whole; only the document scrolls, and what is scrolled
// into view there stays clear of the bars that stick to its top (WCAG 2.2, 2.4.11 Focus Not Obscured).
import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp } from './helpers';

test('scrolling a question into view moves the document only and leaves its top in sight', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  // Taller than the document, so that there is something to scroll.
  await page.setViewportSize({ width: 1280, height: 560 });
  const object = page.locator('#qe-doc-panel [data-qe-object="interaction"]');
  await expect(object).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
  ).toBeLessThanOrEqual(0);
  await expect
    .poll(() =>
      object.evaluate((el) => {
        el.scrollIntoView({ block: 'start' });
        const r = el.getBoundingClientRect();
        return {
          inside: el.contains(document.elementFromPoint(r.x + 5, r.y + 5)),
          window: scrollY,
        };
      }),
    )
    .toEqual({ inside: true, window: 0 });
});
