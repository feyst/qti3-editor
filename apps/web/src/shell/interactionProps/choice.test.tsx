// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { createItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const c of cleanups.splice(0)) c();
});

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

function setup(kind: 'choice' | 'order') {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item: createItem({ identifier: 'i1', title: 'T', lang: 'en' }),
    t: editorT,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  editor.run('insert.interaction', { kind });
  cleanups.push(() => {
    editor.destroy();
    mount.remove();
  });
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  const ui = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return (
      <ShellContextProvider value={context}>
        <PageProperties doc={doc} />
      </ShellContextProvider>
    );
  };
  const view = render(ui(), { wrapper: ({ children }) => wrapper({ children }) });
  const control = (name: string) => {
    const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(
      `[data-control-id="${name}"]`,
    );
    if (!el) throw new Error(`no control ${name}`);
    return el;
  };
  const change = (name: string, value: string) => {
    fireEvent.change(control(name), { target: { value } });
    view.rerender(ui());
  };
  return { editor, change, control, view, ui, xml: () => serializeItem(editor.currentItem()) };
}

describe('Choice Properties set the XML', () => {
  it('Students pick, at most, at least and shuffle', () => {
    const t = setup('choice');
    t.change('choice.pick', 'upto');
    expect(t.xml()).toContain('max-choices="2"');
    expect(t.xml()).toContain('cardinality="multiple"');
    t.change('choice.maxChoices', '3');
    expect(t.xml()).toContain('max-choices="3"');
    t.change('choice.minChoices', '2');
    expect(t.xml()).toContain('min-choices="2"');
    t.change('choice.pick', 'any');
    expect(t.xml()).toContain('max-choices="0"');
    t.change('choice.pick', 'one');
    expect(t.xml()).toContain('max-choices="1"');
    expect(t.xml()).toContain('cardinality="single"');
    fireEvent.click(t.control('choice.shuffle'));
    expect(t.xml()).toContain('shuffle="true"');
  });

  it('Correct answer is the same key as Mark correct', () => {
    const t = setup('choice');
    const boxes = document.querySelectorAll<HTMLInputElement>('[data-control-id="choice.correct"]');
    fireEvent.click(boxes[1] as HTMLInputElement);
    expect(t.xml()).toContain('<qti-value>ChoiceB</qti-value>');
    t.view.rerender(t.ui());
    expect(
      (document.querySelectorAll('[data-control-id="choice.correct"]')[1] as HTMLInputElement)
        .checked,
    ).toBe(true);
    fireEvent.click(document.querySelectorAll('[data-control-id="choice.correct"]')[1] as Element);
    expect(t.xml()).not.toContain('qti-correct-response');
  });
});

describe('Order Properties set the XML', () => {
  it('All answers / only some, and shuffle', () => {
    const t = setup('order');
    t.change('order.pick', 'some');
    expect(t.xml()).toContain('max-choices="3"');
    t.change('order.maxChoices', '2');
    // "Only some": the key is the first two answers (ADR 0026).
    expect(t.xml().match(/<qti-value>Choice/g)?.length).toBe(2);
    t.change('order.minChoices', '2');
    expect(t.xml()).toContain('min-choices="2"');
    t.change('order.pick', 'all');
    expect(t.xml()).not.toContain('max-choices=');
    fireEvent.click(t.control('order.shuffle'));
    expect(t.xml()).toContain('shuffle="false"');
  });

  it('Keep in place when shuffling is in Properties for every answer, also before shuffle is on (H3)', () => {
    for (const kind of ['choice', 'order'] as const) {
      const t = setup(kind);
      const boxes = document.querySelectorAll<HTMLInputElement>(
        `[data-control-id="${kind}.keepInPlace"]`,
      );
      expect(boxes.length).toBeGreaterThan(1);
      fireEvent.click(boxes[0] as HTMLInputElement);
      const xml = t.xml();
      expect(xml.match(/fixed="true"/g)?.length).toBe(1);
      expect(xml).toMatch(/<qti-simple-choice[^>]*fixed="true"/);
      cleanup();
    }
  });
});
