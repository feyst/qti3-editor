/**
 * The image an interaction works on, for percentages in `qti-area-map-entry` and `qti-inside`
 * (ADR 0030 §2). The specification leaves open what such a percentage is relative to (info§7.4.2
 * only says that a hotspot percentage is relative to the image of the interaction); the engine
 * takes the `width` and `height` of the interaction's `object`, `img` or `picture` in the item
 * body. For `qti-position-object-interaction` that is the image of its `qti-position-object-stage`
 * (info§8.13: the point is a pixel position in that image).
 */
import type { XmlElement } from '../xml/nodes';
import type { ImageSize } from './geometry';

const IMAGE = new Set(['object', 'img', 'picture']);

const elements = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');

/** `width`/`height` attribute value as pixels: digits with an optional `px`; a percentage is unknown. */
function pixels(v: string | undefined): number | undefined {
  const m = /^\s*(\d+(?:\.\d+)?)\s*(?:px)?\s*$/.exec(v ?? '');
  const n = m ? Number(m[1]) : undefined;
  return n !== undefined && n > 0 ? n : undefined;
}

function sizeOf(image: XmlElement): ImageSize | undefined {
  // A picture carries its size on the img inside it.
  const target = image.name === 'picture' ? elements(image).find((c) => c.name === 'img') : image;
  if (!target) return undefined;
  const width = pixels(target.attributes['width']);
  const height = pixels(target.attributes['height']);
  return width !== undefined && height !== undefined ? { width, height } : undefined;
}

/** First image among the direct children, else the first image anywhere below `el`. */
function imageIn(el: XmlElement): XmlElement | undefined {
  const direct = elements(el).find((c) => IMAGE.has(c.name));
  if (direct) return direct;
  for (const c of elements(el)) {
    const deeper = imageIn(c);
    if (deeper) return deeper;
  }
  return undefined;
}

/**
 * Sizes by response identifier for every interaction below `root` whose image has a known pixel
 * size. Interactions without such an image are left out; the engine then reports a percentage it
 * cannot convert (`rp.coords-percent-no-size`).
 */
export function readImageSizes(root: XmlElement): Map<string, ImageSize> {
  const sizes = new Map<string, ImageSize>();
  const visit = (el: XmlElement, parent: XmlElement | undefined): void => {
    const id = el.attributes['response-identifier'];
    if (id !== undefined && el.name.endsWith('-interaction') && !sizes.has(id)) {
      const holder = el.name === 'qti-position-object-interaction' ? parent : el;
      const image = holder ? imageIn(holder) : undefined;
      const size = image ? sizeOf(image) : undefined;
      if (size) sizes.set(id, size);
    }
    for (const c of elements(el)) visit(c, el);
  };
  visit(root, undefined);
  return sizes;
}
