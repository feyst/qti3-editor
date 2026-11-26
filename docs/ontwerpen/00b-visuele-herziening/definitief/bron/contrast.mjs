// WCAG 2.2 contrast of every text and boundary pair in tokens.json, light and dark.
// node contrast.mjs            prints a Markdown table and exits 1 if a pair fails
// node contrast.mjs --json     the same as JSON (used by build-stylepage.mjs)
import { readFileSync } from 'node:fs';
const t = JSON.parse(readFileSync(new URL('../tokens.json', import.meta.url), 'utf8'));
const all = { ...t.color, ...t.page };
const lum = (hex) => { const n = hex.replace('#', ''); const c = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// [foreground, background, minimum, what]
const PAIRS = [
  ['text', 'chrome', 4.5, 'tool text on menu bar / toolbar'], ['text', 'panel', 4.5, 'tool text on panels'], ['text', 'surface', 4.5, 'text in fields, menus, dialogs'], ['text', 'canvas', 4.5, 'text on the desk'],
  ['text-muted', 'chrome', 4.5, 'hints on chrome'], ['text-muted', 'panel', 4.5, 'hints on panels'], ['text-muted', 'surface', 4.5, 'hints in menus/dialogs'], ['text-muted', 'hover', 4.5, 'hint on a hovered row'],
  ['text', 'hover', 4.5, 'text on hover'], ['text', 'pressed', 4.5, 'text on pressed'],
  ['sel-text', 'accent-weak', 4.5, 'selected row text'], ['on-accent', 'accent', 4.5, 'primary button text'], ['on-accent', 'accent-hover', 4.5, 'primary button hover'], ['on-accent', 'accent-pressed', 4.5, 'primary button pressed'],
  ['accent', 'surface', 4.5, 'link / accent text on surface'], ['accent', 'panel', 3, 'selection bar on panel'], ['accent', 'chrome', 3, 'tab underline on chrome'],
  ['focus', 'chrome', 3, 'focus ring on chrome'], ['focus', 'panel', 3, 'focus ring on panel'], ['focus', 'surface', 3, 'focus ring on surface'], ['focus', 'accent-weak', 3, 'focus ring on a selected row'],
  ['ctrl-border', 'surface', 3, 'field boundary'], ['ctrl-border', 'panel', 3, 'field boundary on panel'], ['ctrl-border', 'chrome', 3, 'button boundary on chrome'],
  ['error', 'panel', 4.5, 'error text'], ['error', 'surface', 4.5, 'error text in a dialog'], ['error', 'error-weak', 4.5, 'error flag'], ['error', 'chrome', 4.5, 'error count in status bar'],
  ['warn', 'panel', 4.5, 'warning text'], ['warn', 'warn-weak', 4.5, 'warning flag'], ['warn', 'chrome', 4.5, 'warning count in status bar'],
  ['ok', 'panel', 4.5, 'ok text'], ['ok', 'chrome', 4.5, 'no problems in status bar'],
  ['page-text', 'page-bg', 4.5, 'item text'], ['page-muted', 'page-bg', 4.5, 'object tab label'], ['page-on-accent', 'page-accent', 4.5, 'selected object tab'],
  ['page-accent', 'page-bg', 3, 'selection frame on the page'], ['page-focus', 'page-bg', 3, 'focus ring on the page'], ['page-control', 'page-bg', 3, 'candidate controls'], ['page-object-rule', 'page-bg', 3, 'object frame'],
  ['page-error', 'page-bg', 4.5, 'error flag on page'], ['page-error', 'page-error-weak', 4.5, 'error flag on its tint'], ['page-warn', 'page-bg', 4.5, 'warning flag on page'], ['page-warn', 'page-warn-weak', 4.5, 'warning flag on its tint'],
  ['page-ok', 'page-bg', 4.5, 'correct marking'], ['page-ok', 'page-ok-weak', 4.5, 'correct marking on its tint'], ['page-text', 'page-ok-weak', 4.5, 'text of the correct answer'],
];
const rows = []; let fail = 0;
for (const [f, b, min, what] of PAIRS) for (const mode of ['light', 'dark']) {
  const r = ratio(all[f][mode], all[b][mode]); const ok = r >= min; if (!ok) fail++;
  rows.push({ f, b, mode, fg: all[f][mode], bg: all[b][mode], ratio: Math.round(r * 100) / 100, min, ok, what });
}
// focus vs selection must differ: the ring is not the accent
const sameFocus = ['light', 'dark'].filter((m) => all.focus[m] === all.accent[m]); if (sameFocus.length) { fail++; console.error('focus equals accent in ' + sameFocus); }
if (process.argv.includes('--json')) { console.log(JSON.stringify(rows)); process.exit(0); }
console.log('| Voorgrond | Achtergrond | Wat | Licht | Donker | Eis |\n|---|---|---|---|---|---|');
for (let i = 0; i < rows.length; i += 2) { const l = rows[i], d = rows[i + 1]; console.log(`| \`${l.f}\` | \`${l.b}\` | ${l.what} | ${l.ratio.toFixed(2)}${l.ok ? '' : ' ✗'} | ${d.ratio.toFixed(2)}${d.ok ? '' : ' ✗'} | ${l.min}:1 |`); }
console.log(fail ? `\n${fail} pair(s) FAIL` : '\nAll pairs pass.');
process.exit(fail ? 1 : 0);
