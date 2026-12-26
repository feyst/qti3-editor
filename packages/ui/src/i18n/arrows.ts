const FSI = '\u2068';
const PDI = '\u2069';

/**
 * For the texts of a language written from right to left: the filled-in values of a text with an
 * arrow get their own direction (FSI … PDI). Without that, two Latin values around "←" are laid out
 * left to right, and the arrow points back at the first one.
 */
export function isolateArrowValues<T>(texts: T): T {
  if (typeof texts === 'string') {
    if (!/[←→↔]/.test(texts)) return texts;
    return texts.replace(/\u2068?(\{\{[^}]*\}\})\u2069?/g, `${FSI}$1${PDI}`) as T;
  }
  if (typeof texts !== 'object' || texts === null) return texts;
  return Object.fromEntries(
    Object.entries(texts).map(([key, value]) => [key, isolateArrowValues(value)]),
  ) as T;
}
