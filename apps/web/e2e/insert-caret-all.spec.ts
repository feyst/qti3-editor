// After a question is inserted the caret is where the teacher goes on typing (first-use walkthrough H3,
// interacties.md 4.2): in the question when the page has no text yet, in the first answer when the question
// is typed above. In a real browser one case per way the caret is placed (an answer of a block, a line above
// a box in the text, focus after a dialog); every kind on both pages is src/shell/insertCaret.test.ts.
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
  /** The case run for this kind. */
  run: 'empty' | 'above';
}

const KINDS: Kind[] = [
  { label: 'Multiple choice', above: 'qe-ix-text', empty: 'qe-ix-prompt', run: 'above' },
  // On an empty page the question comes first: a line of the page above the answer box (H4).
  { label: 'Short answer', above: 'qe-ix-text', empty: 'ProseMirror', run: 'empty' },
  {
    label: 'Click areas on a picture',
    picture: true,
    above: 'qe-gx-prompt',
    empty: 'qe-gx-prompt',
    run: 'above',
  },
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

/** A further new item, in a tab of its own. */
async function anotherItem(page: Page): Promise<void> {
  await page.getByRole('tab', { name: 'Start' }).click();
  await newItem(page);
}

test(
  'after Insert question the caret is where the teacher goes on: empty page and text above',
  { tag: '@webkit' },
  async ({ page, browserName }) => {
    await openApp(page);
    // WebKit runs only the empty page: the answer of a block is in keyboard-first-use.spec.ts,
    // focus after a dialog in late-frame.spec.ts and walkthrough-graphic.spec.ts, which run there too.
    for (const kind of KINDS) {
      if (browserName === 'webkit' && kind.run !== 'empty') continue;
      await test.step(`${kind.label}, ${kind.run === 'empty' ? 'empty page' : 'text above'}`, async () => {
        await anotherItem(page);
        if (kind.run === 'above') await page.keyboard.type('Which pigment makes a leaf green?');
        await insert(page, kind);
        await expect.poll(() => focused(page)).toContain(kind[kind.run]);
      });
    }
  },
);
