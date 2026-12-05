import { rp } from '@qti3-editor/qti-model';

type Value = rp.Value;

/**
 * Draws of a template item (ADR 0045, ADR 0014). The draws themselves are the model's
 * (`packages/qti-model/src/rp/draws.ts`): one engine for the table, Try it and the preview. Here
 * only what the table needs to show a value.
 */
export type Draw = rp.Draw;
export const {
  FIRST_SEEDS,
  drawAgain,
  drawKey,
  drawOnce,
  drawnVariables,
  firstDraws,
  refreshDraws,
  setLocked,
} = rp;

/** A value as the student sees it in the text: nothing for NULL, a list with commas. */
export function showValue(v: Value | undefined): string {
  if (v === null || v === undefined) return '';
  if (v.cardinality === 'record')
    return Object.entries(v.value)
      .map(([k, f]) => `${k}: ${rp.formatScalar(f.baseType, f.value)}`)
      .join(', ');
  if (v.cardinality === 'single') return rp.formatScalar(v.baseType, v.value);
  return v.value.map((x) => rp.formatScalar(v.baseType, x)).join(', ');
}

/** A number out of a single numeric value; `null` for anything else. */
export function numberOf(v: Value | undefined): number | null {
  return v?.cardinality === 'single' && typeof v.value === 'number' ? v.value : null;
}
