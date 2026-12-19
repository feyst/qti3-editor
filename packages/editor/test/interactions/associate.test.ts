// @vitest-environment jsdom
import { createItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { pairs } from '../../src/view/interactions';
import type { PageEditorCallbacks } from '../../src/view/types';
import { validateXsd } from '../helpers';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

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
  page.run('insert.interaction', { kind: 'associate' });
  return { page, mount };
}

const interaction = (page: ReturnType<typeof editor>['page']) => {
  const found: { xml: XmlElement; key: string[] }[] = [];
  page.view.state.doc.descendants((n) => {
    if (n.type.name === 'interaction')
      found.push({ xml: n.attrs['xml'] as XmlElement, key: n.attrs['key'] as string[] });
    return true;
  });
  const last = found.at(-1);
  if (!last) throw new Error('no interaction');
  return last;
};

describe('associate', () => {
  it('defaults: match-max 1 on every item, max-associations = floor(n/2), pair multiple', () => {
    const { page } = editor();
    const { xml } = interaction(page);
    expect(xml.attributes['max-associations']).toBe('2');
    expect(pairs.itemsOf(xml, 0).every((c) => c.attributes['match-max'] === '1')).toBe(true);
    const decl = page
      .currentItem()
      .root.children.find((c) => c.kind === 'element' && c.name === 'qti-response-declaration');
    expect(decl?.kind === 'element' && decl.attributes['base-type']).toBe('pair');
    expect(decl?.kind === 'element' && decl.attributes['cardinality']).toBe('multiple');
  });

  it('the max follows floor(n/2) with the items', () => {
    const { page } = editor();
    const { xml, key } = interaction(page);
    expect(pairs.addItem(xml, key, {}, 0, 'ItemD').change.xml?.attributes['max-associations']).toBe(
      '2',
    );
    const five = pairs.addItem(xml, key, {}, 0, 'ItemD').change;
    const six = pairs.addItem(five.xml as XmlElement, key, {}, 0, 'ItemE').change;
    expect(six.xml?.attributes['max-associations']).toBe('3');
    expect(pairs.removeItem(xml, key, {}, 'ItemD')?.xml?.attributes['max-associations']).toBe('1');
  });

  it('pairs are undirected: a before b in the list, also after moving items', () => {
    const { page } = editor();
    const { xml } = interaction(page);
    const r = pairs.togglePair(xml, [], {}, 'ItemC', 'ItemA');
    expect(r.change.key).toEqual(['ItemA ItemC']);
    const once = pairs.moveItem(xml, ['ItemA ItemC'], {}, 'ItemC', -1);
    expect(once?.key).toEqual(['ItemA ItemC']);
    const twice = pairs.moveItem(once?.xml as XmlElement, once?.key ?? [], {}, 'ItemC', -1);
    expect(twice?.key).toEqual(['ItemC ItemA']);
  });

  it('the grid is a triangle without role=grid', () => {
    const { mount } = editor();
    const boxes = mount.querySelectorAll('.qe-ix-grid input[type="checkbox"]');
    expect(boxes).toHaveLength(6);
    expect(mount.querySelector('[role="grid"]')).toBeNull();
    expect(mount.querySelector('.qe-ix-grid input[data-a="ItemB"][data-b="ItemA"]')).toBeNull();
  });

  it('[info§5.131] a pair over the same item raises match-max; XSD-valid after gestures', async () => {
    const { page, mount } = editor();
    mount.querySelector<HTMLInputElement>('input[data-a="ItemA"][data-b="ItemB"]')?.click();
    mount.querySelector<HTMLInputElement>('input[data-a="ItemA"][data-b="ItemC"]')?.click();
    expect(interaction(page).key).toEqual(['ItemA ItemB', 'ItemA ItemC']);
    expect(pairs.itemsOf(interaction(page).xml, 0)[0]?.attributes['match-max']).toBe('2');
    const result = await validateXsd({ item: serializeItem(page.currentItem()) });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });
});
