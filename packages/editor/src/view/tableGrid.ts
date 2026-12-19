import type { Node as PMNode } from '@tiptap/pm/model';
import { rowsOf, type RowAt } from './tableEdit';

/** The cells of a table on a grid: where each starts and which places it covers (rowspan never crosses a section). */
export const spanNumber = (v: unknown): number => {
  const n = typeof v === 'string' || typeof v === 'number' ? Number(v) : 1;
  return Number.isInteger(n) && n >= 1 ? n : 1;
};

export interface GridCell {
  readonly node: PMNode;
  /** Position before the cell. */
  readonly pos: number;
  readonly row: number;
  readonly column: number;
  readonly colspan: number;
  readonly rowspan: number;
}

export interface Grid {
  readonly rows: RowAt[];
  readonly cells: GridCell[];
  /** Which cell covers each place; null where nothing does (a ragged table). */
  readonly map: (GridCell | null)[][];
  readonly width: number;
}

/** Where every cell of the table starts and which places it covers. */
export function gridOf(table: PMNode, tablePos: number): Grid {
  const rows = rowsOf(table, tablePos);
  const sectionEnd = rows.map((r, i) => {
    let end = i;
    while (rows[end + 1]?.sectionPos === r.sectionPos) end += 1;
    return end;
  });
  const map: (GridCell | null)[][] = rows.map(() => []);
  const cells: GridCell[] = [];
  let width = 0;
  rows.forEach((row, r) => {
    let column = 0;
    row.node.forEach((cell, offset) => {
      while (map[r]?.[column]) column += 1;
      const colspan = spanNumber(cell.attrs['colspan']);
      const rowspan = Math.min(spanNumber(cell.attrs['rowspan']), (sectionEnd[r] ?? r) - r + 1);
      const g: GridCell = {
        node: cell,
        pos: row.pos + 1 + offset,
        row: r,
        column,
        colspan,
        rowspan,
      };
      cells.push(g);
      for (let dr = 0; dr < rowspan; dr += 1)
        for (let dc = 0; dc < colspan; dc += 1) {
          const line = map[r + dr];
          if (line) line[column + dc] = g;
        }
      column += colspan;
      width = Math.max(width, column);
    });
  });
  for (const line of map) for (let c = 0; c < width; c += 1) line[c] ??= null;
  return { rows, cells, map, width };
}
