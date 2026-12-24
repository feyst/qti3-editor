// @vitest-environment jsdom
// Merging and splitting cells (td/th colspan, rowspan), the header column (th scope=row) and column
// groups (colgroup, col, span) of a table (info§5.140.5, §5.140.6, §5.31.1, §5.32.1; ADR 0066). Every result is XSD-valid.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { CellSelection } from '../src/view/cellSelection';
import { colgroupsOf, withColumnWidth } from '../src/view/tableSpan';
import { createPageEditor } from '../src/view/createPageEditor';
import type { DialogRequest, PageEditorCallbacks } from '../src/view/types';
import { validateXsd } from './helpers';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="k" title="K" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <p>Read the map of the island</p>
  </qti-item-body>
</qti-assessment-item>`;

function editor() {
  const dialogs: DialogRequest[] = [];
  const noop = () => undefined;
  const callbacks: PageEditorCallbacks = {
    announce: noop,
    status: noop,
    onChange: noop,
    onSelection: noop,
    onPasteReport: noop,
    requestDialog: (r) => dialogs.push(r),
    requestBlockMenu: noop,
    requestLeave: noop,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const page = createPageEditor(mount, {
    item: parseItem(ITEM),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  return { page, dialogs };
}
type Page = ReturnType<typeof editor>['page'];

const select = (page: Page, from: number, to = from) => {
  page.view.dispatch(
    page.view.state.tr.setSelection(TextSelection.create(page.view.state.doc, from, to)),
  );
};
const xml = async (page: Page) => {
  const text = serializeItem(page.currentItem());
  const result = await validateXsd({ item: text });
  expect(result['item']?.valid, `${result['item']?.errors.join('\n') ?? ''}\n${text}`).toBe(true);
  return text;
};

/** Puts the cursor in cell (row, column) of the first table; rows count `thead` rows first. */
function into(page: Page, row: number, column: number) {
  let found = -1;
  let r = 0;
  page.view.state.doc.descendants((node, pos) => {
    if (node.type.name === 'table_row') {
      if (r === row) {
        let offset = 0;
        for (let i = 0; i < column; i += 1) offset += node.child(i).nodeSize;
        found = pos + 1 + offset + 2;
      }
      r += 1;
    }
    return found < 0;
  });
  select(page, found);
}
const flat = async (page: Page) => (await xml(page)).replace(/>\s+</g, '><');
const count = (text: string, re: RegExp) => text.match(re)?.length ?? 0;

function withTable(rows = 3, columns = 2) {
  const e = editor();
  select(e.page, 3);
  e.page.run('insert.table', { rows, columns, header: true, caption: '', bordered: false });
  return e.page;
}

describe('table cells: merge, split, header column, column groups', () => {
  it('merges a cell with the cell to the right and below, and splits it again', async () => {
    const page = withTable(3, 3); // header + 2 body rows, 3 columns
    into(page, 1, 0);
    expect(page.run('table.mergeRight')).toEqual({ ok: true });
    let text = await flat(page);
    expect(text).toMatch(/<td colspan="2">/);
    expect(count(text, /<tr>(<td[^>]*>.*?<\/td>)+<\/tr>/g)).toBe(2);
    expect(page.run('table.mergeBelow')).toEqual({ ok: true });
    text = await flat(page);
    expect(text).toMatch(/<td colspan="2" rowspan="2">|<td rowspan="2" colspan="2">/);
    // The cursor is in the merged cell; split gives every place its own cell again.
    expect(page.run('table.split')).toEqual({ ok: true });
    text = await flat(page);
    expect(text).not.toMatch(/colspan|rowspan/);
    expect(count(text, /<td>/g)).toBe(6);
    expect(page.run('table.split')).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.table.notMerged',
    });
  });

  it('keeps the text of the cells it merges, and sets the spans directly', async () => {
    const page = withTable(2, 3);
    into(page, 1, 0);
    page.view.dispatch(page.view.state.tr.insertText('left'));
    into(page, 1, 1);
    page.view.dispatch(page.view.state.tr.insertText('middle'));
    into(page, 1, 0);
    expect(page.run('table.setSpan', { colspan: '2' })).toEqual({ ok: true });
    const text = await flat(page);
    expect(text).toContain('<td colspan="2"><p>left</p><p>middle</p></td>');
    expect(page.run('table.setSpan', { colspan: 1 })).toEqual({ ok: true });
    expect(await flat(page)).not.toMatch(/colspan/);
  });

  it('refuses a merge that leaves the table, hits another merged cell or empties a row', async () => {
    const page = withTable(3, 2); // header + 2 body rows
    into(page, 1, 1);
    expect(page.run('table.mergeRight')).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.table.noCellRight',
    });
    into(page, 2, 0);
    expect(page.run('table.mergeBelow')).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.table.noCellBelow',
    });
    // The header row is a section of its own: a cell cannot span into the body.
    into(page, 0, 0);
    expect(page.run('table.mergeBelow')).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.table.spanOutsideRows',
    });
    // Merging all cells of a body row with the row below leaves no row without a cell of its own.
    into(page, 1, 0);
    expect(page.run('table.mergeBelow')).toEqual({ ok: true });
    into(page, 1, 1);
    expect(page.run('table.mergeBelow')).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.table.spanEmptyRow',
    });
    // A cell next to the tall merged cell: setting a span over it is refused.
    into(page, 1, 1);
    expect(page.run('table.setSpan', { colspan: 2 })).toMatchObject({ ok: false });
    await xml(page);
  });

  it('checks the merge entries of the block menu', () => {
    const page = withTable(3, 3);
    into(page, 1, 0);
    expect(page.can('table.mergeRight')).toEqual({ ok: true });
    expect(page.can('table.split')).toMatchObject({ ok: false });
    page.run('table.mergeRight');
    expect(page.can('table.split')).toEqual({ ok: true });
    expect(page.can('table.insertRow')).toEqual({ ok: true });
  });

  it('adds a column next to and through a merged cell, and a span grows with it', async () => {
    const page = withTable(4, 3); // header + 3 body rows
    into(page, 1, 0);
    page.run('table.mergeRight'); // row 1: one cell over columns 0 and 1, then column 2
    into(page, 2, 1);
    expect(page.run('table.insertColumn', { where: 'left' })).toEqual({ ok: true });
    let text = await flat(page);
    expect(text).toContain('<td colspan="3">');
    expect(count(text, /<td>/g)).toBe(1 + 4 + 4); // row 1: its 1 plain cell; rows 2 and 3: 4 each
    expect(count(text, /<th /g)).toBe(4);
    // Right of the merged cell: it keeps its span and every row gets a cell.
    into(page, 1, 0);
    expect(page.run('table.insertColumn', { where: 'right' })).toEqual({ ok: true });
    text = await flat(page);
    expect(text).toContain('<td colspan="3">');
    expect(count(text, /<td>/g)).toBe(2 + 5 + 5);
  });

  it('adds a row through a merged cell and it grows; deletes a row and the merged cell moves on', async () => {
    const page = withTable(4, 2); // header + 3 body rows
    into(page, 1, 0);
    page.run('table.mergeBelow'); // rows 1 and 2, column 0
    into(page, 2, 0); // the second row now has one cell: column 1
    expect(page.run('table.insertRow', { where: 'above' })).toEqual({ ok: true });
    let text = await flat(page);
    expect(text).toContain('<td rowspan="3">');
    expect(count(text, /<tr>/g)).toBe(5);
    // Delete the first body row: the tall cell starts in the next row with one row less.
    into(page, 1, 0);
    expect(page.run('table.deleteRow')).toEqual({ ok: true });
    text = await flat(page);
    expect(text).toContain('<td rowspan="2">');
    expect(count(text, /<tr>/g)).toBe(4);
    // Insert below the tall cell: it is outside the span.
    into(page, 1, 0);
    expect(page.run('table.insertRow', { where: 'below' })).toEqual({ ok: true });
    text = await flat(page);
    expect(text).toContain('<td rowspan="2">');
    expect(count(text, /<tr>/g)).toBe(5);
  });

  it('deletes a column that a merged cell covers, and the merged cell itself', async () => {
    const page = withTable(3, 3);
    into(page, 1, 0);
    page.run('table.mergeRight');
    into(page, 2, 1);
    expect(page.run('table.deleteColumn')).toEqual({ ok: true });
    let text = await flat(page);
    expect(text).not.toMatch(/colspan/); // the merged cell had two columns, one is left
    expect(count(text, /<td>/g)).toBe(2 + 2);
    // The merged cell was one column wide again: delete its column, the last other one stays.
    into(page, 1, 0);
    expect(page.run('table.deleteColumn')).toEqual({ ok: true });
    text = await flat(page);
    expect(count(text, /<td>/g)).toBe(2);
    expect(page.run('table.deleteColumn')).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.table.lastColumn',
    });
    // A whole merged cell goes with its columns.
    const other = withTable(3, 4);
    into(other, 1, 1);
    other.run('table.mergeRight'); // columns 1 and 2
    into(other, 1, 1);
    expect(other.run('table.deleteColumn')).toEqual({ ok: true });
    text = await flat(other);
    expect(count(text, /<td>/g)).toBe(2 * 2);
    expect(count(text, /<th /g)).toBe(2);
  });

  it('removes a row that only had cells in a deleted column', async () => {
    const page = withTable(4, 2); // header + 3 body rows
    into(page, 1, 0);
    page.run('table.mergeBelow'); // column 0, rows 1 and 2
    into(page, 2, 0); // row 2 has a single cell, column 1
    expect(page.run('table.deleteColumn')).toEqual({ ok: true });
    const text = await flat(page);
    // Row 2 had only the cell of column 1, and the tall cell (column 0) is its other cell; one column is left.
    expect(count(text, /<tr>/g)).toBeGreaterThanOrEqual(3);
    expect(text).not.toContain('<tr></tr>');
  });
  it('[asi-3.0.1:th/@scope] turns the first column of the body rows into header cells and back', async () => {
    const page = withTable(3, 2);
    into(page, 1, 1);
    expect(page.run('table.setHeaderColumn', { on: true })).toEqual({ ok: true });
    let text = await flat(page);
    expect(count(text, /<th scope="row">/g)).toBe(2);
    expect(count(text, /<th scope="col">/g)).toBe(2);
    page.run('table.setScope', { scope: 'row' });
    expect(page.run('table.setHeaderColumn', { on: false })).toEqual({ ok: true });
    text = await flat(page);
    expect(text).not.toContain('scope="row"');
    expect(count(text, /<th /g)).toBe(2);
  });

  it('[asi-3.0.1:colgroup/@span | asi-3.0.1:col/@span] sets column groups with span and col elements and removes them', async () => {
    const page = withTable(2, 4);
    into(page, 1, 0);
    expect(
      page.run('table.setColgroups', {
        groups: [{ span: 2 }, { cols: [1, 1, 2] }],
      }),
    ).toMatchObject({ ok: false, reasonKey: 'editor.page.cmd.table.colgroupTooWide' });
    expect(page.run('table.setColgroups', { groups: [{ span: 2 }, { cols: [1, 1] }] })).toEqual({
      ok: true,
    });
    let text = await flat(page);
    expect(text).toContain('<colgroup span="2"/><colgroup><col/><col/></colgroup>');
    // Before the header row, after the caption.
    expect(text.indexOf('<colgroup')).toBeLessThan(text.indexOf('<thead>'));
    expect(page.run('table.setColgroups', { groups: [{ cols: [3] }] })).toEqual({ ok: true });
    text = await flat(page);
    expect(text).toContain('<colgroup><col span="3"/></colgroup>');
    expect(page.run('table.setColgroups', { groups: [] })).toEqual({ ok: true });
    expect(await flat(page)).not.toContain('colgroup');
  });

  it('[asi-3.0.1:col/@class | asi-3.0.1:colgroup/@class | vocab§2.8] sets a width class on a column group and a column, and keeps other attributes', async () => {
    const page = withTable(2, 4);
    into(page, 1, 0);
    expect(
      page.run('table.setColgroups', {
        groups: [
          { span: 2, classes: withColumnWidth([], 'qti-width-1-2') },
          { cols: [1, 1], colClasses: [['qti-width-1-4'], []] },
        ],
      }),
    ).toEqual({ ok: true });
    const text = await flat(page);
    expect(text).toContain('<colgroup class="qti-width-1-2" span="2"/>');
    expect(text).toContain('<col class="qti-width-1-4"/><col/>');
    const model = colgroupsOf(page.view.state.doc.child(1));
    expect(model[0]?.classes).toEqual(['qti-width-1-2']);
    expect(withColumnWidth(['qti-bordered', 'qti-width-1-2'], 'qti-width-1-3')).toEqual([
      'qti-bordered',
      'qti-width-1-3',
    ]);
    expect(withColumnWidth(['qti-width-1-2'], '')).toEqual([]);
  });

  it('turns the header row on and off in a table with merged cells', async () => {
    const page = withTable(4, 3); // header + 3 body rows
    expect(page.run('table.setHeader', { on: false })).toEqual({ ok: true }); // 4 body rows
    into(page, 0, 0);
    page.run('table.mergeBelow'); // column 0, rows 0 and 1
    into(page, 2, 0);
    page.run('table.mergeRight'); // row 2, columns 0 and 1
    expect(page.run('table.setHeader', { on: true })).toEqual({ ok: true });
    let text = await flat(page);
    expect(text).toMatch(/<thead><tr><th scope="col">/);
    expect(count(text, /<th scope="col">/g)).toBe(3);
    // The tall cell is cut at the header; its rest goes on in the first body row.
    expect(text).not.toContain('rowspan');
    expect(count(text, /<tr>/g)).toBe(4);
    expect(text).toContain('<td colspan="2">');
    // Off: the header cells are plain cells again, in the body.
    expect(page.run('table.setHeader', { on: false })).toEqual({ ok: true });
    text = await flat(page);
    expect(text).not.toContain('<thead>');
    expect(text).not.toContain('<th ');
    expect(count(text, /<tr>/g)).toBe(4);
    await xml(page);
  });

  it('keeps a header column when the header row goes on and off', async () => {
    const page = withTable(3, 2);
    into(page, 1, 0);
    page.run('table.setHeaderColumn', { on: true });
    expect(page.run('table.setHeader', { on: false })).toEqual({ ok: true });
    let text = await flat(page);
    expect(count(text, /<th scope="row">/g)).toBe(2);
    expect(page.run('table.setHeader', { on: true })).toEqual({ ok: true });
    text = await flat(page);
    expect(count(text, /<th scope="row">/g)).toBe(2);
    expect(count(text, /<th scope="col">/g)).toBe(2);
    await xml(page);
  });

  it('selects a rectangle of cells, merges them and clears them', async () => {
    const page = withTable(4, 3); // header + 3 body rows
    const cellPos = (row: number, column: number): number => {
      let found = -1;
      let r = 0;
      page.view.state.doc.descendants((node, pos) => {
        if (node.type.name === 'table_row') {
          if (r === row) {
            let offset = 0;
            for (let i = 0; i < column; i += 1) offset += node.child(i).nodeSize;
            found = pos + 1 + offset;
          }
          r += 1;
        }
        return found < 0;
      });
      return found;
    };
    const selectCells = (a: [number, number], b: [number, number]) => {
      page.view.dispatch(
        page.view.state.tr.setSelection(
          CellSelection.fromPositions(page.view.state.doc, cellPos(...a), cellPos(...b)),
        ),
      );
    };
    expect(page.run('table.merge')).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.table.noCellSelection',
    });
    // Two body rows and two columns: one cell with colspan 2 and rowspan 2.
    selectCells([1, 0], [2, 1]);
    const sel = page.view.state.selection;
    expect(sel instanceof CellSelection && sel.cells).toHaveLength(4);
    expect(sel.toJSON()).toMatchObject({ type: 'qtiCells' });
    expect(page.can('table.merge')).toEqual({ ok: true });
    expect(page.run('table.merge')).toEqual({ ok: true });
    let text = await flat(page);
    expect(text).toMatch(/<td (colspan="2" rowspan="2"|rowspan="2" colspan="2")>/);
    expect(page.view.state.selection instanceof CellSelection).toBe(false);
    // A selection that touches a merged cell grows to the whole of it.
    selectCells([1, 0], [1, 0]);
    const one = page.view.state.selection;
    expect(one instanceof CellSelection && one.cells).toHaveLength(1);
    // Across the header and the body: refused, a cell does not span sections.
    selectCells([0, 0], [1, 0]);
    expect(page.run('table.merge')).toMatchObject({ ok: false });
    // Clear: the text of the selected cells goes, the cells stay.
    selectCells([3, 0], [3, 2]);
    page.view.dispatch(page.view.state.tr.insertText('x', cellPos(3, 0) + 2));
    selectCells([3, 0], [3, 2]);
    expect(page.run('table.clearCells')).toEqual({ ok: true });
    text = await flat(page);
    expect(text).not.toContain('>x<');
    expect(count(text, /<tr>/g)).toBe(4);
    await xml(page);
  });
});
