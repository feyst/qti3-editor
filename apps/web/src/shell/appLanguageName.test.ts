import { describe, expect, it } from 'vitest';
import { languageTagName } from './contentLanguage';
import { inSentence } from './plainNames';

describe('names in the language of the app', () => {
  it('names a language in the language of the app, with a capital', () => {
    expect(languageTagName('en-GB', 'de')).toBe('Englisch (Vereinigtes Königreich)');
    expect(languageTagName('de', 'es')).toBe('Alemán');
    expect(languageTagName('', 'de')).toBe('');
  });

  it('keeps the capital of a German noun inside a sentence', () => {
    expect(inSentence('Glossar', 'de')).toBe('Glossar');
    expect(inSentence('Glosario', 'es')).toBe('glosario');
  });
});
