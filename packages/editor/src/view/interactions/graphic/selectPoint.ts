import { createElement, type QtiChild, type XmlElement } from '@qti3-editor/qti-model';
import type { Translate } from '../../types';
import { maxChoices } from '../choice';
import { h } from '../dom';
import type { Binding, InteractionKind, RenderContext, TryItSpec } from '../kind';
import { elementsOf } from '../model';
import { attachMenu, registerKind } from '../registry';
import { pointMenu } from './pointMenu';
import {
  addRow,
  blankChoice,
  freeAreaId,
  type GraphicModel,
  NOT_DRAWN,
  pictureElement,
  readImage,
  readModel,
  resizePicture,
  writeModel,
} from './areas';
import { registerPictureScaler } from './commands';
import { type Area, circleArea, describeShape, hit, parseCoords, type Pt } from './geometry';
import { pictureArgs, pictureDialog } from './hotspot';
import { type GraphicSpec, type GraphicStore, orderOf, renderGraphic } from './panel';
import {
  areaMapElement,
  assignPoints,
  circleAround,
  entryArea,
  isStandardMap,
  type MapEntry,
  MAPPED,
  parsePoint,
  pixelCoords,
  POINT,
  pointText,
  readAreaMap,
  standardMappedValue,
  withAreaMap,
  withPoint,
} from './points';

/**
 * Select point, "Click a point on a picture" (grafisch.md 4.1, 4.2, 7.3, ADR 0030). The rows are the
 * correct points with their areas; the areas are the `qti-area-map-entry`s of the response
 * declaration, so they live in the editor state (`editor.entries`, one virtual area element each,
 * with `data-qte-point` for its correct point) and are written into the declaration by
 * `syncDeclaration`. The key (`qti-correct-response`) holds the points of the first k rows, k = 1
 * for "One", else `max-choices` (0 = all).
 */

const SELECT_POINT = 'qti-select-point-interaction' as const;
const AREA = 'qti-hotspot-choice' as const;

const isDrawn = (el: XmlElement): boolean => el.attributes[NOT_DRAWN] !== 'true';

/** The virtual area elements the object keeps in its editor state. */
const entriesOf = (state: Readonly<Record<string, unknown>>): XmlElement[] =>
  Array.isArray(state['entries']) ? (state['entries'] as XmlElement[]) : [];

/** The interaction without virtual area elements: what is written into the item body. */
const stripAreas = (xml: XmlElement): XmlElement => ({
  ...xml,
  children: xml.children.filter((c) => !(c.kind === 'element' && c.name === AREA)),
});

/** The model of the object: the real XML plus its virtual area elements, so `areas.ts` works on it. */
export const readPointModel = (xml: XmlElement, state: Readonly<Record<string, unknown>>) =>
  readModel({ ...xml, children: [...xml.children, ...entriesOf(state)] }, AREA);

/** How many points count as the key: 1 for "One", else `max-choices` (0 = every row). */
export function keyCount(xml: XmlElement, rows: number): number {
  const max = maxChoices(xml);
  return max === 0 ? rows : max;
}

/** The key of a model: the points of its first k rows (rows that have no point give none). */
export function keyOfModel(model: GraphicModel, xml: XmlElement): string[] {
  const rows = model.rows.filter((r) => r.placed);
  return rows
    .slice(0, keyCount(xml, rows.length))
    .map((r) => parsePoint(r.el.attributes[POINT]))
    .filter((p): p is Pt => p !== null)
    .map(pointText);
}

/** Writes a model into its parts: the real XML, the virtual area elements and the key. */
export function splitModel(
  model: GraphicModel,
  extra: Readonly<Record<string, unknown>> = {},
): { xml: XmlElement; key: string[]; state: Record<string, unknown> } {
  const xml = stripAreas(model.xml);
  return {
    xml,
    key: keyOfModel(model, xml),
    state: { ...extra, entries: elementsOf(model.xml, AREA) },
  };
}

const setPointOf = (
  model: GraphicModel,
  id: string,
  point: Pt | null,
  order: ReturnType<typeof orderOf>,
): GraphicModel => {
  const rows = model.rows.map((r) => (r.id === id ? { ...r, el: withPoint(r.el, point) } : r));
  return readModel(writeModel({ ...model, rows }, order), model.choice);
};

const store: GraphicStore = {
  read: (ctx) => readPointModel(ctx.xml, ctx.state),
  write: (_ctx, next) => {
    const { xml, key, state } = splitModel(next);
    return { xml, key, state };
  },
};

/** A new select point question: prompt and picture; no area is needed to start. */
export function createSelectPoint(
  responseIdentifier: string,
  args: Record<string, unknown> = {},
): { xml: XmlElement; key: string[] } {
  const xml = createElement(
    SELECT_POINT,
    { 'response-identifier': responseIdentifier, 'max-choices': '1' },
    [createElement('qti-prompt', {}, []), pictureElement(pictureArgs(args))] as unknown as QtiChild<
      typeof SELECT_POINT
    >[],
  );
  return { xml, key: [] };
}

const declare = (xml: XmlElement): Binding => ({
  baseType: 'point',
  cardinality: maxChoices(xml) === 1 ? 'single' : 'multiple',
});

// ---- the declaration -------------------------------------------------------------------------------

const declarationOf = (root: XmlElement, id: string | undefined): XmlElement | undefined =>
  elementsOf(root, 'qti-response-declaration').find((d) => d.attributes['identifier'] === id);

const signature = (entries: readonly XmlElement[]): string =>
  JSON.stringify(
    entries.map((e) => [
      e.attributes['shape'],
      e.attributes['coords'],
      e.attributes[POINT] ?? '',
      e.attributes[NOT_DRAWN] ?? '',
    ]),
  );

/**
 * Editor state from the declaration when the item opens: one virtual area element per
 * `qti-area-map-entry` (with its correct point), or, when there is no area mapping, a circle
 * around each correct point; `base` and `baseK` are what the declaration said, so nothing is
 * written until the author changes something.
 */
function readState(root: XmlElement, xml: XmlElement): Record<string, unknown> {
  const decl = declarationOf(root, xml.attributes['response-identifier']);
  const image = readImage(xml);
  const map = readAreaMap(decl);
  const correct = decl ? elementsOf(decl, 'qti-correct-response')[0] : undefined;
  const values = correct
    ? elementsOf(correct, 'qti-value').map((v) =>
        v.children
          .map((c) => (c.kind === 'text' ? c.value : ''))
          .join('')
          .trim(),
      )
    : [];
  const k = Math.max(1, values.length);
  const items: { shape: string; coords: string; mapped?: string; area: Area | null }[] = map
    ? map.entries.map((e) => ({
        shape: e.shape,
        coords: e.coords,
        mapped: e.mapped,
        area: entryArea(e.shape, e.coords, image.width, image.height),
      }))
    : values
        .map(parsePoint)
        .filter((p): p is Pt => p !== null)
        .map((p) => {
          const area = circleAround(p);
          return { shape: 'circle', coords: pixelCoords(area, image.width, image.height), area };
        });
  const points = assignPoints(
    items.map((i) => i.area),
    values,
  );
  const entries = items.map((item, i) => {
    const el = blankChoice(AREA);
    const attributes: Record<string, string> = {
      identifier: `A${String(i + 1)}`,
      shape: item.shape,
      coords: item.coords,
    };
    const point = points[i];
    if (point) attributes[POINT] = pointText(point);
    if (item.mapped !== undefined) attributes[MAPPED] = item.mapped;
    return { ...el, attributes };
  });
  return {
    entries,
    base: signature(entries),
    baseK: values.length,
    mapStd: isStandardMap(map, k),
  };
}

/**
 * The area mapping follows the rows: every drawn row is an entry; `mapped-value` is the standard one
 * for the number of correct points (ADR 0030) unless the declaration had values of its own (step 4),
 * which are kept. No drawn row: no area mapping.
 */
function syncDeclaration(
  decl: XmlElement,
  xml: XmlElement,
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
): XmlElement {
  const entries = entriesOf(state);
  const changed =
    state['base'] === undefined
      ? entries.length > 0
      : signature(entries) !== state['base'] || key.length !== state['baseK'];
  if (!changed) return decl;
  const drawn = entries.filter(isDrawn);
  if (drawn.length === 0) return withAreaMap(decl, null);
  const image = readImage(xml);
  const existing = readAreaMap(decl);
  const std = state['mapStd'] !== false;
  const k = Math.max(1, key.length);
  const attributes =
    std || !existing ? { 'default-value': '0', 'upper-bound': '1' } : existing.attributes;
  const mapEntries: MapEntry[] = drawn.map((e) => {
    const shape = e.attributes['shape'] ?? 'rect';
    const coords = e.attributes['coords'] ?? '';
    const area = parseCoords(shape, coords, image.width, image.height);
    return {
      shape,
      coords: area ? pixelCoords(area, image.width, image.height) : coords,
      mapped: std ? standardMappedValue(k) : (e.attributes[MAPPED] ?? standardMappedValue(k)),
    };
  });
  return withAreaMap(decl, areaMapElement(attributes, mapEntries));
}

// ---- the panel ---------------------------------------------------------------------------------------

const pickText = (t: Translate, max: number): string =>
  max === 1
    ? t('editor.graphic.pointPick.one')
    : max === 0
      ? t('editor.graphic.pointPick.any')
      : t('editor.graphic.pointPick.upTo', { count: max });

/** A key (T) or a click: the correct point here. In an area it goes to that area, else a new circle. */
function putPoint(
  api: Parameters<NonNullable<GraphicSpec['command']>>[0],
  x: number,
  y: number,
  areaId: string | null | undefined,
): void {
  const p: Pt = { x: Math.round(x), y: Math.round(y) };
  const rows = api.model.rows.filter((r) => r.placed);
  const target =
    api.model.rows.find((r) => r.id === areaId) ??
    rows.find((r) => r.area.shape === 'default' || hit(r.area, p.x, p.y));
  if (target) {
    api.commit(setPointOf(api.model, target.id, p, api.order), {
      announce: api.ctx.t('editor.graphic.point.set', {
        n: api.model.rows.findIndex((r) => r.id === target.id) + 1,
        x: p.x,
        y: p.y,
      }),
    });
    return;
  }
  // No area here: a new row with a circle around the point.
  const id = freeAreaId(api.model);
  const el = withPoint(
    {
      ...blankChoice(AREA),
      attributes: { identifier: id, shape: 'circle', coords: '' },
    },
    p,
  );
  const added = addRow(api.model, api.order, {
    id,
    area: circleArea(p, 30),
    name: '',
    placed: true,
    el,
  });
  api.commit(added.model, {
    announce: api.ctx.t('editor.graphic.point.added', {
      n: added.model.rows.findIndex((r) => r.id === id) + 1,
      x: p.x,
      y: p.y,
    }),
  });
}

export const selectPointSpec: GraphicSpec = {
  id: 'select-point',
  choice: AREA,
  canvasKind: 'select-point',
  defaultOrder: 'listed',
  nameless: true,
  allowEmpty: true,
  store,
  describe(api, row) {
    const shape = describeShape(row.area);
    const text = row.placed
      ? api.ctx.t(shape.key, shape.params)
      : api.ctx.t('editor.graphic.row.notDrawn');
    const point = parsePoint(row.el.attributes[POINT]);
    return point
      ? `${text} · ${api.ctx.t('editor.graphic.point.correctAt', { x: point.x, y: point.y })}`
      : `${text} · ${api.ctx.t('editor.graphic.point.noPoint')}`;
  },
  canvasArea: (_api, row) => {
    const point = parsePoint(row.el.attributes[POINT]);
    return { scoring: true, correctPoint: point };
  },
  withPoint: setPointOf,
  command(api, command, payload) {
    if (command !== 'correct-point') return false;
    const row = api.model.rows.find((r) => r.id === (payload?.areaId ?? api.selected));
    if (payload?.x !== undefined && payload.y !== undefined) {
      putPoint(api, payload.x, payload.y, payload.areaId);
      return true;
    }
    // T on an area without point: the point goes to the middle of the area.
    if (row?.placed) {
      const middle = row.area.points[0] ?? { x: 0, y: 0 };
      putPoint(api, middle.x, middle.y, row.id);
      return true;
    }
    return false;
  },
  summary(t, model, key) {
    const picture = model.image.alt.trim()
      ? t('editor.graphic.pictureOf', { alt: model.image.alt.trim() })
      : t('editor.graphic.pictureNoAlt');
    return t('editor.graphic.selectPoint.summary', {
      picture,
      areas: model.rows.filter((r) => r.placed).length,
      points: key.length,
      pick: pickText(t, maxChoices(model.xml)),
    });
  },
};

// ---- Try it: click a point -----------------------------------------------------------------------------

const tryIt: TryItSpec = {
  build(host, ctx) {
    const { t, xml } = ctx;
    const model = readPointModel(xml, ctx.state);
    const { image } = model;
    const max = maxChoices(xml);
    const areas = model.rows.filter((r) => r.placed).map((r) => r.area);
    const given: Pt[] = [];
    const wrap = h('div', 'qe-try-point');
    const stage = h('div', 'qe-try-stage', {
      tabindex: '0',
      role: 'application',
      'aria-roledescription': t('editor.graphic.try.pictureRole'),
      'aria-label': t('editor.graphic.try.pictureLabel', { alt: image.alt }),
    });
    stage.style.width = `${String(image.width)}px`;
    stage.style.height = `${String(image.height)}px`;
    const img = h('img', 'qe-try-img', { src: image.src, alt: '', 'aria-hidden': 'true' });
    img.style.width = '100%';
    img.style.height = '100%';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${String(image.width)} ${String(image.height)}`);
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('qe-try-svg');
    stage.append(img, svg);
    const info = h('ul', 'qe-try-info');
    const show = h('input', 'qe-try-show', { type: 'checkbox' });
    const showLabel = h('label', 'qe-try-showlabel');
    showLabel.append(show, document.createTextNode(t('editor.graphic.try.showCorrect')));
    const pen: Pt = { x: Math.round(image.width / 2), y: Math.round(image.height / 2) };
    const draw = () => {
      svg.replaceChildren();
      const ns = 'http://www.w3.org/2000/svg';
      if (show.checked) {
        for (const area of areas) {
          const a = areaShape(area, ns);
          if (a) svg.append(a);
        }
      }
      for (const p of given) {
        const c = document.createElementNS(ns, 'circle');
        c.setAttribute('cx', String(p.x));
        c.setAttribute('cy', String(p.y));
        c.setAttribute('r', '6');
        c.setAttribute('class', 'qe-try-dot');
        svg.append(c);
      }
      info.replaceChildren();
      for (const p of given) {
        const at = areas.findIndex((a) => a.shape === 'default' || hit(a, p.x, p.y));
        const li = h('li', 'qe-try-line');
        li.textContent =
          at >= 0
            ? t('editor.graphic.try.inside', { x: p.x, y: p.y, n: at + 1 })
            : t('editor.graphic.try.outside', { x: p.x, y: p.y });
        info.append(li);
      }
    };
    const put = (p: Pt) => {
      const point = { x: Math.round(p.x), y: Math.round(p.y) };
      if (max === 1) given.splice(0, given.length, point);
      else if (max === 0 || given.length < max) given.push(point);
      else given.splice(0, given.length, ...given.slice(1), point);
      draw();
    };
    stage.addEventListener('click', (e) => {
      const r = stage.getBoundingClientRect();
      const sx = r.width > 0 ? image.width / r.width : 1;
      const sy = r.height > 0 ? image.height / r.height : 1;
      put({ x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy });
    });
    stage.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 10 : 1;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        put({ ...pen });
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'ArrowLeft') pen.x = Math.max(0, pen.x - step);
        if (e.key === 'ArrowRight') pen.x = Math.min(image.width, pen.x + step);
        if (e.key === 'ArrowUp') pen.y = Math.max(0, pen.y - step);
        if (e.key === 'ArrowDown') pen.y = Math.min(image.height, pen.y + step);
      }
    });
    show.addEventListener('change', draw);
    wrap.append(stage, showLabel, info);
    host.append(wrap);
    draw();
    return {
      given: () => given.map(pointText),
      fill: () => {
        given.splice(
          0,
          given.length,
          ...ctx.key.map(parsePoint).filter((p): p is Pt => p !== null),
        );
        draw();
      },
    };
  },
};

function areaShape(area: Area, ns: string): Element | null {
  const make = (tag: string, attrs: Record<string, string>) => {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.setAttribute('class', 'qe-try-area-shape');
    return el;
  };
  const p0 = area.points[0] ?? { x: 0, y: 0 };
  const p1 = area.points[1] ?? p0;
  switch (area.shape) {
    case 'rect':
      return make('rect', {
        x: String(Math.min(p0.x, p1.x)),
        y: String(Math.min(p0.y, p1.y)),
        width: String(Math.abs(p1.x - p0.x)),
        height: String(Math.abs(p1.y - p0.y)),
      });
    case 'circle':
      return make('circle', { cx: String(p0.x), cy: String(p0.y), r: String(area.r ?? 0) });
    case 'ellipse':
      return make('ellipse', {
        cx: String(p0.x),
        cy: String(p0.y),
        rx: String(area.rx ?? 0),
        ry: String(area.ry ?? 0),
      });
    case 'poly':
      return make('polygon', {
        points: area.points.map((q) => `${String(q.x)},${String(q.y)}`).join(' '),
      });
    default:
      return null;
  }
}

// ---- the kind ---------------------------------------------------------------------------------------

export const selectPointKind: InteractionKind = {
  element: SELECT_POINT,
  id: 'select-point',
  inline: false,
  ownEvents: true,
  create: createSelectPoint,
  dialog: (args) => pictureDialog('select-point', args),
  declare: (xml) => declare(xml),
  readState,
  syncDeclaration,
  summary: (t, xml, key, state) =>
    selectPointSpec.summary(t, readPointModel(xml, state ?? {}), key, { ...state }),
  render: (host: HTMLElement, ctx: RenderContext) => {
    renderGraphic(selectPointSpec, host, ctx);
  },
  tryIt,
  firstControl: '.qe-gx-prompt',
};

// ---- scaling with the picture (2.8) -----------------------------------------------------------------

registerPictureScaler(SELECT_POINT, {
  points: () => [],
  apply: () => ({}),
  resize(node, width, height, scale) {
    const xml = node.attrs['xml'] as XmlElement;
    const state = (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {};
    const model = readPointModel(xml, state);
    // The correct points scale with the areas: they are the extra points of the scaling.
    const withPoints = model.rows.filter((r) => parsePoint(r.el.attributes[POINT]) !== null);
    const extra = withPoints.map((r) => parsePoint(r.el.attributes[POINT]) as Pt);
    const out = resizePicture(model, width, height, scale, extra, 'listed');
    let n = 0;
    const rows = out.model.rows.map((r) => {
      const had = withPoints.find((w) => w.id === r.id);
      if (!had) return r;
      const p = out.points[n];
      n += 1;
      return p ? { ...r, el: withPoint(r.el, p) } : r;
    });
    const scaled = readModel(writeModel({ ...out.model, rows }, 'listed'), AREA);
    const parts = splitModel(scaled, state);
    return {
      attrs: { xml: parts.xml, key: parts.key, editor: { ...state, ...parts.state } },
      circlesToPoly: out.circlesToPoly,
      outside: out.outside,
    };
  },
});

attachMenu('select-point', pointMenu(store, false));
registerKind(selectPointKind);
