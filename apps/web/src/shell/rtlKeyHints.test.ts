import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// From right to left the left arrow goes into a row or group (inlineKey), so the hints name it so.
const table = (lang: string) =>
  JSON.parse(
    readFileSync(
      resolve(__dirname, `../../../../packages/ui/src/i18n/locales/${lang}/editor.json`),
      'utf8',
    ),
  ) as Record<string, string>;

describe('key hints in right-to-left languages', () => {
  it.each(['fa', 'ar'])('[WCAG 2.1.1 | WCAG 3.3.2] %s: Left moves in and opens', (lang) => {
    const texts = table(lang);
    for (const key of ['testView.keys', 'testView.own.keys']) {
      const text = texts[key] ?? '';
      expect(text.indexOf('Alt+Shift+Left'), key).toBeLessThan(text.indexOf('Alt+Shift+Right'));
    }
    const list = texts['packageList.keys'] ?? '';
    expect(list.indexOf('Left')).toBeLessThan(list.indexOf('Right'));
  });
  it('[WCAG 2.1.1 | WCAG 3.3.2] he: the left arrow moves in and opens', () => {
    const texts = table('he');
    for (const key of ['testView.keys', 'testView.own.keys', 'packageList.keys']) {
      const text = texts[key] ?? '';
      expect(text.indexOf('שמאלה'), key).toBeLessThan(text.indexOf('ימינה'));
    }
  });
});
