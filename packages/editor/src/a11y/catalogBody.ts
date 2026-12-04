import { closeHistory } from '@tiptap/pm/history';
import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { markType } from '../page/schemaAccess';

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
  | ({ kind: 'block' } & BlockTarget);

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

const ID_PREFIX: Record<string, string> = { paragraph: 'p', heading: 'h' };

/** Textblocks that can hold alternatives (they have the common attributes). */
const hostsAlternatives = (node: PMNode): boolean =>
  node.isTextblock && 'data' in node.attrs && node.type.name !== 'pre';

const dataOf = (node: { attrs: Record<string, unknown> }): Record<string, string> =>
  (node.attrs['data'] as Record<string, string> | undefined) ?? {};

/** The data attributes with the catalog reference set (`idref`) or taken away (`null`). */
const withRef = (node: { attrs: Record<string, unknown> }, idref: string | null) => {
  const rest = Object.fromEntries(
    Object.entries(dataOf(node)).filter(([k]) => k !== CATALOG_IDREF),
  );
  return idref === null ? rest : { ...rest, [CATALOG_IDREF]: idref };
};

/** The block target of the textblock at `pos`, or `null` when this block cannot hold alternatives. */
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
  block.forEach((child, offset) => {
    const start = blockPos + 1 + offset;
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
  });
  return { text: text.join(''), at };
}

const posAfter = (flat: Flat, index: number): number => (flat.at[index] ?? 0) + 1;

/**
 * The word the menu works on: the selected words (inside one textblock, without a picture or
 * formula in them), or without a selection the word under the cursor (as in Word). Surrounding
 * spaces and punctuation are not part of it.
 */
export function catalogWordTarget(state: EditorState): WordTarget | null {
  const sel = state.selection;
  if (sel instanceof NodeSelection) return null;
  const { $from, $to } = sel;
  if (!$from.parent.isTextblock || !$from.sameParent($to)) return null;
  const block = catalogBlockAt(state.doc, $from.before());
  if (!block) return null;
  const flat = flatten($from.parent, $from.before());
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
  if (target.kind === 'block') return target.idref;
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
    if (!hostsAlternatives(node)) return false;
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
    if (node.isTextblock) {
      if (dataOf(node)[CATALOG_IDREF] === idref) {
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, data: withRef(node, null) });
        n += 1;
      }
      node.forEach((child, offset) => {
        if (!child.isText) return;
        const start = pos + 1 + offset;
        if (child.marks.some((m) => dataOf(m)[CATALOG_IDREF] === idref)) {
          removeRef(tr, start, start + child.nodeSize, idref);
          n += 1;
        }
      });
      return false;
    }
    return true;
  });
  if (n > 0) view.dispatch(closeHistory(tr));
  return n;
}

/** All places that point at the catalog (words and blocks), for "N places". */
export function catalogRefCount(doc: PMNode, idref: string): number {
  let n = 0;
  doc.descendants((node) => {
    if (node.isTextblock) {
      if (dataOf(node)[CATALOG_IDREF] === idref) n += 1;
      node.forEach((child) => {
        if (child.isText && child.marks.some((m) => dataOf(m)[CATALOG_IDREF] === idref)) n += 1;
      });
      return false;
    }
    return true;
  });
  return n;
}
