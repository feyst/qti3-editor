// @vitest-environment jsdom
// Bulleted and numbered lists (ul, ol, li; info§5.95, §5.81): made from paragraphs, switched, taken out,
// split with Enter and moved a level, always XSD-valid.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../src/view/types';
import { validateXsd } from './helpers';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="l" title="L" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <p>Apples</p>
    <p>Pears</p>
    <p>Plums</p>
  </qti-item-body>
</qti-assessment-item>`;

function editor() {
  const announced: string[] = [];
  const noop = () => undefined;
  const callbacks: PageEditorCallbacks = {
    announce: (x) => announced.push(x),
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
    item: parseItem(ITEM),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  return { page, announced };
}
type Page = ReturnType<typeof editor>['page'];

const xml = async (page: Page) => {
  const text = serializeItem(page.currentItem());
  const result = await validateXsd({ item: text });
  expect(result['item']?.valid, `${result['item']?.errors.join('\n') ?? ''}\n${text}`).toBe(true);
  return text.replace(/\s+/g, ' ');
};

const select = (page: Page, from: number, to = from) => {
  const doc = page.view.state.doc;
  page.view.dispatch(page.view.state.tr.setSelection(TextSelection.create(doc, from, to)));
};
const enter = (page: Page) =>
  page.view.someProp('handleKeyDown', (f) =>
    f(page.view, new KeyboardEvent('keydown', { key: 'Enter' })),
  );

describe('lists', () => {
  it('Bulleted list turns the selected paragraphs into one list with an item each', async () => {
    const { page, announced } = editor();
    select(page, 2, page.view.state.doc.content.size - 2);
    expect(page.run('list.bulleted')).toEqual({ ok: true });
    const text = await xml(page);
    expect(text).toMatch(/<ul>\s*<li>(<p>)?Apples(<\/p>)?<\/li>\s*<li>(<p>)?Pears/);
    expect(text).toContain('Plums');
    expect(announced.at(-1)).toBe('editor.page.cmd.list.bulleted');
  });

  it('Numbered list on a bulleted list switches it; the same command again takes it out', async () => {
    const { page } = editor();
    select(page, 2);
    page.run('list.bulleted');
    page.run('list.numbered');
    let text = await xml(page);
    expect(text).toContain('<ol>');
    expect(text).not.toContain('<ul>');
    page.run('list.numbered');
    text = await xml(page);
    expect(text).not.toContain('<ol>');
    expect(text).not.toContain('<li>');
    expect(text).toContain('Apples');
  });

  it('Enter makes a new item, Enter on an empty item leaves the list, the level moves with indent and outdent', async () => {
    const { page } = editor();
    select(page, 2);
    page.run('list.bulleted');
    select(page, 9); // end of "Apples"
    expect(enter(page)).toBe(true);
    page.view.dispatch(page.view.state.tr.insertText('Cherries'));
    let text = await xml(page);
    expect(text.match(/<li>/g)).toHaveLength(2);
    expect(page.can('list.indent').ok).toBe(true);
    expect(page.run('list.indent')).toEqual({ ok: true });
    text = await xml(page);
    expect(text).toMatch(/<li>(<p>)?Apples(<\/p>)? ?<ul>/);
    expect(page.run('list.outdent')).toEqual({ ok: true });
    expect((await xml(page)).match(/<ul>/g)).toHaveLength(1);
    expect(enter(page)).toBe(true);
    expect(enter(page)).toBe(true);
    text = await xml(page);
    expect(text.match(/<li>/g)).toHaveLength(2);
  });

  it('Ctrl+] moves an item a level in and Ctrl+[ takes it out again', async () => {
    const { page } = editor();
    select(page, 2, page.view.state.doc.content.size - 2);
    page.run('list.bulleted');
    select(page, page.view.state.doc.content.size - 4); // in the last item
    const key = (name: string) =>
      page.view.someProp('handleKeyDown', (f) =>
        f(page.view, new KeyboardEvent('keydown', { key: name, ctrlKey: true })),
      );
    expect(key(']')).toBe(true);
    expect((await xml(page)).match(/<ul>/g)).toHaveLength(2);
    expect(key('[')).toBe(true);
    expect((await xml(page)).match(/<ul>/g)).toHaveLength(1);
  });

  it('a list cannot start where there is no text, and the first item has no level to go in', () => {
    const { page } = editor();
    select(page, 2);
    expect(page.can('list.indent').ok).toBe(false);
    expect(page.can('list.outdent').ok).toBe(false);
    expect(page.can('list.bulleted').ok).toBe(true);
  });
});
