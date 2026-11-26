// Screenshots of the REAL app (apps/web, e2e build) with variant B's tokens injected after the app's
// own stylesheet: the generated tokens.css (same :root selectors, later wins) plus overrides.css.
// Usage:
//   node shots.mjs <app-url> <out-dir> [--baseline]      e.g. http://127.0.0.1:4291
// Build and serve the app first (see README in this folder).
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import fs from 'fs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../..');
const { chromium, webkit } = await import(pathToFileURL(path.join(ROOT, 'node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const [url, out] = process.argv.slice(2);
const baseline = process.argv.includes('--baseline');
const engName = process.argv.includes('--webkit') ? 'webkit' : 'chromium';
fs.mkdirSync(out, { recursive: true });
const css = baseline ? '' : fs.readFileSync(path.join(HERE, 'tokens.css'), 'utf8').replace(/@font-face\s*{[^}]*}/g, '') + '\n' + fs.readFileSync(path.join(HERE, '..', 'overrides.css'), 'utf8');

const b = await (engName === 'webkit' ? webkit : chromium).launch();
const errs = [];
async function page(scheme, w = 1366, h = 860, forced = false) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, reducedMotion: 'reduce', forcedColors: forced ? 'active' : 'none' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  if (css) await p.addInitScript((c) => { const add = () => { const s = document.createElement('style'); s.id = 'variant-b'; s.textContent = c; document.head.appendChild(s); }; if (document.head) add(); else document.addEventListener('DOMContentLoaded', add); }, css);
  await p.goto(url);
  await p.getByRole('tablist', { name: 'Open documents' }).waitFor();
  return p;
}
async function newItemWithChoice(p) {
  await p.locator('[data-start-tile="item"]').focus(); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.activeElement?.getAttribute('role') === 'document');
  await p.keyboard.type('Plants and light');
  await p.keyboard.press('Enter');
  await p.keyboard.press('Alt+q'); await p.keyboard.type('Multiple choice'); await p.getByRole('option').first().waitFor(); await p.keyboard.press('Enter');
  await p.locator('.qe-sheet [data-qe-object="interaction"]').waitFor();
  await p.keyboard.type('Which pigment makes leaves green?'); await p.keyboard.press('Enter');
  await p.keyboard.type('Xanthophyll'); await p.keyboard.press('Enter');
  await p.keyboard.type('Chlorophyll'); await p.keyboard.press('Control+Enter');
  await p.keyboard.press('Enter'); await p.keyboard.type('Carotene');
  await p.waitForTimeout(150);
}
const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`) });
for (const scheme of ['light', 'dark']) {
  let p = await page(scheme); await p.waitForTimeout(200); await shot(p, `start-${scheme}`);
  await newItemWithChoice(p); await shot(p, `item-choice-${scheme}`);
  await p.keyboard.press('F10'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); await shot(p, `menu-${scheme}`);
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  await p.locator('#qe-doc-panel .qe-sheet').focus(); await p.keyboard.press('Control+s'); await p.getByRole('dialog').waitFor(); await p.waitForTimeout(100); await shot(p, `dialog-${scheme}`);
  await p.keyboard.press('Escape');
  await p.context().close();
  // Problems with errors and warnings: an empty question in an untitled item.
  p = await page(scheme);
  await p.locator('[data-start-tile="item"]').focus(); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.activeElement?.getAttribute('role') === 'document');
  await p.keyboard.press('Alt+q'); await p.keyboard.type('Multiple choice'); await p.getByRole('option').first().waitFor(); await p.keyboard.press('Enter');
  await p.locator('.qe-sheet [data-qe-object="interaction"]').waitFor();
  await p.keyboard.press('F7'); await p.locator('[data-region="problems"]').waitFor(); await p.waitForTimeout(200); await shot(p, `problems-${scheme}`);
  await p.context().close();
  p = await page(scheme, 760, 860); await newItemWithChoice(p); await shot(p, `narrow-${scheme}`); await p.context().close();
}
{ const p = await page('light', 1366, 860, true); await newItemWithChoice(p); await shot(p, 'forced-colors'); await p.context().close(); }
console.log(engName, errs.length ? errs : 'no page errors');
await b.close();
