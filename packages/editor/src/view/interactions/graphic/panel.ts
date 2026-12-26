import type { XmlElement } from '@qti3-editor/qti-model';
import type { Translate } from '../../types';
import { quoted } from '../../quoted';
import { setPrompt } from '../choice';
import { h, setAttr, setText, setValue, syncList, setReadOnly } from '../dom';
import type { EditChange, RenderContext } from '../kind';
import { elementsOf, isPlainText, textOf } from '../model';
import {
  addRow,
  type AreaRow,
  type ChoiceName,
  type GraphicModel,
  moveRow,
  type OrderMode,
  placeDrawing,
  readModel,
  removeRow,
  setName,
  setShape,
  setArea,
  notDrawn,
  unnamed,
} from './areas';
import {
  type AreaCanvasHandle,
  type CanvasArea,
  type CanvasKind,
  createAreaCanvas,
} from './canvas';
import { describeShape, type Shape } from './geometry';
import { setSelectedArea } from './selection';

/**
 * The panel of a graphic object (grafisch.md section 1, model C): an atom on the page whose frame
 * holds a panel of real fields. One `renderGraphic` serves every graphic kind; a kind describes
 * itself with a {@link GraphicSpec} (which area element it has, what its key looks like, what it
 * adds to the rows and the picture). The panel keeps its DOM between draws (R1) and handles
 * its own keys (R4); the node view treats everything inside the frame as the panel's.
 *
 * Hooks for tests and for e2e: `[data-gx]` names every control (`name`, `shape`, `mark`, `pen`,
 * `menu`, `add`, `try`, `done`, `prompt`), `.qe-gx-row[data-id]` is a row, `data-selected` marks the chosen one.
 */

export interface PanelApi {
  readonly ctx: RenderContext;
  /** The panel's own element (events that the page hears, e.g. "Add object…"). */
  readonly root: HTMLElement;
  readonly spec: GraphicSpec;
  readonly model: GraphicModel;
  readonly order: OrderMode;
  /** The chosen area (row), or `null`. */
  readonly selected: string | null;
  /** Writes `model` as one transaction (with `extra` for the key and editor state). */
  commit(model: GraphicModel, extra?: EditChange): void;
  select(id: string | null): void;
  say(text: string): void;
  /** Shows the offer "Let students pick up to n / No, replace" (3a). */
  offer(id: string, wanted: number): void;
  /** The name of a row in messages: its text between quotes, else "area 2" (E2). */
  rowName(row: AreaRow): string;
  focusRow(id: string, control?: 'name' | 'mark' | 'pen'): void;
}

export interface RowKey {
  /** The visible text of the key button (WCAG 2.5.3: it is in the name). */
  text(t: Translate, pressed: boolean): string;
  /** The accessible name; constant, the state is `aria-pressed` (E1). */
  label(api: PanelApi, row: AreaRow): string;
  pressed(api: PanelApi, row: AreaRow): boolean;
  toggle(api: PanelApi, row: AreaRow): void;
  /** The answer to the offer shown after {@link PanelApi.offer}. */
  answerOffer?(api: PanelApi, which: 'offer-yes' | 'offer-no', id: string, wanted: number): void;
}

export interface GraphicSpec {
  /** The kind id: `editor.interaction.<id>` and `editor.graphic.<id>` texts. */
  id: string;
  choice: ChoiceName;
  canvasKind: CanvasKind;
  /** The order the areas are written in when the author did not choose (hotspot: listed). */
  defaultOrder: OrderMode;
  /** Whole picture is not allowed (graphic gap match, HOT-01). */
  noWholePicture?: boolean;
  rowKey?: RowKey;
  /** Extra of the canvas for one area: green when correct, a number in the key, ... */
  canvasArea?(api: PanelApi, row: AreaRow, index: number): Partial<CanvasArea>;
  /** Extra state of the canvas as a whole (`pairs`, `pieces`, `selectedId` is handled here). */
  canvasExtra?(api: PanelApi): Partial<Pick<import('./canvas').CanvasState, 'pairs' | 'pieces'>>;
  /** What the key does when areas are added, removed or moved (hotspot: drop removed ids). */
  keyAfter?(after: GraphicModel, key: readonly string[], before: GraphicModel): string[];
  /** A section under the rows (the grid of graphic associate and graphic gap match). */
  section?(host: HTMLElement, api: PanelApi): void;
  /** One sentence for the footer and the frame label. */
  summary(
    t: Translate,
    model: GraphicModel,
    key: readonly string[],
    state: Record<string, unknown>,
  ): string;
  /** Extra footer items after "Add area". */
  footer?(host: HTMLElement, api: PanelApi): void;
  // ---- 3b order ----
  /**
   * The rows on the sheet are the key (graphic order): they are shown in the order of the key and
   * the XML is written in the reading order (`editor.order`, `editor.customOrder`).
   */
  keyOrder?: boolean;
  /** The XML after a gesture of the panel (graphic associate: `max-associations` follows the areas). */
  xmlAfter?(
    after: GraphicModel,
    before: GraphicModel,
    state: Readonly<Record<string, unknown>>,
  ): XmlElement;
  /** Extra notes after the counts in the footer ("the keyboard order gives the answer away"). */
  flags?(api: PanelApi): string[];
  /**
   * Said behind the status message of a gesture when this has just become true (AUTH-10 live):
   * `before` and `after` are the object as it was and as the gesture leaves it.
   */
  liveWarning?(
    t: Translate,
    before: {
      model: GraphicModel;
      key: readonly string[];
      state: Readonly<Record<string, unknown>>;
    },
    after: {
      model: GraphicModel;
      key: readonly string[];
      state: Readonly<Record<string, unknown>>;
    },
  ): string | null;
  // ---- 3b point ----
  /** The last row may be removed (select point: nothing is needed to start with). */
  allowEmpty?: boolean;
  /** A kind-specific key (T, a click on the stage): return `true` when handled. */
  command?(
    api: PanelApi,
    command: string,
    payload?: { x?: number; y?: number; areaId?: string | null },
  ): boolean;
  /** A correct point drawn or moved with the area (select point). */
  withPoint?(
    m: GraphicModel,
    id: string,
    point: import('./geometry').Pt | null,
    order: OrderMode,
  ): GraphicModel;
  /** The label key of the add button (default `editor.graphic.add`). */
  addLabel?: string;
  /** "Add area" does something else (position object: opens the dialog for a new object). */
  add?(api: PanelApi): boolean;
  /** Rows have no name (select point, position object: `qti-area-map-entry` has no label). */
  nameless?: boolean;
  /** The description shown in a nameless row ("Circle around 520, 60 · radius 30 · correct point 520, 60"). */
  describe?(api: PanelApi, row: AreaRow, index: number): string;
  /** The words of a row that is not on the picture yet (position object: "not placed yet"). */
  notDrawnKey?: string;
  /**
   * Where the rows live when they are not children of the interaction (select point: the area map of
   * the declaration, kept in the editor state). `read` makes the model, `write` the change for it.
   */
  store?: GraphicStore;
}

/** What a store needs of the object: its XML, editor state and key (Properties has the same). */
export interface StoreCtx {
  xml: XmlElement;
  state: Readonly<Record<string, unknown>>;
  key: readonly string[];
}

export interface GraphicStore {
  read(ctx: StoreCtx): GraphicModel;
  write(ctx: StoreCtx, next: GraphicModel, before: GraphicModel): EditChange;
}

interface Live {
  ctx: RenderContext;
  spec: GraphicSpec;
  selected: string | null;
  offer: { id: string; wanted: number } | null;
  canvas: AreaCanvasHandle;
  frame: HTMLElement | null;
}

const live = new WeakMap<HTMLElement, Live>();

/** The order the areas are written in (`editor.order`); a kind has its own default. */
export const orderOf = (
  state: Readonly<Record<string, unknown>>,
  fallback: OrderMode,
): OrderMode => {
  const v = state['order'];
  return v === 'position' || v === 'listed' || v === 'custom' ? v : fallback;
};

// ---- helpers shared with the other graphic kinds -----------------------------------------------------

/** Text of the prompt (`qti-prompt`), empty when none. */
export const promptOf = (xml: XmlElement): string => {
  const p = elementsOf(xml, 'qti-prompt')[0];
  return p ? textOf(p) : '';
};

const SHAPES: readonly { shape: Shape; key: string }[] = [
  { shape: 'rect', key: 'editor.graphic.shape.name.rect' },
  { shape: 'circle', key: 'editor.graphic.shape.name.circle' },
  { shape: 'poly', key: 'editor.graphic.shape.name.poly' },
  { shape: 'ellipse', key: 'editor.graphic.shape.name.ellipse' },
  { shape: 'default', key: 'editor.graphic.shape.name.default' },
];

export interface PopupItem {
  id: string;
  label: string;
  checked?: boolean;
  radio?: boolean;
  disabled?: boolean;
  reason?: string;
  separatorBefore?: boolean;
}

/**
 * A small menu next to a control (`role=menu`): ↓/↑/Home/End move, Enter or Space choose, Esc closes and
 * gives the focus back to `anchor`. Used for the shape of a row.
 */
export function popupMenu(
  anchor: HTMLElement,
  items: readonly PopupItem[],
  onChoose: (id: string) => void,
  label: string,
): void {
  anchor.parentElement?.querySelector('.qe-gx-popup')?.remove();
  const menu = h('ul', 'qe-gx-popup', { role: 'menu', 'aria-label': label });
  const nodes = items.map((item) => {
    const li = h('li', 'qe-gx-popup-item', {
      role: item.radio ? 'menuitemradio' : 'menuitem',
      tabindex: '-1',
      'data-id': item.id,
    });
    if (item.radio) li.setAttribute('aria-checked', item.checked ? 'true' : 'false');
    if (item.disabled) li.setAttribute('aria-disabled', 'true');
    if (item.separatorBefore) li.classList.add('qe-gx-popup-sep');
    const text = h('span', 'qe-gx-popup-label');
    text.textContent = item.label;
    li.append(text);
    if (item.disabled && item.reason) {
      const why = h('span', 'qe-gx-popup-reason');
      why.textContent = item.reason;
      li.append(why);
    }
    menu.append(li);
    return li;
  });
  let closed = false;
  const close = (focusBack: boolean) => {
    // Removing the menu blurs it, and the blur handler would remove it again.
    if (closed) return;
    closed = true;
    menu.remove();
    if (focusBack) anchor.focus();
  };
  const at = (i: number) => nodes[(i + nodes.length) % nodes.length];
  const current = () => nodes.indexOf(document.activeElement as HTMLLIElement);
  menu.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      at(current() + 1)?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      at(current() - 1)?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      nodes[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      nodes.at(-1)?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'Tab') {
      close(false);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const li = document.activeElement as HTMLElement | null;
      const id = li?.dataset['id'];
      const item = items.find((x) => x.id === id);
      if (!id || !item || item.disabled) return;
      close(true);
      onChoose(id);
    }
  });
  menu.addEventListener('click', (e) => {
    const li = (e.target as HTMLElement).closest<HTMLElement>('[data-id]');
    const item = items.find((x) => x.id === li?.dataset['id']);
    if (!li || !item || item.disabled) return;
    close(true);
    onChoose(item.id);
  });
  menu.addEventListener('focusout', (e) => {
    if (!menu.contains(e.relatedTarget as Node | null)) close(false);
  });
  anchor.insertAdjacentElement('afterend', menu);
  (nodes.find((n) => n.getAttribute('aria-checked') === 'true') ?? nodes[0])?.focus();
}

// ---- build -----------------------------------------------------------------------------------------------

function apiOf(root: HTMLElement): PanelApi | null {
  const state = live.get(root);
  if (!state) return null;
  const { ctx, spec } = state;
  const custom = ctx.state['customOrder'];
  const model = spec.store
    ? spec.store.read(ctx)
    : readModel(
        ctx.xml,
        spec.choice,
        spec.keyOrder
          ? {
              key: ctx.key,
              ...(Array.isArray(custom) ? { customOrder: custom as string[] } : {}),
            }
          : {},
      );
  const order = orderOf(ctx.state, spec.defaultOrder);
  const nameOf = (row: AreaRow): string => {
    const index = model.rows.findIndex((r) => r.id === row.id);
    return row.name.trim()
      ? quoted(ctx.t, row.name.trim())
      : ctx.t('editor.graphic.row.placeholderName', { n: index + 1 });
  };
  const api: PanelApi = {
    ctx,
    root,
    spec,
    model,
    order,
    selected: state.selected,
    commit(next, extra = {}) {
      if (spec.store) {
        const base = spec.store.write(ctx, next, model);
        ctx.edit({
          ...base,
          step: true,
          ...extra,
          ...(base.state || extra.state ? { state: { ...base.state, ...extra.state } } : {}),
        });
        return;
      }
      const key = spec.keyAfter ? spec.keyAfter(next, ctx.key, model) : undefined;
      const xml = spec.xmlAfter ? spec.xmlAfter(next, model, ctx.state) : next.xml;
      const state = { ...ctx.state, ...extra.state };
      const live = spec.liveWarning?.(
        ctx.t,
        { model, key: ctx.key, state: ctx.state },
        { model: next, key: extra.key ?? key ?? ctx.key, state },
      );
      const announce = live ? [extra.announce, live].filter(Boolean).join(' ') : extra.announce;
      ctx.edit({
        xml,
        ...(key ? { key } : {}),
        step: true,
        ...extra,
        ...(announce ? { announce } : {}),
      });
    },
    select(id) {
      setSelection(root, id);
    },
    say: (text) => {
      ctx.announce(text);
    },
    offer(id, wanted) {
      state.offer = { id, wanted };
      ctx.edit({ focus: '[data-gx="offer-yes"]' });
    },
    rowName: nameOf,
    focusRow(id, control = spec.nameless ? 'pen' : 'name') {
      root
        .querySelector<HTMLElement>(
          `.qe-gx-row[data-id="${CSS.escape(id)}"] [data-gx="${control}"]`,
        )
        ?.focus();
    },
  };
  return api;
}

function setSelection(root: HTMLElement, id: string | null): void {
  const state = live.get(root);
  if (!state) return;
  state.selected = id;
  for (const row of Array.from(root.querySelectorAll<HTMLElement>('.qe-gx-row'))) {
    if (row.dataset['id'] === id) row.dataset['selected'] = 'true';
    else delete row.dataset['selected'];
  }
  const last = lastCanvasState.get(root);
  if (last) state.canvas.update({ ...last, selectedId: id });
  const frame = root.closest<HTMLElement>('[data-qe-object]');
  if (frame) setSelectedArea(frame, id);
}

const lastCanvasState = new WeakMap<HTMLElement, Parameters<AreaCanvasHandle['update']>[0]>();

function build(host: HTMLElement, spec: GraphicSpec, ctx: RenderContext): HTMLElement {
  const root = h('div', `qe-gx qe-gx-${spec.id}`);
  const prompt = h('input', 'qe-gx-prompt', { type: 'text', 'data-gx': 'prompt' });
  const canvasHost = h('div', 'qe-gx-canvas');
  const rowsHead = h('h3', 'qe-gx-rowshead', { id: `${ctx.uid}-rows` });
  const list = h('ol', 'qe-gx-rows', { 'aria-labelledby': `${ctx.uid}-rows` });
  const offer = h('div', 'qe-gx-offer', { role: 'group' });
  const section = h('div', 'qe-gx-section');
  const foot = h('div', 'qe-gx-foot');
  const sum = h('span', 'qe-gx-summary', { 'aria-hidden': 'true' });
  const add = h('button', 'qe-gx-add', { type: 'button', 'data-gx': 'add' });
  const tryIt = h('button', 'qe-gx-try', { type: 'button', 'data-gx': 'try' });
  const done = h('button', 'qe-gx-done', { type: 'button', 'data-gx': 'done' });
  foot.append(sum, add, tryIt, done);
  root.append(prompt, canvasHost, rowsHead, list, offer, section, foot);
  host.replaceChildren(root);

  const canvas = createAreaCanvas(canvasHost, {
    // The canvas builds its static labels at once, before `live` knows this root: use the first
    // context's `t` until then (the texts do not depend on the object).
    t: (key, params) => (live.get(root)?.ctx ?? ctx).t(key, params),
    announce: (text) => {
      live.get(root)?.ctx.announce(text);
    },
    onDraw: ({ area, targetId, correctPoint }) => {
      const api = apiOf(root);
      if (!api) return;
      const placed = placeDrawing(api.model, area, targetId, api.order);
      if (correctPoint && spec.withPoint && placed.id)
        placed.model = spec.withPoint(placed.model, placed.id, correctPoint, api.order);
      const n = placed.model.rows.findIndex((r) => r.id === placed.id) + 1;
      api.commit(placed.model, {
        announce: api.ctx.t('editor.graphic.areaDrawn', {
          shape: api.ctx.t(describeShape(area).key, describeShape(area).params),
          n,
        }),
        focus: `.qe-gx-row[data-id="${CSS.escape(placed.id ?? '')}"] [data-gx="${spec.nameless ? 'pen' : 'name'}"]`,
      });
      api.select(placed.id);
    },
    onChange: ({ id, area, correctPoint }) => {
      const api = apiOf(root);
      if (!api || (!area && correctPoint === undefined)) return;
      let next = api.model;
      if (area) next = setArea(next, id, area, api.order);
      if (correctPoint !== undefined && spec.withPoint)
        next = spec.withPoint(next, id, correctPoint, api.order);
      api.commit(next, { step: true });
    },
    onSelect: (id) => {
      apiOf(root)?.select(id);
    },
    onDelete: (id) => {
      const api = apiOf(root);
      if (!api) return;
      const removed = removeRow(api.model, id, api.order, api.spec.allowEmpty === true);
      if (!removed) {
        api.say(api.ctx.t('editor.graphic.row.lastArea'));
        return;
      }
      api.select(null);
      api.commit(removed.model, { announce: api.ctx.t('editor.graphic.row.removed') });
    },
    onCommand: (command, payload) => {
      const api = apiOf(root);
      if (!api) return;
      if (spec.command?.(api, command, payload)) return;
      const row = api.model.rows.find((r) => r.id === api.selected);
      if (command === 'to-atom') api.ctx.selectObject();
      else if (command === 'to-row' && row) api.focusRow(row.id);
      else if (command === 'mark-correct' && row && spec.rowKey) spec.rowKey.toggle(api, row);
      else if ((command === 'row-up' || command === 'row-down') && row)
        move(api, row, command === 'row-up' ? -1 : 1);
      else if (command === 'row-menu' && row)
        api.ctx.openMenu(
          root.querySelector<HTMLElement>(
            `.qe-gx-row[data-id="${CSS.escape(row.id)}"] [data-gx="menu"]`,
          ) ?? root,
        );
    },
  });
  live.set(root, { ctx, spec, selected: null, offer: null, canvas, frame: null });

  // The row menu and the shape menu ask the panel to start the pen or show the coordinates.
  root.addEventListener('qe-gx-pen', (e) => {
    const id = (e as CustomEvent<string>).detail;
    const api = apiOf(root);
    const row = api?.model.rows.find((r) => r.id === id);
    if (api && row) startPen(api, row);
  });
  root.addEventListener('qe-gx-coords', (e) => {
    const id = (e as CustomEvent<string>).detail;
    const api = apiOf(root);
    if (!api) return;
    api.select(id);
    api.say(api.ctx.t('editor.graphic.row.coordinatesInProperties'));
    api.ctx.selectObject();
  });

  const ui = () => live.get(root);

  // ---- the prompt
  prompt.addEventListener('input', () => {
    const state = ui();
    if (state) state.ctx.edit({ xml: setPrompt(state.ctx.xml, prompt.value) });
  });
  prompt.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      ui()?.ctx.selectObject();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const first = root.querySelector<HTMLElement>(
        `.qe-gx-row [data-gx="${spec.nameless ? 'pen' : 'name'}"]`,
      );
      (first ?? canvas.stage).focus();
    }
  });

  // ---- the footer
  add.addEventListener('click', () => {
    const api = apiOf(root);
    if (!api) return;
    addArea(api);
  });
  tryIt.addEventListener('click', () => {
    // Ctrl+Shift+F2 is how the page starts Try it (a capture listener on the sheet).
    root.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'F2',
        ctrlKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  done.addEventListener('click', () => {
    ui()?.ctx.selectObject();
  });

  // ---- rows (delegation)
  list.addEventListener('focusin', (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('.qe-gx-row');
    if (row?.dataset['id']) setSelection(root, row.dataset['id']);
  });
  list.addEventListener('input', (e) => {
    const input = e.target;
    const row = (input as HTMLElement).closest<HTMLElement>('.qe-gx-row');
    if (!(input instanceof HTMLInputElement) || !row?.dataset['id']) return;
    const api = apiOf(root);
    if (!api) return;
    api.commit(setName(api.model, row.dataset['id'], input.value, api.order), { step: false });
  });
  list.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('[data-gx]');
    const row = (e.target as HTMLElement).closest<HTMLElement>('.qe-gx-row');
    const id = row?.dataset['id'];
    const api = apiOf(root);
    if (!button || !id || !api) return;
    const which = button.dataset['gx'];
    const target = api.model.rows.find((r) => r.id === id);
    if (!target) return;
    if (which === 'mark' && spec.rowKey) spec.rowKey.toggle(api, target);
    else if (which === 'pen') startPen(api, target);
    else if (which === 'menu') api.ctx.openMenu(button);
    else if (which === 'shape') openShapeMenu(api, target, button);
  });
  list.addEventListener('keydown', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const rowEl = target.closest<HTMLElement>('.qe-gx-row');
    const id = rowEl?.dataset['id'];
    const api = apiOf(root);
    if (!api || !id) return;
    const row = api.model.rows.find((r) => r.id === id);
    if (!row) return;
    const primary = spec.nameless ? 'pen' : 'name';
    const names = Array.from(
      root.querySelectorAll<HTMLElement>(`.qe-gx-row [data-gx="${primary}"]`),
    );
    const inName = target.dataset['gx'] === primary;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      api.ctx.selectObject();
    } else if (e.key === 'F2') {
      e.preventDefault();
      startPen(api, row);
    } else if (e.key === 'F10' && e.shiftKey) {
      e.preventDefault();
      api.ctx.openMenu(rowEl.querySelector<HTMLElement>('[data-gx="menu"]') ?? target);
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && spec.rowKey) {
      e.preventDefault();
      spec.rowKey.toggle(api, row);
    } else if (e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      move(api, row, e.key === 'ArrowUp' ? -1 : 1);
    } else if (inName) {
      const at = names.indexOf(target);
      if (e.key === 'Enter' && !spec.nameless) {
        e.preventDefault();
        const next = names[at + 1];
        if (next) next.focus();
        else addArea(api);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const to = names[at + (e.key === 'ArrowDown' ? 1 : -1)];
        if (to) {
          e.preventDefault();
          to.focus();
        }
      } else if (
        e.key === 'Backspace' &&
        target instanceof HTMLInputElement &&
        target.value === '' &&
        !row.placed
      ) {
        const removed = removeRow(api.model, id, api.order, api.spec.allowEmpty === true);
        if (!removed) return;
        e.preventDefault();
        const near = names[at - 1] ?? names[at + 1];
        api.commit(removed.model, {
          announce: api.ctx.t('editor.graphic.row.removed'),
          ...(near
            ? {
                focus: `.qe-gx-row[data-id="${CSS.escape(near.closest<HTMLElement>('.qe-gx-row')?.dataset['id'] ?? '')}"] [data-gx="${primary}"]`,
              }
            : {}),
        });
      }
    }
  });

  // ---- the offer (Let students pick up to n / No, replace)
  offer.addEventListener('click', (e) => {
    const state = ui();
    const which = (e.target as HTMLElement).closest('button')?.dataset['gx'];
    const pending = state?.offer;
    const api = apiOf(root);
    if (!state || !pending || !api || !which) return;
    state.offer = null;
    if (which === 'offer-yes' || which === 'offer-no')
      spec.rowKey?.answerOffer?.(api, which, pending.id, pending.wanted);
  });
  offer.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    const state = ui();
    if (state) state.offer = null;
    state?.ctx.edit({});
    state?.ctx.selectObject();
  });

  // R8: a click on a control keeps the focus in the page.
  root.addEventListener('click', (e) => {
    const target = e.target;
    if (
      target instanceof HTMLElement &&
      (document.activeElement === document.body || !document.activeElement)
    )
      target.closest<HTMLElement>('button, input, select, textarea')?.focus();
  });
  return root;
}

function move(api: PanelApi, row: AreaRow, direction: -1 | 1): void {
  const moved = moveRow(
    api.model,
    row.id,
    direction,
    // Graphic order: the rows are the key and the reading order setting stays as it is.
    api.order === 'position' && !api.spec.keyOrder ? 'listed' : api.order,
  );
  if (!moved.moved) {
    api.say(
      api.ctx.t(
        moved.reasonKey ??
          (direction < 0 ? 'editor.page.cmd.alreadyTop' : 'editor.page.cmd.alreadyBottom'),
      ),
    );
    return;
  }
  const index = moved.model.rows.findIndex((r) => r.id === row.id) + 1;
  // The rows on the sheet are the reading order of the areas: moving one chooses "As listed" (grafisch.md 5).
  const listed = api.order === 'position' && api.spec.defaultOrder !== 'position';
  api.commit(moved.model, {
    ...(listed ? { state: { order: 'listed' } } : {}),
    announce: api.ctx.t(listed ? 'editor.graphic.row.movedListed' : 'editor.graphic.row.moved', {
      name: api.rowName(row),
      i: index,
      n: moved.model.rows.length,
    }),
    focus: `.qe-gx-row[data-id="${CSS.escape(row.id)}"] [data-gx="${api.spec.nameless ? 'pen' : 'name'}"]`,
  });
}

function addArea(api: PanelApi): void {
  if (api.spec.add?.(api)) return;
  const added = addRow(api.model, api.order);
  const n = added.model.rows.findIndex((r) => r.id === added.id) + 1;
  api.commit(added.model, {
    announce: api.ctx.t('editor.graphic.row.added', { n }),
    focus: `.qe-gx-row[data-id="${CSS.escape(added.id ?? '')}"] [data-gx="${api.spec.nameless ? 'pen' : 'name'}"]`,
  });
  if (added.id) api.select(added.id);
}

function startPen(api: PanelApi, row: AreaRow): void {
  api.select(row.id);
  const root = roots.get(api.ctx);
  if (root) live.get(root)?.canvas.startPen(row.id);
}

/** The panel root of a render context (set by `renderGraphic`). */
const roots = new WeakMap<RenderContext, HTMLElement>();

function openShapeMenu(api: PanelApi, row: AreaRow, button: HTMLElement): void {
  const { t } = api.ctx;
  const otherWhole = api.model.rows.some((r) => r.id !== row.id && r.area.shape === 'default');
  const items: PopupItem[] = [
    ...SHAPES.map(({ shape, key }): PopupItem => {
      const noWhole = shape === 'default' && (api.spec.noWholePicture || otherWhole);
      return {
        id: `shape:${shape}`,
        label: t(key),
        radio: true,
        checked: row.area.shape === shape,
        ...(noWhole
          ? {
              disabled: true,
              reason: t(
                api.spec.noWholePicture
                  ? 'editor.graphic.row.noWhole'
                  : 'editor.graphic.row.oneWhole',
              ),
            }
          : {}),
      };
    }),
    { id: 'draw', label: t('editor.graphic.row.shapeOnPicture'), separatorBefore: true },
    { id: 'coords', label: t('editor.graphic.row.exactCoordinates') },
  ];
  popupMenu(
    button,
    items,
    (id) => {
      if (id === 'draw') {
        startPen(api, row);
      } else if (id === 'coords') {
        api.select(row.id);
        api.say(t('editor.graphic.row.coordinatesInProperties'));
        api.ctx.selectObject();
      } else if (id.startsWith('shape:')) {
        const result = setShape(
          api.model,
          row.id,
          id.slice(6) as Shape,
          api.order,
          api.spec.noWholePicture === true,
        );
        if (result.reasonKey) {
          api.say(t(result.reasonKey));
          return;
        }
        api.commit(result.model, {
          announce: t('editor.graphic.row.newShape', {
            name: api.rowName(row),
            shape: t(`editor.graphic.shape.name.${id.slice(6)}`),
          }),
          focus: `.qe-gx-row[data-id="${CSS.escape(row.id)}"] [data-gx="shape"]`,
        });
      }
    },
    t('editor.graphic.row.shapeMenu'),
  );
}

// ---- render ----------------------------------------------------------------------------------------------

/** Draws the panel inside `host`; called again after every change, it reuses its elements (R1). */
export function renderGraphic(spec: GraphicSpec, host: HTMLElement, ctx: RenderContext): void {
  const root = host.querySelector<HTMLElement>(':scope > .qe-gx') ?? build(host, spec, ctx);
  const state = live.get(root);
  if (!state) return;
  state.ctx = ctx;
  roots.set(ctx, root);
  const api = apiOf(root);
  if (!api) return;
  const { t } = ctx;
  const { model } = api;

  const prompt = root.querySelector<HTMLInputElement>('.qe-gx-prompt');
  const list = root.querySelector<HTMLElement>('.qe-gx-rows');
  const head = root.querySelector<HTMLElement>('.qe-gx-rowshead');
  const offer = root.querySelector<HTMLElement>('.qe-gx-offer');
  const section = root.querySelector<HTMLElement>('.qe-gx-section');
  const sum = root.querySelector<HTMLElement>('.qe-gx-summary');
  const add = root.querySelector<HTMLButtonElement>('.qe-gx-add');
  const tryIt = root.querySelector<HTMLButtonElement>('.qe-gx-try');
  const done = root.querySelector<HTMLButtonElement>('.qe-gx-done');
  if (!prompt || !list || !head || !offer || !section || !sum || !add || !tryIt || !done) return;

  const promptEl = elementsOf(ctx.xml, 'qti-prompt')[0];
  setValue(prompt, promptOf(ctx.xml));
  setAttr(prompt, 'aria-label', t('editor.interaction.promptLabel'));
  setAttr(prompt, 'placeholder', t('editor.interaction.promptPlaceholder'));
  setReadOnly(prompt, promptEl !== undefined && !isPlainText(promptEl), t);

  if (state.selected && !model.rows.some((r) => r.id === state.selected)) state.selected = null;

  // The picture with its pen.
  const canvasState = {
    image: {
      src: model.image.src,
      alt: model.image.alt,
      width: model.image.width,
      height: model.image.height,
    },
    kind: spec.canvasKind,
    selectedId: state.selected,
    areas: model.rows.map((row, i) => ({
      id: row.id,
      area: row.area,
      name: row.name,
      placed: row.placed,
      ...(spec.canvasArea?.(api, row, i) ?? {}),
    })),
    ...(spec.canvasExtra?.(api) ?? {}),
  };
  lastCanvasState.set(root, canvasState);
  state.canvas.update(canvasState);

  setText(head, t(`editor.graphic.${spec.id}.rows`));
  syncList(
    list,
    model.rows,
    (r) => r.id,
    () => {
      const li = h('li', 'qe-gx-row');
      const num = h('span', 'qe-gx-num', { 'aria-hidden': 'true' });
      const shape = h('button', 'qe-gx-shape', {
        type: 'button',
        'data-gx': 'shape',
        'aria-haspopup': 'menu',
      });
      const name = spec.nameless
        ? h('span', 'qe-gx-desc', { 'data-gx': 'desc' })
        : h('input', 'qe-gx-name', { type: 'text', 'data-gx': 'name' });
      const pen = h('button', 'qe-gx-pen', { type: 'button', 'data-gx': 'pen' });
      const menu = h('button', 'qe-gx-menu', {
        type: 'button',
        'data-gx': 'menu',
        'aria-haspopup': 'menu',
      });
      li.append(num, shape, name, pen, menu);
      return li;
    },
    (li, row, i) => {
      const shapeName = t(`editor.graphic.shape.name.${row.area.shape}`);
      const label = api.rowName(row);
      const n = li.querySelector<HTMLElement>('.qe-gx-num');
      const shape = li.querySelector<HTMLElement>('[data-gx="shape"]');
      const name = li.querySelector<HTMLElement>(
        spec.nameless ? '[data-gx="desc"]' : '[data-gx="name"]',
      );
      const pen = li.querySelector<HTMLElement>('[data-gx="pen"]');
      const menu = li.querySelector<HTMLElement>('[data-gx="menu"]');
      if (!n || !shape || !name || !pen || !menu) return;
      setText(n, String(i + 1));
      setAttr(
        shape,
        'aria-label',
        t('editor.graphic.row.shapeButton', { name: label, shape: shapeName }),
      );
      setText(shape, t(`editor.graphic.shape.icon.${row.area.shape}`));
      if (name instanceof HTMLInputElement) {
        setValue(name, row.name);
        setAttr(name, 'aria-label', t('editor.graphic.row.nameLabel', { n: i + 1 }));
        setAttr(name, 'placeholder', t('editor.graphic.row.namePlaceholder'));
        name.classList.toggle('qe-gx-unnamed', row.name.trim() === '');
      } else setText(name, spec.describe?.(api, row, i) ?? '');
      setAttr(pen, 'aria-label', t('editor.graphic.row.penButton', { name: label }));
      setText(pen, t('editor.graphic.row.pen'));
      setAttr(menu, 'aria-label', t('editor.graphic.row.menuButton', { name: label }));
      setText(menu, '⋯');
      li.classList.toggle('qe-gx-notdrawn', !row.placed);
      if (row.id === state.selected) li.dataset['selected'] = 'true';
      else delete li.dataset['selected'];

      // The key button (hotspot: Mark correct) or "not drawn yet".
      let key = li.querySelector<HTMLElement>('[data-gx="mark"]');
      let note = li.querySelector<HTMLElement>('[data-gx="notdrawn"]');
      if (spec.rowKey && row.placed) {
        note?.remove();
        if (!key) {
          key = h('button', 'qe-gx-mark', { type: 'button', 'data-gx': 'mark' });
          name.insertAdjacentElement('afterend', key);
        }
        const pressed = spec.rowKey.pressed(api, row);
        setAttr(key, 'aria-label', spec.rowKey.label(api, row));
        setAttr(key, 'aria-pressed', pressed ? 'true' : 'false');
        setText(key, spec.rowKey.text(t, pressed));
        li.classList.toggle('qe-gx-correct', pressed);
      } else if (spec.rowKey || !row.placed) {
        // A row that is not drawn says so, also in kinds whose rows have no key button.
        key?.remove();
        if (!note) {
          note = h('span', 'qe-gx-notdrawn-text', { 'data-gx': 'notdrawn' });
          name.insertAdjacentElement('afterend', note);
        }
        setText(note, t(spec.notDrawnKey ?? 'editor.graphic.row.notDrawn'));
        li.classList.remove('qe-gx-correct');
      } else {
        note?.remove();
      }
    },
  );

  // The offer after Mark correct went over the maximum (3a).
  if (state.offer) {
    offer.hidden = false;
    setAttr(offer, 'aria-label', t('editor.interaction.markCorrect.offerLabel'));
    if (offer.children.length === 0) {
      offer.append(
        h('span', 'qe-gx-offer-text'),
        h('button', 'qe-gx-offer-yes', { type: 'button', 'data-gx': 'offer-yes' }),
        h('button', 'qe-gx-offer-no', { type: 'button', 'data-gx': 'offer-no' }),
      );
    }
    const [text, yes, no] = Array.from(offer.children);
    if (text && yes && no) {
      setText(text, t('editor.graphic.offer.text', { count: state.offer.wanted }));
      setText(yes, t('editor.graphic.offer.yes', { count: state.offer.wanted }));
      setText(no, t('editor.graphic.offer.no'));
    }
  } else {
    offer.hidden = true;
    offer.replaceChildren();
  }

  spec.section?.(section, api);
  section.hidden = section.children.length === 0;

  const flags: string[] = [];
  const bare = spec.nameless ? 0 : unnamed(model).length;
  if (bare > 0) flags.push(t('editor.graphic.flag.unnamed', { count: bare }));
  const open = notDrawn(model).length;
  if (open > 0) flags.push(t('editor.graphic.flag.notDrawn', { count: open }));
  flags.push(...(spec.flags?.(api) ?? []));
  setText(sum, [spec.summary(t, model, ctx.key, { ...ctx.state }), ...flags].join(' · '));
  setText(add, t(spec.addLabel ?? 'editor.graphic.add'));
  setText(tryIt, t('editor.graphic.tryIt'));
  setText(done, t('editor.graphic.done'));
  const foot = root.querySelector<HTMLElement>('.qe-gx-foot');
  if (foot) spec.footer?.(foot, api);
}
