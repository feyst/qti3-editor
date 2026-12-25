// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-non-null-assertion */
// The tab Accessibility with the cursor in the text of a pop-up (info§5.29, info§5.93
// qti-modal-feedback): it is about the paragraph of the pop-up, not about one of the item.
import { modalFeedback } from '@qti3-editor/editor';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { useShellState } from '../context';
import { flowPlane } from '../flowPlane';
import { PageAccessibility } from '../PageProperties';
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
      <PageAccessibility doc={doc} />
    </>
  ) : null;
}

const q = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const press = (selector: string) => {
  act(() => {
    fireEvent.click(q(selector));
  });
};
const alternatives = () => q('[data-a11y-alternatives]');

/** An item with one paragraph and a pop-up with two, the cursor in the second of the pop-up. */
function setup() {
  const s = mountNewItem();
  cleanups.push(s.unmount);
  const page = s.editor().view;
  act(() => {
    page.dispatch(page.state.tr.insertText('Which river is longest?'));
  });
  s.runtime.controller.page.editItem(
    s.id,
    (item) =>
      modalFeedback.addModalFeedback(item, { outcome: 'FEEDBACK', identifier: 'RESPONSE_EMPTY' }),
    'modal-add',
  );
  render(<Panel />, { wrapper: s.wrapper });
  const text = q('[data-modal-text] .ProseMirror');
  act(() => {
    fireEvent.focusIn(text);
  });
  const view = flowPlane.current()!.editor.view;
  act(() => {
    view.dispatch(view.state.tr.insertText('Well done'));
    view.dispatch(view.state.tr.split(view.state.selection.from));
    view.dispatch(view.state.tr.insertText('Second line'));
    fireEvent.focusOut(text);
  });
  return s;
}

const fill = (words: string) => {
  fireEvent.change(q('[data-control-id="catalog.alt.support"]'), {
    target: { value: 'simplified-language-portions' },
  });
  fireEvent.change(q('[data-control-id="catalog.alt.text"]'), { target: { value: words } });
  press('[data-button-id="ok"]');
};

describe('Accessibility with the cursor in a pop-up (walkthrough 2026-12-25 M3)', () => {
  it('[asi-3.0.1:qti-modal-feedback | info§5.29] Alternatives are those of the paragraph in the pop-up, and Add writes there', async () => {
    const s = setup();
    expect(alternatives().textContent).toContain('paragraph 2');
    press('[data-control-id="catalog.section.addAlternative"]');
    fill('Short.');
    const xml = s.xml();
    expect(xml).toMatch(/<p data-catalog-idref="[^"]+">Second line<\/p>/);
    expect(xml).not.toMatch(/data-catalog-idref="[^"]+">Which river/);
    expect(await xsdErrors(xml)).toEqual([]);
    // The tab stays with that paragraph and shows its card.
    await act(async () => {
      await new Promise((done) => window.requestAnimationFrame(done));
    });
    expect(alternatives().textContent).toContain('paragraph 2');
    expect(alternatives().textContent).toContain('Short.');
  });

  it('[info§5.29] deleting the last alternative leaves the focus and the tab in the pop-up', async () => {
    setup();
    press('[data-control-id="catalog.section.addAlternative"]');
    fill('Short.');
    press('[data-control-id="catalog.section.deleteCard"]');
    await act(async () => {
      await new Promise((done) => window.requestAnimationFrame(done));
    });
    expect(q('[data-modal-text]').contains(document.activeElement)).toBe(true);
    expect(alternatives().textContent).toContain('paragraph 2');
  });

  it('[info§5.29] follows the cursor in the pop-up, and goes back to the item with it', () => {
    const s = setup();
    expect(alternatives().textContent).toContain('paragraph 2');
    const view = flowPlane.current()!.editor.view;
    act(() => {
      view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 2)));
    });
    expect(alternatives().textContent).toContain('paragraph 1');
    act(() => {
      fireEvent.focusIn(s.editor().view.dom);
    });
    // Back in the item: Add is about its paragraph again.
    press('[data-control-id="catalog.section.addAlternative"]');
    expect(s.doc().page.dialog).toMatchObject({
      kind: 'catalog',
      target: { kind: 'block', excerpt: 'Which river is longest?' },
    });
  });

  it('[asi-3.0.1:qti-modal-feedback] a screen reader setting of the paragraph is written at once', async () => {
    const s = setup();
    fireEvent.change(q('[data-control-id="page.ariaLabel"]'), { target: { value: 'Praise' } });
    fireEvent.blur(q('[data-control-id="page.ariaLabel"]'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(s.xml()).toMatch(/<p aria-label="Praise">Second line<\/p>/);
  });
});
