import { createI18n, resolveLanguage, type LanguageChoice } from '@qti3-editor/ui';

const KEY = 'qti3-editor.language';

/** The language chosen in Settings, kept on this computer. */
export function languageChoice(): LanguageChoice {
  try {
    const stored = window.localStorage.getItem(KEY);
    return stored === 'en' || stored === 'nl' ? stored : 'system';
  } catch {
    return 'system';
  }
}

/** Keeps the choice; it applies the next time the app starts. */
export function setLanguageChoice(choice: LanguageChoice): void {
  try {
    if (choice === 'system') window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, choice);
  } catch {
    /* storage unavailable: the choice is simply not remembered */
  }
}

/**
 * The one i18n instance of the app; the platform uses it for its native dialog texts. The webview of
 * the desktop app reports the language of the computer as `navigator.language`, like a browser.
 */
export const i18n = createI18n(
  resolveLanguage(
    typeof window === 'undefined' ? null : languageChoice(),
    typeof navigator === 'undefined' ? undefined : navigator.language,
  ),
);
