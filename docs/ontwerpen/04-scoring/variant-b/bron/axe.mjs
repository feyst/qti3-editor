// axe-core (WCAG 2.2 AA tags) on the main states of the step 4 variant B prototype.
// Usage: node axe.mjs chromium|webkit
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PNPM = path.join(path.resolve(HERE, '../../../../..'), 'node_modules/.pnpm');
const { chromium, webkit } = await import(pathToFileURL(path.join(PNPM, 'playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const { default: AxeBuilder } = await import(pathToFileURL(path.join(PNPM, '@axe-core+playwright@4.14.1_playwright-core@1.65.1/node_modules/@axe-core/playwright/dist/index.mjs')).href);
const URL = pathToFileURL(path.resolve(HERE, '../index.html')).href;
const b = await (process.argv[2] === 'webkit' ? webkit : chromium).launch();
let bad = 0;
for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 1320, height: 1100 }, colorScheme: scheme, reducedMotion: 'reduce' }); const p = await ctx.newPage();
  await p.goto(URL);
  const run = async (name) => { const r = await new AxeBuilder({ page: p }).include('#win').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); bad += r.violations.length; console.log(scheme, name, r.violations.map((v) => `${v.impact} ${v.id} (${v.nodes.length}) ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`)); };
  await run('page');
  await p.click('[data-door="RESPONSE_1"]'); await run('scoring, standard');
  await p.evaluate(() => { FILL[1](); FILL[2](); }); await run('mapping + margin');
  await p.click('#mode-cus'); await run('switch dialog'); await p.click('#dlg-ok');
  await p.evaluate(() => FILL[4]()); await run('own rules');
  await p.locator('#tree [role=treeitem]').nth(4).focus(); await p.keyboard.press('Enter'); await run('picker'); await p.keyboard.press('Escape');
  await p.evaluate(() => { FILL[5](); FILL[6](); }); await run('lookup + tester');
  await p.click('[data-osel="GRADE"]'); await run('result properties');
  await ctx.close();
}
console.log(bad ? `${bad} violation types` : 'axe: clean'); await b.close();
