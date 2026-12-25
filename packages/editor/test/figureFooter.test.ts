// @vitest-environment jsdom
// Figures with a caption and the footer row of a table made in the editor (figure, figcaption,
// tfoot; info§5), always XSD-valid.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../src/view/types';
import { validateXsd } from './helpers';

const wrap = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="l" title="L" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`;

function editor(body = '<p>Apples</p><p>Pears</p>') {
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
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  return createPageEditor(mount, {
    item: parseItem(wrap(body)),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
}
type Page = ReturnType<typeof editor>;

const xml = async (page: Page) => {
  const text = serializeItem(page.currentItem());
  const result = await validateXsd({ item: text });
  expect(result['item']?.valid, `${result['item']?.errors.join('\n') ?? ''}\n${text}`).toBe(true);
  return text.slice(text.indexOf('<qti-item-body'));
};
const flat = async (page: Page) => (await xml(page)).replace(/>\s+</g, '><');

/** Puts the cursor `offset` characters into the first text `word`. */
const cursor = (page: Page, word: string, offset = word.length) => {
  let at = -1;
  page.view.state.doc.descendants((n, pos) => {
    if (at < 0 && n.isText && n.text?.includes(word)) at = pos + n.text.indexOf(word) + offset;
  });
  const doc = page.view.state.doc;
  page.view.dispatch(page.view.state.tr.setSelection(TextSelection.create(doc, at)));
};
const press = (page: Page, init: KeyboardEventInit) =>
  page.view.someProp('handleKeyDown', (f) => f(page.view, new KeyboardEvent('keydown', init)));
const enter = (page: Page) => press(page, { key: 'Enter' });
const type = (page: Page, text: string) => {
  page.view.dispatch(page.view.state.tr.insertText(text));
};

const body = (...rows: string[]) =>
  `<table><tbody>${rows.map((r) => `<tr><td>${r}</td><td>${r}2</td></tr>`).join('')}</tbody></table>`;

describe('figure with caption', () => {
  it('Figure wraps the picture and the caption is typed under it [info§5]', async () => {
    const page = editor('<p><img src="a.png" alt="A"/></p><p>After</p>');
    page.view.dispatch(
      page.view.state.tr.setSelection(TextSelection.create(page.view.state.doc, 1)),
    );
    expect(page.run('insert.figure')).toEqual({ ok: true });
    type(page, 'Map');
    expect(await flat(page)).toMatch(
      /<figure><p><img[^>]*\/><\/p><figcaption>(<p>)?Map(<\/p>)?<\/figcaption><\/figure><p>After<\/p>/,
    );
    enter(page);
    type(page, 'out');
    expect(await flat(page)).toContain('</figure><p>out</p><p>After</p>');
  });

  it('An empty paragraph becomes a figure with room for the picture first [info§5]', async () => {
    const page = editor('<p></p>');
    page.run('insert.figure');
    type(page, 'x');
    expect(await flat(page)).toMatch(/<figure><p>x<\/p><figcaption/);
  });

  it('In a figure the command goes to the caption and Normal text takes the frame off [info§5]', async () => {
    const page = editor('<figure><p>Pic</p></figure><p>z</p>');
    cursor(page, 'Pic');
    page.run('insert.figure');
    type(page, 'Cap');
    expect(await flat(page)).toMatch(/<figcaption>(<p>)?Cap/);
    page.run('paragraph');
    expect(await flat(page)).toContain('<p>Pic</p><p>Cap</p><p>z</p>');
  });
});

describe('table footer row', () => {
  it('Footer row moves the last row into tfoot and back [info§5]', async () => {
    const page = editor(body('a', 'b', 'c'));
    cursor(page, 'a');
    expect(page.run('table.setFooter')).toEqual({ ok: true });
    expect(await flat(page)).toMatch(/<tfoot><tr><td>(<p>)?c/);
    page.run('table.setFooter');
    const text = await flat(page);
    expect(text).not.toContain('tfoot');
    expect(text.match(/<tr>/g)).toHaveLength(3);
  });

  it('A table of one row gets a new empty footer row [info§5]', async () => {
    const page = editor(body('a'));
    cursor(page, 'a');
    page.run('table.setFooter');
    const text = await flat(page);
    expect(text).toContain('<tfoot>');
    expect(text.match(/<tr>/g)).toHaveLength(2);
  });

  it('A cell spanning into the last row is cut at the footer, with a header row too [info§5]', async () => {
    const page = editor(
      '<table><thead><tr><th>h</th><th>i</th></tr></thead><tbody>' +
        '<tr><td rowspan="2">a</td><td>b</td></tr><tr><td>c</td></tr></tbody></table>',
    );
    cursor(page, 'b');
    page.run('table.setFooter');
    const text = await flat(page);
    expect(text).not.toContain('rowspan');
    expect(text).toMatch(/<tfoot><tr><td\/?>.*c/);
  });
});
