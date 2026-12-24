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
import { CONTROLS } from '../controls';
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

function setup() {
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
  cleanups.push(() => {
    editor.destroy();
    mount.remove();
  });
  editor.run('insert.interaction', { kind: 'slider' });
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
  /** A number field applies on leaving it (typing 100 must not pass through 1). */
  const commit = (name: string, value: string) => {
    fireEvent.change(control(name), { target: { value } });
    fireEvent.blur(control(name));
    view.rerender(ui());
  };
  const click = (name: string) => {
    fireEvent.click(control(name));
    view.rerender(ui());
  };
  return { editor, change, commit, click, control, xml: () => serializeItem(editor.currentItem()) };
}

const ids = (prefix: string) => Object.keys(CONTROLS).filter((k) => k.startsWith(`${prefix}.`));

describe('Slider Properties set the XML', () => {
  it('bounds, step, answer type, start, look: each control writes its attribute', () => {
    const t = setup();
    t.commit('slider.upper', '50');
    expect(t.xml()).toContain('upper-bound="50"');
    t.commit('slider.lower', '10');
    expect(t.xml()).toContain('lower-bound="10"');
    t.commit('slider.step', '5');
    expect(t.xml()).toContain('step="5"');
    t.commit('slider.step', '0.5');
    expect(t.xml()).toContain('step="0.5"');
    expect(t.xml()).toContain('base-type="float"');
    t.commit('slider.step', '1');
    expect(t.xml()).not.toContain('step="1"');
    t.change('slider.answerIs', 'float');
    expect(t.xml()).toContain('base-type="float"');
    t.commit('slider.start', '20');
    expect(t.xml()).toMatch(/RESPONSE"?[^>]*>\s*<qti-default-value>\s*<qti-value>20</);
    t.commit('slider.start', '');
    expect(t.xml()).not.toMatch(/RESPONSE"?[^>]*>\s*<qti-default-value>/);
    t.change('slider.direction', 'vertical');
    expect(t.xml()).toContain('orientation="vertical"');
    t.change('slider.direction', '');
    expect(t.xml()).not.toContain('orientation=');
    t.click('slider.reverse');
    expect(t.xml()).toContain('reverse="true"');
    t.click('slider.reverse');
    expect(t.xml()).not.toContain('reverse=');
    t.click('slider.stepLabel');
    expect(t.xml()).toContain('step-label="true"');
  });

  it('typing the upper bound does not move the lower one on the way', () => {
    const t = setup();
    t.commit('slider.lower', '20');
    t.commit('slider.upper', '100');
    expect(t.xml()).toContain('lower-bound="20"');
    expect(t.xml()).toContain('upper-bound="100"');
    t.commit('slider.upper', '5');
    expect(t.xml()).toContain('lower-bound="5"');
  });

  it('correct value and a range write the key and keep the middle for the response', () => {
    const t = setup();
    t.commit('slider.step', '5');
    t.commit('slider.correct', '85');
    expect(t.xml()).toMatch(/<qti-correct-response>\s*<qti-value>85<\/qti-value>/);
    t.change('slider.counts', 'range');
    expect(document.querySelector('[data-control-id="slider.rangeFrom"]')).not.toBeNull();
    expect((t.control('slider.rangeFrom') as HTMLInputElement).value).toBe('80');
    expect((t.control('slider.rangeTo') as HTMLInputElement).value).toBe('90');
    t.commit('slider.rangeFrom', '70');
    t.commit('slider.rangeTo', '95');
    expect((t.control('slider.rangeFrom') as HTMLInputElement).value).toBe('70');
    t.commit('slider.rangeFrom', '90');
    t.commit('slider.rangeTo', '100');
    // The key (85) now lies outside [90, 100]: the response holds the middle.
    expect(t.xml()).toMatch(/<qti-correct-response>\s*<qti-value>95<\/qti-value>/);
    t.change('slider.counts', 'exact');
    expect(document.querySelector('[data-control-id="slider.rangeFrom"]')).toBeNull();
    t.commit('slider.correct', '');
    expect(t.xml()).not.toContain('qti-correct-response');
  });

  it('renders every registered slider control (with a range)', () => {
    const t = setup();
    t.change('slider.counts', 'range');
    for (const id of ids('slider'))
      expect(document.querySelector(`[data-control-id="${id}"]`), id).not.toBeNull();
  });
});
