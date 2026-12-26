// @vitest-environment jsdom
import { createItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { setArea } from '../../src/view/interactions/graphic/areas';
import { circleArea } from '../../src/view/interactions/graphic/geometry';
import {
  objectScoringOf,
  positionObjectKind,
  readPositionModel,
  splitPositionModel,
  stagePoints,
  withObjectScoring,
} from '../../src/view/interactions/graphic/positionObject';
import { scoreItem } from '../../src/view/scoreItem';
import type { PageEditorCallbacks } from '../../src/view/types';
import { validateXsd } from '../helpers';

const t = (key: string) => key;
const picture = { src: 'images/field.png', alt: 'A field', width: 600, height: 400 };

function editor() {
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
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const page = createPageEditor(mount, {
    item: createItem({ identifier: 'i', title: 't', lang: 'en' }),
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  page.run('insert.interaction', { kind: 'position-object', ...picture });
  return page;
}
type Page = ReturnType<typeof editor>;

const stage = (page: Page) => {
  let found: { attrs: Record<string, unknown>; pos: number } | undefined;
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'interaction' && !found) found = { attrs: n.attrs, pos };
    return true;
  });
  if (!found) throw new Error('no stage');
  return found;
};

function place(page: Page, centres: { x: number; y: number }[]) {
  const { attrs, pos } = stage(page);
  const xml = attrs['xml'] as XmlElement;
  const state = (attrs['editor'] as Record<string, unknown> | undefined) ?? {};
  let model = readPositionModel(xml, state);
  model.rows.forEach((r, i) => {
    const c = centres[i];
    if (c) model = setArea(model, r.id, circleArea(c, 30), 'listed');
  });
  const parts = splitPositionModel(model, state);
  page.view.dispatch(
    page.view.state.tr.setNodeMarkup(pos, undefined, {
      ...attrs,
      xml: parts.xml,
      editor: { ...state, ...parts.state },
    }),
  );
}

describe('position object: a stage with two objects (info§5.107, info§5.108)', () => {
  it('has a declaration per object, XSD valid, scored separately', async () => {
    const page = editor();
    page.run('insert.interaction', {
      kind: 'position-object-add',
      pos: stage(page).pos,
      ...picture,
    });
    place(page, [
      { x: 100, y: 100 },
      { x: 400, y: 300 },
    ]);
    const item = page.currentItem();
    const xml = serializeItem(item);
    expect(xml.match(/<qti-response-declaration/g)).toHaveLength(2);
    expect(xml.match(/<qti-position-object-interaction/g)).toHaveLength(2);
    expect(xml).toContain('<qti-value>100 100</qti-value>');
    expect(xml).toContain('<qti-value>400 300</qti-value>');
    expect(xml).toContain('coords="400,300,30"');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
    const ids = [...xml.matchAll(/<qti-response-declaration[^>]*identifier="([^"]+)"/g)].map(
      (m) => m[1] ?? '',
    );
    // Each object answers in its own declaration (asi-3.0.1:qti-position-object-interaction/@response-identifier).
    const answered = [
      ...xml.matchAll(/<qti-position-object-interaction[^>]*response-identifier="([^"]+)"/g),
    ].map((m) => m[1] ?? '');
    expect(answered).toEqual(ids);
    const [a, b] = ids;
    const both = scoreItem(item, { [a ?? '']: ['100 100'], [b ?? '']: ['400 300'] });
    const one = scoreItem(item, { [a ?? '']: ['100 100'], [b ?? '']: ['0 0'] });
    expect(both.score).toBe(both.max);
    expect(one.score).toBeGreaterThan(0);
    expect(one.score).toBeLessThan(both.score);
  });

  it('[info§2.11.3.16] an object has its own points; they stay when opened again (walkthrough graphic H3, K5)', async () => {
    const page = editor();
    place(page, [{ x: 450, y: 230 }]);
    const { attrs, pos } = stage(page);
    page.view.dispatch(
      page.view.state.tr.setNodeMarkup(pos, undefined, {
        ...attrs,
        editor: withObjectScoring(attrs['editor'] as Record<string, unknown>, 'RESPONSE', {
          points: 2,
        }),
      }),
    );
    const item = page.currentItem();
    const xml = serializeItem(item);
    expect(xml).toMatch(
      /<qti-product>\s*<qti-base-value base-type="float">2<\/qti-base-value>\s*<qti-map-response-point identifier="RESPONSE"\/>/,
    );
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
    expect(scoreItem(item, { RESPONSE: ['455 228'] })).toMatchObject({ score: 2, max: 2 });
    expect(scoreItem(item, { RESPONSE: ['10 10'] }).score).toBe(0);

    // Opened again: the stage has its 2 points, and writing it once more changes nothing.
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    const again = createPageEditor(mount, {
      item,
      t,
      itemLanguage: 'en',
      callbacks: {
        announce: () => undefined,
        status: () => undefined,
        onChange: () => undefined,
        onSelection: () => undefined,
        onPasteReport: () => undefined,
        requestDialog: () => undefined,
        requestBlockMenu: () => undefined,
        requestLeave: () => undefined,
      },
      label: 'Item text',
      describedBy: 'help',
    });
    expect(
      objectScoringOf(stage(again).attrs['editor'] as Record<string, unknown>, 'RESPONSE'),
    ).toEqual({ points: 2 });
    expect(serializeItem(again.currentItem())).toBe(xml);
  });

  it('[info§5.107] two objects, each its own points: 2 and 3, maximum 5 (K5)', () => {
    const page = editor();
    page.run('insert.interaction', {
      kind: 'position-object-add',
      pos: stage(page).pos,
      ...picture,
    });
    place(page, [
      { x: 100, y: 100 },
      { x: 400, y: 300 },
    ]);
    const { attrs, pos } = stage(page);
    let state = attrs['editor'] as Record<string, unknown>;
    state = withObjectScoring(state, 'RESPONSE', { points: 2 });
    state = withObjectScoring(state, 'RESPONSE_2', { points: 3 });
    page.view.dispatch(
      page.view.state.tr.setNodeMarkup(pos, undefined, { ...attrs, editor: state }),
    );
    const item = page.currentItem();
    const xml = serializeItem(item);
    expect(xml).toMatch(
      /<qti-base-value base-type="float">2<\/qti-base-value>\s*<qti-map-response-point identifier="RESPONSE"\/>/,
    );
    expect(xml).toMatch(
      /<qti-base-value base-type="float">3<\/qti-base-value>\s*<qti-map-response-point identifier="RESPONSE_2"\/>/,
    );
    expect(stagePoints(stage(page).attrs['xml'] as XmlElement, state)).toBe(5);
    const both = scoreItem(item, { RESPONSE: ['100 100'], RESPONSE_2: ['400 300'] });
    expect(both).toMatchObject({ score: 5, max: 5 });
    expect(scoreItem(item, { RESPONSE: ['0 0'], RESPONSE_2: ['400 300'] }).score).toBe(3);
  });
});

describe('the words of a position object that is not placed yet (walkthrough graphic K2, K3)', () => {
  it('says once that the object is not placed, never "not drawn", and then where its place stands', () => {
    const page = editor();
    const frame = () => {
      const dom = page.view.nodeDOM(stage(page).pos);
      if (!(dom instanceof HTMLElement)) throw new Error('no frame');
      return dom;
    };
    const row = () => frame().querySelector('.qe-gx-row')?.textContent ?? '';
    const hint = () => frame().querySelector('.qe-canvas-hint')?.textContent ?? '';
    const pen = () => {
      frame().querySelector<HTMLElement>('[data-gx="pen"]')?.focus();
    };
    expect(row()).toContain('editor.graphic.position.notPlaced');
    expect(row()).not.toContain('notDrawn');
    pen();
    const before = hint();
    expect(before).toContain('objectNotPlaced');
    place(page, [{ x: 410, y: 230 }]);
    expect(row()).toContain('placedAt');
    pen();
    expect(hint()).not.toBe(before);
  });

  it('Try it on the page: Fill in the correct answer puts the object in its place', () => {
    const page = editor();
    place(page, [{ x: 410, y: 230 }]);
    const { attrs } = stage(page);
    const handle = positionObjectKind.tryIt?.build(document.createElement('div'), {
      t,
      xml: attrs['xml'] as XmlElement,
      key: [],
      state: (attrs['editor'] as Record<string, unknown> | undefined) ?? {},
      uid: 'u1',
    });
    handle?.fill();
    expect(handle?.given()).toEqual(['410 230']);
  });
});
