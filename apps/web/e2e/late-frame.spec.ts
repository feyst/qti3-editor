// What the author types right after a dialog closes goes into the page, also on a machine where the
// next animation frame comes late (a busy machine, WebKit). The focus used to come back a frame
// after the dialog: keys typed in that time went to the body and were lost, and the late focus
// moved the caret away again (template.spec in WebKit). WCAG 2.4.3 Focus Order, 3.2.1 On Focus.
// The same goes for a search (Alt+Q) started right after a dialog: the late return must not take the
// search field. Here every animation frame is held back 1 s. A focus that waited for a frame came after the
// author had gone on, and reached an editor that had been replaced meanwhile (a page error).
// For the first check the frames are not delayed but held until the test lets them go: "the page has
// the focus before any frame" then does not depend on how fast the machine is.
import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press, sheet } from './helpers';

const LATE = 1_000;

type Late = {
  next: number;
  pending: Set<number>;
  /** While set, frames are queued and only run when `release` is called. */
  held: (() => void)[] | null;
  release: () => void;
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript((late) => {
    const frame = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    // Our own ids, so a cancel has to be translated: one that reached the browser with our number
    // cancelled another frame or none, and left ours "pending" for ever (the flake of this test).
    const cancels = new Map<number, () => void>();
    const state: Late = {
      next: 0,
      pending: new Set(),
      held: null,
      release: () => {
        const queued = state.held ?? [];
        state.held = null;
        queued.forEach((run) => {
          run();
        });
      },
    };
    (window as unknown as { __late: Late }).__late = state;
    window.requestAnimationFrame = (callback) => {
      const id = (state.next += 1);
      state.pending.add(id);
      const schedule = () => {
        if (!state.pending.has(id)) return; // cancelled while held
        let timer = 0;
        const native = frame((time) => {
          timer = window.setTimeout(() => {
            state.pending.delete(id);
            callback(time);
          }, late);
        });
        cancels.set(id, () => {
          cancel(native);
          window.clearTimeout(timer);
        });
      };
      if (state.held) state.held.push(schedule);
      else schedule();
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      state.pending.delete(id);
      cancels.get(id)?.();
    };
  }, LATE);
});

const holdFrames = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { __late: Late }).__late.held = [];
  });
const releaseFrames = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { __late: Late }).__late.release();
  });

/** Waits until every frame asked for so far has run (later frames, of a loop, do not count). */
const framesDone = async (page: Page) => {
  const upTo = await page.evaluate(() => (window as unknown as { __late: Late }).__late.next);
  await expect
    .poll(
      () =>
        page.evaluate(
          (last) =>
            [...(window as unknown as { __late: Late }).__late.pending].filter((id) => id <= last)
              .length,
          upTo,
        ),
      { timeout: 30 * LATE },
    )
    .toBe(0);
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
    await holdFrames(page);
    await page.locator('[data-control-id="template.value.name"]').press('Enter');
    await expect(dialog(page)).toBeHidden();
    // No frame has run since Enter: the page has the focus without waiting for one.
    await expect(pane(page)).toBeFocused();
    await releaseFrames(page);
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
