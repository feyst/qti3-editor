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
  it('sizes are rem so they follow the interface size', () => {
    expect(css).toContain('--qe-h-ctrl: 1.8462rem;');
    expect(css).toContain('--qe-radius: 2px;');
  });
});
