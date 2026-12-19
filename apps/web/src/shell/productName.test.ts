import { describe, expect, it } from 'vitest';
import { i18n } from '../i18n';

// The product is called "QTI 3 Editor" everywhere; the name lives in one key (app.name).
describe('the product name in the Help menu and About', () => {
  it('is the name of the app, from one i18n key', () => {
    const name = i18n.t('app.name');
    expect(name).toBe('QTI 3 Editor');
    expect(i18n.t('menu.help.help')).toBe(`${name} help`);
    expect(i18n.t('menu.help.about')).toBe(`About ${name}`);
    expect(i18n.t('dialog.about.title')).toBe(`About ${name}`);
  });
});
