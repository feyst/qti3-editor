import {
  type ItemDocument,
  MATHML_NAMESPACE,
  QTI_ASI_NAMESPACE,
  XINCLUDE_NAMESPACE,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { Fragment, type Mark, type Node as PMNode } from '@tiptap/pm/model';
import { nodeType, markType } from './schemaAccess';
import { type CommonAttrs, pickCommon, readAttributes, writeAttributes } from './attrs';
import {
  INLINE_INTERACTIONS,
  KEYWORD_CLASS,
  MARK_SPECIFIC_ATTRS,
  MARK_TAGS,
  schema,
  SECTION_TAGS,
  type SentenceWrap,
  SPECIFIC_ATTRS,
  UNDERLINE_CLASS,
} from './schema';

/**
 * Mapping between the item body (the XML tree of `@qti3-editor/qti-model`) and the ProseMirror
 * document (ADR 0002, vlak.md section 1). It is lossless in meaning: whatever the schema does not
 * know, or cannot place, becomes an opaque node that keeps the XML subtree as it was. White space
 * between block elements carries no meaning and is not kept; text in mixed content is kept as is.
 */

const NEEDS_DESCRIPTION = 'data-qte-needs-description';

const qti = (
  name: string,
  attributes: Record<string, string>,
  children: XmlNode[],
): XmlElement => ({
  kind: 'element',
  name,
  prefix: null,
  ns: QTI_ASI_NAMESPACE,
  namespaces: {},
  attributes,
  children,
});

const isQti = (n: XmlNode, name?: string): boolean =>
  n.kind === 'element' && n.ns === QTI_ASI_NAMESPACE && (name === undefined || n.name === name);

const isBlank = (n: XmlNode) => n.kind === 'text' && n.value.trim() === '';

/**
 * White space as XML has it (XML 1.0, 2.3). In mixed content only this is layout: a non-breaking or
 * em space, which `trim()` also takes away, is text of the author (a cell with only `&#160;`).
 */
const isLayout = (value: string) => /^[ \t\r\n]*$/.test(value);
const isLayoutNode = (n: XmlNode) => n.kind === 'text' && isLayout(n.value);

const clone = <T>(value: T): T => structuredClone(value);

// ---------------------------------------------------------------------------------------------
// XML -> ProseMirror
// ---------------------------------------------------------------------------------------------

type Context = 'doc' | 'flow' | 'html';

const SECTION = new Set<string>(SECTION_TAGS);
const HTML_BLOCKS = new Set([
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
  'dl',
  'table',
  'figure',
  'details',
  'audio',
  'video',
  ...SECTION_TAGS,
]);
const BLOCK_INTERACTIONS_EXCLUDED = new Set<string>(INLINE_INTERACTIONS);
const MARK_BY_ELEMENT: Record<string, string> = {
  strong: 'strong',
  em: 'em',
  b: 'b',
  i: 'i',
  sub: 'sub',
  sup: 'sup',
  code: 'code',
  kbd: 'kbd',
  samp: 'samp',
  var: 'var',
  cite: 'cite',
  dfn: 'dfn',
  abbr: 'abbr',
  acronym: 'acronym',
  q: 'q',
  small: 'small',
  big: 'big',
  tt: 'tt',
  label: 'html_label',
  a: 'link',
  bdi: 'bdi',
  bdo: 'bdo',
};

function isInteractionName(name: string): boolean {
  return name.endsWith('-interaction') || name === 'qti-position-object-stage';
}

/** The item body as a ProseMirror document. */
export function itemBodyToDoc(body: XmlElement, options: ReadOptions = {}): PMNode {
  const { common } = readAttributes(body);
  keyOf = options.keyOf ?? null;
  try {
    const children = blocksFrom(body.children, 'doc');
    const content = children.length ? children : [nodeType('paragraph').create({ implicit: true })];
    return collapseSpace(nodeType('doc').create(common, content));
  } finally {
    keyOf = null;
  }
}

/**
 * White space with a line break or a tab in it: the layout of the source file. Spaces alone stay as
 * they are, so that what the author typed is the same after saving and opening again. The no-break
 * space is never part of it.
 */
const LAYOUT_RUN = / *[\t\r\n][ \t\r\n]*/g;
const STARTS_WITH_LAYOUT = /^ *[\t\r\n]/;
const ENDS_WITH_LAYOUT = /[\t\r\n] *$/;

/** The same for a text shown outside the sheet, such as a prompt in a field of one line. */
export function collapseLayout(text: string): string {
  return text.replace(/^ *[\t\r\n][ \t\r\n]*|[ \t\r\n]*[\t\r\n] *$/g, '').replace(LAYOUT_RUN, ' ');
}

/**
 * Line breaks and indentation of the source as a player shows them, so that they are not line
 * breaks on the sheet: one space, and none at the start or end of a block or around a `br`. `pre`
 * and `xml:space="preserve"` keep every character. A file nobody edits is saved as it was.
 */
function collapseSpace(node: PMNode): PMNode {
  const extra = node.attrs['extra'] as Record<string, string> | undefined;
  if (node.type.spec.code === true || extra?.['xml:space'] === 'preserve') return node;
  if (node.isTextblock) {
    const start = { space: true, layout: false };
    return node.copy(collapseInline(node.content, start, true));
  }
  if (node.isLeaf) return node;
  const children: PMNode[] = [];
  node.forEach((child) => children.push(collapseSpace(child)));
  return node.copy(Fragment.from(children));
}

/** What came before: it ends in a space (or a block starts here); `layout`: from the layout. */
interface Before {
  space: boolean;
  layout: boolean;
}

/** The node without the space it ends in; `null` when nothing is left of it. */
function withoutEndSpace(node: PMNode): PMNode | null {
  if (node.isText) {
    const text = (node.text ?? '').replace(/ +$/, '');
    if (text !== '') return text === node.text ? node : schema.text(text, node.marks);
    return node.marks.length > 0 ? node : null;
  }
  if (node.isLeaf || !node.lastChild) return node;
  const last = withoutEndSpace(node.lastChild);
  const children: PMNode[] = [];
  node.forEach((child, _offset, index) => {
    if (index < node.childCount - 1) children.push(child);
  });
  if (last) children.push(last);
  return node.copy(Fragment.from(children));
}

function collapseInline(content: Fragment, before: Before, block: boolean): Fragment {
  const out: PMNode[] = [];
  const trimEnd = () => {
    const last = out.pop();
    if (!last) return;
    const trimmed = before.layout ? withoutEndSpace(last) : last;
    if (trimmed) out.push(trimmed);
  };
  content.forEach((child) => {
    if (child.isText) {
      const source = child.text ?? '';
      let text = source.replace(LAYOUT_RUN, ' ');
      if (before.space && STARTS_WITH_LAYOUT.test(source)) text = text.replace(/^ +/, '');
      // An element that holds white space only (`<em> </em>`) keeps it: the element stays.
      if (text === '' && child.marks.length > 0) text = ' ';
      if (text === '') {
        before.layout = true;
        return;
      }
      before.space = text.endsWith(' ');
      before.layout = ENDS_WITH_LAYOUT.test(source);
      out.push(schema.text(text, child.marks));
    } else if (child.type.name === 'hard_break') {
      trimEnd();
      before.space = true;
      before.layout = false;
      out.push(child);
    } else if (!child.isLeaf) {
      // An inline part with content of its own (inline feedback).
      const inside = { ...before };
      out.push(child.copy(collapseInline(child.content, inside, false)));
      Object.assign(before, inside);
    } else {
      before.space = false;
      before.layout = false;
      out.push(child);
    }
  });
  if (block) trimEnd();
  return Fragment.from(out);
}

export interface ReadOptions {
  /**
   * The correct response of an interaction, from its response declaration: the lexical values, or
   * `null` when no editor manages this interaction. Interaction objects carry it as `key`.
   */
  keyOf?: (interaction: XmlElement) => string[] | null;
}

/** The resolver of the conversion in progress (the conversion is synchronous). */
let keyOf: ReadOptions['keyOf'] | null = null;
const keyFor = (el: XmlElement): string[] | null => (keyOf ? keyOf(el) : null);

/** The item body of an item document, or `undefined` for an item without one. */
export function itemToDoc(item: ItemDocument, options: ReadOptions = {}): PMNode | undefined {
  const body = item.root.children.find((c): c is XmlElement => isQti(c, 'qti-item-body'));
  return body ? itemBodyToDoc(body, options) : undefined;
}

function blocksFrom(children: readonly XmlNode[], context: Context): PMNode[] {
  const out: PMNode[] = [];
  let run: PMNode[] = [];
  const hasContent = () =>
    run.some((n) => !(n.isText && isLayout(n.text ?? '') && n.marks.length === 0));
  const flush = () => {
    if (hasContent()) {
      out.push(nodeType('paragraph').create({ implicit: true }, run));
    }
    run = [];
  };
  for (const child of children) {
    if (child.kind === 'text') {
      if (child.value !== '') run.push(schema.text(child.value));
    } else if (child.kind === 'element') {
      // White space alone is no text: it does not make an `object` or an include part of a line.
      if (isInlineElement(child, hasContent())) {
        run.push(...inlineFrom(child, []));
      } else {
        flush();
        out.push(blockFrom(child, context));
      }
    } else {
      // comment or processing instruction: inline next to text, a block between blocks. White space
      // alone is no text: a paragraph made of it would take what is typed or put in there straight
      // into the body, which only holds blocks.
      if (hasContent()) run.push(nodeType('opaque_inline').create({ xml: clone(child) }));
      else {
        flush();
        out.push(nodeType('opaque_block').create({ xml: clone(child) }));
      }
    }
  }
  flush();
  return out;
}

function isInlineElement(el: XmlElement, inRun: boolean): boolean {
  if (el.ns === MATHML_NAMESPACE) return true;
  if (el.ns === XINCLUDE_NAMESPACE) return inRun;
  if (el.ns !== QTI_ASI_NAMESPACE) return inRun; // foreign content next to text is inline
  if (HTML_BLOCKS.has(el.name)) return false;
  if (el.name in MARK_BY_ELEMENT || el.name === 'span' || el.name === 'br') return true;
  if (['img', 'picture', 'ruby'].includes(el.name)) return true;
  if (['qti-feedback-inline', 'qti-template-inline', 'qti-printed-variable'].includes(el.name))
    return true;
  if (BLOCK_INTERACTIONS_EXCLUDED.has(el.name)) return true;
  if (el.name === 'qti-custom-interaction' || el.name === 'object') return inRun;
  return false;
}

function opaque(el: XmlNode, inline: boolean): PMNode {
  return nodeType(inline ? 'opaque_inline' : 'opaque_block').create({ xml: clone(el) });
}

/** Makes a container node; when its content does not fit the schema the element stays opaque. */
function container(
  typeName: string,
  attrs: Record<string, unknown>,
  content: PMNode[],
  source: XmlElement,
  inline = false,
): PMNode {
  const type = nodeType(typeName);
  try {
    return type.createChecked(attrs, content);
  } catch {
    return opaque(source, inline);
  }
}

function attrsOf(el: XmlElement, node: string): Record<string, unknown> {
  const { common, specific } = readAttributes(el, SPECIFIC_ATTRS[node] ?? []);
  return { ...common, ...specific };
}

/**
 * The content of a `caption` or `figcaption`: blocks (ADR 0068; the XSD gives both flow content, e.g. `details`).
 * Text that stands directly in the element is read as an implicit paragraph and written back as bare text, so a
 * caption that was `<figcaption>text</figcaption>` stays that and one that was `<figcaption><p>text</p></figcaption>`
 * stays that too (the same implicit-paragraph rule as in a table cell or `dd`).
 */
function captionBlocks(el: XmlElement): PMNode[] {
  const content = blocksFrom(el.children, 'flow');
  return content.length ? content : [emptyImplicit()];
}

function inlineChildren(el: XmlElement): PMNode[] {
  return el.children.flatMap((c) => inlineFrom(c, []));
}

function blockFrom(el: XmlElement, context: Context): PMNode {
  if (el.ns === XINCLUDE_NAMESPACE) return nodeType('xinclude_block').create({ xml: clone(el) });
  if (el.ns === MATHML_NAMESPACE || el.ns !== QTI_ASI_NAMESPACE) return opaque(el, false);
  const name = el.name;
  const flow: Context = context === 'html' ? 'html' : 'flow';
  switch (name) {
    case 'p':
      return container('paragraph', attrsOf(el, 'paragraph'), inlineChildren(el), el);
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
      return container(
        'heading',
        { ...attrsOf(el, 'heading'), level: Number(name.slice(1)) },
        inlineChildren(el),
        el,
      );
    case 'address':
      return container('address', attrsOf(el, 'address'), inlineChildren(el), el);
    case 'pre':
      return el.children.every((c) => c.kind === 'text')
        ? container('code_block', attrsOf(el, 'code_block'), codeText(el), el)
        : opaque(el, false);
    case 'hr':
      return el.children.length === 0
        ? nodeType('horizontal_rule').create(attrsOf(el, 'horizontal_rule'))
        : opaque(el, false);
    case 'blockquote':
      return container(
        'blockquote',
        attrsOf(el, 'blockquote'),
        blocksFrom(el.children, 'html'),
        el,
      );
    case 'ul':
    case 'ol':
      return listFrom(el, name === 'ul' ? 'bullet_list' : 'ordered_list');
    case 'dl':
      return definitionListFrom(el);
    case 'table':
      return tableFrom(el);
    case 'figure':
      return figureFrom(el);
    case 'details':
      return detailsFrom(el);
    case 'audio':
    case 'video':
      return nodeType('media').create({ xml: clone(el) });
    case 'qti-feedback-block':
      return wrapperFrom(el, 'feedback_block');
    case 'qti-template-block':
      return wrapperFrom(el, 'template_block');
    case 'qti-rubric-block':
      return context === 'doc' ? wrapperFrom(el, 'rubric_block') : opaque(el, false);
    default:
      if (SECTION.has(name)) {
        return container(
          'section_block',
          { ...attrsOf(el, 'section_block'), tag: name },
          blocksFrom(el.children, flow),
          el,
        );
      }
      // As text wherever a question may stand: in the body and in its blocks (a div of a layout
      // grid, a list item, a table cell; ADR 0070). In html-only content it stays opaque.
      if (context !== 'html' && name === 'qti-gap-match-interaction') {
        const structured = gapMatchFrom(el);
        if (structured) return structured;
      }
      if (context !== 'html' && name === 'qti-hottext-interaction') {
        const structured = hottextFrom(el);
        if (structured) return structured;
      }
      if (isInteractionName(name) && !BLOCK_INTERACTIONS_EXCLUDED.has(name) && context !== 'html') {
        return nodeType('interaction').create({ xml: clone(el), key: keyFor(el) });
      }
      return opaque(el, false);
  }
}

// ---- gap match and hottext as text in the page ------------------------------------------------

const plainAttrs = (el: XmlElement): Record<string, string> =>
  Object.fromEntries(
    Object.entries(el.attributes).filter((e): e is [string, string] => e[1] !== undefined),
  );

/** `inline*` content of an element, or `null` when it holds anything the page cannot keep as text. */
function textContent(el: XmlElement, special: 'qti-gap' | 'qti-hottext'): PMNode[] | null {
  const out: PMNode[] = [];
  for (const c of el.children) {
    if (c.kind === 'element' && isQti(c, special)) {
      if (special === 'qti-gap') {
        if (c.children.length > 0) return null;
        out.push(nodeType('gap').create({ xmlAttrs: plainAttrs(c) }));
      } else {
        out.push(
          nodeType('hottext').create({ xmlAttrs: plainAttrs(c), content: clone(c.children) }),
        );
      }
    } else out.push(...inlineFrom(c, []));
  }
  // Anything that would need a nested interaction, or a gap or word the schema could not place
  // (inside a mark, say), keeps the whole interaction a generic object.
  const misplaced = (n: PMNode): boolean => {
    if (n.type.name === 'interaction_inline') return true;
    if (n.type.name === 'opaque_inline') {
      const x = n.attrs['xml'] as XmlNode | null;
      return x?.kind === 'element' && (x.name === 'qti-gap' || x.name === 'qti-hottext');
    }
    return false;
  };
  const all: PMNode[] = [];
  for (const n of out) {
    all.push(n);
    n.descendants((d) => {
      all.push(d);
      return true;
    });
  }
  return all.some(misplaced) ? null : out;
}

function promptFrom(el: XmlElement): PMNode | null {
  const content = el.children.flatMap((c) => inlineFrom(c, []));
  try {
    return nodeType('qti_prompt').createChecked({ xmlAttrs: plainAttrs(el) }, content);
  } catch {
    return null;
  }
}

/**
 * The blocks that can hold the sentences of a gap match or hottext (ADR 0070), and what each may
 * hold: `blockquote` and `div`; one level of list (`ul`/`ol` with `li`); and tables, read as the
 * page reads them with sentences in their cells (`sentenceTableFrom`). An item holds its sentence
 * (text) or sentences (`p`'s and blocks); the XSD lets a gap stand in a `p` only, a hottext in all.
 */
const BLOCKS = ['p', 'div', 'blockquote', 'ul', 'ol', 'table'];
const HOLDS: Record<string, readonly string[]> = {
  '': BLOCKS,
  div: BLOCKS,
  blockquote: BLOCKS,
  li: BLOCKS,
  ul: ['li'],
  ol: ['li'],
};
const isSentenceBlock = (c: XmlNode): c is XmlElement =>
  c.kind === 'element' && isQti(c) && BLOCKS.includes(c.name);

/** A `div` or item holding text is a sentence of its own; holding blocks, it wraps sentences. */
const holdsBlocks = (el: XmlElement): boolean => el.children.some(isSentenceBlock);

type Special = 'qti-gap' | 'qti-hottext';
type SentenceType = 'gm_paragraph' | 'ht_paragraph';
/** Group ids handed out while reading one interaction; `inCell` while reading a table cell. */
interface Reading {
  next: number;
  inCell?: boolean;
}

/**
 * The sentences in a `p`, or in the blocks around sentences (at any depth), with the blocks kept as
 * the `wrap` of each sentence (a table keeps its own `wrap`); `null` when anything else is in between.
 */
function sentencesFrom(
  el: XmlElement,
  special: Special,
  type: SentenceType,
  wrap: readonly SentenceWrap[],
  groups: Reading,
): PMNode[] | null {
  if (!(HOLDS[wrap.at(-1)?.name ?? ''] ?? []).includes(el.name)) return null;
  // A table is not in a table (lists may nest: an `li` holds flow content, LIDType).
  if (el.name === 'table') {
    if (groups.inCell) return null;
    const table = sentenceTableFrom(el, special, type, groups);
    return table
      ? [table.type.create({ ...table.attrs, wrap: wrap.length ? wrap : null }, table.content)]
      : null;
  }
  if (el.name === 'p' || ((el.name === 'div' || el.name === 'li') && !holdsBlocks(el))) {
    const content = textContent(el, special);
    if (!content) return null;
    try {
      return [
        nodeType(type).createChecked(
          { xmlAttrs: plainAttrs(el), tag: el.name, wrap: wrap.length ? wrap : null },
          content,
        ),
      ];
    } catch {
      return null;
    }
  }
  if (!HOLDS[el.name]) return null;
  const inner: SentenceWrap[] = [
    ...wrap,
    {
      group: `w${String(groups.next++)}`,
      name: el.name as SentenceWrap['name'],
      attributes: plainAttrs(el),
    },
  ];
  const out = blockSentences(el, special, type, inner, groups, el.name === 'li');
  // An empty wrapper has no sentence to keep it: the interaction stays a generic object.
  return out?.length ? out : null;
}

const isInlineNode = (c: XmlNode, special: Special): boolean =>
  c.kind !== 'element' || isQti(c, special) || isInlineElement(c, true);

/**
 * The sentences of the blocks in an element. With `lead` (an item or a cell: mixed content) the
 * text before the first block is a sentence of its own, written without an element (`tag:
 * 'inline'`), as in `<li>Fruit<ul>…</ul></li>`; text after a block keeps the element generic.
 */
function blockSentences(
  el: XmlElement,
  special: Special,
  type: SentenceType,
  wrap: readonly SentenceWrap[],
  groups: Reading,
  lead: boolean,
): PMNode[] | null {
  const out: PMNode[] = [];
  let i = 0;
  if (lead) {
    while (i < el.children.length && isInlineNode(el.children[i] as XmlNode, special)) i += 1;
    const run = el.children.slice(0, i);
    while (run.length && isLayoutNode(run.at(-1) as XmlNode)) run.pop();
    if (run.some((c) => !isLayoutNode(c))) {
      // A gap straight in an item or a cell is not valid QTI (LIDType, TDHDType): kept generic.
      if (special === 'qti-gap' && run.some((c) => c.kind === 'element' && isQti(c, special)))
        return null;
      const content = textContent({ ...el, children: run }, special);
      if (!content) return null;
      try {
        out.push(
          nodeType(type).createChecked(
            { xmlAttrs: {}, tag: 'inline', wrap: wrap.length ? wrap : null },
            content,
          ),
        );
      } catch {
        return null;
      }
    }
  }
  for (const c of el.children.slice(i)) {
    if (isBlank(c)) continue;
    if (c.kind !== 'element' || !isQti(c)) return null;
    const sentences = sentencesFrom(c, special, type, wrap, groups);
    if (!sentences) return null;
    out.push(...sentences);
  }
  return out;
}

/**
 * The content of a table cell in a gap match or hottext: its text as one sentence written without
 * an element (`tag: 'inline'`, as the cell had it), or its blocks as sentences.
 */
function cellSentences(
  cell: XmlElement,
  special: Special,
  type: SentenceType,
  groups: Reading,
): PMNode[] | null {
  groups.inCell = true;
  const out = blockSentences(cell, special, type, [], groups, true);
  groups.inCell = false;
  if (!out) return null;
  // An empty cell: one empty sentence, written as an empty cell again.
  return out.length ? out : [nodeType(type).create({ xmlAttrs: {}, tag: 'inline', wrap: null })];
}

/** A table among the sentences: the page's table node with sentences in its cells, or `null`. */
function sentenceTableFrom(
  el: XmlElement,
  special: Special,
  type: SentenceType,
  groups: Reading,
): PMNode | null {
  const captions = el.children.filter((c) => c.kind === 'element' && isQti(c, 'caption'));
  // A caption holds no gap or word on the page (the XSD allows a hottext there: kept generic).
  if (captions.some((c) => hasDescendant(c, special))) return null;
  // Set from the callbacks below: a cell that is not sentences, or something kept opaque.
  const off = { cell: false, opaque: false };
  const table = tableFrom(el, (cell) => {
    const content = cellSentences(cell, special, type, groups);
    if (!content) off.cell = true;
    return content ?? [];
  });
  table.descendants((n) => {
    if (n.type.name === 'opaque_block') off.opaque = true;
    return !off.opaque;
  });
  return off.cell || off.opaque || table.type.name !== 'table' ? null : table;
}

const hasDescendant = (node: XmlNode, name: string): boolean =>
  node.kind === 'element' &&
  ((isQti(node) && node.name === name) || node.children.some((c) => hasDescendant(c, name)));

/** The structured gap match, or `null` when the interaction does not fit (it stays a generic object). */
function gapMatchFrom(el: XmlElement): PMNode | null {
  const parts: PMNode[] = [];
  const groups = { next: 1 };
  let seenWord = false;
  for (const c of el.children) {
    if (isBlank(c)) continue;
    if (c.kind !== 'element' || c.ns !== QTI_ASI_NAMESPACE) return null;
    if (c.name === 'qti-prompt') {
      if (parts.length > 0) return null;
      const prompt = promptFrom(c);
      if (!prompt) return null;
      parts.push(prompt);
    } else if (c.name === 'qti-gap-text') {
      const texts = c.children.filter(
        (x): x is Extract<XmlNode, { kind: 'text' }> => x.kind === 'text',
      );
      if (texts.length !== c.children.length) return null;
      const value = texts.map((x) => x.value).join('');
      parts.push(
        nodeType('gap_text').create({ xmlAttrs: plainAttrs(c) }, value ? [schema.text(value)] : []),
      );
      seenWord = true;
    } else if (c.name === 'qti-gap-img') {
      // One picture (img or object) and nothing else; anything more stays a generic object.
      const kids = c.children.filter((x) => !isBlank(x));
      const pic = kids[0];
      if (
        kids.length !== 1 ||
        pic?.kind !== 'element' ||
        !isQti(pic) ||
        (pic.name !== 'img' && pic.name !== 'object')
      )
        return null;
      parts.push(nodeType('gap_img').create({ xmlAttrs: plainAttrs(c), content: [clone(pic)] }));
      seenWord = true;
    } else if (seenWord && isSentenceBlock(c)) {
      const sentences = sentencesFrom(c, 'qti-gap', 'gm_paragraph', [], groups);
      if (!sentences) return null;
      parts.push(...sentences);
    } else return null;
  }
  try {
    return nodeType('gap_match_interaction').createChecked(
      { xmlAttrs: plainAttrs(el), key: keyFor(el) },
      parts,
    );
  } catch {
    return null;
  }
}

function hottextFrom(el: XmlElement): PMNode | null {
  const parts: PMNode[] = [];
  const groups = { next: 1 };
  for (const c of el.children) {
    if (isBlank(c)) continue;
    if (c.kind !== 'element' || c.ns !== QTI_ASI_NAMESPACE) return null;
    if (c.name === 'qti-prompt') {
      if (parts.length > 0) return null;
      const prompt = promptFrom(c);
      if (!prompt) return null;
      parts.push(prompt);
    } else if (isSentenceBlock(c)) {
      const sentences = sentencesFrom(c, 'qti-hottext', 'ht_paragraph', [], groups);
      if (!sentences) return null;
      parts.push(...sentences);
    } else return null;
  }
  try {
    return nodeType('hottext_interaction').createChecked(
      { xmlAttrs: plainAttrs(el), key: keyFor(el) },
      parts,
    );
  } catch {
    return null;
  }
}

function codeText(el: XmlElement): PMNode[] {
  const text = el.children.map((c) => (c.kind === 'text' ? c.value : '')).join('');
  return text ? [schema.text(text)] : [];
}

function listFrom(el: XmlElement, type: 'bullet_list' | 'ordered_list'): PMNode {
  const items: PMNode[] = [];
  for (const c of el.children) {
    if (isBlank(c)) continue;
    if (c.kind !== 'element') return opaque(el, false);
    if (!isQti(c, 'li')) return opaque(el, false);
    const content = blocksFrom(c.children, 'flow');
    items.push(
      container(
        'list_item',
        attrsOf(c, 'list_item'),
        content.length ? content : [emptyImplicit()],
        c,
      ),
    );
  }
  return container(type, attrsOf(el, type), items, el);
}

const emptyImplicit = () => nodeType('paragraph').create({ implicit: true });

function definitionListFrom(el: XmlElement): PMNode {
  const items: PMNode[] = [];
  for (const c of el.children) {
    if (isBlank(c)) continue;
    if (c.kind !== 'element') return opaque(el, false);
    if (isQti(c, 'dt'))
      items.push(container('definition_term', attrsOf(c, 'definition_term'), inlineChildren(c), c));
    else if (isQti(c, 'dd')) {
      const content = blocksFrom(c.children, 'flow');
      items.push(
        container(
          'definition_description',
          attrsOf(c, 'definition_description'),
          content.length ? content : [emptyImplicit()],
          c,
        ),
      );
    } else return opaque(el, false);
  }
  return container('definition_list', attrsOf(el, 'definition_list'), items, el);
}

/** What a table cell holds: flow content on the page, sentences in a gap match or hottext. */
type CellReader = (cell: XmlElement) => PMNode[];
const flowCell: CellReader = (cell) => blocksFrom(cell.children, 'flow');

function rowsFrom(el: XmlElement, readCell: CellReader = flowCell): PMNode[] | null {
  const rows: PMNode[] = [];
  for (const r of el.children) {
    if (isBlank(r)) continue;
    if (r.kind !== 'element' || !isQti(r, 'tr')) return null;
    const cells: PMNode[] = [];
    for (const c of r.children) {
      if (isBlank(c)) continue;
      if (c.kind !== 'element') return null;
      if (!isQti(c, 'td') && !isQti(c, 'th')) return null;
      const type = c.name === 'td' ? 'table_cell' : 'table_header';
      const content = readCell(c);
      cells.push(
        container(type, attrsOf(c, type), content.length ? content : [emptyImplicit()], c),
      );
    }
    rows.push(container('table_row', attrsOf(r, 'table_row'), cells, r));
  }
  return rows;
}

function tableFrom(el: XmlElement, readCell: CellReader = flowCell): PMNode {
  const parts: PMNode[] = [];
  const loose: PMNode[] = [];
  const flushLoose = () => {
    // Rows straight under `table` (info§5.142.8) have no `tbody`: it is kept as implicit, not written.
    if (loose.length)
      parts.push(nodeType('table_body').create({ implicit: true }, loose.splice(0)));
  };
  for (const c of el.children) {
    if (isBlank(c)) continue;
    if (c.kind !== 'element') return opaque(el, false);
    if (c.ns !== QTI_ASI_NAMESPACE) return opaque(el, false);
    switch (c.name) {
      case 'caption':
        parts.push(container('table_caption', attrsOf(c, 'table_caption'), captionBlocks(c), c));
        break;
      case 'colgroup': {
        const cols = c.children.filter((x) => !isBlank(x));
        if (!cols.every((x) => isQti(x, 'col'))) return opaque(el, false);
        parts.push(
          container(
            'table_colgroup',
            attrsOf(c, 'colgroup'),
            cols.map((x) => nodeType('table_col').create(attrsOf(x as XmlElement, 'col'))),
            c,
          ),
        );
        break;
      }
      case 'thead':
      case 'tbody':
      case 'tfoot': {
        const rows = rowsFrom(c, readCell);
        if (!rows) return opaque(el, false);
        const type = { thead: 'table_head', tbody: 'table_body', tfoot: 'table_foot' }[c.name];
        parts.push(container(type, attrsOf(c, type), rows, c));
        break;
      }
      case 'tr': {
        const rows = rowsFrom({ ...el, children: [c] }, readCell);
        if (!rows) return opaque(el, false);
        loose.push(...rows);
        break;
      }
      default:
        return opaque(el, false);
    }
    if (c.name !== 'tr') flushLoose();
  }
  flushLoose();
  return container('table', attrsOf(el, 'table'), parts, el);
}

function figureFrom(el: XmlElement): PMNode {
  // The caption may come first or last; it keeps its place.
  const out: PMNode[] = [];
  let rest: XmlNode[] = [];
  const flush = () => {
    out.push(...blocksFrom(rest, 'html'));
    rest = [];
  };
  for (const c of el.children) {
    if (c.kind === 'element' && isQti(c, 'figcaption')) {
      flush();
      out.push(container('figcaption', attrsOf(c, 'figcaption'), captionBlocks(c), c));
    } else rest.push(c);
  }
  flush();
  return container('figure', attrsOf(el, 'figure'), out, el);
}

function detailsFrom(el: XmlElement): PMNode {
  const first = el.children.find((c) => !isBlank(c));
  if (!first || first.kind !== 'element' || !isQti(first, 'summary')) return opaque(el, false);
  const rest = el.children.slice(el.children.indexOf(first) + 1);
  const summary = container('summary', attrsOf(first, 'summary'), inlineChildren(first), first);
  return container('details', attrsOf(el, 'details'), [summary, ...blocksFrom(rest, 'html')], el);
}

/** feedback, template and rubric blocks: their `qti-content-body` holds the blocks. */
function wrapperFrom(
  el: XmlElement,
  type: 'feedback_block' | 'template_block' | 'rubric_block',
): PMNode {
  const bodyIndex = el.children.findIndex((c) => isQti(c, 'qti-content-body'));
  const body = el.children[bodyIndex] as XmlElement | undefined;
  if (!body) return opaque(el, false);
  const pre = el.children.slice(0, bodyIndex).filter((c) => !isBlank(c));
  const post = el.children.slice(bodyIndex + 1).filter((c) => !isBlank(c));
  const content = blocksFrom(body.children, 'html');
  return container(
    type,
    { ...attrsOf(el, type), pre: clone(pre), post: clone(post), bodyAttrs: { ...body.attributes } },
    content,
    el,
  );
}

function inlineFrom(node: XmlNode, marks: readonly Mark[]): PMNode[] {
  if (node.kind === 'text') return node.value === '' ? [] : [schema.text(node.value, marks)];
  if (node.kind !== 'element')
    return [nodeType('opaque_inline').create({ xml: clone(node) }, null, marks)];
  const atom = (type: string, extra: Record<string, unknown> = {}) =>
    nodeType(type).create({ xml: clone(node), ...extra }, null, marks);
  const interactionAtom = () => atom('interaction_inline', { key: keyFor(node) });
  if (node.ns === MATHML_NAMESPACE) return [atom('math')];
  if (node.ns === XINCLUDE_NAMESPACE) return [atom('xinclude_inline')];
  if (node.ns !== QTI_ASI_NAMESPACE) return [atom('opaque_inline')];
  const name = node.name;
  if (name === 'br')
    return [nodeType('hard_break').create(attrsOf(node, 'hard_break'), null, marks)];
  if (name === 'img') {
    const { common, specific } = readAttributes(node, SPECIFIC_ATTRS['image']);
    const needs = common.data[NEEDS_DESCRIPTION] === 'true';
    Reflect.deleteProperty(common.data, NEEDS_DESCRIPTION);
    return [
      nodeType('image').create({ ...common, ...specific, needsDescription: needs }, null, marks),
    ];
  }
  if (name === 'picture') return [atom('picture')];
  if (name === 'ruby') return [atom('ruby')];
  if (name === 'object') return [atom('opaque_inline')];
  if (name === 'qti-printed-variable') return [atom('printed_variable')];
  if (name === 'qti-custom-interaction' || BLOCK_INTERACTIONS_EXCLUDED.has(name))
    return [interactionAtom()];
  if (name === 'qti-feedback-inline' || name === 'qti-template-inline') {
    const type = name === 'qti-feedback-inline' ? 'feedback_inline' : 'template_inline';
    return [container(type, attrsOf(node, type), inlineChildren(node), node, true)];
  }
  const markName = name === 'span' ? spanMark(node) : MARK_BY_ELEMENT[name];
  if (markName && node.children.length > 0) {
    if (markName === 'link' && node.attributes['href'] === undefined)
      return [atom('opaque_inline')];
    const specific = MARK_SPECIFIC_ATTRS[markName] ?? [];
    const { common, specific: spec } = readAttributes(node, specific);
    const mark = markType(markName).create({ ...common, ...spec });
    const next = mark.addToSet([...marks]);
    return node.children.flatMap((c) => inlineFrom(c, next));
  }
  return [atom('opaque_inline')];
}

function spanMark(el: XmlElement): string {
  const classes = (el.attributes['class'] ?? '').split(/\s+/);
  if (classes.includes(UNDERLINE_CLASS)) return 'underline';
  if (classes.includes(KEYWORD_CLASS)) return 'keyword';
  return 'span_attrs';
}

// ---------------------------------------------------------------------------------------------
// ProseMirror -> XML
// ---------------------------------------------------------------------------------------------

export interface WriteOptions {
  /** Called for every XML element written for a node (and for stored atoms), with the document position. */
  onElement?: (el: XmlElement, pos: number, node: PMNode) => void;
  /**
   * Write every paragraph directly in the body as `<p>`, also the implicit ones read from loose text.
   * For a body that is not mixed content (`StimulusBodyDType`), where text may not stand between the
   * blocks. Text in a `div`, list item or table cell of that body is allowed and stays as it is.
   */
  explicitParagraphs?: boolean;
  /**
   * Write a paragraph that holds a `qti-printed-variable` as `<p>`: directly in a rubric or test
   * feedback body the element is not allowed (TestRubricBlockContentBodyDType, info§5.161). In a
   * `div` of that body it is, so there the text stays as it is.
   */
  explicitWithPrinted?: boolean;
}

function element(
  name: string,
  attributes: Record<string, string>,
  children: XmlNode[],
): XmlElement {
  return qti(name, attributes, children);
}

const hasPrinted = (node: PMNode): boolean => {
  let found = false;
  node.descendants((n) => {
    if (n.type.name === 'printed_variable') found = true;
    return !found;
  });
  return found;
};

/**
 * The empty paragraph that the page keeps behind a last question or feedback block, to type in, is
 * not part of the item (walkthrough 2026-12-19, K7): it is not written.
 */
function withoutTypingParagraph(children: XmlNode[]): XmlNode[] {
  const last = children[children.length - 1];
  const before = children[children.length - 2];
  if (
    last === undefined ||
    before === undefined ||
    last.kind !== 'element' ||
    last.name !== 'p' ||
    last.children.length > 0 ||
    Object.keys(last.attributes).length > 0 ||
    before.kind !== 'element' ||
    !(before.name === 'qti-feedback-block' || before.name.endsWith('-interaction'))
  )
    return children;
  return children.slice(0, -1);
}

/** The `qti-item-body` element for a document. */
export function docToItemBody(doc: PMNode, options: WriteOptions = {}): XmlElement {
  const body = element('qti-item-body', writeAttributes(pickCommon(doc.attrs)), []);
  body.children = withoutTypingParagraph(blocksToXml(doc, 0, options));
  options.onElement?.(body, 0, doc);
  return body;
}

function specificOf(node: PMNode, keys: readonly string[]): Record<string, string | null> {
  return Object.fromEntries(
    keys.map((k) => [k, (node.attrs[k] as string | null | undefined) ?? null]),
  );
}

function attributesOf(node: PMNode, specificKey?: string): Record<string, string> {
  const keys = specificKey ? (SPECIFIC_ATTRS[specificKey] ?? []) : [];
  return writeAttributes(pickCommon(node.attrs), specificOf(node, keys));
}

function blocksToXml(parent: PMNode, parentPos: number, options: WriteOptions): XmlNode[] {
  const out: XmlNode[] = [];
  let lastUnwrapped = false;
  parent.forEach((child, offset) => {
    const pos = parentPos + offset + (parent.type.name === 'doc' ? 0 : 1);
    const isImplicit =
      child.type.name === 'paragraph' &&
      child.attrs['implicit'] === true &&
      !(options.explicitParagraphs === true && parent.type.name === 'doc') &&
      !(options.explicitWithPrinted === true && parent.type.name === 'doc' && hasPrinted(child)) &&
      !lastUnwrapped &&
      attributeCountOf(child) === 0;
    if (isImplicit) {
      out.push(...inlineToXml(child.content, pos + 1, options));
      lastUnwrapped = true;
      return;
    }
    lastUnwrapped = false;
    out.push(blockToXml(child, pos, options));
  });
  return out;
}

/** The attributes of a gap match / hottext element as they were read (and as the editor changed them). */
const attrsRecord = (node: PMNode): Record<string, string> => ({
  ...(node.attrs['xmlAttrs'] as Record<string, string>),
});

/**
 * The children of a gap match or hottext interaction (prompt, words, sentences and tables), or of a
 * table cell among its sentences. Sentences next to each other with the same wrapper group go into
 * one `blockquote`/`div`/list again (ADR 0070).
 */
function textKids(parent: PMNode, parentPos: number, options: WriteOptions): XmlNode[] {
  const out: XmlNode[] = [];
  const inCell = parent.type.name === 'table_cell' || parent.type.name === 'table_header';
  /** The wrapper elements open at this point, outermost first, with their group. */
  const open: { group: string; el: XmlElement }[] = [];
  /** Wrappers closed already: one that comes back (a list split in two) does not repeat its id. */
  const closed = new Set<string>();
  let previous: PMNode | null = null;
  // How many sentences stand at each place (the same wrappers): bare text is alone at its place.
  const placeKey = (n: PMNode) =>
    ((n.attrs['wrap'] as SentenceWrap[] | null | undefined) ?? []).map((w) => w.group).join(' ');
  const atPlace = new Map<string, number>();
  parent.forEach((c) => atPlace.set(placeKey(c), (atPlace.get(placeKey(c)) ?? 0) + 1));
  parent.forEach((child, offset) => {
    const pos = parentPos + offset + 1;
    const type = child.type.name;
    const wrap = (child.attrs['wrap'] as SentenceWrap[] | null | undefined) ?? [];
    let keep = 0;
    while (keep < open.length && keep < wrap.length && open[keep]?.group === wrap[keep]?.group)
      keep += 1;
    for (const o of open.slice(keep)) closed.add(o.group);
    open.length = keep;
    const opened = wrap.length > keep;
    for (const w of wrap.slice(keep)) {
      const attributes = closed.has(w.group)
        ? Object.fromEntries(Object.entries(w.attributes).filter(([k]) => k !== 'id'))
        : { ...w.attributes };
      const el = element(w.name, attributes, []);
      options.onElement?.(el, pos, child);
      (open.at(-1)?.el.children ?? out).push(el);
      open.push({ group: w.group, el });
    }
    const into = open.at(-1)?.el.children ?? out;
    if (type === 'table') {
      into.push(blockToXml(child, pos, options));
      return;
    }
    const before = previous;
    previous = child;
    if (type === 'gm_paragraph' || type === 'ht_paragraph') {
      const kids = inlineToXml(child.content, pos + 1, options);
      const first = (wrap.length ? opened : before === null) && atPlace.get(placeKey(child)) === 1;
      if (child.attrs['tag'] === 'inline' && writtenBare(child, wrap, first, inCell)) {
        into.push(...kids);
        return;
      }
      const tag = child.attrs['tag'] as string | undefined;
      const el = element(!tag || tag === 'inline' ? 'p' : tag, attrsRecord(child), kids);
      options.onElement?.(el, pos, child);
      into.push(el);
      return;
    }
    const name = { qti_prompt: 'qti-prompt', gap_text: 'qti-gap-text', gap_img: 'qti-gap-img' }[
      type
    ];
    if (!name) throw new Error(`No XML mapping for node "${type}"`);
    const kids =
      type === 'gap_img'
        ? clone((child.attrs['content'] as XmlNode[] | undefined) ?? [])
        : type === 'gap_text'
          ? child.textContent
            ? [{ kind: 'text' as const, value: child.textContent }]
            : []
          : inlineToXml(child.content, pos + 1, options);
    const el = element(name, attrsRecord(child), kids);
    options.onElement?.(el, pos, child);
    into.push(el);
  });
  return out;
}

/**
 * A sentence read as the bare text of an item or a cell is written so again while it comes first
 * there (mixed content: LIDType, TDHDType), with no attribute of its own. A gap may not stand in
 * an item or a cell directly, so with a gap, or anywhere else, it is a `p`.
 */
function writtenBare(
  sentence: PMNode,
  wrap: readonly SentenceWrap[],
  first: boolean,
  inCell: boolean,
): boolean {
  if (!first || Object.keys(attrsRecord(sentence)).length) return false;
  if (wrap.length ? wrap.at(-1)?.name !== 'li' : !inCell) return false;
  let gap = false;
  sentence.descendants((n) => {
    if (n.type.name === 'gap') gap = true;
    return !gap;
  });
  return !gap;
}

/** Whether a table cell holds sentences (it is in a gap match or hottext). */
const holdsSentences = (cell: PMNode): boolean =>
  cell.firstChild?.type.name === 'gm_paragraph' || cell.firstChild?.type.name === 'ht_paragraph';

/** The XML of an interaction object as it would be written (for the declaration sync). */
export function interactionNodeXml(node: PMNode): XmlElement | null {
  const type = node.type.name;
  if (type === 'interaction' || type === 'interaction_inline')
    return (node.attrs['xml'] as XmlElement | null) ?? null;
  if (type === 'gap_match_interaction' || type === 'hottext_interaction') {
    const tag =
      type === 'gap_match_interaction' ? 'qti-gap-match-interaction' : 'qti-hottext-interaction';
    return element(tag, attrsRecord(node), textKids(node, 0, {}));
  }
  return null;
}

const attributeCountOf = (n: PMNode) => Object.keys(writeAttributes(pickCommon(n.attrs))).length;

function stored(node: PMNode, pos: number, options: WriteOptions): XmlNode {
  const copy = clone(node.attrs['xml'] as XmlNode);
  if (copy.kind === 'element') options.onElement?.(copy, pos, node);
  return copy;
}

function blockToXml(node: PMNode, pos: number, options: WriteOptions): XmlNode {
  const kids = (n = node) => blocksToXml(n, pos, options);
  const make = (
    name: string,
    attributes: Record<string, string>,
    children: XmlNode[],
  ): XmlElement => {
    const el = element(name, attributes, children);
    options.onElement?.(el, pos, node);
    return el;
  };
  const type = node.type.name;
  switch (type) {
    case 'paragraph':
      return make('p', attributesOf(node), inlineToXml(node.content, pos + 1, options));
    case 'heading':
      return make(
        `h${String(node.attrs['level'])}`,
        attributesOf(node),
        inlineToXml(node.content, pos + 1, options),
      );
    case 'address':
      return make('address', attributesOf(node), inlineToXml(node.content, pos + 1, options));
    case 'code_block':
      return make(
        'pre',
        attributesOf(node),
        node.textContent ? [{ kind: 'text', value: node.textContent }] : [],
      );
    case 'horizontal_rule':
      return make('hr', attributesOf(node, 'horizontal_rule'), []);
    case 'blockquote':
      return make('blockquote', attributesOf(node, 'blockquote'), kids());
    case 'bullet_list':
      return make('ul', attributesOf(node), kids());
    case 'ordered_list':
      return make('ol', attributesOf(node), kids());
    case 'list_item':
      return make('li', attributesOf(node), kids());
    case 'definition_list':
      return make('dl', attributesOf(node), kids());
    case 'definition_term':
      return make('dt', attributesOf(node), inlineToXml(node.content, pos + 1, options));
    case 'definition_description':
      return make('dd', attributesOf(node), kids());
    case 'table': {
      // An implicit `tbody` (rows read straight under `table`, info§5.142.8) is not written.
      const written = kids();
      const parts: XmlNode[] = [];
      node.forEach((part, _offset, i) => {
        const one = written[i];
        const bare =
          part.type.name === 'table_body' &&
          part.attrs['implicit'] === true &&
          attributeCountOf(part) === 0;
        if (bare && one?.kind === 'element') parts.push(...one.children);
        else if (one) parts.push(one);
      });
      return make('table', attributesOf(node, 'table'), parts);
    }
    case 'table_caption':
      return make('caption', attributesOf(node), kids());
    case 'table_colgroup':
      return make('colgroup', attributesOf(node, 'colgroup'), kids());
    case 'table_col':
      return make('col', attributesOf(node, 'col'), []);
    case 'table_head':
      return make('thead', attributesOf(node), kids());
    case 'table_body':
      return make('tbody', attributesOf(node), kids());
    case 'table_foot':
      return make('tfoot', attributesOf(node), kids());
    case 'table_row':
      return make('tr', attributesOf(node), kids());
    case 'table_cell':
      return make(
        'td',
        attributesOf(node, 'table_cell'),
        holdsSentences(node) ? textKids(node, pos, options) : kids(),
      );
    case 'table_header':
      return make(
        'th',
        attributesOf(node, 'table_header'),
        holdsSentences(node) ? textKids(node, pos, options) : kids(),
      );
    case 'figure':
      return make('figure', attributesOf(node), kids());
    case 'figcaption':
      return make('figcaption', attributesOf(node), kids());
    case 'section_block':
      return make(node.attrs['tag'] as string, attributesOf(node), kids());
    case 'details':
      return make('details', attributesOf(node, 'details'), kids());
    case 'summary':
      return make('summary', attributesOf(node), inlineToXml(node.content, pos + 1, options));
    case 'media':
    case 'opaque_block':
    case 'xinclude_block':
    case 'interaction':
      return stored(node, pos, options);
    case 'gap_match_interaction':
      return make('qti-gap-match-interaction', attrsRecord(node), textKids(node, pos, options));
    case 'hottext_interaction':
      return make('qti-hottext-interaction', attrsRecord(node), textKids(node, pos, options));
    case 'feedback_block':
    case 'template_block':
    case 'rubric_block': {
      const tag = {
        feedback_block: 'qti-feedback-block',
        template_block: 'qti-template-block',
        rubric_block: 'qti-rubric-block',
      }[type];
      const body = element(
        'qti-content-body',
        { ...(node.attrs['bodyAttrs'] as Record<string, string>) },
        kids(),
      );
      return make(tag, attributesOf(node, type), [
        ...clone(node.attrs['pre'] as XmlNode[]),
        body,
        ...clone(node.attrs['post'] as XmlNode[]),
      ]);
    }
    default:
      throw new Error(`No XML mapping for block node "${type}"`);
  }
}

function markElement(mark: Mark): XmlElement {
  const specific = specificOfMark(mark);
  const common = pickCommon(mark.attrs);
  const name = mark.type.name;
  const forced = name === 'underline' ? UNDERLINE_CLASS : name === 'keyword' ? KEYWORD_CLASS : null;
  const withClass: CommonAttrs =
    forced && !common.classes.includes(forced)
      ? { ...common, classes: [forced, ...common.classes] }
      : common;
  return element(MARK_TAGS[name] ?? name, writeAttributes(withClass, specific), []);
}

function specificOfMark(mark: Mark): Record<string, string | null> {
  return Object.fromEntries(
    (MARK_SPECIFIC_ATTRS[mark.type.name] ?? []).map((k) => [
      k,
      (mark.attrs[k] as string | null | undefined) ?? null,
    ]),
  );
}

/**
 * Two marks write the same element when tag and attributes agree, also when the marks differ in the page (an
 * underline that carries `qti-underline` in its classes and one that gets the class added on writing): neighbours
 * that write alike are one element, so Save writes what opening the file and saving again writes (info 4.1).
 */
function sameElement(a: XmlElement, b: XmlElement): boolean {
  if (a.name !== b.name) return false;
  const x = Object.entries(a.attributes);
  const y = Object.entries(b.attributes);
  return x.length === y.length && x.every(([k, v]) => b.attributes[k] === v);
}

/**
 * Marks to nested elements. Of the marks that begin at a node, the one that runs on longest is written
 * outermost, so `<em id="e">one <strong>two</strong></em>` stays one `em`. Where two marks overlap, one is
 * written in pieces; only its first piece keeps the `id`, which may occur once in a document (xs:ID).
 */
function inlineToXml(content: Fragment, basePos: number, options: WriteOptions): XmlNode[] {
  const root: XmlNode[] = [];
  const stack: { el: XmlElement; whole: XmlElement }[] = [];
  const target = () => stack.at(-1)?.el.children ?? root;
  const written: XmlElement[][] = [];
  content.forEach((node) => {
    written.push(node.marks.map(markElement));
  });
  const has = (index: number, el: XmlElement): boolean =>
    written[index]?.some((other) => sameElement(other, el)) === true;
  /** The index after the last neighbour that `el` runs on to. */
  const endOf = (index: number, el: XmlElement): number => {
    let end = index + 1;
    while (has(end, el)) end += 1;
    return end;
  };
  content.forEach((node, offset, index) => {
    const pos = basePos + offset;
    const rest = [...(written[index] ?? [])];
    // keep the open elements the node is in too, close the others, open the new ones
    let keep = 0;
    for (const { whole } of stack) {
      const at = rest.findIndex((el) => sameElement(whole, el));
      if (at < 0) break;
      rest.splice(at, 1);
      keep += 1;
    }
    stack.length = keep;
    const longestFirst = rest
      .map((el) => ({ el, end: endOf(index, el) }))
      .sort((x, y) => y.end - x.end);
    for (const { el: whole } of longestFirst) {
      const el = { ...whole, attributes: { ...whole.attributes }, children: [] };
      if (has(index - 1, whole)) delete el.attributes['id'];
      target().push(el);
      stack.push({ el, whole });
      options.onElement?.(el, pos, node);
    }
    target().push(...inlineNodeToXml(node, pos, options));
  });
  return root;
}

function inlineNodeToXml(node: PMNode, pos: number, options: WriteOptions): XmlNode[] {
  const type = node.type.name;
  const make = (
    name: string,
    attributes: Record<string, string>,
    children: XmlNode[],
  ): XmlElement => {
    const el = element(name, attributes, children);
    options.onElement?.(el, pos, node);
    return el;
  };
  switch (type) {
    case 'text':
      return [{ kind: 'text', value: node.text ?? '' }];
    case 'hard_break':
      return [make('br', attributesOf(node), [])];
    case 'image': {
      const attrs = attributesOf(node, 'image');
      if (node.attrs['needsDescription'] === true) attrs[NEEDS_DESCRIPTION] = 'true';
      return [make('img', attrs, [])];
    }
    case 'feedback_inline':
      return [
        make(
          'qti-feedback-inline',
          attributesOf(node, type),
          inlineToXml(node.content, pos + 1, options),
        ),
      ];
    case 'template_inline':
      return [
        make(
          'qti-template-inline',
          attributesOf(node, type),
          inlineToXml(node.content, pos + 1, options),
        ),
      ];
    case 'gap':
      return [make('qti-gap', attrsRecord(node), [])];
    case 'hottext':
      return [make('qti-hottext', attrsRecord(node), clone(node.attrs['content'] as XmlNode[]))];
    case 'picture':
    case 'math':
    case 'interaction_inline':
    case 'printed_variable':
    case 'ruby':
    case 'xinclude_inline':
    case 'opaque_inline':
      return [stored(node, pos, options)];
    default:
      throw new Error(`No XML mapping for inline node "${type}"`);
  }
}

/**
 * The item document with its body replaced by the one written from `doc`. Everything outside the
 * body (declarations, response processing, stylesheets, ...) stays as it was. Returns a new
 * document; the input is not changed.
 */
export function applyDocToItem(
  item: ItemDocument,
  doc: PMNode,
  options: WriteOptions = {},
): ItemDocument {
  const body = docToItemBody(doc, options);
  const root = { ...item.root, children: [...item.root.children] };
  const index = root.children.findIndex((c) => isQti(c, 'qti-item-body'));
  if (index >= 0) root.children[index] = body;
  else root.children.push(body);
  return { ...item, root };
}
