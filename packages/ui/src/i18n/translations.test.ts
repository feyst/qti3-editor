import { describe, expect, it } from 'vitest';
import { LANGUAGE_CATALOG, offeredLanguages, resolveLanguage } from './languages';

/* The parity of the translated texts is checked in apps/web, where all English texts are. */
describe('the language of the app', () => {
  const translated = ['nl', 'de', 'pt-BR', 'zh-Hant', 'nb'];

  it('is the chosen one, else that of the system, else English', () => {
    const resolve = (choice: string | null, system?: string) =>
      resolveLanguage(choice, system, translated);
    expect(resolve('nl', 'en-US')).toBe('nl');
    expect(resolve('en', 'nl-NL')).toBe('en');
    expect(resolve('system', 'nl-BE')).toBe('nl');
    expect(resolve(null, 'no-NO')).toBe('nb');
    expect(resolve(null, 'zh-TW')).toBe('zh-Hant');
    expect(resolve(null, 'zh-CN')).toBe('en');
    expect(resolve(null, 'pt-BR')).toBe('pt-BR');
    expect(resolve(null, 'pt-PT')).toBe('en');
    expect(resolve('fr', 'de-DE')).toBe('de');
    expect(resolve(null, undefined)).toBe('en');
  });

  it('is offered with English first and then by its own name', () => {
    expect(offeredLanguages(['sv', 'de', 'nl']).map((l) => l.code)).toEqual([
      'en',
      'de',
      'nl',
      'sv',
    ]);
  });

  it('has one line per language, with its direction', () => {
    const codes = LANGUAGE_CATALOG.map((l) => l.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(LANGUAGE_CATALOG.filter((l) => l.rtl).map((l) => l.code)).toEqual(['ar', 'he', 'fa']);
  });
});
