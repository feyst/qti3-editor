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

/** A graphic order or associate with four drawn areas A1 .. A4, A1 chosen on the page. */
function setup(kind: 'graphic-order' | 'graphic-associate') {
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
  editor.run('insert.interaction', { kind, ...picture });
  // Draw two areas as the pen would.
  let pos = -1;
  editor.view.state.doc.descendants((n, p) => {
    if (n.type.name === 'interaction') pos = p;
    return true;
  });
  const node = editor.view.state.doc.nodeAt(pos);
  if (!node) throw new Error('no object');
  const choice = kind === 'graphic-order' ? 'qti-hotspot-choice' : 'qti-associable-hotspot';
  let model = graphic.readModel(node.attrs['xml'] as XmlElement, choice);
  for (let i = 0; i < 4; i += 1) {
    const area = graphic.rectArea({ x: 20 + i * 130, y: 40 }, { x: 120 + i * 130, y: 120 });
    model = graphic.placeDrawing(model, area, null, 'position').model;
  }
  editor.view.dispatch(
    editor.view.state.tr.setNodeMarkup(pos, undefined, {
      ...node.attrs,
      xml: model.xml,
      key: kind === 'graphic-order' ? model.rows.map((r) => r.id) : [],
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

describe('Messages the specification does not define for graphic associate', () => {
  it('[asi-3.0.1:qti-graphic-associate-interaction/@data-*] are not offered, and a message that was read is kept', () => {
    const t = setup('graphic-associate');
    let pos = -1;
    t.editor.view.state.doc.descendants((n, p) => {
      if (n.type.name === 'interaction') pos = p;
      return true;
    });
    const node = t.editor.view.state.doc.nodeAt(pos);
    if (!node) throw new Error('no object');
    const xml = node.attrs['xml'] as XmlElement;
    t.editor.view.dispatch(
      t.editor.view.state.tr.setNodeMarkup(pos, undefined, {
        ...node.attrs,
        xml: {
          ...xml,
          attributes: { ...xml.attributes, 'data-min-selections-message': 'Connect more' },
        },
      }),
    );
    t.view.rerender(t.ui());
    expect(document.querySelector('[data-control-id="graphic.messageFew"]')).toBeNull();
    expect(document.querySelector('[data-control-id="graphic.messageMany"]')).toBeNull();
    t.change('graphic.authorLabel', 'Plants');
    expect(t.xml()).toContain('data-min-selections-message="Connect more"');
  });
});

describe('Graphic order Properties set the XML', () => {
  it('[vocab§1.2.5] [vocab§1.2.10] the selection classes are not offered: the specification describes them for hotspot and graphic gap match only', () => {
    setup('graphic-order');
    for (const id of ['selectionsDark', 'selectionsLight', 'unselectedHidden'])
      expect(document.querySelector(`[data-control-id="graphic.look.${id}"]`)).toBeNull();
  });

  it('Students order: all areas, only some from-to, and the key follows', () => {
    const t = setup('graphic-order');
    expect(t.xml()).not.toContain('max-choices=');
    t.change('graphic.order.which', 'some');
    expect(t.xml()).toContain('min-choices="2"');
    expect(t.xml()).toContain('max-choices="3"');
    // The key is the first three rows (ORDER-01, interacties 3a).
    expect([...t.xml().matchAll(/<qti-value>(A\d)<\/qti-value>/g)].map((m) => m[1])).toEqual([
      'A1',
      'A2',
      'A3',
    ]);
    t.change('graphic.order.min', '4');
    expect(t.xml()).toContain('min-choices="4"');
    expect(t.xml()).toContain('max-choices="4"');
    t.change('graphic.order.max', '2');
    expect(t.xml()).toContain('max-choices="2"');
    expect(t.xml()).toContain('min-choices="2"');
    t.change('graphic.order.which', 'all');
    expect(t.xml()).not.toContain('max-choices=');
    expect(t.xml()).not.toContain('min-choices=');
  });

  it('Mix the order, Keep it and Warn me again write the reading order and data-qte-keep-order', () => {
    const t = setup('graphic-order');
    // By position the reading order is A1..A4 = the key: AUTH-10.
    t.view.rerender(t.ui('accessibility'));
    t.view.rerender(t.ui('accessibility'));
    fireEvent.click(t.control('graphic.order.mix'));
    const mixed = t.xml();
    expect(mixed.indexOf('identifier="A2"')).toBeLessThan(mixed.indexOf('identifier="A1"'));
    expect(mixed.indexOf('identifier="A4"')).toBeLessThan(mixed.indexOf('identifier="A1"'));
    // The key itself did not change.
    expect([...mixed.matchAll(/<qti-value>(A\d)<\/qti-value>/g)].map((m) => m[1])).toEqual([
      'A1',
      'A2',
      'A3',
      'A4',
    ]);
    t.view.rerender(t.ui('accessibility'));
    // Back to By position: the warning returns; Keep it silences it for good.
    fireEvent.change(t.control('graphic.readingOrder'), { target: { value: 'position' } });
    t.view.rerender(t.ui('accessibility'));
    fireEvent.click(t.control('graphic.order.keep'));
    expect(t.xml()).toContain('data-qte-keep-order="true"');
    t.view.rerender(t.ui('accessibility'));
    fireEvent.click(t.control('graphic.order.warnAgain'));
    expect(t.xml()).not.toContain('data-qte-keep-order');
  });

  it('Own order has an up button per line that rewrites the reading order, not the key', () => {
    const t = setup('graphic-order');
    t.view.rerender(t.ui('accessibility'));
    fireEvent.click(t.control('graphic.order.mix'));
    t.view.rerender(t.ui('accessibility'));
    const before = t.xml();
    const first = [...before.matchAll(/<qti-hotspot-choice identifier="(A\d)"/g)].map((m) => m[1]);
    const ups = document.querySelectorAll<HTMLButtonElement>(
      '[data-control-id="graphic.readingOrder.up"]',
    );
    expect(ups.length).toBe(4);
    expect(ups[0]?.disabled).toBe(true);
    fireEvent.click(ups[1] as HTMLButtonElement);
    const after = [...t.xml().matchAll(/<qti-hotspot-choice identifier="(A\d)"/g)].map((m) => m[1]);
    expect(after[0]).toBe(first[1]);
    expect(after[1]).toBe(first[0]);
    expect([...t.xml().matchAll(/<qti-value>(A\d)<\/qti-value>/g)].map((m) => m[1])).toEqual([
      'A1',
      'A2',
      'A3',
      'A4',
    ]);
  });

  it('Reading order: as listed writes the key order', () => {
    const t = setup('graphic-order');
    t.view.rerender(t.ui('accessibility'));
    fireEvent.change(t.control('graphic.readingOrder'), { target: { value: 'listed' } });
    expect(t.xml()).toContain('identifier="A1"');
  });
});

describe('Graphic associate Properties set the XML', () => {
  it('[vocab§1.2.5] [vocab§1.2.10] the selection classes are not offered: the specification describes them for hotspot and graphic gap match only', () => {
    setup('graphic-associate');
    for (const id of ['selectionsDark', 'selectionsLight', 'unselectedHidden'])
      expect(document.querySelector(`[data-control-id="graphic.look.${id}"]`)).toBeNull();
  });

  it('Pairs students may make: at most, at least, follow the areas again', () => {
    const t = setup('graphic-associate');
    // The areas were drawn through the model here, not by a gesture of the panel: nothing followed.
    expect(t.xml()).toContain('max-associations="1"');
    t.change('graphic.associate.maxAssociations', '3');
    expect(t.xml()).toContain('max-associations="3"');
    t.change('graphic.associate.minAssociations', '1');
    expect(t.xml()).toContain('min-associations="1"');
    t.click('graphic.associate.follow');
    expect(t.xml()).toContain('max-associations="2"');
    t.change('graphic.associate.minAssociations', '0');
    expect(t.xml()).not.toContain('min-associations=');
  });

  it('This area: can be used at most/at least, and only pairs with', () => {
    const t = setup('graphic-associate');
    t.change('graphic.associate.matchMax', '2');
    expect(t.xml()).toMatch(/identifier="A1"[^>]*match-max="2"|match-max="2"[^>]*identifier="A1"/);
    // Another match-max stops the maximum from following the areas.
    t.change('graphic.associate.maxAssociations', '3');
    t.change('graphic.associate.matchMin', '1');
    expect(t.xml()).toContain('match-min="1"');
    t.click('graphic.associate.matchGroup', 0);
    t.click('graphic.associate.matchGroup', 1);
    expect(t.xml()).toContain('match-group="A2 A3"');
    t.click('graphic.associate.matchGroup', 0);
    t.click('graphic.associate.matchGroup', 1);
    expect(t.xml()).not.toContain('match-group=');
  });

  it('Correct pairs: a pair of the grid on the page can be taken out in Properties', () => {
    const t = setup('graphic-associate');
    const box = document.querySelector<HTMLInputElement>(
      '.qe-gx-grid input[data-a="A1"][data-b="A2"]',
    );
    box?.click();
    t.view.rerender(t.ui());
    expect(t.xml()).toContain('<qti-value>A1 A2</qti-value>');
    t.click('graphic.associate.correct', 0);
    expect(t.xml()).not.toContain('qti-correct-response');
  });
});
