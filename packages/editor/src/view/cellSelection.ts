import { Fragment, Slice, type Node as PMNode, type ResolvedPos } from '@tiptap/pm/model';
import {
  Selection,
  SelectionRange,
  type EditorState,
  type SelectionBookmark,
  type Transaction,
} from '@tiptap/pm/state';
import type { Mappable } from '@tiptap/pm/transform';
import type { EditorView } from '@tiptap/pm/view';
import { closeHistory } from '@tiptap/pm/history';
import type { CommandEnv } from './commands';
import { counted } from './countText';
import { nodeType } from '../page/schemaAccess';
import { gridOf, type Grid, type GridCell } from './tableGrid';

/**
 * A selection of whole table cells, as in Word: from one cell to another, a rectangle of the grid. A
 * cell that merges into the rectangle makes it grow until no cell sticks out. Made with Shift and the
 * arrow keys at the edge of a cell, Shift+click or a drag over cells (see `tableCells.ts`).
 */

interface Rect {
  readonly top: number;
  readonly left: number;
  readonly bottom: number;
  readonly right: number;
}

function tableAt($pos: ResolvedPos): { table: PMNode; pos: number } | null {
  for (let d = $pos.depth; d >= 0; d -= 1) {
    const node = $pos.node(d);
    if (node.type.name === 'table') return { table: node, pos: d === 0 ? 0 : $pos.before(d) };
  }
  return null;
}

/** The grid and the rectangle (row and column bounds, inclusive) a cell selection covers. */
function rectOf(grid: Grid, anchor: GridCell, head: GridCell): Rect {
  let top = Math.min(anchor.row, head.row);
  let left = Math.min(anchor.column, head.column);
  let bottom = Math.max(anchor.row + anchor.rowspan, head.row + head.rowspan) - 1;
  let right = Math.max(anchor.column + anchor.colspan, head.column + head.colspan) - 1;
  for (let changed = true; changed;) {
    changed = false;
    for (const c of grid.cells) {
      const overlaps =
        c.row <= bottom &&
        c.row + c.rowspan - 1 >= top &&
        c.column <= right &&
        c.column + c.colspan - 1 >= left;
      if (!overlaps) continue;
      const t = Math.min(top, c.row);
      const l = Math.min(left, c.column);
      const b = Math.max(bottom, c.row + c.rowspan - 1);
      const r = Math.max(right, c.column + c.colspan - 1);
      if (t !== top || l !== left || b !== bottom || r !== right) {
        top = t;
        left = l;
        bottom = b;
        right = r;
        changed = true;
      }
    }
  }
  return { top, left, bottom, right };
}

export class CellSelection extends Selection {
  /** Position before the cell the selection started in, and before the cell it was extended to. */
  readonly anchorCell: number;
  readonly headCell: number;
  readonly rect: Rect;
  readonly cells: readonly GridCell[];
  readonly tablePos: number;

  constructor($anchorCell: ResolvedPos, $headCell: ResolvedPos = $anchorCell) {
    const found = tableAt($anchorCell);
    if (!found) throw new RangeError('A cell selection needs a table');
    const grid = gridOf(found.table, found.pos);
    const anchor = grid.cells.find((c) => c.pos === $anchorCell.pos);
    const head = grid.cells.find((c) => c.pos === $headCell.pos);
    if (!anchor || !head) throw new RangeError('Not a table cell');
    const rect = rectOf(grid, anchor, head);
    const cells = grid.cells
      .filter(
        (c) =>
          c.row >= rect.top &&
          c.row <= rect.bottom &&
          c.column >= rect.left &&
          c.column <= rect.right,
      )
      .sort((a, b) => a.row - b.row || a.column - b.column);
    const doc = $anchorCell.doc;
    const ranges = cells.map(
      (c) => new SelectionRange(doc.resolve(c.pos + 1), doc.resolve(c.pos + c.node.nodeSize - 1)),
    );
    const first = ranges[0];
    if (!first) throw new RangeError('Empty cell selection');
    super(first.$from, first.$to, ranges);
    this.anchorCell = $anchorCell.pos;
    this.headCell = $headCell.pos;
    this.rect = rect;
    this.cells = cells;
    this.tablePos = found.pos;
    this.visible = false;
  }

  static fromPositions(
    doc: PMNode,
    anchorCell: number,
    headCell: number = anchorCell,
  ): CellSelection {
    return new CellSelection(doc.resolve(anchorCell), doc.resolve(headCell));
  }

  /** The grid the selection is on. */
  grid(doc: PMNode): Grid {
    return gridOf(doc.nodeAt(this.tablePos) as PMNode, this.tablePos);
  }

  get rows(): number {
    return this.rect.bottom - this.rect.top + 1;
  }
  get columns(): number {
    return this.rect.right - this.rect.left + 1;
  }

  override map(doc: PMNode, mapping: Mappable): Selection {
    const $head = doc.resolve(mapping.map(this.headCell));
    const $anchor = doc.resolve(mapping.map(this.anchorCell));
    try {
      if (tableAt($anchor) && tableAt($head)) return new CellSelection($anchor, $head);
    } catch {
      // The cells are gone: a cursor near where they were.
    }
    return Selection.near($head);
  }

  override content(): Slice {
    return Slice.empty;
  }

  override replace(tr: Transaction): void {
    clearCells(tr, this);
  }

  override replaceWith(tr: Transaction): void {
    clearCells(tr, this);
  }

  override eq(other: Selection): boolean {
    return (
      other instanceof CellSelection &&
      other.anchorCell === this.anchorCell &&
      other.headCell === this.headCell
    );
  }

  override toJSON(): { type: string; anchor: number; head: number } {
    return { type: 'qtiCells', anchor: this.anchorCell, head: this.headCell };
  }

  static override fromJSON(doc: PMNode, json: { anchor: number; head: number }): CellSelection {
    return CellSelection.fromPositions(doc, json.anchor, json.head);
  }

  override getBookmark(): SelectionBookmark {
    return new CellBookmark(this.anchorCell, this.headCell);
  }
}

Selection.jsonID('qtiCells', CellSelection);

class CellBookmark implements SelectionBookmark {
  constructor(
    readonly anchor: number,
    readonly head: number,
  ) {}
  map(mapping: Mappable): CellBookmark {
    return new CellBookmark(mapping.map(this.anchor), mapping.map(this.head));
  }
  resolve(doc: PMNode): Selection {
    try {
      return CellSelection.fromPositions(doc, this.anchor, this.head);
    } catch {
      return Selection.near(doc.resolve(Math.min(this.head, doc.content.size)));
    }
  }
}

export const isCellSelection = (s: Selection): s is CellSelection => s instanceof CellSelection;

/** Every cell of the selection gets one empty paragraph. */
export function clearCells(tr: Transaction, sel: CellSelection): void {
  const paragraph = nodeType('paragraph');
  // From the last cell to the first, so the positions of the cells before stay valid.
  for (const c of [...sel.cells].reverse()) {
    const from = tr.mapping.map(c.pos + 1);
    const to = tr.mapping.map(c.pos + c.node.nodeSize - 1);
    tr.replaceWith(from, to, Fragment.from(paragraph.create()));
  }
}

/** The selection of the cursor's cell, or `null` when the cursor is in no cell. */
export function cellAround(state: EditorState): number | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d -= 1) {
    const name = $from.node(d).type.name;
    if (name === 'table_cell' || name === 'table_header') return $from.before(d);
  }
  return null;
}

/**
 * Delete, Backspace, Cut and Clear cells: the text of the selected cells goes, the cells stay, and the
 * caret goes to the first of them. One undo step.
 */
export function clearSelectedCells(view: EditorView, env: CommandEnv): boolean {
  const sel = view.state.selection;
  if (!isCellSelection(sel)) return false;
  const tr = view.state.tr;
  clearCells(tr, sel);
  const first = sel.cells[0];
  if (first) tr.setSelection(Selection.near(tr.doc.resolve(tr.mapping.map(first.pos + 1)), 1));
  view.dispatch(closeHistory(tr).scrollIntoView());
  env.callbacks.announce(
    env.t('editor.page.cmd.table.cellsCleared', {
      cells: counted(env, 'cells', sel.cells.length),
    }),
  );
  return true;
}
