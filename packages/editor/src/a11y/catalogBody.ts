import { closeHistory } from '@tiptap/pm/history';
import type { Node as PMNode, ResolvedPos } from '@tiptap/pm/model';
import { NodeSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import type { XmlElement, XmlNode } from '@qti3-editor/qti-model';
import { elementOf, markType } from '../page/schemaAccess';

/** The node of a gap match question (`view/interactions/gapMatch`, not imported: it imports us). */
const GAP_MATCH = 'gap_match_interaction';

/**
 * The body side of the catalog (ADR 0043): which words and blocks point at a catalog
 * (`data-catalog-idref`). A word is a `span` (mark `span_attrs`) with the attribute, a block
 * carries it on its own element. The catalog itself is in the item (`catalog.ts`).
 */

export const CATALOG_IDREF = 'data-catalog-idref';

/** What a catalog command is about. Positions stay valid while a dialog is open (it is modal). */
export type CatalogTarget =
  | {
      kind: 'word';
      from: number;
      to: number;
      text: string;
      /** The block around the word, for the "Alternatives for ..." entry. */
      block: BlockTarget;
    }
  | ({ kind: 'block' } & BlockTarget)
  /**
   * The whole of a shared text: the reference is on its `qti-stimulus-body` (info§5.137), in the
   * file and not in the page; the app keeps it.
   */
  | { kind: 'body'; idBase: string; excerpt: string; idref: string | null }
  | RowTarget;

/**
 * The prompt or one choice of an interaction (answer, gap text or picture, selectable word, area).
 * The reference sits on the element itself (`qti-prompt`, `qti-simple-choice`, ...): alternatives,
 * glossary and translations are for the whole prompt or choice, not for a word inside it.
 */
export interface RowTarget {
  kind: 'row';
  /** Position of the node that holds the row: the interaction, or the gap word or selectable word. */
  pos: number;
  /** `prompt`, or the `identifier` of the choice. */
  rowId: string;
  /** The element of the row (`qti-prompt`, `qti-hottext`, ...). */
  element: string;
  /** The text of the row. */
  text: string;
  /** Number in the interaction (prompt 0, answers 1...), for names and ids. */
  n: number;
  idBase: string;
  idref: string | null;
}

export type WordTarget = Extract<CatalogTarget, { kind: 'word' }>;

export interface BlockTarget {
  /** Position of the block node. */
  pos: number;
  /** `paragraph`, `heading`, ... (node type). */
  type: string;
  /** Number among the blocks of the same type, from 1 (`paragraph 2`). */
  n: number;
  /** First words of the block. */
  excerpt: string;
  /** Id the editor proposes for a new catalog of this block (`alt-p2`). */
  idBase: string;
  /** The catalog the block points at now. */
  idref: string | null;
}

const ID_PREFIX: Record<string, string> = {
  paragraph: 'p',
  heading: 'h',
  code_block: 'code',
  section_block: 'section',
  horizontal_rule: 'line',
  feedback_inline: 'fb',
  template_inline: 'tpl',
};

/** Elements around or inside text that can have alternatives as a whole (info§5.26). */
const ELEMENT_HOSTS = new Set([
  'section_block',
  'horizontal_rule',
  'feedback_inline',
  'template_inline',
]);

/** Textblocks and those elements: they have the common attributes. */
const hostsAlternatives = (node: PMNode): boolean =>
  'data' in node.attrs && (node.isTextblock || ELEMENT_HOSTS.has(node.type.name));

const dataOf = (node: { attrs: Record<string, unknown> }): Record<string, string> =>
  (node.attrs['data'] as Record<string, string> | undefined) ?? {};

/** The data attributes with the catalog reference set (`idref`) or taken away (`null`). */
const withRef = (node: { attrs: Record<string, unknown> }, idref: string | null) => {
  const rest = Object.fromEntries(
    Object.entries(dataOf(node)).filter(([k]) => k !== CATALOG_IDREF),
  );
  return idref === null ? rest : { ...rest, [CATALOG_IDREF]: idref };
};

/** The block target of the node at `pos`, or `null` when it cannot hold alternatives. */
export function catalogBlockAt(doc: PMNode, pos: number): BlockTarget | null {
  const node = doc.nodeAt(pos);
  if (!node || !hostsAlternatives(node)) return null;
  const type = node.type.name;
  let n = 0;
  doc.descendants((child, at) => {
    if (child.type.name === type && hostsAlternatives(child) && at <= pos) n += 1;
    return true;
  });
  const text = node.textContent.replace(/\s+/g, ' ').trim();
  return {
    pos,
    type,
    n,
    excerpt: text.length > 50 ? `${text.slice(0, 50)}…` : text,
    idBase: `alt-${ID_PREFIX[type] ?? 'b'}${String(n)}`,
    idref: dataOf(node)[CATALOG_IDREF] ?? null,
  };
}

// ---- words -------------------------------------------------------------------------------------

const WORD_CHAR = /[\p{L}\p{N}_/’'-]/u;
const EDGE = /[\s.,:;?!()"“”‘’'\-–—]/u;
const ATOM = '￼';

interface Flat {
  text: string;
  /** Document position of the character at the same index of `text`. */
  at: number[];
}

/** The text of a textblock with a position per character; an atom is one `U+FFFC`. */
function flatten(block: PMNode, blockPos: number): Flat {
  const text: string[] = [];
  const at: number[] = [];
  block.descendants((child, offset) => {
    const start = blockPos + 1 + offset;
    // Inline feedback and template text are part of the sentence: their words count.
    if (child.inlineContent) return true;
    if (child.isText) {
      const value = child.text ?? '';
      for (let i = 0; i < value.length; i += 1) {
        text.push(value.charAt(i));
        at.push(start + i);
      }
    } else {
      text.push(child.type.name === 'hard_break' ? '\n' : ATOM);
      at.push(start);
    }
    return false;
  });
  return { text: text.join(''), at };
}

const posAfter = (flat: Flat, index: number): number => (flat.at[index] ?? 0) + 1;

/** The depth of the textblock around a position (inside inline feedback: its paragraph), or 0. */
export function textblockDepth($pos: ResolvedPos): number {
  let d = $pos.depth;
  while (d > 0 && !$pos.node(d).isTextblock) d -= 1;
  return d;
}

/** The elements around the cursor that can have alternatives besides its textblock, inner first. */
export function catalogAroundTargets(state: EditorState): BlockTarget[] {
  const { $from } = state.selection;
  const out: BlockTarget[] = [];
  for (let d = $from.depth; d > 0; d -= 1) {
    if (!ELEMENT_HOSTS.has($from.node(d).type.name)) continue;
    const target = catalogBlockAt(state.doc, $from.before(d));
    if (target) out.push(target);
  }
  return out;
}

/**
 * The word the menu works on: the selected words (inside one textblock, without a picture or
 * formula in them), or without a selection the word under the cursor (as in Word). Surrounding
 * spaces and punctuation are not part of it.
 */
export function catalogWordTarget(state: EditorState): WordTarget | null {
  const sel = state.selection;
  if (sel instanceof NodeSelection) return null;
  const { $from, $to } = sel;
  const depth = textblockDepth($from);
  if (depth === 0 || textblockDepth($to) !== depth || $from.start(depth) !== $to.start(depth))
    return null;
  const textblock = $from.node(depth);
  // Preformatted text carries no span: its words cannot point at a catalog.
  if (textblock.type.spec.code) return null;
  const block = catalogBlockAt(state.doc, $from.before(depth));
  if (!block) return null;
  const flat = flatten(textblock, $from.before(depth));
  const toIndex = (pos: number): number => {
    let i = flat.at.findIndex((p) => p >= pos);
    if (i < 0) i = flat.text.length;
    return i;
  };
  let a = toIndex($from.pos);
  let z = toIndex($to.pos);
  if (a === z) {
    while (a > 0 && WORD_CHAR.test(flat.text.charAt(a - 1))) a -= 1;
    while (z < flat.text.length && WORD_CHAR.test(flat.text.charAt(z))) z += 1;
  }
  while (a < z && EDGE.test(flat.text.charAt(a))) a += 1;
  while (z > a && EDGE.test(flat.text.charAt(z - 1))) z -= 1;
  if (a === z) return null;
  const text = flat.text.slice(a, z);
  if (text.includes(ATOM) || text.includes('\n')) return null;
  return { kind: 'word', from: flat.at[a] ?? 0, to: posAfter(flat, z - 1), text, block };
}

/** The catalog id of the word target (the mark covering all of it), if it points at one. */
export function catalogWordIdref(doc: PMNode, from: number, to: number): string | null {
  const seen: { ref: string | null } = { ref: null };
  let covered = 0;
  doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText) return true;
    const size = Math.min(pos + node.nodeSize, to) - Math.max(pos, from);
    for (const mark of node.marks) {
      if (mark.type.name !== 'span_attrs') continue;
      const ref = dataOf(mark)[CATALOG_IDREF];
      if (ref !== undefined && (seen.ref === null || seen.ref === ref)) {
        seen.ref = ref;
        covered += size;
      }
    }
    return false;
  });
  return covered >= to - from ? seen.ref : null;
}

/**
 * The catalog a target points at now. For a word: the one on the word itself, else the one of
 * another place of the same word (all places of a word share one catalog), else `null`.
 */
export function catalogIdrefOf(state: EditorState, target: CatalogTarget): string | null {
  if (target.kind !== 'word') return target.idref;
  const own = catalogWordIdref(state.doc, target.from, target.to);
  if (own !== null) return own;
  return wordOccurrences(state.doc, target.text).find((o) => o.idref !== null)?.idref ?? null;
}

export interface Occurrence {
  from: number;
  to: number;
  /** The catalog the place points at, if any. */
  idref: string | null;
}

/** Every whole-word occurrence of `text` (case does not matter) in the text of the page. */
export function wordOccurrences(doc: PMNode, text: string): Occurrence[] {
  const wanted = text.trim();
  if (wanted === '') return [];
  const escaped = wanted.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/\s+/g, '\\s+');
  const re = new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, 'giu');
  const out: Occurrence[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    if (!hostsAlternatives(node) || node.type.spec.code) return false;
    const flat = flatten(node, pos);
    for (const m of flat.text.matchAll(re)) {
      const a = m.index;
      const z = a + m[0].length;
      const from = flat.at[a] ?? 0;
      const to = posAfter(flat, z - 1);
      out.push({ from, to, idref: catalogWordIdref(doc, from, to) });
    }
    return false;
  });
  return out;
}

/** The places of the same word that point at no catalog yet (the word itself excluded). */
export function otherWordPlaces(doc: PMNode, target: WordTarget): Occurrence[] {
  return wordOccurrences(doc, target.text).filter(
    (o) => !(o.from === target.from && o.to === target.to) && o.idref === null,
  );
}

// ---- changing ----------------------------------------------------------------------------------

const refMark = (idref: string) =>
  markType('span_attrs').create({ data: { [CATALOG_IDREF]: idref } });

function removeRef(tr: Transaction, from: number, to: number, only?: string): void {
  const type = markType('span_attrs');
  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText) return true;
    const a = Math.max(pos, from);
    const z = Math.min(pos + node.nodeSize, to);
    for (const mark of node.marks) {
      if (mark.type !== type) continue;
      const ref = dataOf(mark)[CATALOG_IDREF];
      if (ref === undefined || (only !== undefined && ref !== only)) continue;
      tr.removeMark(a, z, mark);
      // The span also said something else (its language, a class): keep that.
      const rest = withRef(mark, null);
      const plain = { ...mark.attrs, data: rest };
      const keeps =
        Object.keys(rest).length > 0 ||
        (mark.attrs['classes'] as string[]).length > 0 ||
        mark.attrs['lang'] !== null ||
        mark.attrs['id'] !== null;
      if (keeps) tr.addMark(a, z, type.create(plain));
    }
    return false;
  });
}

/** Whether the words may carry a span here (`pre` and some containers allow no marks). */
export function canLinkCatalogWord(state: EditorState, from: number): boolean {
  return state.doc.resolve(from).parent.type.allowsMarkType(markType('span_attrs'));
}

/**
 * Makes the word and, with `places`, the other places of the same word point at the catalog.
 * One undo step. Returns how many places were linked.
 */
export function linkCatalogWords(
  view: EditorView,
  ranges: ReadonlyArray<{ from: number; to: number }>,
  idref: string,
): number {
  const tr = view.state.tr;
  const mark = refMark(idref);
  let n = 0;
  for (const r of ranges) {
    if (!canLinkCatalogWord(view.state, r.from)) continue;
    removeRef(tr, r.from, r.to);
    tr.addMark(r.from, r.to, mark);
    n += 1;
  }
  if (n > 0) view.dispatch(closeHistory(tr));
  return n;
}

/** Makes a block point at the catalog (`null` removes the reference). One undo step. */
export function linkCatalogBlock(view: EditorView, pos: number, idref: string | null): boolean {
  const node = view.state.doc.nodeAt(pos);
  if (!node || !hostsAlternatives(node)) return false;
  const tr = view.state.tr.setNodeMarkup(pos, undefined, {
    ...node.attrs,
    data: withRef(node, idref),
  });
  view.dispatch(closeHistory(tr));
  return true;
}

/** Removes every reference to the catalog: the words, and the blocks that carry it. */
export function unlinkCatalog(view: EditorView, idref: string): number {
  const tr = view.state.tr;
  let n = 0;
  view.state.doc.descendants((node, pos) => {
    if (!node.isText && dataOf(node)[CATALOG_IDREF] === idref) {
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, data: withRef(node, null) });
      n += 1;
    }
    if (node.isTextblock) {
      node.descendants((child, offset) => {
        if (!child.isText) return;
        const start = pos + 1 + offset;
        if (child.marks.some((m) => dataOf(m)[CATALOG_IDREF] === idref)) {
          removeRef(tr, start, start + child.nodeSize, idref);
          n += 1;
        }
      });
    }
    return true;
  });
  view.state.doc.descendants((node, pos) => {
    if (NODE_ROWS[node.type.name] && attrsOf(node)[CATALOG_IDREF] === idref) {
      tr.setNodeMarkup(tr.mapping.map(pos), undefined, nodeAttrsWithRef(node, null));
      n += 1;
      return false;
    }
    const xml = elementOf(node);
    if (!xml) return true;
    const r = withoutRowRefs(xml, idref);
    if (r.count > 0) {
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, xml: r.xml });
      n += r.count;
    }
    return false;
  });
  if (n > 0) view.dispatch(closeHistory(tr));
  return n;
}

/** All places that point at the catalog (words and blocks), for "N places". */
export function catalogRefCount(doc: PMNode, idref: string): number {
  let n = 0;
  doc.descendants((node) => {
    if (NODE_ROWS[node.type.name] && attrsOf(node)[CATALOG_IDREF] === idref) n += 1;
    const xml = elementOf(node);
    if (xml) {
      n += withoutRowRefs(xml, idref).count;
      return false;
    }
    if (!node.isText && dataOf(node)[CATALOG_IDREF] === idref) n += 1;
    if (node.isTextblock) {
      node.descendants((child) => {
        if (child.isText && child.marks.some((m) => dataOf(m)[CATALOG_IDREF] === idref)) n += 1;
      });
    }
    return true;
  });
  return n;
}

// ---- rows of an interaction ----------------------------------------------------------------

const elementsIn = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');

const EMPTY = {
  kind: 'element',
  name: '',
  ns: '',
  attributes: {},
  children: [],
} as unknown as XmlElement;

const textIn = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'text' ? c.value : c.kind === 'element' ? textIn(c) : ''))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

/** The choices that can have alternatives (info§5.26: the attribute is on each of them). */
const CHOICES = new Set([
  'qti-simple-choice',
  'qti-simple-associable-choice',
  'qti-inline-choice',
  'qti-gap-text',
  'qti-gap-img',
  'qti-hottext',
  'qti-hotspot-choice',
  'qti-associable-hotspot',
]);

/** Choices that are nodes of the page themselves (gap match and hottext written in the page). */
const NODE_ROWS: Record<string, string> = {
  gap_text: 'qti-gap-text',
  gap_img: 'qti-gap-img',
  hottext: 'qti-hottext',
  gap: 'qti-gap',
};

const attrsOf = (node: PMNode): Record<string, string | undefined> =>
  (node.attrs['xmlAttrs'] as Record<string, string> | undefined) ?? {};

/** The choices of the interaction, at any depth (the sets of a match interaction), in order. */
const choicesIn = (el: XmlElement): XmlElement[] =>
  elementsIn(el).flatMap((c) => (CHOICES.has(c.name) ? [c] : choicesIn(c)));

/** The rows of an interaction that are not a choice, by their `rowId`. */
const OWN_ROWS: Record<string, string> = { prompt: 'qti-prompt', 'qti-label': 'qti-label' };

/**
 * The prompt (`prompt`), the label of a dropdown (`qti-label`) or the choice with this identifier,
 * as an element of the interaction xml.
 */
export function rowElement(xml: XmlElement, rowId: string): XmlElement | undefined {
  const own = OWN_ROWS[rowId];
  if (own) return elementsIn(xml).find((c) => c.name === own);
  return choicesIn(xml).find((c) => c.attributes['identifier'] === rowId);
}

/** The text of a choice; a picture is named by its description. */
const rowText = (el: XmlElement): string =>
  textIn(el) ||
  elementsIn(el)
    .map((c) => c.attributes['alt'] ?? c.attributes['aria-label'] ?? '')
    .join(' ')
    .trim() ||
  (el.attributes['aria-label'] ?? '');

/** The row of a gap word or selectable word of the page. */
function nodeRowAt(doc: PMNode, pos: number, node: PMNode, rowId: string): RowTarget | null {
  const element = NODE_ROWS[node.type.name];
  if (!element || attrsOf(node)['identifier'] !== rowId) return null;
  // Gaps are numbered within their question, as the sheet names them; choices and words apart.
  const gap = element === 'qti-gap';
  const $pos = doc.resolve(pos);
  let from = 0;
  let scope = doc;
  for (let d = gap ? $pos.depth : 0; d > 0; d -= 1) {
    if ($pos.node(d).type.name !== GAP_MATCH) continue;
    scope = $pos.node(d);
    from = $pos.start(d);
    break;
  }
  let n = 0;
  scope.descendants((child, at) => {
    if (NODE_ROWS[child.type.name] && (child.type.name === 'gap') === gap && from + at <= pos)
      n += 1;
    return true;
  });
  // A gap text holds text; a gap picture and a selectable word keep their content as xml.
  const content = (node.attrs['content'] ?? []) as XmlNode[];
  const text = node.textContent || rowText({ ...EMPTY, children: content });
  return {
    kind: 'row',
    pos,
    rowId,
    element,
    text,
    n,
    idBase: `alt-${rowId}`,
    idref: attrsOf(node)[CATALOG_IDREF] ?? null,
  };
}

/** The target for a row of the node at `pos`, or `null` when the row is not there. */
export function catalogRowAt(doc: PMNode, pos: number, rowId: string): RowTarget | null {
  const node = doc.nodeAt(pos);
  if (!node) return null;
  if (NODE_ROWS[node.type.name]) return nodeRowAt(doc, pos, node, rowId);
  const xml = node.attrs['xml'] as XmlElement | undefined;
  if (!xml) return null;
  const row = rowElement(xml, rowId);
  if (!row) return null;
  const isChoice = !OWN_ROWS[rowId];
  const index = choicesIn(xml).indexOf(row) + 1;
  // Areas and the things to choose are counted apart ("area 1" in a graphic gap match).
  const same = choicesIn(xml).filter(
    (c) => c.name.endsWith('hotspot') === row.name.endsWith('hotspot'),
  );
  return {
    kind: 'row',
    pos,
    rowId,
    element: row.name,
    text: rowText(row),
    n: isChoice ? same.indexOf(row) + 1 : 0,
    idBase: `alt-q${String(doc.childCount > 0 ? blockIndexOf(doc, pos) + 1 : 1)}-${isChoice ? `a${String(index)}` : rowId.replace('qti-', '')}`,
    idref: row.attributes[CATALOG_IDREF] ?? null,
  };
}

function blockIndexOf(doc: PMNode, pos: number): number {
  let n = 0;
  doc.forEach((_child, offset, index) => {
    if (offset <= pos) n = index;
  });
  return n;
}

const mapRows = (xml: XmlElement, change: (row: XmlElement) => XmlElement): XmlElement => ({
  ...xml,
  children: xml.children.map((c) => {
    if (c.kind !== 'element') return c;
    const isRow = c.name === 'qti-prompt' || c.name === 'qti-label' || CHOICES.has(c.name);
    return isRow ? change(c) : mapRows(c, change);
  }),
});

const setAttrRef = (el: XmlElement, idref: string | null): XmlElement => {
  const attributes = { ...el.attributes };
  if (idref === null) attributes[CATALOG_IDREF] = undefined;
  else attributes[CATALOG_IDREF] = idref;
  return { ...el, attributes };
};

/** The xml with the row pointing at the catalog (`null` removes the reference). */
export function withRowRef(xml: XmlElement, rowId: string, idref: string | null): XmlElement {
  const row = rowElement(xml, rowId);
  return mapRows(xml, (c) => (c === row ? setAttrRef(c, idref) : c));
}

/** The xml without any reference to the catalog; `count` says how many were removed. */
export function withoutRowRefs(xml: XmlElement, idref: string): { xml: XmlElement; count: number } {
  let count = 0;
  const next = mapRows(xml, (c) => {
    if (c.attributes[CATALOG_IDREF] !== idref) return c;
    count += 1;
    return setAttrRef(c, null);
  });
  return { xml: count > 0 ? next : xml, count };
}

/** The attributes of a gap word or selectable word with the reference set or taken away. */
const nodeAttrsWithRef = (node: PMNode, idref: string | null) => {
  const rest = Object.fromEntries(
    Object.entries(attrsOf(node)).filter(([k]) => k !== CATALOG_IDREF),
  );
  return { ...node.attrs, xmlAttrs: idref === null ? rest : { ...rest, [CATALOG_IDREF]: idref } };
};

/** Points the row at the catalog. One undo step. */
export function linkCatalogRow(
  view: EditorView,
  pos: number,
  rowId: string,
  idref: string | null,
): boolean {
  const node = view.state.doc.nodeAt(pos);
  if (!node || !catalogRowAt(view.state.doc, pos, rowId)) return false;
  const attrs = NODE_ROWS[node.type.name]
    ? nodeAttrsWithRef(node, idref)
    : { ...node.attrs, xml: withRowRef(node.attrs['xml'] as XmlElement, rowId, idref) };
  view.dispatch(closeHistory(view.state.tr.setNodeMarkup(pos, undefined, attrs)));
  return true;
}

// ---- where a catalog is used ----------------------------------------------------------------

/**
 * Every place that points at the catalog, as a target (a word, a block, or the prompt or an
 * answer), in document order. A word split by other marks gives one target per piece.
 */
export function catalogUses(doc: PMNode, idref: string): CatalogTarget[] {
  const out: CatalogTarget[] = [];
  doc.descendants((node, pos) => {
    if (NODE_ROWS[node.type.name] && attrsOf(node)[CATALOG_IDREF] === idref) {
      const row = catalogRowAt(doc, pos, attrsOf(node)['identifier'] ?? '');
      if (row) out.push(row);
    }
    const xml = elementOf(node);
    if (xml) {
      const own = Object.keys(OWN_ROWS).flatMap((id) => rowElement(xml, id) ?? []);
      for (const el of [...own, ...choicesIn(xml)]) {
        if (el.attributes[CATALOG_IDREF] !== idref) continue;
        const ownId = Object.keys(OWN_ROWS).find((id) => OWN_ROWS[id] === el.name);
        const rowId = ownId ?? el.attributes['identifier'] ?? '';
        const row = catalogRowAt(doc, pos, rowId);
        if (row) out.push(row);
      }
      return false;
    }
    const block = catalogBlockAt(doc, pos);
    if (block?.idref === idref) out.push({ kind: 'block', ...block });
    if (!node.isTextblock) return true;
    node.descendants((child, offset) => {
      if (!child.isText || !block) return;
      if (!child.marks.some((m) => dataOf(m)[CATALOG_IDREF] === idref)) return;
      const from = pos + 1 + offset;
      out.push({ kind: 'word', from, to: from + child.nodeSize, text: child.text ?? '', block });
    });
    return true;
  });
  return out;
}
