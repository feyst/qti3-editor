import { closeHistory } from '@tiptap/pm/history';
import { type Node as PMNode } from '@tiptap/pm/model';
import { Selection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { nodeType } from '../page/schemaAccess';
import { BORDERED } from './table';
import { registerCommand } from './interactions/registry';
import type { CommandResult } from './types';

/**
 * Changing a table that is on the page (`table`, `caption`, `thead`, `tbody`, `tr`, `th`, `td`;
 * info§5.142, §5.141, §5.140.2): a row or column above, below, left or right of the cursor, delete a row, a column or
 * the whole table, the header row on or off, the caption, and the `scope` of a header cell.
 * One undo step each. A table with merged cells (`colspan` or `rowspan` above 1, from a paste) keeps
 * its rows and columns as they are: the commands say so instead of guessing the grid.
 */

const OK: CommandResult = { ok: true };
export const refused = (reasonKey: string): CommandResult => ({ ok: false, reasonKey });

export const TABLE_SCOPES = ['col', 'row', 'colgroup', 'rowgroup'] as const;
export type TableScope = (typeof TABLE_SCOPES)[number];

export const isCell = (node: PMNode): boolean =>
  node.type.name === 'table_cell' || node.type.name === 'table_header';

export interface TableHere {
  readonly table: PMNode;
  /** Position before the table. */
  readonly pos: number;
  /** The cell the cursor is in, with its place; null when the cursor is in the caption or the table is selected. */
  readonly cell: {
    readonly node: PMNode;
    readonly pos: number;
    /** Index of the row in the whole table (`thead` rows first) and of the cell in its row. */
    readonly row: number;
    readonly column: number;
  } | null;
}

export interface RowAt {
  readonly node: PMNode;
  readonly pos: number;
  readonly section: PMNode;
  readonly sectionPos: number;
}

export function rowsOf(table: PMNode, tablePos: number): RowAt[] {
  const rows: RowAt[] = [];
  table.forEach((section, offset) => {
    if (!['table_head', 'table_body', 'table_foot'].includes(section.type.name)) return;
    const sectionPos = tablePos + 1 + offset;
    section.forEach((row, rowOffset) => {
      rows.push({ node: row, pos: sectionPos + 1 + rowOffset, section, sectionPos });
    });
  });
  return rows;
}

/** The table the selection is in (the innermost one) and, if it is in one, the cell. */
export function tableHere(state: EditorState): TableHere | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d >= 0; d -= 1) {
    const node = $from.node(d);
    if (node.type.name !== 'table') continue;
    const pos = d === 0 ? 0 : $from.before(d);
    let cell: TableHere['cell'] = null;
    for (let c = $from.depth; c > d; c -= 1) {
      if (!isCell($from.node(c))) continue;
      const cellPos = $from.before(c);
      const rows = rowsOf(node, pos);
      const row = rows.findIndex((r) => r.pos === $from.before(c - 1));
      if (row >= 0) cell = { node: $from.node(c), pos: cellPos, row, column: $from.index(c - 1) };
      break;
    }
    return { table: node, pos, cell };
  }
  // A selected table (NodeSelection) is a table too.
  const selected = (state.selection as { node?: PMNode }).node;
  if (selected?.type.name === 'table')
    return { table: selected, pos: state.selection.from, cell: null };
  return null;
}

export const columnCount = (table: PMNode): number => {
  let n = 0;
  table.descendants((node) => {
    if (node.type.name === 'table_row') n = Math.max(n, node.childCount);
    return node.type.name !== 'table_row';
  });
  return n;
};

/** True when the table has a header row (`thead`). */
export const hasHeaderRow = (table: PMNode): boolean => {
  let found = false;
  table.forEach((child) => {
    if (child.type.name === 'table_head') found = true;
  });
  return found;
};

/** True when the table has a footer row (`tfoot`). */
export const hasFooterRow = (table: PMNode): boolean =>
  table.content.content.some((child) => child.type.name === 'table_foot');

export const captionOf = (table: PMNode): string => {
  const first = table.firstChild;
  return first?.type.name === 'table_caption' ? first.textContent : '';
};

/** A caption of plain text only: no formatting, no block content (info§5.25 allows more than text). */
export const captionIsPlain = (table: PMNode): boolean => {
  const first = table.firstChild;
  if (first?.type.name !== 'table_caption') return true;
  // One paragraph of unmarked text (also none): what Properties can write back without losing anything.
  if (first.childCount !== 1) return false;
  let plain = first.firstChild?.type.name === 'paragraph';
  first.firstChild?.forEach((n) => {
    if (!n.isText || n.marks.length > 0) plain = false;
  });
  return plain;
};

export type TableEditId =
  | 'table.delete'
  | 'table.setHeader'
  | 'table.setCaption'
  | 'table.setScope'
  | 'table.setBorders'
  | 'table.selectTable'
  | 'table.selectCell'
  | 'table.selectRow'
  | 'table.selectColumn';

/** Does the table have visible lines: `qti-bordered` on the table itself (vocab§1.1.6.2)? */
export const hasBorders = (table: PMNode): boolean =>
  ((table.attrs['classes'] as string[] | undefined) ?? []).includes(BORDERED);

/** Why a command cannot run now, or OK. */
export function tableEditCheck(state: EditorState, id: TableEditId): CommandResult {
  const here = tableHere(state);
  if (!here) return refused('editor.page.cmd.table.notIn');
  if (id === 'table.delete' || id === 'table.setCaption' || id === 'table.setBorders') return OK;
  if (id.startsWith('table.select'))
    return here.cell ? OK : refused('editor.page.cmd.table.notInCell');
  return here.cell?.node.type.name === 'table_header'
    ? OK
    : refused('editor.page.cmd.table.notHeaderCell');
}

export const emptyLike = (cell: PMNode): PMNode =>
  cell.type.createAndFill({
    ...cell.attrs,
    colspan: null,
    rowspan: null,
    id: null,
    pasteNote: null,
  }) ?? cell;

export function finish(tr: Transaction, near: number, dispatch: (tr: Transaction) => void): void {
  tr.setSelection(Selection.near(tr.doc.resolve(Math.min(near, tr.doc.content.size)), 1));
  dispatch(closeHistory(tr).scrollIntoView());
}

export function text(args: Record<string, unknown>, key: string): string {
  const v = args[key];
  return typeof v === 'string' ? v : '';
}

/** Offset of cell `index` inside its row, before it. */
export function cellOffset(row: PMNode, index: number): number {
  let offset = 0;
  for (let i = 0; i < index && i < row.childCount; i += 1) offset += row.child(i).nodeSize;
  return offset;
}

registerCommand('table.delete', (view, env) => {
  const here = tableHere(view.state);
  if (!here) return fail(env, refused('editor.page.cmd.table.notIn'));
  const tr = view.state.tr.delete(here.pos, here.pos + here.table.nodeSize);
  finish(tr, here.pos, (t) => {
    view.dispatch(t);
  });
  env.callbacks.announce(env.t('editor.page.cmd.table.deleted'));
  return OK;
});

registerCommand('table.setCaption', (view, env, args) => {
  const here = tableHere(view.state);
  if (!here) return fail(env, refused('editor.page.cmd.table.notIn'));
  if (!captionIsPlain(here.table)) return fail(env, refused('editor.page.cmd.table.captionRich'));
  const words = text(args, 'text').trim();
  const first = here.table.firstChild;
  const caption0 = first?.type.name === 'table_caption' ? first : null;
  const tr = view.state.tr;
  const start = here.pos + 1;
  if (words === '') {
    if (!caption0) return OK;
    tr.delete(start, start + caption0.nodeSize);
  } else {
    // The paragraph keeps its form: a caption read as bare text stays bare, a new one is bare (ADR 0068).
    const caption = nodeType('table_caption').create(
      caption0?.attrs ?? null,
      nodeType('paragraph').create(
        caption0?.firstChild ? caption0.firstChild.attrs : { implicit: true },
        view.state.schema.text(words),
      ),
    );
    if (caption0) tr.replaceWith(start, start + caption0.nodeSize, caption);
    else tr.insert(start, caption);
  }
  // The caret stays where it was in the table; a caption typed in Properties does not take the focus.
  const mapped = tr.mapping.map(view.state.selection.from);
  tr.setSelection(Selection.near(tr.doc.resolve(Math.min(mapped, tr.doc.content.size)), 1));
  view.dispatch(closeHistory(tr));
  env.callbacks.announce(
    env.t(words === '' ? 'editor.page.cmd.table.captionOff' : 'editor.page.cmd.table.captionOn'),
  );
  return OK;
});

/** Lines on or off: `qti-bordered` on the table and on each of its own cells (not those of a nested table). */
registerCommand('table.setBorders', (view, env, args) => {
  const here = tableHere(view.state);
  if (!here) return fail(env, refused('editor.page.cmd.table.notIn'));
  const on = args['on'] !== false;
  const tr = view.state.tr;
  const withClass = (node: PMNode, pos: number) => {
    const have = ((node.attrs['classes'] as string[] | undefined) ?? []).filter(
      (c) => c !== BORDERED,
    );
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, classes: on ? [...have, BORDERED] : have });
  };
  withClass(here.table, here.pos);
  here.table.descendants((node, offset) => {
    if (node.type.name === 'table') return false;
    if (node.type.name === 'table_cell' || node.type.name === 'table_header')
      withClass(node, here.pos + 1 + offset);
    return true;
  });
  view.dispatch(closeHistory(tr));
  env.callbacks.announce(
    env.t(on ? 'editor.page.cmd.table.bordersOn' : 'editor.page.cmd.table.bordersOff'),
  );
  return OK;
});

registerCommand('table.setScope', (view, env, args) => {
  const check = tableEditCheck(view.state, 'table.setScope');
  if (!check.ok) return fail(env, check);
  const here = tableHere(view.state);
  if (!here?.cell) return refused('editor.page.cmd.table.notHeaderCell');
  const value = text(args, 'scope');
  const scope = (TABLE_SCOPES as readonly string[]).includes(value) ? value : null;
  view.dispatch(
    closeHistory(
      view.state.tr.setNodeMarkup(here.cell.pos, undefined, { ...here.cell.node.attrs, scope }),
    ),
  );
  env.callbacks.announce(env.t('editor.page.cmd.table.scopeSet', { scope: scope ?? '-' }));
  return OK;
});

export function fail(
  env: { callbacks: { status(t: string): void }; t(key: string): string },
  result: CommandResult,
): CommandResult {
  if (!result.ok) env.callbacks.status(env.t(result.reasonKey));
  return result;
}
