import { closeHistory } from '@tiptap/pm/history';
import {
  DOMParser as PMDOMParser,
  DOMSerializer,
  Fragment,
  type Node as PMNode,
} from '@tiptap/pm/model';
import { Plugin, Selection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { nodeType } from '../page/schemaAccess';
import { CellSelection, clearCells, isCellSelection } from './cellSelection';
import type { CommandEnv } from './commands';
import { counted } from './countText';
import { registerPlugin } from './interactions/registry';
import { emptyLike, tableHere } from './tableEdit';
import {
  commit,
  coverAt,
  cursorEntry,
  dropEmptyRows,
  modelOf,
  type Entry,
  type Model,
} from './tableModel';

/**
 * Copy, cut and paste of cells (info§5.140). Copy and cut of a cell selection put an HTML table on the
 * clipboard (and the text with tabs), so it also works with Word and Excel. Paste in a table with an
 * HTML table or tab separated text on the clipboard:
 * - over a cell selection it fills the selected cells one by one; one cell fills them all;
 * - in a cell without a selection it overwrites from that cell on and adds rows and columns where the
 *   pasted block is larger than the table.
 * Merged cells of the clipboard (`colspan`, `rowspan`) are kept. A merged cell of the table that the block
 * touches is split first. Over a selection a block that is larger than the selection, or that has a cell
 * spanning the header and the body, is refused with the reason.
 */

const MAX_CELLS = 2000;

/** What the selected cells look like on the clipboard. */
export function clipboardOf(
  doc: Document,
  sel: CellSelection,
  serializer: DOMSerializer,
): { html: string; text: string } {
  const table = doc.createElement('table');
  const body = doc.createElement('tbody');
  table.appendChild(body);
  const lines: string[] = [];
  for (let r = sel.rect.top; r <= sel.rect.bottom; r += 1) {
    const tr = doc.createElement('tr');
    const texts: string[] = [];
    for (const c of sel.cells.filter((x) => x.row === r)) {
      const el = doc.createElement(c.node.type.name === 'table_header' ? 'th' : 'td');
      if (c.colspan > 1) el.setAttribute('colspan', String(c.colspan));
      if (c.rowspan > 1) el.setAttribute('rowspan', String(c.rowspan));
      el.appendChild(serializer.serializeFragment(c.node.content, { document: doc }));
      tr.appendChild(el);
      texts.push(el.textContent.replace(/\s+/g, ' ').trim());
    }
    body.appendChild(tr);
    lines.push(texts.join('\t'));
  }
  return { html: table.outerHTML, text: lines.join('\n') };
}

/** A cell of a block from the clipboard, with the places it covers. */
export interface BlockCell {
  readonly row: number;
  readonly column: number;
  readonly colspan: number;
  readonly rowspan: number;
  /** `null` is an empty cell. */
  readonly content: Fragment | null;
}
/** A block of cells from the clipboard. */
export interface Block {
  readonly rows: number;
  readonly columns: number;
  readonly cells: readonly BlockCell[];
}

const paragraphs = (text: string): Fragment | null => {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  if (lines.every((l) => l === '')) return null;
  const para = nodeType('paragraph');
  return Fragment.from(
    lines.filter((l) => l !== '').map((l) => para.create(null, para.schema.text(l))),
  );
};

const cellContent = (cell: Element, view: EditorView): Fragment | null => {
  try {
    const node = PMDOMParser.fromSchema(view.state.schema).parse(cell, {
      topNode: nodeType('table_cell').create(),
    });
    const text = node.textContent.trim();
    // Cells with only layout and no text and no object stay empty.
    return text === '' && node.childCount === 1 && node.child(0).content.size === 0
      ? null
      : node.content;
  } catch {
    return paragraphs(cell.textContent);
  }
};

/** The first table of an HTML text as a block of cells (merged cells kept), or null when there is none. */
export function blockFromHtml(html: string, view: EditorView): Block | null {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const table = doc.querySelector('table');
  if (!table) return null;
  const rowsIn = Array.from(table.rows);
  const taken = new Set<string>();
  const cells: BlockCell[] = [];
  let width = 0;
  rowsIn.forEach((row, r) => {
    let c = 0;
    for (const cell of Array.from(row.cells)) {
      while (taken.has(`${String(r)}:${String(c)}`)) c += 1;
      const cols = Math.min(
        Math.max(Number.parseInt(cell.getAttribute('colspan') ?? '1', 10) || 1, 1),
        100,
      );
      // A row span stops at the last row of the table (Excel and Word write `rowspan="0"` or too many).
      const rows = Math.min(
        Math.max(Number.parseInt(cell.getAttribute('rowspan') ?? '1', 10) || 1, 1),
        rowsIn.length - r,
      );
      for (let dr = 0; dr < rows; dr += 1)
        for (let dc = 0; dc < cols; dc += 1) taken.add(`${String(r + dr)}:${String(c + dc)}`);
      cells.push({
        row: r,
        column: c,
        colspan: cols,
        rowspan: rows,
        content: cellContent(cell, view),
      });
      c += cols;
      width = Math.max(width, c);
    }
  });
  return cells.length > 0 ? { rows: rowsIn.length, columns: width, cells } : null;
}

/** Tab separated text (a spreadsheet) as a block of cells. */
export function blockFromText(text: string): Block | null {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
  const columns = Math.max(...lines.map((l) => l.split('\t').length));
  const cells: BlockCell[] = [];
  lines.forEach((l, row) => {
    l.split('\t').forEach((t, column) => {
      cells.push({ row, column, colspan: 1, rowspan: 1, content: paragraphs(t) });
    });
  });
  return cells.length > 0 ? { rows: lines.length, columns, cells } : null;
}

/** Rows below the last row of the last body section. */
function addRows(m: Model, count: number): void {
  let last = -1;
  m.rows.forEach((r, i) => {
    if (m.sections[r.section]?.type.name === 'table_body') last = i;
  });
  const rowInfo = m.rows[last];
  if (!rowInfo) return;
  for (let n = 0; n < count; n += 1) {
    const at = last + 1 + n;
    for (const e of m.entries) if (e.row >= at) e.row += 1;
    m.rows.splice(at, 0, {
      node: rowInfo.node.type.create({ ...rowInfo.node.attrs, id: null }),
      section: rowInfo.section,
    });
    for (let c = 0; c < m.width; c += 1) {
      const ref = coverAt(m, last, c);
      if (ref)
        m.entries.push({ node: emptyLike(ref.node), row: at, column: c, colspan: 1, rowspan: 1 });
    }
  }
}

/** Columns right of the last column. */
function addColumns(m: Model, count: number): void {
  for (let n = 0; n < count; n += 1) {
    for (let r = 0; r < m.rows.length; r += 1) {
      const ref = coverAt(m, r, m.width - 1);
      if (ref)
        m.entries.push({
          node: emptyLike(ref.node),
          row: r,
          column: m.width,
          colspan: 1,
          rowspan: 1,
        });
    }
    m.width += 1;
  }
}

/**
 * Lays the cells of a block on the table from (top, left). A merged cell of the table that the block
 * touches is split first; a merged cell of the block stays merged. Returns the reason key when a
 * cell of the block would span the header and the body (or the footer).
 */
function placeBlock(m: Model, top: number, left: number, block: Block): string | null {
  const sectionOf = (r: number) => m.rows[r]?.section;
  for (const cell of block.cells)
    for (let dr = 1; dr < cell.rowspan; dr += 1)
      if (sectionOf(top + cell.row + dr) !== sectionOf(top + cell.row))
        return 'editor.page.cmd.table.pasteSections';
  const inRegion = (r: number, c: number) =>
    r >= top && r < top + block.rows && c >= left && c < left + block.columns;
  const touches = (e: Entry) => {
    for (let dr = 0; dr < e.rowspan; dr += 1)
      for (let dc = 0; dc < e.colspan; dc += 1)
        if (inRegion(e.row + dr, e.column + dc)) return true;
    return false;
  };
  // Split the merged cells the block touches into single cells.
  const split: Entry[] = [];
  for (const e of m.entries) {
    if (!touches(e) || (e.colspan === 1 && e.rowspan === 1)) {
      split.push(e);
      continue;
    }
    for (let dr = 0; dr < e.rowspan; dr += 1)
      for (let dc = 0; dc < e.colspan; dc += 1)
        split.push({
          node: dr === 0 && dc === 0 ? e.node : emptyLike(e.node),
          row: e.row + dr,
          column: e.column + dc,
          colspan: 1,
          rowspan: 1,
        });
  }
  // The single cells in the region make room; their kinds (td or th) go to the new cells.
  const kindAt = new Map<string, PMNode>();
  m.entries = split.filter((e) => {
    if (!inRegion(e.row, e.column)) return true;
    kindAt.set(`${String(e.row)}:${String(e.column)}`, e.node);
    return false;
  });
  const para = nodeType('paragraph').create();
  const covered = new Set<string>();
  for (const cell of block.cells) {
    const row = top + cell.row;
    const column = left + cell.column;
    const base = kindAt.get(`${String(row)}:${String(column)}`);
    if (!base) continue;
    m.entries.push({
      node: base.type.create(
        emptyLike(base).attrs,
        cell.content && cell.content.size > 0 ? cell.content : Fragment.from(para),
      ),
      row,
      column,
      colspan: cell.colspan,
      rowspan: cell.rowspan,
    });
    for (let dr = 0; dr < cell.rowspan; dr += 1)
      for (let dc = 0; dc < cell.colspan; dc += 1)
        covered.add(`${String(row + dr)}:${String(column + dc)}`);
  }
  // Places the block does not cover (a ragged table on the clipboard) get an empty cell.
  for (const [key, base] of kindAt) {
    if (covered.has(key)) continue;
    const [r, c] = key.split(':').map(Number);
    if (r !== undefined && c !== undefined)
      m.entries.push({ node: emptyLike(base), row: r, column: c, colspan: 1, rowspan: 1 });
  }
  dropEmptyRows(m);
  return null;
}

/** Puts a block of cells in the table at the selection. Returns false when the paste did not take place. */
export function pasteBlock(view: EditorView, env: CommandEnv, block: Block): boolean {
  const here = tableHere(view.state);
  if (!here) return false;
  const m = modelOf(here.table, here.pos);
  const sel = view.state.selection;
  const only = block.cells.length === 1 && block.rows * block.columns === 1;
  if (block.rows * block.columns > MAX_CELLS) return false;
  let top: number;
  let left: number;
  if (isCellSelection(sel)) {
    top = sel.rect.top;
    left = sel.rect.left;
    if (only) {
      const content = block.cells[0]?.content;
      const para = nodeType('paragraph').create();
      const written = new Set<Entry>();
      for (let r = sel.rect.top; r <= sel.rect.bottom; r += 1)
        for (let c = sel.rect.left; c <= sel.rect.right; c += 1) {
          const target = coverAt(m, r, c);
          if (!target || written.has(target)) continue;
          written.add(target);
          target.node = target.node.type.create(
            target.node.attrs,
            content && content.size > 0 ? content : Fragment.from(para),
          );
        }
      const first = coverAt(m, top, left);
      const last = coverAt(m, sel.rect.bottom, sel.rect.right);
      if (!first || !last) return false;
      commit(view, m, first, [first, last]);
      env.callbacks.announce(
        env.t('editor.page.cmd.table.cellsPasted', {
          cells: counted(env, 'cells', written.size),
        }),
      );
      return true;
    }
    if (block.rows > sel.rows || block.columns > sel.columns) {
      env.callbacks.status(
        env.t('editor.page.cmd.table.pasteTooBig', {
          rows: counted(env, 'rows', block.rows),
          columns: counted(env, 'columns', block.columns),
          selectedRows: counted(env, 'rows', sel.rows),
          selectedColumns: counted(env, 'columns', sel.columns),
        }),
      );
      return true;
    }
  } else {
    const at = cursorEntry(m, view)?.entry;
    if (!at) return false;
    top = at.row;
    left = at.column;
    addRows(m, Math.max(0, top + block.rows - m.rows.length));
    addColumns(m, Math.max(0, left + block.columns - m.width));
  }
  const refused = placeBlock(m, top, left, block);
  if (refused) {
    env.callbacks.status(env.t(refused));
    return true;
  }
  const first = coverAt(m, top, left);
  const last = coverAt(
    m,
    Math.min(top + block.rows - 1, m.rows.length - 1),
    left + block.columns - 1,
  );
  if (!first || !last) return false;
  commit(view, m, first, [first, last]);
  env.callbacks.announce(
    env.t('editor.page.cmd.table.cellsPasted', {
      cells: counted(env, 'cells', block.cells.length),
    }),
  );
  return true;
}

const stop = (event: Event): void => {
  event.preventDefault();
  event.stopPropagation();
};

registerPlugin((env: CommandEnv) => {
  const copy = (view: EditorView, event: Event, cut: boolean): boolean => {
    const data = (event as ClipboardEvent).clipboardData;
    const sel = view.state.selection;
    if (!data || !isCellSelection(sel)) return false;
    const { html, text } = clipboardOf(
      view.dom.ownerDocument,
      sel,
      DOMSerializer.fromSchema(view.state.schema),
    );
    data.setData('text/html', html);
    data.setData('text/plain', text);
    stop(event);
    if (cut) {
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
    }
    return true;
  };
  return new Plugin({
    props: {
      handleDOMEvents: {
        copy: (view, event) => copy(view, event, false),
        cut: (view, event) => copy(view, event, true),
        paste(view, event) {
          const data = event.clipboardData;
          if (!data || !tableHere(view.state)) return false;
          const html = data.getData('text/html');
          const text = data.getData('text/plain');
          const selected = isCellSelection(view.state.selection);
          let block = html ? blockFromHtml(html, view) : null;
          // Text with tabs (a spreadsheet export) fills cells from the cursor; text without tabs goes into the
          // cells only over a selection of cells.
          if (!block && text !== '' && (selected || text.includes('\t')))
            block = blockFromText(text);
          if (!block) return false;
          // One cell of text pasted in a cell is ordinary text.
          if (!selected && block.cells.length === 1 && block.rows * block.columns === 1)
            return false;
          if (!pasteBlock(view, env, block)) return false;
          stop(event);
          return true;
        },
      },
    },
  });
});
