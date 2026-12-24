import { splitBlockAs } from '@tiptap/pm/commands';
import type { Node as PMNode } from '@tiptap/pm/model';
import { type Command, type EditorState, Plugin, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { listStart, type SentenceWrap } from '../../page/schema';
import { holdsSentencesAt, INTERACTION_TYPES, xmlAttrsOf } from './textShared';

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

/**
 * The block around the selection that holds its sentences (the interaction, or a cell of a table
 * in it) and the sentences the selection touches.
 */
function selected(state: EditorState): { ix: PMNode; ixPos: number; sentences: Located[] } | null {
  const { $from, $to } = state.selection;
  if ($from.depth < 2 || $to.depth < 2) return null;
  if (!SENTENCES.has($from.parent.type.name) || !SENTENCES.has($to.parent.type.name)) return null;
  const ix = $from.node(-1);
  if (!holdsSentencesAt($from, $from.depth - 1) || $to.node(-1) !== ix) return null;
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
  attrsWith(
    node,
    place.item === null || node.attrs['tag'] === 'inline' ? 'p' : node.attrs['tag'],
    place.outer,
  );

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
  if ($from.depth < 2 || !holdsSentencesAt($from, $from.depth - 1)) return false;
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
 * Marks where a list starts (`qe-li-start`), the second sentence of an item (no bullet or number of
 * its own: `qe-li-more`), and the number of each item of a numbered list (`data-li-n`, from the
 * list's `start` when it has one): the page shows the numbers the players will.
 */
export function listMarks(doc: PMNode): DecorationSet {
  const decorations: Decoration[] = [];
  let inInteraction = 0;
  const visit = (node: PMNode, pos: number): boolean => {
    const holds =
      isInteraction(node) ||
      (inInteraction > 0 && (node.type.name === 'table_cell' || node.type.name === 'table_header'));
    if (!holds) return !node.isTextblock;
    const counts = new Map<string, number>();
    const items = new Set<string>();
    node.forEach((child, offset) => {
      const p = placeOf(child);
      const from = pos + 1 + offset;
      if (p) {
        const item = p.item ?? `at${String(offset)}`;
        const attrs: Record<string, string> = {};
        const classes: string[] = [];
        if (!counts.has(p.list.group)) classes.push('qe-li-start');
        if (items.has(item)) classes.push('qe-li-more');
        else {
          items.add(item);
          const n = (counts.get(p.list.group) ?? listStart(p.list.attributes['start']) - 1) + 1;
          counts.set(p.list.group, n);
          if (p.list.name === 'ol') attrs['data-li-n'] = String(n);
        }
        if (!counts.has(p.list.group))
          counts.set(p.list.group, listStart(p.list.attributes['start']) - 1);
        if (classes.length) attrs['class'] = classes.join(' ');
        if (Object.keys(attrs).length)
          decorations.push(Decoration.node(from, from + child.nodeSize, attrs));
      }
      // A table among the sentences: its cells hold sentences too.
      if (child.type.name === 'table' && isInteraction(node)) {
        inInteraction += 1;
        child.descendants((d, at) => visit(d, from + 1 + at));
        inInteraction -= 1;
      }
    });
    return false;
  };
  doc.descendants(visit);
  return DecorationSet.create(doc, decorations);
}

/** Sentences that share an item: the item's group, or the sentence itself written as `li`. */
const itemOf = (n: PMNode, index: number): string | null => {
  const p = placeOf(n);
  return p ? (p.item ?? `at${String(index)}`) : null;
};

/** Deepest a list may go in the text (as in Word: nine levels). */
const MAX_DEPTH = 9;
const depthOf = (n: PMNode): number => wrapOf(n).filter((w) => isList(w)).length;

const startsWith = (wrap: readonly SentenceWrap[], prefix: readonly SentenceWrap[]): boolean =>
  prefix.every((w, i) => wrap[i]?.group === w.group);

/**
 * Indent (Tab at the start of an item, Mod-], Format › Indent): the items the selection touches
 * become items of a list in the item before them, of the same kind, joining such a list if that
 * item has one at its end; their own sub-items go along. Outdent (Shift+Tab, Mod-[): they become
 * items of the list around, right after their parent, taking the items after them along as their
 * sub-items (as Word does); at the top level they leave the list. `null`: not possible here.
 */
export function indentSentences(state: EditorState, deeper: boolean): Transaction | null {
  const found = selected(state);
  if (!found || found.sentences.length === 0) return null;
  const { ix, ixPos } = found;
  const first = found.sentences[0] as Located;
  const last = found.sentences.at(-1) as Located;
  if (!placeOf(first.node)) return null;
  const fresh = groupMaker(ix);
  // Work on a copy of the wraps, index by index; written back at the end.
  const wraps: (SentenceWrap[] | null)[] = [];
  const tags: unknown[] = [];
  ix.forEach((child) => {
    wraps.push(SENTENCES.has(child.type.name) ? wrapOf(child) : null);
    tags.push(child.attrs['tag']);
  });
  const nodeAt = (i: number) => ix.child(i);
  // The items the selection touches, in order (their first sentence).
  const heads: number[] = [];
  const seen = new Set<string>();
  for (let i = first.index; i <= last.index; i += 1) {
    const item = itemOf(nodeAt(i), i);
    if (item && !seen.has(item)) {
      seen.add(item);
      heads.push(i);
    }
  }
  if (heads.length === 0) return null;
  // Only the items at the level of the first one move; deeper ones go along with their parent.
  const level = depthOf(nodeAt(heads[0] as number));
  const movers = heads.filter((i) => depthOf(nodeAt(i)) === level);
  const changed = new Set<number>();
  /** Items written as `li` that now have an `li` around them: its attributes go there. */
  const wrappedLi = new Set<number>();

  /** The item's sentences and sub-items: index `from` and every later one under its `li`. */
  const subtree = (from: number): number[] => {
    const own = liPrefix(from);
    const out = [from];
    for (let j = from + 1; j < ix.childCount; j += 1) {
      const w = wraps[j];
      if (!w || !startsWith(w, own) || own.length === 0) break;
      out.push(j);
    }
    return out;
  };
  /** The wrap up to and with the item's `li` (for an item written as `li`, its list). */
  const liPrefix = (i: number): SentenceWrap[] => {
    const w = wraps[i] ?? [];
    if (tags[i] === 'li') return [];
    const at = w.length - 1 - [...w].reverse().findIndex((x) => x.name === 'li');
    return w.slice(0, at + 1);
  };
  /** The list the item is in, and where it sits in the wrap. */
  const listAt = (i: number): number => {
    const w = wraps[i] ?? [];
    return tags[i] === 'li' ? w.length - 1 : w.length - 2;
  };

  if (deeper) {
    if (level >= MAX_DEPTH) return null;
    for (const head of movers) {
      const w = wraps[head] ?? [];
      const at = listAt(head);
      const list = w[at] as SentenceWrap;
      // The item before, in the same list: the sentence before at the same level.
      let prev = -1;
      for (let j = head - 1; j >= 0; j -= 1) {
        const pw = wraps[j];
        if (!pw || pw[at]?.group !== list.group) break;
        if (depthOf(nodeAt(j)) === level) {
          prev = j;
          break;
        }
      }
      if (prev < 0) continue;
      // The item before as `li` around its sentence(s): one written as `li` becomes `<li><p>`.
      let parentLi: SentenceWrap;
      if (tags[prev] === 'li') {
        parentLi = { group: fresh(), name: 'li', attributes: xmlAttrsOf(nodeAt(prev)) };
        wraps[prev] = [...(wraps[prev] ?? []), parentLi];
        tags[prev] = 'p';
        changed.add(prev);
        wrappedLi.add(prev);
      } else parentLi = (wraps[prev] ?? [])[at + 1] as SentenceWrap;
      const base = [...w.slice(0, at + 1), parentLi];
      // Join a list at the end of the item before, else a new one of the same kind.
      const before = wraps[head - 1] ?? [];
      const sub =
        startsWith(before, base) && isList(before[base.length])
          ? (before[base.length] as SentenceWrap)
          : { group: fresh(), name: list.name, attributes: {} };
      for (const j of subtree(head)) {
        const jw = wraps[j] ?? [];
        wraps[j] = [...base, sub, ...jw.slice(at + 1)];
        changed.add(j);
      }
    }
  } else {
    for (const head of [...movers].reverse()) {
      const w = wraps[head] ?? [];
      const at = listAt(head);
      if (at < 0) continue;
      const tree = subtree(head);
      if (level === 1) {
        // Out of the list: its own sentences leave it, its sub-items stay a list.
        const own =
          tags[head] === 'li' ? [head] : tree.filter((j) => (wraps[j] ?? []).length === w.length);
        for (const j of own) {
          wraps[j] = (wraps[j] ?? []).slice(0, at);
          if (tags[j] === 'li' || tags[j] === 'inline') tags[j] = 'p';
          changed.add(j);
        }
        continue;
      }
      // [..., outerList, parentLi, list, li?, ...] → [..., outerList, li?, ...]: an item of the
      // list around, right after its parent.
      const outer = w.slice(0, at - 1);
      const list = w[at] as SentenceWrap;
      for (const j of tree) {
        wraps[j] = [...outer, ...(wraps[j] ?? []).slice(at + 1)];
        changed.add(j);
      }
      // The items after it in its list become its sub-items, in a list of the same kind.
      const followers: number[] = [];
      for (let j = (tree.at(-1) as number) + 1; j < ix.childCount; j += 1) {
        if ((wraps[j] ?? [])[at]?.group !== list.group) break;
        followers.push(j);
      }
      if (followers.length === 0) continue;
      let li = tags[head] === 'li' ? null : ((wraps[head] ?? [])[outer.length] as SentenceWrap);
      if (li === null) {
        // An item written as `li` gets an `li` around it to hold them.
        li = { group: fresh(), name: 'li', attributes: xmlAttrsOf(nodeAt(head)) };
        wraps[head] = [...outer, li];
        tags[head] = 'p';
        wrappedLi.add(head);
      }
      const sub: SentenceWrap = { group: fresh(), name: list.name, attributes: {} };
      for (const j of followers) {
        wraps[j] = [...outer, li, sub, ...(wraps[j] ?? []).slice(at + 1)];
        changed.add(j);
      }
    }
  }
  if (changed.size === 0) return null;
  const tr = state.tr;
  for (const i of changed) {
    const node = nodeAt(i);
    let offset = 0;
    for (let k = 0; k < i; k += 1) offset += ix.child(k).nodeSize;
    const wrap = wraps[i] ?? [];
    const attrs: Record<string, unknown> = {
      ...node.attrs,
      tag: tags[i],
      wrap: wrap.length ? wrap : null,
    };
    // The `li` written as the sentence now wraps it: its attributes are on the wrapper.
    if (wrappedLi.has(i)) attrs['xmlAttrs'] = {};
    tr.setNodeMarkup(ixPos + 1 + offset, undefined, attrs);
  }
  return tr;
}

/** How deep the list item with the caret is (0: not in a list). */
export function sentenceDepth(state: EditorState): number {
  const para = state.selection.$from.parent;
  return placeOf(para) ? depthOf(para) : 0;
}

/** Whether the caret is at the start of an item's first sentence (Tab there indents, as in Word). */
export function atItemStart(state: EditorState): boolean {
  const { $from, empty } = state.selection;
  if (!empty || $from.parentOffset !== 0) return false;
  if ($from.depth < 2 || !holdsSentencesAt($from, $from.depth - 1)) return false;
  const index = $from.index(-1);
  const item = itemOf($from.parent, index);
  if (!item) return false;
  return index === 0 || itemOf($from.node(-1).child(index - 1), index - 1) !== item;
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
