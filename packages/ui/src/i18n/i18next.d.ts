import type common from './locales/en/common.json';

// Typed translation keys: an unknown key is a compile error (ADR 0002).
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: {
      common: typeof common;
    };
  }
}
