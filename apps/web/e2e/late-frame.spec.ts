// What the author types right after a dialog closes goes into the page, also on a machine where the
// next animation frame comes late (a busy machine, WebKit). The focus used to come back a frame
// after the dialog: keys typed in that time went to the body and were lost, and the late focus
// moved the caret away again (template.spec in WebKit). WCAG 2.4.3 Focus Order, 3.2.1 On Focus.
// The same goes for a search (Alt+Q) started right after a dialog: the late return must not take the
// search field. Here every animation frame is held back 1 s. A focus that waited for a frame came after the
// author had gone on, and reached an editor that had been replaced meanwhile (a page error).
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press, sheet } from './helpers';

const LATE = 1_000;

type Late = { next: number; pending: Set<number> };

test.beforeEach(async ({ page }) => {
  await page.addInitScript((late) => {
    const state: Late = { next: 0, pending: new Set() };
    (window as unknown as { __late: Late }).__late = state;
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      const id = (state.next += 1);
      state.pending.add(id);
      return frame((time) => {
        setTimeout(() => {
          state.pending.delete(id);
          callback(time);
        }, late);
      });
    };
  }, LATE);
});

/** Waits until every frame asked for so far has run (later frames, of a loop, do not count). */
const framesDone = async (page: Page) => {
  const upTo = await page.evaluate(() => (window as unknown as { __late: Late }).__late.next);
  await page.waitForFunction(
    (last) => [...(window as unknown as { __late: Late }).__late.pending].every((id) => id > last),
    upTo,
    { timeout: 10 * LATE },
  );
};

const dialog = (page: Page) => page.getByRole('dialog');
const pane = (page: Page) => page.locator('#qe-doc-panel .ProseMirror');

test(
  'a dialog gives the focus back at once; a late frame reaches neither a search nor a new page',
  { tag: '@webkit' },
  async ({ page }) => {
    test.setTimeout(60_000);
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('What is 7 times 8?');
    await page.keyboard.press('Home');
    for (let i = 0; i < 8; i += 1) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Control+F9');
    await expect(dialog(page)).toContainText('Make “7” a variable');
    await page.locator('[data-control-id="template.value.name"]').press('Enter');
    await expect(dialog(page)).toBeHidden();
    // Well within the late frame: the page has the focus already.
    await expect(pane(page)).toBeFocused({ timeout: LATE / 3 });
    await press(page, 'Alt+q');
    await page.keyboard.type('Picture');
    await framesDone(page);
    await expect(page.locator('[data-control-id="shell.search"]')).toBeFocused();
    await expect(page.getByRole('option', { name: /^Picture/ }).first()).toBeVisible();
    await press(page, 'Escape');
    await expect(pane(page)).toBeFocused({ timeout: 10 * LATE });
    // The author goes on before that frame: selects the field (as for its Properties), goes to the
    // XML and back, which builds the page again.
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Control+Shift+3');
    await expect(pane(page)).toHaveCount(0, { timeout: 10 * LATE });
    await page.keyboard.press('Control+Shift+1');
    await expect(pane(page)).toBeVisible({ timeout: 10 * LATE });
    await pane(page).click();
    await page.keyboard.press('End');
    // The late frames run: a focus that waited for one must not reach the page that is gone
    // (a page error, which the fixture reports) nor take the focus from where the author is.
    await framesDone(page);
    await page.keyboard.type(' Or not?');
    await expect(sheet(page)).toContainText('What is «a» times 8? Or not?', { timeout: 10 * LATE });
  },
);
