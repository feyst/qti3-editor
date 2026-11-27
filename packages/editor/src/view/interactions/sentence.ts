import type { Translate } from '../types';
import { h, setText } from './dom';

/**
 * The sentence with fields (stap 3c, overige.md section 1; ADR 0032 punt 5). One i18n key holds
 * the whole sentence with named placeholders (`{{lowest}}`); the controls are made once per
 * object and put on the placeholders. A translator can reorder them freely.
 *
 * The page engine is plain DOM (no React), so this is the DOM counterpart of i18next `Trans`:
 * the sentence is resolved with a marker for every placeholder and split on the markers.
 *
 * Rules (section 1.1): one key per whole sentence; a sentence that changes shape is another key;
 * at most six fields; every field has its own `aria-label`; a locale may give an empty value for a
 * key, then the same fields appear as a labelled list in the order of the placeholders.
 */

export const MAX_FIELDS = 6;

const OPEN = '';
const CLOSE = '';
const MARK = new RegExp(`${OPEN}([A-Za-z0-9_]+)${CLOSE}`, 'g');

/** A fixed word that shows a value (answer name, outcome): a placeholder without a field. */
export interface FixedText {
  text: string;
  /** Name in the fallback list. */
  label: string;
}

export type SentencePart = HTMLElement | FixedText;

const isFixed = (p: SentencePart): p is FixedText => !(p instanceof HTMLElement);

/** Every sentence key and its placeholders; the sentence test walks this table. */
export const SENTENCES = new Map<string, { fields: string[]; fixed: string[] }>();

/** Declares a sentence key: `fields` are controls, `fixed` are plain text placeholders. */
export function defineSentence(key: string, fields: string[], fixed: string[] = []): string {
  SENTENCES.set(key, { fields, fixed });
  return key;
}

/** Resolves a sentence with a marker for every placeholder (also used by the tests). */
export function resolveSentence(
  t: Translate,
  key: string,
  params: Record<string, string | number>,
  names: readonly string[],
): string {
  const marks: Record<string, string> = {};
  for (const n of names) marks[n] = `${OPEN}${n}${CLOSE}`;
  const out = t(key, { ...params, ...marks });
  return out === key ? '' : out;
}

export interface SentenceOptions {
  t: Translate;
  key: string;
  /** Values that are not placeholders of a field (counts for plural forms and so on). */
  params?: Record<string, string | number>;
  /** Accessible name of the group: "What happens, as a sentence with fields". */
  groupLabel: string;
  /** Placeholder name -> its control or fixed text. Controls must be the same elements every call. */
  parts: Record<string, SentencePart>;
}

const DEFAULT_PARAMS: Record<string, string | number> = {};

/**
 * Draws the sentence in `host`. The control elements are reused: while the shape of the sentence
 * stays the same only fixed texts change, so the focus never leaves a field being typed in.
 */
export function renderSentence(host: HTMLElement, options: SentenceOptions): void {
  const { t, key, parts, groupLabel } = options;
  const names = Object.keys(parts);
  const resolved = resolveSentence(t, key, options.params ?? DEFAULT_PARAMS, names);
  const found = [...resolved.matchAll(MARK)].map((m) => m[1] ?? '');
  const complete = resolved !== '' && names.every((n) => found.includes(n));
  const mode = complete ? 'sentence' : 'list';
  const signature = `${mode}|${complete ? resolved : names.join(',')}|${key}`;
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', groupLabel);
  host.classList.add('qe-ix-sentence');
  host.dataset['sentenceKey'] = key;
  host.dataset['mode'] = mode;
  const fixedSpans = (): Map<string, HTMLElement> =>
    new Map(
      [...host.querySelectorAll<HTMLElement>('[data-ph]')].map((el) => [
        el.dataset['ph'] ?? '',
        el,
      ]),
    );
  if (host.dataset['signature'] === signature) {
    for (const [name, span] of fixedSpans()) {
      const part = parts[name];
      if (part && isFixed(part)) setText(span, part.text);
    }
    return;
  }
  host.dataset['signature'] = signature;
  const nodes: Node[] = [];
  const fixedNode = (name: string, part: FixedText): HTMLElement => {
    const span = h('span', 'qe-ix-fixed', { 'data-ph': name });
    span.textContent = part.text;
    return span;
  };
  if (complete) {
    let last = 0;
    for (const m of resolved.matchAll(MARK)) {
      const at = m.index;
      if (at > last) nodes.push(document.createTextNode(resolved.slice(last, at)));
      const part = parts[m[1] ?? ''];
      if (part) nodes.push(isFixed(part) ? fixedNode(m[1] ?? '', part) : part);
      last = at + m[0].length;
    }
    if (last < resolved.length) nodes.push(document.createTextNode(resolved.slice(last)));
  } else {
    const list = h('dl', 'qe-ix-fieldlist');
    for (const [name, part] of Object.entries(parts)) {
      const row = h('div', 'qe-ix-fieldrow');
      const label = h('dt', '');
      const value = h('dd', '');
      if (isFixed(part)) {
        label.textContent = part.label;
        value.append(fixedNode(name, part));
      } else {
        label.textContent = part.getAttribute('aria-label') ?? name;
        value.append(part);
      }
      row.append(label, value);
      list.append(row);
    }
    nodes.push(list);
  }
  // Moving the field that has the focus drops it; give it back (Tab order must not break).
  const active = document.activeElement;
  host.replaceChildren(...nodes);
  if (active instanceof HTMLElement && host.contains(active) && document.activeElement !== active)
    active.focus();
}

// ---- field makers -------------------------------------------------------------------------------

const fields = new WeakMap<HTMLElement, Map<string, HTMLElement>>();

/** The control `name` of the sentence in `host`, made once with `make` and then reused. */
export function sentenceField<T extends HTMLElement>(
  host: HTMLElement,
  name: string,
  make: () => T,
): T {
  let map = fields.get(host);
  if (!map) {
    map = new Map();
    fields.set(host, map);
  }
  let el = map.get(name);
  if (!el) {
    el = make();
    el.dataset['field'] = name;
    map.set(name, el);
  }
  return el as T;
}

export interface InputSpec {
  /** `data-ix` value (stable, used by tests) and the placeholder name. */
  name: string;
  kind: 'text' | 'number';
  /** Step of a number field (`0.5`); only for numbers. */
  step?: string;
  min?: string;
  /** Called on `change` (leaving the field or Enter). Return false to refuse (aria-invalid). */
  commit(value: string): boolean | undefined;
}

/** A text or number field of a sentence: applies on `change`; refused values get `aria-invalid`. */
export function makeInput(spec: InputSpec): HTMLInputElement {
  const input = h('input', 'qe-ix-sentence-input', {
    type: spec.kind === 'number' ? 'number' : 'text',
    'data-ix': spec.name,
  });
  if (spec.step) input.step = spec.step;
  if (spec.min) input.min = spec.min;
  input.addEventListener('change', () => {
    const ok = spec.commit(input.value);
    if (ok === false) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  return input;
}

/** A choice field of a sentence. `select` never moves the focus. */
export function makeSelect(name: string, commit: (value: string) => void): HTMLSelectElement {
  const select = h('select', 'qe-ix-sentence-select', { 'data-ix': name });
  select.addEventListener('change', () => {
    commit(select.value);
  });
  return select;
}

/** Fills a select with options (reusing the elements) and sets its value. */
export function setOptions(
  select: HTMLSelectElement,
  options: readonly { value: string; label: string; disabled?: boolean }[],
  value: string,
): void {
  const have = [...select.options];
  options.forEach((o, i) => {
    let opt = have[i];
    if (!opt) {
      opt = document.createElement('option');
      select.append(opt);
    }
    if (opt.value !== o.value) opt.value = o.value;
    if (opt.textContent !== o.label) opt.textContent = o.label;
    opt.disabled = o.disabled === true;
  });
  for (const extra of have.slice(options.length)) extra.remove();
  if (select.value !== value) select.value = value;
}
