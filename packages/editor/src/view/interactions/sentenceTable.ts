import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { Plugin, type Transaction } from '@tiptap/pm/state';
import { schema } from '../../page/schema';
import { nodeType } from '../../page/schemaAccess';
import { paragraphAttrs, xmlAttrsOf, xmlAttrsOfParagraph } from './textShared';

/**
 * Tables among the sentences of a gap match or hottext (ADR 0070). They are the page's table nodes,
 * so every table command works on them, with sentences in their cells instead of paragraphs. The
 * plugin keeps it so after any change: what a command or a paste puts in such a cell becomes a
 * sentence of the interaction (a paragraph keeps its text and attributes; another block gives its
 * lines), and a sentence that ends up in a table on the page becomes a paragraph again.
 */

const CELLS = new Set(['table_cell', 'table_header']);
const SENTENCES = new Set(['gm_paragraph', 'ht_paragraph']);
const SENTENCE_OF: Record<string, 'gm_paragraph' | 'ht_paragraph'> = {
  gap_match_interaction: 'gm_paragraph',
  hottext_interaction: 'ht_paragraph',
};

type Restore = (atom: PMNode) => string;
/** A word keeps its text; a gap leaves none (unless the interaction going says otherwise). */
const keepWords: Restore = (n) => (n.type.name === 'hottext' ? textOf(n.attrs['content']) : '');

/** The text a gap or selectable word leaves in a plain paragraph. */
function plainInline(content: Fragment, restore: Restore): PMNode[] {
  const out: PMNode[] = [];
  content.forEach((n) => {
    if (n.type.name === 'gap' || n.type.name === 'hottext') {
      const text = restore(n);
      if (text) out.push(schema.text(text));
      return;
    }
    out.push(n);
  });
  return out;
}

const textOf = (xml: unknown): string =>
  Array.isArray(xml)
    ? xml
        .map((x: { kind?: string; value?: string; children?: unknown }) =>
          x.kind === 'text' ? (x.value ?? '') : textOf(x.children),
        )
        .join('')
    : '';

/** A sentence as a paragraph of the page (the bare text of a cell is an implicit paragraph). */
export function sentenceToParagraph(sentence: PMNode, restore: Restore = keepWords): PMNode {
  return nodeType('paragraph').create(
    { ...paragraphAttrs(xmlAttrsOf(sentence)), implicit: sentence.attrs['tag'] === 'inline' },
    Fragment.fromArray(plainInline(sentence.content, restore)),
  );
}

/** Content that fits a sentence of `type`: inline nodes, and the gaps or words that type takes. */
function inlineFor(type: string, content: Fragment): Fragment {
  const keep = type === 'gm_paragraph' ? 'gap' : 'hottext';
  const nodes: PMNode[] = [];
  content.forEach((n) => {
    if (n.type.name === 'gap' || n.type.name === 'hottext') {
      if (n.type.name === keep) nodes.push(n);
      return;
    }
    if (n.isInline) nodes.push(n);
  });
  return Fragment.fromArray(nodes);
}

/** A block of a cell as sentences of `type`. */
function asSentences(block: PMNode, type: string): PMNode[] {
  if (block.type.name === type) return [block];
  if (SENTENCES.has(block.type.name))
    return [nodeType(type).create(block.attrs, inlineFor(type, block.content))];
  if (block.type.name === 'paragraph')
    return [
      nodeType(type).create(
        {
          xmlAttrs: xmlAttrsOfParagraph(block),
          tag: block.attrs['implicit'] === true ? 'inline' : 'p',
          wrap: null,
        },
        inlineFor(type, block.content),
      ),
    ];
  const out: PMNode[] = [];
  block.descendants((n) => {
    if (!n.isTextblock) return true;
    out.push(nodeType(type).create({ tag: 'p' }, inlineFor(type, n.content)));
    return false;
  });
  return out;
}

interface Fix {
  pos: number;
  node: PMNode;
  /** What the block becomes: the same content under another type (the caret stays), or other blocks. */
  to: { type: string; attrs: Record<string, unknown> } | PMNode[];
}

/** What a block in a cell becomes where its table is (`type`: the sentences of an interaction). */
function fixOf(block: PMNode, type: string | null): Fix['to'] | null {
  if (type) {
    if (block.type.name === type) return null;
    if (block.type.name === 'paragraph' && inlineFor(type, block.content).eq(block.content))
      return {
        type,
        attrs: {
          xmlAttrs: xmlAttrsOfParagraph(block),
          tag: block.attrs['implicit'] === true ? 'inline' : 'p',
          wrap: null,
        },
      };
    return asSentences(block, type);
  }
  if (!SENTENCES.has(block.type.name)) return null;
  const paragraph = sentenceToParagraph(block);
  return paragraph.content.eq(block.content)
    ? { type: 'paragraph', attrs: paragraph.attrs }
    : [paragraph];
}

/** The blocks in cells that do not fit where their table is. */
function misfits(doc: PMNode): Fix[] {
  const out: Fix[] = [];
  const walk = (node: PMNode, pos: number, sentence: string | null) => {
    node.forEach((child, offset) => {
      const at = pos + offset;
      if (child.isTextblock || child.isLeaf) return;
      if (CELLS.has(child.type.name)) {
        child.forEach((block, blockOffset) => {
          const to = fixOf(block, sentence);
          if (to) out.push({ pos: at + 1 + blockOffset, node: block, to });
        });
        // The cells of an interaction's table hold sentences only: nothing deeper to look at.
        if (sentence) return;
      }
      walk(child, at + 1, SENTENCE_OF[child.type.name] ?? sentence);
    });
  };
  walk(doc, 0, null);
  return out;
}

/** Puts every cell right; `null` when nothing was off. */
export function fixSentenceTables(tr: Transaction): Transaction | null {
  const found = misfits(tr.doc);
  if (found.length === 0) return null;
  // Back to front, so the positions before stay right.
  for (const f of found.reverse()) {
    if (Array.isArray(f.to)) {
      // A block without text goes; a cell keeps one sentence, empty if need be.
      const alone = tr.doc.resolve(f.pos).parent.childCount === 1;
      const blocks =
        f.to.length || !alone
          ? f.to
          : [nodeType(sentenceTypeAt(tr, f.pos)).create({ tag: 'inline' })];
      tr.replaceWith(f.pos, f.pos + f.node.nodeSize, blocks);
    } else tr.setNodeMarkup(f.pos, nodeType(f.to.type), f.to.attrs);
  }
  return tr;
}

/** The sentence type of the interaction around a position. */
function sentenceTypeAt(tr: Transaction, pos: number): string {
  const $pos = tr.doc.resolve(pos);
  for (let d = $pos.depth; d >= 0; d -= 1) {
    const type = SENTENCE_OF[$pos.node(d).type.name];
    if (type) return type;
  }
  return 'paragraph';
}

export const sentenceTablePlugin = (): Plugin =>
  new Plugin({
    appendTransaction(trs, _old, state) {
      if (!trs.some((t) => t.docChanged)) return null;
      return fixSentenceTables(state.tr);
    },
  });

/** A table among the sentences as a table of the page (the interaction goes, ADR 0070). */
export function tableToPage(table: PMNode, restore: Restore = keepWords): PMNode {
  const map = (node: PMNode): PMNode => {
    if (SENTENCES.has(node.type.name)) return sentenceToParagraph(node, restore);
    if (node.isTextblock || node.isLeaf) return node;
    const kids: PMNode[] = [];
    node.forEach((c) => kids.push(map(c)));
    const attrs = node.type.name === 'table' ? { ...node.attrs, wrap: null } : node.attrs;
    return node.type.create(attrs, Fragment.fromArray(kids), node.marks);
  };
  return map(table);
}
