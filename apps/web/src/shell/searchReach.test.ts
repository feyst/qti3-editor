import { SearchIndex, createI18n } from '@qti3-editor/ui';
import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import './editorTexts';
import { propertyHits } from './propertyHits';

/**
 * Alt+Q for the settings a teacher needs most (ADR 0008; walkthrough
 * docs/team/walkthrough-properties-2026-12-23.md): per kind of question five attributes, each asked
 * for by the teacher's word and by the QTI attribute name. The first hit must set the attribute.
 * The file types and the prompt of File upload are edited on the page and are not listed.
 */
type Want = readonly [
  word: string,
  attribute: string,
  controls: readonly string[],
  /** The query by QTI name, when the bare attribute name is shared by two settings here. */
  byName?: string,
];

const KINDS: readonly { kind: string; element: string | null; wants: readonly Want[] }[] = [
  {
    kind: 'Multiple choice',
    element: 'qti-choice-interaction',
    wants: [
      ['answers', 'qti-choice-interaction/@max-choices', ['choice.pick', 'choice.maxChoices']],
      ['minimum', 'qti-choice-interaction/@min-choices', ['choice.minChoices', 'choice.pick']],
      ['shuffle', 'qti-choice-interaction/@shuffle', ['choice.shuffle']],
      ['keep in place', 'qti-simple-choice/@fixed', ['choice.keepInPlace']],
      ['horizontal', 'qti-choice-interaction/@orientation', ['ixclass.orientation']],
    ],
  },
  {
    kind: 'Short answer',
    element: 'qti-text-entry-interaction',
    wants: [
      ['width', 'qti-text-entry-interaction/@expected-length', ['textEntry.length']],
      [
        'number',
        'qti-response-declaration/@base-type',
        ['textEntry.answerIs', 'slider.answerIs', 'pci.baseType'],
      ],
      ['capital', 'qti-map-entry/@case-sensitive', ['textEntry.ignoreCase']],
      ['pattern', 'qti-text-entry-interaction/@pattern-mask', ['textEntry.pattern']],
      ['placeholder', 'qti-text-entry-interaction/@placeholder-text', ['textEntry.placeholder']],
    ],
  },
  {
    kind: 'Long answer',
    element: 'qti-extended-text-interaction',
    wants: [
      ['lines', 'qti-extended-text-interaction/@expected-lines', ['extendedText.lines']],
      ['length', 'qti-extended-text-interaction/@expected-length', ['extendedText.length']],
      ['format', 'qti-extended-text-interaction/@format', ['extendedText.format']],
      [
        'placeholder',
        'qti-extended-text-interaction/@placeholder-text',
        ['extendedText.placeholder'],
      ],
      [
        'required',
        'qti-extended-text-interaction/@min-strings',
        ['extendedText.minStrings', 'extendedText.separate'],
      ],
    ],
  },
  {
    kind: 'Dropdown in text',
    element: 'qti-inline-choice-interaction',
    wants: [
      ['shuffle', 'qti-inline-choice-interaction/@shuffle', ['inlineChoice.shuffle']],
      ['required', 'qti-inline-choice-interaction/@required', ['inlineChoice.required']],
      ['prompt', 'qti-inline-choice-interaction/@data-prompt', ['inlineChoice.prompt']],
      ['keep in place', 'qti-inline-choice/@fixed', ['inlineChoice.keepInPlace']],
      ['width', 'qti-inline-choice-interaction/@class', ['inlineChoice.width']],
    ],
  },
  {
    kind: 'Put in order',
    element: 'qti-order-interaction',
    wants: [
      ['shuffle', 'qti-order-interaction/@shuffle', ['order.shuffle']],
      ['how many', 'qti-order-interaction/@max-choices', ['order.pick', 'order.maxChoices']],
      ['minimum', 'qti-order-interaction/@min-choices', ['order.minChoices', 'order.pick']],
      ['horizontal', 'qti-order-interaction/@orientation', ['ixclass.orientation']],
      ['keep in place', 'qti-simple-choice/@fixed', ['order.keepInPlace']],
    ],
  },
  {
    kind: 'Match pairs',
    element: 'qti-match-interaction',
    wants: [
      ['pairs', 'qti-match-interaction/@max-associations', ['match.maxAssociations']],
      ['minimum', 'qti-match-interaction/@min-associations', ['match.minAssociations']],
      ['shuffle', 'qti-match-interaction/@shuffle', ['match.shuffle']],
      [
        'more than once',
        'qti-simple-associable-choice/@match-max',
        [
          'match.itemMax',
          'associate.itemMax',
          'match.leftMax',
          'match.rightMax',
          'associate.eachMax',
        ],
      ],
      [
        'keep in place',
        'qti-simple-associable-choice/@fixed',
        ['match.itemFixed', 'associate.itemFixed'],
      ],
    ],
  },
  {
    kind: 'Connect pairs',
    element: 'qti-associate-interaction',
    wants: [
      ['pairs', 'qti-associate-interaction/@max-associations', ['associate.maxAssociations']],
      ['minimum', 'qti-associate-interaction/@min-associations', ['associate.minAssociations']],
      ['shuffle', 'qti-associate-interaction/@shuffle', ['associate.shuffle']],
      [
        'more than once',
        'qti-simple-associable-choice/@match-max',
        [
          'match.itemMax',
          'associate.itemMax',
          'match.leftMax',
          'match.rightMax',
          'associate.eachMax',
        ],
      ],
      [
        'at least',
        'qti-simple-associable-choice/@match-min',
        ['match.itemMin', 'associate.itemMin'],
      ],
    ],
  },
  {
    kind: 'Drag words into gaps',
    element: 'qti-gap-match-interaction',
    wants: [
      ['gaps', 'qti-gap-match-interaction/@max-associations', ['gapMatch.maxAssociations']],
      ['shuffle', 'qti-gap-match-interaction/@shuffle', ['gapMatch.shuffle']],
      ['more than once', 'qti-gap-text/@match-max', ['gapMatch.reuse']],
      ['required', 'qti-gap/@required', ['gapMatch.required']],
      ['minimum', 'qti-gap-match-interaction/@min-associations', ['gapMatch.minAssociations']],
    ],
  },
  {
    kind: 'Select words in a text',
    element: 'qti-hottext-interaction',
    wants: [
      ['how many', 'qti-hottext-interaction/@max-choices', ['hottext.pick', 'hottext.maxChoices']],
      ['minimum', 'qti-hottext-interaction/@min-choices', ['hottext.minChoices', 'hottext.pick']],
      ['message', 'qti-hottext-interaction/@data-max-selections-message', ['hottext.messageMany']],
      [
        'hide',
        'qti-hottext-interaction/@class',
        ['hottext.hideControls', 'hottext.unselectedHidden'],
      ],
      ['too few', 'qti-hottext-interaction/@data-min-selections-message', ['hottext.messageFew']],
    ],
  },
  {
    kind: 'Click areas on a picture',
    element: 'qti-hotspot-interaction',
    wants: [
      [
        'how many',
        'qti-hotspot-interaction/@max-choices',
        ['graphic.hotspot.pick', 'graphic.hotspot.maxChoices'],
      ],
      [
        'minimum',
        'qti-hotspot-interaction/@min-choices',
        ['graphic.hotspot.minChoices', 'graphic.hotspot.required', 'graphic.hotspot.pick'],
      ],
      ['shape', 'qti-hotspot-choice/@shape', ['graphic.area.shape']],
      ['name', 'qti-hotspot-choice/@hotspot-label', ['graphic.area.name']],
      [
        'picture',
        'img/@src',
        [
          'page.picture.file',
          'page.picture.change',
          'drawing.picture',
          'graphic.position.objectSrc',
          'graphic.picture.src',
          'graphic.picture.change',
          'package.fix.useFile',
          'package.fix.takeOut',
        ],
      ],
    ],
  },
  {
    kind: 'Click a point on a picture',
    element: 'qti-select-point-interaction',
    wants: [
      [
        'how many',
        'qti-select-point-interaction/@max-choices',
        ['graphic.selectPoint.pick', 'graphic.selectPoint.maxChoices'],
      ],
      [
        'minimum',
        'qti-select-point-interaction/@min-choices',
        [
          'graphic.selectPoint.minChoices',
          'graphic.selectPoint.required',
          'graphic.selectPoint.pick',
        ],
      ],
      [
        'tolerance',
        'qti-area-map-entry/@coords',
        ['graphic.selectPoint.moveInside', 'graphic.position.tolerance'],
      ],
      [
        'picture',
        'img/@src',
        [
          'page.picture.file',
          'page.picture.change',
          'drawing.picture',
          'graphic.position.objectSrc',
          'graphic.picture.src',
          'graphic.picture.change',
          'package.fix.useFile',
          'package.fix.takeOut',
        ],
      ],
      ['description', 'qti-select-point-interaction/@aria-label', ['graphic.a11y.label']],
    ],
  },
  {
    kind: 'Place an object on a picture',
    element: 'qti-position-object-stage',
    wants: [
      [
        'how many',
        'qti-position-object-interaction/@max-choices',
        ['graphic.position.pick', 'graphic.position.maxChoices'],
      ],
      [
        'minimum',
        'qti-position-object-interaction/@min-choices',
        ['graphic.position.minChoices', 'graphic.position.required', 'graphic.position.pick'],
      ],
      [
        'hold',
        'qti-position-object-interaction/@center-point',
        ['graphic.position.holding', 'graphic.position.holdX', 'graphic.position.holdY'],
      ],
      [
        'tolerance',
        'qti-area-map-entry/@coords',
        ['graphic.selectPoint.moveInside', 'graphic.position.tolerance'],
      ],
      [
        'picture',
        'img/@src',
        [
          'page.picture.file',
          'page.picture.change',
          'drawing.picture',
          'graphic.position.objectSrc',
          'graphic.picture.src',
          'graphic.picture.change',
          'package.fix.useFile',
          'package.fix.takeOut',
        ],
      ],
    ],
  },
  {
    kind: 'Put areas of a picture in order',
    element: 'qti-graphic-order-interaction',
    wants: [
      [
        'how many',
        'qti-graphic-order-interaction/@max-choices',
        ['graphic.order.which', 'graphic.order.max'],
      ],
      ['minimum', 'qti-graphic-order-interaction/@min-choices', ['graphic.order.min']],
      ['shape', 'qti-hotspot-choice/@shape', ['graphic.area.shape']],
      [
        'keep order',
        'qti-graphic-order-interaction/@data-qte-keep-order',
        ['graphic.order.keep', 'graphic.order.warnAgain'],
      ],
      [
        'picture',
        'img/@src',
        [
          'page.picture.file',
          'page.picture.change',
          'drawing.picture',
          'graphic.position.objectSrc',
          'graphic.picture.src',
          'graphic.picture.change',
          'package.fix.useFile',
          'package.fix.takeOut',
        ],
      ],
    ],
  },
  {
    kind: 'Connect areas of a picture',
    element: 'qti-graphic-associate-interaction',
    wants: [
      [
        'pairs',
        'qti-graphic-associate-interaction/@max-associations',
        ['graphic.associate.maxAssociations', 'graphic.associate.follow'],
      ],
      [
        'minimum',
        'qti-graphic-associate-interaction/@min-associations',
        ['graphic.associate.minAssociations'],
      ],
      [
        'more than once',
        'qti-associable-hotspot/@match-max',
        [
          'graphic.gap.eachArea',
          'graphic.gap.thisAreaMax',
          'graphic.gap.areaMax',
          'graphic.associate.matchMax',
        ],
      ],
      ['shape', 'qti-associable-hotspot/@shape', ['graphic.area.shape']],
      [
        'picture',
        'img/@src',
        [
          'page.picture.file',
          'page.picture.change',
          'drawing.picture',
          'graphic.position.objectSrc',
          'graphic.picture.src',
          'graphic.picture.change',
          'package.fix.useFile',
          'package.fix.takeOut',
        ],
      ],
    ],
  },
  {
    kind: 'Drag pictures onto a picture',
    element: 'qti-graphic-gap-match-interaction',
    wants: [
      [
        'how many',
        'qti-graphic-gap-match-interaction/@max-associations',
        ['graphic.gap.maxAssociations', 'graphic.gap.followAreas'],
      ],
      [
        'minimum',
        'qti-graphic-gap-match-interaction/@min-associations',
        ['graphic.gap.minAssociations'],
      ],
      [
        'more than once',
        'qti-gap-img/@match-max',
        ['graphic.gap.eachPicture', 'graphic.gap.pieceMax'],
      ],
      [
        'area',
        'qti-associable-hotspot/@match-max',
        [
          'graphic.gap.eachArea',
          'graphic.gap.thisAreaMax',
          'graphic.gap.areaMax',
          'graphic.associate.matchMax',
        ],
        'qti-associable-hotspot/@match-max',
      ],
      [
        'picture',
        'img/@src',
        [
          'page.picture.file',
          'page.picture.change',
          'drawing.picture',
          'graphic.position.objectSrc',
          'graphic.picture.src',
          'graphic.picture.change',
          'package.fix.useFile',
          'package.fix.takeOut',
        ],
      ],
    ],
  },
  {
    kind: 'Custom question (PCI)',
    element: 'qti-portable-custom-interaction',
    wants: [
      ['module', 'qti-portable-custom-interaction/@module', ['pci.module']],
      ['type', 'qti-portable-custom-interaction/@custom-interaction-type-identifier', ['pci.type']],
      [
        'answer is',
        'qti-response-declaration/@base-type',
        ['textEntry.answerIs', 'slider.answerIs', 'pci.baseType'],
      ],
      ['how many answers', 'qti-response-declaration/@cardinality', ['pci.cardinality']],
      [
        'data',
        'qti-portable-custom-interaction/@data-*',
        ['pci.settingValue', 'page.attr.data-name'],
      ],
    ],
  },
  {
    kind: 'Drawing on a picture',
    element: 'qti-drawing-interaction',
    wants: [
      [
        'picture',
        'img/@src',
        [
          'page.picture.file',
          'page.picture.change',
          'drawing.picture',
          'graphic.position.objectSrc',
          'graphic.picture.src',
          'graphic.picture.change',
          'package.fix.useFile',
          'package.fix.takeOut',
        ],
      ],
      [
        'width',
        'img/@width',
        ['page.image.width', 'page.picture.width', 'drawing.width', 'graphic.picture.width'],
      ],
      [
        'height',
        'img/@height',
        [
          'page.image.height',
          'page.picture.height',
          'page.picture.proportions',
          'drawing.height',
          'graphic.picture.height',
          'graphic.picture.keepProportions',
        ],
      ],
      ['stored', 'qti-drawing-interaction/picture', ['drawing.storedAs']],
      ['class', 'qti-drawing-interaction/@class', ['page.attr.class']],
    ],
  },
  {
    kind: 'File upload',
    element: 'qti-upload-interaction',
    wants: [
      ['class', 'qti-upload-interaction/@class', ['page.attr.class']],
      ['time', 'qti-assessment-item/@time-dependent', ['item.timeDependent']],
      ['title', 'qti-assessment-item/@title', ['item.title', 'package.tree.rename']],
    ],
  },
  {
    kind: 'Slider',
    element: 'qti-slider-interaction',
    wants: [
      ['lowest', 'qti-slider-interaction/@lower-bound', ['slider.lower']],
      ['highest', 'qti-slider-interaction/@upper-bound', ['slider.upper']],
      ['step', 'qti-slider-interaction/@step', ['slider.step']],
      ['labels', 'qti-slider-interaction/@step-label', ['slider.stepLabel']],
      ['reverse', 'qti-slider-interaction/@reverse', ['slider.reverse']],
    ],
  },
  {
    kind: 'Hint button',
    element: 'qti-end-attempt-interaction',
    wants: [
      ['button text', 'qti-end-attempt-interaction/@title', ['endAttempt.title']],
      ['count', 'qti-end-attempt-interaction/@count-attempt', ['endAttempt.countAttempt']],
      ['adaptive', 'qti-assessment-item/@adaptive', ['item.adaptive', 'endAttempt.adaptive']],
      ['time', 'qti-assessment-item/@time-dependent', ['item.timeDependent']],
      [
        'qti-assessment-item/@title',
        'qti-assessment-item/@title',
        ['item.title', 'package.tree.rename'],
        'qti-assessment-item/@title',
      ],
    ],
  },
];

const i18n = createI18n();
const t = i18n.t.bind(i18n) as TFunction;

/** The first hit of a query with the cursor in a question of this kind. */
function first(element: string | null, query: string): string {
  const index = new SearchIndex();
  const hits = propertyHits(t, {
    here: element,
    nodeType: 'interaction',
    view: 'page',
    hasSelection: true,
  }).map((hit) => ({ ...hit, perform: () => undefined }));
  index.register({ id: 'properties', hits: () => hits });
  return index.search(query)[0]?.id ?? '';
}

describe('Alt+Q lands on the setting of the question at the cursor', () => {
  it.each(KINDS)("$kind: by the teacher's word and by the QTI name", ({ element, wants }) => {
    const misses = wants.flatMap(([word, attribute, controls, byName]) =>
      [word, byName ?? attribute.split('@')[1] ?? attribute].flatMap((query) => {
        const got = first(element, query);
        return controls.includes(got) ? [] : [`${attribute}: "${query}" gives ${got}`];
      }),
    );
    expect(misses).toEqual([]);
  });
});

describe('Alt+Q on the start of a word inside a QTI name', () => {
  const search = (query: string) => {
    const index = new SearchIndex();
    const hits = propertyHits(t, {
      here: null,
      nodeType: null,
      view: 'test',
      hasSelection: true,
    }).map((hit) => ({ ...hit, perform: () => undefined }));
    const replace = { id: 'edit.replace', kind: 'command' as const, label: 'Replace…' };
    index.register({ id: 'commands', hits: () => [{ ...replace, perform: () => undefined }] });
    index.register({ id: 'properties', hits: () => hits });
    return index.search(query);
  };
  const repeats = (query: string) =>
    search(query).findIndex((hit) => hit.qtiNames?.includes('with-replacement'));

  it('[asi-3.0.1:qti-selection/@with-replacement] "replacem" finds "with-replacement", and so does the whole word', () => {
    expect(repeats('replacem')).toBe(0);
    expect(repeats('replacement')).toBe(0);
    expect(repeats('with-replacement')).toBe(0);
  });

  it('[asi-3.0.1:qti-selection/@with-replacement] "Replace" gives the command first; a match inside a word gives nothing', () => {
    expect(search('Replace')[0]?.id).toBe('edit.replace');
    expect(repeats('Replace')).toBeGreaterThan(0);
    expect(repeats('placement')).toBe(-1);
  });
});
