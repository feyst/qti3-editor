import { i18n } from '../i18n';

/**
 * The `xml:lang` of a new item or shared text: the language of the app, with a region, so that
 * reading aloud gets a voice of that language. English stays British; another language without a
 * region takes the one it is mostly spoken in (`nl` to `nl-NL`).
 */
export function contentLanguage(app: string = i18n.language): string {
  const locale = new Intl.Locale(app || 'en');
  if (locale.region) return locale.baseName;
  if (locale.language === 'en') return 'en-GB';
  const { region } = locale.maximize();
  return region ? `${locale.baseName}-${region}` : locale.baseName;
}

/**
 * A language tag by its name in the language of the app ("Britisches Englisch"), with the capital
 * that a name standing on its own gets.
 */
export function languageTagName(tag: string, app: string = i18n.language): string {
  try {
    const name = new Intl.DisplayNames([app], { type: 'language' }).of(tag);
    return name ? name.charAt(0).toLocaleUpperCase(app) + name.slice(1) : tag;
  } catch {
    // A tag that is not well formed is shown as it is written; AUTH-16 reports it.
    return tag;
  }
}
