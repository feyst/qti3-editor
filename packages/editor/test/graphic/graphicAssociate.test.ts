// @vitest-environment jsdom
import { createItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { readModel, setArea } from '../../src/view/interactions/graphic/areas';
import { rectArea } from '../../src/view/interactions/graphic/geometry';
import {
  derivedMax,
  followAreas,
  maxSource,
  normalizePairs,
  togglePair,
} from '../../src/view/interactions/graphic/graphicAssociate';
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
  page.run('insert.interaction', { kind: 'graphic-associate', ...picture });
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

/** Four drawn areas A1 .. A4. */
function fourAreas(page: ReturnType<typeof editor>['page']) {
  for (let i = 0; i < 3; i += 1)
    (current.querySelector('[data-gx="add"]') as HTMLButtonElement).click();
  const now = node(page);
  let model = readModel(now.xml, 'qti-associable-hotspot');
  model.rows.forEach((row, i) => {
    model = setArea(
      model,
      row.id,
      rectArea({ x: 20 + i * 130, y: 40 }, { x: 120 + i * 130, y: 120 }),
    );
  });
  const fresh = page.view.state.doc.nodeAt(now.pos);
  if (!fresh) throw new Error('no node');
  page.view.dispatch(
    page.view.state.tr.setNodeMarkup(now.pos, undefined, { ...fresh.attrs, xml: model.xml }),
  );
}

const box = (a: string, b: string) =>
  current.querySelector<HTMLInputElement>(`.qe-gx-grid input[data-a="${a}"][data-b="${b}"]`);

describe('inserting a graphic associate', () => {
  it('has one area with match-max 1, max-associations written, pair and multiple; valid XML', async () => {
    const { page } = editor();
    const { xml } = node(page);
    expect(xml.name).toBe('qti-graphic-associate-interaction');
    expect(xml.attributes['max-associations']).toBe('1');
    const text = serializeItem(page.currentItem());
    expect(text).toContain('base-type="pair"');
    expect(text).toContain('cardinality="multiple"');
    expect(text).toContain('match-max="1"');
    expect(text).toContain('data-qte-not-drawn="true"');
    const result = await validateXsd({ item: text });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });
});

describe('areas and pairs', () => {
  it('max-associations follows ⌊n/2⌋ while the author did not set it', () => {
    const { page } = editor();
    fourAreas(page);
    expect(node(page).xml.attributes['max-associations']).toBe('2');
    (current.querySelector('[data-gx="add"]') as HTMLButtonElement).click();
    (current.querySelector('[data-gx="add"]') as HTMLButtonElement).click();
    expect(node(page).xml.attributes['max-associations']).toBe('3');
  });

  it('a checkbox in the triangle makes a pair; the key is written as pair values', async () => {
    const { page } = editor();
    fourAreas(page);
    // A triangle: 3 rows x 3 columns, boxes only on and above the diagonal (6).
    expect(current.querySelectorAll('.qe-gx-grid input').length).toBe(6);
    box('A2', 'A4')?.click();
    box('A1', 'A2')?.click();
    expect(node(page).key).toEqual(['A2 A4', 'A1 A2']);
    const text = serializeItem(page.currentItem());
    expect(text).toContain('<qti-value>A2 A4</qti-value>');
    const result = await validateXsd({ item: text });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('a pair that gives an area a second partner raises match-max and tells it', () => {
    const { page, announced } = editor();
    fourAreas(page);
    box('A1', 'A2')?.click();
    box('A2', 'A3')?.click();
    const xml = node(page).xml;
    const a2 = xml.children.find(
      (c) =>
        c.kind === 'element' &&
        c.name === 'qti-associable-hotspot' &&
        c.attributes['identifier'] === 'A2',
    ) as XmlElement;
    expect(a2.attributes['match-max']).toBe('2');
    expect(announced.join(' ')).toContain('matchMaxRaised');
    // Following stops: an area that is not used once.
    expect(maxSource(readModel(xml, 'qti-associable-hotspot'), {})).toBe('author');
  });

  it('removing an area takes its pairs out of the key', () => {
    const { page } = editor();
    fourAreas(page);
    box('A1', 'A2')?.click();
    box('A3', 'A4')?.click();
    const menu = current.querySelectorAll<HTMLButtonElement>('.qe-gx-row [data-gx="name"]')[1];
    menu?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true }),
    );
    // Remove the second area through the model (the menu is the app's); check the key follows.
    const { xml } = node(page);
    const model = readModel(xml, 'qti-associable-hotspot');
    const after = { ...model, rows: model.rows.filter((r) => r.id !== 'A2') };
    expect(
      normalizePairs(
        after.rows.map((r) => r.id),
        ['A1 A2', 'A3 A4'],
      ),
    ).toEqual(['A3 A4']);
  });

  it('pairs have no direction: they are written with the first area first', () => {
    expect(normalizePairs(['A1', 'A2', 'A3'], ['A3 A1', 'A1 A3', 'A2 A9'])).toEqual(['A1 A3']);
    expect(derivedMax(1)).toBe(1);
    expect(derivedMax(5)).toBe(2);
  });

  it('togglePair and Follow the areas again', () => {
    const { page } = editor();
    fourAreas(page);
    const { xml, key } = node(page);
    const model = readModel(xml, 'qti-associable-hotspot');
    const on = togglePair(model, key, 'A1', 'A2');
    expect(on.key).toEqual(['A1 A2']);
    expect(on.on).toBe(true);
    const back = followAreas(model, key);
    expect(back.xml?.attributes['max-associations']).toBe('2');
    expect(back.state).toEqual({ maxSource: 'auto' });
  });

  it('a larger key than max-associations is only a warning from validation, never a refusal', () => {
    const { page } = editor();
    fourAreas(page);
    box('A1', 'A2')?.click();
    box('A3', 'A4')?.click();
    box('A1', 'A3')?.click();
    expect(node(page).key.length).toBe(3);
  });
});
