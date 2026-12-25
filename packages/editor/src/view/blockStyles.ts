import { chainCommands, newlineInCode, wrapIn } from '@tiptap/pm/commands';
import { closeHistory } from '@tiptap/pm/history';
import { keymap } from '@tiptap/pm/keymap';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { type Command, type EditorState, Selection, type Transaction } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { nodeType } from '../page/schemaAccess';
import { canHoldBlock } from '../page/insertRules';
import type { CommandEnv } from './commands';
import { registerCommand, registerPlugin } from './interactions/registry';
import type { CommandResult } from './types';

/**
 * Line breaks, quotations, preformatted text and definition lists (br, blockquote, pre, dl; the
 * HTML content of info§5 and the text modules of XHTML). Shift+Enter breaks a line, as in a word
 * processor. Format > Paragraph style > Quote, Code and Definition list toggle that form for the
 * paragraphs of the selection; Normal text takes it off again. In a definition list Enter moves from a term to its
 * description and on to the next term, and leaves the list on an empty one.
 */

const OK: CommandResult = { ok: true };
const refused: CommandResult = { ok: false, reasonKey: 'editor.page.insert.reason.notHere' };

/** A line break at the cursor. In preformatted text a new line is a new line character. */
const lineBreak: Command = (state, dispatch) => {
  const { $from, $to } = state.selection;
  if (!$from.parent.inlineContent || !$from.sameParent($to)) return false;
  const br = nodeType('hard_break');
  // Where the standard has no `br` (the words of ruby, a text-only answer) nothing happens.
  if (
    $from.parent.type.name !== 'ruby' &&
    $from.parent.canReplaceWith($from.index(), $to.index(), br)
  )
    dispatch?.(state.tr.replaceSelectionWith(br.create(), true).scrollIntoView());
  return true;
};

/** The depth of the closest node of this type around the cursor, or `null`. */
function depthOf(state: EditorState, name: string): number | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d >= 1; d -= 1) if ($from.node(d).type.name === name) return d;
  return null;
}

/** A paragraph after the block at `pos` when nothing follows it on the page to type in. */
function keepRoomAfter(tr: Transaction, pos: number): void {
  const node = tr.doc.nodeAt(pos);
  if (!node) return;
  const after = tr.doc.resolve(pos + node.nodeSize);
  if (after.depth === 0 && !after.nodeAfter) tr.insert(after.pos, nodeType('paragraph').create());
}

/** Takes the content of the quotation around the cursor out of it. */
function unquote(tr: Transaction, state: EditorState): boolean {
  const depth = depthOf(state, 'blockquote');
  if (depth === null) return false;
  const { $from } = state.selection;
  const start = $from.before(depth);
  const quote = $from.node(depth);
  const at = state.selection.from - 1;
  tr.replaceWith(start, start + quote.nodeSize, quote.content);
  tr.setSelection(Selection.near(tr.doc.resolve(at), 1));
  return true;
}

/** The lines of preformatted text as one paragraph with line breaks. */
function paragraphOf(node: PMNode): PMNode {
  const br = nodeType('hard_break');
  const inline = node.textContent
    .split('\n')
    .flatMap((line, i) => [
      ...(i > 0 ? [br.create()] : []),
      ...(line ? [node.type.schema.text(line)] : []),
    ]);
  return nodeType('paragraph').create(null, inline);
}

function uncode(tr: Transaction, state: EditorState): boolean {
  const { $from } = state.selection;
  if ($from.parent.type.name !== 'code_block') return false;
  const start = $from.before();
  tr.replaceWith(start, $from.after(), paragraphOf($from.parent));
  tr.setSelection(Selection.near(tr.doc.resolve(start + 1 + $from.parentOffset), 1));
  return true;
}

/** The definition list around the cursor as paragraphs: its terms and what its descriptions hold. */
function undefine(tr: Transaction, state: EditorState): boolean {
  const depth = depthOf(state, 'definition_list');
  if (depth === null) return false;
  const { $from } = state.selection;
  const list = $from.node(depth);
  const start = $from.before(depth);
  const blocks: PMNode[] = [];
  let caret = start + 1;
  list.forEach((item, offset) => {
    if (start + 1 + offset <= state.selection.from)
      caret = start + 1 + blocks.reduce((size, b) => size + b.nodeSize, 0);
    if (item.type.name === 'definition_term')
      blocks.push(nodeType('paragraph').create(null, item.content));
    else
      item.forEach((block) => {
        // An empty description goes; the words of the others stay.
        if (block.type.name !== 'paragraph') blocks.push(block);
        else if (block.content.size > 0)
          blocks.push(
            nodeType('paragraph').create({ ...block.attrs, implicit: false }, block.content),
          );
      });
  });
  if (blocks.length === 0) blocks.push(nodeType('paragraph').create());
  tr.replaceWith(start, start + list.nodeSize, blocks);
  tr.setSelection(Selection.near(tr.doc.resolve(Math.min(caret, tr.doc.content.size)), 1));
  return true;
}

/**
 * The paragraphs of the selection as a definition list, term and description in turn. One
 * paragraph becomes the term and the cursor goes into its empty description.
 */
function toggleDefinitionList(view: EditorView, env: CommandEnv): CommandResult {
  const { state } = view;
  const tr = state.tr;
  if (undefine(tr, state)) {
    view.dispatch(closeHistory(tr).scrollIntoView());
    env.callbacks.announce(env.t('editor.page.cmd.paragraph'));
    return OK;
  }
  const { $from, $to } = state.selection;
  const range = $from.blockRange($to);
  if (!range || !canHoldBlock($from, range.depth, 'dl')) return refused;
  const term = nodeType('definition_term');
  const description = nodeType('definition_description');
  const paragraph = nodeType('paragraph');
  const items: PMNode[] = [];
  for (let i = range.startIndex; i < range.endIndex; i += 1) {
    const block = range.parent.child(i);
    if (block.type.name !== 'paragraph' && block.type.name !== 'heading') return refused;
    if ((i - range.startIndex) % 2 === 0) {
      if (!term.validContent(block.content)) return refused;
      items.push(term.create(null, block.content));
    } else items.push(description.create(null, paragraph.create(null, block.content)));
  }
  if (items.length % 2 === 1) items.push(description.create(null, paragraph.create()));
  const list = nodeType('definition_list').create(null, items);
  if (!range.parent.canReplaceWith(range.startIndex, range.endIndex, list.type)) return refused;
  tr.replaceWith(range.start, range.end, list);
  keepRoomAfter(tr, range.start);
  const first = items[0];
  const size = first?.content.size ?? 0;
  // Into the term when there is nothing in it yet, otherwise on to the last description.
  const caret =
    items.length === 2 && size === 0 ? range.start + 2 : range.start + list.nodeSize - 2;
  tr.setSelection(Selection.near(tr.doc.resolve(caret), -1));
  view.dispatch(closeHistory(tr).scrollIntoView());
  env.callbacks.announce(env.t('editor.page.cmd.definitionList'));
  return OK;
}

/** The figure around the cursor without its frame: its blocks and the words of its caption. */
function unfigure(tr: Transaction, state: EditorState): boolean {
  const depth = depthOf(state, 'figure');
  if (depth === null) return false;
  const { $from } = state.selection;
  const figure = $from.node(depth);
  const start = $from.before(depth);
  const blocks: PMNode[] = [];
  figure.forEach((child) => {
    if (child.type.name !== 'figcaption') blocks.push(child);
    else
      child.forEach((block) => {
        if (block.type.name !== 'paragraph') blocks.push(block);
        else if (block.content.size > 0)
          blocks.push(
            nodeType('paragraph').create({ ...block.attrs, implicit: false }, block.content),
          );
      });
  });
  tr.replaceWith(start, start + figure.nodeSize, blocks);
  tr.setSelection(Selection.near(tr.doc.resolve(state.selection.from - 1), 1));
  return true;
}

/**
 * Insert > Figure with caption: the block at the cursor (or the selected blocks) becomes a figure
 * with an empty caption to type in. In a figure it goes to the caption.
 */
function insertFigure(view: EditorView, env: CommandEnv): CommandResult {
  const { state } = view;
  const tr = state.tr;
  const caption = nodeType('figcaption');
  const empty = () => caption.create(null, nodeType('paragraph').create({ implicit: true }));
  const inside = depthOf(state, 'figure');
  let at: number;
  if (inside !== null) {
    const { $from } = state.selection;
    const figure = $from.node(inside);
    const end = $from.end(inside);
    let found = end;
    let missing = true;
    for (let i = 0, offset = $from.start(inside); i < figure.childCount; i += 1) {
      if (figure.child(i).type === caption) {
        found = offset;
        missing = false;
      }
      offset += figure.child(i).nodeSize;
    }
    if (missing) tr.insert(end, empty());
    at = found + 2;
  } else {
    const { $from, $to } = state.selection;
    const range = $from.blockRange($to);
    if (!range || !canHoldBlock($from, range.depth, 'figure')) return refused;
    const blocks: PMNode[] = [];
    for (let i = range.startIndex; i < range.endIndex; i += 1) {
      const block = range.parent.child(i);
      blocks.push(
        block.type.name === 'paragraph'
          ? block.type.create({ ...block.attrs, implicit: false }, block.content)
          : block,
      );
    }
    const content = Fragment.from([...blocks, empty()]);
    const figure = nodeType('figure');
    if (!figure.validContent(content)) return refused;
    if (!range.parent.canReplaceWith(range.startIndex, range.endIndex, figure)) return refused;
    const made = figure.create(null, content);
    tr.replaceWith(range.start, range.end, made);
    keepRoomAfter(tr, range.start);
    // Into an empty paragraph first (for the picture), otherwise on to the caption.
    const first = blocks[0];
    const blank = blocks.length === 1 && first?.isTextblock === true && first.content.size === 0;
    at = blank ? range.start + 2 : range.start + made.nodeSize - 3;
  }
  tr.setSelection(Selection.near(tr.doc.resolve(at), 1));
  view.dispatch(closeHistory(tr).scrollIntoView());
  env.callbacks.announce(env.t('editor.page.cmd.figure'));
  return OK;
}

/** Enter at the end of a caption goes on after the figure. */
const leaveCaption: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  const depth = $from.depth - 1;
  if (!empty || depth < 1 || $from.node(depth).type.name !== 'figcaption') return false;
  if ($from.parentOffset !== $from.parent.content.size) return false;
  if ($from.index(depth) !== $from.node(depth).childCount - 1) return false;
  // A caption before its picture: Enter goes on as usual.
  if ($from.index(depth - 1) !== $from.node(depth - 1).childCount - 1) return false;
  const after = $from.after(depth - 1);
  const tr = state.tr;
  const next = tr.doc.resolve(after).nodeAfter;
  if (!next?.isTextblock || next.content.size > 0) tr.insert(after, nodeType('paragraph').create());
  dispatch?.(tr.setSelection(Selection.near(tr.doc.resolve(after + 1), 1)).scrollIntoView());
  return true;
};

/**
 * Normal text: a code block, definition list, figure or quotation around the cursor goes, its words stay.
 * Returns whether something was changed.
 */
export function plainBlock(view: EditorView): boolean {
  const tr = view.state.tr;
  const done =
    uncode(tr, view.state) ||
    undefine(tr, view.state) ||
    unfigure(tr, view.state) ||
    unquote(tr, view.state);
  if (done) view.dispatch(closeHistory(tr).scrollIntoView());
  return done;
}

function toggleQuote(view: EditorView, env: CommandEnv): CommandResult {
  const { state } = view;
  const tr = state.tr;
  if (unquote(tr, state)) {
    view.dispatch(closeHistory(tr).scrollIntoView());
    env.callbacks.announce(env.t('editor.page.cmd.paragraph'));
    return OK;
  }
  const { $from, $to } = state.selection;
  const range = $from.blockRange($to);
  if (!range || !canHoldBlock($from, range.depth, 'blockquote')) return refused;
  const wrapped: Transaction[] = [];
  wrapIn(nodeType('blockquote'))(state, (t) => {
    wrapped.push(t);
  });
  const made = wrapped[0];
  if (!made) return refused;
  // A quotation holds blocks: a paragraph that was written as bare text gets its `p`.
  made.doc.nodesBetween(made.selection.from, made.selection.to, (node, pos) => {
    if (node.type.name === 'paragraph' && node.attrs['implicit'] === true)
      made.setNodeMarkup(pos, undefined, { ...node.attrs, implicit: false });
    return !node.isTextblock;
  });
  const quote = made.selection.$from;
  for (let d = quote.depth; d >= 1; d -= 1)
    if (quote.node(d).type.name === 'blockquote') {
      keepRoomAfter(made, quote.before(d));
      break;
    }
  view.dispatch(closeHistory(made).scrollIntoView());
  env.callbacks.announce(env.t('editor.page.cmd.quote'));
  return OK;
}

function toggleCode(view: EditorView, env: CommandEnv): CommandResult {
  const { state } = view;
  const tr = state.tr;
  if (uncode(tr, state)) {
    view.dispatch(closeHistory(tr).scrollIntoView());
    env.callbacks.announce(env.t('editor.page.cmd.paragraph'));
    return OK;
  }
  const { $from, $to } = state.selection;
  const range = $from.blockRange($to);
  if (!range || !canHoldBlock($from, range.depth, 'pre')) return refused;
  const lines: string[] = [];
  for (let i = range.startIndex; i < range.endIndex; i += 1) {
    const block = range.parent.child(i);
    if (block.type.name !== 'paragraph' && block.type.name !== 'heading') return refused;
    const parts: string[] = [];
    for (const inline of block.content.content) {
      // A picture, equation or answer box cannot stand in preformatted text of this editor.
      if (!inline.isText && inline.type.name !== 'hard_break') return refused;
      parts.push(inline.isText ? (inline.text ?? '') : '\n');
    }
    lines.push(parts.join(''));
  }
  const text = lines.join('\n');
  const code = nodeType('code_block').create(null, text ? state.schema.text(text) : null);
  if (!range.parent.canReplaceWith(range.startIndex, range.endIndex, code.type)) return refused;
  tr.replaceWith(range.start, range.end, code);
  keepRoomAfter(tr, range.start);
  tr.setSelection(Selection.near(tr.doc.resolve(range.start + code.nodeSize - 1), -1));
  view.dispatch(closeHistory(tr).scrollIntoView());
  env.callbacks.announce(env.t('editor.page.cmd.code'));
  return OK;
}

/** Takes the empty term or description at the cursor away and goes on after the list. */
function leaveList(state: EditorState, depth: number): Transaction {
  const { $from } = state.selection;
  const list = $from.node(depth - 1);
  const listStart = $from.before(depth - 1);
  const tr = state.tr;
  let at: number;
  if (list.childCount === 1) {
    tr.delete(listStart, listStart + list.nodeSize);
    at = listStart;
  } else {
    tr.delete($from.before(depth), $from.after(depth));
    at = tr.mapping.map(listStart + list.nodeSize);
  }
  tr.insert(at, nodeType('paragraph').create());
  return tr.setSelection(Selection.near(tr.doc.resolve(at + 1), 1)).scrollIntoView();
}

const enterInDefinitionList: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  if (!empty) return false;
  if ($from.parent.type.name === 'definition_term') {
    const depth = $from.depth;
    const list = $from.node(depth - 1);
    const next = $from.index(depth - 1) + 1;
    if ($from.parent.content.size === 0 && next === list.childCount) {
      dispatch?.(leaveList(state, depth));
      return true;
    }
    const tr = state.tr;
    const after = $from.after();
    if (next === list.childCount || list.child(next).type.name !== 'definition_description')
      tr.insert(
        after,
        nodeType('definition_description').create(null, nodeType('paragraph').create()),
      );
    dispatch?.(tr.setSelection(Selection.near(tr.doc.resolve(after + 1), 1)).scrollIntoView());
    return true;
  }
  const depth = $from.depth - 1;
  if (depth < 1 || $from.node(depth).type.name !== 'definition_description') return false;
  const description = $from.node(depth);
  if ($from.parentOffset !== $from.parent.content.size) return false;
  if ($from.index(depth) !== description.childCount - 1) return false;
  const list = $from.node(depth - 1);
  const last = $from.index(depth - 1) === list.childCount - 1;
  if (description.childCount === 1 && $from.parent.content.size === 0) {
    if (!last) return false;
    dispatch?.(leaveList(state, depth));
    return true;
  }
  const tr = state.tr;
  const after = $from.after(depth);
  // An empty last line of a longer description makes way for the next term.
  if ($from.parent.content.size === 0) tr.delete($from.before(), $from.after());
  const at = tr.mapping.map(after);
  tr.insert(at, nodeType('definition_term').create());
  dispatch?.(tr.setSelection(Selection.near(tr.doc.resolve(at + 1), 1)).scrollIntoView());
  return true;
};

const breakLine: Command = chainCommands(newlineInCode, lineBreak);

registerCommand('insert.lineBreak', (view) => {
  breakLine(view.state, (tr) => {
    view.dispatch(tr);
  });
  return OK;
});
registerCommand('insert.figure', insertFigure);
registerCommand('style.definitionList', toggleDefinitionList);
registerCommand('style.quote', toggleQuote);
registerCommand('style.code', toggleCode);

registerPlugin(() =>
  keymap({
    'Shift-Enter': breakLine,
    Enter: chainCommands(leaveCaption, enterInDefinitionList),
  }),
);
