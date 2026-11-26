/**
 * Preview renderer based on Citolab qti-components (ADR 0001).
 *
 * This is the only package allowed to import `@citolab/*` (ADR 0003): the library is
 * GPL-3.0-only, so it is loaded lazily and kept out of the MIT-only packages.
 */

/** Custom element that renders a single QTI assessment item. */
export const PREVIEW_ITEM_ELEMENT = 'qti-assessment-item';

let loading: Promise<void> | undefined;

/** Registers the Citolab custom elements once; later calls reuse the same promise. */
export function loadPreviewRenderer(): Promise<void> {
  loading ??= import('@citolab/qti-components').then(() => undefined);
  return loading;
}
