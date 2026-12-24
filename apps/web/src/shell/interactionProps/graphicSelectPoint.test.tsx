// @vitest-environment jsdom
import {
  createPageEditor,
  graphic,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { createItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { NodeSelection } from '@tiptap/pm/state';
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

const picture = { src: 'images/plant.png', alt: 'A plant', width: 600, height: 380 };

/** Select point with one correct point (a circle row), the row selected. */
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
  editor.run('insert.interaction', { kind: 'select-point', ...picture });
  let pos = -1;
  editor.view.state.doc.descendants((n, p) => {
    if (n.type.name === 'interaction') pos = p;
    return true;
  });
  const node = editor.view.state.doc.nodeAt(pos);
  if (!node) throw new Error('no object');
  const state = (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {};
  let model = graphic.readPointModel(node.attrs['xml'] as XmlElement, state);
  const row = graphic.newPlaceholder(model);
  const centre = { x: 300, y: 100 };
  model = graphic.addRow(model, 'listed', {
    ...row,
    area: graphic.circleArea(centre, 30),
    placed: true,
    el: graphic.withPoint(row.el, centre),
  }).model;
  const parts = graphic.splitModel(model, state);
  editor.view.dispatch(
    editor.view.state.tr.setNodeMarkup(pos, undefined, {
      ...node.attrs,
      xml: parts.xml,
      key: parts.key,
      editor: { ...state, ...parts.state },
    }),
  );
  editor.view.dispatch(
    editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, pos)),
  );
  cleanups.push(() => {
    editor.destroy();
    mount.remove();
  });
  const frame = editor.view.nodeDOM(pos);
  if (!(frame instanceof HTMLElement)) throw new Error('no frame');
  graphic.setSelectedArea(frame, row.id);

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
  const change = (name: string, value: string) => {
    const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(
      `[data-control-id="${name}"]`,
    );
    if (!el) throw new Error(`no control ${name}`);
    fireEvent.change(el, { target: { value } });
    view.rerender(ui());
  };
  return { change, xml: () => serializeItem(editor.currentItem()) };
}

describe('Select point Properties set the XML', () => {
  it('[vocab§1.2.5] [vocab§1.2.10] the selection classes are not offered: the specification describes them for hotspot and graphic gap match only', () => {
    setup();
    for (const id of ['selectionsDark', 'selectionsLight', 'unselectedHidden'])
      expect(document.querySelector(`[data-control-id="graphic.look.${id}"]`)).toBeNull();
  });

  it('How students click: one (default), up to n writes max-choices and the mapping', () => {
    const t = setup();
    expect(t.xml()).toContain('max-choices="1"');
    expect(t.xml()).toContain('<qti-value>300 100</qti-value>');
    t.change('graphic.selectPoint.pick', 'upto');
    expect(t.xml()).toMatch(/max-choices="[2-9]"/);
    t.change('graphic.selectPoint.pick', 'any');
    expect(t.xml()).toContain('max-choices="0"');
  });

  it('Correct point: X and Y write the point of the key', () => {
    const t = setup();
    t.change('graphic.selectPoint.pointX', '310');
    expect(t.xml()).toContain('<qti-value>310 100</qti-value>');
    t.change('graphic.selectPoint.pointY', '90');
    expect(t.xml()).toContain('<qti-value>310 90</qti-value>');
  });

  it('Answer required: min-choices 1, never 0', () => {
    const t = setup();
    const el = document.querySelector<HTMLInputElement>(
      '[data-control-id="graphic.selectPoint.required"]',
    );
    if (!el) throw new Error('no required');
    fireEvent.click(el);
    expect(t.xml()).toContain('min-choices="1"');
  });
});
