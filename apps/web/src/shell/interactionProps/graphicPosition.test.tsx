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

/** Position object with one object placed at 300,100 (tolerance 30), the row selected. */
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
  editor.run('insert.interaction', { kind: 'position-object', ...picture });
  let pos = -1;
  editor.view.state.doc.descendants((n, p) => {
    if (n.type.name === 'interaction') pos = p;
    return true;
  });
  const node = editor.view.state.doc.nodeAt(pos);
  if (!node) throw new Error('no object');
  const state = (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {};
  let model = graphic.readPositionModel(node.attrs['xml'] as XmlElement, state);
  const row = model.rows[0];
  if (!row) throw new Error('no object row');
  model = graphic.setArea(model, row.id, graphic.circleArea({ x: 300, y: 100 }, 30), 'listed');
  const parts = graphic.splitPositionModel(model, state);
  editor.view.dispatch(
    editor.view.state.tr.setNodeMarkup(pos, undefined, {
      ...node.attrs,
      xml: parts.xml,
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
  const change = (name: string, value: string, within = '') => {
    const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(
      `${within} [data-control-id="${name}"]`.trim(),
    );
    if (!el) throw new Error(`no control ${name}`);
    fireEvent.change(el, { target: { value } });
    fireEvent.blur(el);
    view.rerender(ui());
  };
  return { change, xml: () => serializeItem(editor.currentItem()) };
}

describe('Position object Properties set the XML', () => {
  it('[vocab§1.2.5] [vocab§1.2.10] the selection classes are not offered: the specification describes them for hotspot and graphic gap match only', () => {
    setup();
    for (const id of ['selectionsDark', 'selectionsLight', 'unselectedHidden'])
      expect(document.querySelector(`[data-control-id="graphic.look.${id}"]`)).toBeNull();
  });

  it('Place: X and Y write the point and the circle', () => {
    const t = setup();
    expect(t.xml()).toContain('<qti-value>300 100</qti-value>');
    t.change('graphic.position.placeX', '320');
    expect(t.xml()).toContain('<qti-value>320 100</qti-value>');
    expect(t.xml()).toContain('coords="320,100,30"');
  });

  it('Close enough: the tolerance is the radius of the one circle entry', () => {
    const t = setup();
    t.change('graphic.position.tolerance', '45');
    expect(t.xml()).toContain('coords="300,100,45"');
    expect(t.xml()).toContain('upper-bound="1"');
  });

  it('How many times: any writes max-choices 0', () => {
    const t = setup();
    t.change('graphic.position.pick', 'any');
    expect(t.xml()).toContain('max-choices="0"');
  });

  it('Attributes: id, label and a data attribute go to the position object, not the stage', () => {
    const t = setup();
    const own = '[data-attributes-of="qti-position-object-interaction"]';
    t.change('page.attr.id', 'obj-1', own);
    t.change('page.attr.label', 'The pot', own);
    expect(t.xml()).toMatch(/<qti-position-object-interaction[^>]* id="obj-1"/);
    expect(t.xml()).toMatch(/<qti-position-object-interaction[^>]* label="The pot"/);
    expect(t.xml()).not.toMatch(/<qti-position-object-stage[^>]* id="obj-1"/);
  });

  it('[conf§3.3] the position object takes the ARIA subset (ADR 0076 G5)', () => {
    const t = setup();
    const own = '[data-attributes-of="qti-position-object-interaction"]';
    const values = {
      'aria-label': 'The pot',
      'aria-labelledby': 'heading',
      'aria-describedby': 'note',
      'aria-hidden': 'false',
      'aria-live': 'polite',
      role: 'group',
    };
    for (const [name, value] of Object.entries(values)) t.change(`page.attr.${name}`, value, own);
    const tag = /<qti-position-object-interaction [^>]*>/.exec(t.xml())?.[0] ?? '';
    for (const [name, value] of Object.entries(values)) expect(tag).toContain(`${name}="${value}"`);
  });
});
