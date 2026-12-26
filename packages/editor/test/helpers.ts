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

// The layout of the source inside text is not kept (test/whitespace.test.ts has the exact rules).
// A round trip is therefore compared after `asShown`: white space collapsed as a player shows the
// text (HTML), and nothing else. A no-break space, `pre`, `xml:space="preserve"`, `math` and all
// text outside the pages (values, card entries) are compared exactly, and a space between two words
// cannot appear or disappear, also not at the edge of an inline element.

const PAGE_ROOTS = new Set([
  'qti-item-body',
  'qti-content-body',
  'qti-stimulus-body',
  'qti-modal-feedback',
]);
/** White space at their start and end, and around them, is not shown. */
const BLOCKS = new Set(
  (
    'address article aside blockquote caption dd details div dl dt figcaption figure footer h1 h2 h3 ' +
    'h4 h5 h6 header hr li nav ol p section summary table tbody td tfoot th thead tr ul ' +
    'qti-item-body qti-content-body qti-stimulus-body qti-modal-feedback qti-feedback-block ' +
    'qti-template-block qti-rubric-block qti-prompt qti-label qti-gap-text qti-gap-img ' +
    'qti-simple-choice qti-simple-associable-choice qti-simple-match-set qti-inline-choice'
  ).split(' '),
);
/** Stand in the line as one thing: the space before and after them is shown. */
const IN_LINE = new Set(
  (
    'img object audio video qti-gap qti-text-entry-interaction qti-inline-choice-interaction ' +
    'qti-end-attempt-interaction qti-printed-variable'
  ).split(' '),
);

/** The element with the white space of its pages as a player shows it; for comparing only. */
export function asShown(root: XmlElement): XmlElement {
  let atSpace = true;
  let last: { kind: 'text'; value: string } | null = null;
  const endLine = (): void => {
    if (last) last.value = last.value.replace(/ $/, '');
    last = null;
    atSpace = true;
  };
  const walk = (el: XmlElement, page: boolean): XmlElement => {
    const inPage = page || PAGE_ROOTS.has(el.name);
    if (!inPage)
      return {
        ...el,
        children: el.children.map((c) => (c.kind === 'element' ? walk(c, false) : c)),
      };
    if (el.name === 'br') {
      endLine();
      return el;
    }
    if (el.name === 'pre' || el.attributes['xml:space'] === 'preserve') {
      endLine();
      return el;
    }
    if (el.name === 'math') {
      atSpace = false;
      last = null;
      return el;
    }
    const block =
      BLOCKS.has(el.name) || (el.name.endsWith('-interaction') && !IN_LINE.has(el.name));
    if (block) endLine();
    // The space before a picture or a gap is shown: nothing is trimmed there.
    if (IN_LINE.has(el.name)) last = null;
    const children = el.children.map((c): XmlNode => {
      if (c.kind === 'element') return walk(c, true);
      if (c.kind !== 'text') return c;
      let value = c.value.replace(/[ \t\r\n]+/g, ' ');
      if (atSpace) value = value.replace(/^ /, '');
      const out = { ...c, value };
      if (value !== '') {
        atSpace = value.endsWith(' ');
        last = out;
      }
      return out;
    });
    if (block) endLine();
    if (IN_LINE.has(el.name)) {
      atSpace = false;
      last = null;
    }
    return { ...el, children };
  };
  const shown = walk(root, false);
  endLine();
  const withoutEmpty = (el: XmlElement): XmlElement => ({
    ...el,
    children: el.children
      .filter((c) => c.kind !== 'text' || c.value !== '')
      .map((c) => (c.kind === 'element' ? withoutEmpty(c) : c)),
  });
  return withoutEmpty(shown);
}
