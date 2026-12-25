import { inlineKey } from '@qti3-editor/ui';
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface SheetGridColumn {
  readonly key: string;
  /** What the column header shows. */
  readonly header: ReactNode;
  /** Extra attributes for the header cell (data-*), e.g. to mark a broken column. */
  readonly className?: string;
}

export interface SheetGridRow {
  readonly key: string;
  /** What the row header shows (the first, fixed column). */
  readonly header: ReactNode;
}

export interface SheetGridCell {
  /** The content; it is also the cell's name (the row and column headers give the context). */
  readonly content: ReactNode;
  readonly className?: string;
}

export interface SheetPosition {
  readonly row: number;
  readonly col: number;
}

export type SheetKey = 'space' | 'enter' | 'delete' | 'fillDown';

/**
 * A spreadsheet-like grid (ADR 0050 package sheet; reusable for the package list of ADR 0051): a
 * WAI-ARIA `grid` with one focusable cell (roving tabindex), arrows, Home/End, Ctrl+Home/End,
 * Shift+Up/Down to take more rows along, and Space, Enter, Delete and Ctrl+D handed to the owner
 * with the active cell and the selected rows. A foot row per column (counts) is optional.
 */
export function SheetGrid({
  label,
  describedBy,
  rowHeaderTitle,
  columns,
  rows,
  cell,
  foot,
  active,
  anchor,
  onMove,
  onKey,
  data,
}: {
  label: string;
  describedBy?: string;
  /** The header of the fixed first column ("Question"). */
  rowHeaderTitle: string;
  columns: readonly SheetGridColumn[];
  rows: readonly SheetGridRow[];
  cell: (row: number, col: number) => SheetGridCell;
  foot?: (col: number) => ReactNode;
  active: SheetPosition;
  /** The other end of the row selection (Shift+arrows), or null. */
  anchor: number | null;
  onMove: (to: SheetPosition, anchor: number | null) => void;
  onKey: (key: SheetKey, at: SheetPosition, rows: readonly number[]) => void;
  /** A `data-*` name for the grid, for tests and focus. */
  data: string;
}) {
  const ref = useRef<HTMLTableElement>(null);
  const row = Math.min(Math.max(active.row, 0), Math.max(rows.length - 1, 0));
  const col = Math.min(Math.max(active.col, 0), Math.max(columns.length - 1, 0));
  const from = anchor === null ? row : Math.min(anchor, row);
  const to = anchor === null ? row : Math.max(anchor, row);
  const selected = rows.length ? Array.from({ length: to - from + 1 }, (_, i) => from + i) : [];

  // Keep the focus on the active cell when it moves (only when the grid has it).
  const focusKey = `${String(row)}:${String(col)}`;
  useEffect(() => {
    const grid = ref.current;
    if (!grid?.contains(document.activeElement)) return;
    grid.querySelector<HTMLElement>(`[data-cell="${focusKey}"]`)?.focus();
  }, [focusKey]);

  const move = (r: number, c: number, extend: boolean) => {
    const nr = Math.min(Math.max(r, 0), rows.length - 1);
    const nc = Math.min(Math.max(c, 0), columns.length - 1);
    onMove({ row: nr, col: nc }, extend ? (anchor ?? row) : null);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!rows.length || !columns.length) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const done = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (e.altKey) return;
    if (ctrl && !e.shiftKey && e.key.toLowerCase() === 'd') {
      done();
      onKey('fillDown', { row, col }, selected);
      return;
    }
    switch (inlineKey(e)) {
      case 'ArrowDown':
        done();
        move(row + 1, col, e.shiftKey);
        return;
      case 'ArrowUp':
        done();
        move(row - 1, col, e.shiftKey);
        return;
      case 'ArrowRight':
        if (e.shiftKey || ctrl) return;
        done();
        move(row, col + 1, false);
        return;
      case 'ArrowLeft':
        if (e.shiftKey || ctrl) return;
        done();
        move(row, col - 1, false);
        return;
      case 'Home':
        done();
        if (ctrl) move(0, 0, false);
        else move(row, 0, false);
        return;
      case 'End':
        done();
        if (ctrl) move(rows.length - 1, columns.length - 1, false);
        else move(row, columns.length - 1, false);
        return;
      case ' ':
        if (ctrl) return;
        done();
        onKey('space', { row, col }, selected);
        return;
      case 'Enter':
        if (ctrl || e.shiftKey) return;
        done();
        onKey('enter', { row, col }, selected);
        return;
      case 'Delete':
      case 'Backspace':
        if (ctrl || e.shiftKey) return;
        done();
        onKey('delete', { row, col }, selected);
        return;
      default:
    }
  };

  return (
    <table
      ref={ref}
      className="qe-sheet-grid"
      role="grid"
      aria-label={label}
      aria-describedby={describedBy}
      aria-multiselectable="true"
      aria-rowcount={rows.length + 1 + (foot ? 1 : 0)}
      onKeyDown={onKeyDown}
      data-sheet-grid={data}
    >
      <thead>
        <tr role="row">
          <th role="columnheader" scope="col" className="qe-sheet-rowhead">
            {rowHeaderTitle}
          </th>
          {columns.map((c) => (
            <th
              key={c.key}
              role="columnheader"
              scope="col"
              className={c.className}
              data-column={c.key}
            >
              {c.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, ri) => {
          const isSel = ri >= from && ri <= to;
          return (
            <tr key={r.key} role="row" aria-selected={isSel} data-sheet-row={r.key}>
              <th role="rowheader" scope="row" className="qe-sheet-rowhead">
                {r.header}
              </th>
              {columns.map((c, ci) => {
                const info = cell(ri, ci);
                const here = ri === row && ci === col;
                return (
                  <td
                    key={c.key}
                    role="gridcell"
                    tabIndex={here ? 0 : -1}
                    data-cell={`${String(ri)}:${String(ci)}`}
                    data-column={c.key}
                    className={[info.className, here ? 'qe-sheet-active' : '']
                      .filter(Boolean)
                      .join(' ')}
                    onClick={(e) => {
                      move(ri, ci, e.shiftKey);
                    }}
                  >
                    {info.content}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
      {foot ? (
        <tfoot>
          <tr role="row">
            <td role="gridcell" className="qe-sheet-rowhead" />
            {columns.map((c, ci) => (
              <td key={c.key} role="gridcell" className="qe-sheet-foot" data-foot={c.key}>
                {foot(ci)}
              </td>
            ))}
          </tr>
        </tfoot>
      ) : null}
    </table>
  );
}
