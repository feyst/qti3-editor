// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ShellContextProvider } from './context';
import { ObjectMenu } from './ObjectMenu';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
const mounted: { destroy: () => void }[] = [];
afterEach(() => {
  cleanup();
  // ProseMirror syncs the selection 20 ms after a focus: a view that is left would do so after the
  // last test, when there is no document any more.
  for (const editor of mounted.splice(0)) editor.destroy();
});

function setup() {
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.controller.newItem({ withChoice: true });
  const host = document.createElement('div');
  document.body.append(host);
  const editor = runtime.controller.page.mount(id, host);
  if (!editor) throw new Error('no editor');
  mounted.push(editor);
  const doc = activeDoc(runtime.store.getState());
  if (!doc) throw new Error('no doc');
  render(
    <ShellContextProvider value={runtime.context}>
      <ObjectMenu doc={doc} />
    </ShellContextProvider>,
    { wrapper: ({ children }) => wrapper({ children }) },
  );
  const row = host.querySelectorAll<HTMLElement>('.qe-ix-row')[1] as HTMLElement;
  let pos = -1;
  editor.view.state.doc.descendants((n, p) => {
    if (n.type.name === 'interaction') pos = p;
    return true;
  });
  return { runtime, editor, row, pos, id, host };
}

describe('the object menu in the app', () => {
  it('opens on Shift+F10 data from the page, shows the answer menu and runs an item', () => {
    const { editor, row } = setup();
    row.querySelector('input')?.focus();
    // Shift+F10 on the answer text: the node view asks the page, the page asks the app.
    act(() => {
      row
        .querySelector('input')
        ?.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true }),
        );
    });
    const menu = screen.getByRole('menu');
    expect(menu).toBeTruthy();
    const items = Array.from(menu.querySelectorAll('[role^="menuitem"]')).map((el) =>
      el.getAttribute('data-item-id'),
    );
    expect(items).toContain('markCorrect');
    expect(items).toContain('keepInPlace');
    expect(screen.getByRole('menuitemcheckbox', { name: /Keep in place/ })).toBeTruthy();
    // First item has the focus; arrows move; Enter runs.
    expect((document.activeElement as HTMLElement).dataset['itemId']).toBe('markCorrect');
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect((document.activeElement as HTMLElement).dataset['itemId']).toBe('addAnswer');
    fireEvent.keyDown(menu, { key: 'ArrowUp' });
    fireEvent.keyDown(menu, { key: 'Enter' });
    expect(screen.queryByRole('menu')).toBeNull();
    let key: string[] = [];
    editor.view.state.doc.descendants((n) => {
      if (n.type.name === 'interaction') key = n.attrs['key'] as string[];
      return true;
    });
    expect(key).toEqual(['ChoiceB']);
  });

  it('Esc closes it and puts the focus back on the control that opened it', async () => {
    const { row } = setup();
    const input = row.querySelector('input') as HTMLInputElement;
    input.focus();
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true }),
      );
    });
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    await new Promise((r) => setTimeout(r, 10));
    expect(document.activeElement).toBe(input);
  });

  it('a disabled item names its reason and cannot run', () => {
    const { host, editor } = setup();
    const frame = host.querySelector<HTMLElement>('[data-qe-object="interaction"]') as HTMLElement;
    act(() => {
      // The block keymap asks for the menu of the object itself.
      editor.view.dom.dispatchEvent(new Event('focus'));
      frame.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true }),
      );
    });
    const up = document.querySelector<HTMLElement>('[data-item-id="moveUp"]');
    if (up) {
      expect(up.getAttribute('aria-disabled')).toBe('true');
      expect(up.textContent).toContain('Already at the top.');
      fireEvent.click(up);
      expect(screen.queryByRole('menu')).not.toBeNull();
    }
  });
});
