/**
 * `qti-map-response` (info§2.11.1.5) and `qti-map-response-point` (info§2.11.1.6) with the
 * `qti-mapping` / `qti-area-mapping` of the response declaration.
 */
import type { XmlElement } from '../xml/nodes';
import { report, type RpContext } from './context';
import type { AreaMapping, Mapping, MapEntry } from './declarations';
import { insideShape, resolveCoords } from './geometry';
import {
  float,
  parseScalar,
  scalarEquals,
  scalars,
  type BaseType,
  type Scalar,
  type Value,
} from './value';

/** Does the entry's `map-key` denote the response value `x`? */
function keyMatches(entry: MapEntry, baseType: BaseType, x: Scalar): boolean {
  if (baseType === 'string') {
    // case-sensitive defaults to false (info§7.21); the attribute is about strings.
    return entry.caseSensitive
      ? entry.key === x
      : entry.key.toLowerCase().toUpperCase().toLowerCase() ===
          String(x).toLowerCase().toUpperCase().toLowerCase();
  }
  if (baseType === 'identifier' || baseType === 'uri') return entry.key.trim() === x;
  try {
    return scalarEquals(baseType, parseScalar(baseType, entry.key), x);
  } catch {
    return false;
  }
}

function bounded(sum: number, m: Mapping | AreaMapping, isSingle: boolean, ctx: RpContext): number {
  if (isSingle && ctx.policy.mapBounds === 'containers') return sum;
  let r = sum;
  if (m.upperBound !== undefined && r > m.upperBound) r = m.upperBound;
  if (m.lowerBound !== undefined && r < m.lowerBound) r = m.lowerBound;
  return r;
}

function responseOf(el: XmlElement, ctx: RpContext): { id: string; value: Value } | null {
  const id = el.attributes['identifier'] ?? '';
  const value = ctx.values.get(id);
  if (value === undefined || !ctx.declarations.has(id)) {
    report(ctx, 'rp.undeclared-variable', { identifier: id, element: el.name });
    return null;
  }
  return { id, value };
}

/** info§7.22: the sum of the mapped values; each map entry counts once, unmapped values add the default. */
export function mapResponse(el: XmlElement, ctx: RpContext): Value {
  const r = responseOf(el, ctx);
  if (!r) return null;
  const mapping = ctx.declarations.get(r.id)?.mapping;
  if (!mapping) {
    report(ctx, 'rp.missing-mapping', { identifier: r.id });
    return null;
  }
  const v = r.value;
  if (v === null) return ctx.policy.mapNullResponse === 'zero' ? float(mapping.defaultValue) : null;
  if (v.cardinality === 'record') {
    report(ctx, 'rp.type-mismatch', { element: el.name, expected: 'not record' });
    return null;
  }
  const used = new Set<number>();
  const unmapped: Scalar[] = [];
  let sum = 0;
  for (const x of scalars(v)) {
    const i = mapping.entries.findIndex((e) => keyMatches(e, v.baseType, x));
    if (i >= 0) {
      if (!used.has(i)) {
        used.add(i);
        sum += mapping.entries[i]?.mappedValue ?? 0;
      }
    } else if (!unmapped.some((u) => scalarEquals(v.baseType, u, x))) {
      unmapped.push(x);
      sum += mapping.defaultValue;
    }
  }
  return float(bounded(sum, mapping, v.cardinality === 'single', ctx));
}

/** info§7.22 (point variant): every point is tested against the areas in order; each area counts once. */
export function mapResponsePoint(el: XmlElement, ctx: RpContext): Value {
  const r = responseOf(el, ctx);
  if (!r) return null;
  const mapping = ctx.declarations.get(r.id)?.areaMapping;
  if (!mapping) {
    report(ctx, 'rp.missing-mapping', { identifier: r.id });
    return null;
  }
  const v = r.value;
  if (v === null) return ctx.policy.mapNullResponse === 'zero' ? float(mapping.defaultValue) : null;
  if (v.cardinality === 'record' || v.baseType !== 'point') {
    report(ctx, 'rp.type-mismatch', { element: el.name, expected: 'point' });
    return null;
  }
  const used = new Set<number>();
  let sum = 0;
  // Percentages are converted against the image of the interaction bound to this response (ADR 0030 §2).
  const size = ctx.imageSizes.get(r.id);
  const areas = mapping.entries.map((e, n) => {
    const coords = resolveCoords(e.shape, e.coords, size);
    if (coords === undefined)
      report(ctx, 'rp.coords-percent-no-size', {
        element: 'qti-area-map-entry',
        response: r.id,
        entry: n + 1,
      });
    return coords;
  });
  for (const pt of scalars(v)) {
    const p = pt as readonly [number, number];
    const i = mapping.entries.findIndex((e, n) => {
      const c = areas[n];
      return c !== undefined && insideShape(e.shape, c, p);
    });
    if (i >= 0) {
      if (!used.has(i)) {
        used.add(i);
        sum += mapping.entries[i]?.mappedValue ?? 0;
      }
    } else sum += mapping.defaultValue;
  }
  return float(bounded(sum, mapping, v.cardinality === 'single', ctx));
}
