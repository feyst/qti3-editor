import { cp } from '@qti3-editor/qti-model';
import { lt } from './texts';

/** Languages offered by *Add …* and by the language of the document, after the ones in use. */
export const COMMON_LANGUAGES = [
  'en',
  'nl',
  'de',
  'fr',
  'fy',
  'es',
  'it',
  'pt',
  'pl',
  'tr',
] as const;

/** The name of a language in that language ("Nederlands"); `''` is "Not stated". */
export function languageName(code: string): string {
  if (code === '') return lt('lang.notStated');
  try {
    const name = new Intl.DisplayNames([code], { type: 'language' }).of(code);
    if (name && name !== code) return name.charAt(0).toLocaleUpperCase(code) + name.slice(1);
  } catch {
    // not a tag Intl knows: show it as written
  }
  return code;
}

/** Languages to offer that are not in `have`: the ones the package uses first, then the usual ones. */
export function offerLanguages(pkg: cp.QtiPackage, have: readonly string[]): string[] {
  const out: string[] = [];
  for (const l of [...cp.packageLanguagesUsed(pkg), ...COMMON_LANGUAGES])
    if (![...have, ...out].some((h) => h.toLowerCase() === l.toLowerCase())) out.push(l);
  return out;
}
