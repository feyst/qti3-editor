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

const G = graphic.graphicGapMatch;

/** A graphic gap match with a label and a picture, two drawn drop areas, the object selected. */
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
  editor.run('insert.interaction', {
    kind: 'graphic-gap-match',
    ...picture,
    pieces: ['images/sun.svg'],
  });
  let pos = -1;
  editor.view.state.doc.descendants((n, p) => {
    if (n.type.name === 'interaction') pos = p;
    return true;
  });
  const node = editor.view.state.doc.nodeAt(pos);
  if (!node) throw new Error('no object');
  let model = graphic.readModel(node.attrs['xml'] as XmlElement, 'qti-associable-hotspot');
  model = graphic.placeDrawing(
    model,
    graphic.rectArea({ x: 190, y: 140 }, { x: 412, y: 216 }),
    null,
  ).model;
  model = graphic.placeDrawing(model, graphic.circleArea({ x: 300, y: 100 }, 34), null).model;
  const xml = G.finishXml(model.xml, node.attrs['xml'] as XmlElement, {});
  editor.view.dispatch(editor.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, xml }));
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

describe('Graphic gap match Properties set the XML', () => {
  it('[vocab§1.2.10] qti-selections-dark, qti-selections-light, qti-unselected-hidden: Look', () => {
    const t = setup();
    t.click('graphic.look.selectionsDark');
    expect(t.xml()).toContain('qti-selections-dark');
    t.click('graphic.look.selectionsLight');
    t.click('graphic.look.unselectedHidden');
    expect(t.xml()).toContain('qti-selections-light');
    expect(t.xml()).toContain('qti-unselected-hidden');
    t.click('graphic.look.selectionsDark');
    expect(t.xml()).not.toContain('qti-selections-dark');
  });

  it('Pairs students may make: follows the areas until set; follow again; at least', () => {
    const t = setup();
    expect(t.xml()).toContain('max-associations="2"');
    t.change('graphic.gap.maxAssociations', '1');
    expect(t.xml()).toContain('max-associations="1"');
    expect(document.querySelector('[data-control-id="graphic.gap.followAreas"]')).not.toBeNull();
    t.click('graphic.gap.followAreas');
    expect(t.xml()).toContain('max-associations="2"');
    t.change('graphic.gap.minAssociations', '1');
    expect(t.xml()).toContain('min-associations="1"');
    t.change('graphic.gap.minAssociations', '0');
    expect(t.xml()).not.toContain('min-associations=');
  });

  it('Each picture and each drop area: any number of times; max-associations follows the areas', () => {
    const t = setup();
    t.change('graphic.gap.eachArea', 'any');
    expect(t.xml().match(/<qti-associable-hotspot[^>]*match-max="0"/g)).toHaveLength(2);
    expect(t.xml()).toContain('max-associations="0"');
    t.change('graphic.gap.eachArea', 'one');
    expect(t.xml()).toContain('max-associations="2"');
    t.change('graphic.gap.eachPicture', 'any');
    expect(t.xml()).toMatch(/<qti-gap-img[^>]*match-max="0"/);
  });

  it('Correct pairs are the same key as the grid on the page, directed piece to area', () => {
    const t = setup();
    t.click('graphic.gap.correct', 0);
    expect(t.xml()).toContain('<qti-value>P1 A1</qti-value>');
    expect(t.xml()).toContain('base-type="directedPair"');
    t.click('graphic.gap.correct', 0);
    expect(t.xml()).not.toContain('qti-correct-response');
  });

  it('[asi-3.0.1:qti-gap-img/@match-min] a picture must be used at least … times, and 0 removes the attribute', () => {
    const t = setup();
    t.change('graphic.gap.pieceMin', '1');
    expect(t.xml()).toMatch(/<qti-gap-img[^>]*match-min="1"/);
    t.change('graphic.gap.pieceMin', '0');
    expect(t.xml()).not.toContain('match-min');
  });

  it('Pictures and labels: can be used, spoken label, start place, only pairs with, show only when', () => {
    const t = setup();
    t.change('graphic.gap.pieceMax', '2');
    expect(t.xml()).toMatch(/<qti-gap-img[^>]*match-max="2"/);
    t.change('graphic.gap.pieceSpoken', 'Sun');
    expect(t.xml()).toContain('object-label="Sun"');
    t.change('graphic.gap.pieceTop', '10');
    t.change('graphic.gap.pieceLeft', '20');
    expect(t.xml()).toContain('top="10"');
    expect(t.xml()).toContain('left="20"');
    t.change('graphic.gap.pieceGroup', 'A1 A2');
    expect(t.xml()).toContain('match-group="A1 A2"');
    t.change('graphic.gap.pieceShowWhen', 'show');
    t.change('graphic.gap.pieceVariable', 'SHOW_EXTRA');
    expect(t.xml()).toContain('template-identifier="SHOW_EXTRA"');
    t.change('graphic.gap.pieceShowWhen', 'always');
    expect(t.xml()).not.toContain('template-identifier');
  });

  it('Drop areas: takes, only pairs with; a raised match-max moves max-associations', () => {
    const t = setup();
    t.change('graphic.gap.areaMax', '3', 0);
    expect(t.xml()).toMatch(/<qti-associable-hotspot[^>]*match-max="3"/);
    expect(t.xml()).toContain('max-associations="4"');
    t.change('graphic.gap.areaGroup', 'P1', 1);
    expect(t.xml()).toContain('match-group="P1"');
  });

  it('This area keeps a whole-picture area out (HOT-01); name and exact coordinates work', () => {
    const t = setup();
    const shape = t.control('graphic.area.shape') as HTMLSelectElement;
    expect(shape.querySelector<HTMLOptionElement>('option[value="default"]')?.disabled).toBe(true);
    t.change('graphic.area.name', 'Top of the leaf');
    expect(t.xml()).toContain('hotspot-label="Top of the leaf"');
    t.change('graphic.area.left', '200');
    expect(t.xml()).toContain('coords="200,140,412,216"');
  });

  it('Where the pictures are shown, the width of the box, author label and messages', () => {
    const t = setup();
    t.change('graphic.gap.position', 'qti-choices-top');
    expect(t.xml()).toContain('qti-choices-top');
    t.change('graphic.gap.position', '');
    expect(t.xml()).not.toContain('qti-choices-');
    t.change('graphic.gap.boxWidth', '200');
    expect(t.xml()).toContain('data-choices-container-width="200"');
    t.change('graphic.authorLabel', 'photosynthesis');
    expect(t.xml()).toContain('label="photosynthesis"');
    t.change('graphic.messageFew', 'Place more');
    expect(t.xml()).toContain('data-min-selections-message="Place more"');
  });

  it('Show only when per piece writes template-identifier and show-hide (show and hide)', () => {
    const t = setup();
    t.change('graphic.gap.pieceShowWhen', 'show');
    expect(t.xml()).toContain('template-identifier="SHOW_EXTRA"');
    expect(t.xml()).toContain('show-hide="show"');
    t.change('graphic.gap.pieceVariable', 'SHOW_SUN');
    expect(t.xml()).toContain('template-identifier="SHOW_SUN"');
    t.change('graphic.gap.pieceShowWhen', 'hide');
    expect(t.xml()).toContain('show-hide="hide"');
    t.change('graphic.gap.pieceShowWhen', 'always');
    expect(t.xml()).not.toContain('template-identifier');
    expect(t.xml()).not.toContain('show-hide');
  });

  it('This drop area has its own match-max and match-group next to the table', () => {
    const t = setup();
    t.change('graphic.gap.thisAreaMax', '2');
    expect(t.xml()).toContain('identifier="A1" match-max="2"');
    t.change('graphic.gap.thisAreaGroup', 'P1');
    expect(t.xml()).toContain('match-group="P1"');
  });

  it('Reading order is on the Accessibility tab', () => {
    const t = setup();
    t.view.rerender(t.ui('accessibility'));
    expect(document.querySelector('[data-control-id="graphic.readingOrder"]')).not.toBeNull();
  });
});
