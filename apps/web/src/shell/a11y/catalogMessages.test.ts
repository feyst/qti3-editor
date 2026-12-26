import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validationMessagesEn } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';

// The panel calls a catalog card an "alternative"; the problems about it use the same word.
const KEYS = [
  'validation.CAT-04.empty-card',
  'validation.CAT-04.empty-entry',
  'validation.CAT-01.no-catalog',
  'validation.CAT-02.duplicate-support',
  'validation.CAT-02.multiple-defaults',
];
const WORDS: Record<string, RegExp> = {
  en: /alternative/i,
  nl: /alternatief/i,
  de: /Alternative/,
  fr: /alternative/i,
  es: /alternativa/i,
};
const OLD =
  /accessibility support|catalog(?!-id)|catalogus|Katalog|Karte|carte|tarjeta|ondersteuning|Unterstützung|apoyo|\baide\b/i;
const slots = (text: string) =>
  (
    text
      .replaceAll('{{', '{')
      .replaceAll('}}', '}')
      .match(/\{[a-z-]+\}/g) ?? []
  ).sort();

const table = (lang: string): Readonly<Record<string, string>> =>
  lang === 'en'
    ? validationMessagesEn
    : (JSON.parse(
        readFileSync(
          resolve(__dirname, `../../../../../packages/ui/src/i18n/locales/${lang}/editor.json`),
          'utf8',
        ),
      ) as Record<string, string>);

describe('problems about an alternative (catalog card)', () => {
  it.each(Object.keys(WORDS))(
    '[info§5.26 | info§5.28] %s: says "alternative", as the panel does, and keeps the placeholders',
    (lang) => {
      const texts = table(lang);
      for (const key of KEYS) {
        const text = texts[key] ?? '';
        const prose = text.replace(/\{\{?[a-z-]+\}?\}/g, '');
        expect(prose, key).toMatch(WORDS[lang] as RegExp);
        expect(prose, key).not.toMatch(OLD);
        expect(slots(text), key).toEqual(slots(validationMessagesEn[key] as string));
      }
    },
  );
});
