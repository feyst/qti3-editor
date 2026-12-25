// @vitest-environment jsdom
import { createItem, type XmlElement } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { setAttribute, setClassOf, HEIGHT_CLASSES } from '../../src/view/interactions/extendedText';
import { isRequired, setRequired } from '../../src/view/interactions/inlineChoice';
import type { PageEditorCallbacks } from '../../src/view/types';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

function editor(text = 'The leaves use sunlight to grow') {
  const announced: string[] = [];
  const callbacks: PageEditorCallbacks = {
    announce: (x) => announced.push(x),
    status: (x) => announced.push(x),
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
  page.view.dispatch(page.view.state.tr.insertText(text, 1));
  return { page, mount, announced };
}

type Page = ReturnType<typeof editor>['page'];

/** Selects `word` in the first paragraph. */
function select(page: Page, word: string) {
  const text = page.view.state.doc.textContent;
  const from = 1 + text.indexOf(word);
  page.view.dispatch(
    page.view.state.tr.setSelection(
      TextSelection.create(page.view.state.doc, from, from + word.length),
    ),
  );
}

const atom = (page: Page) => {
  const found: { xml: XmlElement; key: string[]; state: Record<string, unknown>; pos: number }[] =
    [];
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'interaction_inline' || n.type.name === 'interaction')
      found.push({
        xml: n.attrs['xml'] as XmlElement,
        key: n.attrs['key'] as string[],
        state: n.attrs['editor'] as Record<string, unknown>,
        pos,
      });
    return true;
  });
  const last = found.at(-1);
  if (!last) throw new Error('no interaction');
  return last;
};

const declaration = (page: Page) =>
  page
    .currentItem()
    .root.children.filter((c): c is XmlElement => c.kind === 'element')
    .find((c) => c.name === 'qti-response-declaration');

const child = (el: XmlElement | undefined, name: string): XmlElement[] =>
  (el?.children ?? []).filter((c): c is XmlElement => c.kind === 'element' && c.name === name);
const valuesOf = (el: XmlElement | undefined): string[] =>
  child(child(el, 'qti-correct-response')[0], 'qti-value').map((v) =>
    v.children.map((x) => (x.kind === 'text' ? x.value : '')).join(''),
  );

afterEach(() => {
  document.body.replaceChildren();
});

const popover = () => document.querySelector<HTMLElement>('.qe-popover');
const key = (el: Element, k: string, init: KeyboardEventInit = {}) =>
  el.dispatchEvent(
    new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }),
  );

describe('dropdown', () => {
  it('is made from a selected word: option 1 and the correct answer, popover on option 2', () => {
    const { page, mount } = editor();
    select(page, 'sunlight');
    expect(page.run('make.dropdown').ok).toBe(true);
    const { xml, key: k } = atom(page);
    expect(k).toEqual(['ChoiceA']);
    expect(
      child(xml, 'qti-inline-choice').map(
        (c) => c.children.map((x) => (x.kind === 'text' ? x.value : ''))[0],
      ),
    ).toEqual(['sunlight', undefined, undefined]);
    const chip = mount.querySelector<HTMLElement>('.qe-chip');
    expect(chip?.getAttribute('role')).toBe('button');
    expect(chip?.textContent).toBe('sunlight ✓');
    expect(chip?.getAttribute('aria-label')).toContain('chipCorrect');
    expect(popover()?.getAttribute('role')).toBe('dialog');
    expect(popover()?.querySelector('.qe-ix-try > .qe-ix-try-title')?.textContent).toContain(
      'try.title',
    );
    expect(document.activeElement?.getAttribute('aria-label')).toContain('optionName');
    expect(document.activeElement?.closest('[data-id]')?.getAttribute('data-id')).toBe('ChoiceB');
    const decl = declaration(page);
    expect(decl?.attributes['cardinality']).toBe('single');
    expect(decl?.attributes['base-type']).toBe('identifier');
    expect(valuesOf(decl)).toEqual(['ChoiceA']);
  });

  it('Esc closes the popover and puts the focus back on the chip', () => {
    const { page, mount } = editor();
    select(page, 'sunlight');
    page.run('make.dropdown');
    const input = document.activeElement as HTMLElement;
    key(input, 'Escape');
    expect(popover()).toBeNull();
    expect(document.activeElement).toBe(mount.querySelector('.qe-chip'));
  });

  it('typing, Enter and the radio change the options and the key', () => {
    const { page } = editor();
    select(page, 'sunlight');
    page.run('make.dropdown');
    const second = document.activeElement as HTMLInputElement;
    second.value = 'water';
    second.dispatchEvent(new Event('input', { bubbles: true }));
    key(second, 'Enter');
    const third = document.activeElement as HTMLInputElement;
    expect(third.closest('[data-id]')?.getAttribute('data-id')).toBe('ChoiceC');
    key(third, 'Enter');
    expect(child(atom(page).xml, 'qti-inline-choice')).toHaveLength(4);
    const radio = document.querySelectorAll<HTMLInputElement>('.qe-popover input[type="radio"]')[1];
    if (!radio) throw new Error('no radio');
    radio.checked = true;
    radio.dispatchEvent(new Event('change', { bubbles: true }));
    expect(atom(page).key).toEqual(['ChoiceB']);
    expect(valuesOf(declaration(page))).toEqual(['ChoiceB']);
  });

  it('Delete on the chip removes the object and its declaration in one step', () => {
    const { page, mount } = editor();
    select(page, 'sunlight');
    page.run('make.dropdown');
    popover()?.querySelector<HTMLButtonElement>('[data-ix="done"]')?.click();
    const chip = mount.querySelector<HTMLElement>('.qe-chip');
    if (!chip) throw new Error('no chip');
    key(chip, 'Delete');
    expect(() => atom(page)).toThrow();
    expect(declaration(page)).toBeUndefined();
  });

  it('refuses without a selected word, and inside nothing but text', () => {
    const { page } = editor();
    const result = page.run('make.dropdown');
    expect(result.ok).toBe(false);
  });

  it('Answer required writes required and min-choices, or neither', () => {
    const { page } = editor();
    page.run('insert.interaction', { kind: 'inline-choice' });
    const on = setRequired(atom(page).xml, true);
    expect(on.attributes).toMatchObject({ required: 'true', 'min-choices': '1' });
    expect(isRequired(on)).toBe(true);
    const off = setRequired(on, false);
    expect(off.attributes['required']).toBeUndefined();
    expect(off.attributes['min-choices']).toBeUndefined();
  });
});

describe('answer box', () => {
  it('is made from a word: key, length word + 2, ignoring capitals from the start (K4)', () => {
    const { page, mount } = editor();
    select(page, 'sunlight');
    page.run('make.answerBox');
    const { xml, key: k, state } = atom(page);
    expect(k).toEqual(['sunlight']);
    expect(xml.attributes['expected-length']).toBe('10');
    expect(state).toMatchObject({ answers: ['sunlight'], ignoreCase: true });
    expect(mount.querySelector('.qe-chip')?.textContent).toBe('sunlight ✓');
    const decl = declaration(page);
    expect(decl?.attributes['base-type']).toBe('string');
    expect(valuesOf(decl)).toEqual(['sunlight']);
    const entries = child(child(decl, 'qti-mapping')[0], 'qti-map-entry');
    expect(entries.map((e) => [e.attributes['map-key'], e.attributes['case-sensitive']])).toEqual([
      ['sunlight', 'false'],
    ]);
  });

  it('[asi-3.0.1:qti-map-entry/@map-key | asi-3.0.1:qti-map-entry/@mapped-value | asi-3.0.1:qti-mapping/@default-value] several answers or Ignore capitals give a mapping with explicit case-sensitive', () => {
    const { page } = editor();
    select(page, 'sunlight');
    page.run('make.answerBox');
    popover()?.querySelector<HTMLButtonElement>('[data-ix="add"]')?.click();
    const second = document.activeElement as HTMLInputElement;
    second.value = 'light';
    second.dispatchEvent(new Event('input', { bubbles: true }));
    let decl = declaration(page);
    const mapping = child(decl, 'qti-mapping')[0];
    expect(mapping?.attributes['default-value']).toBe('0');
    const entries = child(mapping, 'qti-map-entry');
    expect(entries.map((e) => [e.attributes['map-key'], e.attributes['case-sensitive']])).toEqual([
      ['sunlight', 'false'],
      ['light', 'false'],
    ]);
    expect(entries.map((e) => e.attributes['mapped-value'])).toEqual(['1', '1']);
    expect(valuesOf(decl)).toEqual(['sunlight']);
    const box = popover()?.querySelector<HTMLInputElement>('[data-ix="ignorecase"]');
    if (!box) throw new Error('no checkbox');
    box.checked = false;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    decl = declaration(page);
    expect(
      child(child(decl, 'qti-mapping')[0], 'qti-map-entry').map(
        (e) => e.attributes['case-sensitive'],
      ),
    ).toEqual(['true', 'true']);
  });

  it('Ignore capitals alone also writes the mapping (ADR 0020); off again takes it away', () => {
    const { page } = editor();
    select(page, 'sunlight');
    page.run('make.answerBox');
    const box = popover()?.querySelector<HTMLInputElement>('[data-ix="ignorecase"]');
    if (!box) throw new Error('no checkbox');
    expect(box.checked).toBe(true);
    const entries = child(child(declaration(page), 'qti-mapping')[0], 'qti-map-entry');
    expect(entries).toHaveLength(1);
    expect(entries[0]?.attributes['case-sensitive']).toBe('false');
    box.checked = false;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    expect(child(declaration(page), 'qti-mapping')).toHaveLength(0);
  });

  it('a whole number has no mapping and the base type follows', () => {
    const { page } = editor('The answer is 42');
    select(page, '42');
    page.run('make.answerBox');
    popover()?.querySelector<HTMLButtonElement>('[data-ix="add"]')?.click();
    const second = document.activeElement as HTMLInputElement;
    second.value = '43';
    second.dispatchEvent(new Event('input', { bubbles: true }));
    expect(child(declaration(page), 'qti-mapping')).toHaveLength(1);
    const type = popover()?.querySelector<HTMLSelectElement>('[data-ix="type"]');
    if (!type) throw new Error('no select');
    type.value = 'integer';
    type.dispatchEvent(new Event('change', { bubbles: true }));
    const decl = declaration(page);
    expect(decl?.attributes['base-type']).toBe('integer');
    expect(child(decl, 'qti-mapping')).toHaveLength(0);
  });

  it('Try it checks the typed answer', () => {
    const { page } = editor();
    select(page, 'sunlight');
    page.run('make.answerBox');
    const p = popover();
    const input = p?.querySelector<HTMLInputElement>('[data-ix="try-input"]');
    if (!input) throw new Error('no try input');
    input.value = 'water';
    p?.querySelector<HTMLButtonElement>('[data-ix="try-check"]')?.click();
    expect(p?.querySelector('[role="status"]')?.textContent).toContain('try.wrong');
    p?.querySelector<HTMLButtonElement>('[data-ix="try-fill"]')?.click();
    p?.querySelector<HTMLButtonElement>('[data-ix="try-check"]')?.click();
    expect(p?.querySelector('[role="status"]')?.textContent).toContain('try.correct');
    // A visible heading over the part that tries the question (desktop walkthrough 2026-12-25, L5).
    expect(p?.querySelector('.qe-ix-try > .qe-ix-try-title')?.textContent).toContain('try.title');
  });

  it('inserts an empty answer box at the cursor without a selection', () => {
    const { page } = editor();
    page.run('insert.interaction', { kind: 'text-entry' });
    expect(atom(page).key).toEqual([]);
    expect(popover()).not.toBeNull();
  });
});

describe('long answer', () => {
  it('is a block object with a prompt, no key and no correct response', () => {
    const { page, mount } = editor();
    page.run('insert.interaction', { kind: 'extended-text' });
    const { xml, key: k } = atom(page);
    expect(xml.name).toBe('qti-extended-text-interaction');
    expect(xml.attributes['expected-lines']).toBe('8');
    expect(k).toEqual([]);
    expect(mount.querySelector('.qe-ix-summary')?.textContent).toContain('extended-text.summary');
    const decl = declaration(page);
    expect(decl?.attributes['base-type']).toBe('string');
    expect(child(decl, 'qti-correct-response')).toHaveLength(0);
  });

  it('separate answers make the response multiple', () => {
    const { page } = editor();
    page.run('insert.interaction', { kind: 'extended-text' });
    const { pos, xml } = atom(page);
    page.setNodeAttrs(pos, { xml: setAttribute(xml, 'max-strings', '3') });
    expect(declaration(page)?.attributes['cardinality']).toBe('multiple');
  });

  it('box height and counter are classes', () => {
    const { page } = editor();
    page.run('insert.interaction', { kind: 'extended-text' });
    const { xml } = atom(page);
    expect(setClassOf(xml, HEIGHT_CLASSES, 'qti-height-lines-6').attributes['class']).toBe(
      'qti-height-lines-6',
    );
  });
});
