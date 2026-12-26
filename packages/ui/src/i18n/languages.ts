export interface LanguageInfo {
  /** BCP 47 code, and the name of the folder in `locales/`. */
  readonly code: string;
  /** The name in the language itself. */
  readonly name: string;
  readonly english: string;
  /** Written from right to left. */
  readonly rtl?: boolean;
}

const l = (code: string, name: string, english: string): LanguageInfo => ({ code, name, english });
const rtl = (code: string, name: string, english: string): LanguageInfo => ({
  ...l(code, name, english),
  rtl: true,
});

/** English is the source language and the fallback. */
export const SOURCE_LANGUAGE = 'en';

/**
 * Every language the app knows. It offers those that have a folder in `locales/`: a translation of one
 * of these is only a folder, another language is a folder and a line here.
 */
export const LANGUAGE_CATALOG: readonly LanguageInfo[] = [
  l('en', 'English', 'English'),
  l('nl', 'Nederlands', 'Dutch'),
  l('fy', 'Frysk', 'Western Frisian'),
  l('de', 'Deutsch', 'German'),
  l('fr', 'Français', 'French'),
  l('es', 'Español', 'Spanish'),
  l('ca', 'Català', 'Catalan'),
  l('eu', 'Euskara', 'Basque'),
  l('gl', 'Galego', 'Galician'),
  l('it', 'Italiano', 'Italian'),
  l('pt', 'Português (Portugal)', 'Portuguese (Portugal)'),
  l('pt-BR', 'Português (Brasil)', 'Portuguese (Brazil)'),
  l('sv', 'Svenska', 'Swedish'),
  l('da', 'Dansk', 'Danish'),
  l('nb', 'Norsk bokmål', 'Norwegian Bokmål'),
  l('fi', 'Suomi', 'Finnish'),
  l('is', 'Íslenska', 'Icelandic'),
  l('et', 'Eesti', 'Estonian'),
  l('lv', 'Latviešu', 'Latvian'),
  l('lt', 'Lietuvių', 'Lithuanian'),
  l('pl', 'Polski', 'Polish'),
  l('cs', 'Čeština', 'Czech'),
  l('sk', 'Slovenčina', 'Slovak'),
  l('sl', 'Slovenščina', 'Slovenian'),
  l('hr', 'Hrvatski', 'Croatian'),
  l('sr', 'Српски', 'Serbian'),
  l('hu', 'Magyar', 'Hungarian'),
  l('ro', 'Română', 'Romanian'),
  l('bg', 'Български', 'Bulgarian'),
  l('el', 'Ελληνικά', 'Greek'),
  l('uk', 'Українська', 'Ukrainian'),
  l('tr', 'Türkçe', 'Turkish'),
  l('ga', 'Gaeilge', 'Irish'),
  l('mt', 'Malti', 'Maltese'),
  rtl('ar', 'العربية', 'Arabic'),
  rtl('he', 'עברית', 'Hebrew'),
  rtl('fa', 'فارسی', 'Persian'),
  l('zh-Hans', '简体中文', 'Chinese (Simplified)'),
  l('zh-Hant', '繁體中文', 'Chinese (Traditional)'),
  l('ja', '日本語', 'Japanese'),
  l('ko', '한국어', 'Korean'),
  l('hi', 'हिन्दी', 'Hindi'),
  l('id', 'Bahasa Indonesia', 'Indonesian'),
  l('ms', 'Bahasa Melayu', 'Malay'),
  l('vi', 'Tiếng Việt', 'Vietnamese'),
  l('th', 'ไทย', 'Thai'),
  l('sw', 'Kiswahili', 'Swahili'),
];

/**
 * A language that is not one: the English texts, written from right to left, to test that side of
 * the app without a translation. Not in the catalogue, so it is never offered; the app only takes it
 * as a choice in development and in tests.
 */
export const PSEUDO_RTL: LanguageInfo = rtl('ar-XA', '[rtl] English', 'Pseudo right to left');

/**
 * The other one: the English texts with every word about 40% longer, to see what long languages
 * (Finnish, Greek, German) cut off or push out of place. Taken like PSEUDO_RTL.
 */
export const PSEUDO_LONG: LanguageInfo = l('en-XA', '[long] English', 'Pseudo long');

/** A text as PSEUDO_LONG writes it: vowels doubled, then the last letter, per word. */
export const stretch = (text: string): string =>
  text.replace(/<[^>]*>|\p{L}{2,}/gu, (word) => {
    if (word.startsWith('<')) return word;
    let extra = Math.round(word.length * 0.4);
    const out = word.replace(/[aeiou]/giu, (v) => (extra-- > 0 ? v + v.toLowerCase() : v));
    return out + word.slice(-1).repeat(Math.max(0, extra));
  });

export const languageInfo = (code: string): LanguageInfo | undefined =>
  [PSEUDO_RTL, PSEUDO_LONG, ...LANGUAGE_CATALOG].find((x) => x.code === code);

/** The languages offered for these translations: English first, then by their own name. */
export function offeredLanguages(translated: readonly string[]): LanguageInfo[] {
  const byName = new Intl.Collator('en');
  return LANGUAGE_CATALOG.filter(
    (x) => x.code === SOURCE_LANGUAGE || translated.includes(x.code),
  ).sort((a, b) =>
    a.code === SOURCE_LANGUAGE
      ? -1
      : b.code === SOURCE_LANGUAGE
        ? 1
        : byName.compare(a.name, b.name),
  );
}

/** The codes a browser or computer may report that stand for a language of the list. */
function catalogCode(tag: string): string {
  const [language = '', ...rest] = tag.toLowerCase().split(/[-_]/);
  if (language === 'zh') {
    const traditional = rest.includes('hant') || rest.some((r) => ['tw', 'hk', 'mo'].includes(r));
    return traditional && !rest.includes('hans') ? 'zh-Hant' : 'zh-Hans';
  }
  if (language === 'pt') return rest.includes('br') ? 'pt-BR' : 'pt';
  const old: Record<string, string> = { no: 'nb', iw: 'he', in: 'id' };
  return old[language] ?? language;
}

/**
 * The language to show: the chosen one, else the one of the browser or the computer (`nl-BE` counts
 * as Dutch) when the app is translated into it, else English.
 */
export function resolveLanguage(
  choice: string | null,
  system: string | undefined,
  translated: readonly string[],
): string {
  const offered = (code: string) => code === SOURCE_LANGUAGE || translated.includes(code);
  if (choice !== null && offered(choice)) return choice;
  const code = catalogCode(system ?? '');
  return offered(code) ? code : SOURCE_LANGUAGE;
}
