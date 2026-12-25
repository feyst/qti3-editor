import { allowsChild } from '@qti3-editor/qti-model';
import { closeHistory } from '@tiptap/pm/history';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, TextSelection, type EditorState } from '@tiptap/pm/state';
import { elementNameOf } from '../page/sharedAttributes';
import { nodeType } from '../page/schemaAccess';
import { counted } from './countText';
import { registerCommand, registerPlugin } from './interactions/registry';
import { WORDS } from './interactions/gapMatch';
import { fixSentenceTables, sentenceTablePlugin } from './interactions/sentenceTable';
import type { CommandResult } from './types';

/**
 * Insert › Table… (`table`, `caption`, `thead`, `tbody`, `tr`, `th`, `td`; info§5.142, §5.143, §5.140.2): a grid of
 * empty cells after the block the cursor is in. The first row can be a header row (`th scope="col"`,
 * what a screen reader reads as the column names), and a caption names the table. One undo step.
 */

export const BORDERED = 'qti-bordered';
export const TABLE_MAX_ROWS = 30;
export const TABLE_MAX_COLUMNS = 12;

const OK: CommandResult = { ok: true };
const refused = (reasonKey: string): CommandResult => ({ ok: false, reasonKey });

/** Where a table can go: after the block the cursor is in, at the nearest level that takes `table`. */
export function tablePlace(state: EditorState): number | null {
  const { $from } = state.selection;
  // A whole block of the body selected (a question, feedback): the table goes after it.
  if (state.selection instanceof NodeSelection && $from.depth === 0) {
    const index = $from.index(0) + 1;
    return state.doc.canReplaceWith(index, index, nodeType('table')) ? state.selection.to : null;
  }
  for (let d = $from.depth - 1; d >= 0; d -= 1) {
    const node = $from.node(d);
    const container =
      d === 0 ? 'qti-item-body' : elementNameOf({ type: node.type, attrs: node.attrs });
    if (container === undefined) continue;
    // A caption is not flow content: the table goes after the figure, not between its parts.
    if ($from.node(d + 1).type.name === 'figcaption') continue;
    // A table among the sentences of a gap match or hottext holds no table (ADR 0070): the new one
    // goes after it.
    if (isCellOfInteraction($from, d)) continue;
    // A word of a gap match is no sentence: from the word bank the table goes after the question.
    if (WORD_PARTS.has($from.node(d + 1).type.name)) continue;
    // The XSD and the page both have to take it there; a table that the question cannot take where
    // the cursor is would split it in two.
    const index = $from.index(d) + 1;
    if (allowsChild(container, 'table') && node.canReplaceWith(index, index, nodeType('table')))
      return $from.after(d + 1);
  }
  return null;
}

export function tableCheck(state: EditorState): CommandResult {
  return tablePlace(state) === null ? refused('editor.page.cmd.table.notHere') : OK;
}

const clamp = (value: unknown, max: number, fallback: number): number => {
  const n = typeof value === 'number' ? Math.floor(value) : fallback;
  return Math.min(Math.max(n, 1), max);
};

/** The table node: `rows` rows of `columns` cells; with `header` the first row is a `thead`. */
export function buildTable(
  rows: number,
  columns: number,
  header: boolean,
  caption: string,
  borders = true,
): PMNode {
  // Visible lines in the editor and in every player: `qti-bordered` (vocab§1.1.6.2) on the table and,
  // since a border is not inherited, on every cell.
  const bordered = { classes: borders ? [BORDERED] : [] };
  const cell = (type: 'table_cell' | 'table_header') =>
    nodeType(type).create(
      type === 'table_header' ? { ...bordered, scope: 'col' } : bordered,
      nodeType('paragraph').create(),
    );
  const row = (type: 'table_cell' | 'table_header') =>
    nodeType('table_row').create(
      null,
      Array.from({ length: columns }, () => cell(type)),
    );
  const parts: PMNode[] = [];
  const text = caption.trim();
  if (text !== '')
    parts.push(
      nodeType('table_caption').create(
        null,
        nodeType('paragraph').create({ implicit: true }, nodeType('paragraph').schema.text(text)),
      ),
    );
  const bodyRows = header ? rows - 1 : rows;
  if (header) parts.push(nodeType('table_head').create(null, [row('table_header')]));
  parts.push(
    nodeType('table_body').create(
      null,
      Array.from({ length: Math.max(bodyRows, 1) }, () => row('table_cell')),
    ),
  );
  return nodeType('table').create(bordered, parts);
}

function isCellOfInteraction($from: EditorState['selection']['$from'], depth: number): boolean {
  const name = $from.node(depth).type.name;
  if (name !== 'table_cell' && name !== 'table_header') return false;
  for (let d = depth - 1; d >= 0; d -= 1)
    if (INTERACTIONS.has($from.node(d).type.name)) return true;
  return false;
}
const INTERACTIONS = new Set(['gap_match_interaction', 'hottext_interaction']);
const WORD_PARTS = new Set<string>(WORDS);

registerPlugin(() => sentenceTablePlugin());

registerCommand('insert.table', (view, env, args) => {
  let at = tablePlace(view.state);
  if (at === null) {
    env.callbacks.status(env.t('editor.page.cmd.table.notHere'));
    return refused('editor.page.cmd.table.notHere');
  }
  if (typeof args['rows'] !== 'number' || typeof args['columns'] !== 'number') {
    env.callbacks.requestDialog({ kind: 'table' });
    return OK;
  }
  const header = args['header'] === true;
  const rows = clamp(args['rows'], TABLE_MAX_ROWS, 3);
  const columns = clamp(args['columns'], TABLE_MAX_COLUMNS, 3);
  const caption = typeof args['caption'] === 'string' ? args['caption'] : '';
  // With only a header row, a body row is still added: a table body needs one.
  const table = buildTable(
    header ? Math.max(rows, 2) : rows,
    columns,
    header,
    caption,
    args['bordered'] !== false,
  );
  const tr = view.state.tr;
  // With the cursor inside a paragraph the paragraph splits there and the table goes between, as in
  // Word. The id stays with the first half.
  const { selection } = view.state;
  const { $from } = selection;
  if (
    selection instanceof TextSelection &&
    selection.empty &&
    $from.parent.type.name === 'paragraph' &&
    $from.parentOffset > 0 &&
    $from.parentOffset < $from.parent.content.size &&
    at === $from.after()
  ) {
    tr.split($from.pos);
    at = $from.pos + 1;
    tr.setNodeMarkup(at, undefined, { ...$from.parent.attrs, id: null });
  }
  tr.insert(at, Fragment.from(table));
  // The cursor goes to the first cell (the caption is typed in the dialog already).
  let first = at + 1;
  table.descendants((node, pos) => {
    if (first !== at + 1) return false;
    if (node.type.name === 'table_header' || node.type.name === 'table_cell')
      first = at + 1 + pos + 1;
    return first === at + 1;
  });
  tr.setSelection(TextSelection.near(tr.doc.resolve(first), 1));
  // Among the sentences of a gap match or hottext the cells hold sentences from the start.
  fixSentenceTables(tr);
  view.dispatch(closeHistory(tr).scrollIntoView());
  env.callbacks.announce(
    env.t('editor.page.cmd.table.inserted', {
      rows: counted(env, 'rows', rows),
      columns: counted(env, 'columns', columns),
    }),
  );
  return OK;
});
