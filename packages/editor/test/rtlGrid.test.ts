// @vitest-environment jsdom
// Tables and the slider in right-to-left content (info§2.3.2 `dir`): "left" and "right" are what
// the author sees, so column 0 and the lowest value are at the right. The written columns keep
// their logical order (info§5.140).
import { createItem, parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { isCellSelection } from '../src/view/cellSelection';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../src/view/types';
import { validateXsd } from './helpers';

const item = (bodyDir: string, tableDir = '') => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="k" title="K" adaptive="false" time-dependent="false" xml:lang="ar">
  <qti-item-body${bodyDir}>
    <table${tableDir}><tbody><tr><td>a</td><td>b</td><td>c</td></tr></tbody></table>
  </qti-item-body>
</qti-assessment-item>`;

const noop = () => undefined;
const callbacks: PageEditorCallbacks = {
  announce: noop,
  status: noop,
  onChange: noop,
  onSelection: noop,
  onPasteReport: noop,
  requestDialog: noop,
  requestBlockMenu: noop,
  requestLeave: noop,
};

function editor(source: ReturnType<typeof parseItem>) {
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  return createPageEditor(mount, {
    item: source,
    t: (key: string) => key,
    itemLanguage: 'ar',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
}
type Page = ReturnType<typeof editor>;

const into = (page: Page, text: string): void => {
  let at = -1;
  page.view.state.doc.descendants((node, pos) => {
    if (at < 0 && node.type.name === 'table_cell' && node.textContent === text) at = pos + 2;
    return at < 0;
  });
  page.view.dispatch(
    page.view.state.tr.setSelection(TextSelection.create(page.view.state.doc, at)),
  );
};
const xml = async (page: Page) => {
  const text = serializeItem(page.currentItem());
  const result = await validateXsd({ item: text });
  expect(result['item']?.valid, `${result['item']?.errors.join('\n') ?? ''}\n${text}`).toBe(true);
  return text.replace(/>\s+</g, '><');
};
const cells = (page: Page): string[] => {
  const sel = page.view.state.selection;
  return isCellSelection(sel) ? sel.cells.map((c) => c.node.textContent) : [];
};
const key = (el: Element, name: string, shiftKey = false) => {
  el.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, shiftKey, bubbles: true, cancelable: true }),
  );
};

describe('a right-to-left table', () => {
  it('[asi-3.0.1:table] Insert column right puts it before the column, Insert column left after it', async () => {
    const page = editor(parseItem(item(' dir="rtl"')));
    into(page, 'b');
    page.run('table.insertColumn', { where: 'right' });
    expect(await xml(page)).toMatch(/<td>a<\/td><td><p\/><\/td><td>b<\/td>/);
    into(page, 'b');
    page.run('table.insertColumn', { where: 'left' });
    expect(await xml(page)).toMatch(/<td>b<\/td><td><p\/><\/td><td>c<\/td>/);
  });

  it('[asi-3.0.1:table] Merge with the cell to the right takes the cell before, in reading order', async () => {
    const page = editor(parseItem(item(' dir="rtl"')));
    into(page, 'a');
    expect(page.run('table.mergeRight')).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.table.noCellRight',
    });
    into(page, 'b');
    expect(page.run('table.mergeRight')).toEqual({ ok: true });
    expect(await xml(page)).toContain('<td colspan="2">a<p>b</p></td><td>c</td>');
  });

  it('[asi-3.0.1:table] Shift and the left arrow extend the cells to the next column; a table with its own dir="ltr" keeps the right arrow', () => {
    for (const [source, arrow] of [
      [item(' dir="rtl"'), 'ArrowLeft'],
      [item(' dir="rtl"', ' dir="ltr"'), 'ArrowRight'],
    ] as const) {
      const page = editor(parseItem(source));
      into(page, 'a');
      page.run('table.selectCell');
      key(page.view.dom, arrow, true);
      expect(cells(page)).toEqual(['a', 'b']);
    }
  });
});

describe('a right-to-left slider', () => {
  it('[asi-3.0.1:qti-slider-interaction] the left arrow goes up, the right arrow down, and a click near the right end gives a low value', () => {
    const page = editor(createItem({ identifier: 'i', title: 't', lang: 'ar' }));
    page.run('insert.interaction', { kind: 'slider' });
    page.view.dispatch(page.view.state.tr.setDocAttribute('dir', 'rtl'));
    const thumb = () => page.view.dom.querySelector('[data-thumb="key"]') as HTMLElement;
    const now = () => Number(thumb().getAttribute('aria-valuenow'));
    key(thumb(), 'Home');
    const low = now();
    key(thumb(), 'ArrowLeft');
    const up = now();
    expect(up).toBeGreaterThan(low);
    key(thumb(), 'ArrowRight');
    expect(now()).toBe(low);
    const track = page.view.dom.querySelector('[data-ix="track"]') as HTMLElement;
    track.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 10 }) as DOMRect;
    track.dispatchEvent(
      new MouseEvent('pointerdown', { clientX: 90, clientY: 5, bubbles: true, cancelable: true }),
    );
    expect(now()).toBeLessThan(20);
  });
});
