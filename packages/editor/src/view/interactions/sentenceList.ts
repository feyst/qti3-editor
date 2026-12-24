import { splitBlockAs } from '@tiptap/pm/commands';
import type { Node as PMNode } from '@tiptap/pm/model';
import { type Command, type EditorState, Plugin, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { SentenceWrap } from '../../page/schema';
import { INTERACTION_TYPES } from './textShared';

/**
 * Lists in the text of a gap match or hottext (ADR 0070): one level of `ul`/`ol` around the
 * sentences. An item is either a sentence written as `li` (read from a hottext with text in its
 * items) or an `li` around sentences, written `<li><p>…</p></li>`. The editor makes the second
 * form: the XSD lets a gap stand in a `p` but not directly in an `li` (LIDType), and a hottext
 * may stand in both. The toolbar and Format › Style turn sentences into items, switch the kind of
 * their list, or take them out again.
 */

export type SentenceListKind = 'ul' | 'ol';

const SENTENCES = new Set(['gm_paragraph', 'ht_paragraph']);
const isInteraction = (n: PMNode): boolean =>
  (INTERACTION_TYPES as readonly string[]).includes(n.type.name);
const isList = (w: SentenceWrap | undefined): w is SentenceWrap =>
  w?.name === 'ul' || w?.name === 'ol';

const wrapOf = (n: PMNode): SentenceWrap[] => (n.attrs['wrap'] as SentenceWrap[] | null) ?? [];

/** Where a sentence sits in a list: the list, the wrappers outside it, and its item's group. */
export interface ListPlace {
  list: SentenceWrap;
  outer: SentenceWrap[];
  /** The group of the `li` around the sentence; `null` when the sentence is the `li` itself. */
  item: string | null;
}

export function placeOf(n: PMNode): ListPlace | null {
  if (!SENTENCES.has(n.type.name)) return null;
  const wrap = wrapOf(n);
  if (n.attrs['tag'] === 'li') {
    const list = wrap.at(-1);
    return isList(list) ? { list, outer: wrap.slice(0, -1), item: null } : null;
  }
  const li = wrap.at(-1);
  const list = wrap.at(-2);
  return li?.name === 'li' && isList(list)
    ? { list, outer: wrap.slice(0, -2), item: li.group }
    : null;
}

/** Same wrappers around (outermost first) by group: the sentences sit in the same blocks. */
const sameGroups = (a: readonly SentenceWrap[], b: readonly SentenceWrap[]): boolean =>
  a.length === b.length && a.every((w, i) => w.group === b[i]?.group);

interface Located {
  pos: number;
  node: PMNode;
  index: number;
}

/** The interaction around the selection and the sentences the selection touches. */
function selected(state: EditorState): { ix: PMNode; ixPos: number; sentences: Located[] } | null {
  const { $from, $to } = state.selection;
  if ($from.depth < 2 || $to.depth < 2) return null;
  if (!SENTENCES.has($from.parent.type.name) || !SENTENCES.has($to.parent.type.name)) return null;
  const ix = $from.node(-1);
  if (!isInteraction(ix) || $to.node(-1) !== ix) return null;
  const ixPos = $from.before(-1);
  const first = $from.index(-1);
  const last = $to.index(-1);
  const sentences: Located[] = [];
  ix.forEach((child, offset, index) => {
    if (index >= first && index <= last && SENTENCES.has(child.type.name))
      sentences.push({ pos: ixPos + 1 + offset, node: child, index });
  });
  return { ix, ixPos, sentences };
}

/** Whether the selection is in the text of a gap match or hottext (the list commands are ours). */
export const inSentences = (state: EditorState): boolean => selected(state) !== null;

/** Group ids not used in the interaction yet, one per call. */
function groupMaker(ix: PMNode): () => string {
  let max = 0;
  ix.forEach((child) => {
    for (const w of wrapOf(child)) {
      const n = /^w(\d+)$/.exec(w.group);
      if (n) max = Math.max(max, Number(n[1]));
    }
  });
  return () => `w${String((max += 1))}`;
}

const attrsWith = (node: PMNode, tag: unknown, wrap: SentenceWrap[]) => ({
  ...node.attrs,
  tag,
  wrap: wrap.length ? wrap : null,
});

/** The sentence out of its list: the wrappers outside the list stay; an `li` sentence is a `p`. */
const outOfList = (node: PMNode, place: ListPlace) =>
  attrsWith(node, place.item === null ? 'p' : node.attrs['tag'], place.outer);

/**
 * Bulleted or numbered on the selected sentences: all items of that kind already → they leave the
 * list; items of the other kind → their whole list switches (as in Word); otherwise they become
 * items, each its own, joining a list of the same kind right before (or after) them.
 */
export function toggleSentenceList(state: EditorState, kind: SentenceListKind): Transaction | null {
  const found = selected(state);
  if (!found || found.sentences.length === 0) return null;
  const { ix, ixPos, sentences } = found;
  const tr = state.tr;

  if (sentences.every((s) => placeOf(s.node)?.list.name === kind)) {
    for (const s of sentences)
      tr.setNodeMarkup(s.pos, undefined, outOfList(s.node, placeOf(s.node) as ListPlace));
    return tr;
  }

  // A list of the other kind switches as a whole: one group is one element.
  const switching = new Set(
    sentences.flatMap((s) => {
      const p = placeOf(s.node);
      return p && p.list.name !== kind ? [p.list.group] : [];
    }),
  );
  ix.forEach((child, offset) => {
    const p = placeOf(child);
    if (!p || !switching.has(p.list.group)) return;
    const wrap = wrapOf(child).map((w) => (w.group === p.list.group ? { ...w, name: kind } : w));
    tr.setNodeMarkup(ixPos + 1 + offset, undefined, attrsWith(child, child.attrs['tag'], wrap));
  });

  const plain = sentences.filter((s) => !placeOf(s.node));
  if (plain.length === 0) return tr;
  const fresh = groupMaker(ix);
  // A list of the same kind right before or after, in the same blocks, is joined.
  const outer = wrapOf((plain[0] as Located).node);
  const neighbour = (index: number): ListPlace | null =>
    index >= 0 && index < ix.childCount ? placeOf(ix.child(index)) : null;
  const join = [
    neighbour((plain[0] as Located).index - 1),
    neighbour((plain.at(-1) as Located).index + 1),
  ].find((p) => p?.list.name === kind && sameGroups(p.outer, outer));
  const list: SentenceWrap = join?.list ?? { group: fresh(), name: kind, attributes: {} };
  for (const s of plain) {
    const wrap = [...wrapOf(s.node), list, { group: fresh(), name: 'li' as const, attributes: {} }];
    tr.setNodeMarkup(s.pos, undefined, attrsWith(s.node, s.node.attrs['tag'], wrap));
  }
  return tr;
}

/**
 * Enter in an item: an empty item leaves the list (as Word does) and stays a sentence; otherwise
 * the text after the caret becomes the next item, without the attributes of this one.
 */
export const enterInItem: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  if ($from.depth < 2 || !isInteraction($from.node(-1))) return false;
  const para = $from.parent;
  const place = placeOf(para);
  if (!place) return false;
  if (empty && para.content.size === 0) {
    dispatch?.(state.tr.setNodeMarkup($from.before(), undefined, outOfList(para, place)));
    return true;
  }
  const wrap =
    place.item === null
      ? wrapOf(para)
      : [
          ...place.outer,
          place.list,
          { group: groupMaker($from.node(-1))(), name: 'li' as const, attributes: {} },
        ];
  return splitBlockAs((node) => ({
    type: node.type,
    attrs: { tag: node.attrs['tag'] as string, wrap },
  }))(state, dispatch);
};

/**
 * Marks where a list starts (its numbering starts again: `qe-li-start`) and the second sentence
 * of an item (no bullet or number of its own: `qe-li-more`).
 */
export function listMarks(doc: PMNode): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!isInteraction(node)) return true;
    let previous: ListPlace | null = null;
    node.forEach((child, offset) => {
      const p = placeOf(child);
      const from = pos + 1 + offset;
      const mark = (cls: string) =>
        decorations.push(Decoration.node(from, from + child.nodeSize, { class: cls }));
      if (p && p.list.group !== previous?.list.group) mark('qe-li-start');
      else if (p && p.item !== null && p.item === previous?.item) mark('qe-li-more');
      previous = p;
    });
    return false;
  });
  return DecorationSet.create(doc, decorations);
}

export const sentenceListPlugin = (): Plugin =>
  new Plugin({
    state: {
      init: (_config, state) => listMarks(state.doc),
      apply: (tr, old) => (tr.docChanged ? listMarks(tr.doc) : old),
    },
    props: {
      decorations(state) {
        return this.getState(state);
      },
    },
  });
