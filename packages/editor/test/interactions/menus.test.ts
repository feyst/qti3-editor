// @vitest-environment jsdom
import { createItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import type { MenuEntry } from '../../src/view/interactions/kind';
import type { PageEditorCallbacks } from '../../src/view/types';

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

const find = (page: ReturnType<typeof editor>['page'], type: string) => {
  const hits: { pos: number; xml: XmlElement; key: string[] }[] = [];
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === type)
      hits.push({ pos, xml: n.attrs['xml'] as XmlElement, key: n.attrs['key'] as string[] });
    return true;
  });
  const first = hits[0];
  if (!first) throw new Error(`no ${type}`);
  return first;
};

const ids = (entries: MenuEntry[]) => entries.map((e) => e.id);
const byId = (entries: MenuEntry[], id: string): MenuEntry => {
  const hit = entries.find((e) => e.id === id);
  if (!hit) throw new Error(`no ${id} in ${ids(entries).join(',')}`);
  return hit;
};

describe('the object menu of a block', () => {
  it('has move, edit, delete, Properties and Accessibility; Move up is off at the top', () => {
    const { page } = editor();
    const entries = page.menuFor(0, null);
    // The accessibility entries of the block (ADR 0043) follow Properties.
    expect(ids(entries).filter((id) => !id.startsWith('a11y.'))).toEqual([
      'moveUp',
      'moveDown',
      'editText',
      'delete',
      'properties',
      'accessibility',
    ]);
    expect(ids(entries).slice(-1)[0]).toMatch(/^a11y\./);
    expect(byId(entries, 'moveUp')).toMatchObject({
      disabled: true,
      reasonKey: 'editor.menu.reason.top',
    });
  });
});

describe('the answer menu of multiple choice', () => {
  const setup = () => {
    const made = editor();
    made.page.run('insert.choice');
    const { pos } = find(made.page, 'interaction');
    const row = made.mount.querySelectorAll<HTMLElement>('.qe-ix-row')[1] as HTMLElement;
    return { ...made, pos, row };
  };

  it('lists the answer items, Mark correct sets the key', () => {
    const { page, pos, row } = setup();
    const entries = page.menuFor(pos, row);
    // The row's accessibility entries (glossary in an answer, ADR 0043) come after the others.
    expect(ids(entries).filter((id) => !id.startsWith('a11y.'))).toEqual([
      'markCorrect',
      'addAnswer',
      'moveUp',
      'moveDown',
      'keepInPlace',
      'properties',
      'accessibility',
      'deleteAnswer',
    ]);
    byId(entries, 'markCorrect').run();
    expect(find(page, 'interaction').key).toEqual(['ChoiceB']);
  });

  it('Move down, Keep in place (fixed) and Delete answer change the XML in one step each', () => {
    const { page, pos, row } = setup();
    byId(page.menuFor(pos, row), 'moveDown').run();
    let xml = serializeItem(page.currentItem());
    expect(xml.indexOf('ChoiceB')).toBeGreaterThan(xml.indexOf('ChoiceC'));

    const row2 = page.view.dom.querySelectorAll<HTMLElement>('.qe-ix-row')[1] as HTMLElement;
    byId(page.menuFor(pos, row2), 'keepInPlace').run();
    xml = serializeItem(page.currentItem());
    expect(xml).toContain('fixed="true"');
    const again = page.view.dom.querySelectorAll<HTMLElement>('.qe-ix-row')[1] as HTMLElement;
    expect(byId(page.menuFor(pos, again), 'keepInPlace').checked).toBe(true);

    byId(page.menuFor(pos, again), 'deleteAnswer').run();
    expect(page.view.dom.querySelectorAll('.qe-ix-row')).toHaveLength(2);
  });

  it('the last answer cannot be deleted', () => {
    const { page, pos } = setup();
    for (let n = 0; n < 2; n += 1) {
      const row = page.view.dom.querySelector<HTMLElement>('.qe-ix-row');
      byId(page.menuFor(pos, row), 'deleteAnswer').run();
    }
    const row = page.view.dom.querySelector<HTMLElement>('.qe-ix-row');
    expect(byId(page.menuFor(pos, row), 'deleteAnswer')).toMatchObject({
      disabled: true,
      reasonKey: 'editor.menu.reason.lastAnswer',
    });
  });

  it('the object itself gets the block items, Try it and Change question type', () => {
    const { page, pos } = setup();
    const entries = page.menuFor(pos, null);
    expect(ids(entries)).toEqual(
      expect.arrayContaining([
        'moveUp',
        'delete',
        'object.tryIt',
        'object.changeType',
        'properties',
      ]),
    );
    // The two commands are filled in by other editors; the item is off until they exist.
    const tryIt = byId(entries, 'object.tryIt');
    if (tryIt.disabled) expect(tryIt.reasonKey).toBe('editor.menu.reason.notBuilt');
  });

  it('Delete on the object removes it and its declaration in one undo step', () => {
    const { page, pos } = setup();
    byId(page.menuFor(pos, null), 'delete').run();
    expect(serializeItem(page.currentItem())).not.toContain('qti-choice-interaction');
    expect(serializeItem(page.currentItem())).not.toContain('qti-response-declaration');
  });
});

describe('order and pairs', () => {
  it('order has no Mark correct', () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'order' });
    const { pos } = find(page, 'interaction');
    const row = mount.querySelector<HTMLElement>('.qe-ix-row');
    expect(ids(page.menuFor(pos, row))).not.toContain('markCorrect');
  });

  it('match: Move down and Delete item on a row', () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'match' });
    const { pos } = find(page, 'interaction');
    const row = mount.querySelector<HTMLElement>('.qe-ix-row') as HTMLElement;
    const entries = page.menuFor(pos, row);
    expect(ids(entries)).toEqual([
      'moveUp',
      'moveDown',
      'properties',
      'accessibility',
      'deleteItem',
    ]);
    expect(byId(entries, 'moveUp').disabled).toBe(true);
    const before = mount.querySelectorAll('.qe-ix-row').length;
    byId(entries, 'moveDown').run();
    expect(mount.querySelectorAll('.qe-ix-row')).toHaveLength(before);
  });
});

describe('the chip menu of a dropdown', () => {
  it('has Edit and Delete; Delete removes the chip and its declaration', () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'inline-choice' });
    const { pos } = find(page, 'interaction_inline');
    const chip = mount.querySelector<HTMLElement>('[data-qe-object="interaction_inline"]');
    const entries = page.menuFor(pos, chip);
    expect(ids(entries)).toEqual(
      expect.arrayContaining(['edit', 'delete', 'properties', 'object.tryIt', 'object.changeType']),
    );
    byId(entries, 'delete').run();
    expect(serializeItem(page.currentItem())).not.toContain('qti-inline-choice-interaction');
  });
});
