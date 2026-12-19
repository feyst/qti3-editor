import { createElement, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { isPlainText, withChildren } from './model';

/**
 * A picture in an answer or an option (ux-jury P1-1). `qti-simple-choice` and
 * `qti-simple-associable-choice` hold flow content, so an `img` may stand directly in them next to
 * the words. The row shows the words as one field and the picture as a small control; the picture
 * itself is the same `img` the Picture dialog makes everywhere else (source and description).
 * A gap word (`qti-gap-text`) is text only and takes no picture; a picture to drag is a `qti-gap-img`.
 */

export interface AnswerPicture {
  src: string;
  /** `''` for a decorative picture. */
  alt: string;
  /** The size in pixels the author chose (`img/@width`, `img/@height`); absent: the picture's own size. */
  width?: string;
  height?: string;
}

const ROWS = new Set(['qti-simple-choice', 'qti-simple-associable-choice']);

/** Whether the element is an answer or an option that can hold a picture. */
export const isPictureRow = (el: XmlElement): boolean => ROWS.has(el.name);

const isImg = (n: XmlNode): n is XmlElement => n.kind === 'element' && n.name === 'img';
const isImgNode = (n: XmlNode): boolean => n.kind === 'element' && n.name === 'img';
const isFeedbackNode = (n: XmlNode): boolean =>
  n.kind === 'element' && (n.name === 'qti-feedback-inline' || n.name === 'qti-feedback-block');

/** The picture standing directly in the answer, or `null`. */
export function rowPicture(row: XmlElement): AnswerPicture | null {
  const img = row.children.find(isImg);
  if (!img) return null;
  const { width, height } = img.attributes;
  return {
    src: img.attributes['src'] ?? '',
    alt: img.attributes['alt'] ?? '',
    ...(width ? { width } : {}),
    ...(height ? { height } : {}),
  };
}

/**
 * Whether the row can show the answer without losing anything: words, a picture and plain
 * feedback. Anything else (a paragraph, a list, a formula) stays as it is and the row is read-only.
 */
export const isRowEditable = (row: XmlElement): boolean =>
  row.children.every(
    (n) =>
      n.kind === 'text' ||
      isImgNode(n) ||
      (n.kind === 'element' && n.name === 'qti-feedback-inline' && isPlainText(n)),
  );

/**
 * The row with its words replaced; the picture and the feedback stay after them. (A picture that
 * stood before the words moves behind them; the order in the row is words, picture, feedback.)
 */
export function withRowText(row: XmlElement, value: string): XmlElement {
  const rest = row.children.filter((n) => n.kind !== 'text');
  const pictures = rest.filter(isImg);
  const others = rest.filter((n) => !isImg(n));
  return withChildren(row, [
    ...(value === '' ? [] : [{ kind: 'text' as const, value }]),
    ...pictures,
    ...others,
  ]);
}

/** The row with this picture (`null`: no picture). The picture goes after the words, before feedback. */
export function withRowPicture(row: XmlElement, picture: AnswerPicture | null): XmlElement {
  const rest = row.children.filter((n) => !isImg(n));
  if (picture === null) return withChildren(row, rest);
  const img = createElement(
    'img',
    {
      src: picture.src,
      alt: picture.alt,
      ...(picture.width ? { width: picture.width } : {}),
      ...(picture.height ? { height: picture.height } : {}),
    },
    [],
  );
  const at = rest.findIndex(isFeedbackNode);
  const before = at < 0 ? rest : rest.slice(0, at);
  const after = at < 0 ? [] : rest.slice(at);
  return withChildren(row, [...before, img, ...after]);
}

const idOf = (el: XmlElement): string => el.attributes['identifier'] ?? '';

function mapRows(el: XmlElement, fn: (row: XmlElement) => XmlElement, id: string): XmlElement {
  return withChildren(
    el,
    el.children.map((c): XmlNode => {
      if (c.kind !== 'element') return c;
      return isPictureRow(c) && idOf(c) === id ? fn(c) : mapRows(c, fn, id);
    }),
  );
}

/** The interaction with another picture in the answer `id` (`null` deletes it). */
export const setAnswerPicture = (
  xml: XmlElement,
  id: string,
  picture: AnswerPicture | null,
): XmlElement => mapRows(xml, (row) => withRowPicture(row, picture), id);

/** The picture of the answer or option `id` in the interaction, or `null`. */
export function answerPictureOf(xml: XmlElement, id: string): AnswerPicture | null {
  const row = findRow(xml, id);
  return row ? rowPicture(row) : null;
}

/** The answer or option `id` anywhere in the interaction, or `undefined`. */
export function findRow(xml: XmlElement, id: string): XmlElement | undefined {
  for (const c of xml.children) {
    if (c.kind !== 'element') continue;
    if (isPictureRow(c) && idOf(c) === id) return c;
    const inner = findRow(c, id);
    if (inner) return inner;
  }
  return undefined;
}
