// @vitest-environment jsdom
// Select row, column and table over merged cells (td/@rowspan, td/@colspan), one way to empty selected
// cells (Delete, Cut, Clear cells), and a line of text with a tab pasted in a cell (info§5.140).
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { undo } from '@tiptap/pm/history';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { isCellSelection } from '../src/view/cellSelection';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../src/view/types';
import { validateXsd } from './helpers';

const item = (rows: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="k" title="K" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <table><tbody>${rows}</tbody></table>
  </qti-item-body>
</qti-assessment-item>`;

function editor(rows: string) {
  const announced: string[] = [];
  const noop = () => undefined;
  const callbacks: PageEditorCallbacks = {
    announce: (m) => announced.push(m),
    status: noop,
    onChange: noop,
    onSelection: noop,
    onPasteReport: noop,
    requestDialog: noop,
    requestBlockMenu: noop,
    requestLeave: noop,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const page = createPageEditor(mount, {
    item: parseItem(item(rows)),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  return { page, announced };
}
type Page = ReturnType<typeof editor>['page'];

/** The cursor in the cell whose text is `text`. */
function into(page: Page, text: string): void {
  let at = -1;
  page.view.state.doc.descendants((node, pos) => {
    if (at < 0 && node.type.name === 'table_cell' && node.textContent === text) at = pos + 2;
    return at < 0;
  });
  page.view.dispatch(
    page.view.state.tr.setSelection(TextSelection.create(page.view.state.doc, at)),
  );
}
const selected = (page: Page): string[] => {
  const sel = page.view.state.selection;
  return isCellSelection(sel) ? sel.cells.map((c) => c.node.textContent).sort() : [];
};
const flat = async (page: Page) => {
  const text = serializeItem(page.currentItem());
  const result = await validateXsd({ item: text });
  expect(result['item']?.valid, `${result['item']?.errors.join('\n') ?? ''}\n${text}`).toBe(true);
  return text.replace(/>\s+</g, '><');
};
function paste(page: Page, data: Record<string, string>): Event {
  const ev = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'clipboardData', { value: { getData: (t: string) => data[t] ?? '' } });
  page.view.dom.dispatchEvent(ev);
  return ev;
}

const td = (t: string, attrs = '') => `<td${attrs}><p>${t}</p></td>`;

describe('select row, column and table over merged cells [asi-3.0.1:td/@rowspan | asi-3.0.1:td/@colspan]', () => {
  it('Select row takes the whole row when a cell from the row above reaches into it', () => {
    const { page } = editor(
      `<tr>${td('a')}${td('b', ' rowspan="2"')}${td('c')}</tr><tr>${td('d')}${td('f')}</tr><tr>${td('g')}${td('h')}${td('i')}</tr>`,
    );
    into(page, 'd');
    expect(page.run('table.selectRow')).toEqual({ ok: true });
    expect(selected(page)).toEqual(['a', 'b', 'c', 'd', 'f']);
  });

  it('Select table takes every cell when the last row ends in a cell from the row above', () => {
    const { page } = editor(
      `<tr>${td('a')}${td('b')}${td('c')}</tr><tr>${td('d')}${td('e')}${td('f', ' rowspan="2"')}</tr><tr>${td('g')}${td('h')}</tr>`,
    );
    into(page, 'g');
    expect(page.run('table.selectTable')).toEqual({ ok: true });
    expect(selected(page)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  });

  it('Select column takes the column and the merged cells across it', () => {
    const { page } = editor(
      `<tr>${td('a')}${td('b')}${td('c')}</tr><tr>${td('d', ' colspan="2"')}${td('f')}</tr><tr>${td('g')}${td('h')}${td('i')}</tr>`,
    );
    into(page, 'h');
    expect(page.run('table.selectColumn')).toEqual({ ok: true });
    expect(selected(page)).toEqual(['a', 'b', 'd', 'g', 'h']);
  });
});

describe('emptying selected cells', () => {
  const rows = `<tr>${td('a')}${td('b')}</tr><tr>${td('c')}${td('d')}</tr>`;
  const cells = (page: Page) => {
    into(page, 'a');
    expect(page.run('table.selectRow')).toEqual({ ok: true });
  };

  for (const [how, run] of [
    [
      'Delete',
      (page: Page) =>
        page.view.someProp('handleKeyDown', (f) =>
          f(page.view, new KeyboardEvent('keydown', { key: 'Delete' })),
        ),
    ],
    ['Clear cells', (page: Page) => page.run('table.clearCells')],
    [
      'Cut',
      (page: Page) => {
        const ev = new Event('cut', { bubbles: true, cancelable: true });
        Object.defineProperty(ev, 'clipboardData', { value: { setData: () => undefined } });
        page.view.dom.dispatchEvent(ev);
      },
    ],
  ] as const) {
    it(`${how}: the text goes, the cells stay, the caret is in the first, one undo step`, async () => {
      const { page, announced } = editor(rows);
      cells(page);
      run(page);
      const text = await flat(page);
      expect(text).toContain(
        '<tr><td><p/></td><td><p/></td></tr><tr><td><p>c</p></td><td><p>d</p></td></tr>',
      );
      expect(page.view.state.selection.empty).toBe(true);
      expect(page.view.state.selection.$from.parent.type.name).toBe('paragraph');
      expect(announced.at(-1)).toBe('editor.page.cmd.table.cellsCleared');
      expect(undo(page.view.state, page.view.dispatch)).toBe(true);
      expect(await flat(page)).toContain('<p>a</p></td><td><p>b</p>');
    });
  }
});

describe('a line of text with a tab pasted in a cell', () => {
  const rows = `<tr>${td('a')}${td('b')}</tr><tr>${td('c')}${td('d')}</tr>`;

  it('one line with a tab that comes with HTML is text in the cell', async () => {
    const { page } = editor(rows);
    into(page, 'a');
    paste(page, { 'text/html': '<p>Name:\tAnna</p>', 'text/plain': 'Name:\tAnna' });

    const text = await flat(page);
    expect(text).toContain('<p>b</p>');
    expect(text).not.toContain('<p>Anna</p>');
    expect(text).toContain('Anna');
  });

  it('more lines with tabs, or tabs without HTML, still fill the cells', async () => {
    const { page } = editor(rows);
    into(page, 'a');
    paste(page, { 'text/html': '<p>1\t2</p><p>3\t4</p>', 'text/plain': '1\t2\n3\t4' });
    expect(await flat(page)).toContain(
      '<tr><td><p>1</p></td><td><p>2</p></td></tr><tr><td><p>3</p></td><td><p>4</p></td></tr>',
    );
    into(page, '1');
    paste(page, { 'text/plain': 'x\ty' });
    expect(await flat(page)).toContain('<tr><td><p>x</p></td><td><p>y</p></td></tr>');
  });
});

describe('Ctrl+A in a table grows from the cell to the table, then all [asi-3.0.1:td]', () => {
  const ctrlA = (page: Page): void => {
    page.view.dom.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true, cancelable: true }),
    );
  };

  it('takes the cell, then the whole table, then the whole text', () => {
    const { page } = editor(`<tr>${td('a')}${td('b')}</tr><tr>${td('c')}${td('d')}</tr>`);
    into(page, 'b');
    ctrlA(page);
    expect(selected(page)).toEqual(['b']);
    ctrlA(page);
    expect(selected(page)).toEqual(['a', 'b', 'c', 'd']);
    ctrlA(page);
    const sel = page.view.state.selection;
    expect(isCellSelection(sel)).toBe(false);
    expect([sel.from, sel.to]).toEqual([0, page.view.state.doc.content.size]);
  });

  it('takes every cell when the last row ends in a cell from the row above', () => {
    const { page } = editor(
      `<tr>${td('a')}${td('b')}${td('c')}</tr><tr>${td('d')}${td('e')}${td('f', ' rowspan="2"')}</tr><tr>${td('g')}${td('h')}</tr>`,
    );
    into(page, 'a');
    ctrlA(page);
    ctrlA(page);
    expect(selected(page)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  });

  it('grows from any cell selection to the whole table', () => {
    const { page } = editor(`<tr>${td('a')}${td('b')}</tr><tr>${td('c')}${td('d')}</tr>`);
    into(page, 'a');
    expect(page.run('table.selectRow')).toEqual({ ok: true });
    ctrlA(page);
    expect(selected(page)).toEqual(['a', 'b', 'c', 'd']);
  });
});
