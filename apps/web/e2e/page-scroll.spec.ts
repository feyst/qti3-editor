// The app fills the window and never scrolls as a whole; only the document scrolls, and what is scrolled
// into view there stays clear of the bars that stick to its top (WCAG 2.2, 2.4.11 Focus Not Obscured).
import { expect, test } from './fixtures';
import { insertChoice, newItem, openApp, runCommand, sheet } from './helpers';

test(
  'only the document scrolls, and what it scrolls into view stays clear of the bars',
  { tag: '@webkit' },
  async ({ page, browserName }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    // Taller than the document, so that there is something to scroll.
    await page.setViewportSize({ width: 1280, height: 560 });
    const object = page.locator('#qe-doc-panel [data-qe-object="interaction"]');
    await expect(object).toBeVisible();
    await expect
      .poll(
        async () =>
          await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
      )
      .toBeLessThanOrEqual(0);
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

    await test.step('a focused add button is not under the toolbar, however the page was scrolled', async () => {
      // WebKit: two buttons show how it scrolls to a focused one; Chromium checks more kinds.
      const more =
        browserName === 'webkit' ? ['Put in order'] : ['Put in order', 'Match', 'Connect pairs'];
      for (const command of more) {
        await sheet(page).focus();
        await page.keyboard.press('Control+End');
        await page.keyboard.press('Enter');
        await runCommand(page, command);
        await page.keyboard.press('Escape');
      }
      const adds = page.locator('.qe-ix-add');
      const count = await adds.count();
      expect(count).toBeGreaterThan(more.length - 1);
      for (let i = 0; i < count; i += 1) {
        // Scroll to the other end first, so that the focus has to scroll the button into view.
        await page.evaluate((to) => {
          const doc = document.querySelector<HTMLElement>('.qe-doc');
          if (doc) doc.scrollTop = to === 0 ? doc.scrollHeight : 0;
        }, i % 2);
        await adds.nth(i).focus();
        // WebKit animates the scroll that a focus causes, so the button is only in its place once that
        // scroll has ended; poll for the end state instead of reading the position in mid-scroll.
        await expect
          .poll(
            () =>
              adds.nth(i).evaluate((el) => {
                const doc = document.querySelector('.qe-doc')?.getBoundingClientRect();
                const r = el.getBoundingClientRect();
                const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                return {
                  covered: at !== el && !el.contains(at),
                  insideDoc: doc ? r.top >= doc.top && r.bottom <= doc.bottom : false,
                };
              }),
            { message: `add button ${String(i)}` },
          )
          .toEqual({ covered: false, insideDoc: true });
      }
    });
  },
);
