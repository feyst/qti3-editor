// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import tokens from './tokens.json';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

describe('tokens', () => {
  it('tokens.css has every colour of tokens.json for light and dark', () => {
    for (const [name, value] of Object.entries({ ...tokens.color, ...tokens.page })) {
      expect(css, name).toContain(`--qe-${name}: ${value.light};`);
      expect(css, name).toContain(`--qe-${name}: ${value.dark};`);
    }
  });
  it('has forced-colors and reduced-motion blocks and self-hosted fonts', () => {
    expect(css).toContain('@media (forced-colors: active)');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('fonts/SourceSerif4Variable-Roman.ttf.woff2');
    expect(css).not.toMatch(/https?:\/\//);
  });
  describe('the dark page of the dark theme (View > Dark page, ADR 0005)', () => {
    const page = tokens.darkPage as Record<string, string>;
    const ratio = (a: string, b: string) => {
      const [hi = 0, lo = 0] = [a, b].map(luminance).sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    const luminance = (hex: string) => {
      const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
        const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const at = (name: string) => page[name] ?? '';

    it('overrides every page token, only in the dark theme and not in forced colours', () => {
      expect(Object.keys(page)).toEqual(Object.keys(tokens.page));
      expect(css).toContain(':root[data-theme="dark"][data-page="dark"] {');
      expect(css).toContain(':root:not([data-theme="light"])[data-page="dark"] {');
      expect(css).toContain('@media (forced-colors: none) and (prefers-color-scheme: dark)');
      expect(luminance(at('page-bg'))).toBeLessThan(0.05);
    });

    it('keeps the preview light: the player paints its own white surfaces', () => {
      const selector = ':root[data-theme="dark"][data-page="dark"] .qe-preview {';
      const rule = css.slice(css.indexOf(selector), css.indexOf('}', css.indexOf(selector)));
      expect(rule).toContain(`--qe-page-bg: ${tokens.page['page-bg'].dark};`);
      expect(rule).toContain(`--qe-page-text: ${tokens.page['page-text'].dark};`);
      expect(css).toContain(':root:not([data-theme="light"])[data-page="dark"] .qe-preview {');
    });

    it('[WCAG 2.2 SC 1.4.3] text on the page and its tints is at least 4.5:1', () => {
      for (const text of ['page-text', 'page-muted', 'page-error', 'page-warn', 'page-ok'])
        for (const bg of ['page-bg', 'page-error-weak', 'page-warn-weak', 'page-ok-weak'])
          expect(ratio(at(text), at(bg)), `${text} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(at('page-on-accent'), at('page-accent'))).toBeGreaterThanOrEqual(4.5);
      // qti-bordered is #888888 everywhere (vocab§1.1.6.2).
      expect(ratio('#888888', at('page-bg'))).toBeGreaterThanOrEqual(3);
    });

    it('[WCAG 2.2 SC 1.4.11] frames, controls, selection and focus are at least 3:1', () => {
      for (const mark of ['page-object-rule', 'page-control', 'page-accent', 'page-focus'])
        expect(ratio(at(mark), at('page-bg')), mark).toBeGreaterThanOrEqual(3);
    });
  });
  it('sizes are rem so they follow the interface size', () => {
    expect(css).toContain('--qe-h-ctrl: 2rem;');
    expect(css).toContain('--qe-radius: 6px;');
  });
});
