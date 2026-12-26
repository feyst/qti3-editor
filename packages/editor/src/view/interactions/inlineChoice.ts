import {
  createElement,
  type QtiChild,
  type XmlElement,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import type { Translate } from '../types';
import { quoted } from '../quoted';
import { tryLine } from './tryScore';
import { h, setAttr, setText, setValue, syncList, setReadOnly } from './dom';
import type { Binding, EditChange, InteractionKind, RenderContext } from './kind';
import {
  elementsOf,
  freeIdentifier,
  isPlainText,
  mapChildren,
  textOf,
  withAttr,
  withChildren,
  withText,
} from './model';
import { CLOSE_POPOVER } from './popover';

/**
 * Inline choice, "Dropdown in the text" (`qti-inline-choice-interaction`, interacties.md 2.6).
 * The key is the identifier of the correct option. The pure operations are shared by the popover
 * and the Properties panel.
 */

export const optionsOf = (xml: XmlElement): XmlElement[] => elementsOf(xml, 'qti-inline-choice');
const idOf = (c: XmlElement): string => c.attributes['identifier'] ?? '';

/**
 * The visible label (`qti-label`, info§5.82): the first child, shown before the list. It may hold
 * inline markup; the field in Properties only writes plain text and leaves markup alone (`simple`).
 */
export function labelOf(xml: XmlElement): { text: string; simple: boolean } {
  const label = elementsOf(xml, 'qti-label')[0];
  if (!label) return { text: '', simple: true };
  const simple = isPlainText(label);
  return { text: simple ? textOf(label) : '', simple };
}

/** Writes the label as the first child; empty text takes it away. */
export function setLabel(xml: XmlElement, text: string): XmlElement {
  const rest = xml.children.filter((c) => !(c.kind === 'element' && c.name === 'qti-label'));
  if (text.trim() === '') return withChildren(xml, rest);
  // What the label already says about itself (its alternatives, its language) stays.
  const old = elementsOf(xml, 'qti-label')[0];
  const fresh = createElement('qti-label' as 'qti-inline-choice', {} as never, []);
  const label = withText({ ...fresh, attributes: { ...old?.attributes } }, text);
  return withChildren(xml, [label, ...rest]);
}

const option = (id: string, value: string): XmlElement =>
  withText(createElement('qti-inline-choice', { identifier: id }, []), value);

/** A new dropdown with three empty options and no correct answer. */
export function createDropdown(responseIdentifier: string): { xml: XmlElement; key: string[] } {
  const xml = createElement(
    'qti-inline-choice-interaction',
    { 'response-identifier': responseIdentifier, shuffle: 'false' },
    ['A', 'B', 'C'].map((l) =>
      option(`Choice${l}`, ''),
    ) as QtiChild<'qti-inline-choice-interaction'>[],
  );
  return { xml, key: [] };
}

/** A dropdown made from a word: it is option 1 and the correct answer, two empty options follow. */
export function dropdownFromWord(
  responseIdentifier: string,
  word: string,
): { xml: XmlElement; key: string[] } {
  const { xml } = createDropdown(responseIdentifier);
  let n = 0;
  return {
    xml: mapChildren(xml, (c) => (n++ === 0 ? withText(c, word) : c), 'qti-inline-choice'),
    key: ['ChoiceA'],
  };
}

export const setOptionText = (xml: XmlElement, id: string, value: string): XmlElement =>
  mapChildren(
    xml,
    (c) => (idOf(c) === id && isPlainText(c) ? withText(c, value) : c),
    'qti-inline-choice',
  );

export function addOption(
  xml: XmlElement,
  key: readonly string[],
  afterId: string | null,
): { change: EditChange; id: string } {
  const id = freeIdentifier('Choice', new Set(optionsOf(xml).map(idOf)));
  const out: XmlElement['children'] = [];
  let placed = false;
  for (const c of xml.children) {
    out.push(c);
    if (c.kind === 'element' && c.name === 'qti-inline-choice' && idOf(c) === afterId) {
      out.push(option(id, ''));
      placed = true;
    }
  }
  if (!placed) out.push(option(id, ''));
  return { change: { xml: withChildren(xml, out), key: [...key], step: true }, id };
}

export function removeOption(
  xml: XmlElement,
  key: readonly string[],
  id: string,
): EditChange | null {
  if (optionsOf(xml).length <= 1) return null;
  return {
    xml: mapChildren(xml, (c) => (idOf(c) === id ? null : c), 'qti-inline-choice'),
    key: key.filter((k) => k !== id),
    step: true,
  };
}

/** Answer required (ADR 0020 section 1, INLINE-01): both attributes, or neither. */
export function setRequired(xml: XmlElement, on: boolean): XmlElement {
  return withAttr(withAttr(xml, 'required', on ? 'true' : null), 'min-choices', on ? '1' : null);
}

/** Whether a student has to choose: either attribute asks for it (read as in INLINE-01). */
export const isRequired = (xml: XmlElement): boolean =>
  parseXsBoolean(xml.attributes['required']) === true ||
  Number.parseInt(xml.attributes['min-choices'] ?? '0', 10) > 0;

export const optionName = (t: Translate, xml: XmlElement, c: XmlElement): string => {
  const text = textOf(c).trim();
  return text
    ? quoted(t, text)
    : t('editor.interaction.inline-choice.optionName', { n: optionsOf(xml).indexOf(c) + 1 });
};

const declare = (): Binding => ({ baseType: 'identifier', cardinality: 'single' });

function summary(t: Translate, xml: XmlElement, key: readonly string[]): string {
  const right = optionsOf(xml).find((c) => key.includes(idOf(c)));
  return right
    ? t('editor.interaction.inline-choice.summary', {
        count: optionsOf(xml).length,
        name: textOf(right).trim(),
      })
    : t('editor.interaction.inline-choice.summaryNone', { count: optionsOf(xml).length });
}

function chip(t: Translate, xml: XmlElement, key: readonly string[]) {
  const shown = chipOf(t, xml, key);
  const label = labelOf(xml).text.trim();
  if (!label) return shown;
  // The name starts with what is shown, so that the visible words are in it (WCAG 2.5.3).
  const text = `${label} ${shown.text}`;
  return { text, label: `${text}. ${shown.label}` };
}

function chipOf(t: Translate, xml: XmlElement, key: readonly string[]) {
  const right = optionsOf(xml).find((c) => key.includes(idOf(c)));
  const name = right ? textOf(right).trim() : '';
  const count = optionsOf(xml).length;
  return {
    text: right ? `${name || '…'} ✓` : t('editor.interaction.inline-choice.chipText'),
    label: right
      ? t('editor.interaction.inline-choice.chipCorrect', { count, name: name || '…', text: name })
      : t('editor.interaction.inline-choice.chipNone', { count }),
  };
}

// ---- popover ------------------------------------------------------------------------------------

const live = new WeakMap<HTMLElement, RenderContext>();

function build(host: HTMLElement): HTMLElement {
  const root = h('div', 'qe-ix qe-ix-pop');
  const title = h('p', 'qe-ix-title');
  const list = h('ol', 'qe-ix-rows');
  const noPicture = h('p', 'qe-ix-hint', { 'data-ix': 'no-picture' });
  const add = h('button', 'qe-ix-add', { type: 'button', 'data-ix': 'add' });
  const trying = h('div', 'qe-ix-try', { role: 'group' });
  // A visible heading: the part below the settings is trying the question, not setting it; its
  // Submit is the student's (desktop walkthrough 2026-12-25, L5).
  const tryTitle = h('p', 'qe-ix-try-title');
  const select = h('select', 'qe-ix-try-select', { 'data-ix': 'try-select' });
  const check = h('button', 'qe-ix-try-check', { type: 'button', 'data-ix': 'try-check' });
  const fill = h('button', 'qe-ix-try-fill', { type: 'button', 'data-ix': 'try-fill' });
  const status = h('p', 'qe-ix-try-status', { role: 'status' });
  trying.append(tryTitle, select, check, fill, status);
  const done = h('button', 'qe-ix-done', { type: 'button', 'data-ix': 'done' });
  root.append(title, list, noPicture, add, trying, done);
  host.replaceChildren(root);
  const ctx = () => live.get(root);
  const textInputs = () =>
    Array.from(list.querySelectorAll<HTMLInputElement>('input[type="text"]'));
  const focusRow = (id: string) => `[data-id="${CSS.escape(id)}"] input[type="text"]`;

  add.addEventListener('click', () => {
    const c = ctx();
    if (!c) return;
    const last = optionsOf(c.xml).at(-1);
    const { change, id } = addOption(c.xml, c.key, last ? idOf(last) : null);
    c.edit({ ...change, focus: focusRow(id) });
  });
  done.addEventListener('click', () => {
    root.dispatchEvent(new CustomEvent(CLOSE_POPOVER, { bubbles: true }));
  });
  list.addEventListener('input', (e) => {
    const c = ctx();
    const input = e.target;
    if (!c || !(input instanceof HTMLInputElement) || input.type !== 'text') return;
    const id = input.closest<HTMLElement>('li')?.dataset['id'];
    if (id) c.edit({ xml: setOptionText(c.xml, id, input.value) });
  });
  list.addEventListener('change', (e) => {
    const c = ctx();
    const input = e.target;
    if (!c || !(input instanceof HTMLInputElement) || input.type !== 'radio') return;
    const id = input.closest<HTMLElement>('li')?.dataset['id'];
    if (!id) return;
    c.edit({ key: [id], step: true, focus: `[data-id="${CSS.escape(id)}"] input[type="radio"]` });
  });
  list.addEventListener('keydown', (e) => {
    const c = ctx();
    const input = e.target;
    if (!c || !(input instanceof HTMLInputElement) || input.type !== 'text') return;
    const id = input.closest<HTMLElement>('li')?.dataset['id'];
    if (!id) return;
    const inputs = textInputs();
    const at = inputs.indexOf(input);
    if (e.key === 'Enter') {
      e.preventDefault();
      const next = inputs[at + 1];
      if (next) next.focus();
      else {
        const { change, id: fresh } = addOption(c.xml, c.key, id);
        c.edit({ ...change, focus: focusRow(fresh) });
      }
    } else if (e.key === 'Backspace' && input.value === '') {
      const change = removeOption(c.xml, c.key, id);
      if (!change) return;
      e.preventDefault();
      const near = inputs[at - 1] ?? inputs[at + 1];
      const nearId = near?.closest<HTMLElement>('li')?.dataset['id'];
      c.edit({ ...change, ...(nearId ? { focus: focusRow(nearId) } : {}) });
    }
  });
  check.addEventListener('click', () => {
    const c = ctx();
    if (!c) return;
    // The same scoring as the student view of the block kinds: the item's response processing.
    const text = tryLine(
      c.t,
      c.item?.(),
      c.xml.attributes['response-identifier'] ?? '',
      select.value === '' ? [] : [select.value],
    );
    setText(status, text);
    c.announce(text);
  });
  fill.addEventListener('click', () => {
    const c = ctx();
    const first = c?.key[0];
    if (first !== undefined) select.value = first;
  });
  return root;
}

function render(host: HTMLElement, ctx: RenderContext): void {
  const root = host.querySelector<HTMLElement>(':scope > .qe-ix') ?? build(host);
  live.set(root, ctx);
  const { t, xml } = ctx;
  const options = optionsOf(xml);
  const title = root.querySelector<HTMLElement>('.qe-ix-title');
  const list = root.querySelector<HTMLElement>('.qe-ix-rows');
  const add = root.querySelector<HTMLElement>('.qe-ix-add');
  const done = root.querySelector<HTMLElement>('.qe-ix-done');
  const trying = root.querySelector<HTMLElement>('.qe-ix-try');
  const select = root.querySelector<HTMLSelectElement>('.qe-ix-try-select');
  const check = root.querySelector<HTMLElement>('.qe-ix-try-check');
  const fill = root.querySelector<HTMLElement>('.qe-ix-try-fill');
  if (!title || !list || !add || !done || !trying || !select || !check || !fill) return;
  setText(title, t('editor.interaction.inline-choice.popoverLabel'));
  // A choice of a drop-down list is a run of text (ASI 3.0.1 InlineChoiceDType): no picture. No
  // button for it (walkthrough K4); the hint under the list says why.
  const noPicture = root.querySelector<HTMLElement>('.qe-ix-hint[data-ix="no-picture"]');
  if (noPicture) {
    setAttr(noPicture, 'id', `${ctx.uid}-no-picture`);
    setText(noPicture, t('editor.interaction.picture.wordsOnly'));
  }
  syncList(
    list,
    options,
    idOf,
    () => {
      const li = h('li', 'qe-ix-row');
      li.append(
        h('input', 'qe-ix-radio', { type: 'radio' }),
        h('input', 'qe-ix-text', { type: 'text' }),
      );
      return li;
    },
    (li, c, i) => {
      const radio = li.querySelector<HTMLInputElement>('input[type="radio"]');
      const input = li.querySelector<HTMLInputElement>('input[type="text"]');
      if (!radio || !input) return;
      setAttr(radio, 'name', `${ctx.uid}-correct`);
      setAttr(
        radio,
        'aria-label',
        t('editor.interaction.inline-choice.optionCorrect', { n: i + 1 }),
      );
      radio.checked = ctx.key.includes(idOf(c));
      setValue(input, textOf(c));
      setReadOnly(input, !isPlainText(c), t);
      setAttr(input, 'aria-label', t('editor.interaction.inline-choice.optionName', { n: i + 1 }));
      setAttr(input, 'placeholder', t('editor.interaction.inline-choice.optionPlaceholder'));
    },
  );
  setText(add, t('editor.interaction.inline-choice.add'));
  setText(done, t('editor.interaction.done'));
  setAttr(trying, 'aria-label', t('editor.interaction.try.title'));
  const tryTitle = trying.querySelector<HTMLElement>('.qe-ix-try-title');
  if (tryTitle) setText(tryTitle, t('editor.interaction.try.title'));
  setAttr(select, 'aria-label', t('editor.interaction.try.choose'));
  setText(check, t('editor.interaction.try.check'));
  setText(fill, t('editor.interaction.try.fill'));
  const chosen = select.value;
  syncList(
    select,
    options,
    idOf,
    () => h('option', ''),
    (el, c, i) => {
      (el as HTMLOptionElement).value = idOf(c);
      setText(
        el,
        textOf(c).trim() || t('editor.interaction.inline-choice.optionName', { n: i + 1 }),
      );
    },
  );
  if (chosen && options.some((c) => idOf(c) === chosen)) select.value = chosen;
}

export const inlineChoiceKind: InteractionKind = {
  element: 'qti-inline-choice-interaction',
  id: 'inline-choice',
  inline: true,
  create: createDropdown,
  declare,
  summary,
  chip,
  popoverLabel: (t) => t('editor.interaction.inline-choice.popoverLabel'),
  render,
  firstControl: '.qe-ix-text',
};
