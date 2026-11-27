/**
 * Geometry of the graphic interactions (grafisch.md section 2): areas in pixels of the picture as it
 * stands in the item, hit testing, scaling, shape conversion, coordinate (de)serialisation and the
 * reading-order sort. Pure functions, no DOM; shared by the editor, Try it, validation and step 4
 * (area mapping).
 */

export type Shape = 'rect' | 'circle' | 'ellipse' | 'poly' | 'default';
export type Unit = 'px' | 'pct';

export interface Pt {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

/**
 * An area, always in pixels of the picture (also when it is written in percent: `unit` only says
 * how `coords` is written).
 * - `rect`: `points` = [top-left, bottom-right]
 * - `circle`: `points` = [centre], `r`
 * - `ellipse`: `points` = [centre], `rx`, `ry` (outdated, COORDS-01)
 * - `poly`: `points` = the vertices, not closed (at least 3)
 * - `default`: no geometry (the whole picture)
 */
export interface Area {
  shape: Shape;
  unit: Unit;
  points: Pt[];
  r?: number;
  rx?: number;
  ry?: number;
}

export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const CIRCLE_RADIUS = 30;

const round = (n: number): number => Math.round(n);
const pt = (x: number, y: number): Pt => ({ x, y });

// ---- construction ---------------------------------------------------------------------------------

export function rectArea(a: Pt, b: Pt, unit: Unit = 'px'): Area {
  return {
    shape: 'rect',
    unit,
    points: [
      pt(Math.min(a.x, b.x), Math.min(a.y, b.y)),
      pt(Math.max(a.x, b.x), Math.max(a.y, b.y)),
    ],
  };
}

export const circleArea = (c: Pt, r: number = CIRCLE_RADIUS, unit: Unit = 'px'): Area => ({
  shape: 'circle',
  unit,
  points: [pt(c.x, c.y)],
  r,
});

export const ellipseArea = (c: Pt, rx: number, ry: number, unit: Unit = 'px'): Area => ({
  shape: 'ellipse',
  unit,
  points: [pt(c.x, c.y)],
  rx,
  ry,
});

export const polyArea = (points: readonly Pt[], unit: Unit = 'px'): Area => ({
  shape: 'poly',
  unit,
  points: points.map((p) => pt(p.x, p.y)),
});

export const defaultArea = (): Area => ({ shape: 'default', unit: 'pct', points: [] });

/** The shape for a finished pen drawing: 1 point is a circle, 2 a rectangle, 3 or more a free shape. */
export function areaFromPoints(points: readonly Pt[]): Area | null {
  if (points.length === 0) return null;
  if (points.length === 1) return circleArea(points[0] as Pt);
  if (points.length === 2) return rectArea(points[0] as Pt, points[1] as Pt);
  return polyArea(points);
}

/** The placeholder of a new question: a rectangle around the middle of the picture. */
export function defaultPlaceholder(width: number, height: number): Area {
  const w = Math.max(2, round(width / 4));
  const h = Math.max(2, round(height / 4));
  const cx = round(width / 2);
  const cy = round(height / 2);
  return rectArea(
    pt(cx - round(w / 2), cy - round(h / 2)),
    pt(cx + round(w / 2), cy + round(h / 2)),
  );
}

export const cloneArea = (a: Area): Area => ({
  ...a,
  points: a.points.map((p) => pt(p.x, p.y)),
});

// ---- bounds and points ---------------------------------------------------------------------------

export function bounds(area: Area, size?: Size): Bounds {
  switch (area.shape) {
    case 'default':
      return { left: 0, top: 0, right: size?.width ?? 0, bottom: size?.height ?? 0 };
    case 'circle': {
      const c = area.points[0] ?? pt(0, 0);
      const r = area.r ?? 0;
      return { left: c.x - r, top: c.y - r, right: c.x + r, bottom: c.y + r };
    }
    case 'ellipse': {
      const c = area.points[0] ?? pt(0, 0);
      const rx = area.rx ?? 0;
      const ry = area.ry ?? 0;
      return { left: c.x - rx, top: c.y - ry, right: c.x + rx, bottom: c.y + ry };
    }
    case 'rect':
    case 'poly': {
      const xs = area.points.map((p) => p.x);
      const ys = area.points.map((p) => p.y);
      return {
        left: Math.min(...xs),
        top: Math.min(...ys),
        right: Math.max(...xs),
        bottom: Math.max(...ys),
      };
    }
  }
}

/**
 * The points of an area for Page Down and the handles (grafisch.md 2.3): `rect` 2 (the two corners),
 * `circle` 2 (centre, a point on the edge), `ellipse` 3 (centre, half width, half height), `poly` n.
 */
export function pointsOf(area: Area): Pt[] {
  switch (area.shape) {
    case 'default':
      return [];
    case 'rect':
      return area.points.map((p) => pt(p.x, p.y));
    case 'circle': {
      const c = area.points[0] ?? pt(0, 0);
      return [pt(c.x, c.y), pt(c.x + (area.r ?? 0), c.y)];
    }
    case 'ellipse': {
      const c = area.points[0] ?? pt(0, 0);
      return [pt(c.x, c.y), pt(c.x + (area.rx ?? 0), c.y), pt(c.x, c.y + (area.ry ?? 0))];
    }
    case 'poly':
      return area.points.map((p) => pt(p.x, p.y));
  }
}

/** The area with its `index`-th point (see {@link pointsOf}) at `to`. */
export function movePoint(area: Area, index: number, to: Pt): Area {
  const next = cloneArea(area);
  switch (area.shape) {
    case 'rect': {
      const p = next.points[index];
      if (p) {
        p.x = to.x;
        p.y = to.y;
      }
      return rectArea(next.points[0] as Pt, next.points[1] as Pt, area.unit);
    }
    case 'circle': {
      const c = next.points[0] as Pt;
      if (index === 0) {
        c.x = to.x;
        c.y = to.y;
      } else next.r = Math.max(1, Math.round(Math.hypot(to.x - c.x, to.y - c.y)));
      return next;
    }
    case 'ellipse': {
      const c = next.points[0] as Pt;
      if (index === 0) {
        c.x = to.x;
        c.y = to.y;
      } else if (index === 1) next.rx = Math.max(1, Math.abs(to.x - c.x));
      else next.ry = Math.max(1, Math.abs(to.y - c.y));
      return next;
    }
    case 'poly': {
      const p = next.points[index];
      if (p) {
        p.x = to.x;
        p.y = to.y;
      }
      return next;
    }
    case 'default':
      return next;
  }
}

/** The area moved by (dx, dy), kept inside the picture. */
export function translate(area: Area, dx: number, dy: number, size: Size): Area {
  if (area.shape === 'default') return area;
  const b = bounds(area, size);
  const mx = Math.min(Math.max(dx, -b.left), size.width - b.right);
  const my = Math.min(Math.max(dy, -b.top), size.height - b.bottom);
  const next = cloneArea(area);
  for (const p of next.points) {
    p.x += mx;
    p.y += my;
  }
  return next;
}

/** Grows or shrinks an area with the arrow keys; `null` for a free shape (resized point by point). */
export function resize(area: Area, dx: number, dy: number): Area | null {
  switch (area.shape) {
    case 'rect': {
      const [a, b] = area.points as [Pt, Pt];
      const br = pt(Math.max(a.x + 1, b.x + dx), Math.max(a.y + 1, b.y + dy));
      return rectArea(a, br, area.unit);
    }
    case 'circle':
      return { ...cloneArea(area), r: Math.max(1, (area.r ?? 0) + dx + dy) };
    case 'ellipse':
      return {
        ...cloneArea(area),
        rx: Math.max(1, (area.rx ?? 0) + dx),
        ry: Math.max(1, (area.ry ?? 0) + dy),
      };
    default:
      return null;
  }
}

// ---- hit testing --------------------------------------------------------------------------------

function inPoly(points: readonly Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const a = points[i] as Pt;
    const b = points[j] as Pt;
    // on an edge counts as inside
    const cross = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
    if (
      cross === 0 &&
      x >= Math.min(a.x, b.x) &&
      x <= Math.max(a.x, b.x) &&
      y >= Math.min(a.y, b.y) &&
      y <= Math.max(a.y, b.y)
    )
      return true;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Whether (x, y) lies in the area (edges count). `default` is always true. */
export function hit(area: Area, x: number, y: number): boolean {
  switch (area.shape) {
    case 'default':
      return true;
    case 'rect': {
      const b = bounds(area);
      return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
    }
    case 'circle': {
      const c = area.points[0] ?? pt(0, 0);
      return Math.hypot(x - c.x, y - c.y) <= (area.r ?? 0);
    }
    case 'ellipse': {
      const c = area.points[0] ?? pt(0, 0);
      const rx = area.rx ?? 0;
      const ry = area.ry ?? 0;
      if (rx === 0 || ry === 0) return false;
      return ((x - c.x) / rx) ** 2 + ((y - c.y) / ry) ** 2 <= 1;
    }
    case 'poly':
      return area.points.length >= 3 && inPoly(area.points, x, y);
  }
}

/** The index of the first area that is hit (document order wins on overlap, info 7.4), or -1. */
export function firstIndex(areas: readonly Area[], x: number, y: number): number {
  return areas.findIndex((a) => hit(a, x, y));
}

/** The first area that is hit. */
export function first(areas: readonly Area[], x: number, y: number): Area | undefined {
  return areas[firstIndex(areas, x, y)];
}

const centreOf = (b: Bounds): Pt =>
  pt(round((b.left + b.right) / 2), round((b.top + b.bottom) / 2));

/**
 * A point inside the area: its middle when that lies inside, else the point inside the area nearest
 * to the middle (4 px grid over the bounding box; needed for concave shapes).
 */
export function interior(area: Area, size?: Size): Pt {
  const b = bounds(area, size);
  const c = centreOf(b);
  if (area.shape === 'default' || hit(area, c.x, c.y)) return c;
  let best: Pt | null = null;
  let bestD = Infinity;
  for (let y = Math.ceil(b.top); y <= b.bottom; y += 4) {
    for (let x = Math.ceil(b.left); x <= b.right; x += 4) {
      if (!hit(area, x, y)) continue;
      const d = Math.hypot(x - c.x, y - c.y);
      if (d < bestD) {
        bestD = d;
        best = pt(x, y);
      }
    }
  }
  return best ?? c;
}

// ---- coordinates --------------------------------------------------------------------------------

const POLY_STEPS = 8;

/** A circle or ellipse as a polygon of eight points. */
export function roundToPoly(area: Area): Area {
  const c = area.points[0] ?? pt(0, 0);
  const rx = area.shape === 'circle' ? (area.r ?? 0) : (area.rx ?? 0);
  const ry = area.shape === 'circle' ? (area.r ?? 0) : (area.ry ?? 0);
  const points: Pt[] = [];
  for (let i = 0; i < POLY_STEPS; i += 1) {
    const a = (2 * Math.PI * i) / POLY_STEPS;
    points.push(pt(round(c.x + rx * Math.cos(a)), round(c.y + ry * Math.sin(a))));
  }
  return polyArea(points, area.unit);
}

const num = (token: string): { value: number; pct: boolean } | null => {
  const t = token.trim();
  const m = /^(-?\d+(?:\.\d+)?)(%?)$/.exec(t);
  return m ? { value: Number(m[1]), pct: m[2] === '%' } : null;
};

/**
 * `coords` of a `shape` as an area in pixels. `null` when the text does not fit the shape
 * (COORDS-01): the caller keeps the element and reports it. A closed polygon (first point
 * repeated at the end, as written by {@link serializeCoords}) is opened again.
 */
export function parseCoords(
  shape: string,
  coords: string,
  width: number,
  height: number,
): Area | null {
  if (shape === 'default') return { shape: 'default', unit: 'pct', points: [] };
  if (shape !== 'rect' && shape !== 'circle' && shape !== 'ellipse' && shape !== 'poly')
    return null;
  const tokens = coords
    .split(',')
    .map(num)
    .filter((n): n is { value: number; pct: boolean } => n !== null);
  if (tokens.length !== coords.split(',').length) return null;
  const unit: Unit = tokens.some((t) => t.pct) ? 'pct' : 'px';
  const short = Math.min(width, height);
  const x = (i: number) => {
    const t = tokens[i] as { value: number; pct: boolean };
    return t.pct ? (t.value / 100) * width : t.value;
  };
  const y = (i: number) => {
    const t = tokens[i] as { value: number; pct: boolean };
    return t.pct ? (t.value / 100) * height : t.value;
  };
  const r = (i: number) => {
    const t = tokens[i] as { value: number; pct: boolean };
    return t.pct ? (t.value / 100) * short : t.value;
  };
  switch (shape) {
    case 'rect':
      if (tokens.length !== 4) return null;
      return rectArea(pt(x(0), y(1)), pt(x(2), y(3)), unit);
    case 'circle':
      if (tokens.length !== 3) return null;
      return circleArea(pt(x(0), y(1)), r(2), unit);
    case 'ellipse':
      if (tokens.length !== 4) return null;
      return ellipseArea(pt(x(0), y(1)), x(2), y(3), unit);
    default: {
      if (tokens.length < 6 || tokens.length % 2 !== 0) return null;
      const points: Pt[] = [];
      for (let i = 0; i < tokens.length; i += 2) points.push(pt(x(i), y(i + 1)));
      const firstPoint = points[0] as Pt;
      const lastPoint = points[points.length - 1] as Pt;
      if (points.length > 3 && firstPoint.x === lastPoint.x && firstPoint.y === lastPoint.y)
        points.pop();
      return polyArea(points, unit);
    }
  }
}

/**
 * `coords` as written in the item. Whole pixels, or whole percent (XSD pattern `[0-9]+%?`): x and
 * the half widths against the width, y against the height, the radius against the short side. A
 * polygon is closed (first point repeated); `default` is always `0,0,100%,100%` (ADR 0011).
 */
export function serializeCoords(area: Area, width: number, height: number): string {
  if (area.shape === 'default') return '0,0,100%,100%';
  const short = Math.min(width, height);
  const px = area.unit === 'px';
  const x = (v: number) => (px ? String(round(v)) : `${String(round((v / width) * 100))}%`);
  const y = (v: number) => (px ? String(round(v)) : `${String(round((v / height) * 100))}%`);
  const r = (v: number) => (px ? String(round(v)) : `${String(round((v / short) * 100))}%`);
  switch (area.shape) {
    case 'rect': {
      const b = bounds(area);
      return [x(b.left), y(b.top), x(b.right), y(b.bottom)].join(',');
    }
    case 'circle': {
      const c = area.points[0] ?? pt(0, 0);
      return [x(c.x), y(c.y), r(area.r ?? 0)].join(',');
    }
    case 'ellipse': {
      const c = area.points[0] ?? pt(0, 0);
      return [x(c.x), y(c.y), x(area.rx ?? 0), y(area.ry ?? 0)].join(',');
    }
    case 'poly': {
      const closed = [...area.points, area.points[0] as Pt];
      return closed.flatMap((p) => [x(p.x), y(p.y)]).join(',');
    }
  }
}

/** Percent writes a position as the nearest whole percent: the area as it comes back from the item. */
export function snapToPercent(area: Area, width: number, height: number): Area {
  return (
    parseCoords(
      area.shape,
      serializeCoords({ ...area, unit: 'pct' }, width, height),
      width,
      height,
    ) ?? area
  );
}

// ---- scaling and shape conversion -----------------------------------------------------------------

/** What scaling returns: the areas, the extra points (correct points, object places) and the count of circles that became free shapes. */
export interface Scaled {
  areas: Area[];
  points: Pt[];
  circlesToPoly: number;
}

/**
 * Scales areas and extra points (correct points, the place of objects) to a new picture size
 * (grafisch.md 2.8). Whole pixels; a circle radius goes with the smaller factor; an ellipse keeps its
 * axes; with kx ≠ ky a circle first becomes a polygon of eight points (never an ellipse).
 */
export function scaleAll(
  areas: readonly Area[],
  kx: number,
  ky: number,
  extra: readonly Pt[] = [],
): Scaled {
  let circlesToPoly = 0;
  const scaled = areas.map((area): Area => {
    if (area.shape === 'default') return area;
    let a = area;
    if (a.shape === 'circle' && kx !== ky) {
      a = roundToPoly(a);
      circlesToPoly += 1;
    }
    const next = cloneArea(a);
    for (const p of next.points) {
      p.x = round(p.x * kx);
      p.y = round(p.y * ky);
    }
    if (next.shape === 'circle') next.r = Math.max(1, round((next.r ?? 0) * Math.min(kx, ky)));
    if (next.shape === 'ellipse') {
      next.rx = Math.max(1, round((next.rx ?? 0) * kx));
      next.ry = Math.max(1, round((next.ry ?? 0) * ky));
    }
    return next;
  });
  return {
    areas: scaled,
    points: extra.map((p) => pt(round(p.x * kx), round(p.y * ky))),
    circlesToPoly,
  };
}

/** A radius or tolerance scaled with the picture. */
export const scaleRadius = (r: number, kx: number, ky: number): number =>
  Math.max(1, round(r * Math.min(kx, ky)));

/**
 * The area as another shape, in the same place (grafisch.md 2.6): to `rect` the bounding rectangle,
 * to `circle` the middle of the bounding box with half the short side as radius, `rect` to `poly` the
 * four corners, `circle`/`ellipse` to `poly` eight points, to `default` the whole picture.
 */
export function convertShape(area: Area, to: Shape, size?: Size): Area {
  if (area.shape === to) return cloneArea(area);
  if (to === 'default') return { shape: 'default', unit: area.unit, points: [] };
  const b = bounds(area, size);
  switch (to) {
    case 'rect':
      return rectArea(
        pt(round(b.left), round(b.top)),
        pt(round(b.right), round(b.bottom)),
        area.unit,
      );
    case 'circle':
      return circleArea(
        centreOf(b),
        Math.max(1, round(Math.min(b.right - b.left, b.bottom - b.top) / 2)),
        area.unit,
      );
    case 'ellipse':
      return ellipseArea(
        centreOf(b),
        Math.max(1, round((b.right - b.left) / 2)),
        Math.max(1, round((b.bottom - b.top) / 2)),
        area.unit,
      );
    case 'poly':
      if (area.shape === 'circle' || area.shape === 'ellipse') return roundToPoly(area);
      return polyArea(
        [pt(b.left, b.top), pt(b.right, b.top), pt(b.right, b.bottom), pt(b.left, b.bottom)],
        area.unit,
      );
  }
}

// ---- reading order -------------------------------------------------------------------------------

const middleOf = (area: Area): Pt => {
  if (area.shape === 'poly' && area.points.length > 0) {
    const n = area.points.length;
    return pt(
      area.points.reduce((s, p) => s + p.x, 0) / n,
      area.points.reduce((s, p) => s + p.y, 0) / n,
    );
  }
  const b = bounds(area);
  return pt((b.left + b.right) / 2, (b.top + b.bottom) / 2);
};

/**
 * The position sort of grafisch.md section 5 (fixed and repeatable): the middle of each area (free
 * shape: the mean of its points); sorted on y, then x, then row number (the index in `items`); then
 * rows of the picture are made: an area joins the running row when its y is at most `tol` more than the
 * y of the first area of that row (`tol` = half the mean height of the areas, at least 10 px); inside
 * a row on x, then row number. `default` areas ("whole picture") always go last (HOT-01).
 */
export function sortByPosition<T extends { area: Area }>(items: readonly T[]): T[] {
  const entries = items.map((item, index) => ({ item, index, c: middleOf(item.area) }));
  const normal = entries.filter((e) => e.item.area.shape !== 'default');
  const defaults = entries.filter((e) => e.item.area.shape === 'default');
  if (normal.length === 0) return defaults.map((e) => e.item);
  const heights = normal.map((e) => {
    const b = bounds(e.item.area);
    return b.bottom - b.top;
  });
  const tol = Math.max(10, heights.reduce((s, v) => s + v, 0) / heights.length / 2);
  const byY = [...normal].sort((a, b) => a.c.y - b.c.y || a.c.x - b.c.x || a.index - b.index);
  const rows: (typeof byY)[] = [];
  for (const e of byY) {
    const row = rows.at(-1);
    if (row && e.c.y <= (row[0] as (typeof byY)[number]).c.y + tol) row.push(e);
    else rows.push([e]);
  }
  const out = rows.flatMap((row) => row.sort((a, b) => a.c.x - b.c.x || a.index - b.index));
  return [...out, ...defaults].map((e) => e.item);
}

// ---- descriptions --------------------------------------------------------------------------------

/** The description of a shape as an i18n key with parameters (`editor.graphic.shape.*`). */
export function describeShape(area: Area): {
  key: string;
  params: Record<string, string | number>;
} {
  switch (area.shape) {
    case 'default':
      return { key: 'editor.graphic.shape.default', params: {} };
    case 'rect': {
      const b = bounds(area);
      return {
        key: 'editor.graphic.shape.rect',
        params: {
          left: round(b.left),
          top: round(b.top),
          right: round(b.right),
          bottom: round(b.bottom),
        },
      };
    }
    case 'circle': {
      const c = area.points[0] ?? pt(0, 0);
      return {
        key: 'editor.graphic.shape.circle',
        params: { x: round(c.x), y: round(c.y), r: round(area.r ?? 0) },
      };
    }
    case 'ellipse': {
      const c = area.points[0] ?? pt(0, 0);
      return {
        key: 'editor.graphic.shape.ellipse',
        params: { x: round(c.x), y: round(c.y), rx: round(area.rx ?? 0), ry: round(area.ry ?? 0) },
      };
    }
    case 'poly':
      return { key: 'editor.graphic.shape.poly', params: { count: area.points.length } };
  }
}
