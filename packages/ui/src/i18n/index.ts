import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import common from './locales/en/common.json';

/** English is the source language; other languages are added as extra resources later. */
export const SOURCE_LANGUAGE = 'en';

export const resources = {
  en: { common },
} as const;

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
    interpolation: {
      // React already escapes rendered values.
      escapeValue: false,
    },
  });
  return instance;
}
