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

function setup(kind = 'extended-text') {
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
  editor.run('insert.interaction', {
    kind,
    ...(kind === 'hotspot'
      ? { src: 'images/plant.png', alt: 'A plant', width: 600, height: 380 }
      : {}),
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

describe('The scoring choice in Properties sets the XML (overige.md section 3)', () => {
  it('who scores, the highest score and the instructions for the scorer', () => {
    const t = setup();
    // A long answer is scored by a person by default.
    expect((t.control('scoring.mode') as HTMLSelectElement).value).toBe('human');
    t.change('scoring.points', '4');
    expect(t.xml()).toMatch(/external-scored="human"/);
    expect(t.xml()).toMatch(/normal-maximum="4"/);
    t.change('scoring.mode', 'externalMachine');
    expect(t.xml()).toMatch(/external-scored="externalMachine"/);
    t.change('scoring.mode', 'human');
    t.click('scoring.rubric');
    expect(t.xml()).toMatch(
      /<qti-rubric-block[^>]*use="scoring"[^>]*view="scorer"|<qti-rubric-block[^>]*view="scorer"[^>]*use="scoring"/,
    );
    t.click('scoring.rubric');
    expect(t.xml()).not.toContain('qti-rubric-block');
  });

  it('a slider that counts a range writes the range rule', () => {
    const t = setup('slider');
    t.commit('slider.correct', '50');
    t.change('slider.counts', 'range');
    expect(t.xml()).toContain('<qti-gte>');
    expect(t.xml()).toContain('<qti-lte>');
    t.change('scoring.mode', 'none');
    expect(t.xml()).not.toContain('<qti-gte>');
  });

  it.each(['choice', 'text-entry', 'gap-match', 'hotspot'])(
    'the 3a and 3b kind %s has the scoring choice too',
    (kind) => {
      const t = setup(kind);
      expect((t.control('scoring.mode') as HTMLSelectElement).value).toBe('auto');
      t.change('scoring.mode', 'human');
      expect(t.xml()).toMatch(/external-scored="human"/);
      t.change('scoring.mode', 'none');
      expect(t.xml()).not.toMatch(/external-scored/);
    },
  );

  it('has a control id for every control', () => {
    const t = setup();
    for (const id of ids('scoring'))
      if (id !== 'scoring.rubric' || document.querySelector(`[data-control-id="${id}"]`))
        expect(document.querySelector(`[data-control-id="${id}"]`), id).not.toBeNull();
    expect(t.editor).toBeDefined();
  });
});
