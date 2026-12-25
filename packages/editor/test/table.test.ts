// @vitest-environment jsdom
// Insert › Table… (table, info§5.142): rows, columns, a header row of th scope=col and a caption;
// the table goes after the block the cursor is in, and it is XSD-valid.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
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

function editor(source = ITEM) {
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
    item: parseItem(source),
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

describe('table', () => {
  it('[info§5.142] with a whole question selected it asks, and the table goes after the question', async () => {
    const { page, dialogs } = editor(
      ITEM.replace(
        '</p>',
        '</p>\n    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">North</qti-simple-choice><qti-simple-choice identifier="B">South</qti-simple-choice></qti-choice-interaction>',
      ).replace(
        '<qti-item-body>',
        '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>\n  <qti-item-body>',
      ),
    );
    const { state } = page.view;
    page.view.dispatch(
      state.tr.setSelection(NodeSelection.create(state.doc, state.doc.child(0).nodeSize)),
    );
    expect(page.run('insert.table')).toEqual({ ok: true });
    expect(dialogs.at(-1)).toEqual({ kind: 'table' });
    page.run('insert.table', { rows: 1, columns: 1, caption: '', bordered: false });
    const text = (await xml(page)).replace(/>\s+</g, '><');
    expect(text).toMatch(/<\/qti-choice-interaction><table>/);
  });

  it('without a size it asks', () => {
    const { page, dialogs } = editor();
    select(page, 3);
    expect(page.run('insert.table')).toEqual({ ok: true });
    expect(dialogs.at(-1)).toEqual({ kind: 'table' });
  });

  it('[asi-3.0.1:caption | asi-3.0.1:thead] inserts a table with a header row and a caption after the paragraph, XSD-valid', async () => {
    const { page } = editor();
    select(page, 3);
    expect(
      page.run('insert.table', {
        rows: 3,
        columns: 2,
        header: true,
        caption: 'Islands',
        bordered: false,
      }),
    ).toEqual({ ok: true });
    const text = (await xml(page)).replace(/>\s+</g, '><');
    expect(text).toMatch(
      /<\/p><table><caption>Islands<\/caption><thead><tr><th scope="col"><p\/><\/th><th scope="col">/,
    );
    expect(text.match(/<tr>/g)).toHaveLength(3);
    expect(text.match(/<td>/g)).toHaveLength(4);
  });

  it('[asi-3.0.1:thead] a new table starts without a header row; header: true adds one', async () => {
    const { page } = editor();
    select(page, 3);
    page.run('insert.table', { rows: 2, columns: 2, caption: '', bordered: false });
    const text = (await xml(page)).replace(/>\s+</g, '><');
    expect(text).not.toContain('<thead>');
    expect(text).not.toContain('<th');
    expect(text.match(/<td>/g)).toHaveLength(4);
  });

  it('without header row has body rows only, and the size is kept in range', async () => {
    const { page } = editor();
    select(page, 3);
    page.run('insert.table', { rows: 99, columns: 99, header: false, bordered: false });
    const text = await xml(page);
    expect(text).not.toContain('<thead>');
    expect(text.match(/<tr>/g)).toHaveLength(30);
    expect(text.match(/<tr><td>/g)).toHaveLength(30);
    expect(text.match(/<td>/g)).toHaveLength(30 * 12);
  });

  it('[asi-3.0.1:table/@class | asi-3.0.1:td/@class | asi-3.0.1:th/@class] lines are on by default: qti-bordered on the table and on every cell, XSD-valid', async () => {
    const { page } = editor();
    select(page, 3);
    page.run('insert.table', { rows: 3, columns: 2, header: true, caption: '' });
    const text = (await xml(page)).replace(/>\s+</g, '><');
    expect(text).toContain('<table class="qti-bordered">');
    expect(text.match(/<t[dh] [^>]*class="qti-bordered"/g)).toHaveLength(6);
    expect(text.match(/<t[dh]>/g)).toBeNull();
  });
});
