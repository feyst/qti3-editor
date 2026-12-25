import { closeHistory } from '@tiptap/pm/history';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { Selection, type EditorState } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import type { CommandEnv } from './commands';
import { clearSelectedCells, isCellSelection } from './cellSelection';
import { commit, coverAt, cursorEntry, dropEmptyRows, modelOf, type Entry } from './tableModel';
import { gridOf, spanNumber, type Grid, type GridCell } from './tableGrid';
import { nodeType } from '../page/schemaAccess';
import {
  cellOffset,
  emptyLike,
  text,
  fail,
  refused,
  tableEditCheck,
  tableHere,
  type TableEditId,
} from './tableEdit';
import { counted } from './countText';
import { isRtlAt } from './direction';
import { registerCommand } from './interactions/registry';
import type { CommandResult } from './types';

/**
 * Merging and splitting cells (`td`/`th` `colspan` and `rowspan`), the header column (`th scope="row"`)
 * and the column groups (`colgroup`, `col` and their `span`); info§5.140.5, §5.140.6, §5.31.1, §5.32.1; ADR 0066.
 *
 * A cell is merged with the cell to its right or below it, or its spans are set directly; a split
 * gives every covered place its own empty cell again. The page keeps no cell selection, so the
 * merge works from the cell the cursor is in. A span never crosses `thead`, `tbody` or `tfoot`.
 * `col` has no width attribute in the standard (only `span`), so no column width is offered.
 */

const OK: CommandResult = { ok: true };

export type TableSpanId =
  | 'table.merge'
  | 'table.clearCells'
  | 'table.setHeader'
  | 'table.setFooter'
  | 'table.insertRow'
  | 'table.insertColumn'
  | 'table.deleteRow'
  | 'table.deleteColumn'
  | 'table.setSpan'
  | 'table.mergeRight'
  | 'table.mergeBelow'
  | 'table.split'
  | 'table.setHeaderColumn'
  | 'table.setColgroups';

export const TABLE_SPAN_IDS: readonly string[] = [
  'table.merge',
  'table.clearCells',
  'table.setHeader',
  'table.setFooter',
  'table.insertRow',
  'table.insertColumn',
  'table.deleteRow',
  'table.deleteColumn',
  'table.setSpan',
  'table.mergeRight',
  'table.mergeBelow',
  'table.split',
  'table.setHeaderColumn',
  'table.setColgroups',
];

export const TABLE_MAX_SPAN = 12;

const isEmptyCell = (cell: PMNode): boolean =>
  cell.childCount === 1 &&
  cell.child(0).type.name === 'paragraph' &&
  cell.child(0).content.size === 0;

interface SpanPlan {
  readonly tablePos: number;
  readonly grid: Grid;
  readonly origin: GridCell;
  readonly colspan: number;
  readonly rowspan: number;
}

function planSpan(state: EditorState, colspan: number, rowspan: number): SpanPlan | CommandResult {
  const here = tableHere(state);
  if (!here) return refused('editor.page.cmd.table.notIn');
  if (!here.cell) return refused('editor.page.cmd.table.notInCell');
  const grid = gridOf(here.table, here.pos);
  const cellPos = here.cell.pos;
  const origin = grid.cells.find((c) => c.pos === cellPos);
  if (!origin) return refused('editor.page.cmd.table.notInCell');
  return { tablePos: here.pos, grid, origin, colspan, rowspan };
}

const isPlan = (x: SpanPlan | CommandResult): x is SpanPlan => 'grid' in x;

/** Checks that the new spans fit; returns the cells the origin takes over. */
function absorbed(plan: SpanPlan): GridCell[] | CommandResult {
  const { grid, origin, colspan, rowspan } = plan;
  if (colspan > TABLE_MAX_SPAN || rowspan > TABLE_MAX_SPAN)
    return refused('editor.page.cmd.table.spanTooBig');
  const last = origin.row + rowspan - 1;
  const lastRow = grid.rows[last];
  if (!lastRow) return refused('editor.page.cmd.table.spanOutsideTable');
  if (lastRow.sectionPos !== grid.rows[origin.row]?.sectionPos)
    return refused('editor.page.cmd.table.spanOutsideRows');
  if (origin.column + colspan > grid.width)
    return refused('editor.page.cmd.table.spanOutsideColumns');
  const taken = new Set<GridCell>();
  for (let r = origin.row; r <= last; r += 1)
    for (let c = origin.column; c < origin.column + colspan; c += 1) {
      const g = grid.map[r]?.[c];
      if (!g || g === origin) continue;
      const inside =
        g.row >= origin.row &&
        g.column >= origin.column &&
        g.row + g.rowspan <= origin.row + rowspan &&
        g.column + g.colspan <= origin.column + colspan;
      if (!inside) return refused('editor.page.cmd.table.spanOverlap');
      taken.add(g);
    }
  return [...taken];
}

function neighbour(plan: SpanPlan, where: 'right' | 'below'): GridCell | null {
  const { grid, origin } = plan;
  return where === 'right'
    ? (grid.map[origin.row]?.[origin.column + origin.colspan] ?? null)
    : (grid.map[origin.row + origin.rowspan]?.[origin.column] ?? null);
}

/**
 * The plan of "merge with the cell to the right": the cell that then takes over the one after it.
 * In a right-to-left table the cell to the right is the one before, so that one takes over.
 */
function mergeRightPlan(state: EditorState, plan: SpanPlan): SpanPlan | CommandResult {
  if (!isRtlAt(state.doc, plan.tablePos)) return plan;
  const { grid, origin } = plan;
  const before = grid.map[origin.row]?.[origin.column - 1];
  if (!before) return refused('editor.page.cmd.table.noCellRight');
  const next = { ...plan, origin: before, colspan: before.colspan, rowspan: before.rowspan };
  // A cell that starts in a row above has another neighbour: not one block with this one.
  return neighbour(next, 'right') === origin ? next : refused('editor.page.cmd.table.spanOverlap');
}

/** Why a span command cannot run now, or OK. */
export function tableSpanCheck(state: EditorState, id: TableSpanId): CommandResult {
  const here = tableHere(state);
  if (!here) return refused('editor.page.cmd.table.notIn');
  if (id === 'table.setColgroups' || id === 'table.setHeader' || id === 'table.setFooter')
    return OK;
  if (id === 'table.merge' || id === 'table.clearCells') return cellSelectionCheck(state, id);
  if (ROW_COLUMN_IDS.includes(id)) return rowColumnCheck(state, id);
  if (id === 'table.setHeaderColumn') {
    const grid = gridOf(here.table, here.pos);
    return bodyRows(grid).length > 0 ? OK : refused('editor.page.cmd.table.noBodyRows');
  }
  if (!here.cell) return refused('editor.page.cmd.table.notInCell');
  if (id === 'table.setSpan') return OK;
  const plan = planSpan(state, 1, 1);
  if (!isPlan(plan)) return plan;
  const { origin } = plan;
  if (id === 'table.split')
    return origin.colspan > 1 || origin.rowspan > 1
      ? OK
      : refused('editor.page.cmd.table.notMerged');
  const where = id === 'table.mergeRight' ? 'right' : 'below';
  const from = where === 'right' ? mergeRightPlan(state, plan) : plan;
  if (!isPlan(from)) return from;
  const next = neighbour(from, where);
  if (!next)
    return refused(
      where === 'right' ? 'editor.page.cmd.table.noCellRight' : 'editor.page.cmd.table.noCellBelow',
    );
  const merged = {
    ...from,
    colspan: where === 'right' ? from.origin.colspan + next.colspan : from.origin.colspan,
    rowspan: where === 'below' ? from.origin.rowspan + next.rowspan : from.origin.rowspan,
  };
  const taken = absorbed(merged);
  if (!Array.isArray(taken)) return taken;
  return rowsKeepACell(merged, taken) ? OK : refused('editor.page.cmd.table.spanEmptyRow');
}

/** The check of any `table.*` command. */
export function tableSpanOrEditCheck(
  state: EditorState,
  id: TableEditId | TableSpanId,
): CommandResult {
  return TABLE_SPAN_IDS.includes(id)
    ? tableSpanCheck(state, id as TableSpanId)
    : tableEditCheck(state, id as TableEditId);
}

/** A row must keep at least one cell of its own (the XSD wants `td` or `th` in every `tr`). */
function rowsKeepACell(plan: SpanPlan, taken: GridCell[]): boolean {
  const { grid } = plan;
  const gone = new Set(taken);
  return grid.rows.every((_, r) => {
    const own = grid.cells.filter((c) => c.row === r && !gone.has(c));
    return own.length > 0;
  });
}

function applySpan(view: EditorView, plan: SpanPlan): CommandResult {
  const taken = absorbed(plan);
  if (!Array.isArray(taken)) return taken;
  if (!rowsKeepACell(plan, taken)) return refused('editor.page.cmd.table.spanEmptyRow');
  const { grid, origin, colspan, rowspan } = plan;
  const gone = new Set(taken);
  // The origin keeps its own content and takes the non-empty content of the cells it covers.
  const content: PMNode[] = [];
  origin.node.forEach((n) => content.push(n));
  for (const g of taken.sort((a, b) => a.row - b.row || a.column - b.column))
    if (!isEmptyCell(g.node)) g.node.forEach((n) => content.push(n));
  const body =
    content.length > 1 && isEmptyCell(origin.node) ? content.filter((_, i) => i > 0) : content;
  const merged = origin.node.type.create(
    {
      ...origin.node.attrs,
      colspan: colspan > 1 ? String(colspan) : null,
      rowspan: rowspan > 1 ? String(rowspan) : null,
    },
    Fragment.from(body),
  );
  const touched = Math.max(origin.rowspan, rowspan);
  const tr = view.state.tr;
  let cursor = 0;
  // From the last row to the first, so the positions of the rows before stay valid.
  for (let r = origin.row + touched - 1; r >= origin.row; r -= 1) {
    const row = grid.rows[r];
    if (!row) continue;
    const entries: { column: number; node: PMNode }[] = [];
    for (const c of grid.cells) {
      if (c.row !== r || gone.has(c)) continue;
      entries.push({ column: c.column, node: c === origin ? merged : c.node });
    }
    // Places the origin covered before and no longer covers get an empty cell of their own.
    for (let dr = 0; dr < origin.rowspan; dr += 1)
      for (let dc = 0; dc < origin.colspan; dc += 1) {
        const rr = origin.row + dr;
        const cc = origin.column + dc;
        const stillCovered = rr < origin.row + rowspan && cc < origin.column + colspan;
        if (rr === r && !stillCovered) entries.push({ column: cc, node: emptyLike(origin.node) });
      }
    // Cells that start in a later row but cover this one are not entries of this row.
    entries.sort((a, b) => a.column - b.column);
    const newRow = row.node.type.create(
      row.node.attrs,
      entries.map((e) => e.node),
    );
    tr.replaceWith(row.pos, row.pos + row.node.nodeSize, newRow);
    if (r === origin.row) {
      const index = entries.findIndex((e) => e.node === merged);
      cursor = row.pos + 1 + cellOffset(newRow, index) + 2;
    }
  }
  tr.setSelection(Selection.near(tr.doc.resolve(Math.min(cursor, tr.doc.content.size)), 1));
  view.dispatch(closeHistory(tr).scrollIntoView());
  return OK;
}

function runSpan(
  view: EditorView,
  env: CommandEnv,
  id: TableSpanId,
  pick: (origin: GridCell, plan: SpanPlan) => { colspan: number; rowspan: number } | CommandResult,
  doneKey: string,
): CommandResult {
  const check = tableSpanCheck(view.state, id);
  if (!check.ok) return fail(env, check);
  const base = planSpan(view.state, 1, 1);
  if (!isPlan(base)) return fail(env, base);
  const spans = pick(base.origin, base);
  if ('ok' in spans) return fail(env, spans);
  const result = applySpan(view, { ...base, ...spans });
  if (!result.ok) return fail(env, result);
  env.callbacks.announce(
    env.t(doneKey, {
      columns: counted(env, 'columns', spans.colspan),
      rows: counted(env, 'rows', spans.rowspan),
    }),
  );
  return OK;
}

registerCommand('table.mergeRight', (view, env) => {
  const check = tableSpanCheck(view.state, 'table.mergeRight');
  if (!check.ok) return fail(env, check);
  const base = planSpan(view.state, 1, 1);
  if (!isPlan(base)) return fail(env, base);
  const from = mergeRightPlan(view.state, base);
  if (!isPlan(from)) return fail(env, from);
  const next = neighbour(from, 'right');
  if (!next) return fail(env, refused('editor.page.cmd.table.noCellRight'));
  const spans = { colspan: from.origin.colspan + next.colspan, rowspan: from.origin.rowspan };
  const result = applySpan(view, { ...from, ...spans });
  if (!result.ok) return fail(env, result);
  env.callbacks.announce(
    env.t('editor.page.cmd.table.mergedDone', {
      columns: counted(env, 'columns', spans.colspan),
      rows: counted(env, 'rows', spans.rowspan),
    }),
  );
  return OK;
});

registerCommand('table.mergeBelow', (view, env) =>
  runSpan(
    view,
    env,
    'table.mergeBelow',
    (o, plan) => {
      const next = neighbour(plan, 'below');
      return next
        ? { colspan: o.colspan, rowspan: o.rowspan + next.rowspan }
        : refused('editor.page.cmd.table.noCellBelow');
    },
    'editor.page.cmd.table.mergedDone',
  ),
);

registerCommand('table.split', (view, env) =>
  runSpan(
    view,
    env,
    'table.split',
    () => ({ colspan: 1, rowspan: 1 }),
    'editor.page.cmd.table.splitDone',
  ),
);

registerCommand('table.setSpan', (view, env, args) =>
  runSpan(
    view,
    env,
    'table.setSpan',
    (o) => ({
      colspan: 'colspan' in args ? spanNumber(args['colspan']) : o.colspan,
      rowspan: 'rowspan' in args ? spanNumber(args['rowspan']) : o.rowspan,
    }),
    'editor.page.cmd.table.spanDone',
  ),
);

// ---- header column ----

const BODY = ['table_body', 'table_foot'];

function bodyRows(grid: Grid): GridCell[] {
  const first: GridCell[] = [];
  grid.rows.forEach((row, r) => {
    if (!BODY.includes(row.section.type.name)) return;
    const c = grid.map[r]?.[0];
    if (c && c.row === r) first.push(c);
  });
  return first;
}

/** True when every body row starts with a header cell (`th`). */
export function hasHeaderColumn(table: PMNode, tablePos = 0): boolean {
  const first = bodyRows(gridOf(table, tablePos));
  return first.length > 0 && first.every((c) => c.node.type.name === 'table_header');
}

/** The first column of the body rows on or off as header cells: `th scope="row"` or a plain `td`. */
registerCommand('table.setHeaderColumn', (view, env, args) => {
  const check = tableSpanCheck(view.state, 'table.setHeaderColumn');
  if (!check.ok) return fail(env, check);
  const here = tableHere(view.state);
  if (!here) return refused('editor.page.cmd.table.notIn');
  const grid = gridOf(here.table, here.pos);
  const first = bodyRows(grid);
  const want =
    typeof args['on'] === 'boolean'
      ? args['on']
      : !first.every((c) => c.node.type.name === 'table_header');
  const tr = view.state.tr;
  for (const c of first) {
    const node = want
      ? nodeType('table_header').create({ ...c.node.attrs, scope: 'row' }, c.node.content)
      : nodeType('table_cell').create({ ...c.node.attrs, scope: null }, c.node.content);
    tr.replaceWith(c.pos, c.pos + c.node.nodeSize, node);
  }
  const at = Math.min(tr.mapping.map(view.state.selection.from), tr.doc.content.size);
  tr.setSelection(Selection.near(tr.doc.resolve(at), 1));
  view.dispatch(closeHistory(tr));
  env.callbacks.announce(
    env.t(want ? 'editor.page.cmd.table.headerColumnOn' : 'editor.page.cmd.table.headerColumnOff'),
  );
  return OK;
});

// ---- column groups ----

/**
 * The widths of a column group or column: `col` and `colgroup` have no width attribute in the
 * standard, but the shared vocabulary has the classes `qti-width-*` (fractions of the table).
 */
export const COLUMN_WIDTHS: readonly { token: string; name: string }[] = [
  { token: 'qti-width-1-6', name: 'A sixth' },
  { token: 'qti-width-1-4', name: 'A quarter' },
  { token: 'qti-width-1-3', name: 'A third' },
  { token: 'qti-width-1-2', name: 'Half' },
  { token: 'qti-width-2-3', name: 'Two thirds' },
  { token: 'qti-width-3-4', name: 'Three quarters' },
  { token: 'qti-width-5-6', name: 'Five sixths' },
  { token: 'qti-width-full', name: 'The whole table' },
  { token: 'qti-width-auto', name: 'As needed' },
];

/** The classes with the width class replaced; an empty `token` takes the width class away. */
export const withColumnWidth = (classes: readonly string[], token: string): string[] => [
  ...classes.filter((c) => !c.startsWith('qti-width-')),
  ...(token ? [token] : []),
];

export interface ColGroupModel {
  /** `colgroup/@span`; only when the group has no `col` of its own. */
  readonly span: number;
  /** The `span` of each `col`; empty when the group has none. */
  readonly cols: readonly number[];
  /** The `class` tokens of the group and of each `col` (the column width is a `qti-width-*` class). */
  readonly classes: readonly string[];
  readonly colClasses: readonly (readonly string[])[];
}

const classesOfNode = (n: PMNode): string[] =>
  Array.isArray(n.attrs['classes']) ? (n.attrs['classes'] as string[]) : [];

/** The column groups of the table, in order. */
export function colgroupsOf(table: PMNode): ColGroupModel[] {
  const groups: ColGroupModel[] = [];
  table.forEach((child) => {
    if (child.type.name !== 'table_colgroup') return;
    const cols: number[] = [];
    const colClasses: string[][] = [];
    child.forEach((col) => {
      cols.push(spanNumber(col.attrs['span']));
      colClasses.push(classesOfNode(col));
    });
    groups.push({
      span: spanNumber(child.attrs['span']),
      cols,
      classes: classesOfNode(child),
      colClasses,
    });
  });
  return groups;
}

/** How many columns the table has. */
export const gridWidth = (table: PMNode): number => gridOf(table, 0).width;

const total = (g: ColGroupModel): number =>
  g.cols.length > 0 ? g.cols.reduce((a, b) => a + b, 0) : g.span;

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? (v as unknown[]).filter((x): x is string => typeof x === 'string') : [];

/**
 * Replaces all column groups of the table; `groups: [{ span, classes } | { cols: [1, 2], colClasses }]`.
 * Empty removes them. Other attributes (id, language) of a group or column that was there stay.
 */
registerCommand('table.setColgroups', (view, env, args) => {
  const here = tableHere(view.state);
  if (!here) return fail(env, refused('editor.page.cmd.table.notIn'));
  const raw = Array.isArray(args['groups']) ? (args['groups'] as unknown[]) : [];
  const groups: ColGroupModel[] = raw.map((g) => {
    const o = (g ?? {}) as {
      span?: unknown;
      cols?: unknown;
      classes?: unknown;
      colClasses?: unknown;
    };
    const cols = Array.isArray(o.cols) ? (o.cols as unknown[]).map(spanNumber) : [];
    const colClasses = Array.isArray(o.colClasses) ? (o.colClasses as unknown[]).map(strings) : [];
    return { span: spanNumber(o.span), cols, classes: strings(o.classes), colClasses };
  });
  const width = gridWidth(here.table);
  if (groups.reduce((n, g) => n + total(g), 0) > width)
    return fail(env, refused('editor.page.cmd.table.colgroupTooWide'));
  const before: PMNode[] = [];
  here.table.forEach((child) => {
    if (child.type.name === 'table_colgroup') before.push(child);
  });
  const made = groups.map((g, i) => {
    const old = before[i];
    const cols = g.cols.map((n, k) => {
      const oldCol = old && k < old.childCount ? old.child(k) : undefined;
      return nodeType('table_col').create({
        ...(oldCol?.attrs ?? {}),
        span: n > 1 ? String(n) : null,
        classes: g.colClasses[k] ?? [],
      });
    });
    return nodeType('table_colgroup').create(
      {
        ...(old?.attrs ?? {}),
        span: g.cols.length === 0 && g.span > 1 ? String(g.span) : null,
        classes: g.classes,
      },
      cols,
    );
  });
  const tr = view.state.tr;
  let from = here.pos + 1;
  const first = here.table.firstChild;
  if (first?.type.name === 'table_caption') from += first.nodeSize;
  let to = from;
  here.table.forEach((child, offset) => {
    if (child.type.name === 'table_colgroup')
      to = Math.max(to, here.pos + 1 + offset + child.nodeSize);
  });
  tr.replaceWith(from, to, made);
  const at = Math.min(tr.mapping.map(view.state.selection.from), tr.doc.content.size);
  tr.setSelection(Selection.near(tr.doc.resolve(at), 1));
  view.dispatch(closeHistory(tr));
  env.callbacks.announce(env.t('editor.page.cmd.table.colgroupsSet', { count: made.length }));
  return OK;
});

// ---- rows and columns of a table with merged cells ----

const ROW_COLUMN_IDS: readonly string[] = [
  'table.insertRow',
  'table.insertColumn',
  'table.deleteRow',
  'table.deleteColumn',
];

function rowColumnCheck(state: EditorState, id: TableSpanId): CommandResult {
  const here = tableHere(state);
  if (!here) return refused('editor.page.cmd.table.notIn');
  if (!here.cell) return refused('editor.page.cmd.table.notInCell');
  const grid = gridOf(here.table, here.pos);
  const origin = grid.cells.find((c) => c.pos === here.cell?.pos);
  if (!origin) return refused('editor.page.cmd.table.notInCell');
  if (id === 'table.deleteColumn' && origin.colspan >= grid.width)
    return refused('editor.page.cmd.table.lastColumn');
  if (id === 'table.deleteRow') {
    if (grid.rows.length <= 1) return refused('editor.page.cmd.table.lastRow');
    const row = grid.rows[origin.row];
    const bodies = grid.rows.filter((r) => r.section.type.name === 'table_body');
    if (
      row?.section.type.name === 'table_body' &&
      row.section.childCount === 1 &&
      new Set(bodies.map((b) => b.sectionPos)).size === 1
    )
      return refused('editor.page.cmd.table.lastBodyRow');
  }
  return OK;
}

registerCommand('table.insertRow', (view, env, args) => {
  const check = tableSpanCheck(view.state, 'table.insertRow');
  if (!check.ok) return fail(env, check);
  const here = tableHere(view.state);
  if (!here) return refused('editor.page.cmd.table.notIn');
  const m = modelOf(here.table, here.pos);
  const at = cursorEntry(m, view);
  if (!at) return refused('editor.page.cmd.table.notInCell');
  const { entry } = at;
  const below = text(args, 'where') !== 'above';
  const sectionOf = (r: number) => m.rows[r]?.section ?? 0;
  const isHead = (si: number) => m.sections[si]?.type.name === 'table_head';
  // The line the row goes at: above the cell's first row or below its last. Below the header is the
  // first body row, not another header row.
  let k = below ? entry.row + entry.rowspan : entry.row;
  let section = below ? sectionOf(entry.row + entry.rowspan - 1) : sectionOf(entry.row);
  if (below && isHead(section)) {
    k = m.rows.findIndex((r) => m.sections[r.section]?.type.name === 'table_body');
    section = sectionOf(k);
  }
  const covers: (Entry | undefined)[] = Array.from({ length: m.width }, (_, c) => coverAt(m, k, c));
  const refRow = m.rows[Math.min(k, m.rows.length - 1)];
  const old = m.entries.slice();
  const fresh: Entry[] = [];
  for (let c = 0; c < m.width; c += 1) {
    const cover = covers[c];
    // A cell that spans over the line grows by a row.
    if (cover && cover.row < k && sectionOf(cover.row) === section) continue;
    const ref =
      (k < m.rows.length && sectionOf(k) === section ? coverAt(m, k, c) : undefined) ??
      coverAt(m, k - 1, c) ??
      old[0];
    if (!ref) continue;
    fresh.push({ node: emptyLike(ref.node), row: k, column: c, colspan: 1, rowspan: 1 });
  }
  for (const e of old) {
    if (e.row < k && e.row + e.rowspan > k && sectionOf(e.row) === section) e.rowspan += 1;
    else if (e.row >= k) e.row += 1;
  }
  const rowSource = refRow?.node ?? m.rows[0]?.node;
  if (!rowSource) return refused('editor.page.cmd.table.notInCell');
  m.rows.splice(k, 0, {
    node: rowSource.type.create({ ...rowSource.attrs, id: null }),
    section,
  });
  m.entries.push(...fresh);
  const focus =
    fresh.find((e) => e.column === entry.column) ?? fresh[0] ?? coverAt(m, k, entry.column);
  commit(view, m, focus);
  env.callbacks.announce(env.t('editor.page.cmd.table.rowAdded'));
  return OK;
});

registerCommand('table.insertColumn', (view, env, args) => {
  const check = tableSpanCheck(view.state, 'table.insertColumn');
  if (!check.ok) return fail(env, check);
  const here = tableHere(view.state);
  if (!here) return refused('editor.page.cmd.table.notIn');
  const m = modelOf(here.table, here.pos);
  const at = cursorEntry(m, view);
  if (!at) return refused('editor.page.cmd.table.notInCell');
  const { entry } = at;
  // "Right" is what the author sees: before the column in a right-to-left table.
  const right = (text(args, 'where') !== 'left') !== isRtlAt(view.state.doc, here.pos);
  const k = right ? entry.column + entry.colspan : entry.column;
  const fresh: Entry[] = [];
  for (let r = 0; r < m.rows.length; r += 1) {
    const cover = coverAt(m, r, k);
    if (cover && cover.column < k) continue; // grows by a column
    const ref = coverAt(m, r, k - 1) ?? cover ?? m.entries[0];
    if (!ref) continue;
    fresh.push({ node: emptyLike(ref.node), row: r, column: k, colspan: 1, rowspan: 1 });
  }
  for (const e of m.entries) {
    if (e.column < k && e.column + e.colspan > k) e.colspan += 1;
    else if (e.column >= k) e.column += 1;
  }
  m.entries.push(...fresh);
  m.width += 1;
  commit(view, m, fresh.find((e) => e.row === entry.row) ?? fresh[0]);
  env.callbacks.announce(env.t('editor.page.cmd.table.columnAdded'));
  return OK;
});

registerCommand('table.deleteRow', (view, env) => {
  const check = tableSpanCheck(view.state, 'table.deleteRow');
  if (!check.ok) return fail(env, check);
  const here = tableHere(view.state);
  if (!here) return refused('editor.page.cmd.table.notIn');
  const m = modelOf(here.table, here.pos);
  const at = cursorEntry(m, view);
  if (!at) return refused('editor.page.cmd.table.notInCell');
  const R = at.entry.row;
  const column = at.entry.column;
  const kept: Entry[] = [];
  for (const e of m.entries) {
    if (e.row > R) {
      e.row -= 1;
      kept.push(e);
    } else if (e.row === R) {
      // A merged cell that started in this row goes on in the next one.
      if (e.rowspan > 1) {
        e.rowspan -= 1;
        kept.push(e);
      }
    } else {
      if (e.row + e.rowspan > R) e.rowspan -= 1;
      kept.push(e);
    }
  }
  m.entries = kept;
  m.rows.splice(R, 1);
  commit(view, m, coverAt(m, Math.min(R, m.rows.length - 1), column));
  env.callbacks.announce(env.t('editor.page.cmd.table.rowDeleted'));
  return OK;
});

registerCommand('table.deleteColumn', (view, env) => {
  const check = tableSpanCheck(view.state, 'table.deleteColumn');
  if (!check.ok) return fail(env, check);
  const here = tableHere(view.state);
  if (!here) return refused('editor.page.cmd.table.notIn');
  const m = modelOf(here.table, here.pos);
  const at = cursorEntry(m, view);
  if (!at) return refused('editor.page.cmd.table.notInCell');
  // Every column the cell covers goes.
  const from = at.entry.column;
  const count = at.entry.colspan;
  const row = at.entry.row;
  const kept: Entry[] = [];
  for (const e of m.entries) {
    const overlap = Math.max(
      0,
      Math.min(e.column + e.colspan, from + count) - Math.max(e.column, from),
    );
    if (overlap === e.colspan) continue;
    e.colspan -= overlap;
    e.column = e.column < from ? e.column : e.column >= from + count ? e.column - count : from;
    kept.push(e);
  }
  m.entries = kept;
  m.width -= count;
  dropEmptyRows(m);
  commit(view, m, coverAt(m, Math.min(row, m.rows.length - 1), Math.min(from, m.width - 1)));
  env.callbacks.announce(env.t('editor.page.cmd.table.columnDeleted'));
  return OK;
});

/**
 * The header row on or off. On: the first row becomes `th scope="col"` in a new `thead`; a cell that
 * spans down from it is cut at the row and its rest goes on below. Off: the header rows go back to the
 * body as plain cells.
 */
registerCommand('table.setHeader', (view, env, args) => {
  const here = tableHere(view.state);
  if (!here) return fail(env, refused('editor.page.cmd.table.notIn'));
  const m = modelOf(here.table, here.pos);
  const headIndex = m.sections.findIndex((x) => x.type.name === 'table_head');
  const want = typeof args['on'] === 'boolean' ? args['on'] : headIndex < 0;
  if (want === headIndex >= 0) return OK;
  const cursor = cursorEntry(m, view)?.entry;
  if (want) {
    const firstRow = 0;
    const inFirst = m.entries.filter((e) => e.row === firstRow);
    const bodyRows = m.rows.filter((r) => m.sections[r.section]?.type.name === 'table_body');
    if (m.sections[m.rows[0]?.section ?? 0]?.type.name !== 'table_body')
      return fail(env, refused('editor.page.cmd.table.noBodyRows'));
    // Cells that span down: the part in the first row stays, the rest becomes a cell of its own below.
    for (const e of inFirst) {
      if (e.rowspan > 1) {
        m.entries.push({
          node: emptyLike(e.node),
          row: firstRow + 1,
          column: e.column,
          colspan: e.colspan,
          rowspan: e.rowspan - 1,
        });
        e.rowspan = 1;
      }
    }
    for (const e of inFirst)
      e.node = nodeType('table_header').create({ ...e.node.attrs, scope: 'col' }, e.node.content);
    const bodyIndex = m.rows[0]?.section ?? 0;
    const headNode = nodeType('table_head').create(null, []);
    // The new section goes first; the others move one place up.
    m.sections.unshift(headNode);
    m.rows = m.rows.map((r, i) => ({ node: r.node, section: i === 0 ? 0 : r.section + 1 }));
    if (bodyRows.length === 1) {
      // The only body row became the header: the body keeps a row with empty cells.
      const row = m.rows[0]?.node;
      if (row) {
        for (const e of m.entries) if (e.row >= 1) e.row += 1;
        m.rows.splice(1, 0, {
          node: row.type.create({ ...row.attrs, id: null }),
          section: bodyIndex + 1,
        });
        for (let c = 0; c < m.width; c += 1) {
          const ref = m.entries.find(
            (e) => e.row === 0 && e.column <= c && c < e.column + e.colspan,
          );
          if (!ref) continue;
          m.entries.push({
            node: emptyLike(
              nodeType('table_cell').create({ ...ref.node.attrs, scope: null }, ref.node.content),
            ),
            row: 1,
            column: c,
            colspan: 1,
            rowspan: 1,
          });
        }
      }
    }
  } else {
    const bodyIndex = m.sections.findIndex((x) => x.type.name === 'table_body');
    if (bodyIndex < 0) return fail(env, refused('editor.page.cmd.table.noBodyRows'));
    const headRows = new Set(m.rows.flatMap((r, i) => (r.section === headIndex ? [i] : [])));
    m.rows = m.rows.map((r) =>
      r.section === headIndex ? { node: r.node, section: bodyIndex } : r,
    );
    for (const e of m.entries)
      if (e.node.type.name === 'table_header' && headRows.has(e.row))
        e.node = nodeType('table_cell').create({ ...e.node.attrs, scope: null }, e.node.content);
  }
  commit(view, m, cursor);
  env.callbacks.announce(
    env.t(want ? 'editor.page.cmd.table.headerOn' : 'editor.page.cmd.table.headerOff'),
  );
  return OK;
});

/**
 * The footer row (`tfoot`) on or off. On: the last body row moves into the footer; a cell that spans
 * into it from above is cut there. A table with one body row gets a new, empty footer row instead.
 * Off: the footer rows go back to the end of the body.
 */
registerCommand('table.setFooter', (view, env, args) => {
  const here = tableHere(view.state);
  if (!here) return fail(env, refused('editor.page.cmd.table.notIn'));
  const m = modelOf(here.table, here.pos);
  const footIndex = m.sections.findIndex((x) => x.type.name === 'table_foot');
  const want = typeof args['on'] === 'boolean' ? args['on'] : footIndex < 0;
  if (want === footIndex >= 0) return OK;
  const cursor = cursorEntry(m, view)?.entry;
  const bodyRows = m.rows.flatMap((r, i) =>
    m.sections[r.section]?.type.name === 'table_body' ? [i] : [],
  );
  const last = bodyRows.at(-1);
  if (last === undefined) return fail(env, refused('editor.page.cmd.table.noBodyRows'));
  if (want) {
    const row = m.rows[last];
    if (!row) return OK;
    m.sections.push(nodeType('table_foot').create(null, []));
    const section = m.sections.length - 1;
    if (bodyRows.length > 1) {
      for (const e of [...m.entries]) {
        if (e.row >= last || e.row + e.rowspan <= last) continue;
        m.entries.push({
          node: emptyLike(e.node),
          row: last,
          column: e.column,
          colspan: e.colspan,
          rowspan: e.row + e.rowspan - last,
        });
        e.rowspan = last - e.row;
      }
      m.rows[last] = { node: row.node, section };
    } else {
      m.rows.push({ node: row.node.type.create({ ...row.node.attrs, id: null }), section });
      for (let column = 0; column < m.width; column += 1)
        m.entries.push({
          node: nodeType('table_cell').createAndFill() as PMNode,
          row: m.rows.length - 1,
          column,
          colspan: 1,
          rowspan: 1,
        });
    }
  } else {
    const bodyIndex = m.rows[last]?.section ?? 0;
    m.rows = m.rows.map((r) =>
      r.section === footIndex ? { node: r.node, section: bodyIndex } : r,
    );
  }
  commit(view, m, cursor);
  env.callbacks.announce(
    env.t(want ? 'editor.page.cmd.table.footerOn' : 'editor.page.cmd.table.footerOff'),
  );
  return OK;
});

// ---- a selection of cells ----

function mergePlan(state: EditorState): SpanPlan | CommandResult {
  const sel = state.selection;
  if (!isCellSelection(sel)) return refused('editor.page.cmd.table.noCellSelection');
  if (sel.cells.length < 2) return refused('editor.page.cmd.table.oneCell');
  const grid = sel.grid(state.doc);
  const origin = grid.cells.find((c) => c.row === sel.rect.top && c.column === sel.rect.left);
  if (!origin) return refused('editor.page.cmd.table.noCellSelection');
  return { tablePos: sel.tablePos, grid, origin, colspan: sel.columns, rowspan: sel.rows };
}

function cellSelectionCheck(
  state: EditorState,
  id: 'table.merge' | 'table.clearCells',
): CommandResult {
  if (id === 'table.clearCells')
    return isCellSelection(state.selection) ? OK : refused('editor.page.cmd.table.noCellSelection');
  const plan = mergePlan(state);
  if (!isPlan(plan)) return plan;
  const taken = absorbed(plan);
  if (!Array.isArray(taken)) return taken;
  return rowsKeepACell(plan, taken) ? OK : refused('editor.page.cmd.table.spanEmptyRow');
}

/** Merge the cells of the selection into one cell, as Word does: the text of all of them goes into it. */
registerCommand('table.merge', (view, env) => {
  const check = cellSelectionCheck(view.state, 'table.merge');
  if (!check.ok) return fail(env, check);
  const plan = mergePlan(view.state);
  if (!isPlan(plan)) return fail(env, plan);
  const result = applySpan(view, plan);
  if (!result.ok) return fail(env, result);
  env.callbacks.announce(
    env.t('editor.page.cmd.table.mergedDone', {
      columns: counted(env, 'columns', plan.colspan),
      rows: counted(env, 'rows', plan.rowspan),
    }),
  );
  return OK;
});

/** The text of the selected cells goes; the cells stay. One undo step. */
registerCommand('table.clearCells', (view, env) => {
  const check = cellSelectionCheck(view.state, 'table.clearCells');
  if (!check.ok) return fail(env, check);
  return clearSelectedCells(view, env) ? OK : refused('editor.page.cmd.table.noCellSelection');
});
