import { expect, test, type Page } from './fixtures';
import { newItem, openApp, press } from './helpers';

/**
 * How far a teacher has to look for the settings they use most (ADR 0008: only some attributes
 * have a control of their own; walkthrough docs/team/walkthrough-properties-2026-12-23.md). Per
 * kind of question the five attributes a teacher or test constructor needs most:
 *
 * - Reach: within three clicks (one to put the caret in the question or an answer, then a tab of
 *   the side panel or a fold), or on the page itself, or else an explanation (`why`) why it is not.
 * - Alt+Q: the teacher's word and the QTI attribute name; Enter on the first hit must land on a
 *   control of the attribute. `alt` is the state now ([word, QTI name]): the test fails when it
 *   changes, in either direction, so the bar only goes up.
 *
 * Goal: Alt+Q 100 of 100 (frontend-properties raises `alt` as H1–H3 land).
 * Now (04dd3b2): 32 of 100 by at least one of the two queries, 19 by both.
 */
interface Want {
  attr: string;
  word: string;
  /** Controls that set the attribute (`data-control-id`). */
  ids: string[];
  /** Why it is not within three clicks of a new question. */
  why?: string;
  /** It is on the page itself: this text shows in the question. */
  onPage?: string;
  /** Alt+Q lands on it now: [teacher's word, QTI name]. */
  alt?: [boolean, boolean];
}

const KINDS: Record<string, Want[]> = {
  'Multiple choice': [
    {
      attr: 'qti-choice-interaction/@max-choices',
      alt: [false, true],

      word: 'answers',
      ids: ['choice.pick', 'choice.maxChoices'],
    },
    {
      attr: 'qti-choice-interaction/@min-choices',
      word: 'minimum',
      ids: ['choice.minChoices'],
      why: 'appears when Students pick is Up to\u2026 (H2)',
    },
    {
      attr: 'qti-choice-interaction/@shuffle',
      alt: [true, true],

      word: 'shuffle',
      ids: ['choice.shuffle'],
    },
    {
      attr: 'qti-simple-choice/@fixed',
      word: 'keep in place',
      ids: ['choice.keepInPlace'],
      why: 'in the object menu of an answer, not in Properties (H3)',
    },
    {
      attr: 'qti-choice-interaction/@orientation',
      alt: [false, true],

      word: 'horizontal',
      ids: ['ixclass.orientation'],
    },
  ],
  'Short answer': [
    {
      attr: 'qti-text-entry-interaction/@expected-length',
      alt: [false, true],

      word: 'width',
      ids: ['textEntry.length'],
    },
    {
      attr: 'qti-response-declaration/@base-type',
      alt: [false, true],

      word: 'number',
      ids: ['textEntry.answerIs', 'slider.answerIs', 'pci.baseType'],
    },
    {
      attr: 'qti-map-entry/@case-sensitive',
      alt: [true, true],

      word: 'capital',
      ids: ['textEntry.ignoreCase'],
    },
    {
      attr: 'qti-text-entry-interaction/@pattern-mask',
      alt: [true, true],

      word: 'pattern',
      ids: ['textEntry.pattern'],
    },
    {
      attr: 'qti-text-entry-interaction/@placeholder-text',
      alt: [true, true],

      word: 'placeholder',
      ids: ['textEntry.placeholder'],
    },
  ],
  'Long answer': [
    {
      attr: 'qti-extended-text-interaction/@expected-lines',
      alt: [true, true],

      word: 'lines',
      ids: ['extendedText.lines'],
    },
    {
      attr: 'qti-extended-text-interaction/@expected-length',
      word: 'length',
      ids: ['extendedText.length'],
    },
    { attr: 'qti-extended-text-interaction/@format', word: 'format', ids: ['extendedText.format'] },
    {
      attr: 'qti-extended-text-interaction/@placeholder-text',
      word: 'placeholder',
      ids: ['extendedText.placeholder'],
    },
    {
      attr: 'qti-extended-text-interaction/@min-strings',
      word: 'required',
      ids: ['extendedText.minStrings'],
      why: 'appears with more than one answer (H2)',
    },
  ],
  'Dropdown in text': [
    {
      attr: 'qti-inline-choice-interaction/@shuffle',
      word: 'shuffle',
      ids: ['inlineChoice.shuffle'],
    },
    {
      attr: 'qti-inline-choice-interaction/@required',
      alt: [true, true],

      word: 'required',
      ids: ['inlineChoice.required'],
    },
    {
      attr: 'qti-inline-choice-interaction/@data-prompt',
      alt: [true, true],

      word: 'prompt',
      ids: ['inlineChoice.prompt'],
    },
    {
      attr: 'qti-inline-choice/@fixed',
      word: 'keep in place',
      ids: ['inlineChoice.keepInPlace'],
      why: 'in the object menu of an option, not in Properties (H3)',
    },
    { attr: 'qti-inline-choice-interaction/@class', word: 'width', ids: ['inlineChoice.width'] },
  ],
  'Put in order': [
    { attr: 'qti-order-interaction/@shuffle', word: 'shuffle', ids: ['order.shuffle'] },
    {
      attr: 'qti-order-interaction/@max-choices',
      word: 'how many',
      ids: ['order.pick', 'order.maxChoices'],
    },
    {
      attr: 'qti-order-interaction/@min-choices',
      word: 'minimum',
      ids: ['order.minChoices'],
      why: 'appears when Students order is Up to\u2026 (H2)',
    },
    {
      attr: 'qti-order-interaction/@orientation',
      alt: [false, true],

      word: 'horizontal',
      ids: ['ixclass.orientation'],
    },
    {
      attr: 'qti-simple-choice/@fixed',
      word: 'keep in place',
      ids: ['choice.keepInPlace'],
      why: 'in the object menu of an answer, not in Properties (H3)',
    },
  ],
  'Match pairs': [
    {
      attr: 'qti-match-interaction/@max-associations',
      alt: [false, true],

      word: 'pairs',
      ids: ['match.maxAssociations'],
    },
    {
      attr: 'qti-match-interaction/@min-associations',
      alt: [false, true],

      word: 'minimum',
      ids: ['match.minAssociations'],
    },
    { attr: 'qti-match-interaction/@shuffle', word: 'shuffle', ids: ['match.shuffle'] },
    {
      attr: 'qti-simple-associable-choice/@match-max',
      alt: [false, true],

      word: 'more than once',
      ids: [
        'match.itemMax',
        'associate.itemMax',
        'match.leftMax',
        'match.rightMax',
        'associate.eachMax',
      ],
    },
    {
      attr: 'qti-simple-associable-choice/@fixed',
      word: 'keep in place',
      ids: ['match.itemFixed', 'associate.itemFixed'],
    },
  ],
  'Connect pairs': [
    {
      attr: 'qti-associate-interaction/@max-associations',
      word: 'pairs',
      ids: ['associate.maxAssociations'],
    },
    {
      attr: 'qti-associate-interaction/@min-associations',
      word: 'minimum',
      ids: ['associate.minAssociations'],
    },
    { attr: 'qti-associate-interaction/@shuffle', word: 'shuffle', ids: ['associate.shuffle'] },
    {
      attr: 'qti-simple-associable-choice/@match-max',
      word: 'more than once',
      ids: [
        'match.itemMax',
        'associate.itemMax',
        'match.leftMax',
        'match.rightMax',
        'associate.eachMax',
      ],
    },
    {
      attr: 'qti-simple-associable-choice/@match-min',
      word: 'at least',
      ids: ['match.itemMin', 'associate.itemMin'],
    },
  ],
  'Drag words into gaps': [
    {
      attr: 'qti-gap-match-interaction/@max-associations',
      alt: [true, false],

      word: 'gaps',
      ids: ['gapMatch.maxAssociations'],
    },
    { attr: 'qti-gap-match-interaction/@shuffle', word: 'shuffle', ids: ['gapMatch.shuffle'] },
    { attr: 'qti-gap-text/@match-max', word: 'more than once', ids: ['gapMatch.reuse'] },
    { attr: 'qti-gap/@required', word: 'required', ids: ['gapMatch.required'] },
    {
      attr: 'qti-gap-match-interaction/@min-associations',
      word: 'minimum',
      ids: ['gapMatch.minAssociations'],
    },
  ],
  'Select words in a text': [
    {
      attr: 'qti-hottext-interaction/@max-choices',
      word: 'how many',
      ids: ['hottext.pick', 'hottext.maxChoices'],
    },
    {
      attr: 'qti-hottext-interaction/@min-choices',
      word: 'minimum',
      ids: ['hottext.minChoices'],
      why: 'appears when Students pick is Up to\u2026 (H2)',
    },
    {
      attr: 'qti-hottext-interaction/@data-max-selections-message',
      word: 'message',
      ids: ['hottext.messageMany'],
    },
    {
      attr: 'qti-hottext-interaction/@class',
      word: 'hide',
      ids: ['hottext.hideControls', 'hottext.unselectedHidden'],
    },
    {
      attr: 'qti-hottext-interaction/@data-min-selections-message',
      word: 'too few',
      ids: ['hottext.messageFew'],
    },
  ],
  'Click areas on a picture': [
    {
      attr: 'qti-hotspot-interaction/@max-choices',
      word: 'how many',
      ids: ['graphic.hotspot.pick', 'graphic.hotspot.maxChoices'],
    },
    {
      attr: 'qti-hotspot-interaction/@min-choices',
      word: 'minimum',
      ids: ['graphic.hotspot.minChoices', 'graphic.hotspot.required'],
    },
    {
      attr: 'qti-hotspot-choice/@shape',
      alt: [true, true],

      word: 'shape',
      ids: ['graphic.area.shape'],
    },
    {
      attr: 'qti-hotspot-choice/@hotspot-label',
      alt: [false, true],

      word: 'name',
      ids: ['graphic.area.name'],
    },
    {
      attr: 'img/@src',
      word: 'picture',
      ids: [
        'page.picture.file',
        'page.picture.change',
        'drawing.picture',
        'graphic.position.objectSrc',
        'graphic.picture.src',
        'graphic.picture.change',
        'package.fix.useFile',
        'package.fix.takeOut',
      ],
    },
  ],
  'Click a point on a picture': [
    {
      attr: 'qti-select-point-interaction/@max-choices',
      word: 'how many',
      ids: ['graphic.selectPoint.pick', 'graphic.selectPoint.maxChoices'],
    },
    {
      attr: 'qti-select-point-interaction/@min-choices',
      word: 'minimum',
      ids: ['graphic.selectPoint.minChoices', 'graphic.selectPoint.required'],
    },
    {
      attr: 'qti-area-map-entry/@coords',
      word: 'tolerance',
      ids: ['graphic.selectPoint.moveInside', 'graphic.position.tolerance'],
      why: 'appears once the point or object is placed (K6)',
    },
    {
      attr: 'img/@src',
      word: 'picture',
      ids: [
        'page.picture.file',
        'page.picture.change',
        'drawing.picture',
        'graphic.position.objectSrc',
        'graphic.picture.src',
        'graphic.picture.change',
        'package.fix.useFile',
        'package.fix.takeOut',
      ],
    },
    {
      attr: 'qti-select-point-interaction/@aria-label',
      word: 'description',
      ids: ['graphic.a11y.label'],
    },
  ],
  'Place an object on a picture': [
    {
      attr: 'qti-position-object-interaction/@max-choices',
      word: 'how many',
      ids: ['graphic.position.pick', 'graphic.position.maxChoices'],
      why: 'appears once the object is drawn (H2)',
    },
    {
      attr: 'qti-position-object-interaction/@min-choices',
      word: 'minimum',
      ids: ['graphic.position.minChoices', 'graphic.position.required'],
      why: 'appears once the object is drawn (H2)',
    },
    {
      attr: 'qti-position-object-interaction/@center-point',
      word: 'hold',
      ids: ['graphic.position.holding', 'graphic.position.holdX', 'graphic.position.holdY'],
      why: 'appears once the object is drawn (H2)',
    },
    {
      attr: 'qti-area-map-entry/@coords',
      word: 'tolerance',
      ids: ['graphic.selectPoint.moveInside', 'graphic.position.tolerance'],
      why: 'appears once the point or object is placed (K6)',
    },
    {
      attr: 'img/@src',
      word: 'picture',
      ids: [
        'page.picture.file',
        'page.picture.change',
        'drawing.picture',
        'graphic.position.objectSrc',
        'graphic.picture.src',
        'graphic.picture.change',
        'package.fix.useFile',
        'package.fix.takeOut',
      ],
    },
  ],
  'Put areas of a picture in order': [
    {
      attr: 'qti-graphic-order-interaction/@max-choices',
      word: 'how many',
      ids: ['graphic.order.which', 'graphic.order.max'],
    },
    {
      attr: 'qti-graphic-order-interaction/@min-choices',
      word: 'minimum',
      ids: ['graphic.order.min'],
      why: 'appears when Students order is Up to\u2026 (H2)',
    },
    {
      attr: 'qti-hotspot-choice/@shape',
      alt: [true, true],

      word: 'shape',
      ids: ['graphic.area.shape'],
    },
    {
      attr: 'qti-graphic-order-interaction/@data-qte-keep-order',
      word: 'keep order',
      ids: ['graphic.order.keep', 'graphic.order.warnAgain'],
      why: 'not shown in a new question with one area (K5)',
    },
    {
      attr: 'img/@src',
      word: 'picture',
      ids: [
        'page.picture.file',
        'page.picture.change',
        'drawing.picture',
        'graphic.position.objectSrc',
        'graphic.picture.src',
        'graphic.picture.change',
        'package.fix.useFile',
        'package.fix.takeOut',
      ],
    },
  ],
  'Connect areas of a picture': [
    {
      attr: 'qti-graphic-associate-interaction/@max-associations',
      word: 'pairs',
      ids: ['graphic.associate.maxAssociations', 'graphic.associate.follow'],
    },
    {
      attr: 'qti-graphic-associate-interaction/@min-associations',
      word: 'minimum',
      ids: ['graphic.associate.minAssociations'],
    },
    {
      attr: 'qti-associable-hotspot/@match-max',
      word: 'more than once',
      ids: [
        'graphic.gap.eachArea',
        'graphic.gap.thisAreaMax',
        'graphic.gap.areaMax',
        'graphic.associate.matchMax',
      ],
    },
    {
      attr: 'qti-associable-hotspot/@shape',
      alt: [true, true],

      word: 'shape',
      ids: ['graphic.area.shape'],
    },
    {
      attr: 'img/@src',
      word: 'picture',
      ids: [
        'page.picture.file',
        'page.picture.change',
        'drawing.picture',
        'graphic.position.objectSrc',
        'graphic.picture.src',
        'graphic.picture.change',
        'package.fix.useFile',
        'package.fix.takeOut',
      ],
    },
  ],
  'Drag pictures onto a picture': [
    {
      attr: 'qti-graphic-gap-match-interaction/@max-associations',
      word: 'how many',
      ids: ['graphic.gap.maxAssociations', 'graphic.gap.followAreas'],
    },
    {
      attr: 'qti-graphic-gap-match-interaction/@min-associations',
      word: 'minimum',
      ids: ['graphic.gap.minAssociations'],
    },
    {
      attr: 'qti-gap-img/@match-max',
      word: 'more than once',
      ids: ['graphic.gap.eachPicture', 'graphic.gap.pieceMax'],
    },
    {
      attr: 'qti-associable-hotspot/@match-max',
      word: 'area',
      ids: [
        'graphic.gap.eachArea',
        'graphic.gap.thisAreaMax',
        'graphic.gap.areaMax',
        'graphic.associate.matchMax',
      ],
    },
    {
      attr: 'img/@src',
      word: 'picture',
      ids: [
        'page.picture.file',
        'page.picture.change',
        'drawing.picture',
        'graphic.position.objectSrc',
        'graphic.picture.src',
        'graphic.picture.change',
        'package.fix.useFile',
        'package.fix.takeOut',
      ],
    },
  ],
  'Custom question (PCI)': [
    {
      attr: 'qti-portable-custom-interaction/@module',
      alt: [true, true],

      word: 'module',
      ids: ['pci.module'],
    },
    {
      attr: 'qti-portable-custom-interaction/@custom-interaction-type-identifier',
      alt: [false, true],

      word: 'type',
      ids: ['pci.type'],
    },
    {
      attr: 'qti-response-declaration/@base-type',
      word: 'answer is',
      ids: ['textEntry.answerIs', 'slider.answerIs', 'pci.baseType'],
    },
    {
      attr: 'qti-response-declaration/@cardinality',
      alt: [false, true],

      word: 'how many answers',
      ids: ['pci.cardinality'],
    },
    {
      attr: 'qti-portable-custom-interaction/@data-*',
      word: 'data',
      ids: ['pci.settingValue', 'page.attr.data-name'],
    },
  ],
  'Drawing on a picture': [
    {
      attr: 'img/@src',
      word: 'picture',
      ids: [
        'page.picture.file',
        'page.picture.change',
        'drawing.picture',
        'graphic.position.objectSrc',
        'graphic.picture.src',
        'graphic.picture.change',
        'package.fix.useFile',
        'package.fix.takeOut',
      ],
    },
    {
      attr: 'img/@width',
      word: 'width',
      ids: ['page.image.width', 'page.picture.width', 'drawing.width', 'graphic.picture.width'],
    },
    {
      attr: 'img/@height',
      word: 'height',
      ids: [
        'page.image.height',
        'page.picture.height',
        'page.picture.proportions',
        'drawing.height',
        'graphic.picture.height',
        'graphic.picture.keepProportions',
      ],
    },
    {
      attr: 'qti-drawing-interaction/picture',
      alt: [true, true],

      word: 'stored',
      ids: ['drawing.storedAs'],
    },
    { attr: 'qti-drawing-interaction/@class', word: 'class', ids: ['page.attr.class'] },
  ],
  'File upload': [
    {
      attr: 'qti-upload-interaction/@type',
      word: 'file type',
      ids: [],
      onPage: 'File types students may hand in',
    },
    { attr: 'qti-upload-interaction/@class', word: 'class', ids: ['page.attr.class'] },
    {
      attr: 'qti-upload-interaction/qti-prompt',
      word: 'prompt',
      ids: [],
      onPage: 'Question or instruction (optional prompt)',
    },
    {
      attr: 'qti-assessment-item/@time-dependent',
      alt: [true, true],

      word: 'time',
      ids: ['item.timeDependent'],
    },
    {
      attr: 'qti-assessment-item/@title',
      alt: [true, true],

      word: 'title',
      ids: ['item.title', 'package.tree.rename'],
    },
  ],
  Slider: [
    { attr: 'qti-slider-interaction/@lower-bound', word: 'lowest', ids: ['slider.lower'] },
    { attr: 'qti-slider-interaction/@upper-bound', word: 'highest', ids: ['slider.upper'] },
    { attr: 'qti-slider-interaction/@step', alt: [true, true], word: 'step', ids: ['slider.step'] },
    { attr: 'qti-slider-interaction/@step-label', word: 'labels', ids: ['slider.stepLabel'] },
    { attr: 'qti-slider-interaction/@reverse', word: 'reverse', ids: ['slider.reverse'] },
  ],
  'Hint button': [
    {
      attr: 'qti-end-attempt-interaction/@title',
      alt: [true, false],

      word: 'button text',
      ids: ['endAttempt.title'],
    },
    {
      attr: 'qti-end-attempt-interaction/@count-attempt',
      alt: [true, true],

      word: 'count',
      ids: ['endAttempt.countAttempt'],
    },
    {
      attr: 'qti-assessment-item/@adaptive',
      alt: [true, true],

      word: 'adaptive',
      ids: ['item.adaptive', 'endAttempt.adaptive'],
    },
    {
      attr: 'qti-assessment-item/@time-dependent',
      alt: [true, true],

      word: 'time',
      ids: ['item.timeDependent'],
    },
    {
      attr: 'qti-assessment-item/@title',
      alt: [true, true],

      word: 'title',
      ids: ['item.title', 'package.tree.rename'],
    },
  ],
};

const GRAPHIC = new Set([
  'Click areas on a picture',
  'Put areas of a picture in order',
  'Connect areas of a picture',
  'Drag pictures onto a picture',
]);

/** Questions inside a sentence of the text. */
const INLINE = new Set(['Short answer', 'Dropdown in text']);

const panel = (page: Page) => page.locator('[data-region="properties"]');
const frame = (page: Page) =>
  page.locator('#qe-doc-panel .qe-interaction, #qe-doc-panel [data-qe-object]').first();

/** Insert › Question › kind; a dialog gets a picture, a question on areas gets one area. */
async function insertKind(page: Page, kind: string): Promise<void> {
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: kind, exact: true }).click();
  // A dialog that asks for the picture or module first; it has an Insert button.
  const dialog = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('button', { name: 'Insert' }) });
  // Either the dialog or the question itself shows up: no fixed wait.
  await expect(dialog.or(frame(page)).first()).toBeVisible();
  const asks = await dialog.isVisible();
  if (asks) {
    const inputs = dialog.locator('input:visible');
    for (let i = 0; i < (await inputs.count()); i++) {
      const input = inputs.nth(i);
      if (!['text', 'number', 'url', null].includes(await input.getAttribute('type'))) continue;
      if ((await input.inputValue()) !== '') continue;
      const name = (
        await input.evaluate(
          (e) =>
            `${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('data-control-id') ?? ''} ${e.getAttribute('data-ix') ?? ''} ${(e as HTMLInputElement).labels?.[0]?.textContent ?? ''}`,
        )
      ).toLowerCase();
      const value = /width/.test(name)
        ? '600'
        : /height/.test(name)
          ? '380'
          : /module/.test(name)
            ? 'myModule'
            : /type/.test(name)
              ? 'urn:example.com:pci:thing'
              : /description|alt/.test(name)
                ? 'A plant with flower, leaves and roots'
                : /file|address|src|picture/.test(name)
                  ? 'images/plant.png'
                  : '';
      if (value) await input.fill(value);
    }
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog).toBeHidden();
  }
  if (GRAPHIC.has(kind)) {
    await page.locator('#qe-doc-panel').getByRole('application').first().focus();
    await press(page, 'Space');
    for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight');
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
    await press(page, 'Space');
    await press(page, 'Enter');
    await page.keyboard.press('Escape');
  }
  await expect(frame(page)).toBeVisible();
}

/** The control ids rendered now. */
const rendered = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-control-id]'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 || r.height > 0;
      })
      .map((el) => el.getAttribute('data-control-id') ?? ''),
  );

/** Opens every fold of the side panel once; true when there was one. */
async function openFolds(page: Page): Promise<boolean> {
  const folded = panel(page).locator('button[aria-expanded="false"]:visible');
  const n = await folded.count();
  for (let i = 0; i < n; i++) await folded.first().click();
  return n > 0;
}

/** Per control id the fewest clicks to see it, from a new question of this kind. */
async function reach(page: Page): Promise<Map<string, number>> {
  const clicks = new Map<string, number>();
  const note = async (n: number) => {
    for (const id of await rendered(page)) if ((clicks.get(id) ?? Infinity) > n) clicks.set(id, n);
  };
  await note(1); // the click that puts the caret in the question
  if (await openFolds(page)) await note(2);
  if (await openFolds(page)) await note(3);
  const tabs = await panel(page).getByRole('tab').all();
  for (const tab of tabs) {
    if ((await tab.getAttribute('aria-selected')) === 'true') continue;
    await tab.click();
    await note(2);
    if (await openFolds(page)) await note(3);
  }
  // An answer, an option or an area of the question: that click instead of the one in the question.
  await panel(page).getByRole('tab').first().click();
  const row = page
    .locator(
      '#qe-doc-panel .qe-ix-row input.qe-ix-text, #qe-doc-panel .qe-ix-row, #qe-doc-panel .qe-gx-row',
    )
    .first();
  if (await row.isVisible()) {
    await row.click();
    await note(1);
    if (await openFolds(page)) await note(2);
    if (await openFolds(page)) await note(3);
  }
  return clicks;
}

/**
 * Alt+Q, the query, Enter on the first hit: true when the focus lands on one of `ids`. A hit can
 * switch a tab or open a fold first; the app looks for the control for up to 3 s (`focusSoon`)
 * before it gives up. So: done as soon as the focus is on any control, else after that time.
 */
async function altQ(page: Page, query: string, ids: string[]): Promise<boolean> {
  const on = (): Promise<string> =>
    page.evaluate(
      () =>
        document.activeElement?.closest('[data-control-id]')?.getAttribute('data-control-id') ?? '',
    );
  // Where the focus was: landing there again is no news, unless it is the control looked for.
  const before = await on();
  await press(page, 'Alt+q');
  await page.keyboard.type(query);
  const list = page.locator('.qe-search-list');
  await expect(list).toBeVisible();
  if ((await list.getByRole('option').count()) === 0) {
    await page.keyboard.press('Escape');
    return false;
  }
  await press(page, 'Enter');
  // A hit that is disabled (H2) keeps the list open: nothing will move.
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  if (await list.isVisible()) {
    await page.keyboard.press('Escape');
    return false;
  }
  await page
    .waitForFunction(
      ([want, from]) => {
        if (document.querySelector('.qe-search-list')) return false;
        const id =
          document.activeElement?.closest('[data-control-id]')?.getAttribute('data-control-id') ??
          '';
        return want.includes(id) || (id !== '' && id !== 'shell.search' && id !== from);
      },
      [ids, before] as const,
      { timeout: 3500 },
    )
    .catch(() => undefined);
  return ids.includes(await on());
}

/**
 * Back to where a teacher starts after inserting: the question selected, the first tab of the side
 * panel. Cheaper than a new question per query, and the same starting point each time.
 */
async function backToQuestion(page: Page, kind: string): Promise<void> {
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  const there = await frame(page)
    .waitFor({ state: 'visible', timeout: 1000 })
    .then(
      () => true,
      () => false,
    );
  if (!there) {
    // The last hit went to another view (the package, the item's file): a new question then.
    await openApp(page);
    await newItem(page);
    await insertKind(page, kind);
  }
  await frame(page).click({ position: { x: 4, y: 4 } });
  await panel(page).getByRole('tab').first().click();
}

const record = process.env['PROPS_REACH_RECORD'] === '1';

// @slow: about 200 Alt+Q queries, and the app may look up to 3 s for a control that is not shown
// (H2). Not in the default run; run it with E2E_SLOW=1 (see playwright.config.ts).
test.describe(
  'Properties within reach (ADR 0008, walkthrough 2026-12-23)',
  { tag: '@slow' },
  () => {
    // Twenty kinds, each on a page of its own: they may run side by side. What a teacher can reach
    // does not depend on the browser, so one engine is enough.
    test.describe.configure({ mode: 'parallel' });
    test.skip(({ browserName }) => browserName !== 'chromium', 'the same in every browser');
    for (const [kind, wants] of Object.entries(KINDS)) {
      test(`${kind}: the five settings a teacher needs most`, async ({ page }) => {
        test.setTimeout(150_000);
        const t0 = Date.now();
        await openApp(page);
        await newItem(page);
        await insertKind(page, kind);
        const t1 = Date.now();
        const clicks = await reach(page);
        const t2 = Date.now();
        const seen: string[] = [];
        for (const want of wants) {
          const n = Math.min(...want.ids.map((id) => clicks.get(id) ?? Infinity));
          if (want.onPage) {
            await expect(
              frame(page)
                .getByText(want.onPage)
                .or(frame(page).getByPlaceholder(want.onPage))
                .first(),
            ).toBeVisible();
            seen.push(`${want.attr}: on the page`);
          } else if (n <= 3) {
            seen.push(`${want.attr}: ${String(n)} clicks`);
            expect(want.why, `${want.attr} is within reach now: drop its why`).toBeUndefined();
          } else {
            expect(
              want.why,
              `${want.attr} is not within three clicks and has no why`,
            ).toBeDefined();
            seen.push(`${want.attr}: ${want.why ?? ''}`);
          }
        }
        const lands: [boolean, boolean][] = [];
        for (const want of wants) {
          const got: boolean[] = [];
          for (const query of [want.word, want.attr.split('@')[1] ?? want.attr]) {
            // One page per kind: each query starts from the question, not from where the last hit went.
            // An inline question sits in a sentence: a click on it does not land the same way twice, so
            // those start from a new question for each query.
            if (INLINE.has(kind)) {
              await openApp(page);
              await newItem(page);
              await insertKind(page, kind);
            } else await backToQuestion(page, kind);
            got.push(await altQ(page, query, want.ids));
          }
          lands.push([got[0] ?? false, got[1] ?? false]);
        }
        if (record) {
          console.log(
            `TIME ${kind} open=${String(t1 - t0)} reach=${String(t2 - t1)} alt=${String(Date.now() - t2)}`,
          );
          console.log(`REACH ${kind} ${JSON.stringify(seen)}`);
          console.log(`ALT ${kind} ${JSON.stringify(lands)}`);
          return;
        }
        expect(
          lands,
          'Alt+Q lands elsewhere than before: update alt (the goal is all true)',
        ).toEqual(wants.map((w) => w.alt ?? [false, false]));
      });
    }
  },
);
