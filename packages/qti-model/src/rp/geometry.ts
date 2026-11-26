/**
 * Areas of `qti-inside` (info§2.11.3.7) and `qti-area-map-entry` (info§7.4): shape `rect`,
 * `circle`, `ellipse`, `poly` and `default`. Points on the boundary are inside (the specification
 * does not say; cases `qti-inside/*-boundary`). Coordinates are in the response's coordinate
 * space; `%` signs are ignored.
 */
import { parseCoords } from './declarations';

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

export function insideArea(shape: string, coords: string, p: Point): boolean {
  return insideShape(shape, parseCoords(coords), p);
}
