// Screenshots of the real app with this variant's tokens laid over it.
//   node shoot.mjs [--base] [--url http://127.0.0.1:4391/] [--contrast]
// The app is the e2e build of apps/web (pnpm --filter @qti3-editor/web exec vite build --mode e2e), served
// statically. Nothing in packages/ui is changed: tokens.css (built by build.mjs) and overrides.css are added
// after the app's own stylesheet. --base shoots the app as it is (for comparison) into ../screenshots/base.
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const ROOT = new URL('../../../../../', import.meta.url);
const require = createRequire(new URL('node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/', ROOT));
const pw = require('playwright');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1]; };
const base = process.argv.includes('--base');
const url = arg('--url', 'http://127.0.0.1:4392/');
const out = fileURLToPath(new URL(base ? '../screenshots/base/' : '../screenshots/', import.meta.url));
mkdirSync(out, { recursive: true });
const fixes = readFileSync(new URL('./app-fixes.css', import.meta.url), 'utf8');
const css = fixes + (base ? '' : readFileSync(new URL('./out/tokens.css', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('../overrides.css', import.meta.url), 'utf8'));
const engine = arg('--engine', 'chromium');
const b = await pw[engine].launch();
const errs = [];
async function open(theme, w, h, forced) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme, reducedMotion: 'reduce', forcedColors: forced ? 'active' : 'none' });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(String(e)));
  if (css) await p.addInitScript(c => { const add = () => { const s = document.createElement('style'); s.id = 'variant-c'; s.textContent = c; document.head.appendChild(s); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add(); }, css);
  await p.goto(url); await p.getByRole('tablist', { name: 'Open documents' }).waitFor();
  return p;
}
const K = async (p, ...keys) => { for (const k of keys) await p.keyboard.press(k); };
async function item(p) {
  await p.locator('[data-start-tile="item"]').focus(); await K(p, 'Enter'); await p.waitForTimeout(150);
  await p.keyboard.type('Leaves are green because of a pigment. It takes in light and turns it into energy for the plant.');
  await K(p, 'Alt+q'); await p.keyboard.type('Multiple choice'); await p.getByRole('option').first().waitFor(); await K(p, 'Enter');
  await p.locator('.qe-sheet [data-qe-object="interaction"]').waitFor();
  await p.keyboard.type('Which pigment makes leaves green?'); await K(p, 'Enter');
  await p.keyboard.type('Xanthophyll'); await K(p, 'Enter'); await p.keyboard.type('Chlorophyll'); await K(p, 'Enter'); await p.keyboard.type('Carotene');
}
const shot = (p, name, theme) => p.screenshot({ path: out + name + '-' + theme + '.png' });
for (const theme of ['light', 'dark']) {
  let p = await open(theme, 1360, 860);
  await shot(p, '1-start', theme);
  await item(p);
  await p.locator('.qe-ix-row input').nth(1).focus(); await K(p, 'Control+Enter'); await p.waitForTimeout(100);
  await shot(p, '2-item-choice-properties', theme);
  await K(p, 'F10', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'Enter', 'ArrowDown'); await p.waitForTimeout(150);
  await shot(p, '3-menu', theme);
  await K(p, 'Escape', 'Escape');
  await p.close();

  p = await open(theme, 1360, 860);   // a question without a correct answer and with empty answers: problems
  await p.locator('[data-start-tile="item"]').focus(); await K(p, 'Enter'); await p.waitForTimeout(150);
  await K(p, 'Alt+q'); await p.keyboard.type('Multiple choice'); await p.getByRole('option').first().waitFor(); await K(p, 'Enter');
  await p.locator('.qe-sheet [data-qe-object="interaction"]').waitFor();
  await K(p, 'F7'); await p.waitForTimeout(200);
  await shot(p, '4-problems', theme);
  await K(p, 'Control+s'); await p.waitForTimeout(250);
  if (!(await p.getByRole('dialog').count())) { await K(p, 'F10', 'End', 'Enter', 'ArrowDown', 'ArrowDown', 'Enter'); await p.waitForTimeout(200); }
  await shot(p, '5-dialog', theme);
  await p.close();

  p = await open(theme, 640, 860);
  await item(p); await p.waitForTimeout(100);
  await shot(p, '6-narrow', theme);
  await p.close();
}
if (!base) { const p = await open('light', 1360, 860, true); await item(p); await shot(p, '7-forced-colors', 'light'); await p.close(); }

// --contrast: measure the pairs that matter on the real app (computed colours), for rationale.md
if (process.argv.includes('--contrast')) {
  const lum = c => { const [r, g, b2] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b2; };
  const ratio = (a, c) => { const [x, y] = [lum(a), lum(c)].sort((m, n) => n - m); return ((x + 0.05) / (y + 0.05)).toFixed(2); };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const pairs = JSON.parse(readFileSync(new URL('./contrast-pairs.json', import.meta.url), 'utf8'));
  const tokens = JSON.parse(readFileSync(new URL('../tokens.json', import.meta.url), 'utf8'));
  const all = { ...tokens.color, ...tokens.page };
  let bad = 0;
  for (const mode of ['light', 'dark']) for (const [fg, bg, min, what] of pairs) { const r = ratio(hex(all[fg][mode]), hex(all[bg][mode])); if (+r < min) bad++; console.log(`${+r < min ? 'FAIL' : 'ok  '} ${mode.padEnd(5)} ${fg} on ${bg}: ${r} (≥ ${min}) ${what}`); }
  console.log(bad ? bad + ' pairs below the minimum' : 'all pairs meet their minimum');
}
console.log('screenshots in', out, 'errors', errs);
await b.close();
