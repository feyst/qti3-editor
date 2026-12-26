// @vitest-environment jsdom
import { languageInfo, PSEUDO_LONG, PSEUDO_RTL } from '@qti3-editor/ui';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PopupMenu } from './shell/PopupMenu';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.removeAttribute('dir');
  vi.resetModules();
});

const app = async (choice: string) => {
  window.localStorage.setItem('qti3-editor.language', choice);
  vi.resetModules();
  return import('./i18n');
};

describe('the pseudo-language for right to left', () => {
  it('gives the English texts, right to left, and is never offered', async () => {
    const { i18n, APP_LANGUAGES, languageChoice } = await app(PSEUDO_RTL.code);
    expect(languageChoice()).toBe('ar-XA');
    expect(i18n.language).toBe('ar-XA');
    expect(i18n.t('status.views')).toBe((await app('en')).i18n.t('status.views'));
    expect(languageInfo(i18n.language)?.rtl).toBe(true);
    expect(APP_LANGUAGES.map((l) => l.code)).not.toContain('ar-XA');
  });

  it.each([
    ['at a row', null, 300],
    ['at the pointer', { x: 500, y: 40 }, 500],
  ])('hangs our own menu %s to the left of it', (_, at, edge) => {
    document.documentElement.dir = 'rtl';
    const anchor = document.createElement('button');
    anchor.getBoundingClientRect = () => ({ left: 100, right: 300, bottom: 20 }) as DOMRect;
    document.body.append(anchor);
    render(
      <PopupMenu
        label="Row"
        entries={[{ id: 'a', label: 'A' }]}
        anchor={anchor}
        at={at}
        onChoose={() => undefined}
        onClose={() => undefined}
      />,
    );
    const menu = screen.getByRole('menu');
    expect(menu.style.right).toBe(`${String(window.innerWidth - edge)}px`);
    expect(menu.style.left).toBe('');
    anchor.remove();
  });
});

describe('the pseudo-language of long texts', () => {
  it('gives the English texts 40% longer, with their values, and is never offered', async () => {
    const english = (await app('en')).i18n.t('common.closeTab', { title: 'Rivers' });
    const { i18n, APP_LANGUAGES } = await app(PSEUDO_LONG.code);
    const long = i18n.t('common.closeTab', { title: 'Rivers' });
    expect(long.length).toBeGreaterThan(english.length * 1.3);
    expect(languageInfo(i18n.language)?.rtl).toBeFalsy();
    expect(APP_LANGUAGES.map((l) => l.code)).not.toContain(PSEUDO_LONG.code);
  });
});
