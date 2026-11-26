import { type XmlDocument, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';

export { loadExamples } from '../../qti-model/test/helpers/examples';
export { validateXsd } from '../../qti-model/test/helpers/validate';

const BLOCK = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'pre',
  'address',
  'blockquote',
  'hr',
  'ul',
  'ol',
  'li',
  'dl',
  'dt',
  'dd',
  'table',
  'caption',
  'colgroup',
  'col',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'td',
  'th',
  'figure',
  'figcaption',
  'div',
  'section',
  'article',
  'aside',
  'header',
  'footer',
  'nav',
  'details',
  'summary',
  'audio',
  'video',
  'qti-item-body',
  'qti-content-body',
  'qti-feedback-block',
  'qti-rubric-block',
  'qti-template-block',
]);
const MARKS = new Set([
  'strong',
  'em',
  'b',
  'i',
  'span',
  'sub',
  'sup',
  'code',
  'kbd',
  'samp',
  'var',
  'cite',
  'dfn',
  'abbr',
  'acronym',
  'q',
  'small',
  'big',
  'tt',
  'label',
  'a',
  'bdi',
  'bdo',
]);

const attrString = (el: XmlElement) =>
  Object.entries(el.attributes)
    .filter((e): e is [string, string] => e[1] !== undefined && e[0] !== 'xmlns')
    .map(
      ([k, v]) =>
        `${k}=${JSON.stringify(k === 'class' ? v.split(/\s+/).filter(Boolean).join(' ') : v)}`,
    )
    .sort()
    .join(' ');

/**
 * Meaning of a body for comparing a document before and after the editor: white space between
 * blocks is dropped, inline mark elements become a set on the text they wrap (so `<em><strong>`
 * equals `<strong><em>` and adjacent equal elements merge), the rest stays exactly as it is.
 */
export function fingerprint(node: XmlNode, marks: string[] = [], out: string[] = []): string[] {
  if (node.kind === 'text') {
    out.push(`T[${[...marks].sort().join('|')}]${JSON.stringify(node.value)}`);
    return out;
  }
  if (node.kind !== 'element') {
    out.push(`${node.kind}:${JSON.stringify(node)}`);
    return out;
  }
  const qtiHtml = node.ns?.includes('imsqtiasi') ?? false;
  if (qtiHtml && MARKS.has(node.name) && node.children.length > 0) {
    const next = [...marks, `${node.name} ${attrString(node)}`];
    for (const c of node.children) fingerprint(c, next, out);
    return out;
  }
  out.push(`<${node.name} ${attrString(node)}>`);
  const hasBlock = node.children.some((c) => c.kind === 'element' && BLOCK.has(c.name));
  for (const c of node.children) {
    if (
      c.kind === 'text' &&
      c.value.trim() === '' &&
      (hasBlock || BLOCK.has(node.name) || node.name === 'qti-assessment-item')
    )
      continue;
    fingerprint(c, [], out);
  }
  out.push(`</${node.name}>`);
  return out;
}

/** Adjacent text pieces with the same marks are one run. */
export function mergedFingerprint(node: XmlNode): string {
  const tokens = fingerprint(node);
  const merged: string[] = [];
  for (const t of tokens) {
    const prev = merged[merged.length - 1];
    const m = /^T\[([^\]]*)\](".*")$/s.exec(t);
    const pm = prev ? /^T\[([^\]]*)\](".*")$/s.exec(prev) : null;
    if (m && pm && m[1] === pm[1]) {
      merged[merged.length - 1] =
        `T[${m[1] ?? ''}]${JSON.stringify(`${JSON.parse(pm[2] ?? '""') as string}${JSON.parse(m[2] ?? '""') as string}`)}`;
    } else merged.push(t);
  }
  return merged.join('\n');
}

export const bodyOf = (doc: XmlDocument): XmlElement =>
  doc.root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-item-body',
  ) as XmlElement;
