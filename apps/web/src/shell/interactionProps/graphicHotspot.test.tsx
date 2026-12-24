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
import { PageAccessibility, PageProperties } from '../PageProperties';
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

/** A hotspot with two drawn areas, A1 chosen on the page. */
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
  editor.run('insert.interaction', { kind: 'hotspot', ...picture });
  // Draw two areas as the pen would.
  let pos = -1;
  editor.view.state.doc.descendants((n, p) => {
    if (n.type.name === 'interaction') pos = p;
    return true;
  });
  const node = editor.view.state.doc.nodeAt(pos);
  if (!node) throw new Error('no object');
  let model = graphic.readModel(node.attrs['xml'] as XmlElement, 'qti-hotspot-choice');
  model = graphic.placeDrawing(
    model,
    graphic.rectArea({ x: 190, y: 140 }, { x: 412, y: 216 }),
    null,
  ).model;
  model = graphic.placeDrawing(model, graphic.circleArea({ x: 300, y: 100 }, 34), null).model;
  editor.view.dispatch(
    editor.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, xml: model.xml }),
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
  graphic.setSelectedArea(frame, 'A1');

  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  const ui = (tab: 'properties' | 'accessibility' = 'properties') => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return (
      <ShellContextProvider value={context}>
        {tab === 'properties' ? <PageProperties doc={doc} /> : <PageAccessibility doc={doc} />}
      </ShellContextProvider>
    );
  };
  const view = render(ui(), { wrapper: ({ children }) => wrapper({ children }) });
  const control = (name: string, index = 0) => {
    const el = document.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      `[data-control-id="${name}"]`,
    )[index];
    if (!el) throw new Error(`no control ${name}`);
    return el;
  };
  const change = (name: string, value: string, index = 0) => {
    fireEvent.change(control(name, index), { target: { value } });
    view.rerender(ui());
  };
  const click = (name: string, index = 0) => {
    fireEvent.click(control(name, index));
    view.rerender(ui());
  };
  return {
    editor,
    change,
    click,
    control,
    view,
    ui,
    xml: () => serializeItem(editor.currentItem()),
  };
}

describe('Hotspot Properties set the XML', () => {
  it('Students click: one, up to, any, and an answer is required', () => {
    const t = setup();
    t.change('graphic.hotspot.pick', 'upto');
    expect(t.xml()).toContain('max-choices="2"');
    expect(t.xml()).toContain('cardinality="multiple"');
    t.change('graphic.hotspot.maxChoices', '3');
    expect(t.xml()).toContain('max-choices="3"');
    t.change('graphic.hotspot.minChoices', '2');
    expect(t.xml()).toContain('min-choices="2"');
    t.change('graphic.hotspot.pick', 'any');
    expect(t.xml()).toContain('max-choices="0"');
    expect(t.xml()).not.toContain('min-choices=');
    t.change('graphic.hotspot.pick', 'one');
    expect(t.xml()).toContain('max-choices="1"');
    expect(t.xml()).toContain('cardinality="single"');
    t.click('graphic.hotspot.required');
    expect(t.xml()).toContain('min-choices="1"');
    t.click('graphic.hotspot.required');
    expect(t.xml()).not.toContain('min-choices=');
  });

  it('Correct areas are the same key as Mark correct', () => {
    const t = setup();
    t.click('graphic.hotspot.correct', 1);
    expect(t.xml()).toContain('<qti-value>A2</qti-value>');
    expect(
      (
        document.querySelectorAll(
          '[data-control-id="graphic.hotspot.correct"]',
        )[1] as HTMLInputElement
      ).checked,
    ).toBe(true);
    t.click('graphic.hotspot.correct', 1);
    expect(t.xml()).not.toContain('qti-correct-response');
  });

  it('This area: name, shape, exact coordinates and the unit', () => {
    const t = setup();
    t.change('graphic.area.name', 'Roots');
    expect(t.xml()).toContain('hotspot-label="Roots"');
    t.change('graphic.area.left', '200');
    t.change('graphic.area.top', '150');
    t.change('graphic.area.right', '400');
    t.change('graphic.area.bottom', '210');
    expect(t.xml()).toContain('coords="200,150,400,210"');
    t.change('graphic.area.unit', 'pct');
    expect(t.xml()).toContain('coords="33%,39%,67%,55%"');
    t.change('graphic.area.unit', 'px');
    t.change('graphic.area.shape', 'circle');
    expect(t.xml()).toContain('shape="circle"');
    t.change('graphic.area.r', '20');
    expect(t.xml()).toMatch(
      /shape="circle"[^>]*coords="\d+,\d+,20"|coords="\d+,\d+,20"[^>]*shape="circle"/,
    );
    t.change('graphic.area.shape', 'poly');
    expect(t.xml()).toContain('shape="poly"');
  });

  it('Show only when writes template-identifier and show-hide, and removes them again', () => {
    const t = setup();
    t.change('graphic.area.showWhen', 'show');
    expect(t.xml()).toContain('template-identifier="SHOW_EXTRA"');
    expect(t.xml()).toContain('show-hide="show"');
    t.change('graphic.area.variable', 'EXTRA_2');
    expect(t.xml()).toContain('template-identifier="EXTRA_2"');
    t.change('graphic.area.showWhen', 'hide');
    expect(t.xml()).toContain('show-hide="hide"');
    t.change('graphic.area.showWhen', 'always');
    expect(t.xml()).not.toContain('template-identifier');
  });

  it('This picture: the description never goes empty; size scales the areas; they can stay', () => {
    const t = setup();
    t.change('graphic.picture.alt', 'A tree');
    expect(t.xml()).toContain('alt="A tree"');
    t.change('graphic.picture.alt', '');
    expect(t.xml()).toContain('alt="A tree"');
    t.change('graphic.picture.width', '1200');
    expect(t.xml()).toContain('width="1200"');
    expect(t.xml()).toContain('height="760"');
    expect(t.xml()).toContain('coords="380,280,824,432"');
    t.click('graphic.picture.scaleAreas');
    t.change('graphic.picture.width', '600');
    expect(t.xml()).toContain('width="600"');
    expect(t.xml()).toContain('coords="380,280,824,432"');
    // The address is taken when the field is left, not on every key (user test #6).
    t.change('graphic.picture.src', 'images/other.png');
    expect(t.xml()).not.toContain('src="images/other.png"');
    fireEvent.blur(t.control('graphic.picture.src'));
    expect(t.xml()).toContain('src="images/other.png"');
  });

  it('[vocab§1.2.5] Look, author label and the messages', () => {
    const t = setup();
    t.click('graphic.look.selectionsDark');
    expect(t.xml()).toContain('class="qti-selections-dark"');
    t.click('graphic.look.unselectedHidden');
    expect(t.xml()).toContain('qti-unselected-hidden');
    t.click('graphic.look.selectionsDark');
    expect(t.xml()).not.toContain('qti-selections-dark');
    t.change('graphic.authorLabel', 'plant-1');
    expect(t.xml()).toContain('label="plant-1"');
    t.change('graphic.messageFew', 'Click one');
    expect(t.xml()).toContain('data-min-selections-message="Click one"');
    t.change('graphic.messageMany', 'Too many');
    expect(t.xml()).toContain('data-max-selections-message="Too many"');
  });

  it('Reading order: by position sorts the areas in the file, as listed keeps the rows', () => {
    const t = setup();
    const ids = (x: string) => [...x.matchAll(/identifier="(A\d)"/g)].map((m) => m[1]);
    expect(ids(t.xml())).toEqual(['A1', 'A2']);
    t.view.rerender(t.ui('accessibility'));
    fireEvent.change(
      document.querySelector('[data-control-id="graphic.readingOrder"]') as HTMLSelectElement,
      {
        target: { value: 'position' },
      },
    );
    // The circle (y 100) lies above the rectangle (y 178): by position it comes first.
    expect(ids(t.xml())).toEqual(['A2', 'A1']);
    t.view.rerender(t.ui('accessibility'));
    fireEvent.change(
      document.querySelector('[data-control-id="graphic.readingOrder"]') as HTMLSelectElement,
      {
        target: { value: 'listed' },
      },
    );
    expect(ids(t.xml())).toEqual(['A2', 'A1']);
  });
});
