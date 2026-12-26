// @vitest-environment jsdom
// Names in the language choices follow the language of the app (WCAG 2.2 SC 3.1.2).
import { afterAll, describe, expect, it } from 'vitest';
import { i18n } from '../../i18n';
import { languageName } from './LangPicker';

describe('language names in the catalog and speech dialogs (WCAG 3.1.2)', () => {
  afterAll(() => i18n.changeLanguage('en'));

  it('are in the language of the app, with a capital', async () => {
    expect(languageName('nl')).toBe('Dutch');
    await i18n.changeLanguage('nl');
    expect(languageName('de')).toBe('Duits');
    await i18n.changeLanguage('fr');
    expect(languageName('de')).toBe('Allemand');
    expect(languageName('')).toBe('');
    expect(languageName('not a tag')).toBe('not a tag');
  });
});
