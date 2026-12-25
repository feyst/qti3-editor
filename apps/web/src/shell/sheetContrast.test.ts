// @vitest-environment node
// The colours of the dark theme on the light sheet and in the pop-ups (WCAG audit F1, F5).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import tokens from '../../../../packages/ui/src/tokens/tokens.json';

const css = ['../app.css', '../ix-sentence.css']
  .map((file) => readFileSync(new URL(file, import.meta.url), 'utf8'))
  .join('\n')
  .replace(/\/\*[\s\S]*?\*\//g, '');

/** The value of `property` in the rules that name `selector`. */
function declared(selector: string, property: string): string | undefined {
  let value: string | undefined;
  for (const [, selectors = '', body = ''] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!selectors.split(',').some((s) => s.trim() === selector)) continue;
    value = new RegExp(`(?:^|;)\\s*${property}:\\s*([^;]+)`).exec(body)?.[1]?.trim() ?? value;
  }
  return value;
}

/** The dark-theme colour behind `var(--qe-name)`. */
function dark(value: string | undefined): string {
  const name = /var\(--qe-([a-z-]+)\)/.exec(value ?? '')?.[1] ?? '';
  const all: Record<string, { dark: string }> = { ...tokens.color, ...tokens.page };
  return all[name]?.dark ?? '';
}

function ratio(a: string, b: string): number {
  const luminance = (hex: string): number => {
    const [r = 0, g = 0, bl = 0] = [1, 3, 5].map((at) => {
      const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi = 0, lo = 0] = [a, b].map(luminance).sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('dark theme', () => {
  it('[WCAG 2.2 SC 2.4.7, 1.4.11] the focus ring on the light sheet is at least 3:1', () => {
    const ring = dark(declared('.qe-page', '--qe-focus'));
    expect(ratio(ring, dark(declared('.qe-page', 'background')))).toBeGreaterThanOrEqual(3);
  });

  it('[WCAG 2.2 SC 1.4.3] a sentence with fields in a pop-up is at least 4.5:1', () => {
    const behind = dark(declared('.qe-popover', 'background'));
    for (const el of ['.qe-ix-sentence', '.qe-ix-sentence-input', '.qe-ix-sentence-select']) {
      const text = dark(declared(`.qe-popover ${el}`, 'color'));
      expect(ratio(text, behind), el).toBeGreaterThanOrEqual(4.5);
    }
  });
});
