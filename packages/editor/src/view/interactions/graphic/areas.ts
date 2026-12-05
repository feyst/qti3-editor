import { QTI_ASI_NAMESPACE, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { elementsOf, textOf, withAttr, withChildren } from '../model';
import {
  type Area,
  convertShape,
  defaultArea,
  defaultPlaceholder,
  bounds,
  parseCoords,
  type Pt,
  type Shape,
  scaleAll,
  serializeCoords,
  sortByPosition,
  type Unit,
} from './geometry';

/**
 * The areas of a graphic interaction as the editor works with them (grafisch.md sections 2.5, 2.6,
 * 2.8, 5 and 7.1): pure operations between the XML of the interaction (`qti-hotspot-choice` or
 * `qti-associable-hotspot` next to the picture) and `Area`s in pixels of the picture. Every
 * function returns a new model; the node view and the Properties panel use the same ones.
 *
 * Lossless: an area element keeps every attribute this file does not own (`match-max`,
 * `template-identifier`, ...). Coordinates that do not fit their shape (COORDS-01) stay as they
 * were until the author draws the area again.
 */

export type ChoiceName = 'qti-hotspot-choice' | 'qti-associable-hotspot';
export type OrderMode = 'listed' | 'position' | 'custom';

/** Attributes that this file writes itself; all others of an area element are kept. */
const OWNED = new Set(['shape', 'coords', 'hotspot-label', 'data-qte-not-drawn', 'identifier']);

export const NOT_DRAWN = 'data-qte-not-drawn';

/**
 * The description of a picture inside a sentence that puts its own full stop after it: a
 * description that ends with one already does not get a second ("…and Utrecht..", user test #15).
 */
export const altInSentence = (alt: string): string => alt.trim().replace(/[.!?…]+$/u, '');

/** The area element of each graphic interaction that has areas. */
export const CHOICE_OF: Readonly<Record<string, ChoiceName>> = {
  'qti-hotspot-interaction': 'qti-hotspot-choice',
  'qti-graphic-order-interaction': 'qti-hotspot-choice',
  'qti-graphic-associate-interaction': 'qti-associable-hotspot',
  'qti-graphic-gap-match-interaction': 'qti-associable-hotspot',
};

export interface ImageInfo {
  form: 'img' | 'picture' | 'object';
  src: string;
  /** The description (`alt`; for an object its text). Empty when none. */
  alt: string;
  width: number;
  height: number;
  /** The picture has no width and height in the item: the size below is a guess. */
  sizeKnown: boolean;
  /** `data-qte-needs-description="true"` is on it. */
  needsDescription: boolean;
}

export interface AreaRow {
  id: string;
  area: Area;
  /** `hotspot-label`; empty when none (AUTH-09). */
  name: string;
  /** `false`: not drawn yet (`data-qte-not-drawn`): saved as a placeholder in the middle. */
  placed: boolean;
  /** The element as read: attributes this file does not own stay on it. */
  el: XmlElement;
  /** Coordinates that do not fit the shape, kept as they were. */
  raw?: { shape: string; coords: string };
}

export interface GraphicModel {
  xml: XmlElement;
  choice: ChoiceName;
  rows: AreaRow[];
  image: ImageInfo;
  /**
   * The rows are the order of the key, not the order of the XML (graphic order: the rows on the
   * sheet are the answer; the XML is the reading order, written by `writeOrder`).
   */
  display?: boolean;
  /** `Own order`: the ids in the order they are written (`order = 'custom'`). */
  customOrder?: readonly string[];
}

export interface ReadOptions {
  /** Show the rows in the order of this key (the key first, then the rest in XML order). */
  key?: readonly string[];
  customOrder?: readonly string[];
}

const num = (v: string | undefined): number => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) ? n : 0;
};

const isPictureEl = (c: XmlNode): c is XmlElement =>
  c.kind === 'element' && (c.name === 'img' || c.name === 'picture' || c.name === 'object');

/** The picture element of the interaction (or of its stage), and where it is. */
export function imageElement(xml: XmlElement): XmlElement | undefined {
  const own = xml.children.find(isPictureEl);
  if (own) return own;
  const stage = elementsOf(xml, 'qti-position-object-stage')[0];
  return stage?.children.find(isPictureEl);
}

export function readImage(xml: XmlElement): ImageInfo {
  const el = imageElement(xml);
  const none: ImageInfo = {
    form: 'img',
    src: '',
    alt: '',
    width: 600,
    height: 400,
    sizeKnown: false,
    needsDescription: false,
  };
  if (!el) return none;
  const img = el.name === 'picture' ? elementsOf(el, 'img')[0] : el;
  if (!img) return none;
  const w = num(img.attributes['width']);
  const h = num(img.attributes['height']);
  const object = el.name === 'object';
  return {
    form: el.name as ImageInfo['form'],
    src: (object ? img.attributes['data'] : img.attributes['src']) ?? '',
    alt: object ? textOf(img).trim() : (img.attributes['alt'] ?? ''),
    width: w > 0 ? w : 600,
    height: h > 0 ? h : 400,
    sizeKnown: w > 0 && h > 0,
    needsDescription: img.attributes['data-qte-needs-description'] === 'true',
  };
}

/** The image element with changed attributes (width, height, src, alt), for any of the three forms. */
export function withImage(
  xml: XmlElement,
  change: Partial<Pick<ImageInfo, 'src' | 'alt' | 'width' | 'height'>>,
): XmlElement {
  const edit = (img: XmlElement, object: boolean): XmlElement => {
    let next = img;
    if (change.width !== undefined) next = withAttr(next, 'width', String(change.width));
    if (change.height !== undefined) next = withAttr(next, 'height', String(change.height));
    if (change.src !== undefined) next = withAttr(next, object ? 'data' : 'src', change.src);
    if (change.alt !== undefined) {
      if (object) {
        next = withChildren(next, change.alt === '' ? [] : [{ kind: 'text', value: change.alt }]);
      } else {
        next = withAttr(next, 'alt', change.alt);
        // Described now: the marker of an undescribed picture goes.
        next = withAttr(next, 'data-qte-needs-description', change.alt === '' ? 'true' : null);
      }
    }
    return next;
  };
  const apply = (pic: XmlElement): XmlElement => {
    if (pic.name === 'picture') {
      return withChildren(
        pic,
        pic.children.map((c) => (c.kind === 'element' && c.name === 'img' ? edit(c, false) : c)),
      );
    }
    return edit(pic, pic.name === 'object');
  };
  const own = xml.children.findIndex(isPictureEl);
  if (own >= 0) {
    return withChildren(
      xml,
      xml.children.map((c, i) => (i === own && c.kind === 'element' ? apply(c) : c)),
    );
  }
  return withChildren(
    xml,
    xml.children.map((c) =>
      c.kind === 'element' && c.name === 'qti-position-object-stage'
        ? withChildren(
            c,
            c.children.map((s) => (isPictureEl(s) ? apply(s) : s)),
          )
        : c,
    ),
  );
}

/** An empty area element (no attributes yet); `rowElement` writes them. */
export const blankChoice = (name: ChoiceName): XmlElement => ({
  kind: 'element',
  name,
  prefix: null,
  ns: QTI_ASI_NAMESPACE,
  namespaces: {},
  // `match-max` is required on an associable hotspot; 1 is what the editor starts with (ADR 0026).
  attributes: name === 'qti-associable-hotspot' ? { 'match-max': '1' } : {},
  children: [],
});

/** The picture as an element for a new interaction (grafisch.md 7.1: `img` with width and height). */
export function pictureElement(
  info: Pick<ImageInfo, 'src' | 'alt' | 'width' | 'height'>,
): XmlElement {
  const attributes: Record<string, string> = {
    src: info.src,
    alt: info.alt,
    width: String(info.width),
    height: String(info.height),
  };
  if (info.alt === '') attributes['data-qte-needs-description'] = 'true';
  return {
    kind: 'element',
    name: 'img',
    prefix: null,
    ns: QTI_ASI_NAMESPACE,
    namespaces: {},
    attributes,
    children: [],
  };
}

// ---- reading --------------------------------------------------------------------------------------

/** The model of an interaction: its picture and its areas (in document order). */
export function readModel(
  xml: XmlElement,
  choice: ChoiceName,
  options: ReadOptions = {},
): GraphicModel {
  const image = readImage(xml);
  const rows = elementsOf(xml, choice).map((el): AreaRow => {
    const shape = el.attributes['shape'] ?? 'rect';
    const coords = el.attributes['coords'] ?? '';
    const parsed = parseCoords(shape, coords, image.width, image.height);
    const placed = el.attributes[NOT_DRAWN] !== 'true';
    const row: AreaRow = {
      id: el.attributes['identifier'] ?? '',
      area: parsed ?? defaultPlaceholder(image.width, image.height),
      name: el.attributes['hotspot-label'] ?? '',
      placed,
      el,
    };
    if (!parsed) row.raw = { shape, coords };
    return row;
  });
  if (!options.key && !options.customOrder) return { xml, choice, rows, image };
  const model: GraphicModel = { xml, choice, rows, image };
  if (options.customOrder) model.customOrder = options.customOrder;
  if (options.key) {
    // The key first, in its order; rows that are not in it (distractors of "Only some") follow.
    const byId = new Map(rows.map((r) => [r.id, r]));
    const first: AreaRow[] = [];
    for (const id of options.key) {
      const row = byId.get(id);
      if (row && !first.includes(row)) first.push(row);
    }
    model.rows = [...first, ...rows.filter((r) => !first.includes(r))];
    model.display = true;
  }
  return model;
}

// ---- writing --------------------------------------------------------------------------------------

function rowElement(m: GraphicModel, row: AreaRow): XmlElement {
  const attributes: Record<string, string> = {};
  for (const [k, v] of Object.entries(row.el.attributes))
    if (v !== undefined && !OWNED.has(k)) attributes[k] = v;
  attributes['identifier'] = row.id;
  if (row.raw) {
    attributes['shape'] = row.raw.shape;
    attributes['coords'] = row.raw.coords;
  } else {
    attributes['shape'] = row.area.shape;
    attributes['coords'] = serializeCoords(row.area, m.image.width, m.image.height);
  }
  if (row.name !== '') attributes['hotspot-label'] = row.name;
  if (!row.placed) attributes[NOT_DRAWN] = 'true';
  return { ...row.el, attributes };
}

/** HOT-01: "Whole picture" is always written last. */
const defaultsLast = (rows: readonly AreaRow[]): AreaRow[] => [
  ...rows.filter((r) => r.area.shape !== 'default'),
  ...rows.filter((r) => r.area.shape === 'default'),
];

/** Rows in the order they are written (grafisch.md section 5). */
export function writeOrder(
  rows: readonly AreaRow[],
  order: OrderMode,
  custom?: readonly string[],
): AreaRow[] {
  if (order === 'position') return sortByPosition(rows);
  if (order === 'custom' && custom) {
    // A fixed list; rows it does not name keep their place after it.
    const at = (r: AreaRow) => {
      const i = custom.indexOf(r.id);
      return i < 0 ? custom.length : i;
    };
    return defaultsLast(
      rows
        .map((r, i) => ({ r, i }))
        .sort((a, b) => at(a.r) - at(b.r) || a.i - b.i)
        .map((x) => x.r),
    );
  }
  return defaultsLast(rows);
}

/** The XML of the model; areas replace the area elements in place (or follow the picture). */
export function writeModel(m: GraphicModel, order: OrderMode = 'listed'): XmlElement {
  const written = writeOrder(m.rows, order, m.customOrder).map((row) => rowElement(m, row));
  const children: XmlNode[] = [];
  const afterPicture = m.xml.children.findIndex(isPictureEl);
  const hadAreas = m.xml.children.some((x) => x.kind === 'element' && x.name === m.choice);
  const state = { placed: false };
  m.xml.children.forEach((c, i) => {
    if (c.kind === 'element' && c.name === m.choice) {
      if (!state.placed) {
        children.push(...written);
        state.placed = true;
      }
      return;
    }
    children.push(c);
    if (!state.placed && !hadAreas && i === afterPicture) {
      children.push(...written);
      state.placed = true;
    }
  });
  return withChildren(m.xml, state.placed ? children : [...children, ...written]);
}

/** The model after `change` has been written into its XML (so `xml` and `rows` stay in step). */
const rebuild = (m: GraphicModel, rows: AreaRow[], order: OrderMode): GraphicModel => {
  const next = { ...m, rows };
  const out = readModel(writeModel(next, order), m.choice);
  if (!m.display) return m.customOrder ? { ...out, customOrder: m.customOrder } : out;
  // Display rows keep the order they were given in (the key), whatever the XML order is.
  const byId = new Map(out.rows.map((r) => [r.id, r]));
  const same = rows.flatMap((r) => byId.get(r.id) ?? []);
  return {
    ...out,
    rows: same,
    display: true,
    ...(m.customOrder ? { customOrder: m.customOrder } : {}),
  };
};

// ---- identifiers ----------------------------------------------------------------------------------

/** `A1`, `A2`, ...: not used by an area, not the response identifier, never `SCORE`. */
export function freeAreaId(m: GraphicModel, taken: ReadonlySet<string> = new Set()): string {
  const used = new Set([
    ...m.rows.map((r) => r.id),
    ...taken,
    m.xml.attributes['response-identifier'] ?? '',
    'SCORE',
    'MAXSCORE',
  ]);
  for (let n = 1; ; n += 1) {
    const id = `A${String(n)}`;
    if (!used.has(id)) return id;
  }
}

// ---- operations -----------------------------------------------------------------------------------

export interface Edited {
  model: GraphicModel;
  /** The id of the row the gesture is about. */
  id: string | null;
}

/** A new, not drawn area (the placeholder): in front of "Whole picture". */
export function newPlaceholder(m: GraphicModel, name = ''): AreaRow {
  return {
    id: freeAreaId(m),
    area: defaultPlaceholder(m.image.width, m.image.height),
    name,
    placed: false,
    el: blankChoice(m.choice),
  };
}

export function addRow(m: GraphicModel, order: OrderMode = 'listed', row?: AreaRow): Edited {
  const made = row ?? newPlaceholder(m);
  const rows = defaultsLast([...m.rows, made]);
  return { model: rebuild(m, rows, order), id: made.id };
}

/** Removing the last area is refused (the object is never empty). */
export function removeRow(
  m: GraphicModel,
  id: string,
  order: OrderMode = 'listed',
  /** Select point and position object may have no area (select point) at all. */
  allowEmpty = false,
): Edited | null {
  if (m.rows.length <= 1 && !allowEmpty) return null;
  return {
    model: rebuild(
      m,
      m.rows.filter((r) => r.id !== id),
      order,
    ),
    id: null,
  };
}

export const canRemove = (m: GraphicModel): boolean => m.rows.length > 1;

/** Moves a row one place; "Whole picture" cannot go up and nothing goes below it (HOT-01). */
export function moveRow(
  m: GraphicModel,
  id: string,
  direction: -1 | 1,
  order: OrderMode = 'listed',
): { model: GraphicModel; moved: boolean; reasonKey?: string } {
  const from = m.rows.findIndex((r) => r.id === id);
  const to = from + direction;
  const row = m.rows[from];
  const other = m.rows[to];
  if (!row || !other) return { model: m, moved: false };
  if (row.area.shape === 'default' && direction < 0)
    return { model: m, moved: false, reasonKey: 'editor.graphic.row.wholeLast' };
  if (other.area.shape === 'default' && row.area.shape !== 'default')
    return { model: m, moved: false, reasonKey: 'editor.graphic.row.wholeLast' };
  const rows = [...m.rows];
  rows.splice(from, 1);
  rows.splice(to, 0, row);
  return { model: rebuild(m, rows, order), moved: true };
}

export function duplicateRow(
  m: GraphicModel,
  id: string,
  order: OrderMode = 'listed',
): Edited | null {
  const row = m.rows.find((r) => r.id === id);
  if (!row || row.area.shape === 'default') return null;
  const copy: AreaRow = {
    ...row,
    id: freeAreaId(m),
    area: { ...row.area, points: row.area.points.map((p) => ({ ...p })) },
    el: blankChoice(m.choice),
  };
  // Keep the other attributes (match-max, ...) of the original.
  const copyEl: XmlElement = { ...row.el };
  copy.el = copyEl;
  const rows = [...m.rows];
  rows.splice(rows.indexOf(row) + 1, 0, copy);
  return { model: rebuild(m, defaultsLast(rows), order), id: copy.id };
}

export function setName(
  m: GraphicModel,
  id: string,
  name: string,
  order: OrderMode = 'listed',
): GraphicModel {
  return rebuild(
    m,
    m.rows.map((r) => (r.id === id ? { ...r, name } : r)),
    order,
  );
}

/** Changes the geometry of a row; a not drawn row becomes drawn. */
export function setArea(
  m: GraphicModel,
  id: string,
  area: Area,
  order: OrderMode = 'listed',
): GraphicModel {
  return rebuild(
    m,
    m.rows.map((r) => {
      if (r.id !== id) return r;
      const next: AreaRow = { ...r, area, placed: true };
      Reflect.deleteProperty(next, 'raw');
      return next;
    }),
    order,
  );
}

/** Sets (or, with `null`, removes) an attribute that an area element carries and this file does not own (`match-max`, ...). */
export function setRowAttr(
  m: GraphicModel,
  id: string,
  name: string,
  value: string | null,
  order: OrderMode = 'listed',
): GraphicModel {
  return rebuild(
    m,
    m.rows.map((r) => (r.id === id ? { ...r, el: withAttr(r.el, name, value) } : r)),
    order,
  );
}

/** Only one "Whole picture": a second one is refused with a reason (HOT-01). */
export function setShape(
  m: GraphicModel,
  id: string,
  shape: Shape,
  order: OrderMode = 'listed',
  noWhole = false,
): { model: GraphicModel; reasonKey?: string } {
  const row = m.rows.find((r) => r.id === id);
  if (!row) return { model: m };
  // Graphic gap match has no whole-picture area (HOT-01).
  if (shape === 'default' && noWhole) return { model: m, reasonKey: 'editor.graphic.row.noWhole' };
  if (shape === 'default' && m.rows.some((r) => r.id !== id && r.area.shape === 'default'))
    return { model: m, reasonKey: 'editor.graphic.row.oneWhole' };
  const area = shape === 'default' ? defaultArea() : convertShape(row.area, shape, m.image);
  return { model: setArea(m, id, area, order) };
}

/** How the coordinates of one area are written. Percent rounds to whole percent: the area may shift. */
export function setUnit(
  m: GraphicModel,
  id: string,
  unit: Unit,
  order: OrderMode = 'listed',
): GraphicModel {
  const row = m.rows.find((r) => r.id === id);
  if (!row || row.area.shape === 'default') return m;
  return setArea(m, id, { ...row.area, unit }, order);
}

/**
 * A finished drawing goes (grafisch.md 2.5): into the chosen row if that is not drawn yet, else
 * the first row that is not drawn (also the placeholder), else a new row in front of "Whole picture".
 */
export function placeDrawing(
  m: GraphicModel,
  area: Area,
  targetId: string | null,
  order: OrderMode = 'listed',
): Edited & { how: 'target' | 'first' | 'new' } {
  const target = targetId ? m.rows.find((r) => r.id === targetId && !r.placed) : undefined;
  const first = target ?? m.rows.find((r) => !r.placed && r.area.shape !== 'default');
  if (first) {
    return {
      model: setArea(m, first.id, area, order),
      id: first.id,
      how: target ? 'target' : 'first',
    };
  }
  const row: AreaRow = {
    id: freeAreaId(m),
    area,
    name: '',
    placed: true,
    el: blankChoice(m.choice),
  };
  const added = addRow(m, order, row);
  return { ...added, how: 'new' };
}

export interface Scaling {
  model: GraphicModel;
  /** Circles that became free shapes (the proportions were changed). */
  circlesToPoly: number;
  /** Areas that lie outside the new picture (only when the areas did not scale). */
  outside: number;
  /** Extra points (correct points, the place of objects), scaled the same way. */
  points: Pt[];
}

/**
 * The picture gets a new width and height (grafisch.md 2.8). With `scale` the areas move and scale
 * with it; without, coordinates stay and areas that fall outside are counted.
 */
export function resizePicture(
  m: GraphicModel,
  width: number,
  height: number,
  scale: boolean,
  extra: readonly Pt[] = [],
  order: OrderMode = 'listed',
): Scaling {
  const kx = width / m.image.width;
  const ky = height / m.image.height;
  let rows = m.rows;
  let circles = 0;
  let points = [...extra];
  if (scale) {
    const scaled = scaleAll(
      m.rows.map((r) => r.area),
      kx,
      ky,
      extra,
    );
    circles = scaled.circlesToPoly;
    points = scaled.points;
    rows = m.rows.map((r, i) => {
      const area = scaled.areas[i];
      return area ? { ...r, area } : r;
    });
  }
  const resized = withImage(writeModel({ ...m, rows }, order), { width, height });
  const model = readModel(resized, m.choice);
  const outside = scale
    ? 0
    : model.rows.filter((r) => {
        if (r.area.shape === 'default') return false;
        const b = bounds(r.area);
        return b.right > width || b.bottom > height;
      }).length;
  return { model, circlesToPoly: circles, outside, points };
}

/** Rows that lack a name (AUTH-09), not counting "Whole picture"? It counts too: it is read to students. */
export const unnamed = (m: GraphicModel): AreaRow[] => m.rows.filter((r) => r.name.trim() === '');

export const notDrawn = (m: GraphicModel): AreaRow[] => m.rows.filter((r) => !r.placed);
