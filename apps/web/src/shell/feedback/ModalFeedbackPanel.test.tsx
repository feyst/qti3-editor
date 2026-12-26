// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-non-null-assertion */
// The panel of pop-ups under the page (ADR 0042, addition; info§2.6, info§5.93
// qti-modal-feedback): typing a title and a text, and taking a pop-up away.
import { modalFeedback } from '@qti3-editor/editor';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { TextSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AlternativesDialog } from '../a11y/AlternativesDialog';
import { useShellState } from '../context';
import { flowPlane } from '../flowPlane';
import { ObjectMenu } from '../ObjectMenu';
import { activeDoc } from '../store';
import { mountNewItem, stubLayout, xsdErrors } from '../testingPage';
import { ModalFeedbackPanel } from './ModalFeedbackPanel';

vi.setConfig({ testTimeout: 120_000 });
beforeAll(stubLayout);
const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const c of cleanups.splice(0)) c();
});

function Panel() {
  const doc = useShellState((s) => activeDoc(s));
  return doc ? (
    <>
      <ModalFeedbackPanel doc={doc} />
      <ObjectMenu doc={doc} />
    </>
  ) : null;
}

function setup() {
  const s = mountNewItem();
  cleanups.push(s.unmount);
  s.runtime.controller.page.editItem(
    s.id,
    (item) =>
      modalFeedback.addModalFeedback(item, { outcome: 'FEEDBACK', identifier: 'RESPONSE_EMPTY' }),
    'modal-add',
  );
  render(<Panel />, { wrapper: s.wrapper });
  return s;
}

/** Focuses the text of the first pop-up, changes it, and leaves it. */
const write = (change: (view: EditorView) => void) => {
  const text = document.querySelector<HTMLElement>('[data-modal-text] .ProseMirror');
  if (!text) throw new Error('no text');
  act(() => {
    fireEvent.focusIn(text);
  });
  const view = flowPlane.current()?.editor.view;
  if (!view) throw new Error('the text is not the open plane');
  act(() => {
    change(view);
    fireEvent.focusOut(text);
  });
};

const type = (selector: string, value: string) => {
  const field = document.querySelector(selector) as HTMLInputElement;
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};

describe('the pop-up panel (ADR 0042, addition)', () => {
  it('[asi-3.0.1:qti-modal-feedback/@title] a typed title and text are written; an emptied title goes', async () => {
    const s = setup();
    type('[data-control-id="feedback.modal.title"]', 'Not quite');
    write((view) => {
      view.dispatch(view.state.tr.insertText('Look at the picture again'));
    });
    const written = s.xml();
    expect(written).toMatch(/<qti-modal-feedback [^>]*title="Not quite"/);
    expect(written).toContain('Look at the picture again');
    expect(await xsdErrors(written)).toEqual([]);
    type('[data-control-id="feedback.modal.title"]', '');
    expect(s.xml()).not.toContain('title="Not quite"');
  });

  it('[docs/specs/woordenlijst.md] the feedback variable and the attributes wait under More; the words a teacher uses stay in sight (Dutch walkthrough 2026-12-26, L3)', () => {
    setup();
    const outcome = document.querySelector('[data-control-id="feedback.modal.outcome"]');
    const more = outcome?.closest('details');
    expect(more?.open).toBe(false);
    expect(more?.querySelector('summary')?.textContent).toBe('More');
    expect(
      document.querySelector('[data-control-id="feedback.modal.title"]')?.closest('details'),
    ).toBeNull();
    expect(
      document.querySelector('[data-control-id="feedback.modal.when"]')?.closest('details'),
    ).toBeNull();
  });

  it('Delete takes the pop-up out of the item and the panel goes with the last one', () => {
    const s = setup();
    expect(s.xml()).toContain('<qti-modal-feedback');
    fireEvent.click(document.querySelector('[data-control-id="feedback.modal.remove"]') as Element);
    expect(s.xml()).not.toContain('<qti-modal-feedback');
    expect(document.querySelector('[data-modal-feedback]')).toBeNull();
  });

  it('[asi-3.0.1:qti-modal-feedback] rich content is edited, not kept as it is (info§5.93)', async () => {
    const s = setup();
    write((view) => {
      view.dispatch(view.state.tr.insertText('Well done'));
    });
    cleanup();
    render(<Panel />, { wrapper: s.wrapper });
    write((view) => {
      view.dispatch(view.state.tr.addMark(1, 5, view.state.schema.marks['strong']!.create()));
    });
    const written = s.xml();
    expect(written).toContain('<strong>Well</strong> done');
    expect(await xsdErrors(written)).toEqual([]);
    cleanup();
    render(<Panel />, { wrapper: s.wrapper });
    const text = document.querySelector('[data-modal-text] .ProseMirror');
    expect(text?.querySelector('strong')?.textContent).toBe('Well');
    expect(text?.getAttribute('contenteditable')).toBe('true');
  });

  it('[asi-3.0.1:qti-modal-feedback | info§5.29] Alternatives for a paragraph: card in the item, reference in the pop-up, one Ctrl+Z', async () => {
    const s = setup();
    write((view) => {
      view.dispatch(view.state.tr.insertText('Well done'));
    });
    const press = (selector: string) => {
      act(() => {
        fireEvent.click(document.querySelector(selector) as Element);
      });
    };
    press('[data-control-id="feedback.modal.alternatives"]');
    fireEvent.change(document.querySelector('[data-control-id="catalog.alt.support"]')!, {
      target: { value: 'simplified-language-portions' },
    });
    fireEvent.change(document.querySelector('[data-control-id="catalog.alt.text"]')!, {
      target: { value: 'Good.' },
    });
    press('[data-button-id="ok"]');
    const added = s.xml();
    expect(added).toContain('<p data-catalog-idref="alt-p1">Well done</p>');
    expect(added).toContain('<qti-catalog id="alt-p1">');
    expect(await xsdErrors(added)).toEqual([]);
    // The dialog puts the focus back in the pop-up a frame later: Ctrl+Z is pressed there.
    await act(async () => {
      await new Promise((done) => window.requestAnimationFrame(done));
    });
    expect(flowPlane.current()).not.toBeNull();
    act(() => {
      s.runtime.controller.undoRedo('undo');
    });
    expect(s.xml()).not.toContain('qti-catalog');
    expect(s.xml()).not.toContain('data-catalog-idref');
    expect(s.xml()).toContain('Well done');
  });

  const textOf = () => document.querySelector<HTMLElement>('[data-modal-text] .ProseMirror')!;
  const press = (selector: string) => {
    act(() => {
      fireEvent.click(document.querySelector(selector) as Element);
    });
  };
  /** Shift+F10 in the text of the pop-up with the cursor at `from` (to `to`). */
  const shiftF10 = (from: number, to = from) => {
    act(() => {
      fireEvent.focusIn(textOf());
    });
    const view = flowPlane.current()!.editor.view;
    act(() => {
      view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to)));
      fireEvent.keyDown(view.dom, { key: 'F10', shiftKey: true });
    });
  };
  const menuIds = () =>
    [...document.querySelectorAll('[data-object-menu] [data-item-id]')].map((el) =>
      el.getAttribute('data-item-id'),
    );
  const change = (id: string, value: string) => {
    fireEvent.change(document.querySelector(`[data-control-id="${id}"]`)!, { target: { value } });
  };

  it('[asi-3.0.1:qti-modal-feedback | info§5.29] Shift+F10 in a pop-up: the glossary writes its card in the item', async () => {
    const s = setup();
    write((view) => {
      view.dispatch(view.state.tr.insertText('Look at the river'));
    });
    shiftF10(13, 18);
    expect(menuIds()).toContain('a11y.glossary');
    expect(menuIds()).not.toContain('properties');
    press('[data-object-menu] [data-item-id="a11y.glossary"]');
    change('catalog.glossary.definition', 'Water on its way to the sea.');
    press('[data-button-id="ok"]');
    expect(document.querySelector('[data-control-id="catalog.glossary.definition"]')).toBeNull();
    const xml = s.xml();
    expect(xml).toContain('<qti-card support="glossary-on-screen">');
    expect(xml).toMatch(/<span data-catalog-idref="[^"]+">river<\/span>/);
    expect(await xsdErrors(xml)).toEqual([]);
  });

  it('[asi-3.0.1:qti-modal-feedback] a press on a button under the text keeps the focus in the text, so the page does not move under the click', () => {
    setup();
    for (const selector of [
      '[data-control-id="feedback.modal.alternatives"]',
      '[data-control-id="feedback.modal.remove"]',
      '[data-modal-more] summary',
    ]) {
      // fireEvent answers false when the default (moving the focus) was prevented.
      expect(fireEvent.mouseDown(document.querySelector(selector)!)).toBe(false);
    }
  });

  it('[info§5.29] Alternatives in this item: a card of a pop-up says so, and Edit opens it there', () => {
    const s = setup();
    write((view) => {
      view.dispatch(view.state.tr.insertText('Well done'));
    });
    press('[data-control-id="feedback.modal.alternatives"]');
    change('catalog.alt.support', 'simplified-language-portions');
    change('catalog.alt.text', 'Good.');
    press('[data-button-id="ok"]');
    const onClose = vi.fn();
    render(<AlternativesDialog doc={activeDoc(s.runtime.store.getState())!} onClose={onClose} />, {
      wrapper: s.wrapper,
    });
    const table = document.querySelector('[data-alternatives-table]')!;
    expect(table.textContent).toContain('in pop-up feedback “Pop-up 1”');
    press('[data-alternatives-table] button');
    expect(onClose).toHaveBeenCalled();
    const text = document.querySelector<HTMLTextAreaElement>(
      '[data-control-id="catalog.alt.text"]',
    );
    expect(text?.value).toBe('Good.');
    change('catalog.alt.text', 'Very good.');
    press('[data-dialog-id="catalog-alternative"] [data-button-id="ok"]');
    expect(s.xml()).toContain('Very good.');
  });

  it('a question cannot go in a pop-up', () => {
    setup();
    const text = document.querySelector<HTMLElement>('[data-modal-text] .ProseMirror')!;
    act(() => {
      fireEvent.focusIn(text);
    });
    expect(flowPlane.current()?.editor.can('insert.choice').ok).toBe(false);
  });
});
