import { inlineKey } from './inlineKey';
import { createElement, type QtiChild, type XmlElement } from '@qti3-editor/qti-model';
import type { Translate } from '../types';
import { quoted } from '../quoted';
import { isRowEditable, rowPicture, withRowText } from './answerPicture';
import { patchPictureControls, pictureClick, pictureControls } from './answerPictureRow';
import { h, setAttr, setText, setValue, syncList, setReadOnly } from './dom';
import type { EditChange, RenderContext } from './kind';
import {
  elementsOf,
  freeIdentifier,
  isPlainText,
  letter,
  mapChildren,
  textOf,
  withAttr,
  withChildren,
  withText,
} from './model';

/**
 * What Match (`qti-match-interaction`) and Associate (`qti-associate-interaction`) share
 * (interacties.md 2.3, 2.4; ADR 0020 section 2; ADR 0026 section 1): the lists of items, the grid
 * of correct pairs and the operations on both. Operations are pure and return an {@link EditChange};
 * the rows on the page and the Properties panel call the same ones.
 *
 * The key is a list of `"a b"` values. Match: a is a left item and b a right item (directed).
 * Associate: a comes before b in the list (undirected).
 */

const ITEM = 'qti-simple-associable-choice';
export const SET = 'qti-simple-match-set';

export const isMatch = (xml: XmlElement): boolean => xml.name === 'qti-match-interaction';
const idOf = (c: XmlElement): string => c.attributes['identifier'] ?? '';

/** The element(s) that hold the items: the two match sets, or the interaction itself. */
export const setsOf = (xml: XmlElement): XmlElement[] =>
  isMatch(xml) ? elementsOf(xml, SET) : [xml];
export const itemsOf = (xml: XmlElement, set: number): XmlElement[] => {
  const holder = setsOf(xml)[set];
  return holder ? elementsOf(holder, ITEM) : [];
};
export const allItems = (xml: XmlElement): XmlElement[] =>
  setsOf(xml).flatMap((s) => elementsOf(s, ITEM));
const setIndexOf = (xml: XmlElement, id: string): number =>
  setsOf(xml).findIndex((s) => elementsOf(s, ITEM).some((c) => idOf(c) === id));

const num = (v: string | undefined, fallback: number): number => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isNaN(n) ? fallback : n;
};

/** `max-associations`; the spec default is 1, `0` is any number. */
export const maxAssociations = (xml: XmlElement): number =>
  num(xml.attributes['max-associations'], 1);

/** What `max-associations` follows (ADR 0020 section 2, ADR 0026 section 1). */
export function derivedMax(xml: XmlElement): number {
  return isMatch(xml)
    ? Math.max(1, itemsOf(xml, 0).length)
    : Math.max(1, Math.floor(itemsOf(xml, 0).length / 2));
}

/** `auto` while the maximum is what it would be by itself; `author` once the author set it. */
export function maxSource(
  xml: XmlElement,
  state: Readonly<Record<string, unknown>>,
): 'auto' | 'author' {
  if (state['maxSource'] === 'auto' || state['maxSource'] === 'author') return state['maxSource'];
  return maxAssociations(xml) === derivedMax(xml) ? 'auto' : 'author';
}

// ---- key --------------------------------------------------------------------------------------

export const splitPair = (v: string): [string, string] | null => {
  const [a, b, ...rest] = v.trim().split(/\s+/);
  return a && b && rest.length === 0 ? [a, b] : null;
};

/** Pairs that still refer to items, in the order of the items (associate: a before b). */
export function normalizeKey(xml: XmlElement, key: readonly string[]): string[] {
  const order = allItems(xml).map(idOf);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of key) {
    const pair = splitPair(value);
    if (!pair) continue;
    let [a, b] = pair;
    if (!order.includes(a) || !order.includes(b)) continue;
    if (isMatch(xml)) {
      if (setIndexOf(xml, a) !== 0 || setIndexOf(xml, b) !== 1) continue;
    } else if (order.indexOf(a) > order.indexOf(b)) [a, b] = [b, a];
    const v = `${a} ${b}`;
    if (!seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

// ---- operations -------------------------------------------------------------------------------

/** Brings key and `max-associations` in step after any change (max follows while `auto`). */
function finish(
  before: XmlElement,
  state: Readonly<Record<string, unknown>>,
  xml: XmlElement,
  key: readonly string[],
  extra: Partial<EditChange> = {},
): EditChange {
  const follow = maxSource(before, state) === 'auto';
  const next = follow ? withAttr(xml, 'max-associations', String(derivedMax(xml))) : xml;
  return { xml: next, key: normalizeKey(next, key), step: true, ...extra };
}

function mapSet(xml: XmlElement, set: number, fn: (holder: XmlElement) => XmlElement): XmlElement {
  return isMatch(xml) ? mapChildren(xml, (c, i) => (i === set ? fn(c) : c), SET) : fn(xml);
}

const mapItems = (
  holder: XmlElement,
  fn: (item: XmlElement, index: number) => XmlElement | null,
): XmlElement => mapChildren(holder, fn, ITEM);

const itemPrefix = (xml: XmlElement, set: number): string =>
  isMatch(xml) ? (set === 0 ? 'Left' : 'Right') : 'Item';

export function setItemText(xml: XmlElement, id: string, value: string): XmlElement {
  const edit = (holder: XmlElement) =>
    mapItems(holder, (c) => (idOf(c) === id && isRowEditable(c) ? withRowText(c, value) : c));
  return isMatch(xml) ? mapChildren(xml, edit, SET) : edit(xml);
}

export function addItem(
  xml: XmlElement,
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
  set: number,
  afterId: string | null,
): { change: EditChange; id: string } {
  const taken = new Set(allItems(xml).map(idOf));
  const id = freeIdentifier(itemPrefix(xml, set), taken);
  const fresh = createElement(
    ITEM,
    { identifier: id, 'match-max': isMatch(xml) && set === 1 ? '0' : '1' },
    [],
  );
  const next = mapSet(xml, set, (holder) => {
    const out: XmlElement['children'] = [];
    let placed = false;
    for (const c of holder.children) {
      out.push(c);
      if (c.kind === 'element' && c.name === ITEM && idOf(c) === afterId) {
        out.push(fresh);
        placed = true;
      }
    }
    if (!placed) {
      // After the last item, before anything that is not an item (associate: after the prompt).
      const last = out.map((c) => c.kind === 'element' && c.name === ITEM).lastIndexOf(true);
      out.splice(last + 1 || out.length, 0, fresh);
    }
    return withChildren(holder, out);
  });
  return { change: finish(xml, state, next, key), id };
}

export function removeItem(
  xml: XmlElement,
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
  id: string,
): EditChange | null {
  const set = setIndexOf(xml, id);
  if (set < 0) return null;
  const minimum = isMatch(xml) ? 1 : 2;
  if (itemsOf(xml, set).length <= minimum) return null;
  const next = mapSet(xml, set, (holder) => mapItems(holder, (c) => (idOf(c) === id ? null : c)));
  return finish(xml, state, next, key);
}

export function moveItem(
  xml: XmlElement,
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
  id: string,
  direction: -1 | 1,
): EditChange | null {
  const set = setIndexOf(xml, id);
  const rows = itemsOf(xml, set);
  const from = rows.findIndex((c) => idOf(c) === id);
  const to = from + direction;
  if (set < 0 || from < 0 || to < 0 || to >= rows.length) return null;
  const order = [...rows];
  const moved = order.splice(from, 1)[0];
  if (!moved) return null;
  order.splice(to, 0, moved);
  const next = mapSet(xml, set, (holder) => mapItems(holder, (_c, i) => order[i] ?? null));
  return finish(xml, state, next, key);
}

export interface PairResult {
  change: EditChange;
  on: boolean;
  /** Items whose `match-max` went up so the pair fits (MINMAX-03). */
  raised: { id: string; count: number }[];
  /** More pairs than `max-associations` allows (a warning, never a refusal). */
  overMax: number | null;
}

/** Toggles the pair a-b. `match-max` goes up with the key; `max-associations` is never forced. */
export function togglePair(
  xml: XmlElement,
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
  a: string,
  b: string,
): PairResult {
  const wanted = normalizeKey(xml, [`${a} ${b}`])[0];
  const has = wanted !== undefined && key.includes(wanted);
  const nextKey = !wanted ? [...key] : has ? key.filter((k) => k !== wanted) : [...key, wanted];
  let next = xml;
  const raised: PairResult['raised'] = [];
  if (!has && wanted) {
    for (const id of new Set([a, b])) {
      const count = nextKey.filter((v) => splitPair(v)?.includes(id)).length;
      const item = allItems(next).find((c) => idOf(c) === id);
      const max = num(item?.attributes['match-max'], 1);
      if (max > 0 && count > max) {
        next = setItemAttr(next, id, 'match-max', String(count));
        raised.push({ id, count });
      }
    }
  }
  const pairs = normalizeKey(next, nextKey);
  const max = maxAssociations(next);
  return {
    change: finish(xml, state, next, pairs),
    on: !has,
    raised,
    overMax: max !== 0 && pairs.length > max ? max : null,
  };
}

export function setItemAttr(
  xml: XmlElement,
  id: string,
  name: string,
  value: string | null,
): XmlElement {
  const edit = (holder: XmlElement) =>
    mapItems(holder, (c) => (idOf(c) === id ? withAttr(c, name, value) : c));
  return isMatch(xml) ? mapChildren(xml, edit, SET) : edit(xml);
}

/** "Each left item matches one right item / can match several" (and the right side): all items of a set. */
export function setSetMatchMax(xml: XmlElement, set: number, value: number): XmlElement {
  return mapSet(xml, set, (holder) =>
    mapItems(holder, (c) => withAttr(c, 'match-max', String(value))),
  );
}

/** The author sets the maximum number of pairs: the page stops following the items. */
export function setMaxAssociations(
  xml: XmlElement,
  key: readonly string[],
  value: number,
): EditChange {
  return {
    xml: withAttr(xml, 'max-associations', String(value)),
    key: [...key],
    state: { maxSource: 'author' },
    step: true,
  };
}

/** "Follow the items again". */
export function followItems(xml: XmlElement, key: readonly string[]): EditChange {
  return {
    xml: withAttr(xml, 'max-associations', String(derivedMax(xml))),
    key: [...key],
    state: { maxSource: 'auto' },
    step: true,
  };
}

export function setMinAssociations(xml: XmlElement, value: number): XmlElement {
  return withAttr(xml, 'min-associations', value > 0 ? String(value) : null);
}

export const setShuffle = (xml: XmlElement, on: boolean): XmlElement =>
  withAttr(xml, 'shuffle', on ? 'true' : 'false');

const TABULAR = 'qti-match-tabular';
export const isTabular = (xml: XmlElement): boolean =>
  (xml.attributes['class'] ?? '').split(/\s+/).includes(TABULAR);
export function setTabular(xml: XmlElement, on: boolean): XmlElement {
  const rest = (xml.attributes['class'] ?? '').split(/\s+/).filter((c) => c && c !== TABULAR);
  const classes = on ? [...rest, TABULAR] : rest;
  return withAttr(xml, 'class', classes.length > 0 ? classes.join(' ') : null);
}

export function setPrompt(xml: XmlElement, value: string): XmlElement {
  const prompt = elementsOf(xml, 'qti-prompt')[0];
  if (prompt)
    return isPlainText(prompt) ? mapChildren(xml, (c) => withText(c, value), 'qti-prompt') : xml;
  if (value === '') return xml;
  return withChildren(xml, [withText(createElement('qti-prompt', {}, []), value), ...xml.children]);
}

// ---- creating ---------------------------------------------------------------------------------

const item = (id: string, max: number): XmlElement =>
  createElement(ITEM, { identifier: id, 'match-max': String(max) }, []);

export function createMatch(responseIdentifier: string): XmlElement {
  const left = ['A', 'B'].map((l) => item(`Left${l}`, 1));
  const right = ['A', 'B', 'C'].map((l) => item(`Right${l}`, 0));
  const set = (items: XmlElement[]) => createElement(SET, {}, items as QtiChild<typeof SET>[]);
  return createElement(
    'qti-match-interaction',
    {
      'response-identifier': responseIdentifier,
      shuffle: 'false',
      'max-associations': String(left.length),
    },
    [
      createElement('qti-prompt', {}, []),
      set(left),
      set(right),
    ] as QtiChild<'qti-match-interaction'>[],
  );
}

export function createAssociate(responseIdentifier: string): XmlElement {
  const items = ['A', 'B', 'C', 'D'].map((l) => item(`Item${l}`, 1));
  return createElement(
    'qti-associate-interaction',
    {
      'response-identifier': responseIdentifier,
      shuffle: 'false',
      'max-associations': String(Math.floor(items.length / 2)),
    },
    [createElement('qti-prompt', {}, []), ...items] as QtiChild<'qti-associate-interaction'>[],
  );
}

// ---- names ------------------------------------------------------------------------------------

/** Placeholder name of an item ("left item 2", "right item B", "item 3"). */
export function placeholderName(t: Translate, xml: XmlElement, id: string): string {
  const set = setIndexOf(xml, id);
  const index = itemsOf(xml, Math.max(0, set)).findIndex((c) => idOf(c) === id);
  if (!isMatch(xml)) return t('editor.interaction.associate.itemName', { n: index + 1 });
  return set === 0
    ? t('editor.interaction.match.leftName', { n: index + 1 })
    : t('editor.interaction.match.rightName', { letter: letter(index) });
}

/** The text of an item, or its placeholder name (E2). */
export function plainName(t: Translate, xml: XmlElement, id: string): string {
  const el = allItems(xml).find((c) => idOf(c) === id);
  const text = el ? textOf(el).trim() || (rowPicture(el)?.alt ?? '').trim() : '';
  return text || placeholderName(t, xml, id);
}

/** In messages: the text between quotes, or the placeholder name. */
export const quotedName = (t: Translate, xml: XmlElement, id: string): string => {
  const el = allItems(xml).find((c) => idOf(c) === id);
  const text = el ? textOf(el).trim() || (rowPicture(el)?.alt ?? '').trim() : '';
  return text ? quoted(t, text) : placeholderName(t, xml, id);
};

const newLeftText = (t: Translate, n: number, max: number): string =>
  max === 0
    ? t('editor.interaction.match.newLeftFree', { n })
    : t('editor.interaction.match.newLeftLimit', { n, max });

export function summary(t: Translate, xml: XmlElement, key: readonly string[]): string {
  const max = maxAssociations(xml);
  // A limit and no limit are two sentences: a word for "any number" cannot be put into one.
  const kind = isMatch(xml) ? 'match' : 'associate';
  return max === 0
    ? t(`editor.interaction.${kind}.pairSummaryFree`, { count: key.length })
    : t(`editor.interaction.${kind}.pairSummary`, { count: key.length, max: String(max) });
}

// ---- rendering --------------------------------------------------------------------------------

const live = new WeakMap<HTMLElement, RenderContext>();
const cursor = new WeakMap<HTMLElement, { r: number; c: number }>();
const structure = new WeakMap<HTMLElement, string>();

const cellSelector = (a: string, b: string) =>
  `.qe-ix-grid input[data-a="${CSS.escape(a)}"][data-b="${CSS.escape(b)}"]`;
const rowInput = (id: string) => `[data-id="${CSS.escape(id)}"] input`;

interface Cell {
  a: string;
  b: string;
}

/** Rows and columns of the grid; a cell is `null` where there is no checkbox (associate: below the diagonal). */
function gridOf(xml: XmlElement): {
  rows: string[];
  cols: string[];
  cell: (r: number, c: number) => Cell | null;
} {
  if (isMatch(xml)) {
    const rows = itemsOf(xml, 0).map(idOf);
    const cols = itemsOf(xml, 1).map(idOf);
    return { rows, cols, cell: (r, c) => ({ a: rows[r] ?? '', b: cols[c] ?? '' }) };
  }
  const ids = itemsOf(xml, 0).map(idOf);
  const rows = ids.slice(0, -1);
  const cols = ids.slice(1);
  return {
    rows,
    cols,
    cell: (r, c) => (c >= r ? { a: rows[r] ?? '', b: cols[c] ?? '' } : null),
  };
}

function build(host: HTMLElement): HTMLElement {
  const root = h('div', 'qe-ix qe-ix-pairs');
  const prompt = h('input', 'qe-ix-prompt', { type: 'text', 'data-ix': 'prompt' });
  const sets = h('div', 'qe-ix-sets');
  const grid = h('div', 'qe-ix-grid');
  const foot = h('div', 'qe-ix-foot');
  const sum = h('span', 'qe-ix-summary', { 'aria-hidden': 'true' });
  foot.append(sum);
  root.append(prompt, sets, grid, foot);
  host.replaceChildren(root);

  const ctx = () => live.get(root);
  const inputs = () => [
    prompt,
    ...Array.from(sets.querySelectorAll<HTMLInputElement>('.qe-ix-row input')),
  ];

  prompt.addEventListener('input', () => {
    const c = ctx();
    if (c) c.edit({ xml: setPrompt(c.xml, prompt.value) });
  });

  const addTo = (c: RenderContext, set: number, afterId: string | null) => {
    const { change, id } = addItem(c.xml, c.key, c.state, set, afterId);
    const rows = itemsOf(c.xml, set);
    const announce = !isMatch(c.xml)
      ? c.t('editor.interaction.associate.newItem', { n: rows.length + 1 })
      : set === 0
        ? newLeftText(c.t, rows.length + 1, maxAssociations(change.xml ?? c.xml))
        : c.t('editor.interaction.match.newRight', { letter: letter(rows.length) });
    c.edit({ ...change, focus: rowInput(id), announce });
  };

  sets.addEventListener('click', (e) => {
    const c = ctx();
    if (
      c &&
      e.target instanceof HTMLElement &&
      pictureClick(e.target, c, (id) => plainName(c.t, c.xml, id))
    )
      return;
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-ix="add"]');
    if (!c || !button) return;
    const set = Number(button.dataset['set'] ?? '0');
    const last = itemsOf(c.xml, set).at(-1);
    addTo(c, set, last ? idOf(last) : null);
  });
  sets.addEventListener('input', (e) => {
    const c = ctx();
    const input = e.target;
    if (!c || !(input instanceof HTMLInputElement)) return;
    const id = input.closest<HTMLElement>('.qe-ix-row')?.dataset['id'];
    if (id) c.edit({ xml: setItemText(c.xml, id, input.value) });
  });

  root.addEventListener('keydown', (e) => {
    const c = ctx();
    const target = e.target;
    if (!c || !(target instanceof HTMLElement)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      c.selectObject();
      return;
    }
    if (e.key === 'F10' && e.shiftKey) {
      e.preventDefault();
      c.openMenu(target);
      return;
    }
    if (target instanceof HTMLInputElement && target.type === 'checkbox') {
      gridKey(c, target, e);
      return;
    }
    if (!(target instanceof HTMLInputElement)) return;
    const rowEl = target.closest<HTMLElement>('.qe-ix-row');
    const id = rowEl?.dataset['id'];
    const set = Number(rowEl?.closest<HTMLElement>('[data-set]')?.dataset['set'] ?? '0');
    const all = inputs();
    const at = all.indexOf(target);
    const rows = itemsOf(c.xml, set);
    const index = rows.findIndex((x) => idOf(x) === id);
    if (e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && id) {
      e.preventDefault();
      const dir = e.key === 'ArrowUp' ? -1 : 1;
      const change = moveItem(c.xml, c.key, c.state, id, dir);
      if (!change) {
        c.announce(c.t(dir < 0 ? 'editor.page.cmd.alreadyTop' : 'editor.page.cmd.alreadyBottom'));
        return;
      }
      c.edit({
        ...change,
        focus: rowInput(id),
        announce: c.t('editor.interaction.row.moved', {
          name: quotedName(c.t, c.xml, id),
          i: index + dir + 1,
          n: rows.length,
        }),
      });
      return;
    }
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (!id) {
        all[1]?.focus();
        return;
      }
      const current = rows[index];
      const isLast = index === rows.length - 1;
      if (isLast && current && textOf(current).trim() === '' && rows.length >= 3) {
        const change = removeItem(c.xml, c.key, c.state, id);
        if (change) {
          c.edit({
            ...change,
            announce: c.t('editor.interaction.row.removed', { count: rows.length - 1 }),
          });
          c.leaveAfter();
        }
        return;
      }
      if (!isLast) all[at + 1]?.focus();
      else addTo(c, set, id);
      return;
    }
    if (e.key === 'Backspace' && id && target.value === '' && !e.ctrlKey && !e.altKey) {
      const change = removeItem(c.xml, c.key, c.state, id);
      if (!change) return;
      e.preventDefault();
      const near = rows[index - 1] ?? rows[index + 1];
      c.edit({
        ...change,
        ...(near ? { focus: rowInput(idOf(near)) } : {}),
        announce: c.t('editor.interaction.row.removed', { count: rows.length - 1 }),
      });
      return;
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey && !e.shiftKey) {
      const to = all[at + (e.key === 'ArrowDown' ? 1 : -1)];
      if (to) {
        e.preventDefault();
        to.focus();
      }
    }
  });

  grid.addEventListener('change', (e) => {
    const c = ctx();
    const box = e.target;
    if (!c || !(box instanceof HTMLInputElement)) return;
    const a = box.dataset['a'];
    const b = box.dataset['b'];
    if (!a || !b) return;
    const result = togglePair(c.xml, c.key, c.state, a, b);
    const names = {
      row: plainName(c.t, c.xml, a),
      col: plainName(c.t, c.xml, b),
      count: result.change.key?.length ?? 0,
    };
    let announce = c.t(
      `editor.interaction.${isMatch(c.xml) ? 'match' : 'associate'}.${result.on ? 'pairAdded' : 'pairRemoved'}`,
      names,
    );
    for (const r of result.raised)
      announce += ` ${c.t('editor.interaction.pair.matchMaxRaised', { name: plainName(c.t, c.xml, r.id), count: r.count })}`;
    if (result.overMax !== null)
      announce += ` ${c.t('editor.interaction.pair.overMax', { max: result.overMax })}`;
    c.edit({ ...result.change, focus: cellSelector(a, b), announce });
  });
  return root;
}

/** Arrow keys in the grid; Enter toggles; empty cells are skipped (E3). */
function gridKey(c: RenderContext, box: HTMLInputElement, e: KeyboardEvent): void {
  const root = box.closest<HTMLElement>('.qe-ix');
  if (!root) return;
  const g = gridOf(c.xml);
  const r = Number(box.dataset['r']);
  const col = Number(box.dataset['c']);
  if (e.key === 'Enter') {
    e.preventDefault();
    box.click();
    return;
  }
  const step: Record<string, [number, number]> = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  };
  const d = step[inlineKey(e)];
  if (!d || e.altKey || e.shiftKey) return;
  e.preventDefault();
  let nr = r + d[0];
  let nc = col + d[1];
  while (nr >= 0 && nr < g.rows.length && nc >= 0 && nc < g.cols.length && !g.cell(nr, nc)) {
    nr += d[0];
    nc += d[1];
  }
  if (nr < 0 || nr >= g.rows.length || nc < 0 || nc >= g.cols.length) {
    c.announce(
      c.t(
        d[0] > 0
          ? 'editor.interaction.grid.lastRow'
          : d[0] < 0
            ? 'editor.interaction.grid.firstRow'
            : d[1] > 0
              ? 'editor.interaction.grid.lastColumn'
              : 'editor.interaction.grid.firstColumn',
      ),
    );
    return;
  }
  const next = root.querySelector<HTMLInputElement>(
    `.qe-ix-grid input[data-r="${String(nr)}"][data-c="${String(nc)}"]`,
  );
  if (!next) return;
  cursor.set(root, { r: nr, c: nc });
  for (const other of root.querySelectorAll<HTMLInputElement>('.qe-ix-grid input'))
    other.tabIndex = -1;
  next.tabIndex = 0;
  next.focus();
}

function renderGrid(root: HTMLElement, c: RenderContext): void {
  const gridHost = root.querySelector<HTMLElement>('.qe-ix-grid');
  if (!gridHost) return;
  const { t, xml } = c;
  const g = gridOf(xml);
  const match = isMatch(xml);
  const names = (id: string) => plainName(t, xml, id);
  const sig = JSON.stringify([
    g.rows.map((id) => [id, names(id)]),
    g.cols.map((id) => [id, names(id)]),
    match,
  ]);
  if (structure.get(root) !== sig) {
    structure.set(root, sig);
    const table = h('table', 'qe-ix-table');
    const caption = h('caption', '');
    caption.textContent = t(
      match ? 'editor.interaction.match.pairsCaption' : 'editor.interaction.associate.pairsCaption',
    );
    const head = h('tr', '');
    const corner = h('td', '');
    if (match) {
      const th = h('th', '', { scope: 'col' });
      th.textContent = isTabular(xml)
        ? (xml.attributes['data-first-column-header'] ?? t('editor.interaction.match.cornerHeader'))
        : t('editor.interaction.match.cornerHeader');
      head.append(th);
    } else head.append(corner);
    for (const id of g.cols) {
      const th = h('th', '', { scope: 'col' });
      th.textContent = names(id);
      head.append(th);
    }
    const thead = h('thead', '');
    thead.append(head);
    const body = h('tbody', '');
    const cur = cursor.get(root) ?? { r: 0, c: 0 };
    const cells: HTMLInputElement[] = [];
    let curCell: HTMLInputElement | undefined;
    g.rows.forEach((rid, r) => {
      const tr = h('tr', '');
      const th = h('th', '', { scope: 'row' });
      th.textContent = names(rid);
      tr.append(th);
      g.cols.forEach((_cid, col) => {
        const td = h('td', '');
        const cell = g.cell(r, col);
        if (cell) {
          const box = h('input', 'qe-ix-pair', {
            type: 'checkbox',
            'data-a': cell.a,
            'data-b': cell.b,
            'data-r': String(r),
            'data-c': String(col),
            tabindex: '-1',
          });
          box.setAttribute(
            'aria-label',
            t(
              match ? 'editor.interaction.match.cellName' : 'editor.interaction.associate.cellName',
              { row: names(cell.a), col: names(cell.b) },
            ),
          );
          cells.push(box);
          if (cur.r === r && cur.c === col) curCell = box;
          td.append(box);
        }
        tr.append(td);
      });
      body.append(tr);
    });
    table.append(caption, thead, body);
    gridHost.replaceChildren(table);
    const roving = curCell ?? cells[0];
    if (roving) roving.tabIndex = 0;
  }
  for (const box of gridHost.querySelectorAll<HTMLInputElement>('input.qe-ix-pair')) {
    const on = c.key.includes(`${box.dataset['a'] ?? ''} ${box.dataset['b'] ?? ''}`);
    if (box.checked !== on) box.checked = on;
  }
  gridHost.hidden = g.rows.length === 0 || g.cols.length === 0;
}

export function render(host: HTMLElement, ctx: RenderContext): void {
  const root = host.querySelector<HTMLElement>(':scope > .qe-ix-pairs') ?? build(host);
  live.set(root, ctx);
  const { t, xml } = ctx;
  const match = isMatch(xml);
  const prompt = root.querySelector<HTMLInputElement>('.qe-ix-prompt');
  const sets = root.querySelector<HTMLElement>('.qe-ix-sets');
  const sum = root.querySelector<HTMLElement>('.qe-ix-summary');
  if (!prompt || !sets || !sum) return;

  const promptEl = elementsOf(xml, 'qti-prompt')[0];
  setValue(prompt, promptEl ? textOf(promptEl) : '');
  setAttr(prompt, 'aria-label', t('editor.interaction.promptLabel'));
  setAttr(prompt, 'placeholder', t('editor.interaction.promptPlaceholder'));
  setReadOnly(prompt, promptEl !== undefined && !isPlainText(promptEl), t);

  const wanted = match ? [0, 1] : [0];
  syncList(
    sets,
    wanted,
    (s) => String(s),
    () => {
      const box = h('div', 'qe-ix-set');
      const heading = h('div', 'qe-ix-set-heading');
      const list = h('ol', 'qe-ix-rows');
      const add = h('button', 'qe-ix-add', { type: 'button', 'data-ix': 'add' });
      box.append(heading, list, add);
      return box;
    },
    (box, s) => {
      box.setAttribute('data-set', String(s));
      const heading = box.querySelector<HTMLElement>('.qe-ix-set-heading');
      const list = box.querySelector<HTMLElement>('.qe-ix-rows');
      const add = box.querySelector<HTMLButtonElement>('button.qe-ix-add');
      if (!heading || !list || !add) return;
      add.dataset['set'] = String(s);
      setText(
        heading,
        t(
          !match
            ? 'editor.interaction.associate.heading'
            : s === 0
              ? 'editor.interaction.match.leftHeading'
              : 'editor.interaction.match.rightHeading',
        ),
      );
      setText(
        add,
        t(
          !match
            ? 'editor.interaction.associate.add'
            : s === 0
              ? 'editor.interaction.match.addLeft'
              : 'editor.interaction.match.addRight',
        ),
      );
      const rows = itemsOf(xml, s);
      syncList(
        list,
        rows,
        idOf,
        () => {
          const li = h('li', 'qe-ix-row');
          li.append(
            h('span', 'qe-ix-gutter', { 'aria-hidden': 'true' }),
            h('input', 'qe-ix-text', { type: 'text' }),
            ...pictureControls(),
          );
          return li;
        },
        (li, c, i) => {
          const gutter = li.querySelector<HTMLElement>('.qe-ix-gutter');
          const input = li.querySelector<HTMLInputElement>('input');
          if (!gutter || !input) return;
          const letterLabel = match && s === 1;
          setText(gutter, letterLabel ? letter(i) : String(i + 1));
          setValue(input, textOf(c));
          setReadOnly(input, !isRowEditable(c), t);
          setAttr(
            input,
            'aria-label',
            !match
              ? t('editor.interaction.associate.itemLabel', { n: i + 1 })
              : s === 0
                ? t('editor.interaction.match.leftLabel', { n: i + 1 })
                : t('editor.interaction.match.rightLabel', { letter: letter(i) }),
          );
          // After the input has its name: the picture buttons of the row are called after it.
          patchPictureControls(li, t, c, input.getAttribute('aria-label') ?? '', 'option.picture');
          setAttr(input, 'placeholder', t('editor.interaction.itemPlaceholder'));
        },
      );
    },
  );
  renderGrid(root, ctx);
  setText(sum, summary(t, xml, ctx.key));
}
