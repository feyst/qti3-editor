import type { XmlElement } from '../xml/nodes';
import { attr } from './context';

/**
 * An `object` that shows a picture, as the `img` QTI 3.0.1 asks for where `object` is deprecated
 * (info§5.68.5; XSD ImgDType: `src` and `alt` required): the same file and size, the fallback text
 * as `alt`. `undefined` when it cannot be done without losing something: no file, no image type, or
 * fallback content that is more than text.
 */
export function pictureFromObject(object: XmlElement): XmlElement | undefined {
  const data = attr(object, 'data');
  if (data === undefined || !/^\s*image\//i.test(attr(object, 'type') ?? '')) return undefined;
  if (object.children.some((c) => c.kind === 'element')) return undefined;
  const alt = object.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  const rest = { ...object.attributes };
  delete rest['data'];
  delete rest['type'];
  return { ...object, name: 'img', attributes: { src: data, alt, ...rest }, children: [] };
}
