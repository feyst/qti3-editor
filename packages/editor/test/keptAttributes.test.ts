// Attributes of content elements that have no control of their own (matrix group inhoud, "read and kept"):
// an item that carries them goes through the page model as the editor does (initialDoc, writeItem) and
// comes out with every attribute unchanged and XSD-valid (ASI 3.0.1). Values follow the XSD type.
import {
  attributesOf,
  parseItem,
  serializeItem,
  type AttributeDescription,
} from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { validateXsd } from './helpers';

/** [element, spec paragraph of the element, attributes], the attributes the matrix lists as read-and-kept. */
const KEPT: Array<[string, string, string[]]> = [
  ['a', 'info§5.1', ['type']],
  ['bdo', 'info§5.11', ['title']],
  ['q', 'info§5.111', ['cite']],
  ['img', 'info§5.69', ['longdesc']],
  ['blockquote', 'info§5.22', ['cite']],
  ['table', 'info§5.142', ['summary']],
  ['colgroup', 'info§5.32', ['span']],
  ['col', 'info§5.31', ['span']],
  ['details', 'info§5.42', ['open']],
  ['td', 'info§5.140', ['abbr', 'axis', 'align', 'scope', 'valign', 'colspan', 'rowspan']],
  ['th', 'info§5.140', ['abbr', 'axis', 'align', 'valign', 'colspan', 'rowspan']],
  ['audio', 'info§5.9', ['autoplay', 'crossorigin', 'mediagroup', 'muted', 'preload']],
  ['video', 'info§5.166', ['autoplay', 'crossorigin', 'mediagroup', 'muted', 'preload']],
  ['source', 'info§5.135', ['media', 'sizes']],
];

function valueFor(info: AttributeDescription): string {
  switch (info.kind) {
    case 'enum':
      return info.values?.[info.values.length - 1] ?? '';
    case 'boolean':
      return 'true';
    case 'integer':
    case 'number':
      return String(Math.max(2, info.min ?? 2));
    case 'uri':
      return 'https://example.org/x';
    default:
      return 'text';
  }
}

const values = new Map<string, Record<string, string>>();
for (const [element, , names] of KEPT) {
  const all = attributesOf(element)?.all ?? [];
  const record: Record<string, string> = {};
  for (const name of names) {
    const info = all.find((a) => a.name === name);
    if (!info) throw new Error(`${element} has no ${name} in the XSD`);
    // `type` is a media type by pattern, which the XSD type description does not carry as a kind
    record[name] = name === 'type' ? 'text/html' : valueFor(info);
  }
  values.set(element, record);
}
const tag = (element: string, extra: Record<string, string> = {}, close = false): string => {
  const attrs = { ...extra, ...values.get(element) };
  const text = Object.entries(attrs)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');
  return `<${element}${text ? ` ${text}` : ''}${close ? '/' : ''}>`;
};

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const BODY = `
<p>Link ${tag('a', { href: 'x.html' })}l</a> ${tag('bdo', { dir: 'rtl' })}b</bdo> ${tag('q')}q</q> ${tag('img', { src: 'a.png', alt: 'a' }, true)}</p>
${tag('blockquote')}<p>quote</p></blockquote>
${tag('table')}<colgroup span="2">${tag('col', {}, true)}</colgroup><tbody><tr>${tag('th')}h</th>${tag('td')}c</td></tr></tbody></table>
<div>${tag('details')}<summary>s</summary><p>d</p></details></div>
${tag('audio')}${tag('source', { src: 'a.mp3', type: 'audio/mpeg' }, true)}</audio>
${tag('video')}${tag('source', { src: 'v.mp4', type: 'video/mp4' }, true)}</video>`;
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en">
<qti-item-body>${BODY}</qti-item-body></qti-assessment-item>`;

describe('content attributes without a control are read and kept through the page model (info§5, ASI 3.0.1)', () => {
  const item = parseItem(ITEM);
  const xml = serializeItem(writeItem(item, initialDoc(item)), { asiVersion: 'preserve' });

  it.each(KEPT.flatMap(([el, spec, names]) => names.map((n) => [el, spec, n] as const)))(
    '%s %s: %s is written as read',
    (element, _spec, name) => {
      const re = new RegExp(`<${element}\\b[^>]*\\s${name}="${values.get(element)?.[name] ?? ''}"`);
      expect(xml).toMatch(re);
    },
  );

  it('the item is XSD-valid', async () => {
    const result = (await validateXsd({ item: xml }))['item'];
    expect({ errors: result?.errors }).toEqual({ errors: [] });
  });
});
