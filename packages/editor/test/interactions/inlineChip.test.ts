// @vitest-environment jsdom
// An inline question in the text (answer box, dropdown) behaves like a field in a word processor:
// a click or Enter opens it, and typing never replaces it (walkthrough web H1).
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import type { PageEditor, PageEditorCallbacks } from '../../src/view/types';

const noRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects = noRects;
Range.prototype.getBoundingClientRect = () => new DOMRect();
Element.prototype.getClientRects = noRects;

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="p" title="P" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
  <qti-item-body>
    <p>The capital is <qti-text-entry-interaction response-identifier="RESPONSE"/>.</p>
  </qti-item-body>
</qti-assessment-item>`;

const editors: PageEditor[] = [];
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
  document.body.replaceChildren();
});

function open() {
  const mount = document.createElement('div');
  document.body.appendChild(mount);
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
  const page = createPageEditor(mount, {
    item: parseItem(ITEM),
    t: (k) => k,
    itemLanguage: 'en',
    label: 'Item text',
    describedBy: 'help',
    callbacks,
  });
  editors.push(page);
  let at = -1;
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'interaction_inline') at = pos;
    return true;
  });
  const select = () => {
    page.view.dispatch(
      page.view.state.tr.setSelection(NodeSelection.create(page.view.state.doc, at)),
    );
  };
  return { page, at, select, chip: mount.querySelector<HTMLElement>('.qe-chip') as HTMLElement };
}

const popover = () => document.querySelector('.qe-popover');
const count = (page: PageEditor) =>
  serializeItem(page.currentItem()).split('<qti-text-entry-interaction').length - 1;
const key = (page: PageEditor, name: string) => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
  page.view.dom.dispatchEvent(event);
};
const type = (page: PageEditor, text: string) => {
  const { from, to } = page.view.state.selection;
  const insert = () => page.view.state.tr.insertText(text, from, to);
  if (!page.view.someProp('handleTextInput', (f) => f(page.view, from, to, text, insert)))
    page.view.dispatch(insert());
};

describe('an answer box in the text', () => {
  it('opens its popover on a click', () => {
    const { chip } = open();
    chip.click();
    expect(popover()).not.toBeNull();
  });

  it('opens its popover on Enter while it is selected on the page, and stays', () => {
    const { page, select } = open();
    select();
    key(page, 'Enter');
    expect(popover()).not.toBeNull();
    expect(count(page)).toBe(1);
  });

  it('is not replaced by typing: the text goes after it', () => {
    const { page, select } = open();
    select();
    type(page, 'A');
    type(page, 'm');
    expect(count(page)).toBe(1);
    expect(serializeItem(page.currentItem())).toMatch(/response-identifier="RESPONSE"[^>]*\/>Am\./);
    expect(page.view.state.selection).toBeInstanceOf(TextSelection);
  });

  it('is not replaced by a paste', () => {
    const { page, select } = open();
    select();
    const event = {
      clipboardData: {
        getData: (t: string) => (t === 'text/plain' ? 'Paris' : ''),
        types: ['text/plain'],
        files: [],
      },
      preventDefault: () => undefined,
    } as unknown as ClipboardEvent;
    page.view.someProp('handlePaste', (f) => f(page.view, event, null as never));
    expect(count(page)).toBe(1);
  });
});
