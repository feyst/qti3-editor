import { closeHistory } from '@tiptap/pm/history';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Selection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { CellSelection } from './cellSelection';
import { gridOf } from './tableGrid';
import { tableHere, type RowAt } from './tableEdit';

/** The table as a list of cells on a grid, to change and write back in one step (rows, columns, header, paste). */
/** A cell with the place it covers; the rows and columns of a model are indexes into `rows`. */
export interface Entry {
  node: PMNode;
  row: number;
  column: number;
  colspan: number;
  rowspan: number;
}
export interface RowInfo {
  readonly node: PMNode;
  readonly section: number;
}
export interface Model {
  readonly table: PMNode;
  readonly tablePos: number;
  readonly sections: PMNode[];
  rows: RowInfo[];
  entries: Entry[];
  width: number;
}

export function modelOf(table: PMNode, tablePos: number): Model {
  const grid = gridOf(table, tablePos);
  const sectionPositions = [...new Set(grid.rows.map((r) => r.sectionPos))];
  const sections = sectionPositions.map((p) => {
    const r = grid.rows.find((x) => x.sectionPos === p);
    return (r as RowAt).section;
  });
  return {
    table,
    tablePos,
    sections,
    rows: grid.rows.map((r) => ({ node: r.node, section: sectionPositions.indexOf(r.sectionPos) })),
    entries: grid.cells.map((c) => ({
      node: c.node,
      row: c.row,
      column: c.column,
      colspan: c.colspan,
      rowspan: c.rowspan,
    })),
    width: grid.width,
  };
}

export const coverAt = (m: Model, row: number, column: number): Entry | undefined =>
  m.entries.find(
    (e) =>
      e.row <= row &&
      row < e.row + e.rowspan &&
      e.column <= column &&
      column < e.column + e.colspan,
  );

/** Rows without a cell of their own are removed; the cells that cover them get a row less. */
export function dropEmptyRows(m: Model): void {
  for (;;) {
    const empty = m.rows.findIndex((_, r) => !m.entries.some((e) => e.row === r));
    if (empty < 0) return;
    for (const e of m.entries) {
      if (e.row < empty && e.row + e.rowspan > empty) e.rowspan -= 1;
      else if (e.row > empty) e.row -= 1;
    }
    m.rows.splice(empty, 1);
  }
}

/** The new table node and the position of the cell that is `focus`. */
export function emit(
  m: Model,
  focus: Entry | undefined,
): { table: PMNode; cursor: number; cellPos: (e: Entry) => number | undefined } {
  const made = new Map<Entry, PMNode>();
  const cellOf = (e: Entry): PMNode => {
    const node = e.node.type.create(
      {
        ...e.node.attrs,
        colspan: e.colspan > 1 ? String(e.colspan) : null,
        rowspan: e.rowspan > 1 ? String(e.rowspan) : null,
      },
      e.node.content,
    );
    made.set(e, node);
    return node;
  };
  const rowNodes = m.rows.map((info, r) =>
    info.node.type.create(
      info.node.attrs,
      m.entries
        .filter((e) => e.row === r)
        .sort((a, b) => a.column - b.column)
        .map(cellOf),
    ),
  );
  const sectionNodes = m.sections.map((sec, si) => {
    const kids = rowNodes.filter((_, r) => m.rows[r]?.section === si);
    return kids.length > 0 ? sec.type.create(sec.attrs, kids) : null;
  });
  const children: PMNode[] = [];
  m.table.forEach((child) => {
    if (!['table_head', 'table_body', 'table_foot'].includes(child.type.name)) children.push(child);
  });
  for (const node of sectionNodes) if (node) children.push(node);
  const table = m.table.type.create(m.table.attrs, children);
  const target = focus ? made.get(focus) : undefined;
  let cursor = m.tablePos;
  if (target)
    table.descendants((n, pos) => {
      if (n === target) cursor = m.tablePos + 1 + pos + 2;
      return n !== target;
    });
  const cellPos = (e: Entry): number | undefined => {
    const node = made.get(e);
    let found: number | undefined;
    if (node)
      table.descendants((n, pos) => {
        if (n === node) found = m.tablePos + 1 + pos;
        return found === undefined;
      });
    return found;
  };
  return { table, cursor, cellPos };
}

export function commit(
  view: EditorView,
  m: Model,
  focus: Entry | undefined,
  /** Select the cells from the first to the second entry afterwards, as a cell selection. */
  range?: readonly [Entry, Entry],
): void {
  const { table, cursor, cellPos } = emit(m, focus);
  const tr = view.state.tr.replaceWith(m.tablePos, m.tablePos + m.table.nodeSize, table);
  const from = range ? cellPos(range[0]) : undefined;
  const to = range ? cellPos(range[1]) : undefined;
  if (from !== undefined && to !== undefined)
    tr.setSelection(CellSelection.fromPositions(tr.doc, from, to));
  else tr.setSelection(Selection.near(tr.doc.resolve(Math.min(cursor, tr.doc.content.size)), 1));
  view.dispatch(closeHistory(tr).scrollIntoView());
}

export function cursorEntry(
  m: Model,
  view: EditorView,
): { entry: Entry; cursorPos: number } | null {
  const here = tableHere(view.state);
  if (!here?.cell) return null;
  const grid = gridOf(here.table, here.pos);
  const g = grid.cells.find((c) => c.pos === here.cell?.pos);
  const entry = g ? m.entries.find((e) => e.row === g.row && e.column === g.column) : undefined;
  return entry ? { entry, cursorPos: here.cell.pos } : null;
}
