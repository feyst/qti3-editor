import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import common from './locales/en/common.json';
import { PSEUDO_LONG, SOURCE_LANGUAGE, stretch } from './languages';

export * from './arrows';
export * from './languages';

/**
 * The English texts that are loaded from the start (ADR 0001). The other languages are folders in
 * `locales/`, which the app loads when one of them is shown.
 */
export const resources = {
  en: { common },
} as const;

/** Creates and synchronously initialises an i18next instance for the editor UI. */
export function createI18n(language: string = SOURCE_LANGUAGE): i18n {
  const instance = i18next.createInstance();
  const long = language === PSEUDO_LONG.code;
  if (long) instance.use({ type: 'postProcessor', name: 'long', process: stretch });
  void instance.use(initReactI18next).init({
    lng: language,
    fallbackLng: SOURCE_LANGUAGE,
    defaultNS: 'common',
    ns: ['common'],
    resources,
    initAsync: false,
    interpolation: { escapeValue: false },
    ...(long ? { postProcess: 'long' } : {}),
  });
  return instance;
}
