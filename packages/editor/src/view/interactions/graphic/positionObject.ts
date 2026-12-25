import { closeHistory } from '@tiptap/pm/history';
import { Plugin } from '@tiptap/pm/state';
import {
  createElement,
  type QtiChild,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import type { Translate } from '../../types';
import { h } from '../dom';
import type { Binding, InteractionKind, RenderContext, TryItSpec } from '../kind';
import { elementsOf, withAttr, withChildren } from '../model';
import { attachMenu, registerKind, registerPlugin } from '../registry';
import {
  altInSentence,
  blankChoice,
  type GraphicModel,
  NOT_DRAWN,
  pictureElement,
  readImage,
  readModel,
  resizePicture,
  setArea,
  writeModel,
} from './areas';
import { registerPictureScaler } from './commands';
import { type Area, circleArea, convertShape, type Pt, scaleRadius } from './geometry';
import { pictureArgs, pictureDialog } from './hotspot';
import { type GraphicSpec, type GraphicStore, renderGraphic } from './panel';
import { pointMenu } from './pointMenu';
import {
  areaMapElement,
  entryArea,
  isStandardMap,
  MAPPED,
  parsePoint,
  POINT,
  pointText,
  readAreaMap,
  standardMappedValue,
  withAreaMap,
} from './points';
import { resolveMediaSrc } from '../../mediaSrc';

/**
 * Position object, "Place an object on a picture" (grafisch.md 4.1, 4.2, 7.7). The stage is the
 * frame; every `qti-position-object-interaction` inside it is an object, shown as a row. The place
 * of an object is a circle around its correct point (`x,y,tolerance`): the row's area is that
 * circle, and the declaration of the object gets the correct point and an area mapping with one
 * circle entry. As with select point the rows are virtual area elements in the editor state
 * (`editor.entries`, one per object, `identifier` = the response identifier of the object).
 */

const STAGE = 'qti-position-object-stage' as const;
const OBJECT = 'qti-position-object-interaction' as const;
const AREA = 'qti-hotspot-choice' as const;
const DEFAULT_TOLERANCE = 60;

const objectsOf = (xml: XmlElement): XmlElement[] => elementsOf(xml, OBJECT);
const ridOf = (obj: XmlElement): string => obj.attributes['response-identifier'] ?? '';

/**
 * How each object is scored, in the editor state of the stage (walkthrough graphic 2026-12-24, K5):
 * every `qti-position-object-interaction` has its own response, so its own way of scoring and its
 * own points, as any other question. `objectScoring[rid]` holds `scoring` and `points`.
 */
export const OBJECT_SCORING = 'objectScoring';
const SCORING_KEYS = ['scoring', 'points'] as const;
type ObjectScoring = Record<string, Record<string, unknown>>;

const scoringMap = (state: Readonly<Record<string, unknown>>): ObjectScoring => {
  const v = state[OBJECT_SCORING];
  return typeof v === 'object' && v !== null ? (v as ObjectScoring) : {};
};

/** The scoring state of object `rid` (`scoring`, `points`); empty when never chosen. */
export function objectScoringOf(
  state: Readonly<Record<string, unknown>>,
  rid: string,
): Record<string, unknown> {
  return { ...scoringMap(state)[rid] };
}

/** The stage state with the scoring keys of `change` set for object `rid` (other keys are ignored). */
export function withObjectScoring(
  state: Readonly<Record<string, unknown>>,
  rid: string,
  change: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const own: Record<string, unknown> = { ...scoringMap(state)[rid] };
  for (const k of SCORING_KEYS) if (k in change) own[k] = change[k];
  return { ...state, [OBJECT_SCORING]: { ...scoringMap(state), [rid]: own } };
}

/** Is `rid` an object on this stage? */
export function stageHolds(stage: XmlElement, rid: string): boolean {
  return stage.name === STAGE && objectsOf(stage).some((o) => ridOf(o) === rid);
}

/** The response identifiers of the objects of a stage, in order. */
export const objectIdsOf = (stage: XmlElement): string[] => objectsOf(stage).map(ridOf);

/**
 * The points of the whole stage: the sum over its objects (`none` gives 0, the others their
 * points, 1 when not set). With an area map that is not the standard form the item may say more;
 * the Scoring view has the exact highest score.
 */
export function stagePoints(stage: XmlElement, state: Readonly<Record<string, unknown>>): number {
  return objectsOf(stage).reduce((sum, obj) => {
    const own = objectScoringOf(state, ridOf(obj));
    if (own['scoring'] === 'none') return sum;
    const n = own['points'];
    return sum + (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 1);
  }, 0);
}

const entriesOf = (state: Readonly<Record<string, unknown>>): XmlElement[] =>
  Array.isArray(state['entries']) ? (state['entries'] as XmlElement[]) : [];

const isArea = (c: XmlNode): c is XmlElement => c.kind === 'element' && c.name === AREA;

/** The stage without virtual rows. */
const stripAreas = (xml: XmlElement): XmlElement => ({
  ...xml,
  children: xml.children.filter((c) => !isArea(c)),
});

const circleOf = (x: number, y: number, r: number): string =>
  `${String(Math.round(x))},${String(Math.round(y))},${String(Math.max(1, Math.round(r)))}`;

/** A row for each object: the stored one, or a placeholder (not placed yet). */
function rowsFor(xml: XmlElement, state: Readonly<Record<string, unknown>>): XmlElement[] {
  const have = new Map(entriesOf(state).map((e) => [e.attributes['identifier'] ?? '', e]));
  return objectsOf(xml).map((obj) => {
    const rid = ridOf(obj);
    const stored = have.get(rid);
    if (stored) return stored;
    const el = blankChoice(AREA);
    return {
      ...el,
      attributes: { identifier: rid, shape: 'circle', coords: '', [NOT_DRAWN]: 'true' },
    };
  });
}

export const readPositionModel = (xml: XmlElement, state: Readonly<Record<string, unknown>>) =>
  readModel({ ...xml, children: [...xml.children, ...rowsFor(xml, state)] }, AREA);

/** The row as the declaration will have it: a circle around the point, the point the centre. */
function normalise(model: GraphicModel): GraphicModel {
  const rows = model.rows.map((r) => {
    if (!r.placed) return r;
    const circle = r.area.shape === 'circle' ? r.area : convertShape(r.area, 'circle', model.image);
    const centre = circle.points[0] ?? { x: 0, y: 0 };
    return {
      ...r,
      area: { ...circle, unit: 'px' as const },
      el: withAttr(r.el, POINT, pointText(centre)),
    };
  });
  return readModel(writeModel({ ...model, rows }, 'listed'), AREA);
}

/** Splits a model into the stage (objects in row order) and the editor state. */
export function splitPositionModel(
  model: GraphicModel,
  extra: Readonly<Record<string, unknown>> = {},
): { xml: XmlElement; state: Record<string, unknown> } {
  const rows = normalise(model);
  const entries = elementsOf(rows.xml, AREA);
  const real = stripAreas(rows.xml);
  const byRid = new Map(objectsOf(real).map((o) => [ridOf(o), o]));
  const order = entries
    .map((e) => byRid.get(e.attributes['identifier'] ?? ''))
    .filter((o): o is XmlElement => o !== undefined);
  let n = 0;
  const children: XmlNode[] = [];
  for (const c of real.children) {
    if (c.kind === 'element' && c.name === OBJECT) {
      const next = order[n];
      n += 1;
      if (next) children.push(next);
    } else children.push(c);
  }
  return { xml: withChildren(real, children), state: { ...extra, entries } };
}

const store: GraphicStore = {
  read: (ctx) => readPositionModel(ctx.xml, ctx.state),
  write: (ctx, next) => {
    const { xml, state } = splitPositionModel(next);
    return { xml, key: [], state: { ...ctx.state, ...state } };
  },
};

// ---- creating an object and adding one ----------------------------------------------------------------

const objectElement = (
  rid: string,
  picture: { src: string; alt: string; width: number; height: number },
): XmlElement =>
  createElement(OBJECT, { 'response-identifier': rid, 'max-choices': '1' }, [
    pictureElement(picture),
  ] as unknown as QtiChild<typeof OBJECT>[]);

/** A new stage: its picture and one object that is not placed yet (the object's picture is described later, ALT-01). */
export function createPositionObject(
  responseIdentifier: string,
  args: Record<string, unknown> = {},
): { xml: XmlElement; key: string[] } {
  const xml = createElement(STAGE, {}, [
    pictureElement(pictureArgs(args)),
    objectElement(responseIdentifier, { src: '', alt: '', width: 60, height: 60 }),
  ] as unknown as QtiChild<typeof STAGE>[]);
  return { xml, key: [] };
}

const declare = (xml: XmlElement): Binding => ({
  baseType: 'point',
  cardinality:
    (Number.parseInt(xml.attributes['max-choices'] ?? '1', 10) || 0) === 1 ? 'single' : 'multiple',
});

// ---- the declaration of each object --------------------------------------------------------------------

interface ObjectState {
  scoring?: unknown;
  points?: unknown;
  point: Pt | null;
  tol: number;
  base: string | null;
  std: boolean;
  mapped: string | null;
}

const objectSig = (point: Pt | null, tol: number): string =>
  point ? `${pointText(point)}|${String(tol)}` : '';

const declarationOf = (root: XmlElement, id: string): XmlElement | undefined =>
  elementsOf(root, 'qti-response-declaration').find((d) => d.attributes['identifier'] === id);

function readState(root: XmlElement, stage: XmlElement): Record<string, unknown> {
  const image = readImage(stage);
  const entries: XmlElement[] = [];
  const bases: Record<string, string> = {};
  const std: Record<string, boolean> = {};
  for (const obj of objectsOf(stage)) {
    const rid = ridOf(obj);
    const decl = declarationOf(root, rid);
    const map = readAreaMap(decl);
    const correct = decl ? elementsOf(decl, 'qti-correct-response')[0] : undefined;
    const value = correct
      ? elementsOf(correct, 'qti-value')[0]
          ?.children.map((c) => (c.kind === 'text' ? c.value : ''))
          .join('')
      : undefined;
    const point = parsePoint(value);
    const first = map?.entries[0];
    const area = first ? entryArea(first.shape, first.coords, image.width, image.height) : null;
    const tol = area?.shape === 'circle' ? (area.r ?? DEFAULT_TOLERANCE) : DEFAULT_TOLERANCE;
    const el = blankChoice(AREA);
    const attributes: Record<string, string> = { identifier: rid };
    if (point) {
      attributes['shape'] = 'circle';
      attributes['coords'] = circleOf(point.x, point.y, tol);
      attributes[POINT] = pointText(point);
    } else {
      attributes['shape'] = 'circle';
      attributes['coords'] = '';
      attributes[NOT_DRAWN] = 'true';
    }
    if (first) attributes[MAPPED] = first.mapped;
    entries.push({ ...el, attributes });
    bases[rid] = objectSig(point, tol);
    std[rid] = isStandardMap(map, 1);
  }
  return { entries, bases, std };
}

/** Each object of the stage as its own question: key, state and declaration (itemBridge). */
function expand(
  stage: XmlElement,
  _key: readonly string[],
  state: Readonly<Record<string, unknown>>,
): { xml: XmlElement; key: string[] | null; state: Record<string, unknown> }[] {
  const rows = new Map(rowsFor(stage, state).map((e) => [e.attributes['identifier'] ?? '', e]));
  const bases = (state['bases'] as Record<string, string> | undefined) ?? {};
  const std = (state['std'] as Record<string, boolean> | undefined) ?? {};
  return objectsOf(stage).map((obj) => {
    const rid = ridOf(obj);
    const row = rows.get(rid);
    const drawn = row !== undefined && row.attributes[NOT_DRAWN] !== 'true';
    const point = drawn ? parsePoint(row.attributes[POINT]) : null;
    const image = readImage(stage);
    const area = row
      ? entryArea(
          row.attributes['shape'] ?? 'circle',
          row.attributes['coords'] ?? '',
          image.width,
          image.height,
        )
      : null;
    const tol = area?.shape === 'circle' ? (area.r ?? DEFAULT_TOLERANCE) : DEFAULT_TOLERANCE;
    const own: ObjectState = {
      // How this object is scored and its points (Properties, Scoring), K5.
      ...objectScoringOf(state, rid),
      point,
      tol,
      base: bases[rid] ?? null,
      std: std[rid] !== false,
      mapped: row?.attributes[MAPPED] ?? null,
    };
    // The page keeps one correct point per object. The correct response stays as the item has it when
    // the point was not touched, and when the object may be placed more than once (max-choices over 1:
    // the response then lists several points the page does not model): `null` = the editor does not manage it.
    const untouched = row !== undefined && own.base !== null && objectSig(point, tol) === own.base;
    const several = (obj.attributes['max-choices'] ?? '1') !== '1';
    const key = untouched || several ? null : point ? [pointText(point)] : [];
    return { xml: obj, key, state: { ...own } };
  });
}

/** The declaration of an object: the area mapping is one circle around the correct point. */
function syncObjectDeclaration(
  decl: XmlElement,
  _xml: XmlElement,
  _key: readonly string[],
  state: Readonly<Record<string, unknown>>,
): XmlElement {
  const point = (state['point'] as Pt | null | undefined) ?? null;
  const tol = typeof state['tol'] === 'number' ? state['tol'] : DEFAULT_TOLERANCE;
  const base = (state['base'] as string | null | undefined) ?? null;
  const changed = base === null ? point !== null : objectSig(point, tol) !== base;
  if (!changed) return decl;
  if (!point) return withAreaMap(decl, null);
  const existing = readAreaMap(decl);
  const std = state['std'] !== false || !existing;
  const mapped = std
    ? standardMappedValue(1)
    : ((state['mapped'] as string | null | undefined) ?? standardMappedValue(1));
  return withAreaMap(
    decl,
    areaMapElement(std ? { 'default-value': '0', 'upper-bound': '1' } : existing.attributes, [
      { shape: 'circle', coords: circleOf(point.x, point.y, tol), mapped },
    ]),
  );
}

// ---- the panel ---------------------------------------------------------------------------------------

const pickText = (t: Translate, max: number): string =>
  max === 1
    ? t('editor.graphic.positionPick.once')
    : max === 0
      ? t('editor.graphic.positionPick.any')
      : t('editor.graphic.positionPick.upTo', { count: max });

const imageAltOf = (obj: XmlElement | undefined): string => {
  const img = obj ? elementsOf(obj, 'img')[0] : undefined;
  return img?.attributes['alt']?.trim() ?? '';
};

export const positionSpec: GraphicSpec = {
  id: 'position',
  choice: AREA,
  canvasKind: 'position-object',
  defaultOrder: 'listed',
  nameless: true,
  addLabel: 'editor.graphic.position.addObject',
  // The row says it once, in the object's own word (doorloop grafisch 2026-12-24, K2).
  notDrawnKey: 'editor.graphic.position.notPlaced',
  store,
  add(api) {
    // The picture of the new object comes first (a description is needed, ALT-01).
    api.root.dispatchEvent(new CustomEvent('qe-add-object', { bubbles: true }));
    return true;
  },
  describe(api, row, index) {
    const alt = imageAltOf(objectsOf(api.ctx.xml)[index]);
    const label = alt || api.ctx.t('editor.graphic.position.objectLabel', { n: index + 1 });
    const c = row.area.shape === 'circle' ? row.area : null;
    return row.placed && c
      ? `${label} · ${api.ctx.t('editor.graphic.position.placedAt', {
          x: c.points[0]?.x ?? 0,
          y: c.points[0]?.y ?? 0,
          tol: c.r ?? DEFAULT_TOLERANCE,
        })}`
      : label;
  },
  canvasArea: (_api, row) => ({
    scoring: true,
    correctPoint: parsePoint(row.el.attributes[POINT]),
  }),
  withPoint(model, id, point) {
    if (!point) return model;
    return placeObject(model, id, point);
  },
  command(api, command, payload) {
    if (command !== 'correct-point' || payload?.x === undefined || payload.y === undefined)
      return false;
    const rows = api.model.rows;
    const target =
      rows.find((r) => r.id === (payload.areaId ?? api.selected)) ??
      rows.find((r) => !r.placed) ??
      rows[0];
    if (!target) return false;
    const next = placeObject(api.model, target.id, { x: payload.x, y: payload.y });
    const n = next.rows.findIndex((r) => r.id === target.id) + 1;
    api.commit(next, {
      announce: api.ctx.t('editor.graphic.position.set', {
        n,
        x: Math.round(payload.x),
        y: Math.round(payload.y),
        tol: placedCircle(next, target.id)?.r ?? DEFAULT_TOLERANCE,
      }),
    });
    api.select(target.id);
    return true;
  },
  summary(t, model) {
    const picture = model.image.alt.trim()
      ? t('editor.graphic.pictureOf', { alt: altInSentence(model.image.alt) })
      : t('editor.graphic.pictureNoAlt');
    const max = Number.parseInt(objectsOf(model.xml)[0]?.attributes['max-choices'] ?? '1', 10);
    return t('editor.graphic.position.objectSummary', {
      picture,
      objects: model.rows.length,
      placed: model.rows.filter((r) => r.placed).length,
      pick: pickText(t, Number.isFinite(max) ? max : 1),
    });
  },
};

const placedCircle = (model: GraphicModel, id: string): Area | null => {
  const row = model.rows.find((r) => r.id === id);
  return row?.area.shape === 'circle' ? row.area : null;
};

/** The object `id` goes to `p`: a circle around it with the tolerance it had, else the default. */
function placeObject(model: GraphicModel, id: string, p: Pt): GraphicModel {
  const point = { x: Math.round(p.x), y: Math.round(p.y) };
  const row = model.rows.find((r) => r.id === id);
  if (!row) return model;
  const r0 =
    row.placed && row.area.shape === 'circle'
      ? (row.area.r ?? DEFAULT_TOLERANCE)
      : DEFAULT_TOLERANCE;
  // `setArea` draws the area (and drops coordinates that did not fit), then the point follows.
  const drawn = setArea(model, id, circleArea(point, r0), 'listed');
  const rows = drawn.rows.map((r) =>
    r.id === id ? { ...r, el: withAttr(r.el, POINT, pointText(point)) } : r,
  );
  return readModel(writeModel({ ...drawn, rows }, 'listed'), AREA);
}

// ---- Try it: click where the object goes ----------------------------------------------------------------

const tryIt: TryItSpec = {
  build(host, ctx) {
    const { t, xml } = ctx;
    const model = readPositionModel(xml, ctx.state);
    const { image } = model;
    const objects = objectsOf(xml);
    const places = new Map<string, Pt>();
    const wrap = h('div', 'qe-try-point');
    const choose = h('select', 'qe-try-object', { 'aria-label': t('editor.graphic.try.which') });
    objects.forEach((obj, i) => {
      const option = h('option', '', { value: ridOf(obj) });
      option.textContent =
        imageAltOf(obj) || t('editor.graphic.position.objectLabel', { n: i + 1 });
      choose.append(option);
    });
    const stage = h('div', 'qe-try-stage', {
      tabindex: '0',
      role: 'application',
      'aria-roledescription': t('editor.graphic.try.pictureRole'),
      'aria-label': t('editor.graphic.try.position'),
    });
    stage.style.width = `${String(image.width)}px`;
    stage.style.height = `${String(image.height)}px`;
    const img = h('img', 'qe-try-img', {
      src: resolveMediaSrc(image.src),
      alt: '',
      'aria-hidden': 'true',
    });
    img.style.width = '100%';
    img.style.height = '100%';
    const layer = h('div', 'qe-try-dots', { 'aria-hidden': 'true' });
    stage.append(img, layer);
    const info = h('ul', 'qe-try-info');
    const pen: Pt = { x: Math.round(image.width / 2), y: Math.round(image.height / 2) };
    const correct = new Map(
      model.rows.map((r) => [r.id, r.area.shape === 'circle' ? r.area : null] as const),
    );
    const draw = () => {
      layer.replaceChildren();
      info.replaceChildren();
      for (const [rid, p] of places) {
        const dot = h('span', 'qe-try-dot-at');
        dot.style.left = `${String(p.x)}px`;
        dot.style.top = `${String(p.y)}px`;
        layer.append(dot);
        const c = correct.get(rid);
        const centre = c?.points[0];
        if (c && centre) {
          const distance = Math.round(Math.hypot(p.x - centre.x, p.y - centre.y));
          const li = h('li', 'qe-try-line');
          const i = objects.findIndex((o) => ridOf(o) === rid);
          li.textContent = t('editor.graphic.try.distance', {
            name: imageAltOf(objects[i]) || t('editor.graphic.position.objectLabel', { n: i + 1 }),
            distance,
            tol: c.r ?? DEFAULT_TOLERANCE,
          });
          info.append(li);
        }
      }
    };
    const put = (p: Pt) => {
      places.set(choose.value, { x: Math.round(p.x), y: Math.round(p.y) });
      draw();
    };
    stage.addEventListener('click', (e) => {
      const r = stage.getBoundingClientRect();
      put({
        x: (e.clientX - r.left) * (r.width > 0 ? image.width / r.width : 1),
        y: (e.clientY - r.top) * (r.height > 0 ? image.height / r.height : 1),
      });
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
    wrap.append(...(objects.length > 1 ? [choose] : []), stage, info);
    host.append(wrap);
    return {
      given: () => [...places.values()].slice(0, 1).map(pointText),
      responses: () => {
        const out: Record<string, string[]> = {};
        for (const obj of objects) {
          const p = places.get(ridOf(obj));
          out[ridOf(obj)] = p ? [pointText(p)] : [];
        }
        return out;
      },
      fill: () => {
        places.clear();
        for (const r of model.rows) {
          const c = r.area.shape === 'circle' ? r.area.points[0] : undefined;
          if (r.placed && c) places.set(r.id, c);
        }
        draw();
      },
    };
  },
};

// ---- the kinds ----------------------------------------------------------------------------------------------

export const positionObjectKind: InteractionKind = {
  element: STAGE,
  id: 'position-object',
  inline: false,
  ownEvents: true,
  create: createPositionObject,
  dialog: (args) => pictureDialog('position-object', args),
  declare,
  readState,
  expand,
  summary: (t, xml, key, state) =>
    positionSpec.summary(t, readPositionModel(xml, state ?? {}), key, { ...state }),
  render: (host: HTMLElement, ctx: RenderContext) => {
    renderGraphic(positionSpec, host, ctx);
  },
  tryIt,
  firstControl: '.qe-gx-prompt',
};

/** The object inside the stage: it has no panel of its own, only a declaration (itemBridge). */
export const positionObjectItem: InteractionKind = {
  element: OBJECT,
  id: 'position-object-item',
  inline: false,
  create: () => ({
    xml: objectElement('RESPONSE', { src: '', alt: '', width: 60, height: 60 }),
    key: [],
  }),
  declare,
  syncDeclaration: syncObjectDeclaration,
  summary: () => '',
  render: () => undefined,
  firstControl: '.qe-gx-prompt',
};

/**
 * "Add object…": the same insert command, with the stage as `pos`. After the picture dialog the
 * command comes back here and adds an object (an interaction with its own declaration) to the stage.
 */
export const addObjectKind: InteractionKind = {
  element: 'qti-position-object-add',
  id: 'position-object-add',
  inline: false,
  create: () => ({
    xml: objectElement('RESPONSE', { src: '', alt: '', width: 60, height: 60 }),
    key: [],
  }),
  dialog: (args) => {
    const dialog = pictureDialog('position-object-add', args);
    return dialog && typeof args['pos'] === 'number' ? { ...dialog, pos: args['pos'] } : dialog;
  },
  declare,
  summary: () => '',
  render: () => undefined,
  firstControl: '.qe-gx-prompt',
  insert(view, env, responseIdentifier, args) {
    const pos = args['pos'];
    const node = typeof pos === 'number' ? view.state.doc.nodeAt(pos) : null;
    const xml = node?.attrs['xml'] as XmlElement | undefined;
    if (typeof pos !== 'number' || !node || !xml || xml.name !== STAGE) return { ok: true };
    const taken = new Set(objectsOf(xml).map(ridOf));
    let rid = responseIdentifier;
    for (let n = 2; taken.has(rid); n += 1) rid = `${responseIdentifier}_${String(n)}`;
    const next = withChildren(xml, [...xml.children, objectElement(rid, pictureArgs(args))]);
    view.dispatch(
      closeHistory(view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, xml: next })),
    );
    env.callbacks.announce(env.t('editor.graphic.position.objectAdded', { n: taken.size + 1 }));
    return { ok: true };
  },
};

// ---- scaling with the picture (2.8) ----------------------------------------------------------------------

registerPictureScaler(STAGE, {
  points: () => [],
  apply: () => ({}),
  resize(node, width, height, scale) {
    const xml = node.attrs['xml'] as XmlElement;
    const state = (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {};
    const model = readPositionModel(xml, state);
    // The tolerance scales with the smaller factor; the places scale with the picture (never an oval).
    const out = resizePicture(model, width, height, scale, [], 'listed');
    const kx = width / model.image.width;
    const ky = height / model.image.height;
    const rows = out.model.rows.map((r, i) => {
      const before = model.rows[i];
      if (!scale || !before || !before.placed || before.area.shape !== 'circle') return r;
      const centre = before.area.points[0] ?? { x: 0, y: 0 };
      const area = circleArea(
        { x: Math.round(centre.x * kx), y: Math.round(centre.y * ky) },
        scaleRadius(before.area.r ?? DEFAULT_TOLERANCE, kx, ky),
      );
      return { ...r, area };
    });
    const scaled = readModel(writeModel({ ...out.model, rows }, 'listed'), AREA);
    const parts = splitPositionModel(scaled, state);
    return {
      attrs: { xml: parts.xml, editor: { ...state, ...parts.state } },
      circlesToPoly: 0,
      outside: out.outside,
    };
  },
});

// "Add object…" in the panel asks the page (a plugin hears it on the sheet and opens the picture dialog).
registerPlugin(
  (env) =>
    new Plugin({
      view(view) {
        const onAdd = (e: Event) => {
          const frame = (e.target as HTMLElement).closest<HTMLElement>('[data-qe-object]');
          if (!frame) return;
          let at = -1;
          view.state.doc.descendants((_n, pos) => {
            if (at < 0 && view.nodeDOM(pos) === frame) at = pos;
            return at < 0;
          });
          if (at < 0) return;
          const dialog = addObjectKind.dialog?.({ pos: at });
          if (dialog) env.callbacks.requestDialog(dialog);
        };
        view.dom.addEventListener('qe-add-object', onAdd);
        return {
          destroy: () => {
            view.dom.removeEventListener('qe-add-object', onAdd);
          },
        };
      },
    }),
);

attachMenu('position-object', pointMenu(store, false));
registerKind(positionObjectKind);
registerKind(positionObjectItem);
registerKind(addObjectKind);
