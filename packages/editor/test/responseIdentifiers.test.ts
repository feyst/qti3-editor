// @vitest-environment jsdom
// Every interaction of an item has a response identifier of its own, whichever kind came before
// (ASI 3.0.1: one qti-response-declaration per response-identifier; a shared one scores two questions as one).
import { createItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../src/view/types';
import { editor as textEditor, selectWord } from './interactions/textKinds.helpers';

const callbacks: PageEditorCallbacks = {
  announce: () => undefined,
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: () => undefined,
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};
const picture = { src: 'images/tree.png', alt: 'A tree', width: 600, height: 400 };

function ids(page: { view: { state: { doc: import('@tiptap/pm/model').Node } } }): string[] {
  const out: string[] = [];
  page.view.state.doc.descendants((n) => {
    const xml = n.attrs['xml'] as { attributes: Record<string, string> } | undefined;
    const xmlAttrs = n.attrs['xmlAttrs'] as Record<string, string> | undefined;
    const id = xml?.attributes['response-identifier'] ?? xmlAttrs?.['response-identifier'];
    if (id) out.push(id);
    return true;
  });
  return out;
}

function editor() {
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  return createPageEditor(mount, {
    item: createItem({ identifier: 'i', title: 't', lang: 'en' }),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
}

describe('response identifiers stay unique (ASI 3.0.1 response-identifier)', () => {
  it('a new interaction never takes the identifier of a gap match or of a position object', () => {
    const page = editor();
    page.run('insert.interaction', { kind: 'choice' });
    page.run('insert.interaction', { kind: 'position-object', ...picture });
    page.run('insert.interaction', { kind: 'graphic-order', ...picture });
    page.run('insert.interaction', { kind: 'hotspot', ...picture });
    page.run('insert.interaction', { kind: 'select-point', ...picture });
    const found = ids(page);
    expect(found.length).toBeGreaterThanOrEqual(4);
    expect(new Set(found).size).toBe(found.length);
  });

  it('a picture question after a gap match made from a word gets a new identifier', () => {
    const { page } = textEditor();
    selectWord(page, 'green');
    page.run('make.gap');
    page.run('insert.interaction', { kind: 'hotspot', ...picture });
    const found = ids(page);
    expect(found).toHaveLength(2);
    expect(new Set(found).size).toBe(2);
  });
});
