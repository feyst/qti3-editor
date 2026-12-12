import { createElement, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { elementsOf, withAttr, withChildren } from './model';

/**
 * The embedded object (`object`, ADR 0049 section 1): a file that another program shows (a
 * GeoGebra figure, a PDF), with its settings (`param`, see media.ts) and the text to show when it
 * cannot be shown. `object` is inline in the XSD, so it stands in a paragraph, like a picture.
 */

const q = (name: string, attrs: Record<string, string> = {}, kids: XmlNode[] = []): XmlElement =>
  createElement(name as 'p', attrs as never, kids as never);

const TYPES: Record<string, string> = {
  ggb: 'application/vnd.geogebra.file',
  pdf: 'application/pdf',
  swf: 'application/x-shockwave-flash',
  svg: 'image/svg+xml',
  html: 'text/html',
  htm: 'text/html',
  xml: 'application/xml',
  json: 'application/json',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  webm: 'video/webm',
  zip: 'application/zip',
};

/** The media type that goes with the extension of a file; empty when it is not known. */
export const objectTypeFor = (data: string): string => {
  const name = data.split(/[?#]/)[0] ?? '';
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : (TYPES[name.slice(dot + 1).toLowerCase()] ?? '');
};

/** Width and height of an object: whole pixels or a percentage (`LengthDType`). */
export const isLength = (value: string): boolean => /^[0-9]+%?$/.test(value.trim());

export const isObjectElement = (xml: unknown): xml is XmlElement =>
  typeof xml === 'object' && xml !== null && (xml as XmlElement).name === 'object';

export interface NewObject {
  data: string;
  type?: string;
  width?: string;
  height?: string;
  fallback?: string;
}

/** A new `object`; the type is taken from the extension when it is not given; an empty width or height is not written. */
export function createObject(o: NewObject): XmlElement {
  const type = o.type?.trim() || objectTypeFor(o.data);
  // `type` is required by the XSD (ObjectDType): the caller makes sure there is one.
  const attrs: Record<string, string> = { data: o.data.trim(), type };
  if (o.width?.trim()) attrs['width'] = o.width.trim();
  if (o.height?.trim()) attrs['height'] = o.height.trim();
  const text = o.fallback?.trim() ?? '';
  return q('object', attrs, text ? [q('p', {}, [{ kind: 'text', value: text }])] : []);
}

/** Sets or clears (empty value) `data`, `type`, `width` or `height` of the object. */
export const setObjectAttr = (xml: XmlElement, name: string, value: string): XmlElement =>
  withAttr(xml, name, value.trim() === '' ? null : value.trim());

/**
 * The text to show when the object cannot be shown. `simple` is false when the content is more
 * than one paragraph of plain text: the field then leaves it alone (it stays in the XML).
 */
export function fallbackOf(xml: XmlElement): { text: string; simple: boolean } {
  const rest = xml.children.filter(
    (c) =>
      !(c.kind === 'element' && c.name === 'param') &&
      !(c.kind === 'text' && c.value.trim() === ''),
  );
  if (rest.length === 0) return { text: '', simple: true };
  const only = rest[0];
  if (rest.length === 1 && only?.kind === 'element' && only.name === 'p') {
    const plain = only.children.every((c) => c.kind === 'text');
    return {
      text: plain ? only.children.map((c) => (c.kind === 'text' ? c.value : '')).join('') : '',
      simple: plain,
    };
  }
  return { text: '', simple: false };
}

/** Replaces the content after the params by one paragraph with `text`; empty text means no content. */
export function setFallback(xml: XmlElement, text: string): XmlElement {
  const params = elementsOf(xml, 'param');
  return withChildren(
    xml,
    text.trim() === '' ? params : [...params, q('p', {}, [{ kind: 'text', value: text }])],
  );
}
