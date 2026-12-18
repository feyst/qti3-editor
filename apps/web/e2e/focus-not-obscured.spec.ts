// WCAG 2.4.11 Focus Not Obscured: a control of the page that gets focus is not hidden behind a bar of the
// app, wherever the page was scrolled to (the add button of a match question, found by the chain test).
import { expect, test } from './fixtures';
import { newItem, openApp, runCommand, sheet } from './helpers';

test('a focused add button is not under the toolbar, however the page was scrolled', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Plants');
  for (const command of ['Multiple choice', 'Put in order', 'Match', 'Connect pairs']) {
    await sheet(page).focus();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await runCommand(page, command);
    await page.keyboard.press('Escape');
  }
  const adds = page.locator('.qe-ix-add');
  const count = await adds.count();
  expect(count).toBeGreaterThan(2);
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
