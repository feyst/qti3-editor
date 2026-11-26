// Contrast table for variant B (WCAG 2.2 relative luminance). Same pairs as the ADR 0005 guideline.
// Usage: node contrast.mjs [--md]   Exit code 1 if a pair fails.
import { readFileSync } from 'fs';
const t = JSON.parse(readFileSync(new URL('../tokens.json', import.meta.url), 'utf8'));
const all = { ...t.color, ...t.page };
const lum = (hex) => { const n = hex.replace('#', ''); const c = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [
  ['text', 'surface', 4.5], ['text', 'panel', 4.5], ['text', 'chrome', 4.5], ['text', 'canvas', 4.5], ['text', 'hover', 4.5], ['text', 'pressed', 4.5],
  ['text-muted', 'panel', 4.5], ['text-muted', 'chrome', 4.5], ['text-muted', 'surface', 4.5], ['text-muted', 'hover', 4.5],
  ['sel-text', 'accent-weak', 4.5], ['text', 'accent-weak', 4.5], ['on-accent', 'accent', 4.5], ['accent', 'panel', 4.5], ['accent', 'surface', 4.5], ['accent', 'chrome', 4.5],
  ['error', 'panel', 4.5], ['error', 'surface', 4.5], ['error', 'chrome', 4.5], ['error', 'error-weak', 4.5],
  ['warn', 'panel', 4.5], ['warn', 'chrome', 4.5], ['warn', 'warn-weak', 4.5], ['ok', 'panel', 4.5], ['ok', 'chrome', 4.5],
  ['ctrl-border', 'panel', 3], ['ctrl-border', 'surface', 3], ['ctrl-border', 'chrome', 3],
  ['focus', 'panel', 3], ['focus', 'chrome', 3], ['focus', 'canvas', 3], ['focus', 'surface', 3], ['focus', 'accent-weak', 3],
  ['page-text', 'page-bg', 4.5], ['page-muted', 'page-bg', 4.5], ['page-on-accent', 'page-accent', 4.5], ['page-accent', 'page-bg', 3], ['page-focus', 'page-bg', 3],
  ['page-control', 'page-bg', 3], ['page-object-rule', 'page-bg', 3], ['page-error', 'page-bg', 4.5], ['page-error', 'page-error-weak', 4.5],
  ['page-warn', 'page-warn-weak', 4.5], ['page-ok', 'page-bg', 4.5], ['page-text', 'page-ok-weak', 4.5], ['page-ok', 'page-ok-weak', 4.5],
];
let fail = 0; const rows = [];
for (const [f, b, need] of pairs) {
  const l = ratio(all[f].light, all[b].light), d = ratio(all[f].dark, all[b].dark);
  if (l < need || d < need) fail++;
  rows.push([f, b, l, d, need]);
}
const fmt = (v) => v.toFixed(1).replace('.', ',');
if (process.argv.includes('--md')) {
  console.log('| Voorgrond | Achtergrond | Licht | Donker | Eis |\n|---|---|---|---|---|');
  rows.forEach(([f, b, l, d, n]) => console.log(`| \`${f}\` | \`${b}\` | ${fmt(l)} | ${fmt(d)} | ${fmt(n)} |`));
} else rows.forEach(([f, b, l, d, n]) => console.log(`${(l < n || d < n) ? 'FAIL' : 'ok  '} ${f.padEnd(17)} on ${b.padEnd(16)} light ${fmt(l).padStart(5)}  dark ${fmt(d).padStart(5)}  need ${n}`));
console.error(`${rows.length} pairs, ${fail} failing`);
process.exit(fail ? 1 : 0);
