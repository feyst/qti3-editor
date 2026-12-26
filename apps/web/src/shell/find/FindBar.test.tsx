// @vitest-environment jsdom
// Tab goes from Find to Replace with, and an empty Replace with says that it deletes
// (walkthrough desktop 2026-12-25 M1).
import '../editorTexts';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { useShellState } from '../context';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { FindBar } from './FindBar';

beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
});
afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

function Bar() {
  return <FindBar doc={useShellState((s) => activeDoc(s))} />;
}

function setup() {
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.controller.newItem();
  const host = document.createElement('div');
  document.body.appendChild(host);
  runtime.controller.page.mount(id, host);
  const editor = runtime.controller.page.editor(id);
  if (!editor) throw new Error('no editor');
  editor.view.dispatch(editor.view.state.tr.insertText('bee and bee and bee', 1));
  const view = render(<Bar />, { wrapper });
  const { find } = runtime.controller;
  act(() => {
    find.open(true);
    find.change({ query: 'bee' });
  });
  const at = (id: string): HTMLInputElement => {
    const el = view.container.querySelector<HTMLInputElement>(`[data-control-id="${id}"]`);
    if (!el) throw new Error(`no control ${id}`);
    return el;
  };
  const said = () => runtime.store.getState().find.said;
  return { runtime, find, at, said, container: view.container };
}

describe('Find and Replace with the keyboard', () => {
  it('[ADR 0061] Replace with is the next stop after Find, as in Word', () => {
    const t = setup();
    const stops = [...t.container.querySelectorAll('input, button, select')].filter(
      (el) => !el.hasAttribute('disabled'),
    );
    const at = stops.indexOf(t.at('find.what'));
    expect(stops[at + 1]).toBe(t.at('find.with'));
  });

  it('[ADR 0061] an empty Replace with says in the field and afterwards that the words are deleted', () => {
    const t = setup();
    expect(t.at('find.with').placeholder).toBe('Nothing: what is found is deleted');
    act(() => {
      t.find.replace(false);
    });
    expect(t.said()).toMatch(/^Deleted\. /);
    act(() => {
      t.find.replace(true);
    });
    expect(t.said()).toBe('2 deleted. Ctrl+Z restores them.');
  });

  it('[WCAG 4.1.3] Undo and Redo of the page name a Replace as Replace, wherever they are pressed (walkthrough 2026-12-25b, L6)', () => {
    const t = setup();
    act(() => {
      t.find.setReplacement('wasp');
    });
    act(() => {
      t.find.replace(true);
    });
    const announced = () => t.runtime.store.getState().announcement.text;
    act(() => {
      t.runtime.controller.undoRedo('undo');
    });
    expect(announced()).toBe('Undone: Replace all.');
    act(() => {
      t.runtime.controller.undoRedo('redo');
    });
    expect(announced()).toBe('Redone: Replace all.');
    act(() => {
      t.runtime.controller.undoRedo('undo');
      t.find.replace(false);
    });
    act(() => {
      t.runtime.controller.undoRedo('undo');
    });
    expect(announced()).toBe('Undone: Replace.');
  });
});
