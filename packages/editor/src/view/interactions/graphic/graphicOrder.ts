import { createElement, type QtiChild, type XmlElement } from '@qti3-editor/qti-model';
import type { Translate } from '../../types';
import { h } from '../dom';
import type { Binding, InteractionKind, MenuEntry, RenderContext, TryItSpec } from '../kind';
import { elementsOf, textOf, withAttr } from '../model';
import { attachMenu, registerKind } from '../registry';
import {
  addRow,
  duplicateRow,
  type GraphicModel,
  moveRow,
  removeRow,
  pictureElement,
  readModel,
  writeModel,
  writeOrder,
} from './areas';
import { sortByPosition } from './geometry';
import { pictureArgs, pictureDialog } from './hotspot';
import { type GraphicSpec, orderOf, renderGraphic } from './panel';

/**
 * Graphic order, "Put areas of a picture in order" (grafisch.md 4.1, 4.2, 5, 7.4). The rows are the
 * areas IN THE CORRECT ORDER: the key is the order of the rows (like 3a order); with "Only some"
 * (`max-choices` = b) the first b rows. The XML is written in the reading order (By position,
 * As listed or Own order), which is a different thing: AUTH-10 is when it gives the key away.
 */

const GO = 'qti-graphic-order-interaction' as const;
const CHOICE = 'qti-hotspot-choice' as const;

export const KEEP_ORDER = 'data-qte-keep-order';

/** `max-choices`; 0 (or absent) means all areas. */
export function maxOf(xml: XmlElement): number {
  const n = Number.parseInt(xml.attributes['max-choices'] ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** The key of a model whose rows are the key: all rows, or the first `max-choices`. */
export function keyOfRows(model: GraphicModel): string[] {
  const ids = model.rows.map((r) => r.id);
  const max = maxOf(model.xml);
  return max > 0 ? ids.slice(0, max) : ids;
}

/** The rows as they are written (reading order). */
export function writtenIds(
  model: GraphicModel,
  state: Readonly<Record<string, unknown>>,
): string[] {
  const custom = state['customOrder'];
  return writeOrder(
    model.rows,
    orderOf(state, 'position'),
    Array.isArray(custom) ? (custom as string[]) : undefined,
  ).map((r) => r.id);
}

/**
 * AUTH-10: the key equals the beginning of the writing order (at least two areas, and the author
 * did not choose to keep it).
 */
export function givesAwayOrder(
  model: GraphicModel,
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
): boolean {
  if (key.length < 2) return false;
  if (model.xml.attributes[KEEP_ORDER] === 'true') return false;
  const written = writtenIds(model, state);
  return key.every((id, i) => written[i] === id);
}

/** "Mix the order": a fixed reading order that starts with the second area of the key (rows 2, 4, 6, … then 1, 3, 5, …). */
export function mixOrder(model: GraphicModel): {
  xml: XmlElement;
  state: { order: 'custom'; customOrder: string[] };
} {
  const ids = model.rows.map((r) => r.id);
  const odd = ids.filter((_, i) => i % 2 === 1);
  const even = ids.filter((_, i) => i % 2 === 0);
  const customOrder = [...odd, ...even];
  const xml = writeModel({ ...model, customOrder }, 'custom');
  return { xml, state: { order: 'custom', customOrder } };
}

/** *Keep it* / *Warn me again* (`data-qte-keep-order`, kept on export). */
export const setKeepOrder = (xml: XmlElement, on: boolean): XmlElement =>
  withAttr(xml, KEEP_ORDER, on ? 'true' : null);

/** The order setting as an item opens: derived from the XML (grafisch.md 1.1). */
export function readOrderState(root: XmlElement, xml: XmlElement): Record<string, unknown> | null {
  const model = readModel(xml, CHOICE);
  if (model.rows.length === 0) return null;
  const id = xml.attributes['response-identifier'];
  const decl = elementsOf(root, 'qti-response-declaration').find(
    (d) => d.attributes['identifier'] === id,
  );
  const correct = decl ? elementsOf(decl, 'qti-correct-response')[0] : undefined;
  const key = correct ? elementsOf(correct, 'qti-value').map((v) => textOf(v).trim()) : [];
  const shown = readModel(xml, CHOICE, { key }).rows.map((r) => r.id);
  const xmlIds = model.rows.map((r) => r.id);
  const byPosition = sortByPosition(model.rows).map((r) => r.id);
  const same = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && a.every((v, i) => v === b[i]);
  if (same(xmlIds, byPosition)) return { order: 'position' };
  if (same(xmlIds, shown)) return { order: 'listed' };
  return { order: 'custom', customOrder: xmlIds };
}

/** A new graphic order question: prompt, picture and one area that is not drawn yet (the placeholder). */
export function createGraphicOrder(
  responseIdentifier: string,
  args: Record<string, unknown> = {},
): { xml: XmlElement; key: string[] } {
  const base = createElement(GO, { 'response-identifier': responseIdentifier }, [
    createElement('qti-prompt', {}, []),
    pictureElement(pictureArgs(args)),
  ] as unknown as QtiChild<typeof GO>[]);
  const added = addRow(readModel(base, CHOICE), 'position');
  return { xml: added.model.xml, key: added.id ? [added.id] : [] };
}

const declare = (): Binding => ({ baseType: 'identifier', cardinality: 'ordered' });

function onlySome(t: Translate, max: number, count: number): string {
  return max > 0 && max < count
    ? t('editor.graphic.order.onlySome', { count: max })
    : t('editor.graphic.order.all');
}

const spec: GraphicSpec = {
  id: 'order',
  choice: CHOICE,
  canvasKind: 'areas',
  defaultOrder: 'position',
  keyOrder: true,
  canvasArea: (api, _row, index) => {
    const n = keyOfRows(api.model).length;
    return index < n ? { number: index + 1 } : {};
  },
  keyAfter: (after) => keyOfRows(after),
  liveWarning(t, before, after) {
    const was = givesAwayOrder(before.model, before.key, before.state);
    const now = givesAwayOrder(after.model, after.key, after.state);
    return now && !was ? t('editor.graphic.order.auth10Live') : null;
  },
  flags(api) {
    return givesAwayOrder(api.model, api.ctx.key, api.ctx.state)
      ? [api.ctx.t('editor.graphic.order.giveaway')]
      : [];
  },
  summary(t, model, key) {
    const picture = model.image.alt.trim()
      ? t('editor.graphic.pictureOf', { alt: model.image.alt.trim() })
      : t('editor.graphic.pictureNoAlt');
    return t('editor.graphic.order.summary', {
      picture,
      areas: model.rows.length,
      correct: key.length,
      which: onlySome(t, maxOf(model.xml), model.rows.length),
    });
  },
};

// ---- Try it: click the areas in order ---------------------------------------------------------------

const tryIt: TryItSpec = {
  build(host, ctx) {
    const { t, xml } = ctx;
    const model = readModel(xml, CHOICE);
    const picked: string[] = [];
    const group = h('div', 'qe-try-set', {
      role: 'group',
      'aria-label': t('editor.graphic.try.orderLabel'),
    });
    const buttons = model.rows.map((row, i) => {
      const b = h('button', 'qe-try-area', {
        type: 'button',
        'data-id': row.id,
        'aria-pressed': 'false',
      });
      const label = row.name.trim() || t('editor.graphic.row.placeholderName', { n: i + 1 });
      const paint = () => {
        const at = picked.indexOf(row.id);
        b.setAttribute('aria-pressed', at >= 0 ? 'true' : 'false');
        b.textContent = at >= 0 ? `${String(at + 1)}. ${label}` : label;
      };
      paint();
      b.addEventListener('click', () => {
        const at = picked.indexOf(row.id);
        if (at >= 0) picked.splice(at, 1);
        else picked.push(row.id);
        for (const other of buttons) other.paint();
      });
      group.append(b);
      return Object.assign(b, { paint });
    });
    host.append(group);
    return {
      given: () => [...picked],
      fill: () => {
        picked.splice(0, picked.length, ...ctx.key);
        for (const b of buttons) b.paint();
      },
    };
  },
};

export const graphicOrderKind: InteractionKind = {
  element: GO,
  id: 'graphic-order',
  inline: false,
  ownEvents: true,
  create: createGraphicOrder,
  dialog: (args) => pictureDialog('graphic-order', args),
  declare,
  readState: readOrderState,
  summary: (t, xml, key) => spec.summary(t, readModel(xml, CHOICE, { key }), key, {}),
  render: (host: HTMLElement, ctx: RenderContext) => {
    renderGraphic(spec, host, ctx);
  },
  tryIt,
  firstControl: '.qe-gx-prompt',
};

export { spec as graphicOrderSpec };

/** The row menu: like the hotspot one, but moving a row moves the key (the rows are the answer). */
function orderMenu(ctx: RenderContext, anchor: Element | null): MenuEntry[] {
  const rowEl = anchor?.closest<HTMLElement>('.qe-gx-row');
  const id = rowEl?.dataset['id'];
  if (!rowEl || !id) return [];
  const custom = ctx.state['customOrder'];
  const model = readModel(ctx.xml, CHOICE, {
    key: ctx.key,
    ...(Array.isArray(custom) ? { customOrder: custom as string[] } : {}),
  });
  const order = orderOf(ctx.state, 'position');
  const row = model.rows.find((r) => r.id === id);
  if (!row) return [];
  const up = moveRow(model, id, -1, order);
  const down = moveRow(model, id, 1, order);
  const removed = removeRow(model, id, order);
  const copy = duplicateRow(model, id, order);
  const write = (m: GraphicModel, announce?: string) => {
    ctx.edit({ xml: m.xml, key: keyOfRows(m), step: true, ...(announce ? { announce } : {}) });
  };
  const entry = (
    eid: string,
    labelKey: string,
    run: () => void,
    more: Partial<MenuEntry> = {},
  ): MenuEntry => ({ id: eid, labelKey, run, ...more });
  const at = model.rows.findIndex((r) => r.id === id);
  return [
    entry('shapeOnPicture', 'editor.graphic.menu.shapeOnPicture', () => {
      rowEl.closest('.qe-gx')?.dispatchEvent(new CustomEvent('qe-gx-pen', { detail: id }));
    }),
    entry('exactCoordinates', 'editor.graphic.menu.exactCoordinates', () => {
      rowEl.closest('.qe-gx')?.dispatchEvent(new CustomEvent('qe-gx-coords', { detail: id }));
    }),
    entry(
      'moveUp',
      'editor.menu.moveUp',
      () => {
        write(
          up.model,
          ctx.t('editor.graphic.order.moved', { name: row.name, i: at, n: model.rows.length }),
        );
      },
      up.moved ? {} : { disabled: true, reasonKey: up.reasonKey ?? 'editor.menu.reason.top' },
    ),
    entry(
      'moveDown',
      'editor.menu.moveDown',
      () => {
        write(
          down.model,
          ctx.t('editor.graphic.order.moved', {
            name: row.name,
            i: at + 2,
            n: model.rows.length,
          }),
        );
      },
      down.moved
        ? {}
        : { disabled: true, reasonKey: down.reasonKey ?? 'editor.menu.reason.bottom' },
    ),
    entry(
      'duplicate',
      'editor.graphic.menu.duplicate',
      () => {
        if (copy) write(copy.model);
      },
      copy ? {} : { disabled: true, reasonKey: 'editor.graphic.menu.noDuplicate' },
    ),
    entry(
      'deleteArea',
      'editor.graphic.menu.deleteArea',
      () => {
        if (removed) write(removed.model, ctx.t('editor.graphic.row.removed'));
      },
      removed ? {} : { disabled: true, reasonKey: 'editor.graphic.row.lastArea' },
    ),
  ];
}

attachMenu('graphic-order', orderMenu);
registerKind(graphicOrderKind);
