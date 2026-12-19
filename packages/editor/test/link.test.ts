// @vitest-environment jsdom
// Insert › Link… (a/@href, info§4.7.1): the address goes on the selected words, a new link types its
// words, an empty address takes it away, and an address that runs a script is refused. XSD-valid.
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

describe('link', () => {
  it('without an address it asks, with the selected words and no existing link', () => {
    const { page, dialogs } = editor();
    select(page, 10, 13); // "map"
    expect(page.run('link.edit')).toEqual({ ok: true });
    expect(dialogs.at(-1)).toMatchObject({ kind: 'link', text: 'map', href: '', exists: false });
  });

  it('puts the address on the selected words, shows it again, and an empty address takes it away', async () => {
    const { page, dialogs } = editor();
    select(page, 10, 13);
    expect(page.run('link.edit', { href: ' files/map.pdf ' })).toEqual({ ok: true });
    expect(await xml(page)).toContain('<a href="files/map.pdf">map</a>');
    select(page, 11);
    page.run('link.edit');
    expect(dialogs.at(-1)).toMatchObject({
      kind: 'link',
      text: 'map',
      href: 'files/map.pdf',
      exists: true,
    });
    page.run('link.edit', { href: '' });
    expect(await xml(page)).not.toContain('<a ');
  });

  it('a new link at the cursor types its words; no words and a script address are refused', async () => {
    const { page } = editor();
    select(page, 1);
    expect(page.run('link.edit', { href: 'https://example.org' })).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.link.needsText',
    });
    expect(page.run('link.edit', { href: 'javascript:alert(1)', text: 'x' })).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.cmd.link.unsafe',
    });
    expect(page.run('link.edit', { href: 'https://example.org', text: 'Atlas' })).toEqual({
      ok: true,
    });
    const text = await xml(page);
    expect(text).toContain('<a href="https://example.org">Atlas</a>Read the map');
  });
});
