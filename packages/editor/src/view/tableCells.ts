import { keydownHandler } from '@tiptap/pm/keymap';
import { Plugin, PluginKey, Selection, TextSelection, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import type { CommandEnv } from './commands';
import { CellSelection, cellAround, clearSelectedCells, isCellSelection } from './cellSelection';
import { selectionInfo } from './selectionInfo';
import { counted } from './countText';
import { isRtlAt } from './direction';
import { registerCommand, registerPlugin } from './interactions/registry';
import { gridOf, type GridCell } from './tableGrid';
import { tableHere } from './tableEdit';

/**
 * Selecting cells as in Word (info§5.140): Shift and an arrow key at the edge of a cell, Shift+click
 * or a drag over cells select a rectangle of cells (`CellSelection`). Merge cells then merges the whole
 * selection and Delete or Backspace empties the cells. An arrow key without Shift or typing ends the
 * selection; Escape is the block keys' (`blockKeymap.ts`: from cells to one cell, then to the table).
 */

const key = new PluginKey('qe-cell-selection');

const CELL = 'td, th';

/** The cell an element is in, as the position before it, within `view`, or null. */
function cellAtElement(view: EditorView, el: EventTarget | null): number | null {
  if (!(el instanceof Element)) return null;
  const cell = el.closest(CELL);
  if (!cell || !view.dom.contains(cell)) return null;
  try {
    const inside = view.posAtDOM(cell, 0);
    const node = view.state.doc.nodeAt(inside - 1);
    return node && (node.type.name === 'table_cell' || node.type.name === 'table_header')
      ? inside - 1
      : null;
  } catch {
    return null;
  }
}

function tableOf(state: EditorState, cellPos: number): number | null {
  const $pos = state.doc.resolve(cellPos);
  for (let d = $pos.depth; d >= 0; d -= 1)
    if ($pos.node(d).type.name === 'table') return d === 0 ? 0 : $pos.before(d);
  return null;
}

function select(view: EditorView, anchor: number, head: number): boolean {
  if (
    tableOf(view.state, anchor) === null ||
    tableOf(view.state, anchor) !== tableOf(view.state, head)
  )
    return false;
  const next = CellSelection.fromPositions(view.state.doc, anchor, head);
  if (view.state.selection.eq(next)) return true;
  view.dispatch(view.state.tr.setSelection(next));
  return true;
}

/**
 * Ctrl+A in a table, as near to Word as cells allow: from the text the cell, from a selection of
 * cells the whole table. With every cell selected it is not ours: the whole text is next.
 */
const selectMore = keydownHandler({
  'Mod-a': (state, _dispatch, view) => {
    if (!view) return false;
    const sel = state.selection;
    if (!isCellSelection(sel)) {
      const cell = cellAround(state);
      return cell !== null && select(view, cell, cell);
    }
    const here = tableHere(state);
    if (!here?.cell) return false;
    if (sel.cells.length === gridOf(here.table, here.pos).cells.length) return false;
    return selectPart(view, here, 'Table');
  },
});

const ARROWS: Record<string, 'left' | 'right' | 'up' | 'down'> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

const MIRROR = { left: 'right', right: 'left', up: 'up', down: 'down' } as const;

/** The cell next to `from` in a direction on the grid, or undefined at the edge of the table. */
function neighbour(
  state: EditorState,
  tablePos: number,
  from: number,
  dir: 'left' | 'right' | 'up' | 'down',
): GridCell | undefined {
  const table = state.doc.nodeAt(tablePos);
  if (!table) return undefined;
  const grid = gridOf(table, tablePos);
  const g = grid.cells.find((c) => c.pos === from);
  if (!g) return undefined;
  const r = dir === 'up' ? g.row - 1 : dir === 'down' ? g.row + g.rowspan : g.row;
  const c = dir === 'left' ? g.column - 1 : dir === 'right' ? g.column + g.colspan : g.column;
  return grid.map[r]?.[c] ?? undefined;
}

function collapse(view: EditorView, cellPos: number, toEnd: boolean): void {
  const cell = view.state.doc.nodeAt(cellPos);
  if (!cell) return;
  const at = toEnd ? cellPos + cell.nodeSize - 1 : cellPos + 1;
  view.dispatch(
    view.state.tr.setSelection(Selection.near(view.state.doc.resolve(at), toEnd ? -1 : 1)),
  );
}

/** Up or Down from a cell to the cell above or below: the caret keeps its place on the line when it can. */
function moveToCell(view: EditorView, cellPos: number, down: boolean): void {
  const cell = view.state.doc.nodeAt(cellPos);
  const dom = view.nodeDOM(cellPos);
  if (!cell) return;
  let target = Selection.near(
    view.state.doc.resolve(down ? cellPos + 1 : cellPos + cell.nodeSize - 1),
    down ? 1 : -1,
  );
  if (dom instanceof HTMLElement) {
    const rect = dom.getBoundingClientRect();
    const caret = view.coordsAtPos(view.state.selection.head);
    const hit = view.posAtCoords({
      left: caret.left,
      top: down ? rect.top + 6 : rect.bottom - 6,
    });
    if (hit && hit.pos > cellPos && hit.pos < cellPos + cell.nodeSize)
      target = Selection.near(view.state.doc.resolve(hit.pos), down ? 1 : -1);
  }
  view.dispatch(view.state.tr.setSelection(target).scrollIntoView());
}

/** Selects the table, row, column or cell of `here.cell`, as cells. */
function selectPart(
  view: EditorView,
  here: NonNullable<ReturnType<typeof tableHere>>,
  what: 'Table' | 'Cell' | 'Row' | 'Column',
): boolean {
  const grid = gridOf(here.table, here.pos);
  const g = grid.cells.find((c) => c.pos === here.cell?.pos);
  if (!g) return false;
  // From the cell at one corner of the grid to the cell at the other: the selection grows over
  // merged cells by itself. The first and last cell in document order are not the corners when a
  // merged cell starts in a row above.
  const bottom = grid.map.length - 1;
  const right = grid.width - 1;
  const pick = (top: number, left: number, low: number, end: number) => {
    const a = grid.map[top]?.slice(left).find(Boolean);
    const b = grid.map[low]
      ?.slice(0, end + 1)
      .reverse()
      .find(Boolean);
    if (a && b) select(view, a.pos, b.pos);
  };
  if (what === 'Cell') select(view, g.pos, g.pos);
  else if (what === 'Row') pick(g.row, 0, g.row, right);
  else if (what === 'Column') pick(0, g.column, bottom, g.column);
  else pick(0, 0, bottom, right);
  return true;
}

/** Select table, row or column of the cell the cursor is in, as cells (Word: Layout › Select). */
for (const [id, what] of [
  ['table.selectTable', 'Table'],
  ['table.selectCell', 'Cell'],
  ['table.selectRow', 'Row'],
  ['table.selectColumn', 'Column'],
] as const) {
  registerCommand(id, (view) => {
    const here = tableHere(view.state);
    if (!here?.cell || !selectPart(view, here, what))
      return { ok: false, reasonKey: 'editor.page.cmd.table.notInCell' };
    return { ok: true };
  });
}

registerPlugin((env: CommandEnv) => {
  let dragging = false;
  return new Plugin({
    key,
    props: {
      attributes: (state) =>
        isCellSelection(state.selection) ? { class: 'qe-cell-selection' } : {},
      decorations: (state) =>
        isCellSelection(state.selection)
          ? DecorationSet.create(
              state.doc,
              state.selection.cells.map((c) =>
                Decoration.node(c.pos, c.pos + c.node.nodeSize, { class: 'qe-cell-selected' }),
              ),
            )
          : null,
      // While cells are dragged over, the selection the browser makes between them does not count.
      createSelectionBetween: (view) => (dragging ? view.state.selection : null),
      handleDOMEvents: {
        // Right-click on a cell: the same menu as Shift+F10 (with the table items), anchored at the cell.
        contextmenu(view, event) {
          const cell = cellAtElement(view, event.target);
          if (cell === null) return false;
          const sel = view.state.selection;
          const hit = view.posAtCoords({ left: event.clientX, top: event.clientY });
          // A click on the cells or the text that is selected keeps the selection, as in Word: the menu is for it.
          const inside = isCellSelection(sel)
            ? sel.cells.some((c) => c.pos === cell)
            : !sel.empty && hit !== null && hit.pos >= sel.from && hit.pos <= sel.to;
          if (!inside) {
            const at = hit && hit.pos > cell ? hit.pos : cell + 1;
            view.dispatch(
              view.state.tr.setSelection(Selection.near(view.state.doc.resolve(at), 1)),
            );
          }
          event.preventDefault();
          const dom = view.nodeDOM(cell);
          env.callbacks.requestBlockMenu(
            selectionInfo(view.state),
            dom instanceof HTMLElement ? dom : view.dom,
          );
          return true;
        },
        mousedown(view, event) {
          if (event.button !== 0) return false;
          const start = cellAtElement(view, event.target);
          if (start === null) return false;
          if (event.shiftKey) {
            const from = isCellSelection(view.state.selection)
              ? view.state.selection.anchorCell
              : cellAround(view.state);
            if (from !== null && select(view, from, start)) {
              event.preventDefault();
              return true;
            }
            return false;
          }
          dragging = false;
          const move = (e: MouseEvent) => {
            const over = cellAtElement(view, e.target);
            if (over === null || over === start) {
              if (dragging && over === start && isCellSelection(view.state.selection)) {
                dragging = false;
                collapse(view, start, false);
              }
              return;
            }
            if (select(view, start, over)) dragging = true;
          };
          const up = () => {
            view.root.removeEventListener('mousemove', move as EventListener);
            view.root.removeEventListener('mouseup', up);
            // The browser has made its own selection by now; the cells stay selected.
            setTimeout(() => {
              dragging = false;
            }, 0);
          };
          view.root.addEventListener('mousemove', move as EventListener);
          view.root.addEventListener('mouseup', up);
          return false;
        },
      },
      handleKeyDown(view, event) {
        if (selectMore(view, event)) return true;
        const sel = view.state.selection;
        const key = ARROWS[event.key];
        const table = isCellSelection(sel) ? sel.tablePos : tableHere(view.state)?.pos;
        // The arrow on the grid: in a right-to-left table the next column is to the left.
        const arrow =
          key && table !== undefined && isRtlAt(view.state.doc, table) ? MIRROR[key] : key;
        const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
        if (isCellSelection(sel)) {
          if (!plain) return false;
          if (arrow && event.shiftKey) {
            const next = neighbour(view.state, sel.tablePos, sel.headCell, arrow);
            if (next) select(view, sel.anchorCell, next.pos);
            return true;
          }
          if (arrow) {
            collapse(view, sel.headCell, arrow === 'right' || arrow === 'down');
            return true;
          }
          if (event.key === 'Backspace' || event.key === 'Delete')
            return clearSelectedCells(view, env);
          if (event.key.length === 1 || event.key === 'Enter')
            collapse(view, sel.anchorCell, false);
          return false;
        }
        // From the text of a cell: Shift and an arrow at the edge of the cell starts the selection.
        if (!key || !arrow || !plain || !(sel instanceof TextSelection)) return false;
        const vertical = arrow === 'up' || arrow === 'down';
        // Without Shift only Up and Down are ours: the browser loses its way in empty cells.
        if (!event.shiftKey && !(vertical && sel.empty)) return false;
        const cell = cellAround(view.state);
        const here = tableHere(view.state);
        if (cell === null || !here) return false;
        const { $head } = sel;
        let depth = $head.depth;
        while (depth > 0 && $head.before(depth) !== cell) depth -= 1;
        if (depth === 0) return false;
        const forward = arrow === 'right' || arrow === 'down';
        // At the edge of the cell: the caret is in the last (first) block at every level inside it, so
        // Down in the first item of a list at the end of a cell goes to the next item, not the next cell.
        // The browser knows which way the text runs: the edge is asked for the key as pressed.
        let atEdge = view.endOfTextblock(key);
        for (let d = depth; atEdge && d < $head.depth; d += 1)
          atEdge = forward ? $head.index(d) === $head.node(d).childCount - 1 : $head.index(d) === 0;
        if (!atEdge) return false;
        const next = neighbour(view.state, here.pos, cell, arrow);
        // Down in the last row is not ours: the gap cursor after the table takes it (createPageEditor).
        if (!next) return false;
        if (event.shiftKey) return select(view, cell, next.pos);
        moveToCell(view, next.pos, arrow === 'down');
        return true;
      },
    },
    view: () => ({
      update(view, prev) {
        const sel = view.state.selection;
        // A caret that moves into another cell says where it is, as a screen reader would in a table.
        if (!isCellSelection(sel) && prev.doc === view.state.doc) {
          const here = cellAround(view.state);
          if (here !== null && here !== cellAround(prev)) announcePlace(view, env, here);
        }
        if (isCellSelection(sel) && !prev.selection.eq(sel))
          env.callbacks.announce(
            env.t('editor.page.cmd.table.cellsSelected', {
              cells: counted(env, 'cells', sel.cells.length),
              rows: counted(env, 'rows', sel.rows),
              columns: counted(env, 'columns', sel.columns),
            }),
          );
      },
    }),
  });
});

/** "Row 2 of 4, column 3 of 5" for the cell at `cellPos` (innermost table; spans count as their first slot). */
function announcePlace(view: EditorView, env: CommandEnv, cellPos: number): void {
  const at = tableOf(view.state, cellPos);
  const table = at === null ? null : view.state.doc.nodeAt(at);
  if (at === null || !table) return;
  const grid = gridOf(table, at);
  const g = grid.cells.find((c) => c.pos === cellPos);
  if (!g) return;
  env.callbacks.announce(
    env.t('editor.page.announce.tableCell', {
      row: g.row + 1,
      rows: grid.map.length,
      column: g.column + 1,
      columns: grid.map[0]?.length ?? 1,
    }),
  );
}
