import {
  createElement,
  type QtiChild,
  type XmlElement,
  type XmlNode,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import type { Translate } from '../types';
import { tryLine } from './tryScore';
import { h, setAttr, setText, setValue, syncList } from './dom';
import type { Binding, InteractionKind, RenderContext } from './kind';
import { elementsOf, sameList, textOf, withAttr } from './model';
import { CLOSE_POPOVER } from './popover';

/**
 * Text entry, "Answer box in the text" (`qti-text-entry-interaction`, interacties.md 2.8,
 * ADR 0020 section 3).
 *
 * Representation. The object has the key `[first accepted answer]` (the single correct response)
 * and editor state `{ answers, ignoreCase, baseType }`. The state is read from the declaration
 * when the item opens (`readState`: the keys of its `qti-mapping`, whether every entry ignores
 * case, the base type) and written back by `syncDeclaration` only when it differs from what the
 * declaration says, so a mapping from an official item (other mapped values, bounds) stays as it
 * is until the author changes the answers. A mapping is written for string answers when there
 * is more than one answer or Ignore capitals is on (new boxes start with it on) (default-value 0, one entry per answer with
 * an explicit `case-sensitive`, mapped-value 1); never for integer and float (MAP-01).
 */

export type BaseType = 'string' | 'integer' | 'float';
const BASE_TYPES: readonly string[] = ['string', 'integer', 'float'];

type EntryState = {
  answers: string[];
  ignoreCase: boolean;
  baseType: BaseType;
  /** The mapping has its own scores or bounds (an imported item); they are kept, never reset. */
  custom?: boolean;
};

const declarationOf = (root: XmlElement, id: string | undefined) =>
  elementsOf(root, 'qti-response-declaration').find((d) => d.attributes['identifier'] === id);

/** The accepted answers a declaration says: its mapping keys, else the correct response. */
export function readEntryState(decl: XmlElement): EntryState | null {
  const base = decl.attributes['base-type'];
  if (!base || !BASE_TYPES.includes(base)) return null;
  const mapping = elementsOf(decl, 'qti-mapping')[0];
  const entries = mapping ? elementsOf(mapping, 'qti-map-entry') : [];
  const correct = elementsOf(decl, 'qti-correct-response')[0];
  const first = correct
    ? elementsOf(correct, 'qti-value').map((v) => textOf(v).trim())[0]
    : undefined;
  const answers =
    entries.length > 0
      ? entries.map((e) => e.attributes['map-key'] ?? '')
      : first !== undefined
        ? [first]
        : [];
  const custom =
    mapping !== undefined &&
    (entries.some((e) => (e.attributes['mapped-value'] ?? '1') !== '1') ||
      mapping.attributes['lower-bound'] !== undefined ||
      mapping.attributes['upper-bound'] !== undefined ||
      (mapping.attributes['default-value'] ?? '0') !== '0');
  return {
    answers,
    // Without any answer the file cannot say it: then it is as on every new answer box (web M3).
    ignoreCase:
      mapping === undefined && first === undefined
        ? true
        : entries.length > 0 &&
          entries.every((e) => parseXsBoolean(e.attributes['case-sensitive']) === false),
    baseType: base as BaseType,
    custom,
  };
}

const entryState = (state: Readonly<Record<string, unknown>>): Partial<EntryState> => state;

export function createAnswerBox(responseIdentifier: string): { xml: XmlElement; key: string[] } {
  return {
    xml: createElement('qti-text-entry-interaction', {
      'response-identifier': responseIdentifier,
      'expected-length': '10',
    }),
    key: [],
  };
}

/** An answer box made from a word: it is the first accepted answer; the length is word + 2, at least 5. */
export function answerBoxFromWord(responseIdentifier: string, word: string) {
  const { xml } = createAnswerBox(responseIdentifier);
  return {
    xml: withAttr(xml, 'expected-length', String(Math.max(5, word.length + 2))),
    key: [word],
    state: { answers: [word], ignoreCase: true, baseType: 'string' as BaseType },
  };
}

/** The accepted answers of an object (the state, else the key). */
export const answersOf = (
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
): string[] => entryState(state).answers ?? [...key];

// ---- declaration --------------------------------------------------------------------------------

const declare = (
  _xml: XmlElement,
  _key: readonly string[],
  state?: Readonly<Record<string, unknown>>,
): Binding => ({ baseType: entryState(state ?? {}).baseType ?? 'string', cardinality: 'single' });

function syncDeclaration(
  decl: XmlElement,
  _xml: XmlElement,
  _key: readonly string[],
  state: Readonly<Record<string, unknown>>,
): XmlElement {
  const s = entryState(state);
  let next = decl;
  if (s.baseType && decl.attributes['base-type'] !== s.baseType) {
    next = { ...next, attributes: { ...next.attributes, 'base-type': s.baseType } };
  }
  if (!s.answers) return next;
  const answers = s.answers.filter((a) => a !== '');
  const ignoreCase = s.ignoreCase === true;
  const baseType = s.baseType ?? (next.attributes['base-type'] as BaseType | undefined) ?? 'string';
  const wantMapping =
    baseType === 'string' && answers.length > 0 && (answers.length > 1 || ignoreCase);
  const current = readEntryState(decl);
  const hasMapping = elementsOf(decl, 'qti-mapping').length > 0;
  // Unchanged against what the declaration says (an official item's mapping stays as it is).
  const same =
    current !== null &&
    sameList(
      answers,
      current.answers.filter((a) => a !== ''),
    ) &&
    ignoreCase === current.ignoreCase &&
    !(baseType !== 'string' && hasMapping);
  if (same) return next;
  const existing = elementsOf(decl, 'qti-mapping')[0];
  const rest = next.children.filter((c) => !(c.kind === 'element' && c.name === 'qti-mapping'));
  // Scores and bounds the item already has are kept: only the answer list and, when the author
  // toggled it, Ignore capitals change. A new answer gets the default (mapped-value 1).
  const custom = current?.custom === true;
  const toggled = current !== null && ignoreCase !== current.ignoreCase;
  if (custom && baseType !== 'string') return next;
  if (wantMapping || custom) {
    const previous = existing ? elementsOf(existing, 'qti-map-entry') : [];
    const mapping = createElement(
      'qti-mapping',
      existing ? { ...existing.attributes } : { 'default-value': '0' },
      answers.map((a) => {
        const prev = previous.find((e) => e.attributes['map-key'] === a);
        if (prev)
          return toggled ? withAttr(prev, 'case-sensitive', ignoreCase ? 'false' : 'true') : prev;
        return createElement('qti-map-entry', {
          'map-key': a,
          'mapped-value': '1',
          'case-sensitive': ignoreCase ? 'false' : 'true',
        });
      }) as QtiChild<'qti-mapping'>[],
    );
    const at = rest.findLastIndex(
      (c) =>
        c.kind === 'element' &&
        (c.name === 'qti-correct-response' || c.name === 'qti-default-value'),
    );
    const out: XmlNode[] = [...rest];
    out.splice(at + 1, 0, mapping as XmlNode);
    next = { ...next, children: out };
  } else {
    next = { ...next, children: rest };
  }
  return next;
}

// ---- chip and summary ---------------------------------------------------------------------------

function chip(
  t: Translate,
  _xml: XmlElement,
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
) {
  const answers = answersOf(key, state).filter((a) => a !== '');
  const first = answers[0];
  if (first === undefined) {
    return {
      text: t('editor.interaction.text-entry.chipText'),
      label: t('editor.interaction.text-entry.chipNone'),
    };
  }
  const more = answers.length - 1;
  return {
    text: `${first}${more > 0 ? ` +${String(more)}` : ''} ✓`,
    label: t('editor.interaction.text-entry.chipLabel', {
      text: `${first}${more > 0 ? ` +${String(more)}` : ''}`,
      answers: answers.join(', '),
    }),
  };
}

function summary(
  t: Translate,
  _xml: XmlElement,
  key: readonly string[],
  state?: Readonly<Record<string, unknown>>,
) {
  const answers = answersOf(key, state ?? {}).filter((a) => a !== '');
  return t('editor.interaction.text-entry.summary', { count: answers.length });
}

// ---- popover ------------------------------------------------------------------------------------

const live = new WeakMap<HTMLElement, RenderContext>();
function build(host: HTMLElement): HTMLElement {
  const root = h('div', 'qe-ix qe-ix-pop');
  const title = h('p', 'qe-ix-title');
  const list = h('ol', 'qe-ix-rows');
  const add = h('button', 'qe-ix-add', { type: 'button', 'data-ix': 'add' });
  const caseLabel = h('label', 'qe-ix-check');
  const caseBox = h('input', 'qe-ix-ignorecase', { type: 'checkbox', 'data-ix': 'ignorecase' });
  const caseText = h('span', '');
  caseLabel.append(caseBox, caseText);
  const typeLabel = h('label', 'qe-ix-field');
  const typeText = h('span', '');
  const typeSelect = h('select', 'qe-ix-type', { 'data-ix': 'type' });
  typeLabel.append(typeText, typeSelect);
  const hint = h('p', 'qe-ix-hint');
  const trying = h('div', 'qe-ix-try', { role: 'group' });
  // A visible heading: the part below the settings is trying the question, not setting it; its
  // Submit is the student's (desktop walkthrough 2026-12-25, L5).
  const tryTitle = h('p', 'qe-ix-try-title');
  const tryInput = h('input', 'qe-ix-try-input', { type: 'text', 'data-ix': 'try-input' });
  // A visible label, not only an accessible name (user test #13, WCAG 3.3.2).
  const tryLabel = h('label', 'qe-ix-try-label');
  const tryText = h('span', 'qe-ix-try-text');
  tryLabel.append(tryText, tryInput);
  const check = h('button', 'qe-ix-try-check', { type: 'button', 'data-ix': 'try-check' });
  const fill = h('button', 'qe-ix-try-fill', { type: 'button', 'data-ix': 'try-fill' });
  const status = h('p', 'qe-ix-try-status', { role: 'status' });
  trying.append(tryTitle, tryLabel, check, fill, status);
  const more = h('button', 'qe-ix-more', { type: 'button', 'data-ix': 'more' });
  const done = h('button', 'qe-ix-done', { type: 'button', 'data-ix': 'done' });
  root.append(title, list, add, caseLabel, typeLabel, hint, trying, more, done);
  host.replaceChildren(root);
  const ctx = () => live.get(root);
  const inputs = () => Array.from(list.querySelectorAll<HTMLInputElement>('input'));
  const focusRow = (i: number) => `[data-id="a${String(i)}"] input`;
  const write = (c: RenderContext, answers: string[], step = false, focus?: string) => {
    c.edit({
      state: { answers },
      key: answers[0] ? [answers[0]] : [],
      ...(step ? { step: true } : {}),
      ...(focus ? { focus } : {}),
    });
  };
  const current = (c: RenderContext) => {
    const a = answersOf(c.key, c.state);
    return a.length > 0 ? a : [''];
  };

  add.addEventListener('click', () => {
    const c = ctx();
    if (!c) return;
    const answers = [...current(c), ''];
    write(c, answers, true, focusRow(answers.length - 1));
  });
  list.addEventListener('input', (e) => {
    const c = ctx();
    const input = e.target;
    if (!c || !(input instanceof HTMLInputElement)) return;
    const i = inputs().indexOf(input);
    const answers = current(c);
    answers[i] = input.value;
    write(c, answers);
  });
  list.addEventListener('keydown', (e) => {
    const c = ctx();
    const input = e.target;
    if (!c || !(input instanceof HTMLInputElement)) return;
    const all = inputs();
    const i = all.indexOf(input);
    if (e.key === 'Enter') {
      e.preventDefault();
      if (all[i + 1]) all[i + 1]?.focus();
      else {
        const answers = [...current(c), ''];
        write(c, answers, true, focusRow(answers.length - 1));
      }
    } else if (e.key === 'Backspace' && input.value === '' && all.length > 1) {
      e.preventDefault();
      const answers = current(c);
      answers.splice(i, 1);
      write(c, answers, true, focusRow(Math.max(0, i - 1)));
    }
  });
  caseBox.addEventListener('change', () => {
    const c = ctx();
    if (c) c.edit({ state: { ignoreCase: caseBox.checked }, step: true });
  });
  typeSelect.addEventListener('change', () => {
    const c = ctx();
    if (!c) return;
    // Numbers have no mapping (MAP-01): scores the item already has would be lost.
    if (entryState(c.state).custom === true && typeSelect.value !== 'string') {
      typeSelect.value = entryState(c.state).baseType ?? 'string';
      c.announce(c.t('editor.interaction.text-entry.scoresKept'));
      return;
    }
    c.edit({ state: { baseType: typeSelect.value }, step: true });
  });
  const result = (c: RenderContext) => {
    const text = tryLine(
      c.t,
      c.item?.(),
      c.xml.attributes['response-identifier'] ?? '',
      tryInput.value === '' ? [] : [tryInput.value],
    );
    setText(status, text);
    c.announce(text);
  };
  check.addEventListener('click', () => {
    const c = ctx();
    if (c) result(c);
  });
  fill.addEventListener('click', () => {
    const c = ctx();
    if (c) tryInput.value = current(c)[0] ?? '';
  });
  more.addEventListener('click', () => {
    const c = ctx();
    if (c) c.openMenu(more);
  });
  done.addEventListener('click', () => {
    root.dispatchEvent(new CustomEvent(CLOSE_POPOVER, { bubbles: true }));
  });
  return root;
}

function render(host: HTMLElement, ctx: RenderContext): void {
  const root = host.querySelector<HTMLElement>(':scope > .qe-ix') ?? build(host);
  live.set(root, ctx);
  const { t } = ctx;
  const q = (sel: string) => root.querySelector<HTMLElement>(sel);
  const qi = (sel: string) => root.querySelector<HTMLInputElement>(sel);
  const title = q('.qe-ix-title');
  const list = q('.qe-ix-rows');
  const add = q('.qe-ix-add');
  const caseBox = qi('.qe-ix-ignorecase');
  const typeSelect = q('.qe-ix-type') as HTMLSelectElement | null;
  const hint = q('.qe-ix-hint');
  const trying = q('.qe-ix-try');
  const tryInput = qi('.qe-ix-try-input');
  const check = q('.qe-ix-try-check');
  const fill = q('.qe-ix-try-fill');
  const more = q('.qe-ix-more');
  const done = q('.qe-ix-done');
  const caseText = caseBox?.nextElementSibling;
  const typeText = typeSelect?.previousElementSibling;
  const tryText = q('.qe-ix-try-text');
  if (
    !title ||
    !list ||
    !add ||
    !caseBox ||
    !typeSelect ||
    !hint ||
    !trying ||
    !tryInput ||
    !check ||
    !fill ||
    !more ||
    !done ||
    !caseText ||
    !typeText ||
    !tryText
  )
    return;
  const s = entryState(ctx.state);
  const answers = answersOf(ctx.key, ctx.state);
  const rows = answers.length > 0 ? answers : [''];
  setText(title, t('editor.interaction.text-entry.popoverLabel'));
  syncList(
    list,
    rows.map((value, i) => ({ value, i })),
    (r) => `a${String(r.i)}`,
    () => {
      const li = h('li', 'qe-ix-row');
      li.append(h('input', 'qe-ix-text', { type: 'text' }));
      return li;
    },
    (li, r) => {
      const input = li.querySelector<HTMLInputElement>('input');
      if (!input) return;
      setValue(input, r.value);
      setAttr(
        input,
        'aria-label',
        r.i === 0
          ? t('editor.interaction.text-entry.correctAnswer')
          : t('editor.interaction.text-entry.acceptedAnswer', { n: r.i + 1 }),
      );
    },
  );
  setText(add, t('editor.interaction.text-entry.another'));
  caseBox.checked = s.ignoreCase === true;
  setText(caseText, t('editor.interaction.text-entry.ignoreCapitals'));
  setText(typeText, t('editor.interaction.text-entry.answerIs'));
  syncList(
    typeSelect,
    BASE_TYPES.map((b) => ({ b })),
    (o) => o.b,
    () => h('option', ''),
    (el, o) => {
      (el as HTMLOptionElement).value = o.b;
      setText(el, t(`editor.interaction.text-entry.type.${o.b}`));
    },
  );
  typeSelect.value = s.baseType ?? 'string';
  const multiple = rows.filter((a) => a !== '').length > 1;
  const custom = s.custom === true;
  hint.hidden = !multiple && !custom;
  setText(
    hint,
    custom
      ? t('editor.interaction.text-entry.customScores')
      : multiple
        ? t('editor.interaction.text-entry.moreHint')
        : '',
  );
  setAttr(trying, 'aria-label', t('editor.interaction.try.title'));
  const tryTitle = trying.querySelector<HTMLElement>('.qe-ix-try-title');
  if (tryTitle) setText(tryTitle, t('editor.interaction.try.title'));
  setText(tryText, t('editor.interaction.try.typeAnswer'));
  setText(check, t('editor.interaction.try.check'));
  const extra = rows.filter((a) => a !== '').length - 1;
  setText(
    fill,
    extra > 0
      ? t('editor.interaction.try.fillMore', { count: extra })
      : t('editor.interaction.try.fill'),
  );
  setText(more, t('editor.interaction.text-entry.moreSettings'));
  setText(done, t('editor.interaction.done'));
}

export const textEntryKind: InteractionKind = {
  element: 'qti-text-entry-interaction',
  id: 'text-entry',
  inline: true,
  create: createAnswerBox,
  declare,
  summary: (t, xml, key) => summary(t, xml, key),
  readState(root, xml) {
    const decl = declarationOf(root, xml.attributes['response-identifier']);
    return decl ? readEntryState(decl) : null;
  },
  syncDeclaration,
  chip,
  popoverLabel: (t) => t('editor.interaction.text-entry.popoverLabel'),
  render,
  firstControl: '.qe-ix-text',
};

/**
 * A free identifier for "Also keep raw text in": `STRING`, `STRING_2`, ...; never the response
 * identifier of the interaction (STRID-01) and never one the item uses for a variable.
 */
export function freeStringIdentifier(item: XmlElement, interaction: XmlElement): string {
  const taken = new Set<string>([interaction.attributes['response-identifier'] ?? '']);
  for (const name of [
    'qti-response-declaration',
    'qti-outcome-declaration',
    'qti-template-declaration',
    'qti-context-declaration',
  ])
    for (const d of elementsOf(item, name)) taken.add(d.attributes['identifier'] ?? '');
  if (!taken.has('STRING')) return 'STRING';
  for (let n = 2; ; n += 1) if (!taken.has(`STRING_${String(n)}`)) return `STRING_${String(n)}`;
}
