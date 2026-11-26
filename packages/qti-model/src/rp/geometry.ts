/**
 * Areas of `qti-inside` (info§2.11.3.7) and `qti-area-map-entry` (info§7.4): shape `rect`,
 * `circle`, `ellipse`, `poly` and `default`. Points on the boundary are inside (the specification
 * does not say; cases `qti-inside/*-boundary`). Coordinates are in the response's coordinate
 * space (pixels of the image, info§8.13).
 *
 * Percentages (allowed by the Coords pattern of the XSD, info§7.4.2) are converted to pixels
 * against the size of the image of the bound interaction (ADR 0030 §2; the specification leaves
 * open what a percentage in an area mapping or `qti-inside` is relative to): x values, circle
 * centre and horizontal radius are a percentage of the width, y values and the vertical radius of
 * the height, the radius of a circle of the smaller of the two. Without a known size the area
 * cannot be evaluated (`resolveCoords` returns `undefined`).
 */
import { parseCoords, type Coord } from './declarations';

/** Pixel size of the image an interaction works on. */
export interface ImageSize {
  readonly width: number;
  readonly height: number;
}

/** Which axis a coordinate belongs to: x, y or (circle radius) the smaller of both. */
function axisOf(shape: string, index: number): 'x' | 'y' | 'min' {
  if (shape === 'circle' && index === 2) return 'min';
  if (shape === 'ellipse' && index >= 2) return index === 2 ? 'x' : 'y';
  return index % 2 === 0 ? 'x' : 'y';
}

/**
 * Pixel values for `coords`, or `undefined` when a percentage cannot be converted because the
 * image size is unknown (the caller reports it).
 */
export function resolveCoords(
  shape: string,
  coords: readonly Coord[],
  size: ImageSize | undefined,
): number[] | undefined {
  const out: number[] = [];
  for (const [i, c] of coords.entries()) {
    if (!c.percent) {
      out.push(c.value);
      continue;
    }
    if (!size) return undefined;
    const axis = axisOf(shape, i);
    const base =
      axis === 'x' ? size.width : axis === 'y' ? size.height : Math.min(size.width, size.height);
    out.push((c.value * base) / 100);
  }
  return out;
}

type Point = readonly [number, number];

function onSegment(p: Point, a: Point, b: Point): boolean {
  const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  if (cross !== 0) return false;
  return (
    p[0] >= Math.min(a[0], b[0]) &&
    p[0] <= Math.max(a[0], b[0]) &&
    p[1] >= Math.min(a[1], b[1]) &&
    p[1] <= Math.max(a[1], b[1])
  );
}

function inPolygon(p: Point, c: readonly number[]): boolean {
  const pts: Point[] = [];
  for (let i = 0; i + 1 < c.length; i += 2) pts.push([c[i] as number, c[i + 1] as number]);
  if (pts.length < 3) return false;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i] as Point;
    const b = pts[j] as Point;
    if (onSegment(p, a, b)) return true;
    if (
      a[1] > p[1] !== b[1] > p[1] &&
      p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/** Whether `p` is inside the area (shape, numeric coords). */
export function insideShape(shape: string, c: readonly number[], p: Point): boolean {
  switch (shape) {
    case 'default':
      return true;
    case 'rect': {
      const [x1 = NaN, y1 = NaN, x2 = NaN, y2 = NaN] = c;
      return (
        p[0] >= Math.min(x1, x2) &&
        p[0] <= Math.max(x1, x2) &&
        p[1] >= Math.min(y1, y2) &&
        p[1] <= Math.max(y1, y2)
      );
    }
    case 'circle': {
      const [cx = NaN, cy = NaN, r = NaN] = c;
      return (p[0] - cx) ** 2 + (p[1] - cy) ** 2 <= r * r;
    }
    case 'ellipse': {
      const [cx = NaN, cy = NaN, hr = NaN, vr = NaN] = c;
      if (hr === 0 || vr === 0) return p[0] === cx && p[1] === cy && hr === 0 && vr === 0;
      return ((p[0] - cx) / hr) ** 2 + ((p[1] - cy) / vr) ** 2 <= 1;
    }
    case 'poly':
      return inPolygon(p, c);
    default:
      return false;
  }
}

/**
 * Whether `p` is inside the area given by the raw `coords` attribute; `undefined` when the
 * area has percentages and `size` is unknown.
 */
export function insideArea(
  shape: string,
  coords: string,
  p: Point,
  size?: ImageSize,
): boolean | undefined {
  const c = resolveCoords(shape, parseCoords(coords), size);
  return c === undefined ? undefined : insideShape(shape, c, p);
}
