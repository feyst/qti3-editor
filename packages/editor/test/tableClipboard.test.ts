// @vitest-environment jsdom
// Copy, cut and paste of cells (td/th) in a table (info§5.140): an HTML table on the clipboard, over a
// cell selection and from a cell, with rows and columns added where needed. Every result is XSD-valid.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { CellSelection } from '../src/view/cellSelection';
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
  const statuses: string[] = [];
  const noop = () => undefined;
  const callbacks: PageEditorCallbacks = {
    announce: noop,
    status: (m) => statuses.push(m),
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
  return { page, dialogs, statuses };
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

const flat = async (page: Page) => (await xml(page)).replace(/>\s+</g, '><');
const count = (text: string, re: RegExp) => text.match(re)?.length ?? 0;

function clip(initial: Record<string, string> = {}) {
  const store: Record<string, string> = { ...initial };
  return {
    store,
    data: {
      getData: (t: string) => store[t] ?? '',
      setData: (t: string, v: string) => {
        store[t] = v;
      },
    },
  };
}
function fire(page: Page, type: 'copy' | 'cut' | 'paste', data: ReturnType<typeof clip>['data']) {
  const ev = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'clipboardData', { value: data });
  page.view.dom.dispatchEvent(ev);
  return ev;
}
function cellPos(page: Page, row: number, column: number): number {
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
}
const selectCells = (page: Page, a: [number, number], b: [number, number]) => {
  page.view.dispatch(
    page.view.state.tr.setSelection(
      CellSelection.fromPositions(page.view.state.doc, cellPos(page, ...a), cellPos(page, ...b)),
    ),
  );
};
const type = (page: Page, row: number, column: number, text: string) => {
  select(page, cellPos(page, row, column) + 2);
  page.view.dispatch(page.view.state.tr.insertText(text));
};
let statuses: string[] = [];
function withTable(rows = 3, columns = 3, header = false) {
  const e = editor();
  statuses = e.statuses;
  select(e.page, 3);
  e.page.run('insert.table', { rows, columns, header, caption: '', bordered: false });
  return e.page;
}

describe('cells on the clipboard', () => {
  it('copies and cuts a cell selection as an HTML table and as text with tabs', async () => {
    const page = withTable(3, 3);
    type(page, 0, 0, 'a');
    type(page, 0, 1, 'b');
    type(page, 1, 0, 'c');
    type(page, 1, 1, 'd');
    selectCells(page, [0, 0], [1, 1]);
    const c = clip();
    const ev = fire(page, 'copy', c.data);
    expect(ev.defaultPrevented).toBe(true);
    expect(c.store['text/html']).toMatch(
      /^<table><tbody><tr><td><p>a<\/p><\/td><td><p>b<\/p><\/td><\/tr><tr><td><p>c/,
    );
    expect(c.store['text/plain']).toBe('a\tb\nc\td');
    expect(await flat(page)).toContain('<p>a</p>');
    // Cut takes the text away and leaves the cells.
    selectCells(page, [0, 0], [1, 1]);
    fire(page, 'cut', clip().data);
    const text = await flat(page);
    expect(text).not.toMatch(/<p>[abcd]<\/p>/);
    expect(count(text, /<tr>/g)).toBe(3);
  });

  it('pastes a block from a cell and adds the rows and columns it needs', async () => {
    const page = withTable(2, 2);
    select(page, cellPos(page, 0, 1) + 2);
    const html =
      '<table><tr><td>1</td><td>2</td><td>3</td></tr><tr><td>4</td><td>5</td><td>6</td></tr><tr><td>7</td><td>8</td><td>9</td></tr></table>';
    const c = clip({ 'text/html': html, 'text/plain': '1' });
    expect(fire(page, 'paste', c.data).defaultPrevented).toBe(true);
    const text = await flat(page);
    // From the second column on: 3 columns more than there was room for, 1 row more.
    expect(count(text, /<tr>/g)).toBe(3);
    expect(count(text, /<td>/g)).toBe(3 * 4);
    expect(text).toContain('<td><p>1</p></td><td><p>2</p></td><td><p>3</p></td>');
    expect(text).toContain('<p>9</p>');
    // The pasted block is selected as cells.
    const sel = page.view.state.selection;
    expect(sel instanceof CellSelection && sel.cells.length).toBe(9);
  });

  it('fills a selection cell by cell, one cell fills them all, a larger block is refused', async () => {
    const page = withTable(3, 3);
    selectCells(page, [0, 0], [1, 1]);
    fire(
      page,
      'paste',
      clip({ 'text/html': '<table><tr><td>x</td></tr></table>', 'text/plain': 'x' }).data,
    );
    let text = await flat(page);
    expect(count(text, /<p>x<\/p>/g)).toBe(4);
    selectCells(page, [1, 1], [2, 2]);
    const before = await flat(page);
    fire(
      page,
      'paste',
      clip({
        'text/html': '<table><tr><td>p</td><td>q</td><td>r</td></tr></table>',
        'text/plain': 'p\tq\tr',
      }).data,
    );
    text = await flat(page);
    expect(text).toBe(before);
    expect(statuses.at(-1)).toBe('editor.page.cmd.table.pasteTooBig');
    // Tab separated text (no HTML table) goes into a selection too.
    selectCells(page, [0, 0], [0, 2]);
    fire(page, 'paste', clip({ 'text/plain': '7\t8\t9\n' }).data);
    text = await flat(page);
    expect(text).toContain('<p>7</p></td><td><p>8</p></td><td><p>9</p>');
    await xml(page);
  });

  it('reads a table as Excel and Word write it, merged cells included, and leaves other text alone', async () => {
    const page = withTable(3, 3);
    select(page, cellPos(page, 0, 0) + 2);
    const html =
      '<html><body><!--StartFragment--><table class=MsoTableGrid style="border:none"><tr style="height:15pt"><td class=xl65 style="width:48pt" colspan=2>wide</td><td class=xl66>z</td></tr><tr><td rowspan=2>tall</td><td>y</td><td><p class=MsoNormal><b>bold</b></p></td></tr></table><!--EndFragment--></body></html>';
    fire(page, 'paste', clip({ 'text/html': html, 'text/plain': 'wide\tz' }).data);
    const text = await flat(page);
    expect(text).toMatch(/<td colspan="2"><p>wide<\/p>/);
    expect(text).toContain('<p>tall</p>');
    expect(text).toContain('bold');
    await xml(page);
    // One piece of text in a cell is an ordinary paste: the handler does not take it.
    select(page, cellPos(page, 2, 2) + 2);
    fire(page, 'paste', clip({ 'text/html': '<p>just text</p>', 'text/plain': 'just text' }).data);
    // The page's own paste took it: the text is in the cell, the table has the same cells.
    const after = await flat(page);
    expect(after).toContain('just text');
    expect(count(after, /<td>/g) + count(after, /<td [^>]*>/g)).toBe(8);
  });
});

describe('merged cells on the clipboard [asi-3.0.1:td/@colspan | asi-3.0.1:td/@rowspan]', () => {
  const MERGED =
    '<table><tr><td colspan="2">wide</td><td>z</td></tr><tr><td rowspan="2">tall</td><td>y</td><td>x</td></tr><tr><td>w</td><td>v</td></tr></table>';

  it('keeps colspan and rowspan when pasting from a cell', async () => {
    const page = withTable(3, 3);
    select(page, cellPos(page, 0, 0) + 2);
    fire(page, 'paste', clip({ 'text/html': MERGED, 'text/plain': 'wide' }).data);
    const text = await flat(page);
    expect(text).toMatch(/<td colspan="2"><p>wide<\/p><\/td>/);
    expect(text).toMatch(/<td rowspan="2"><p>tall<\/p><\/td>/);
    expect(count(text, /<tr>/g)).toBe(3);
    // 3 rows: 2 + 3 + 2 cells.
    expect(count(text, /<td/g)).toBe(7);
    await xml(page);
  });

  it('adds rows and columns for a merged block and splits merged cells it lands on', async () => {
    const page = withTable(2, 2);
    // Merge the table's own first row, then paste over it from the second column.
    selectCells(page, [0, 0], [0, 1]);
    page.run('table.merge');
    select(page, cellPos(page, 0, 0) + 2);
    select(page, cellPos(page, 1, 1) + 2);
    fire(page, 'paste', clip({ 'text/html': MERGED, 'text/plain': 'wide' }).data);
    const text = await flat(page);
    expect(text).toMatch(/<td colspan="2"><p>wide<\/p><\/td>/);
    expect(count(text, /<tr>/g)).toBe(4);
    await xml(page);
  });

  it('splits a merged table cell that the block overlaps', async () => {
    const page = withTable(2, 3);
    selectCells(page, [0, 1], [0, 2]);
    page.run('table.merge');
    select(page, cellPos(page, 0, 0) + 2);
    fire(
      page,
      'paste',
      clip({ 'text/html': '<table><tr><td>a</td><td>b</td></tr></table>', 'text/plain': 'a\tb' })
        .data,
    );
    const text = await flat(page);
    expect(text).not.toContain('colspan');
    expect(text).toContain('<p>a</p>');
    await xml(page);
  });

  it('puts a merged block over a selection of the same size and refuses one that is larger', async () => {
    const page = withTable(3, 3);
    selectCells(page, [0, 0], [2, 2]);
    fire(page, 'paste', clip({ 'text/html': MERGED, 'text/plain': 'wide' }).data);
    let text = await flat(page);
    expect(text).toMatch(/<td colspan="2"><p>wide<\/p><\/td>/);
    await xml(page);
    selectCells(page, [0, 0], [1, 1]);
    const before = await flat(page);
    fire(page, 'paste', clip({ 'text/html': MERGED, 'text/plain': 'wide' }).data);
    text = await flat(page);
    expect(text).toBe(before);
    expect(statuses.at(-1)).toBe('editor.page.cmd.table.pasteTooBig');
  });

  it('clamps a rowspan that runs past the table, and refuses a cell across header and body', async () => {
    const page = withTable(3, 2);
    select(page, cellPos(page, 0, 0) + 2);
    fire(
      page,
      'paste',
      clip({
        'text/html': '<table><tr><td rowspan="0">a</td><td>b</td></tr></table>',
        'text/plain': 'a\tb',
      }).data,
    );
    expect(await flat(page)).not.toContain('rowspan');
    const withHead = withTable(3, 2, true);
    const before = await flat(withHead);
    select(withHead, cellPos(withHead, 0, 0) + 2);
    fire(
      withHead,
      'paste',
      clip({
        'text/html': '<table><tr><td rowspan="2">a</td><td>b</td></tr><tr><td>c</td></tr></table>',
        'text/plain': 'a\tb',
      }).data,
    );
    expect(await flat(withHead)).toBe(before);
    expect(statuses.at(-1)).toBe('editor.page.cmd.table.pasteSections');
  });

  it('[asi-3.0.1:td] tab separated text without HTML fills cells from the cursor', async () => {
    const page = withTable(2, 2);
    select(page, cellPos(page, 0, 0) + 2);
    const c = clip({ 'text/plain': 'A\tB\n1\t2' });
    expect(fire(page, 'paste', c.data).defaultPrevented).toBe(true);
    const text = await flat(page);
    expect(text).toContain('<td><p>A</p></td><td><p>B</p></td>');
    expect(text).toContain('<td><p>1</p></td><td><p>2</p></td>');
    expect(count(text, /<tr>/g)).toBe(2);
  });
});
