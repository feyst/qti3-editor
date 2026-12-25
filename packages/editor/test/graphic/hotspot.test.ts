// @vitest-environment jsdom
import { createItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { placeDrawing, readModel, setArea } from '../../src/view/interactions/graphic/areas';
import { rectArea } from '../../src/view/interactions/graphic/geometry';
import type { DialogRequest, PageEditorCallbacks } from '../../src/view/types';
import { validateXsd } from '../helpers';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

const picture = { src: 'images/plant.png', alt: 'A plant', width: 600, height: 380 };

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

const interaction = (page: ReturnType<typeof editor>['page']) => {
  const found: { xml: XmlElement; key: string[]; pos: number }[] = [];
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'interaction')
      found.push({ xml: n.attrs['xml'] as XmlElement, key: n.attrs['key'] as string[], pos });
    return true;
  });
  const first = found[0];
  if (!first) throw new Error('no interaction');
  return first;
};

/** Draws the placeholder as if the pen had: the rows then show Mark correct. */
function draw(page: ReturnType<typeof editor>['page'], id = 'A1') {
  const { xml, pos } = interaction(page);
  const model = readModel(xml, 'qti-hotspot-choice');
  const drawn = setArea(model, id, rectArea({ x: 190, y: 140 }, { x: 412, y: 216 }));
  const node = page.view.state.doc.nodeAt(pos);
  if (!node) throw new Error('no node');
  page.view.dispatch(
    page.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, xml: drawn.xml }),
  );
}

describe('inserting a hotspot', () => {
  it('asks for the picture first and makes nothing without it', () => {
    const { page, dialogs } = editor();
    page.run('insert.interaction', { kind: 'hotspot' });
    expect(dialogs).toHaveLength(1);
    expect(dialogs[0]).toMatchObject({
      kind: 'graphicImage',
      interaction: 'hotspot',
      mode: 'insert',
    });
    expect(page.view.state.doc.textContent).toBe('');
    let objects = 0;
    page.view.state.doc.descendants((n) => {
      if (n.type.name === 'interaction') objects += 1;
      return true;
    });
    expect(objects).toBe(0);
  });

  it('a picture without a description asks again (ALT-01, never decorative)', () => {
    const { page, dialogs } = editor();
    page.run('insert.interaction', { kind: 'hotspot', src: 'a.png', alt: '' });
    expect(dialogs).toHaveLength(1);
  });

  it('makes the object with one area not drawn yet, valid XML, and a frame with a name', async () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'hotspot', ...picture });
    const frame = mount.querySelector('[data-qe-object="interaction"]');
    expect(frame?.getAttribute('role')).toBe('group');
    expect(frame?.getAttribute('aria-label')).toContain('editor.graphic.hotspot.areaSummary');
    expect(mount.querySelectorAll('.qe-gx-row')).toHaveLength(1);
    expect(mount.querySelector('.qe-gx-row [data-gx="mark"]')).toBeNull();
    expect(mount.querySelector('.qe-gx-row')?.textContent).toContain('editor.graphic.row.notDrawn');
    // The picture is there with the pen.
    expect(mount.querySelector('[role="application"]')).not.toBeNull();
    const xml = serializeItem(page.currentItem());
    expect(xml).toContain('<qti-hotspot-interaction');
    expect(xml).toContain('data-qte-not-drawn="true"');
    expect(xml).toContain('max-choices="1"');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });
});

describe('the panel', () => {
  it('names an area (hotspot-label) and keeps the input while typing', () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'hotspot', ...picture });
    const input = mount.querySelector<HTMLInputElement>('[data-gx="name"]');
    if (!input) throw new Error('no name input');
    input.value = 'Roots';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(serializeItem(page.currentItem())).toContain('hotspot-label="Roots"');
    expect(mount.querySelector('[data-gx="name"]')).toBe(input);
  });

  it('Mark correct sets the key and the declaration, in one undo step; the name is constant', async () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'hotspot', ...picture });
    draw(page);
    const mark = mount.querySelector<HTMLButtonElement>('[data-gx="mark"]');
    expect(mark?.getAttribute('aria-pressed')).toBe('false');
    expect(mark?.getAttribute('aria-label')).toContain('editor.graphic.row.markLabel');
    mark?.click();
    expect(interaction(page).key).toEqual(['A1']);
    expect(mount.querySelector('[data-gx="mark"]')?.getAttribute('aria-pressed')).toBe('true');
    const xml = serializeItem(page.currentItem());
    expect(xml).toContain('<qti-value>A1</qti-value>');
    expect(xml).toContain('base-type="identifier"');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('a second correct area asks at one, never replaces silently', () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'hotspot', ...picture });
    draw(page);
    // A second, drawn area.
    const { xml, pos } = interaction(page);
    const placed = placeDrawing(
      readModel(xml, 'qti-hotspot-choice'),
      rectArea({ x: 10, y: 10 }, { x: 60, y: 60 }),
      null,
    );
    const node = page.view.state.doc.nodeAt(pos);
    if (!node) throw new Error('no node');
    page.view.dispatch(
      page.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, xml: placed.model.xml }),
    );
    const marks = () => mount.querySelectorAll<HTMLButtonElement>('[data-gx="mark"]');
    expect(marks()).toHaveLength(2);
    marks()[0]?.click();
    expect(interaction(page).key).toEqual(['A1']);
    marks()[1]?.click();
    // Asked, not replaced.
    expect(interaction(page).key).toEqual(['A1']);
    const offer = mount.querySelector<HTMLElement>('.qe-gx-offer');
    expect(offer?.hidden).toBe(false);
    mount.querySelector<HTMLButtonElement>('[data-gx="offer-yes"]')?.click();
    expect(interaction(page).key).toEqual(['A1', 'A2']);
    expect(serializeItem(page.currentItem())).toContain('max-choices="2"');
    expect(serializeItem(page.currentItem())).toContain('cardinality="multiple"');
  });
});
