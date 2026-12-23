import type { XmlElement } from '../xml/nodes';

/**
 * The highest score of an item: the `normal-maximum` of its declaration of `outcome` (SCORE by
 * default), info§4.5.7. As `qti-outcome-maximum` looks it up (info§2.11.2.7) only a variable with
 * single cardinality counts, and an item without a declared maximum (or a number that is not one)
 * gives `null`.
 */
export function normalMaximumOf(item: XmlElement, outcome = 'SCORE'): number | null {
  const decl = item.children.find(
    (c): c is XmlElement =>
      c.kind === 'element' &&
      c.name === 'qti-outcome-declaration' &&
      c.attributes['identifier'] === outcome,
  );
  if (!decl || (decl.attributes['cardinality'] ?? '').trim() !== 'single') return null;
  const raw = decl.attributes['normal-maximum'];
  if (raw === undefined || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * The highest score of a test: the sum of the maxima of the items, as
 * `qti-sum(qti-outcome-maximum)` gives it (info§2.11.2.7): `null` when one of the items has none
 * or there are no items.
 */
export function sumOfMaxima(items: readonly XmlElement[], outcome = 'SCORE'): number | null {
  if (items.length === 0) return null;
  let sum = 0;
  for (const item of items) {
    const m = normalMaximumOf(item, outcome);
    if (m === null) return null;
    sum += m;
  }
  return sum;
}
