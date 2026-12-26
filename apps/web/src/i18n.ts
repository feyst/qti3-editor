import {
  createI18n,
  isolateArrowValues,
  languageInfo,
  offeredLanguages,
  PSEUDO_LONG,
  PSEUDO_RTL,
  resolveLanguage,
  SOURCE_LANGUAGE,
  type LanguageInfo,
} from '@qti3-editor/ui';

const KEY = 'qti3-editor.language';

/** One chunk per language and namespace, fetched only when that language is shown. */
const files = import.meta.glob<Record<string, unknown>>(
  ['../../../packages/ui/src/i18n/locales/*/*.json', '!**/locales/en/*.json'],
  { import: 'default' },
);

const parts = (path: string): { code: string; ns: string } => {
  const [code = '', file = ''] = path.split('/').slice(-2);
  return { code, ns: file.replace(/\.json$/, '') };
};

const TRANSLATED = [...new Set(Object.keys(files).map((path) => parts(path).code))];

/** The languages to choose from. */
export const APP_LANGUAGES: readonly LanguageInfo[] = offeredLanguages(TRANSLATED);

/** The pseudo-languages exist for developers and tests, not in the app we ship. */
const PSEUDO: readonly string[] =
  import.meta.env.DEV || import.meta.env.MODE === 'e2e' ? [PSEUDO_RTL.code, PSEUDO_LONG.code] : [];

/** The language chosen in Settings, kept on this computer; `system` follows the browser. */
export function languageChoice(): string {
  try {
    const stored = window.localStorage.getItem(KEY);
    if (stored !== null && PSEUDO.includes(stored)) return stored;
    return APP_LANGUAGES.some((l) => l.code === stored) ? (stored as string) : 'system';
  } catch {
    return 'system';
  }
}

/** Keeps the choice; it applies the next time the app starts. */
export function setLanguageChoice(choice: string): void {
  try {
    if (choice === 'system') window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, choice);
  } catch {
    /* storage unavailable: the choice is simply not remembered */
  }
}

/**
 * The language of this run. The webview of the desktop app reports the language of the computer as
 * `navigator.language`, like a browser.
 */
const choice = typeof window === 'undefined' ? null : languageChoice();
const language = resolveLanguage(
  choice,
  typeof navigator === 'undefined' ? undefined : navigator.language,
  // A pseudo-language has no folder of its own: it takes the English texts.
  choice !== null && PSEUDO.includes(choice) ? [...TRANSLATED, choice] : TRANSLATED,
);

/** The one i18n instance of the app; the platform uses it for its native dialog texts. */
export const i18n = createI18n(language);

/** Fetches the texts of a language; English and one already there cost nothing. */
export async function loadLanguage(code: string): Promise<void> {
  if (code === SOURCE_LANGUAGE) return;
  await Promise.all(
    Object.entries(files)
      .filter(([path]) => parts(path).code === code)
      .map(async ([path, load]) => {
        if (i18n.hasResourceBundle(code, parts(path).ns)) return;
        const texts = await load();
        const shown = languageInfo(code)?.rtl ? isolateArrowValues(texts) : texts;
        i18n.addResourceBundle(code, parts(path).ns, shown, true, true);
      }),
  );
}

// Awaited here, so that no module that shows a text runs before its language is there.
await loadLanguage(language);
