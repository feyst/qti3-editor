import { ATTRIBUTE_ELEMENTS, ownDescriptions } from '@qti3-editor/editor';

/**
 * The own attributes of the HTML elements of the content (ADR 0055): the ones that are not shared
 * (`headers`, `scope`, `cite`, `open`, `poster`, ...). Read from the XSD through the model; nothing here
 * is a list of attributes. The control ids, the labels and the tests are built on this.
 */
export const ownControlId = (element: string, name: string): `page.own.${string}` =>
  `page.own.${element}.${name}`;
export const ownLabelKey = (element: string, name: string): string =>
  `page.own.label.${element}.${name}`;

export interface OwnAttribute {
  readonly element: string;
  readonly name: string;
}

/**
 * Elements the page keeps but an author can neither create nor select (`col`, `colgroup`: no command makes
 * them and the caret is never inside one), so they get no control. Exception in ADR 0055, addition.
 */
const NOT_SELECTABLE: ReadonlySet<string> = new Set(['col', 'colgroup']);

export const OWN_ATTRIBUTES: readonly OwnAttribute[] = ATTRIBUTE_ELEMENTS.filter(
  (element) => !NOT_SELECTABLE.has(element),
).flatMap((element) => ownDescriptions(element).map((a) => ({ element, name: a.name })));

/** What the author sees for an attribute: plain words, the XML name only with "Show QTI names". */
const LABELS: Readonly<Record<string, string>> = {
  scope: 'This header covers',
  headers: 'Header cells',
  abbr: 'Short form for screen readers',
  axis: 'Category',
  align: 'Align text',
  valign: 'Vertical alignment',
  colspan: 'Spans columns',
  rowspan: 'Spans rows',
  summary: 'Summary for screen readers',
  span: 'Spans columns',
  cite: 'Source address',
  open: 'Open when the page loads',
  title: 'Tooltip text',
  type: 'Type of the file it points to',
  longdesc: 'Long description address',
  crossorigin: 'Cross-origin access',
  preload: 'Load before play',
  autoplay: 'Play when the page loads',
  muted: 'Start without sound',
  loop: 'Play again and again',
  mediagroup: 'Keep in sync with',
  poster: 'Picture shown before play',
  media: 'Media query',
  sizes: 'Sizes',
  srcset: 'Source set',
  href: 'Address',
  src: 'File',
  alt: 'Alternative text',
  width: 'Width',
  height: 'Height',
  controls: 'Show the controls',
};
const BY_ELEMENT: Readonly<Record<string, string>> = {
  'source.type': 'File type',
  'th.scope': 'This header covers',
  // Two hits with the same words in Alt+Q (walkthrough 2026-12-25): the cell and the header differ.
  'th.abbr': 'Short header for screen readers',
  'td.abbr': 'Short cell text for screen readers',
};

const labelOf = (element: string, name: string): string =>
  BY_ELEMENT[`${element}.${name}`] ?? LABELS[name] ?? name;

export const OWN_ATTRIBUTE_TEXTS: Record<`page.own.${string}`, string> = {
  'page.own.section': 'Specific to this element',
  'page.own.mediaFile': 'The file as the page loads it',
  'page.own.noHeaderCell': 'No header cell has this id',
  'page.own.headers.empty': 'Header cell without text',
  'page.own.headers.none': 'This table has no header cells yet',
  ...Object.fromEntries(
    OWN_ATTRIBUTES.map(({ element, name }) => [ownLabelKey(element, name), labelOf(element, name)]),
  ),
};

/** The words for the values of an enumeration, as in the ADR; any other value shows as it is. */
const VALUES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  scope: { col: 'Column', colgroup: 'Column group', row: 'Row', rowgroup: 'Row group' },
  align: {
    left: 'Left',
    center: 'Center',
    right: 'Right',
    justify: 'Justify',
    char: 'At a character',
  },
  valign: { top: 'Top', middle: 'Middle', bottom: 'Bottom', baseline: 'Baseline' },
  crossorigin: { anonymous: 'Without credentials', 'use-credentials': 'With credentials' },
  preload: { none: 'Nothing', metadata: 'Only the details', auto: 'The whole file' },
};
export const ownValueLabel = (name: string, value: string): string =>
  VALUES[name]?.[value] ?? value;
