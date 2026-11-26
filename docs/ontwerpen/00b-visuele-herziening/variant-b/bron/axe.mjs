// axe-core (WCAG 2.2 AA tags, incl. color-contrast) on the real app with variant B injected.
// Usage: node axe.mjs <app-url> [--webkit]
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import fs from 'fs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PNPM = path.join(path.resolve(HERE, '../../../../..'), 'node_modules/.pnpm');
const { chromium, webkit } = await import(pathToFileURL(path.join(PNPM, 'playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const { default: AxeBuilder } = await import(pathToFileURL(path.join(PNPM, '@axe-core+playwright@4.14.1_playwright-core@1.65.1/node_modules/@axe-core/playwright/dist/index.mjs')).href);
const url = process.argv[2];
const css = fs.readFileSync(path.join(HERE, 'tokens.css'), 'utf8').replace(/@font-face\s*{[^}]*}/g, '') + '\n' + fs.readFileSync(path.join(HERE, '..', 'overrides.css'), 'utf8');
const b = await (process.argv.includes('--webkit') ? webkit : chromium).launch();
let bad = 0;
for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 860 }, colorScheme: scheme, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.addInitScript((c) => { const add = () => { const s = document.createElement('style'); s.textContent = c; document.head.appendChild(s); }; if (document.head) add(); else document.addEventListener('DOMContentLoaded', add); }, css);
  await p.goto(url); await p.getByRole('tablist', { name: 'Open documents' }).waitFor();
  const run = async (name) => { const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); bad += r.violations.length; console.log(scheme, name, r.violations.map((v) => `${v.impact} ${v.id} (${v.nodes.length}) ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`)); };
  await run('start');
  await p.locator('[data-start-tile="item"]').focus(); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.activeElement?.getAttribute('role') === 'document');
  await p.keyboard.press('Alt+q'); await p.keyboard.type('Multiple choice'); await p.getByRole('option').first().waitFor(); await p.keyboard.press('Enter');
  await p.locator('.qe-sheet [data-qe-object="interaction"]').waitFor();
  await p.keyboard.press('F7'); await p.waitForTimeout(200); await run('item + problems');
  await p.keyboard.press('F10'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); await run('menu');
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  await p.locator('#qe-doc-panel .qe-sheet').focus(); await p.keyboard.press('Control+s'); await p.getByRole('dialog').waitFor(); await run('dialog');
  await ctx.close();
}
console.log(bad ? `${bad} violation types` : 'axe: clean'); await b.close();
