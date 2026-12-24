import type { XmlElement, XmlNode } from '@qti3-editor/qti-model';
import { closeHistory } from '@tiptap/pm/history';
import { Fragment, type Node as PMNode, type ResolvedPos } from '@tiptap/pm/model';
import { splitBlockAs } from '@tiptap/pm/commands';
import { type Command, type EditorState, type Transaction } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { readAttributes } from '../../page/attrs';
import { schema } from '../../page/schema';
import { elementOf, nodeType } from '../../page/schemaAccess';
import type { CommandResult } from '../types';
import { tableToPage } from './sentenceTable';

/** Helpers shared by the gap match and hottext editors (text with gaps / selectable words). */

export const INTERACTION_TYPES = ['gap_match_interaction', 'hottext_interaction'] as const;

const CELLS = new Set(['table_cell', 'table_header']);

/**
 * Whether the node at `depth` of `$pos` holds sentences: a gap match or hottext, or a cell of a
 * table among its sentences (ADR 0070).
 */
export function holdsSentencesAt($pos: ResolvedPos, depth: number): boolean {
  if (depth < 0) return false;
  const node = $pos.node(depth);
  if ((INTERACTION_TYPES as readonly string[]).includes(node.type.name)) return true;
  if (!CELLS.has(node.type.name)) return false;
  for (let d = depth - 1; d >= 0; d -= 1)
    if ((INTERACTION_TYPES as readonly string[]).includes($pos.node(d).type.name)) return true;
  return false;
}

export const xmlAttrsOf = (node: PMNode): Record<string, string> =>
  (node.attrs['xmlAttrs'] as Record<string, string> | undefined) ?? {};

export const keyOf = (node: PMNode): string[] => (node.attrs['key'] as string[] | null) ?? [];

export const editorStateOf = (node: PMNode): Record<string, unknown> =>
  (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {};

/** The interaction element's attributes as a fake XML element, for the kinds' pure helpers. */
export const asXml = (name: string, attributes: Record<string, string>): XmlElement => ({
  kind: 'element',
  name,
  prefix: null,
  ns: null,
  namespaces: {},
  attributes,
  children: [],
});

/**
 * Enter in a sentence inside a quote (or written as a `div`): the new sentence stays in the same
 * wrapper and keeps the element, but takes no `id` or other attribute along (ADR 0070).
 */
export const splitSentence: Command = (state, dispatch) => {
  const { $from } = state.selection;
  if ($from.depth < 2) return false;
  if (!holdsSentencesAt($from, $from.depth - 1)) return false;
  const { wrap, tag } = $from.parent.attrs as { wrap?: unknown; tag?: unknown };
  if ((wrap ?? null) === null && tag === 'p') return false;
  // The bare text of a cell split in two is two `p`'s (a cell with more than one sentence).
  return splitBlockAs((node) => ({
    type: node.type,
    attrs: {
      tag: tag === 'inline' ? 'p' : (node.attrs['tag'] as string),
      wrap: node.attrs['wrap'] as unknown,
    },
  }))(state, dispatch);
};

/** Attributes of a `paragraph` made from the attributes of a `p` element (id, class, lang, ...). */
export function paragraphAttrs(xmlAttrs: Record<string, string>): Record<string, unknown> {
  const { common } = readAttributes(asXml('p', xmlAttrs));
  return { ...common, implicit: false };
}

/** Attributes (as a `p` element has them) for a paragraph node being turned into a gap/hottext paragraph. */
export function xmlAttrsOfParagraph(node: PMNode): Record<string, string> {
  const c = node.attrs as Record<string, unknown>;
  const out: Record<string, string> = {};
  const id = c['id'];
  if (typeof id === 'string') out['id'] = id;
  const classes = c['classes'] as string[] | undefined;
  if (classes?.length) out['class'] = classes.join(' ');
  for (const k of ['lang', 'dir', 'label', 'role']) {
    const v = c[k];
    if (typeof v === 'string') out[k] = v;
  }
  const xmlLang = c['xmlLang'];
  if (typeof xmlLang === 'string') out['xml:lang'] = xmlLang;
  Object.assign(out, c['aria'], c['data'], c['extra']);
  return out;
}

/** Every `identifier` and `response-identifier` in use in the document (new ids must differ). */
export function takenIdentifiers(doc: PMNode): {
  identifiers: Set<string>;
  responses: Set<string>;
} {
  const identifiers = new Set<string>();
  const responses = new Set<string>();
  const walkXml = (el: XmlElement) => {
    const id = el.attributes['identifier'];
    if (id) identifiers.add(id);
    const r = el.attributes['response-identifier'];
    if (r) responses.add(r);
    for (const c of el.children) if (c.kind === 'element') walkXml(c);
  };
  doc.descendants((n) => {
    const xml = elementOf(n);
    if (xml) walkXml(xml);
    const a = n.attrs['xmlAttrs'] as Record<string, string> | undefined;
    if (a?.['identifier']) identifiers.add(a['identifier']);
    if (a?.['response-identifier']) responses.add(a['response-identifier']);
    return true;
  });
  return { identifiers, responses };
}

/** `prefix1`, `prefix2`, ... not in `taken`. */
export function numbered(prefix: string, taken: ReadonlySet<string>): string {
  for (let n = 1; ; n += 1) if (!taken.has(`${prefix}${String(n)}`)) return `${prefix}${String(n)}`;
}

export const textOfNodes = (nodes: readonly XmlNode[]): string =>
  nodes
    .map((n) => (n.kind === 'text' ? n.value : n.kind === 'element' ? textOfNodes(n.children) : ''))
    .join('');

/** A located interaction object around a position. */
export interface Located {
  pos: number;
  node: PMNode;
}

export function ancestor(doc: PMNode, at: number, type: string): Located | null {
  const $pos = doc.resolve(at);
  for (let d = $pos.depth; d >= 1; d -= 1) {
    if ($pos.node(d).type.name === type) return { pos: $pos.before(d), node: $pos.node(d) };
  }
  // the position may be the start of the node itself
  const here = doc.nodeAt(at);
  return here?.type.name === type ? { pos: at, node: here } : null;
}

export interface Part {
  id: string;
  pos: number;
  node: PMNode;
}

/** Direct children of an interaction of a type, with absolute positions. */
export function childrenOfType(ix: Located, type: string | readonly string[]): Part[] {
  const types: readonly string[] = typeof type === 'string' ? [type] : type;
  const out: Part[] = [];
  ix.node.forEach((child, offset) => {
    if (types.includes(child.type.name))
      out.push({
        id: xmlAttrsOf(child)['identifier'] ?? '',
        pos: ix.pos + 1 + offset,
        node: child,
      });
  });
  return out;
}

/** Atoms of a type (gap, hottext) anywhere in the interaction, in document order. */
export function atomsOfType(ix: Located, type: string): Part[] {
  const out: Part[] = [];
  ix.node.descendants((n, pos) => {
    if (n.type.name === type)
      out.push({ id: xmlAttrsOf(n)['identifier'] ?? '', pos: ix.pos + 1 + pos, node: n });
    return true;
  });
  return out;
}

/**
 * The paragraphs an interaction becomes when its last gap or word goes (interacties.md 2.5): the
 * prompt as a paragraph, the text as paragraphs with the words back in the sentence. `restore`
 * gives the text an atom turns back into.
 */
export function plainParagraphs(ix: PMNode, restore: (atom: PMNode) => string): PMNode[] {
  const out: PMNode[] = [];
  ix.forEach((child) => {
    const type = child.type.name;
    if (type === 'table') {
      out.push(tableToPage(child, restore));
      return;
    }
    if (type !== 'qti_prompt' && type !== 'gm_paragraph' && type !== 'ht_paragraph') return;
    const nodes: PMNode[] = [];
    child.content.forEach((n) => {
      if (n.type.name === 'gap' || n.type.name === 'hottext') {
        const text = restore(n);
        if (text) nodes.push(schema.text(text));
      } else nodes.push(n);
    });
    if (type === 'qti_prompt' && nodes.length === 0) return;
    out.push(
      nodeType('paragraph').create(paragraphAttrs(xmlAttrsOf(child)), Fragment.fromArray(nodes)),
    );
  });
  return out;
}

/** An operation of the editors: a transaction and what to say or focus afterwards. */
export type Op =
  | { tr: Transaction; announce?: string; focusAt?: number }
  | { refused: string; params?: Record<string, string | number> };

export const refuse = (key: string, params?: Record<string, string | number>): Op => ({
  refused: key,
  ...(params ? { params } : {}),
});

/** A word (gap text or hottext) the selection covers: plain text inside one textblock. */
export function selectedWord(
  state: EditorState,
): { from: number; to: number; word: string; para: PMNode; paraPos: number } | 'empty' | 'notText' {
  const { from, to, empty, $from, $to } = state.selection;
  if (empty || $from.parent !== $to.parent || !$from.parent.isTextblock) return 'empty';
  const nodes: PMNode[] = [];
  state.doc.nodesBetween(from, to, (n) => {
    nodes.push(n);
    return true;
  });
  if (nodes.some((n) => n.isInline && !n.isText)) return 'notText';
  const raw = state.doc.textBetween(from, to);
  const lead = raw.length - raw.trimStart().length;
  const word = raw.trim();
  if (!word) return 'empty';
  return {
    from: from + lead,
    to: from + lead + word.length,
    word,
    para: $from.parent,
    paraPos: $from.before(),
  };
}

/** The announcement of an operation: `key|{params}` under `editor.interaction.`, as a text. */
export function say(
  t: (key: string, params?: Record<string, string | number>) => string,
  announce: string | undefined,
): string | undefined {
  if (!announce) return undefined;
  const bar = announce.indexOf('|');
  const key = `editor.interaction.${bar < 0 ? announce : announce.slice(0, bar)}`;
  const params =
    bar < 0 ? {} : (JSON.parse(announce.slice(bar + 1)) as Record<string, string | number>);
  return t(key, params);
}

/** Puts the focus on the atom at a position (a gap, a word), else on the sheet. */
export function focusAtom(view: EditorView, pos: number): void {
  const dom = view.nodeDOM(pos);
  if (dom instanceof HTMLElement && dom.tabIndex >= 0 && dom.getAttribute('role') === 'button') {
    dom.focus({ preventScroll: true });
    if (document.activeElement === dom) return;
  }
  view.dom.focus({ preventScroll: true });
}

/**
 * Runs an operation: one transaction (one undo step), the announcement, then the focus. A refusal
 * says why through the same status region and changes nothing.
 */
export function applyOp(
  view: EditorView,
  t: (key: string, params?: Record<string, string | number>) => string,
  announce: (text: string) => void,
  op: Op,
): CommandResult {
  if ('refused' in op) {
    announce(t(op.refused, op.params));
    return { ok: false, reasonKey: op.refused };
  }
  view.dispatch(closeHistory(op.tr).scrollIntoView());
  const text = say(t, op.announce);
  if (text) announce(text);
  if (op.focusAt !== undefined) focusAtom(view, op.focusAt);
  return { ok: true };
}

/** `announce` of a callbacks object as a plain function. */
export const announcer =
  (callbacks: { announce(text: string): void }) =>
  (text: string): void => {
    callbacks.announce(text);
  };
