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
  const page = createPageEditor(mount, {
    item: createItem({ identifier: 'i', title: 't', lang: 'en' }),
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  return { page, mount, announced };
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

const declaration = (page: ReturnType<typeof editor>['page']) =>
  page
    .currentItem()
    .root.children.filter((c): c is XmlElement => c.kind === 'element')
    .find((c) => c.name === 'qti-response-declaration');

const valid = async (page: ReturnType<typeof editor>['page']) => {
  const result = await validateXsd({ item: serializeItem(page.currentItem()) });
  expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
};

const cell = (mount: HTMLElement, a: string, b: string) =>
  mount.querySelector<HTMLInputElement>(`.qe-ix-grid input[data-a="${a}"][data-b="${b}"]`);

describe('match: defaults and derivation (ADR 0020 section 2)', () => {
  it('[asi-3.0.1:qti-simple-match-set] a new match has two sets, rows match-max 1, columns 0, max-associations = rows, shuffle written', () => {
    const { xml } = editorXml('match');
    expect(
      xml.children.filter((c) => c.kind === 'element' && c.name === 'qti-simple-match-set'),
    ).toHaveLength(2);
    expect(xml.attributes['max-associations']).toBe('2');
    expect(xml.attributes['shuffle']).toBe('false');
    expect(pairs.itemsOf(xml, 0).map((c) => c.attributes['match-max'])).toEqual(['1', '1']);
    expect(pairs.itemsOf(xml, 1).map((c) => c.attributes['match-max'])).toEqual(['0', '0', '0']);
  });

  it('max-associations follows the rows until the author sets it', () => {
    const { xml, key } = editorXml('match');
    const added = pairs.addItem(xml, key, {}, 0, 'LeftB').change;
    expect(added.xml?.attributes['max-associations']).toBe('3');
    const author = pairs.setMaxAssociations(xml, key, 1);
    expect(author.state).toEqual({ maxSource: 'author' });
    const addedAuthor = pairs.addItem(
      author.xml as XmlElement,
      key,
      { maxSource: 'author' },
      0,
      'LeftB',
    );
    expect(addedAuthor.change.xml?.attributes['max-associations']).toBe('1');
    expect(
      pairs.followItems(author.xml as XmlElement, key).xml?.attributes['max-associations'],
    ).toBe('2');
  });

  it('opening an item whose maximum is not the derived one counts as set by the author', () => {
    const { xml } = editorXml('match');
    const custom = pairs.setMaxAssociations(xml, [], 5).xml as XmlElement;
    expect(pairs.maxSource(custom, {})).toBe('author');
    expect(pairs.maxSource(xml, {})).toBe('auto');
  });

  it('a pair raises match-max (MINMAX-03) and the key drops pairs of removed items', () => {
    const { xml } = editorXml('match');
    const first = pairs.togglePair(xml, [], {}, 'LeftA', 'RightA');
    const second = pairs.togglePair(
      first.change.xml as XmlElement,
      first.change.key ?? [],
      {},
      'LeftA',
      'RightB',
    );
    expect(second.raised).toEqual([{ id: 'LeftA', count: 2 }]);
    expect(second.change.key).toEqual(['LeftA RightA', 'LeftA RightB']);
    const removed = pairs.removeItem(
      second.change.xml as XmlElement,
      second.change.key ?? [],
      {},
      'RightA',
    );
    expect(removed?.key).toEqual(['LeftA RightB']);
  });

  it('keeps at least one item per list', () => {
    const { xml } = editorXml('match');
    const one = pairs.removeItem(xml, [], {}, 'LeftA')?.xml as XmlElement;
    expect(pairs.removeItem(one, [], {}, 'LeftB')).toBeNull();
  });
});

function editorXml(kind: 'match' | 'associate') {
  const { page } = editor();
  page.run('insert.interaction', { kind });
  return interaction(page);
}

describe('the arrows in the grid of checkboxes', () => {
  const press = (box: HTMLInputElement | null, key: string) => {
    box?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  };
  const at = () => (document.activeElement as HTMLElement).dataset['c'];

  it.each([
    ['ltr', 'ArrowRight', 'ArrowLeft'],
    ['rtl', 'ArrowLeft', 'ArrowRight'],
  ])('goes to the next column in the direction of the grid (%s)', (dir, onward, back) => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'match' });
    mount.querySelector('.qe-ix-grid')?.setAttribute('dir', dir);
    const first = mount.querySelector<HTMLInputElement>('.qe-ix-pair[data-r="0"][data-c="0"]');
    first?.focus();
    press(first, onward);
    expect(at()).toBe('1');
    press(document.activeElement as HTMLInputElement, back);
    expect(at()).toBe('0');
  });
});

describe('match on the page', () => {
  it('has a native table with a caption, headers and named checkboxes; one tab stop', () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'match' });
    expect(mount.querySelector('.qe-ix-table caption')).not.toBeNull();
    expect(mount.querySelectorAll('.qe-ix-table th[scope="col"]').length).toBe(4);
    expect(mount.querySelectorAll('.qe-ix-table th[scope="row"]').length).toBe(2);
    expect(mount.querySelector('[role="grid"]')).toBeNull();
    const boxes = mount.querySelectorAll<HTMLInputElement>('.qe-ix-grid input[type="checkbox"]');
    expect(boxes).toHaveLength(6);
    expect([...boxes].filter((b) => b.tabIndex === 0)).toHaveLength(1);
    expect(boxes[0]?.getAttribute('aria-label')).toContain('editor.interaction.match.cellName');
  });

  it('[info§5.89] checking a cell writes a directed pair to the declaration, XSD-valid', async () => {
    const { page, mount, announced } = editor();
    page.run('insert.interaction', { kind: 'match' });
    const box = cell(mount, 'LeftA', 'RightB');
    if (!box) throw new Error('no cell');
    box.click();
    expect(interaction(page).key).toEqual(['LeftA RightB']);
    const decl = declaration(page);
    expect(decl?.attributes['base-type']).toBe('directedPair');
    expect(decl?.attributes['cardinality']).toBe('multiple');
    expect(serializeItem(page.currentItem())).toContain('<qti-value>LeftA RightB</qti-value>');
    expect(cell(mount, 'LeftA', 'RightB')?.checked).toBe(true);
    expect(announced.at(-1)).toContain('pairAdded');
    await valid(page);
    cell(mount, 'LeftA', 'RightB')?.click();
    expect(interaction(page).key).toEqual([]);
    await valid(page);
  });

  it('typing, adding, removing and moving rows keep the item valid', async () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'match' });
    const input = mount.querySelector<HTMLInputElement>('[data-set="0"] .qe-ix-row input');
    if (!input) throw new Error('no row');
    input.value = 'Bean';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(mount.querySelector('[data-set="0"] .qe-ix-row input')).toBe(input);
    mount.querySelector<HTMLButtonElement>('[data-set="1"] button[data-ix="add"]')?.click();
    expect(mount.querySelectorAll('[data-set="1"] .qe-ix-row')).toHaveLength(4);
    mount.querySelector<HTMLButtonElement>('[data-set="0"] button[data-ix="add"]')?.click();
    expect(interaction(page).xml.attributes['max-associations']).toBe('3');
    const row = mount.querySelectorAll<HTMLInputElement>('[data-set="1"] .qe-ix-row input')[3];
    row?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
    expect(mount.querySelectorAll('[data-set="1"] .qe-ix-row')).toHaveLength(3);
    await valid(page);
  });

  it('arrow keys walk the grid; Enter toggles', () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'match' });
    const first = cell(mount, 'LeftA', 'RightA');
    first?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(cell(mount, 'LeftA', 'RightB')?.tabIndex).toBe(0);
    expect(first?.tabIndex).toBe(-1);
    cell(mount, 'LeftA', 'RightB')?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    expect(interaction(page).key).toEqual(['LeftA RightB']);
  });
});
