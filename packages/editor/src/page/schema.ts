import {
  type AttributeSpec,
  type DOMOutputSpec,
  type MarkSpec,
  type Node as PMNode,
  type NodeSpec,
  Schema,
} from '@tiptap/pm/model';
import { type CommonAttrs, commonDefaults, pickCommon } from './attrs';

/**
 * The ProseMirror schema of the item body (vlak.md section 1). The `doc` node is
 * `qti-item-body`. Interactions are generic object frames in this phase: one atomic node that
 * keeps the QTI subtree of the interaction untouched (`xml` attribute); the interaction editors
 * follow design step 3.
 */

/** Section-like HTML5 elements that all become `section_block` (attribute `tag`). */
export const SECTION_TAGS = [
  'div',
  'section',
  'article',
  'aside',
  'header',
  'footer',
  'nav',
] as const;

/** Inline interactions: atoms inside a paragraph. The other interactions are blocks. */
export const INLINE_INTERACTIONS = [
  'qti-text-entry-interaction',
  'qti-inline-choice-interaction',
  'qti-end-attempt-interaction',
] as const;

/**
 * XML attributes kept as their own (lexical string) node attribute, per node. Everything else
 * that is not a common attribute goes to `extra`.
 */
export const SPECIFIC_ATTRS: Record<string, readonly string[]> = {
  blockquote: ['cite'],
  table: ['summary'],
  table_cell: ['colspan', 'rowspan', 'headers', 'scope', 'abbr', 'axis', 'align', 'valign'],
  table_header: ['colspan', 'rowspan', 'headers', 'scope', 'abbr', 'axis', 'align', 'valign'],
  colgroup: ['span'],
  col: ['span'],
  details: ['open'],
  image: ['src', 'alt', 'width', 'height', 'longdesc'],
  feedback_block: ['outcome-identifier', 'identifier', 'show-hide'],
  feedback_inline: ['outcome-identifier', 'identifier', 'show-hide'],
  template_block: ['template-identifier', 'identifier', 'show-hide'],
  template_inline: ['template-identifier', 'identifier', 'show-hide'],
  rubric_block: ['view', 'use'],
};

/** Marks and the XML element each one is written as. */
export const MARK_TAGS: Record<string, string> = {
  strong: 'strong',
  em: 'em',
  b: 'b',
  i: 'i',
  underline: 'span',
  keyword: 'span',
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
  html_label: 'label',
  link: 'a',
  span_attrs: 'span',
  bdi: 'bdi',
  bdo: 'bdo',
};

export const MARK_SPECIFIC_ATTRS: Record<string, readonly string[]> = {
  link: ['href', 'type'],
  q: ['cite'],
};

export const UNDERLINE_CLASS = 'qti-underline';
export const KEYWORD_CLASS = 'qti-keyword-emphasis';

const common = commonDefaults;
const specific = (node: string) =>
  Object.fromEntries((SPECIFIC_ATTRS[node] ?? []).map((a) => [a, { default: null }]));

/** The first number of an `ol` from its `start` attribute (1 without one, or when not a number). */
export function listStart(start: string | undefined): number {
  return start !== undefined && /^\s*-?\d+\s*$/.test(start) ? Number.parseInt(start, 10) : 1;
}

/** HTML attributes for the editor DOM (display only; the model keeps the real values). */
export function displayAttrs(attrs: Record<string, unknown>): Record<string, string> {
  const c: CommonAttrs = pickCommon(attrs);
  const out: Record<string, string> = {};
  if (c.classes.length) out['class'] = c.classes.join(' ');
  const lang = c.lang ?? c.xmlLang;
  if (lang) out['lang'] = lang;
  if (c.dir) out['dir'] = c.dir;
  if (c.role) out['role'] = c.role;
  for (const [k, v] of Object.entries(c.aria)) out[k] = v;
  return out;
}

const domCommon = (dom: HTMLElement) => {
  const lang = dom.getAttribute('lang');
  return {
    lang: lang ? lang.toLowerCase() : null,
    dir: dom.getAttribute('dir') === 'rtl' ? 'rtl' : null,
    classes: (dom.getAttribute('class') ?? '').split(/\s+/).filter((c) => /^qti-/.test(c)),
    pasteNote: dom.getAttribute('data-paste-note'),
  };
};

/** Heading 1-3 in the UI are h2-h4 by default; a pasted h1 becomes "Heading 1" (vlak.md section 11). */
export const headingShift = { value: 1 };

const blockAttrs = (node: string, withNote = false): Record<string, AttributeSpec> => ({
  ...common(),
  ...specific(node),
  ...(withNote ? { pasteNote: { default: null } } : {}),
});

const block = (
  node: string,
  tag: string,
  extra: Partial<NodeSpec> & { withNote?: boolean } = {},
): NodeSpec => {
  const { withNote, ...rest } = extra;
  return {
    group: 'html_block block',
    attrs: blockAttrs(node, withNote),
    parseDOM: [{ tag, getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => [tag, displayAttrs(n.attrs), 0],
    ...rest,
  };
};

/** All XML attributes of an element of a gap match or hottext, lexical (plain JSON data). */
const xmlAttrs = { default: {} };
const xmlAtom = { default: null }; // the stored XML subtree of an atom (plain JSON data)

/**
 * Layout of a sentence of a gap match or hottext (ADR 0070): the element it is written as (`p`, or
 * `div` holding text) and the blocks around it, outermost first (`blockquote` or `div`, with their
 * attributes). Sentences next to each other with the same `group` share one wrapper element.
 */
export interface SentenceWrap {
  group: string;
  name: 'blockquote' | 'div' | 'ul' | 'ol' | 'li';
  attributes: Record<string, string>;
}
const sentenceLayout = { tag: { default: 'p' }, wrap: { default: null } };

/**
 * A sentence in the page. An item of a list (ADR 0070) shows a bullet or its number: a sentence
 * written as `li` in a `ul`/`ol`, or the first sentence of an `li` (a second one in the same item
 * is indented only). Where a list starts is a decoration (`qe-li-start`): a node does not see its
 * neighbours.
 */
function sentenceDom(n: PMNode, cls: string): DOMOutputSpec {
  const wrap = (n.attrs['wrap'] as SentenceWrap[] | null) ?? [];
  const classes = [cls];
  if (wrap.some((w) => w.name === 'blockquote')) classes.push('qe-in-quote');
  const listAt = n.attrs['tag'] === 'li' ? wrap.length - 1 : wrap.length - 2;
  const list = wrap[listAt]?.name;
  if ((list === 'ul' || list === 'ol') && (n.attrs['tag'] === 'li' || wrap.at(-1)?.name === 'li')) {
    classes.push('qe-li', list === 'ul' ? 'qe-li-bullet' : 'qe-li-number');
    // How deep the item is: lists in lists indent, each level with its own bullet.
    const depth = wrap.filter((w) => w.name === 'ul' || w.name === 'ol').length;
    return [
      'p',
      {
        class: classes.join(' '),
        'data-li-depth': String(depth),
        style: `--qe-li-depth: ${String(depth)}`,
      },
      0,
    ];
  }
  return ['p', { class: classes.join(' ') }, 0];
}

/**
 * What an interaction object keeps besides its XML (never written as an attribute):
 * - `key`: the correct response as the lexical `qti-value` list of its response declaration
 *   (`null`: not managed by an editor, the declaration is left alone). It lives in the document so
 *   one undo step takes back the interaction and its answer together (vlak/interacties E5).
 * - `editor`: editor-only state (`maxSource`, `checkOrder`; interacties.md section 1.3).
 */
const interactionState = {
  key: { default: null },
  editor: { default: {} },
};

export const nodeSpecs: Record<string, NodeSpec> = {
  doc: { content: '(block | rubric_block)+', attrs: { ...common() } },
  paragraph: {
    group: 'html_block block',
    content: 'inline*',
    attrs: { ...common(), implicit: { default: false }, pasteNote: { default: null } },
    parseDOM: [{ tag: 'p', getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => ['p', displayAttrs(n.attrs), 0],
  },
  heading: {
    group: 'html_block block',
    content: 'inline*',
    defining: true,
    attrs: { level: { default: 2 }, ...common(), pasteNote: { default: null } },
    parseDOM: [1, 2, 3, 4, 5, 6].map((l) => ({
      tag: `h${String(l)}`,
      getAttrs: (d: HTMLElement | string) => ({
        level: Math.min(6, l + headingShift.value),
        ...domCommon(d as HTMLElement),
      }),
    })),
    toDOM: (n) => [`h${String(n.attrs['level'])}`, displayAttrs(n.attrs), 0],
  },
  code_block: {
    group: 'html_block block',
    content: 'text*',
    marks: '',
    code: true,
    attrs: { ...common() },
    parseDOM: [{ tag: 'pre', preserveWhitespace: 'full', getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => ['pre', displayAttrs(n.attrs), 0],
  },
  address: block('address', 'address', { content: 'inline*' }),
  blockquote: block('blockquote', 'blockquote', { content: 'html_block+', defining: true }),
  horizontal_rule: block('horizontal_rule', 'hr', { toDOM: (n) => ['hr', displayAttrs(n.attrs)] }),
  bullet_list: block('bullet_list', 'ul', { content: 'list_item+' }),
  ordered_list: block('ordered_list', 'ol', {
    content: 'list_item+',
    // `start` is not in the QTI 3 XSD (OULDType) but is kept when read: the page numbers as the
    // players that know HTML will.
    toDOM: (n) => {
      const start = listStart((n.attrs['extra'] as Record<string, string> | undefined)?.['start']);
      return [
        'ol',
        { ...displayAttrs(n.attrs), ...(start === 1 ? {} : { start: String(start) }) },
        0,
      ];
    },
  }),
  list_item: {
    content: 'flow+',
    defining: true,
    attrs: { ...common(), pasteNote: { default: null } },
    parseDOM: [{ tag: 'li', getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => ['li', displayAttrs(n.attrs), 0],
  },
  definition_list: block('definition_list', 'dl', {
    content: '(definition_term | definition_description)+',
  }),
  definition_term: {
    content: 'inline*',
    attrs: { ...common() },
    parseDOM: [{ tag: 'dt', getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => ['dt', displayAttrs(n.attrs), 0],
  },
  definition_description: {
    content: 'flow+',
    attrs: { ...common() },
    parseDOM: [{ tag: 'dd', getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => ['dd', displayAttrs(n.attrs), 0],
  },
  table: {
    group: 'html_block block',
    content: 'table_caption? table_colgroup* table_head? table_body+ table_foot?',
    isolating: true,
    // `wrap`: the blocks around a table among the sentences of a gap match or hottext (ADR 0070).
    attrs: { ...blockAttrs('table'), wrap: { default: null } },
    parseDOM: [{ tag: 'table', getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => {
      const attrs = displayAttrs(n.attrs);
      const wrap = (n.attrs['wrap'] as SentenceWrap[] | null) ?? [];
      if (!wrap.some((w) => w.name === 'blockquote')) return ['table', attrs, 0];
      const cls = [attrs['class'], 'qe-in-quote'].filter(Boolean).join(' ');
      return ['table', { ...attrs, class: cls }, 0];
    },
  },
  table_caption: {
    content: 'flow+',
    attrs: { ...common() },
    parseDOM: [{ tag: 'caption', getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => ['caption', displayAttrs(n.attrs), 0],
  },
  table_colgroup: {
    content: 'table_col*',
    attrs: { ...common(), ...specific('colgroup') },
    toDOM: (n) => ['colgroup', displayAttrs(n.attrs), 0],
  },
  table_col: {
    attrs: { ...common(), ...specific('col') },
    toDOM: (n) => ['col', displayAttrs(n.attrs)],
  },
  table_head: {
    content: 'table_row+',
    attrs: { ...common() },
    parseDOM: [{ tag: 'thead', getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => ['thead', displayAttrs(n.attrs), 0],
  },
  table_body: {
    content: 'table_row+',
    attrs: { ...common(), implicit: { default: false } },
    parseDOM: [{ tag: 'tbody', getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => ['tbody', displayAttrs(n.attrs), 0],
  },
  table_foot: {
    content: 'table_row+',
    attrs: { ...common() },
    parseDOM: [{ tag: 'tfoot', getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => ['tfoot', displayAttrs(n.attrs), 0],
  },
  table_row: {
    content: '(table_cell | table_header)+',
    attrs: { ...common() },
    parseDOM: [{ tag: 'tr', getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => ['tr', displayAttrs(n.attrs), 0],
  },
  table_cell: {
    content: '(flow | sentence)+',
    isolating: true,
    attrs: { ...common(), ...specific('table_cell'), pasteNote: { default: null } },
    parseDOM: [
      {
        tag: 'td',
        getAttrs: (d) => ({
          ...domCommon(d),
          colspan: spanOf(d, 'colspan'),
          rowspan: spanOf(d, 'rowspan'),
        }),
      },
    ],
    toDOM: (n) => ['td', { ...displayAttrs(n.attrs), ...spanDisplay(n.attrs) }, 0],
  },
  table_header: {
    content: '(flow | sentence)+',
    isolating: true,
    attrs: { ...common(), ...specific('table_header'), pasteNote: { default: null } },
    parseDOM: [
      {
        tag: 'th',
        getAttrs: (d) => ({
          ...domCommon(d),
          colspan: spanOf(d, 'colspan'),
          rowspan: spanOf(d, 'rowspan'),
          scope: d.getAttribute('scope'),
        }),
      },
    ],
    toDOM: (n) => ['th', { ...displayAttrs(n.attrs), ...spanDisplay(n.attrs) }, 0],
  },
  figure: block('figure', 'figure', {
    content: 'figcaption? html_block* figcaption?',
    isolating: true,
  }),
  figcaption: {
    content: 'flow+',
    attrs: { ...common() },
    parseDOM: [{ tag: 'figcaption', getAttrs: (d) => domCommon(d) }],
    toDOM: (n) => ['figcaption', displayAttrs(n.attrs), 0],
  },
  section_block: {
    group: 'html_block block',
    content: 'flow+',
    attrs: { ...common(), tag: { default: 'div' } },
    parseDOM: SECTION_TAGS.map((tag) => ({
      tag,
      getAttrs: (d: HTMLElement | string) => ({ ...domCommon(d as HTMLElement), tag }),
    })),
    toDOM: (n) => [n.attrs['tag'] as string, displayAttrs(n.attrs), 0],
  },
  details: {
    group: 'html_block block',
    content: 'summary html_block*',
    attrs: blockAttrs('details'),
    toDOM: (n) => ['details', displayAttrs(n.attrs), 0],
  },
  summary: {
    content: 'inline*',
    attrs: { ...common() },
    toDOM: (n) => ['summary', displayAttrs(n.attrs), 0],
  },
  media: {
    group: 'html_block block',
    atom: true,
    selectable: true,
    attrs: { xml: xmlAtom },
    toDOM: () => ['div', { class: 'qe-atom qe-media' }],
  },
  /** Anything the schema does not know in a block position; keeps the XML node as it was. */
  opaque_block: {
    group: 'html_block block',
    atom: true,
    selectable: true,
    attrs: { xml: xmlAtom },
    toDOM: () => ['div', { class: 'qe-atom qe-opaque' }],
  },
  xinclude_block: {
    group: 'html_block block',
    atom: true,
    selectable: true,
    attrs: { xml: xmlAtom },
    toDOM: () => ['div', { class: 'qe-atom qe-xinclude' }],
  },
  /** Generic frame of a block interaction; the interaction editors come with design step 3. */
  interaction: {
    group: 'block',
    atom: true,
    selectable: true,
    draggable: false,
    attrs: { xml: xmlAtom, ...interactionState },
    toDOM: () => ['div', { class: 'qe-atom qe-interaction' }],
  },
  feedback_block: {
    group: 'block',
    // Feedback may hold feedback and template blocks (ASI 3.0.1 FeedbackContentBodyDType).
    content: '(html_block | feedback_block | template_block)*',
    isolating: true,
    defining: true,
    attrs: {
      ...common(),
      ...specific('feedback_block'),
      pre: { default: [] },
      post: { default: [] },
      bodyAttrs: { default: {} },
    },
    toDOM: (n) => ['div', { ...displayAttrs(n.attrs), class: 'qe-feedback' }, 0],
  },
  template_block: {
    group: 'block',
    // ... and so may a template block (TemplateBlockContentBodyDType).
    content: '(html_block | feedback_block | template_block)*',
    isolating: true,
    defining: true,
    attrs: {
      ...common(),
      ...specific('template_block'),
      pre: { default: [] },
      post: { default: [] },
      bodyAttrs: { default: {} },
    },
    toDOM: (n) => ['div', { ...displayAttrs(n.attrs), class: 'qe-template' }, 0],
  },
  rubric_block: {
    // A rubric block may hold template blocks (info§5.120); not feedback and not another rubric.
    content: '(html_block | template_block)*',
    isolating: true,
    defining: true,
    attrs: {
      ...common(),
      ...specific('rubric_block'),
      pre: { default: [] },
      post: { default: [] },
      bodyAttrs: { default: {} },
    },
    toDOM: (n) => ['div', { ...displayAttrs(n.attrs), class: 'qe-rubric' }, 0],
  },
  // ---- gap match and hottext: text with gaps / selectable words is editable text in the page ----
  // Every XML attribute of these elements is kept as it was in `xmlAttrs` (lossless); the editor
  // changes the few it knows. A gap or a selectable word only exists inside its own paragraph node,
  // so the schema cannot break SCOPE-01. Other shapes stay the generic `interaction` atom.
  qti_prompt: {
    content: 'inline*',
    attrs: { xmlAttrs },
    toDOM: () => ['p', { class: 'qe-ix-prompt-text' }, 0],
  },
  gap_text: {
    content: 'text*',
    marks: '',
    attrs: { xmlAttrs },
    toDOM: () => ['span', { class: 'qe-gap-text' }, 0],
  },
  /**
   * A picture to drag into a gap (`qti-gap-img`, info§5.56): the word bank holds it next to the
   * words. `content` is the stored `img` or `object` of the element (lossless).
   */
  gap_img: {
    atom: true,
    selectable: true,
    attrs: { xmlAttrs, content: { default: [] } },
    toDOM: () => ['span', { class: 'qe-gap-text-chip qe-gap-img-chip' }],
  },
  gm_paragraph: {
    group: 'sentence',
    content: '(inline | gap)*',
    attrs: { xmlAttrs, ...sentenceLayout },
    toDOM: (n) => sentenceDom(n, 'qe-gm-paragraph'),
  },
  ht_paragraph: {
    group: 'sentence',
    content: '(inline | hottext)*',
    attrs: { xmlAttrs, ...sentenceLayout },
    toDOM: (n) => sentenceDom(n, 'qe-ht-paragraph'),
  },
  gap_match_interaction: {
    group: 'block',
    content: 'qti_prompt? (gap_text | gap_img)+ (gm_paragraph | table)+',
    isolating: true,
    defining: true,
    attrs: { xmlAttrs, ...interactionState },
    toDOM: () => ['div', { class: 'qe-object qe-gapmatch' }, 0],
  },
  hottext_interaction: {
    group: 'block',
    content: 'qti_prompt? (ht_paragraph | table)+',
    isolating: true,
    defining: true,
    attrs: { xmlAttrs, ...interactionState },
    toDOM: () => ['div', { class: 'qe-object qe-hottext' }, 0],
  },
  gap: {
    inline: true,
    atom: true,
    selectable: true,
    attrs: { xmlAttrs },
    toDOM: () => ['span', { class: 'qe-gap' }],
  },
  hottext: {
    inline: true,
    atom: true,
    selectable: true,
    attrs: { xmlAttrs, content: { default: [] } },
    toDOM: () => ['span', { class: 'qe-hottext-word' }],
  },
  text: { group: 'inline' },
  hard_break: {
    group: 'inline',
    inline: true,
    selectable: false,
    attrs: common(),
    parseDOM: [{ tag: 'br' }],
    toDOM: (n) => ['br', displayAttrs(n.attrs)],
  },
  image: {
    group: 'inline',
    inline: true,
    atom: true,
    draggable: true,
    attrs: {
      ...common(),
      ...specific('image'),
      needsDescription: { default: false },
      missingData: { default: false },
    },
    parseDOM: [
      {
        tag: 'img[src]',
        getAttrs: (d) => {
          const el = d;
          const alt = el.getAttribute('alt');
          const w = Number.parseInt(el.getAttribute('width') ?? '', 10);
          // Never invent a description: Word defaults and generated text do not count.
          const usable =
            !!alt &&
            alt.trim() !== '' &&
            !/^(picture|image|afbeelding|grafik|clip_image)\s*\d*$/i.test(alt.trim()) &&
            !/description automatically generated/i.test(alt);
          const src = el.getAttribute('src') ?? '';
          return {
            src,
            alt: usable ? alt.trim() : '',
            width: Number.isFinite(w) ? String(w) : null,
            needsDescription: !usable,
            missingData: /^(file:|blob:|webkit-fake-url:|cid:)/i.test(src),
          };
        },
      },
    ],
    toDOM: (n) => [
      'img',
      {
        ...displayAttrs(n.attrs),
        src: (n.attrs['src'] as string | null) ?? '',
        alt: (n.attrs['alt'] as string | null) ?? '',
      },
    ],
  },
  picture: {
    group: 'inline',
    inline: true,
    atom: true,
    attrs: { xml: xmlAtom },
    toDOM: () => ['span', { class: 'qe-atom qe-picture' }],
  },
  math: {
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,
    attrs: { xml: xmlAtom, spoken: { default: null } },
    toDOM: () => ['span', { class: 'qe-atom qe-math' }],
  },
  interaction_inline: {
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,
    attrs: { xml: xmlAtom, ...interactionState },
    toDOM: () => ['span', { class: 'qe-atom qe-interaction-inline' }],
  },
  printed_variable: {
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,
    attrs: { xml: xmlAtom },
    toDOM: () => ['span', { class: 'qe-atom qe-printed' }],
  },
  feedback_inline: {
    group: 'inline',
    inline: true,
    content: 'inline*',
    attrs: { ...common(), ...specific('feedback_inline') },
    toDOM: (n) => ['span', { ...displayAttrs(n.attrs), class: 'qe-feedback-inline' }, 0],
  },
  template_inline: {
    group: 'inline',
    inline: true,
    content: 'inline*',
    attrs: { ...common(), ...specific('template_inline') },
    toDOM: (n) => ['span', { ...displayAttrs(n.attrs), class: 'qe-template-inline' }, 0],
  },
  ruby: {
    group: 'inline',
    inline: true,
    atom: true,
    attrs: { xml: xmlAtom },
    toDOM: () => ['span', { class: 'qe-atom qe-ruby' }],
  },
  xinclude_inline: {
    group: 'inline',
    inline: true,
    atom: true,
    attrs: { xml: xmlAtom },
    toDOM: () => ['span', { class: 'qe-atom qe-xinclude' }],
  },
  opaque_inline: {
    group: 'inline',
    inline: true,
    atom: true,
    attrs: { xml: xmlAtom },
    toDOM: () => ['span', { class: 'qe-atom qe-opaque' }],
  },
};

/** A pasted span as written: only a whole number goes on (the XSD takes `xs:int`, so `x` would make the item invalid). */
function spanOf(d: HTMLElement, name: 'colspan' | 'rowspan'): string | null {
  const value = d.getAttribute(name);
  return value !== null && /^\d+$/.test(value.trim()) ? value.trim() : null;
}

function spanDisplay(attrs: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  if (typeof attrs['colspan'] === 'string') out['colspan'] = attrs['colspan'];
  if (typeof attrs['rowspan'] === 'string') out['rowspan'] = attrs['rowspan'];
  return out;
}

// `flow` and `rubric` groups: flow = every block that may stand in a container
nodeSpecs['paragraph'] = { ...nodeSpecs['paragraph'], group: 'html_block block flow' };

function markSpec(name: string, tag: string, extra: Partial<MarkSpec> = {}): MarkSpec {
  return {
    excludes: '',
    attrs: {
      ...common(),
      ...Object.fromEntries((MARK_SPECIFIC_ATTRS[name] ?? []).map((a) => [a, { default: null }])),
    },
    toDOM: (m) => [tag, displayAttrs(m.attrs), 0],
    ...extra,
  };
}

export const markSpecs: Record<string, MarkSpec> = {
  // ADR 0016: strong/em for emphasis; b/i are only kept when read from QTI.
  strong: markSpec('strong', 'strong', {
    parseDOM: [
      { tag: 'strong' },
      {
        tag: 'b',
        getAttrs: (d) =>
          /font-weight\s*:\s*(normal|[1-5]00)\b/i.test(d.getAttribute('style') ?? '')
            ? false
            : null,
      },
      {
        style: 'font-weight',
        getAttrs: (v) => (/^(bold|bolder|[6-9]00)$/.test(v.trim()) ? null : false),
      },
    ],
  }),
  em: markSpec('em', 'em', {
    parseDOM: [
      { tag: 'em' },
      { tag: 'i' },
      { style: 'font-style', getAttrs: (v) => (/italic|oblique/.test(v) ? null : false) },
    ],
  }),
  b: markSpec('b', 'b'),
  i: markSpec('i', 'i'),
  underline: markSpec('underline', 'span', {
    parseDOM: [
      { tag: 'u' },
      { tag: 'ins' },
      { tag: `span.${UNDERLINE_CLASS}` },
      { style: 'text-decoration', getAttrs: (v) => (/underline/.test(v) ? null : false) },
      { style: 'text-decoration-line', getAttrs: (v) => (/underline/.test(v) ? null : false) },
    ],
    toDOM: (m) => [
      'span',
      {
        ...displayAttrs(m.attrs),
        class: [
          UNDERLINE_CLASS,
          ...(m.attrs['classes'] as string[]).filter((c) => c !== UNDERLINE_CLASS),
        ].join(' '),
      },
      0,
    ],
  }),
  keyword: markSpec('keyword', 'span', {
    parseDOM: [{ tag: `span.${KEYWORD_CLASS}` }],
    toDOM: (m) => [
      'span',
      {
        ...displayAttrs(m.attrs),
        class: [
          KEYWORD_CLASS,
          ...(m.attrs['classes'] as string[]).filter((c) => c !== KEYWORD_CLASS),
        ].join(' '),
      },
      0,
    ],
  }),
  sub: markSpec('sub', 'sub', {
    parseDOM: [
      { tag: 'sub' },
      { style: 'vertical-align', getAttrs: (v) => (/^sub/.test(v) ? null : false) },
    ],
  }),
  sup: markSpec('sup', 'sup', {
    parseDOM: [
      { tag: 'sup' },
      { style: 'vertical-align', getAttrs: (v) => (/super/.test(v) ? null : false) },
    ],
  }),
  code: markSpec('code', 'code', {
    parseDOM: [{ tag: 'code' }, { tag: 'kbd' }, { tag: 'samp' }, { tag: 'tt' }],
  }),
  kbd: markSpec('kbd', 'kbd'),
  samp: markSpec('samp', 'samp'),
  var: markSpec('var', 'var'),
  cite: markSpec('cite', 'cite'),
  dfn: markSpec('dfn', 'dfn'),
  abbr: markSpec('abbr', 'abbr'),
  acronym: markSpec('acronym', 'acronym'),
  q: markSpec('q', 'q'),
  small: markSpec('small', 'small'),
  big: markSpec('big', 'big'),
  tt: markSpec('tt', 'tt'),
  html_label: markSpec('html_label', 'label'),
  link: markSpec('link', 'a', {
    inclusive: false,
    parseDOM: [
      {
        tag: 'a[href]',
        getAttrs: (d) => {
          const href = d.getAttribute('href') ?? '';
          return /^(https?:|mailto:)/i.test(href) ? { href } : false;
        },
      },
    ],
    toDOM: (m) => [
      'a',
      { ...displayAttrs(m.attrs), href: (m.attrs['href'] as string | null) ?? '' },
      0,
    ],
  }),
  span_attrs: markSpec('span_attrs', 'span', {
    parseDOM: [
      {
        tag: 'span[lang]',
        getAttrs: (d) => ({ lang: (d.getAttribute('lang') ?? '').toLowerCase() }),
      },
    ],
  }),
  bdi: markSpec('bdi', 'bdi'),
  bdo: markSpec('bdo', 'bdo'),
};

/** Group `flow` is "any block of a container": all `block` nodes except the doc-only ones. */
for (const [name, spec] of Object.entries(nodeSpecs)) {
  if (
    typeof spec.group === 'string' &&
    spec.group.split(' ').includes('block') &&
    !spec.group.includes('flow')
  ) {
    nodeSpecs[name] = { ...spec, group: `${spec.group} flow` };
  }
}

export const schema = new Schema({ nodes: nodeSpecs, marks: markSpecs });

export type PageSchema = typeof schema;
