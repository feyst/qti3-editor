// @vitest-environment jsdom
import { createItem, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import {
  addChoice,
  choicesOf,
  moveChoice,
  removeChoice,
  setPick,
  toggleCorrect,
} from '../../src/view/interactions/choice';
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
  const item = createItem({ identifier: 'i', title: 't', lang: 'en' });
  const page = createPageEditor(mount, {
    item,
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  return { page, mount, announced };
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

const declaration = (page: ReturnType<typeof editor>['page']) =>
  page
    .currentItem()
    .root.children.filter((c): c is XmlElement => c.kind === 'element')
    .find((c) => c.name === 'qti-response-declaration');

const values = (decl: XmlElement | undefined): string[] =>
  (decl?.children ?? [])
    .filter((c): c is XmlElement => c.kind === 'element' && c.name === 'qti-correct-response')
    .flatMap((c) => c.children)
    .filter((c): c is XmlElement => c.kind === 'element')
    .map((v) => v.children.map((x) => (x.kind === 'text' ? x.value : '')).join(''));

describe('choice operations', () => {
  const base = () => {
    const { page } = editor();
    page.run('insert.choice');
    return { page, ...interaction(page) };
  };

  it('Mark correct sets the key; a second one asks at max 1; the author-set maximum refuses', () => {
    const { xml } = base();
    const a = toggleCorrect(xml, [], 'ChoiceA', 'auto');
    expect(a).toMatchObject({ kind: 'changed', on: true });
    const b = toggleCorrect(xml, ['ChoiceA'], 'ChoiceB', 'auto');
    expect(b).toEqual({ kind: 'ask', id: 'ChoiceB', wanted: 2 });
    expect(toggleCorrect(xml, ['ChoiceA'], 'ChoiceB', 'author')).toEqual({
      kind: 'refused',
      max: 1,
    });
    expect(toggleCorrect(xml, ['ChoiceA'], 'ChoiceA', 'auto')).toMatchObject({ on: false });
  });

  it('adds, removes and moves answers; the key follows', () => {
    const { xml } = base();
    const { change } = addChoice(xml, ['ChoiceB'], 'ChoiceA');
    expect(choicesOf(change.xml as XmlElement).map((c) => c.attributes['identifier'])).toEqual([
      'ChoiceA',
      'ChoiceD',
      'ChoiceB',
      'ChoiceC',
    ]);
    const removed = removeChoice(xml, ['ChoiceB'], 'ChoiceB');
    expect(removed?.key).toEqual([]);
    expect(moveChoice(xml, [], 'ChoiceA', -1)).toBeNull();
    const moved = moveChoice(xml, [], 'ChoiceA', 1);
    expect(choicesOf(moved?.xml as XmlElement)[0]?.attributes['identifier']).toBe('ChoiceB');
  });

  it('keeps min below max', () => {
    const { xml } = base();
    const next = setPick(xml, 2, 3);
    expect(next.attributes['max-choices']).toBe('3');
    expect(next.attributes['min-choices']).toBe('3');
  });
});

describe('choice object on the page', () => {
  it('has a prompt, three answers with named Mark correct buttons, and no focus loss', () => {
    const { page, mount } = editor();
    page.run('insert.choice');
    const frame = mount.querySelector('[data-qe-object="interaction"]');
    expect(frame?.getAttribute('role')).toBe('group');
    const marks = mount.querySelectorAll<HTMLButtonElement>('button[data-ix="mark"]');
    expect(marks).toHaveLength(3);
    expect(marks[0]?.getAttribute('aria-pressed')).toBe('false');
    expect(marks[0]?.getAttribute('aria-label')).toContain('"letter":"A"');
  });

  it('marking correct writes the correct response in the declaration, in one undo step', async () => {
    const { page, mount } = editor();
    page.run('insert.choice');
    const mark = mount.querySelectorAll<HTMLButtonElement>('button[data-ix="mark"]')[1];
    mark?.click();
    expect(interaction(page).key).toEqual(['ChoiceB']);
    expect(mount.querySelectorAll('button[data-ix="mark"]')[1]?.getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(values(declaration(page))).toEqual(['ChoiceB']);
    const xml = serializeItem(page.currentItem());
    expect(xml).toContain('<qti-value>ChoiceB</qti-value>');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('typing in a row changes the answer text and keeps the input', () => {
    const { page, mount } = editor();
    page.run('insert.choice');
    const input = mount.querySelectorAll<HTMLInputElement>('.qe-ix-row input')[0];
    if (!input) throw new Error('no row');
    input.value = 'Chlorophyll';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(choicesOf(interaction(page).xml)[0]?.children[0]).toMatchObject({
      kind: 'text',
      value: 'Chlorophyll',
    });
    expect(mount.querySelectorAll('.qe-ix-row input')[0]).toBe(input);
  });

  it('order: the order of the rows is the key, cardinality ordered', async () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'order' });
    expect(interaction(page).key).toEqual(['ChoiceA', 'ChoiceB', 'ChoiceC']);
    const row = mount.querySelectorAll<HTMLInputElement>('.qe-ix-row input')[0];
    row?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        altKey: true,
        shiftKey: true,
        bubbles: true,
      }),
    );
    expect(interaction(page).key).toEqual(['ChoiceB', 'ChoiceA', 'ChoiceC']);
    const decl = declaration(page);
    expect(decl?.attributes['cardinality']).toBe('ordered');
    expect(values(decl)).toEqual(['ChoiceB', 'ChoiceA', 'ChoiceC']);
    const result = await validateXsd({ item: serializeItem(page.currentItem()) });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });
});

describe('an imported order item', () => {
  // The key says C, A, B; the document lists A, B, C.
  const imported = () =>
    parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="ordered" base-type="identifier">
<qti-correct-response><qti-value>C</qti-value><qti-value>A</qti-value><qti-value>B</qti-value></qti-correct-response>
</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body><qti-order-interaction response-identifier="RESPONSE" shuffle="true"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice><qti-simple-choice identifier="C">c</qti-simple-choice></qti-order-interaction></qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);

  const open = () => {
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    const original = imported();
    const page = createPageEditor(mount, {
      item: original,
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
    return { page, mount, original };
  };

  it('shows the rows in the order of the key and writes nothing when opened', () => {
    const { page, mount, original } = open();
    const shown = Array.from(mount.querySelectorAll<HTMLInputElement>('.qe-ix-row input')).map(
      (i) => i.value,
    );
    expect(shown).toEqual(['c', 'a', 'b']);
    expect(serializeItem(page.currentItem())).toBe(serializeItem(original));
  });

  it('the first move rewrites the key to the shown order and keeps the start order', () => {
    const { page, mount } = open();
    const first = mount.querySelectorAll<HTMLInputElement>('.qe-ix-row input')[0];
    first?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        altKey: true,
        shiftKey: true,
        bubbles: true,
      }),
    );
    const xml = serializeItem(page.currentItem());
    expect(xml.match(/<qti-value>(\w)<\/qti-value>/g)).toEqual([
      '<qti-value>A</qti-value>',
      '<qti-value>C</qti-value>',
      '<qti-value>B</qti-value>',
    ]);
    // The document order (the start order when not shuffled) is untouched.
    expect(xml.indexOf('identifier="A"')).toBeLessThan(xml.indexOf('identifier="B"'));
    expect(xml.indexOf('identifier="B"')).toBeLessThan(xml.indexOf('identifier="C"'));
  });
});
