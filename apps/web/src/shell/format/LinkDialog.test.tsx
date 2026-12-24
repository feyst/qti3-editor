// @vitest-environment jsdom
// Insert › Link… (`a/@href`): the address of the selected words; a link that is there is shown with its
// address and can be removed; what cannot be done is said in the window.
import { serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { bindShellCommands } from '../bindCommands';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { LinkDialog } from './LinkDialog';

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const c of cleanups.splice(0)) c();
  document.body.replaceChildren();
});

function open() {
  const { runtime, wrapper } = createTestRuntime();
  cleanups.push(
    bindShellCommands(
      {
        store: runtime.store,
        platform: runtime.context.platform,
        env: runtime.env,
        services: runtime.services,
        menubar: { current: null },
        searchBox: { current: null },
      },
      runtime.controller,
    ),
  );
  const id = runtime.controller.newItem();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const editor = runtime.controller.page.mount(id, host);
  if (!editor) throw new Error('no editor');
  const select = (from: number, to: number) => {
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, from, to)),
    );
  };
  editor.view.dispatch(editor.view.state.tr.insertText('See the map', 1));
  select(9, 12);
  const dialog = () => {
    runtime.services.commands.invalidate();
    runtime.services.commands.execute('insert.link');
    const doc = activeDoc(runtime.store.getState());
    const request = doc?.page.dialog;
    if (!doc || request?.kind !== 'link') throw new Error('no link dialog asked');
    cleanup();
    render(<LinkDialog doc={doc} request={request} />, { wrapper });
  };
  const field = () => {
    const el = document.querySelector<HTMLInputElement>('[data-control-id="page.own.a.href"]');
    if (!el) throw new Error('no address field');
    return el;
  };
  return { editor, select, dialog, field, xml: () => serializeItem(editor.currentItem()) };
}

const press = (name: RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
};

describe('the Link window: UI to XML', () => {
  it('[asi-3.0.1:a/@href] puts the address on the words, shows it again and removes it', () => {
    const t = open();
    t.dialog();
    fireEvent.change(t.field(), { target: { value: 'https://example.org/map' } });
    press(/^(OK|Add|Apply|Insert)/);
    expect(t.xml()).toContain('<a href="https://example.org/map">map</a>');
    t.select(10, 10);
    t.dialog();
    expect(t.field().value).toBe('https://example.org/map');
    press(/Remove/);
    expect(t.xml()).not.toContain('<a ');
  });

  it('[asi-3.0.1:a/@href] refuses a script address with the reason', () => {
    const t = open();
    t.dialog();
    fireEvent.change(t.field(), { target: { value: 'javascript:alert(1)' } });
    fireEvent.keyDown(t.field(), { key: 'Enter' });
    expect(screen.getByRole('alert').textContent).not.toBe('');
    expect(t.xml()).not.toContain('<a ');
  });
});
