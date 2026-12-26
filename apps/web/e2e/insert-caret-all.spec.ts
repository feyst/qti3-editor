// After a question is inserted the caret is where the teacher goes on typing (first-use walkthrough H3,
// interacties.md 4.2): in the question when the page has no text yet, in the first answer when the question
// is typed above. Kinds that put it differently (a block of answers, a box in the text, a picture) in a
// real browser; all kinds are in src/shell/insertCaret.test.ts.
import { expect, test, type Page } from './fixtures';
import { newItem, openApp } from './helpers';

interface Kind {
  label: string;
  /** Asks for a picture first. */
  picture?: boolean;
  /** The class of the control that has the focus when the question is typed above. */
  above: string;
  /** The same when the page has no text yet. */
  empty: string;
  /** The case WebKit runs for this kind; none: Chromium only (the time budget of WebKit is tight). */
  webkit?: 'empty' | 'above';
}

const KINDS: Kind[] = [
  { label: 'Multiple choice', above: 'qe-ix-text', empty: 'qe-ix-prompt', webkit: 'above' },
  // On an empty page the question comes first: a line of the page above the answer box (H4).
  { label: 'Short answer', above: 'qe-ix-text', empty: 'ProseMirror', webkit: 'empty' },
  {
    label: 'Click areas on a picture',
    picture: true,
    above: 'qe-gx-prompt',
    empty: 'qe-gx-prompt',
    webkit: 'above',
  },
  // In the middle of the menu, where the pointer stays on another item while the menu closes: that item
  // took the focus, and the menu then handed it to its button.
  { label: 'Connect pairs', above: 'qe-ix-text', empty: 'qe-ix-prompt' },
];

async function insert(page: Page, kind: Kind): Promise<void> {
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: new RegExp(`^${kind.label}(\\.| |$)`) }).click();
  if (!kind.picture) return;
  const dialog = page.getByRole('dialog');
  await page.locator('[data-control-id="graphic.dialog.src"]').fill('images/plant.png');
  await page.locator('[data-control-id="graphic.dialog.alt"]').fill('A plant');
  await dialog.getByRole('button', { name: 'Insert' }).click();
  await expect(dialog).toBeHidden();
}

const focused = (page: Page) => page.evaluate(() => document.activeElement?.className ?? '');

/** The caret comes in this control and is still there when the menu has closed. */
async function expectCaret(page: Page, control: string): Promise<void> {
  await expect.poll(() => focused(page)).toContain(control);
  await expect(page.getByRole('menu')).toHaveCount(0);
  await page.evaluate(
    () =>
      new Promise((done) => {
        setTimeout(done, 200);
      }),
  );
  expect(await focused(page)).toContain(control);
}

/** A further new item, in a tab of its own. */
async function anotherItem(page: Page): Promise<void> {
  await page.getByRole('tab', { name: 'Start' }).click();
  await newItem(page);
}

test(
  'after Insert question the caret is where the teacher goes on: empty page and text above',
  { tag: '@webkit' },
  async ({ page, browserName }) => {
    // With the fading of the menus, as most people have it: a menu then takes longer to close.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openApp(page);
    // WebKit: one case per way the caret is placed (an answer of a block, a line above a box in the
    // text, focus after a dialog). Chromium: every kind on both pages.
    const runs = (kind: Kind, state: 'empty' | 'above') =>
      browserName !== 'webkit' || kind.webkit === state;
    for (const kind of KINDS) {
      if (runs(kind, 'empty'))
        await test.step(`${kind.label}, empty page`, async () => {
          await anotherItem(page);
          await insert(page, kind);
          await expectCaret(page, kind.empty);
        });
      if (runs(kind, 'above'))
        await test.step(`${kind.label}, text above`, async () => {
          await anotherItem(page);
          await page.keyboard.type('Which pigment makes a leaf green?');
          await insert(page, kind);
          await expectCaret(page, kind.above);
        });
    }
  },
);
