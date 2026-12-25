import { describe, expect, it } from 'vitest';
import { createI18n, resolveLanguage, resources } from '.';

type Tree = { readonly [key: string]: string | Tree };

const flatten = (tree: Tree, prefix = ''): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value] as [string, string]]
      : flatten(value, `${prefix}${key}.`),
  );

/** What i18next fills in: a translation must use the same names and the same references. */
const slots = (text: string): string[] => (text.match(/\{\{[^}]+\}\}|\$t\([^)]+\)/g) ?? []).sort();

describe.each(Object.keys(resources.en) as (keyof typeof resources.en)[])(
  'the Dutch texts of %s',
  (namespace) => {
    const en = new Map(flatten(resources.en[namespace]));
    const nl = new Map(flatten(resources.nl[namespace]));

    it('has every English key, the plural forms included, and no others', () => {
      expect([...nl.keys()].sort()).toEqual([...en.keys()].sort());
    });

    it('fills in the same values as the English text, and is not empty', () => {
      const wrong = [...en].filter(([key, text]) => {
        const dutch = nl.get(key) ?? '';
        return (
          (dutch.trim() === '' && text.trim() !== '') || slots(dutch).join() !== slots(text).join()
        );
      });
      expect(wrong.map(([key]) => key)).toEqual([]);
    });
  },
);

describe('the language of the app', () => {
  it('is the chosen one, else Dutch for a Dutch system, else English', () => {
    expect(resolveLanguage('nl', 'en-US')).toBe('nl');
    expect(resolveLanguage('en', 'nl-NL')).toBe('en');
    expect(resolveLanguage('system', 'nl-BE')).toBe('nl');
    expect(resolveLanguage(null, 'nl')).toBe('nl');
    expect(resolveLanguage(null, 'de-DE')).toBe('en');
    expect(resolveLanguage(null, undefined)).toBe('en');
  });

  it('shows Dutch texts, with the English one where there is no translation', () => {
    const i18n = createI18n('nl');
    expect(i18n.t('menu.file.title')).toBe('Bestand');
    expect(i18n.t('status.errors', { count: 2 })).toBe('2 fouten');
  });
});
