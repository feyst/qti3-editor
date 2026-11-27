import {
  createElement,
  type QtiChild,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { elementsOf, withAttr } from '../model';
import { circleArea, hit, parseCoords, serializeCoords, type Area, type Pt } from './geometry';

/**
 * What select point and position object share (grafisch.md 4.2, ADR 0030): the area mapping of the
 * response declaration and the correct points. Areas are in pixels of the picture; a point is
 * written "x y" (the QTI point value).
 */

/** Attribute on a virtual area element: the correct point of the row, "x y". */
export const POINT = 'data-qte-point';
/** Attribute on a virtual area element: the `mapped-value` the declaration had (kept until the author changes the key). */
export const MAPPED = 'data-qte-mapped';

export const pointText = (p: Pt): string => `${String(Math.round(p.x))} ${String(Math.round(p.y))}`;

export function parsePoint(value: string | undefined): Pt | null {
  const m = /^\s*(-?\d+)\s+(-?\d+)\s*$/.exec(value ?? '');
  return m ? { x: Number(m[1]), y: Number(m[2]) } : null;
}

/**
 * The `mapped-value` of every area for `k` correct points (ADR 0030 section 1): k = 1 is 1; k >= 2 is
 * (floor(10^6 / k) + 1) / 10^6 with six decimals, so k hits add up to exactly 1 (the `upper-bound`).
 */
export function standardMappedValue(k: number): string {
  if (k <= 1) return '1';
  return ((Math.floor(1e6 / k) + 1) / 1e6).toFixed(6);
}

export interface MapEntry {
  shape: string;
  coords: string;
  mapped: string;
}

export interface AreaMap {
  attributes: Record<string, string>;
  entries: MapEntry[];
}

/** The area mapping of a declaration, or `null`. */
export function readAreaMap(decl: XmlElement | undefined): AreaMap | null {
  const mapping = decl ? elementsOf(decl, 'qti-area-mapping')[0] : undefined;
  if (!mapping) return null;
  const attributes: Record<string, string> = {};
  for (const [k, v] of Object.entries(mapping.attributes)) if (v !== undefined) attributes[k] = v;
  return {
    attributes,
    entries: elementsOf(mapping, 'qti-area-map-entry').map((e) => ({
      shape: e.attributes['shape'] ?? 'rect',
      coords: e.attributes['coords'] ?? '',
      mapped: e.attributes['mapped-value'] ?? '0',
    })),
  };
}

/**
 * Is this the standard form of ADR 0030 for `k` points (every `mapped-value` the standard one,
 * `upper-bound` 1, `default-value` 0)? Anything else is the author's (step 4) and is kept.
 */
export function isStandardMap(map: AreaMap | null, k: number): boolean {
  if (!map) return true;
  const std = standardMappedValue(k);
  return (
    (map.attributes['default-value'] ?? '0') === '0' &&
    map.attributes['upper-bound'] === '1' &&
    map.attributes['lower-bound'] === undefined &&
    map.entries.every((e) => e.mapped === std)
  );
}

/** A `qti-area-mapping` element. */
export function areaMapElement(
  attributes: Record<string, string>,
  entries: readonly MapEntry[],
): XmlElement {
  return createElement(
    'qti-area-mapping',
    attributes,
    entries.map((e) =>
      createElement('qti-area-map-entry', {
        shape: e.shape as 'rect',
        coords: e.coords,
        'mapped-value': e.mapped,
      }),
    ) as QtiChild<'qti-area-mapping'>[],
  );
}

/** `decl` with its area mapping replaced (or removed when `map` is `null`), after the correct response. */
export function withAreaMap(decl: XmlElement, map: XmlElement | null): XmlElement {
  const rest = decl.children.filter(
    (c) => !(c.kind === 'element' && c.name === 'qti-area-mapping'),
  );
  if (!map) return { ...decl, children: rest };
  const at = rest.findLastIndex(
    (c) =>
      c.kind === 'element' && (c.name === 'qti-correct-response' || c.name === 'qti-default-value'),
  );
  const out: XmlNode[] = [...rest];
  out.splice(at + 1, 0, map as XmlNode);
  return { ...decl, children: out };
}

/** The area of an entry in pixels, or `null` when its coordinates do not fit its shape. */
export const entryArea = (
  shape: string,
  coords: string,
  width: number,
  height: number,
): Area | null => {
  const area = parseCoords(shape, coords, width, height);
  return area ? { ...area, unit: 'px' } : null;
};

/** Pixel coordinates of an area for the declaration (never percent: ADR 0030 section 2). */
export const pixelCoords = (area: Area, width: number, height: number): string =>
  serializeCoords({ ...area, unit: 'px' }, width, height);

/** Which of the correct points lies in which area (the first unused point that is inside wins). */
export function assignPoints(
  areas: readonly (Area | null)[],
  values: readonly string[],
): (Pt | null)[] {
  const points = values.map(parsePoint);
  const used = new Set<number>();
  return areas.map((area) => {
    if (!area) return null;
    const at = points.findIndex((p, i) => p !== null && !used.has(i) && hit(area, p.x, p.y));
    if (at < 0) return null;
    used.add(at);
    return points[at] ?? null;
  });
}

/** The circle (r 30) of a correct point that has no area yet (a select point item without an area mapping). */
export const circleAround = (p: Pt): Area => circleArea(p, 30);

/** The element with the point of a row set or removed. */
export const withPoint = (el: XmlElement, point: Pt | null): XmlElement =>
  withAttr(el, POINT, point ? pointText(point) : null);
