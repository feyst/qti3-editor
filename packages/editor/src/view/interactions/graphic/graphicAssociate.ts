import { inlineKey } from '../inlineKey';
import { createElement, type QtiChild, type XmlElement } from '@qti3-editor/qti-model';
import type { Translate } from '../../types';
import { h } from '../dom';
import type { Binding, EditChange, InteractionKind, RenderContext, TryItSpec } from '../kind';
import { withAttr } from '../model';
import { attachMenu, registerKind } from '../registry';
import {
  addRow,
  altInSentence,
  type GraphicModel,
  pictureElement,
  readModel,
  setRowAttr,
} from './areas';
import { areaMenu, pictureArgs, pictureDialog } from './hotspot';
import { type GraphicSpec, type PanelApi, orderOf, renderGraphic } from './panel';
import { tryPicture } from './tryPicture';

/**
 * Graphic associate, "Connect areas of a picture" (grafisch.md 4.1, 4.2, 7.5): the rows are the
 * areas (`qti-associable-hotspot`, each with `match-max`), the key is a set of pairs (no direction)
 * in a triangle grid of native checkboxes. The response is always multiple (ADR 0026): the shape of
 * the key does not change when areas are added. `max-associations` follows ⌊n/2⌋ while every area
 * has `match-max="1"` and the author did not set it.
 */

const GA = 'qti-graphic-associate-interaction' as const;
const CHOICE = 'qti-associable-hotspot' as const;

const num = (v: string | undefined, fallback: number): number => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isNaN(n) ? fallback : n;
};

/** `max-associations`; the spec default is 1, 0 is any number. */
export const maxAssociations = (xml: XmlElement): number =>
  num(xml.attributes['max-associations'], 1);

/** What `max-associations` follows: ⌊n/2⌋, at least 1 (ADR 0026 section 1). */
export const derivedMax = (areas: number): number => Math.max(1, Math.floor(areas / 2));

const matchMax = (row: GraphicModel['rows'][number]): number =>
  num(row.el.attributes['match-max'], 1);

/** `auto` while the maximum is what it follows and every area can be used once; else `author`. */
export function maxSource(
  model: GraphicModel,
  state: Readonly<Record<string, unknown>>,
): 'auto' | 'author' {
  if (state['maxSource'] === 'auto' || state['maxSource'] === 'author') return state['maxSource'];
  const plain = model.rows.every((r) => matchMax(r) === 1);
  return plain && maxAssociations(model.xml) === derivedMax(model.rows.length) ? 'auto' : 'author';
}

// ---- the key: pairs a b, a before b in the order of the areas -------------------------------------------

export const splitPair = (v: string): [string, string] | null => {
  const [a, b, ...rest] = v.trim().split(/\s+/);
  return a && b && rest.length === 0 ? [a, b] : null;
};

/** Pairs that still refer to areas, `a` before `b` in the order of the areas (they have no direction). */
export function normalizePairs(ids: readonly string[], key: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of key) {
    const pair = splitPair(value);
    if (!pair) continue;
    let [a, b] = pair;
    const ia = ids.indexOf(a);
    const ib = ids.indexOf(b);
    if (ia < 0 || ib < 0 || a === b) continue;
    if (ia > ib) [a, b] = [b, a];
    const v = `${a} ${b}`;
    if (!seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

export interface PairChange {
  xml: XmlElement;
  key: string[];
  on: boolean;
  /** Areas whose `match-max` went up so that the pair fits (MINMAX-03). */
  raised: { id: string; count: number }[];
  /** More pairs than `max-associations` allows (a warning, never a refusal). */
  overMax: number | null;
}

/** Toggles the pair a-b. `match-max` goes up with the key; `max-associations` is never forced. */
export function togglePair(
  model: GraphicModel,
  key: readonly string[],
  a: string,
  b: string,
  order = orderOf({}, 'listed'),
): PairChange {
  const ids = model.rows.map((r) => r.id);
  const wanted = normalizePairs(ids, [`${a} ${b}`])[0];
  const has = wanted !== undefined && key.includes(wanted);
  const next = !wanted ? [...key] : has ? key.filter((k) => k !== wanted) : [...key, wanted];
  let m = model;
  const raised: PairChange['raised'] = [];
  if (!has && wanted) {
    for (const id of new Set([a, b])) {
      const count = next.filter((v) => splitPair(v)?.includes(id)).length;
      const row = m.rows.find((r) => r.id === id);
      const max = row ? matchMax(row) : 1;
      if (max > 0 && count > max) {
        m = setRowAttr(m, id, 'match-max', String(count), order);
        raised.push({ id, count });
      }
    }
  }
  const key2 = normalizePairs(ids, next);
  const max = maxAssociations(m.xml);
  return {
    xml: m.xml,
    key: key2,
    on: !has,
    raised,
    overMax: max !== 0 && key2.length > max ? max : null,
  };
}

/** The XML after areas were added, removed or moved: `max-associations` follows while it may. */
export function followMax(
  after: GraphicModel,
  before: GraphicModel,
  state: Readonly<Record<string, unknown>>,
): XmlElement {
  if (maxSource(before, state) !== 'auto') return after.xml;
  return withAttr(after.xml, 'max-associations', String(derivedMax(after.rows.length)));
}

/** The author sets the maximum number of pairs: the page stops following the areas. */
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

/** "Follow the areas again". */
export function followAreas(model: GraphicModel, key: readonly string[]): EditChange {
  return {
    xml: withAttr(model.xml, 'max-associations', String(derivedMax(model.rows.length))),
    key: [...key],
    state: { maxSource: 'auto' },
    step: true,
  };
}

export const setMinAssociations = (xml: XmlElement, value: number): XmlElement =>
  withAttr(xml, 'min-associations', value > 0 ? String(value) : null);

/** A new graphic associate: prompt, picture and one area that is not drawn yet (`match-max="1"`). */
export function createGraphicAssociate(
  responseIdentifier: string,
  args: Record<string, unknown> = {},
): { xml: XmlElement; key: string[] } {
  const base = createElement(
    GA,
    { 'response-identifier': responseIdentifier, 'max-associations': '1' },
    [createElement('qti-prompt', {}, []), pictureElement(pictureArgs(args))] as unknown as QtiChild<
      typeof GA
    >[],
  );
  return { xml: addRow(readModel(base, CHOICE)).model.xml, key: [] };
}

// ---- the triangle grid ------------------------------------------------------------------------------------

const live = new WeakMap<HTMLElement, PanelApi>();
const structure = new WeakMap<HTMLElement, string>();
const cursor = new WeakMap<HTMLElement, { r: number; c: number }>();

/** The name of an area as a label of the grid: its text, else "area 2" (no quotes). */
const plainName = (api: PanelApi, id: string): string => {
  const index = api.model.rows.findIndex((r) => r.id === id);
  const row = api.model.rows[index];
  return row?.name.trim() || api.ctx.t('editor.graphic.row.placeholderName', { n: index + 1 });
};

const nameOf = (api: PanelApi, id: string): string => {
  const row = api.model.rows.find((r) => r.id === id);
  return row ? api.rowName(row) : id;
};

/** A cell is `null` where there is no checkbox (on or below the diagonal): every pair stands once. */
function cellAt(ids: readonly string[], r: number, c: number): { a: string; b: string } | null {
  const a = ids[r];
  const b = ids[c + 1];
  return a && b && c >= r ? { a, b } : null;
}

function press(api: PanelApi, a: string, b: string): void {
  const { ctx } = api;
  const change = togglePair(api.model, ctx.key, a, b, api.order);
  const focus = `.qe-gx-grid input[data-a="${CSS.escape(a)}"][data-b="${CSS.escape(b)}"]`;
  const say = [
    ctx.t(change.on ? 'editor.graphic.pair.added' : 'editor.graphic.pair.removed', {
      a: nameOf(api, a),
      b: nameOf(api, b),
      count: change.key.length,
    }),
    ...change.raised.map((r) =>
      ctx.t('editor.graphic.pair.matchMaxRaised', { name: nameOf(api, r.id), count: r.count }),
    ),
    ...(change.overMax !== null
      ? [ctx.t('editor.graphic.pair.overMax', { max: change.overMax })]
      : []),
  ].join(' ');
  ctx.edit({ xml: change.xml, key: change.key, step: true, announce: say, focus });
}

function gridKey(api: PanelApi, box: HTMLInputElement, e: KeyboardEvent): void {
  const root = box.closest<HTMLElement>('.qe-gx-pairs');
  if (!root) return;
  const ids = api.model.rows.map((r) => r.id);
  const r = Number(box.dataset['r']);
  const c = Number(box.dataset['c']);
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
  const rows = ids.length - 1;
  let nr = r + d[0];
  let nc = c + d[1];
  while (nr >= 0 && nr < rows && nc >= 0 && nc < rows && !cellAt(ids, nr, nc)) {
    nr += d[0];
    nc += d[1];
  }
  if (nr < 0 || nr >= rows || nc < 0 || nc >= rows) {
    api.say(
      api.ctx.t(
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
    `.qe-gx-grid input[data-r="${String(nr)}"][data-c="${String(nc)}"]`,
  );
  if (!next) return;
  cursor.set(root, { r: nr, c: nc });
  for (const other of root.querySelectorAll<HTMLInputElement>('.qe-gx-grid input'))
    other.tabIndex = -1;
  next.tabIndex = 0;
  next.focus();
}

/** The "Correct pairs" grid, a native table with native checkboxes (3a E3: no role=grid). */
function pairsGrid(host: HTMLElement, api: PanelApi): void {
  const { t } = api.ctx;
  live.set(host, api);
  host.classList.add('qe-gx-pairs');
  const ids = api.model.rows.map((r) => r.id);
  const rows = Math.max(0, ids.length - 1);
  let gridHost = host.querySelector<HTMLElement>(':scope > .qe-gx-grid');
  if (!gridHost) {
    gridHost = h('div', 'qe-gx-grid');
    host.append(gridHost);
    gridHost.addEventListener('click', (e) => {
      const box = e.target;
      const current = live.get(host);
      if (!(box instanceof HTMLInputElement) || !current) return;
      const a = box.dataset['a'];
      const b = box.dataset['b'];
      if (a && b) press(current, a, b);
    });
    gridHost.addEventListener('keydown', (e) => {
      const box = e.target;
      const current = live.get(host);
      if (box instanceof HTMLInputElement && current) gridKey(current, box, e);
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        current?.ctx.selectObject();
      }
    });
  }
  const names = (id: string) => plainName(api, id);
  const sig = JSON.stringify(ids.map((id) => [id, names(id)]));
  if (structure.get(host) !== sig) {
    structure.set(host, sig);
    const table = h('table', 'qe-gx-table');
    const caption = h('caption', '');
    caption.textContent = t('editor.graphic.associate.pairsCaption');
    const head = h('tr', '');
    head.append(h('td', ''));
    for (let c = 0; c < rows; c += 1) {
      const th = h('th', '', { scope: 'col' });
      th.textContent = names(ids[c + 1] ?? '');
      head.append(th);
    }
    const thead = h('thead', '');
    thead.append(head);
    const body = h('tbody', '');
    const cur = cursor.get(host) ?? { r: 0, c: 0 };
    const boxes: HTMLInputElement[] = [];
    let curBox: HTMLInputElement | undefined;
    for (let r = 0; r < rows; r += 1) {
      const tr = h('tr', '');
      const th = h('th', '', { scope: 'row' });
      th.textContent = names(ids[r] ?? '');
      tr.append(th);
      for (let c = 0; c < rows; c += 1) {
        const td = h('td', '');
        const cell = cellAt(ids, r, c);
        if (cell) {
          const box = h('input', 'qe-gx-pair', {
            type: 'checkbox',
            'data-a': cell.a,
            'data-b': cell.b,
            'data-r': String(r),
            'data-c': String(c),
            tabindex: '-1',
            'aria-label': t('editor.graphic.associate.cellName', {
              a: names(cell.a),
              b: names(cell.b),
            }),
          });
          boxes.push(box);
          if (cur.r === r && cur.c === c) curBox = box;
          td.append(box);
        }
        tr.append(td);
      }
      body.append(tr);
    }
    table.append(caption, thead, body);
    gridHost.replaceChildren(table);
    const roving = curBox ?? boxes[0];
    if (roving) roving.tabIndex = 0;
  }
  for (const box of gridHost.querySelectorAll<HTMLInputElement>('input.qe-gx-pair')) {
    const on = api.ctx.key.includes(`${box.dataset['a'] ?? ''} ${box.dataset['b'] ?? ''}`);
    if (box.checked !== on) box.checked = on;
  }
  gridHost.hidden = rows === 0;
  host.hidden = rows === 0;
}

// ---- the spec -------------------------------------------------------------------------------------------

const spec: GraphicSpec = {
  id: 'associate',
  choice: CHOICE,
  canvasKind: 'areas',
  defaultOrder: 'listed',
  canvasExtra: (api) => ({
    pairs: api.ctx.key.flatMap((v) => {
      const p = splitPair(v);
      return p ? [{ from: p[0], to: p[1] }] : [];
    }),
  }),
  keyAfter: (after, key) =>
    normalizePairs(
      after.rows.map((r) => r.id),
      key,
    ),
  xmlAfter: (after, before, state) => followMax(after, before, state),
  section: pairsGrid,
  summary(t: Translate, model, key, state) {
    const picture = model.image.alt.trim()
      ? t('editor.graphic.pictureOf', { alt: altInSentence(model.image.alt) })
      : t('editor.graphic.pictureNoAlt');
    const max = maxAssociations(model.xml);
    return t('editor.graphic.associate.pictureSummary', {
      picture,
      areas: model.rows.length,
      pairs: key.length,
      max:
        max === 0
          ? t('editor.graphic.associate.noLimit')
          : t('editor.graphic.associate.upTo', { count: max }),
      follow: maxSource(model, state) === 'auto' ? '' : ` ${t('editor.graphic.associate.set')}`,
    });
  },
};

// ---- Try it: two areas after each other, on the picture -------------------------------------------------

const tryIt: TryItSpec = {
  build(host, ctx) {
    const { t, xml } = ctx;
    const model = readModel(xml, CHOICE);
    const ids = model.rows.map((r) => r.id);
    const pairs: string[] = [];
    let first: string | null = null;
    // The pairs are lines on the picture; the list says them to a screen reader only, as a player does.
    const list = h('ul', 'qe-try-pairs qe-sr', { 'aria-label': t('editor.graphic.try.pairs') });
    const lines = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    lines.setAttribute('aria-hidden', 'true');
    const label = (id: string) => {
      const i = ids.indexOf(id);
      const row = model.rows[i];
      return row?.name.trim() || t('editor.graphic.row.placeholderName', { n: i + 1 });
    };
    const centre = (id: string) => {
      const pts = model.rows.find((r) => r.id === id)?.area.points ?? [];
      const n = Math.max(pts.length, 1);
      return {
        x: pts.reduce((s, p) => s + p.x, 0) / n,
        y: pts.reduce((s, p) => s + p.y, 0) / n,
      };
    };
    const paint = () => {
      for (const a of picture.areas)
        a.el.setAttribute('aria-pressed', first === a.id ? 'true' : 'false');
      lines.replaceChildren(
        ...pairs.map((p) => {
          const [a, b] = splitPair(p) ?? ['', ''];
          const from = centre(a);
          const to = centre(b);
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          line.setAttribute('x1', String(from.x));
          line.setAttribute('y1', String(from.y));
          line.setAttribute('x2', String(to.x));
          line.setAttribute('y2', String(to.y));
          line.setAttribute('class', 'qe-try-line-pair');
          return line;
        }),
      );
      list.replaceChildren(
        ...pairs.map((p) => {
          const [a, b] = splitPair(p) ?? ['', ''];
          const li = h('li', '');
          li.textContent = t('editor.graphic.try.pair', { a: label(a), b: label(b) });
          return li;
        }),
      );
    };
    const picture = tryPicture(
      t,
      model.image,
      model.rows,
      `${t('editor.graphic.try.label', { alt: altInSentence(model.image.alt) })} ${t('editor.graphic.try.associateLabel')}`,
      (id) => {
        if (first === null) first = id;
        else if (first === id) first = null;
        else {
          const pair = normalizePairs(ids, [`${first} ${id}`])[0];
          if (pair) {
            const at = pairs.indexOf(pair);
            if (at >= 0) pairs.splice(at, 1);
            else pairs.push(pair);
          }
          first = null;
        }
        paint();
      },
    );
    picture.root.querySelector('svg')?.prepend(lines);
    host.append(picture.root, list);
    return {
      given: () => [...pairs],
      fill: () => {
        pairs.splice(0, pairs.length, ...ctx.key);
        first = null;
        paint();
      },
    };
  },
};

const associateMenu = areaMenu(CHOICE, false, {
  keyAfter: (after, key) =>
    normalizePairs(
      after.rows.map((r) => r.id),
      key,
    ),
  xmlAfter: followMax,
});

export const graphicAssociateKind: InteractionKind = {
  element: GA,
  id: 'graphic-associate',
  inline: false,
  ownEvents: true,
  create: createGraphicAssociate,
  dialog: (args) => pictureDialog('graphic-associate', args),
  // Always multiple, so the key keeps its shape when areas are added (ADR 0026).
  declare: (): Binding => ({ baseType: 'pair', cardinality: 'multiple' }),
  summary: (t, xml, key, state) => spec.summary(t, readModel(xml, CHOICE), key, { ...state }),
  render: (host: HTMLElement, ctx: RenderContext) => {
    renderGraphic(spec, host, ctx);
  },
  tryIt,
  firstControl: '.qe-gx-prompt',
};

export { spec as graphicAssociateSpec };

attachMenu('graphic-associate', associateMenu);
registerKind(graphicAssociateKind);
