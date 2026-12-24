// After any question is inserted the caret is where the teacher goes on typing (first-use walkthrough H3,
// interacties.md 4.2): in the first answer, gap, word to mark or field of the new question when the question is
// typed above, in the question field when the page has no text yet. Parameterised over the 20 kinds of
// Insert > Question; the focus must be inside the new object (or in the text it is made from).
import { expect, test, type Page } from './fixtures';
import { newItem, openApp } from './helpers';

type Dialog = 'graphic' | 'pci' | 'drawing' | 'none';
interface Kind {
  label: string;
  dialog: Dialog;
  /** The question is made from a selected word of the text. */
  fromWord?: boolean;
  /** The class of the control that has the focus when the question is typed above. */
  above: string;
  /** The same when the page has no text yet; defaults to `above`. */
  empty?: string;
}

const PROMPT = 'qe-ix-prompt';
const KINDS: Kind[] = [
  { label: 'Multiple choice', dialog: 'none', above: 'qe-ix-text', empty: PROMPT },
  // On an empty page the question comes first: a line of the page above the answer box (H4).
  { label: 'Short answer', dialog: 'none', above: 'qe-ix-text', empty: 'ProseMirror' },
  { label: 'Long answer', dialog: 'none', above: PROMPT },
  { label: 'Dropdown in text', dialog: 'none', above: 'qe-ix-text' },
  { label: 'Put in order', dialog: 'none', above: 'qe-ix-text', empty: PROMPT },
  { label: 'Match pairs', dialog: 'none', above: 'qe-ix-text', empty: PROMPT },
  { label: 'Connect pairs', dialog: 'none', above: 'qe-ix-text', empty: PROMPT },
  { label: 'Drag words into gaps', dialog: 'none', fromWord: true, above: 'qe-gap' },
  { label: 'Select words in a text', dialog: 'none', fromWord: true, above: 'qe-hottext-word' },
  { label: 'Click areas on a picture', dialog: 'graphic', above: 'qe-gx-prompt' },
  { label: 'Click a point on a picture', dialog: 'graphic', above: 'qe-gx-prompt' },
  { label: 'Place an object on a picture', dialog: 'graphic', above: 'qe-gx-prompt' },
  { label: 'Put areas of a picture in order', dialog: 'graphic', above: 'qe-gx-prompt' },
  { label: 'Connect areas of a picture', dialog: 'graphic', above: 'qe-gx-prompt' },
  { label: 'Drag pictures onto a picture', dialog: 'graphic', above: 'qe-gx-prompt' },
  { label: 'Custom question', dialog: 'pci', above: PROMPT },
  { label: 'Drawing on a picture', dialog: 'drawing', above: PROMPT },
  { label: 'File upload', dialog: 'none', above: PROMPT },
  { label: 'Slider', dialog: 'none', above: PROMPT },
  { label: 'Hint button', dialog: 'none', above: 'qe-ix-sentence-input' },
];

async function insert(page: Page, kind: Kind): Promise<void> {
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: new RegExp(`^${kind.label}(\\.| |$)`) }).click();
  const dialog = page.getByRole('dialog');
  if (kind.dialog !== 'none') {
    await expect(dialog).toBeVisible();
    if (kind.dialog === 'graphic') {
      await page.locator('[data-control-id="graphic.dialog.src"]').fill('images/plant.png');
      await page.locator('[data-control-id="graphic.dialog.alt"]').fill('A plant');
    } else if (kind.dialog === 'pci') {
      await page.locator('[data-ix="pci-insert-module"]').fill('mod/x.js');
      await page.locator('[data-ix="pci-insert-type"]').fill('urn:x:y');
    } else {
      await page.locator('[data-control-id="drawing.picture"]').fill('images/plant.png');
      await page.locator('[data-control-id="drawing.description"]').fill('A plant');
    }
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog).toBeHidden();
  }
}

/** The class of the focused control, and whether it sits in the new question in the popover of an inline question, or in the page text it was made from. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement;
    return {
      className: a instanceof HTMLElement ? a.className : '',
      inObject: !!a?.closest('[data-qe-object="interaction"]'),
      inPopover: !!a?.closest('.qe-popover'),
      inText: !!a?.closest('.ProseMirror') && !a.closest('[data-qe-object="interaction"]'),
    };
  });

for (const kind of KINDS) {
  test(`${kind.label}: the caret is where the teacher goes on, text above`, async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Which pigment makes a leaf green?');
    if (kind.fromWord) await page.keyboard.press('Shift+Control+ArrowLeft');
    await insert(page, kind);
    await expect.poll(async () => (await focused(page)).className).toContain(kind.above);
    const at = await focused(page);
    expect(
      at.inObject || at.inText || at.inPopover,
      'the focus is in the question, its popover or its text',
    ).toBe(true);
  });

  if (kind.fromWord) continue; // made from a word: there is no empty-page case
  test(`${kind.label}: the caret is where the teacher goes on, empty page`, async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insert(page, kind);
    await expect
      .poll(async () => (await focused(page)).className)
      .toContain(kind.empty ?? kind.above);
  });
}
