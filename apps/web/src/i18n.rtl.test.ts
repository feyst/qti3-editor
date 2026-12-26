// The app's own loading of a language written from right to left isolates the values around an
// arrow; a left-to-right language keeps its texts as they are.
import { describe, expect, it } from 'vitest';
import { i18n, loadLanguage } from './i18n';

describe('values around an arrow in the loaded language (WCAG 1.3.2 meaningful sequence)', () => {
  it('[WCAG 1.3.2] isolates them in Hebrew and leaves Dutch as it is', async () => {
    await loadLanguage('he');
    await loadLanguage('nl');
    const text = (code: string) =>
      i18n.getResource(code, 'editor', 'scoringView.points.pair') as string;
    expect(text('he')).toContain('\u2068{{from}}\u2069');
    expect(text('he')).toContain('\u2068{{to}}\u2069');
    expect(text('nl')).not.toMatch(/[\u2068\u2069]/);
  });
});
