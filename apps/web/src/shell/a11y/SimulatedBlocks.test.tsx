// @vitest-environment jsdom
import type { PageEditor } from '@qti3-editor/editor';
import { TextSelection } from '@tiptap/pm/state';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { SimulatedBlocks } from './SimulatedBlocks';
import { supportsInItem } from './simulate';
import { VoiceReads } from './VoiceReads';
import type { ItemDocument } from '@qti3-editor/qti-model';
import { PageDialogs } from '../PageDialogs';
import { useShellState } from '../context';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

function Dialogs() {
  const doc = useShellState((s) => activeDoc(s));
  return doc ? <PageDialogs doc={doc} /> : null;
}

function must<E extends Element>(el: E | null): E {
  if (!el) throw new Error('missing element');
  return el;
}

function setup(text: string) {
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.controller.newItem();
  const host = document.createElement('div');
  document.body.append(host);
  const editor = runtime.controller.page.mount(id, host) as PageEditor;
  editor.view.dispatch(editor.view.state.tr.insertText(text, 1));
  const view = (ui: ReactNode) => render(ui, { wrapper: ({ children }) => wrapper({ children }) });
  const doc = () => activeDoc(runtime.store.getState()) as never;
  const item = () => runtime.controller.page.currentItem(id) as ItemDocument;
  return { runtime, id, editor, view, doc, item };
}

describe('Simulate PNP as components (ADR 0043, Simulate PNP, info§5.26 to §5.29; readAs)', () => {
  it('SimulatedBlocks shows the card of a chosen support and nothing for another', () => {
    const t = setup('The average speed is low.');
    t.view(<Dialogs />);
    t.editor.view.dispatch(
      t.editor.view.state.tr.setSelection(TextSelection.create(t.editor.view.state.doc, 5, 18)),
    );
    const entry = t.editor.menuFor(0, null).find((e) => e.id === 'a11y.glossary');
    if (!entry) throw new Error('no glossary entry');
    act(() => {
      entry.run();
    });
    fireEvent.change(
      must(
        document.querySelector<HTMLInputElement>('[data-control-id="catalog.glossary.definition"]'),
      ),
      { target: { value: 'How fast on average' } },
    );
    fireEvent.click(must(document.querySelector<HTMLButtonElement>('[data-button-id="ok"]')));

    expect(supportsInItem(t.item()).map((s) => s.support)).toEqual(['glossary-on-screen']);
    const shown = t.view(<SimulatedBlocks doc={t.doc()} supports={['glossary-on-screen']} />);
    // The word is a button that opens its definition (ADR 0052, from design A).
    const word = must(shown.container.querySelector<HTMLButtonElement>('[data-glossary-word]'));
    expect(word.getAttribute('aria-expanded')).toBe('false');
    expect(shown.container.querySelector('[data-glossary-definition]')).toBeNull();
    fireEvent.click(word);
    expect(word.getAttribute('aria-expanded')).toBe('true');
    expect(shown.container.querySelector('[data-glossary-definition]')?.textContent).toContain(
      'How fast on average',
    );
    fireEvent.click(word);
    expect(shown.container.querySelector('[data-glossary-definition]')).toBeNull();
    cleanup();
    const none = t.view(<SimulatedBlocks doc={t.doc()} supports={['sign-language']} />);
    expect(none.container.querySelector('[data-simulated-card]')).toBeNull();
    expect(none.container.querySelector('[data-simulated-block]')?.textContent).toContain(
      'The average speed is low.',
    );
  });

  it('supportsInItem is empty for an item without alternatives', () => {
    expect(supportsInItem(setup('Plain.').item())).toEqual([]);
  });

  it('VoiceReads lists the blocks, says what is read differently and what is not read', () => {
    const t = setup('Speed in km/h.');
    const pos = 0;
    t.editor.setNodeAttrs(pos, {
      data: { 'data-ssml': '{"sub":{"alias":"kilometres per hour"}}' },
    });
    const first = t.view(<VoiceReads doc={t.doc()} />);
    expect(first.container.querySelector('[data-voice-differs]')?.textContent).toContain(
      'kilometres per hour',
    );
    cleanup();
    t.editor.setNodeAttrs(pos, { data: { 'data-qti-suppress-tts': 'computer-read-aloud' } });
    const second = t.view(<VoiceReads doc={t.doc()} />);
    expect(second.container.querySelector('[data-voice-quiet]')).not.toBeNull();
  });
});
