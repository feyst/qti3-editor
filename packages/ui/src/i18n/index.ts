import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import common from './locales/en/common.json';
import commonNl from './locales/nl/common.json';
import editorNl from './locales/nl/editor.json';
import scoringNl from './locales/nl/scoring.json';

/** English is the source language and the fallback; Dutch is the second language (ADR 0001). */
export const SOURCE_LANGUAGE = 'en';

/** The languages the app is translated into. */
export const LANGUAGES = ['en', 'nl'] as const;
export type Language = (typeof LANGUAGES)[number];

/** What the user chose in Settings: a language, or the one of the browser or the computer. */
export type LanguageChoice = Language | 'system';

export const resources = {
  en: { common },
  // The English texts of `editor` are registered by the app, next to the code that uses them.
  nl: { common: commonNl, editor: editorNl },
} as const;

/**
 * The Dutch sentences of scoring rules that the editor package does not have itself. They are filled in
 * by the scoring translator (`{name}`), not by i18next.
 */
export const SCORING_NL: Readonly<Record<string, string>> = scoringNl;

const isLanguage = (value: string): value is Language =>
  (LANGUAGES as readonly string[]).includes(value);

/**
 * The language to show: the chosen one, else the one of the browser or the computer (`nl-BE` counts
 * as Dutch) when the app is translated into it, else English.
 */
export function resolveLanguage(choice: string | null, system: string | undefined): Language {
  if (choice !== null && isLanguage(choice)) return choice;
  const primary = (system ?? '').toLowerCase().split(/[-_]/)[0] ?? '';
  return isLanguage(primary) ? primary : SOURCE_LANGUAGE;
}

/** Creates and synchronously initialises an i18next instance for the editor UI. */
export function createI18n(language: string = SOURCE_LANGUAGE): i18n {
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init({
    lng: language,
    fallbackLng: SOURCE_LANGUAGE,
    defaultNS: 'common',
    ns: ['common'],
    resources,
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}
