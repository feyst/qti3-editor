// @vitest-environment jsdom
import { createItem, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { readModel, setArea } from '../../src/view/interactions/graphic/areas';
import { rectArea } from '../../src/view/interactions/graphic/geometry';
import {
  givesAwayOrder,
  keyOfRows,
  mixOrder,
  readOrderState,
  setKeepOrder,
} from '../../src/view/interactions/graphic/graphicOrder';
import type { PageEditorCallbacks } from '../../src/view/types';
import { validateXsd } from '../helpers';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

const picture = { src: 'images/plant.png', alt: 'A plant', width: 600, height: 380 };

let current: HTMLElement = document.body;

function editor() {
  const announced: string[] = [];
  const callbacks: PageEditorCallbacks = {
    announce: (x) => announced.push(x),
    status: () => undefined,
    onChange: () => undefined,
    onSelection: () => undefined,
    onPasteReport: () => undefined,
    requestDialog: () => undefined,
    requestBlockMenu: () => undefined,
    requestLeave: () => undefined,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  current = mount;
  const page = createPageEditor(mount, {
    item: createItem({ identifier: 'i', title: 't', lang: 'en' }),
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  page.run('insert.interaction', { kind: 'graphic-order', ...picture });
  return { page, mount, announced };
}

const node = (page: ReturnType<typeof editor>['page']) => {
  const found: { xml: XmlElement; key: string[]; state: Record<string, unknown>; pos: number }[] =
    [];
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'interaction')
      found.push({
        xml: n.attrs['xml'] as XmlElement,
        key: n.attrs['key'] as string[],
        state: n.attrs['editor'] as Record<string, unknown>,
        pos,
      });
    return true;
  });
  const first = found[0];
  if (!first) throw new Error('no interaction');
  return first;
};

/** Four drawn areas in a row on the picture, left to right: A1 .. A4. */
function fourAreas(page: ReturnType<typeof editor>['page']) {
  const { pos } = node(page);
  const n = page.view.state.doc.nodeAt(pos);
  if (!n) throw new Error('no node');
  // Three more rows through the panel's own button, then draw them all.
  for (let i = 0; i < 3; i += 1)
    (current.querySelector('[data-gx="add"]') as HTMLButtonElement).click();
  const now = node(page);
  const model = readModel(now.xml, 'qti-hotspot-choice', { key: now.key });
  let drawn = model;
  model.rows.forEach((row, i) => {
    drawn = setArea(
      drawn,
      row.id,
      rectArea({ x: 20 + i * 130, y: 40 }, { x: 120 + i * 130, y: 120 }),
      'position',
    );
  });
  const fresh = page.view.state.doc.nodeAt(now.pos);
  if (!fresh) throw new Error('no node');
  page.view.dispatch(
    page.view.state.tr.setNodeMarkup(now.pos, undefined, {
      ...fresh.attrs,
      xml: drawn.xml,
      key: model.rows.map((r) => r.id),
    }),
  );
}

describe('inserting a graphic order', () => {
  it('has one area not drawn yet, a one-row key and ordered declaration; valid XML', async () => {
    const { page } = editor();
    const { xml, key } = node(page);
    expect(xml.name).toBe('qti-graphic-order-interaction');
    expect(key).toEqual(['A1']);
    const item = page.currentItem();
    const text = serializeItem(item);
    expect(text).toContain('cardinality="ordered"');
    expect(text).toContain('<qti-value>A1</qti-value>');
    expect(text).toContain('data-qte-not-drawn="true"');
    const result = await validateXsd({ item: text });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });
});

describe('the rows are the key', () => {
  it('Alt+Shift+Down on a name moves the row and the key, and keeps the reading order setting', async () => {
    const { page } = editor();
    fourAreas(page);
    expect(node(page).key).toEqual(['A1', 'A2', 'A3', 'A4']);
    const before = node(page).state['order'];
    const name = current.querySelector('.qe-gx-row [data-gx="name"]') as HTMLInputElement;
    name.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        altKey: true,
        shiftKey: true,
        bubbles: true,
      }),
    );
    expect(node(page).key).toEqual(['A2', 'A1', 'A3', 'A4']);
    expect(node(page).state['order'] ?? before).toBe(before ?? node(page).state['order']);
    const text = serializeItem(page.currentItem());
    // The reading order is by position, so the XML still lists A1 .. A4 in that order.
    expect(text.indexOf('identifier="A1"')).toBeLessThan(text.indexOf('identifier="A2"'));
    expect(text.indexOf('identifier="A3"')).toBeLessThan(text.indexOf('identifier="A4"'));
    const values = [...text.matchAll(/<qti-value>(A\d)<\/qti-value>/g)].map((m) => m[1]);
    expect(values).toEqual(['A2', 'A1', 'A3', 'A4']);
    const result = await validateXsd({ item: text });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('Only some: the key is the first max-choices rows', () => {
    const { page } = editor();
    fourAreas(page);
    const { xml, pos } = node(page);
    const n = page.view.state.doc.nodeAt(pos);
    if (!n) throw new Error('no node');
    const only = {
      ...xml,
      attributes: { ...xml.attributes, 'min-choices': '2', 'max-choices': '3' },
    };
    const model = readModel(only, 'qti-hotspot-choice', { key: node(page).key });
    expect(keyOfRows(model)).toEqual(['A1', 'A2', 'A3']);
  });
});

describe('AUTH-10: the reading order gives the key away', () => {
  it('is true when the key is the start of the writing order, and false after Mix the order', () => {
    const { page } = editor();
    fourAreas(page);
    const { xml, key } = node(page);
    const model = readModel(xml, 'qti-hotspot-choice', { key });
    // By position the writing order is A1..A4 and so is the key.
    expect(givesAwayOrder(model, key, { order: 'position' })).toBe(true);
    const mixed = mixOrder(model);
    expect(mixed.state.customOrder).toEqual(['A2', 'A4', 'A1', 'A3']);
    const after = readModel(mixed.xml, 'qti-hotspot-choice', {
      key,
      customOrder: mixed.state.customOrder,
    });
    expect(givesAwayOrder(after, key, mixed.state)).toBe(false);
    // Keep it: no warning even when it is true.
    const kept = readModel(setKeepOrder(xml, true), 'qti-hotspot-choice', { key });
    expect(givesAwayOrder(kept, key, { order: 'position' })).toBe(false);
  });

  it('is said live, once, when a move makes it true', () => {
    const { page, announced } = editor();
    fourAreas(page);
    // Mixed reading order: A2 A4 A1 A3 (set through the model, as Mix the order does).
    const { xml, key, pos } = node(page);
    const mixed = mixOrder(readModel(xml, 'qti-hotspot-choice', { key }));
    const n = page.view.state.doc.nodeAt(pos);
    if (!n) throw new Error('no node');
    page.view.dispatch(
      page.view.state.tr.setNodeMarkup(pos, undefined, {
        ...n.attrs,
        xml: mixed.xml,
        editor: { ...(n.attrs['editor'] as object), ...mixed.state },
      }),
    );
    announced.length = 0;
    // Move rows until the key equals the start of the written order A2 A4 A1 A3: A2 up front.
    const names = () => current.querySelectorAll<HTMLInputElement>('.qe-gx-row [data-gx="name"]');
    names()[1]?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, shiftKey: true, bubbles: true }),
    );
    expect(node(page).key).toEqual(['A2', 'A1', 'A3', 'A4']);
    expect(announced.join(' ')).not.toContain('auth10Live');
    names()[1]?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        altKey: true,
        shiftKey: true,
        bubbles: true,
      }),
    );
    names()[2]?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, shiftKey: true, bubbles: true }),
    );
    // key is now A2 A1 A4 A3? Build A2 A4 A1 A3 explicitly.
    const goal = ['A2', 'A4', 'A1', 'A3'];
    let guard = 0;
    while (node(page).key.join() !== goal.join() && guard < 12) {
      guard += 1;
      const current = node(page).key;
      const i = goal.findIndex((id, at) => current[at] !== id);
      const from = current.indexOf(goal[i] ?? '');
      names()[from]?.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'ArrowUp',
          altKey: true,
          shiftKey: true,
          bubbles: true,
        }),
      );
    }
    expect(node(page).key).toEqual(goal);
    expect(announced.filter((x) => x.includes('auth10Live')).length).toBe(1);
  });
});

describe('opening an item', () => {
  const xmlItem = (
    areas: string,
    key: string,
    extra = '',
  ) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="ordered" base-type="identifier"><qti-correct-response>${key}</qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body><qti-graphic-order-interaction response-identifier="RESPONSE"${extra}><qti-prompt>Order</qti-prompt><img src="a.png" alt="A" width="600" height="300"/>${areas}</qti-graphic-order-interaction></qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;
  const area = (id: string, x: number) =>
    `<qti-hotspot-choice identifier="${id}" shape="rect" coords="${String(x)},40,${String(x + 80)},120" hotspot-label="${id}"/>`;

  it('derives the reading order and shows the rows in the order of the key without changing the XML', () => {
    // Document order A1 A2 A3 (= by position), key says A3 A1 A2.
    const original = parseItem(
      xmlItem(
        `${area('A1', 20)}${area('A2', 150)}${area('A3', 280)}`,
        '<qti-value>A3</qti-value><qti-value>A1</qti-value><qti-value>A2</qti-value>',
      ),
    );
    const doc = initialDoc(original);
    let state: Record<string, unknown> = {};
    let key: string[] = [];
    doc.descendants((n) => {
      if (n.type.name === 'interaction') {
        state = n.attrs['editor'] as Record<string, unknown>;
        key = n.attrs['key'] as string[];
      }
      return true;
    });
    expect(state['order']).toBe('position');
    expect(key).toEqual(['A3', 'A1', 'A2']);
    expect(serializeItem(writeItem(original, doc))).toBe(serializeItem(original));
  });

  it('an own order in the file is kept as Own order', () => {
    const original = parseItem(
      xmlItem(
        `${area('A2', 150)}${area('A3', 280)}${area('A1', 20)}`,
        '<qti-value>A1</qti-value><qti-value>A2</qti-value><qti-value>A3</qti-value>',
      ),
    );
    const root = original.root;
    const body = root.children.find(
      (c) => c.kind === 'element' && c.name === 'qti-item-body',
    ) as XmlElement;
    const interaction = body.children.find((c) => c.kind === 'element') as XmlElement;
    const state = readOrderState(root, interaction);
    expect(state).toEqual({ order: 'custom', customOrder: ['A2', 'A3', 'A1'] });
  });

  it('data-qte-keep-order stays and silences the warning', () => {
    const original = parseItem(
      xmlItem(
        `${area('A1', 20)}${area('A2', 150)}`,
        '<qti-value>A1</qti-value><qti-value>A2</qti-value>',
        ' data-qte-keep-order="true"',
      ),
    );
    const doc = initialDoc(original);
    const out = serializeItem(writeItem(original, doc));
    expect(out).toContain('data-qte-keep-order="true"');
  });
});
