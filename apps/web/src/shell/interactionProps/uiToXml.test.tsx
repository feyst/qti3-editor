// UI to XML for the interaction Properties that the matrix lists as built but not yet tested (group
// interacties): each scenario inserts the question, changes Properties through the same controls the author
// uses, serialises the item and checks the XML. Every item is checked against the ASI 3.0.1 XSD (one batch).
import {
  createPageEditor,
  graphic,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { createItem, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { NodeSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

vi.setConfig({ testTimeout: 120_000 });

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

/** Every item written below, checked against the XSD in the last test. */
const written: Record<string, string> = {};

interface Options {
  extra?: Record<string, unknown>;
  /** Changes the object before it is selected (draws areas, as the pen would). */
  prepare?: (
    editor: PageEditor,
    pos: number,
    node: import('@tiptap/pm/model').Node,
  ) => string | undefined;
  /** The area to select in the picture, if any. */
  area?: string;
  type?: string;
  /** An item body (the question is part of it) instead of inserting one. */
  body?: string;
}

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const itemWith = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

function setup(kind: string, opts: Options = {}) {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item:
      opts.body === undefined
        ? createItem({ identifier: 'i1', title: 'T', lang: 'en' })
        : parseItem(itemWith(opts.body)),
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
  if (opts.body === undefined) editor.run('insert.interaction', { kind, ...opts.extra });
  let pos = -1;
  editor.view.state.doc.descendants((n, p) => {
    if (n.type.name === (opts.type ?? 'interaction')) pos = p;
    return true;
  });
  const node = editor.view.state.doc.nodeAt(pos);
  if (!node) throw new Error('no object');
  const prepared = opts.prepare?.(editor, pos, node);
  const area = opts.area ?? (typeof prepared === 'string' ? prepared : undefined);
  editor.view.dispatch(
    editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, pos)),
  );
  if (area) {
    const frame = editor.view.nodeDOM(pos);
    if (!(frame instanceof HTMLElement)) throw new Error('no frame');
    graphic.setSelectedArea(frame, area);
  }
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
  const control = (name: string, index = 0) => {
    const el = document.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      `[data-control-id="${name}"]`,
    )[index];
    if (!el) throw new Error(`no control ${name}`);
    return el;
  };
  return {
    editor,
    control,
    /** The Properties follow the selection after a change, as in the app. */
    refresh: () => {
      view.rerender(ui());
    },
    change: (name: string, value: string, index = 0) => {
      fireEvent.change(control(name, index), { target: { value } });
      view.rerender(ui());
    },
    click: (name: string, index = 0) => {
      fireEvent.click(control(name, index));
      view.rerender(ui());
    },
    xml: () => serializeItem(editor.currentItem()),
    /** Keeps the XML of this moment for the XSD run. */
    keep: (name: string) => {
      const xml = serializeItem(editor.currentItem());
      written[name] = xml;
      return xml;
    },
  };
}

/** Two drawn areas, as the pen would (hotspot and graphic gap match). */
function drawAreas(part: 'qti-hotspot-choice' | 'qti-associable-hotspot', gap = false) {
  return (editor: PageEditor, pos: number, node: import('@tiptap/pm/model').Node) => {
    let model = graphic.readModel(node.attrs['xml'] as XmlElement, part);
    model = graphic.placeDrawing(
      model,
      graphic.rectArea({ x: 190, y: 140 }, { x: 412, y: 216 }),
      null,
    ).model;
    model = graphic.placeDrawing(model, graphic.circleArea({ x: 300, y: 100 }, 34), null).model;
    const xml = gap
      ? graphic.graphicGapMatch.finishXml(model.xml, node.attrs['xml'] as XmlElement, {})
      : model.xml;
    editor.view.dispatch(
      editor.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, xml }),
    );
    return undefined;
  };
}

const hotspot = () =>
  setup('hotspot', {
    extra: picture,
    prepare: drawAreas('qti-hotspot-choice'),
    area: 'A1',
  });
const gapMatch = () =>
  setup('graphic-gap-match', {
    extra: { ...picture, pieces: ['images/sun.svg'] },
    prepare: drawAreas('qti-associable-hotspot', true),
    area: 'A1',
  });

describe('Graphic hotspot: Properties write the XML (ASI 3.0.1)', () => {
  it('info§5.7.2, info§5.7.3 qti-associable-hotspot template-identifier and show-hide: Show only when (graphic gap match area)', () => {
    const t = gapMatch();
    t.change('graphic.area.showWhen', 'show');
    expect(t.xml()).toMatch(/<qti-associable-hotspot[^>]*template-identifier="SHOW_EXTRA"/);
    expect(t.xml()).toMatch(/<qti-associable-hotspot[^>]*show-hide="show"/);
    t.change('graphic.area.showWhen', 'hide');
    t.keep('info§5.7.2 info§5.7.3 associable-hotspot show-hide');
    expect(t.xml()).toMatch(/<qti-associable-hotspot[^>]*show-hide="hide"/);
  });

  it('info§5.67.1 qti-hotspot-choice identifier: every area row gets its own identifier, automatically', () => {
    const t = hotspot();
    const xml = t.keep('info§5.67.1 hotspot-choice identifier');
    const ids = [...xml.matchAll(/<qti-hotspot-choice[^>]*identifier="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual(['A1', 'A2']);
  });

  it('vocab§1.2.5.1 qti-selections-dark, qti-selections-light, qti-unselected-hidden: Look', () => {
    const t = hotspot();
    t.click('graphic.look.selectionsDark');
    expect(t.xml()).toContain('class="qti-selections-dark"');
    t.click('graphic.look.selectionsDark');
    t.click('graphic.look.selectionsLight');
    expect(t.xml()).toContain('class="qti-selections-light"');
    t.click('graphic.look.unselectedHidden');
    t.keep('vocab§1.2.5.1 selections-light unselected-hidden');
    expect(t.xml()).toContain('qti-unselected-hidden');
  });
});

describe('Graphic gap match: Properties write the XML (ASI 3.0.1)', () => {
  it('info§5.56.1 qti-gap-img identifier and info§5.18.6 response-identifier are automatic on insert', () => {
    const t = gapMatch();
    const xml = t.keep('info§5.56.1 info§5.18.6 graphic-gap-match identifiers');
    expect(xml).toMatch(/<qti-graphic-gap-match-interaction[^>]*response-identifier="RESPONSE"/);
    expect(xml).toMatch(/<qti-gap-img[^>]*identifier="P1"/);
  });

  it('info§5.58.2, info§5.58.3, info§5.58.4 qti-gap-text template-identifier, show-hide and match-group: Pictures and labels', () => {
    const t = setup('graphic-gap-match', {
      extra: picture,
      prepare: drawAreas('qti-associable-hotspot', true),
      area: 'A1',
    });
    expect(t.xml()).toMatch(/<qti-gap-text[^>]*identifier="P1"/);
    t.change('graphic.gap.pieceShowWhen', 'hide');
    t.change('graphic.gap.pieceVariable', 'SHOW_LABEL');
    t.change('graphic.gap.pieceGroup', 'A1 A2');
    const xml = t.keep('info§5.58 gap-text show-hide match-group');
    expect(xml).toMatch(/<qti-gap-text[^>]*template-identifier="SHOW_LABEL"/);
    expect(xml).toMatch(/<qti-gap-text[^>]*show-hide="hide"/);
    expect(xml).toMatch(/<qti-gap-text[^>]*match-group="A1 A2"/);
  });

  it('vocab§1.2.4.1 qti-choices-top, -bottom, -left, -right: Look › Where the labels are', () => {
    const t = gapMatch();
    for (const cls of [
      'qti-choices-top',
      'qti-choices-bottom',
      'qti-choices-left',
      'qti-choices-right',
    ]) {
      t.change('graphic.gap.position', cls);
      expect(t.xml()).toContain(`class="${cls}"`);
      t.keep(`vocab§1.2.4.1 ${cls}`);
    }
  });
});

const HOT = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1">
<p>Pick <qti-hottext identifier="A">this</qti-hottext> or <qti-hottext identifier="B">that</qti-hottext>.</p></qti-hottext-interaction>`;

describe('Text questions: Properties write the XML (ASI 3.0.1)', () => {
  it('info§5.66.2 qti-hottext-interaction min-choices: At least (shown with "up to")', () => {
    const t = setup('hottext', { body: HOT, type: 'hottext_interaction' });
    t.change('hottext.pick', 'upto');
    t.change('hottext.minChoices', '1');
    const xml = t.keep('info§5.66.2 hottext min-choices');
    expect(xml).toMatch(/<qti-hottext-interaction[^>]*min-choices="1"/);
    t.change('hottext.minChoices', '0');
    expect(t.xml()).not.toContain('min-choices');
  });

  it('vocab§1.2.1.7 qti-input-control-hidden and vocab§1.2.5.1 qti-unselected-hidden: Hottext › Look', () => {
    const t = setup('hottext', { body: HOT, type: 'hottext_interaction' });
    t.click('hottext.hideControls');
    t.click('hottext.unselectedHidden');
    const xml = t.keep('vocab§1.2.1.7 hottext input-control-hidden unselected-hidden');
    expect(xml).toContain('class="qti-input-control-hidden qti-unselected-hidden"');
  });

  it('info§5.8.3 qti-associate-interaction min-associations: Pairs › At least; info§5.131.1 the items get their identifier automatically', () => {
    const t = setup('associate');
    t.change('associate.minAssociations', '1');
    const xml = t.keep('info§5.8.3 info§5.131.1 associate min-associations');
    expect(xml).toMatch(/<qti-associate-interaction[^>]*min-associations="1"/);
    const ids = [...xml.matchAll(/<qti-simple-associable-choice[^>]*identifier="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(ids.length).toBeGreaterThan(1);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('Position object and graphic order: Properties write the XML (ASI 3.0.1)', () => {
  it('info§5.107.1 qti-position-object-interaction center-point: Holding, Hold X, Hold Y', () => {
    const t = setup('position-object', {
      extra: picture,
      prepare: (editor, pos, node) => {
        const state = (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {};
        let model = graphic.readPositionModel(node.attrs['xml'] as XmlElement, state);
        const row = model.rows[0];
        if (!row) throw new Error('no object row');
        model = graphic.setArea(
          model,
          row.id,
          graphic.circleArea({ x: 300, y: 100 }, 30),
          'listed',
        );
        const parts = graphic.splitPositionModel(model, state);
        editor.view.dispatch(
          editor.view.state.tr.setNodeMarkup(pos, undefined, {
            ...node.attrs,
            xml: parts.xml,
            editor: { ...state, ...parts.state },
          }),
        );
        return row.id;
      },
    });
    t.change('graphic.position.holding', 'at');
    t.change('graphic.position.holdX', '12');
    t.change('graphic.position.holdY', '34');
    const xml = t.keep('info§5.107.1 position-object center-point');
    expect(xml).toMatch(/<qti-position-object-interaction[^>]*center-point="12 34"/);
    t.change('graphic.position.holding', 'middle');
    expect(t.xml()).not.toContain('center-point');
  });

  it('info§5.108.1, info§5.108.2 qti-position-object-stage id and data-*: Properties › Attributes on the stage', () => {
    const t = setup('position-object', { extra: picture });
    fireEvent.change(t.control('page.attr.id'), { target: { value: 'stage-1' } });
    fireEvent.blur(t.control('page.attr.id'));
    t.refresh();
    fireEvent.change(t.control('page.attr.data-name'), { target: { value: 'data-topic' } });
    const values = [
      ...document.querySelectorAll<HTMLInputElement>('[data-control-id="page.attr.data-value"]'),
    ];
    fireEvent.change(values[values.length - 1] as HTMLInputElement, { target: { value: 'maths' } });
    fireEvent.click(
      [...document.querySelectorAll('button')].find(
        (b) => b.textContent === editorT('page.attr.dataAdd'),
      ) as HTMLElement,
    );
    const xml = t.keep('info§5.108 position-object-stage id data-*');
    expect(xml).toMatch(/<qti-position-object-stage[^>]*id="stage-1"/);
    expect(xml).toMatch(/<qti-position-object-stage[^>]*data-topic="maths"/);
  });

  it('info§5.18.6 response-identifier of graphic order is automatic on insert', () => {
    const t = setup('graphic-order', { extra: picture });
    const xml = t.keep('info§5.18.6 graphic-order response-identifier');
    expect(xml).toMatch(/<qti-graphic-order-interaction[^>]*response-identifier="RESPONSE"/);
  });
});

describe('Portable custom question: Properties write the XML (ASI 3.0.1)', () => {
  it('info§5.115.2 qti-response-declaration cardinality: Properties › PCI › How many', () => {
    const t = setup('pci', { extra: { module: 'mod', type: 'urn:x.com:pci:new' } });
    t.change('pci.baseType', 'integer');
    t.change('pci.cardinality', 'multiple');
    const xml = t.keep('info§5.115.2 pci response cardinality');
    expect(xml).toMatch(/<qti-response-declaration[^>]*cardinality="multiple"/);
    expect(xml).toMatch(/<qti-response-declaration[^>]*base-type="integer"/);
  });
});

describe('XSD (ASI 3.0.1, libxml2)', () => {
  it('every item written above is valid', async () => {
    const path = new URL('../../../../../packages/editor/test/helpers.ts', import.meta.url)
      .pathname;
    const mod = (await import(/* @vite-ignore */ path)) as {
      validateXsd: (
        x: Record<string, string>,
      ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
    };
    expect(Object.keys(written).length).toBeGreaterThan(3);
    const result = await mod.validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
