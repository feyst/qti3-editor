/**
 * `qti-round-to` and `qti-equal-rounded` (info§2.11.3.43, info§5.47): rounding of the decimal
 * representation, deciding digit 5 or greater increases the previous digit (away from zero for
 * negative numbers, case `qti-round-to/decimals-negative-tie`).
 */

/** x * 10^n computed on the decimal representation (no binary rounding noise). */
function shift(x: number, n: number): number {
  const [mantissa = '0', exponent = '0'] = String(x).split('e');
  return Number(`${mantissa}e${String(Number(exponent) + n)}`);
}

function roundDecimalPlaces(x: number, places: number): number {
  const abs = Math.abs(x);
  const r = Math.round(shift(abs, places));
  return (x < 0 ? -1 : 1) * shift(r, -places) + 0;
}

/**
 * Rounds `x` to `figures` significant figures or decimal places. `undefined` when `figures` is not
 * allowed (significant figures: a positive integer; decimal places: an integer >= 0).
 * INF and -INF stay as they are; NaN is the caller's business.
 */
export function roundTo(
  x: number,
  mode: 'decimalPlaces' | 'significantFigures',
  figures: number,
): number | undefined {
  if (!Number.isInteger(figures) || (mode === 'significantFigures' ? figures < 1 : figures < 0))
    return undefined;
  if (!Number.isFinite(x) || x === 0) return x;
  if (mode === 'decimalPlaces') return roundDecimalPlaces(x, figures);
  const exponent = Number(Math.abs(x).toExponential().split('e')[1]);
  return roundDecimalPlaces(x, figures - 1 - exponent);
}
