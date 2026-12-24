// @vitest-environment jsdom
// Changing a table (table, info§5.142): rows and columns above, below, left and right, delete a row,
// a column or the table, the header row, the caption and the scope of a header cell. XSD-valid.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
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

describe('table editing', () => {
  it('adds a row above and below and a column left and right', async () => {
    const page = withTable(); // header + 2 body rows, 2 columns
    into(page, 1, 0);
    expect(page.run('table.insertRow', { where: 'below' })).toEqual({ ok: true });
    expect(page.run('table.insertRow', { where: 'above' })).toEqual({ ok: true });
    let text = await flat(page);
    expect(count(text, /<tr>/g)).toBe(5);
    expect(count(text, /<th /g)).toBe(2);
    // Below the header row is a body row.
    into(page, 0, 0);
    expect(page.run('table.insertRow', { where: 'below' })).toEqual({ ok: true });
    text = await flat(page);
    expect(count(text, /<th /g)).toBe(2);
    expect(count(text, /<tr>/g)).toBe(6);
    page.run('table.deleteRow'); // the new body row again, the cursor is in it
    into(page, 0, 0);
    expect(page.run('table.insertColumn', { where: 'right' })).toEqual({ ok: true });
    expect(page.run('table.insertColumn', { where: 'left' })).toEqual({ ok: true });
    text = await flat(page);
    expect(count(text, /<th /g)).toBe(4); // the header row grew with the columns
    expect(count(text, /<td>/g)).toBe(4 * 4);
  });

  it('deletes a row and a column, never the last ones, and the table', async () => {
    const page = withTable(2, 2); // header + 1 body row
    into(page, 1, 1);
    expect(page.run('table.deleteRow')).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.table.lastBodyRow',
    });
    expect(page.run('table.deleteColumn')).toEqual({ ok: true });
    into(page, 1, 0);
    expect(page.run('table.deleteColumn')).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.table.lastColumn',
    });
    into(page, 0, 0);
    expect(page.run('table.deleteRow')).toEqual({ ok: true }); // the header row takes its thead with it
    const text = await flat(page);
    expect(text).not.toContain('<thead>');
    expect(count(text, /<tr>/g)).toBe(1);
    expect(page.run('table.delete')).toEqual({ ok: true });
    expect(await flat(page)).not.toContain('<table>');
  });

  it('turns the header row off and on, and sets and removes a caption', async () => {
    const page = withTable(3, 2);
    into(page, 1, 0);
    expect(page.run('table.setHeader', { on: false })).toEqual({ ok: true });
    let text = await flat(page);
    expect(text).not.toContain('<thead>');
    expect(count(text, /<tr><td>/g)).toBe(3);
    expect(page.run('table.setHeader', { on: true })).toEqual({ ok: true });
    text = await flat(page);
    expect(text).toMatch(/<thead><tr><th scope="col"><p/);
    expect(count(text, /<tr>/g)).toBe(3);
    expect(page.run('table.setCaption', { text: 'Islands' })).toEqual({ ok: true });
    expect(await flat(page)).toContain('<table><caption>Islands</caption><thead>');
    expect(page.run('table.setCaption', { text: '' })).toEqual({ ok: true });
    expect(await flat(page)).not.toContain('<caption>');
  });

  it('the header row on with one body row keeps a body row', async () => {
    const page = withTable(1, 2); // header off by arguments below
    page.run('table.setHeader', { on: false });
    into(page, 0, 0);
    expect(page.run('table.setHeader', { on: true })).toEqual({ ok: true });
    const text = await flat(page);
    expect(text).toMatch(/<thead><tr><th scope="col"><p\/><\/th>/);
    expect(count(text, /<tbody><tr><td>/g)).toBe(1);
  });

  it('sets the scope of a header cell only', async () => {
    const page = withTable();
    into(page, 1, 0);
    expect(page.run('table.setScope', { scope: 'row' })).toMatchObject({ ok: false });
    into(page, 0, 1);
    expect(page.run('table.setScope', { scope: 'row' })).toEqual({ ok: true });
    expect(await flat(page)).toContain('<th scope="col"><p/></th><th scope="row">');
    expect(page.run('table.setScope', { scope: '' })).toEqual({ ok: true });
    expect(await flat(page)).toMatch(/<th><p\/><\/th><\/tr><\/thead>/);
  });

  it('[asi-3.0.1:table/@class | asi-3.0.1:td/@class | asi-3.0.1:th/@class] turns the lines of an existing table on and off', async () => {
    const page = withTable(); // inserted without lines
    into(page, 1, 0);
    expect(page.run('table.setBorders', { on: true })).toEqual({ ok: true });
    let text = await flat(page);
    expect(count(text, /class="qti-bordered"/g)).toBe(1 + 6);
    expect(page.run('table.setBorders', { on: false })).toEqual({ ok: true });
    text = await flat(page);
    expect(text).not.toContain('qti-bordered');
  });

  it('[asi-3.0.1:td] in a nested table the commands act on the inner table only', async () => {
    const page = withTable(2, 2);
    into(page, 1, 0);
    page.view.dispatch(page.view.state.tr.insertText('outer'));
    expect(
      page.run('insert.table', { rows: 2, columns: 2, header: false, bordered: false }),
    ).toEqual({ ok: true });
    // The cursor is in the first inner cell.
    page.view.dispatch(page.view.state.tr.insertText('inner'));
    expect(page.run('table.insertRow', { where: 'below' })).toEqual({ ok: true });
    expect(page.run('table.insertColumn', { where: 'right' })).toEqual({ ok: true });
    let text = await flat(page);
    expect(count(text, /<table>/g)).toBe(2);
    expect(count(text, /<tr>/g)).toBe(2 + 3); // outer (header and body row) + inner
    expect(count(text, /<th /g)).toBe(2);
    expect(count(text, /<td>/g)).toBe(2 + 9);
    expect(page.run('table.mergeRight')).toEqual({ ok: true });
    text = await flat(page);
    expect(count(text, /<td colspan="2">/g)).toBe(1);
    expect(count(text, /<td>/g)).toBe(2 + 7);
    let typed = 0;
    page.view.state.doc.descendants((node, pos) => {
      if (node.isText && node.text === 'inner') typed = pos;
    });
    select(page, typed);
    expect(page.run('table.selectRow')).toEqual({ ok: true });
    expect(page.run('table.clearCells')).toEqual({ ok: true });
    text = await flat(page);
    expect(text).not.toContain('inner');
    expect(text).toContain('<p>outer</p>');
    expect(page.run('table.delete')).toEqual({ ok: true });
    text = await flat(page);
    expect(count(text, /<table>/g)).toBe(1);
    expect(text).toContain('<p>outer</p>');
  });

  it('refuses outside a table', () => {
    const { page } = editor();
    select(page, 3);
    expect(page.run('table.deleteRow')).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.table.notIn',
    });
    expect(page.can('table.setCaption')).toMatchObject({ ok: false });
  });
});
