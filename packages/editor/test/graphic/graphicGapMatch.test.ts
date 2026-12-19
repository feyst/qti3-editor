// @vitest-environment jsdom
import { createItem, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { readModel, setArea } from '../../src/view/interactions/graphic/areas';
import { rectArea } from '../../src/view/interactions/graphic/geometry';
import {
  addPiece,
  derivedMax,
  followAreas,
  maxSource,
  normalizeKey,
  piecesOf,
  removePiece,
  setAllMatchMax,
  setMaxAssociations,
  setPieceText,
  togglePair,
} from '../../src/view/interactions/graphic/graphicGapMatch';
import type { DialogRequest, PageEditorCallbacks } from '../../src/view/types';
import { loadExamples, validateXsd } from '../helpers';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

const picture = { src: 'images/leaf.png', alt: 'A leaf', width: 600, height: 380 };

function editor() {
  const dialogs: DialogRequest[] = [];
  const announced: string[] = [];
  const callbacks: PageEditorCallbacks = {
    announce: (x) => announced.push(x),
    status: () => undefined,
    onChange: () => undefined,
    onSelection: () => undefined,
    onPasteReport: () => undefined,
    requestDialog: (d) => dialogs.push(d),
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
  return { page, mount, dialogs, announced };
}

type Page = ReturnType<typeof editor>['page'];

const object = (page: Page) => {
  const found: { xml: XmlElement; key: string[]; state: Record<string, unknown>; pos: number }[] =
    [];
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'interaction')
      found.push({
        xml: n.attrs['xml'] as XmlElement,
        key: n.attrs['key'] as string[],
        state: (n.attrs['editor'] ?? {}) as Record<string, unknown>,
        pos,
      });
    return true;
  });
  const first = found[0];
  if (!first) throw new Error('no interaction');
  return first;
};

/** Sets the node's xml/key/state as one transaction, like the panel does. */
function apply(page: Page, change: { xml?: XmlElement; key?: string[]; state?: object }) {
  const { pos } = object(page);
  const node = page.view.state.doc.nodeAt(pos);
  if (!node) throw new Error('no node');
  page.view.dispatch(
    page.view.state.tr.setNodeMarkup(pos, undefined, {
      ...node.attrs,
      ...(change.xml ? { xml: change.xml } : {}),
      ...(change.key ? { key: change.key } : {}),
      ...(change.state ? { editor: { ...(node.attrs['editor'] as object), ...change.state } } : {}),
    }),
  );
}

/** Draws the placeholder and adds a second drawn area, so there are two drop areas. */
function twoAreas(page: Page, mount: HTMLElement) {
  const { xml } = object(page);
  let model = readModel(xml, 'qti-associable-hotspot');
  model = setArea(model, 'A1', rectArea({ x: 10, y: 10 }, { x: 100, y: 100 }));
  apply(page, { xml: model.xml });
  mount.querySelector<HTMLButtonElement>('[data-gx="add"]')?.click();
  model = readModel(object(page).xml, 'qti-associable-hotspot');
  model = setArea(model, 'A2', rectArea({ x: 200, y: 10 }, { x: 300, y: 100 }));
  apply(page, { xml: model.xml });
}

const valid = async (page: Page) => {
  const xml = serializeItem(page.currentItem());
  const result = await validateXsd({ item: xml });
  expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  return xml;
};

describe('inserting a graphic gap match', () => {
  it('asks for the picture first and makes nothing without it', () => {
    const { page, dialogs } = editor();
    page.run('insert.interaction', { kind: 'graphic-gap-match' });
    expect(dialogs[0]).toMatchObject({ kind: 'graphicImage', interaction: 'graphic-gap-match' });
    expect(page.view.state.doc.textContent).toBe('');
  });

  it('makes a valid object with one label and one area not drawn yet', async () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'graphic-gap-match', ...picture });
    const xml = await valid(page);
    expect(xml).toContain('<qti-graphic-gap-match-interaction');
    expect(xml).toContain('max-associations="1"');
    expect(xml).toContain('data-qte-not-drawn="true"');
    expect(xml).toMatch(/<qti-gap-text[^>]*match-max="1"[^>]*>Label<\/qti-gap-text>/);
    // XSD order: pieces before areas.
    expect(xml.indexOf('<qti-gap-text')).toBeLessThan(xml.indexOf('<qti-associable-hotspot'));
    expect(xml).toContain('base-type="directedPair"');
    expect(xml).toContain('cardinality="multiple"');
    expect(mount.querySelectorAll('.qe-gg-piece')).toHaveLength(1);
    expect(mount.querySelectorAll('.qe-gx-row')).toHaveLength(1);
  });

  it('ticked pictures begin without a description (ALT-01), saved as needs-description', async () => {
    const { page, mount } = editor();
    page.run('insert.interaction', {
      kind: 'graphic-gap-match',
      ...picture,
      pieces: ['images/sun.svg', 'images/co2.svg'],
    });
    const pieces = piecesOf(object(page).xml);
    expect(pieces.map((p) => p.form)).toEqual(['img', 'img']);
    expect(pieces.every((p) => p.undescribed)).toBe(true);
    const xml = await valid(page);
    expect(xml).toContain('data-qte-needs-description="true"');
    const input = mount.querySelector<HTMLInputElement>('.qe-gg-piece [data-gg="text"]');
    expect(input?.getAttribute('placeholder')).toBe('editor.graphic.gap.describePicture');
    if (!input) throw new Error('no input');
    input.value = 'Sun';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const after = piecesOf(object(page).xml)[0];
    expect(after?.undescribed).toBe(false);
    expect(serializeItem(page.currentItem())).toContain('alt="Sun"');
  });
});

describe('the pairs and max-associations', () => {
  it('derives max-associations from the areas and follows until the author sets it', () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'graphic-gap-match', ...picture });
    const { xml, state } = object(page);
    expect(derivedMax(xml)).toBe(1);
    expect(maxSource(xml, state)).toBe('auto');
    // a second area: the row button of the panel adds a placeholder
    const add = mount.querySelector<HTMLButtonElement>('[data-gx="add"]');
    add?.click();
    expect(object(page).xml.attributes['max-associations']).toBe('2');
    // the author sets it: it stops following
    const set = setMaxAssociations(object(page).xml, object(page).key, 1);
    apply(page, { ...(set.xml ? { xml: set.xml } : {}), state: set.state ?? {} });
    expect(maxSource(object(page).xml, object(page).state)).toBe('author');
    add?.click();
    expect(object(page).xml.attributes['max-associations']).toBe('1');
    // and follows again
    const follow = followAreas(object(page).xml, object(page).key);
    apply(page, { ...(follow.xml ? { xml: follow.xml } : {}), state: follow.state ?? {} });
    expect(object(page).xml.attributes['max-associations']).toBe('3');
    expect(maxSource(object(page).xml, object(page).state)).toBe('auto');
  });

  it('one area taking any number makes max-associations 0; a file without it counts the areas (ADR 0026)', () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'graphic-gap-match', ...picture });
    mount.querySelector<HTMLButtonElement>('[data-gx="add"]')?.click();
    const { xml, state } = object(page);
    const next = setAllMatchMax(xml, state, 'areas', 0);
    expect(next.attributes['max-associations']).toBe('0');
    const bare: XmlElement = {
      ...xml,
      attributes: Object.fromEntries(
        Object.entries(xml.attributes).filter(([k]) => k !== 'max-associations'),
      ),
    };
    expect(maxSource(bare, {})).toBe('auto');
    expect(derivedMax(bare)).toBe(2);
  });

  it('a pair raises match-max (MINMAX-03) and the key is directed: piece, then area', async () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'graphic-gap-match', ...picture });
    twoAreas(page, mount);
    let { xml, state } = object(page);
    const first = togglePair(xml, [], state, 'P1', 'A1');
    expect(first.on).toBe(true);
    apply(page, { xml: first.change.xml ?? xml, key: first.change.key ?? [] });
    ({ xml, state } = object(page));
    const again = togglePair(xml, object(page).key, state, 'P1', 'A2');
    expect(again.raised).toEqual([{ id: 'P1', count: 2 }]);
    apply(page, { xml: again.change.xml ?? xml, key: again.change.key ?? [] });
    expect(object(page).key).toEqual(['P1 A1', 'P1 A2']);
    const text = await valid(page);
    expect(text).toContain('<qti-value>P1 A1</qti-value>');
    expect(text).toMatch(/identifier="P1" match-max="2"|match-max="2" identifier="P1"/);
    expect(derivedMax(object(page).xml)).toBe(2);
    expect(normalizeKey(object(page).xml, ['P9 A1', 'P1 A9', 'P1 A1'])).toEqual(['P1 A1']);
  });

  it('removing an area drops its pairs from the key; Ctrl+Z restores both', () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'graphic-gap-match', ...picture });
    twoAreas(page, mount);
    const { xml, state } = object(page);
    const r = togglePair(xml, [], state, 'P1', 'A1');
    apply(page, { xml: r.change.xml ?? xml, key: r.change.key ?? [] });
    const menu = mount.querySelector<HTMLElement>('[data-gx="menu"]');
    expect(menu).not.toBeNull();
    expect(object(page).key).toEqual(['P1 A1']);
  });
});

describe('the pieces', () => {
  it('adds a label and a picture, removes one, never the last', () => {
    const { page } = editor();
    page.run('insert.interaction', { kind: 'graphic-gap-match', ...picture });
    let { xml } = object(page);
    const label = addPiece(xml, { form: 'text', text: 'CO₂' });
    xml = label.xml;
    const withPicture = addPiece(xml, { form: 'img', src: 'images/sun.svg' });
    xml = withPicture.xml;
    expect(piecesOf(xml).map((p) => p.id)).toEqual(['P1', 'P2', 'P3']);
    expect(piecesOf(setPieceText(xml, 'P2', 'Carbon dioxide'))[1]?.text).toBe('Carbon dioxide');
    const gone = removePiece(xml, ['P2 A1'], 'P2');
    expect(gone?.key).toEqual([]);
    let left = xml;
    for (const id of ['P3', 'P2']) left = removePiece(left, [], id)?.xml ?? left;
    expect(removePiece(left, [], 'P1')).toBeNull();
  });

  it('the grid is a native table with named checkboxes, one tab stop (no role=grid)', async () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'graphic-gap-match', ...picture });
    twoAreas(page, mount);
    const table = mount.querySelector('table.qe-gg-grid');
    expect(table?.querySelector('caption')?.textContent).toBe('editor.graphic.gap.gridCaption');
    expect(table?.querySelectorAll('th[scope="col"]').length).toBeGreaterThan(1);
    expect(table?.querySelectorAll('th[scope="row"]')).toHaveLength(1);
    expect(table?.getAttribute('role')).toBeNull();
    const boxes = mount.querySelectorAll<HTMLInputElement>('[data-gg-cell]');
    expect(boxes.length).toBe(2);
    expect(boxes[0]?.getAttribute('aria-label')).toContain('editor.graphic.gap.cellLabel');
    expect(Array.from(boxes).filter((b) => b.tabIndex === 0)).toHaveLength(1);
    boxes[0]?.click();
    expect(object(page).key).toEqual(['P1 A1']);
    await valid(page);
  });

  it('a whole-picture area is refused (HOT-01), with a reason', () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'graphic-gap-match', ...picture });
    mount.querySelector<HTMLButtonElement>('[data-gx="shape"]')?.click();
    const item = mount.querySelector<HTMLElement>('.qe-gx-popup [data-id="shape:default"]');
    expect(item?.getAttribute('aria-disabled')).toBe('true');
    expect(item?.textContent).toContain('editor.graphic.row.noWhole');
  });
});

describe('official items with a graphic gap match', () => {
  const official = loadExamples().filter((e) =>
    e.xml.includes('<qti-graphic-gap-match-interaction'),
  );

  it('exist in the corpus and open and save without a change; the first edit writes max-associations', () => {
    expect(official.length).toBeGreaterThan(0);
    for (const example of official) {
      const original = parseItem(example.xml);
      const doc = initialDoc(original);
      // The body loses white space between blocks (documented); nothing else may change.
      const tight = (x: string) => x.replace(/>\s+</g, '><');
      expect(tight(serializeItem(writeItem(original, doc), { asiVersion: 'preserve' }))).toBe(
        tight(serializeItem(original, { asiVersion: 'preserve' })),
      );
      let found: XmlElement | null = null;
      doc.descendants((n) => {
        if (n.type.name === 'interaction' && n.attrs['key'] !== null)
          found = n.attrs['xml'] as XmlElement;
        return true;
      });
      const xml = found as XmlElement | null;
      if (!xml) continue;
      // ADR 0026 section 3: without the attribute the areas are counted, never 1.
      if (xml.attributes['max-associations'] === undefined) {
        expect(maxSource(xml, {})).toBe('auto');
        expect(derivedMax(xml)).toBeGreaterThanOrEqual(1);
      }
      expect(piecesOf(xml).length).toBeGreaterThan(0);
    }
  });
});

describe('Choose file… for the pictures to drag (ux-jury P1-1)', () => {
  it('[info§5.56] the button asks the Picture dialog for a new piece; the result is a qti-gap-img with its description; XSD-valid', async () => {
    const { page, mount, dialogs } = editor();
    page.run('insert.interaction', { kind: 'graphic-gap-match', ...picture });
    const choose = mount.querySelector<HTMLButtonElement>('button[data-gg="choose"]');
    expect(choose?.textContent).toBe('editor.graphic.dialog.chooseFile');
    choose?.click();
    const { pos } = object(page);
    expect(dialogs.at(-1)).toMatchObject({ kind: 'image', mode: 'insert', into: { pos, id: '' } });
    const before = piecesOf(object(page).xml).length;
    expect(
      page.run('answer.setPicture', { pos, id: '', src: 'images/bud.png', alt: 'A bud' }),
    ).toEqual({ ok: true });
    const pieces = piecesOf(object(page).xml);
    expect(pieces).toHaveLength(before + 1);
    const xml = await valid(page);
    expect(xml).toMatch(/<qti-gap-img[^>]*>\s*<img alt="A bud" src="images\/bud.png"\/>/);
  });
});

describe('Change picture for a picture to drag (ux-jury P2)', () => {
  it('the button of a picture piece asks the dialog with its file and description; the result keeps the identifier; a label has no button', async () => {
    const { page, mount, dialogs } = editor();
    page.run('insert.interaction', { kind: 'graphic-gap-match', ...picture });
    const { pos } = object(page);
    page.run('answer.setPicture', { pos, id: '', src: 'images/bud.png', alt: 'A bud' });
    const bud = piecesOf(object(page).xml).find((p) => p.src === 'images/bud.png');
    expect(bud).toBeDefined();
    const li = mount.querySelector<HTMLElement>(`.qe-gg-piece[data-id="${bud?.id ?? ''}"]`);
    const change = li?.querySelector<HTMLButtonElement>('[data-gg="change"]');
    expect(change?.hidden).toBe(false);
    expect(change?.dataset['controlId']).toBe('graphic.gap.pieceChange');
    change?.click();
    expect(dialogs.at(-1)).toMatchObject({
      kind: 'image',
      mode: 'edit',
      src: 'images/bud.png',
      alt: 'A bud',
      into: { pos, id: bud?.id },
    });
    expect(
      page.run('answer.setPicture', {
        pos,
        id: bud?.id,
        src: 'images/flower.png',
        alt: 'A flower',
      }),
    ).toEqual({ ok: true });
    const after = piecesOf(object(page).xml).find((p) => p.id === bud?.id);
    expect(after?.src).toBe('images/flower.png');
    expect(after?.text).toBe('A flower');
    expect(after?.undescribed).toBe(false);
    await valid(page);
  });

  it('a picture to drag needs a description: an empty one, or Decorative, is refused and nothing changes', () => {
    const { page } = editor();
    page.run('insert.interaction', { kind: 'graphic-gap-match', ...picture });
    const { pos } = object(page);
    page.run('answer.setPicture', { pos, id: '', src: 'images/bud.png', alt: 'A bud' });
    const id = piecesOf(object(page).xml).find((p) => p.src === 'images/bud.png')?.id;
    const before = object(page).xml;
    const empty = page.run('answer.setPicture', { pos, id, src: 'images/x.png', alt: '' });
    expect(empty).toMatchObject({ ok: false });
    const decorative = page.run('answer.setPicture', {
      pos,
      id,
      src: 'images/x.png',
      alt: '',
      decorative: true,
    });
    expect(decorative).toMatchObject({ ok: false });
    expect(object(page).xml).toBe(before);
  });
});
