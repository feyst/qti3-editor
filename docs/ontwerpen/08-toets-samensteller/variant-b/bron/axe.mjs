// axe-core (WCAG 2.2 AA tags) on the main states of the step 8 variant B prototype.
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
  await run('outline, new test');
  await p.click('#fillall'); await run('outline, all paths, run through');
  await p.click('#showset'); await run('show settings'); await p.click('#showset');
  await p.click('#runbtn');
  await p.evaluate(() => { const i = CUR.rows.findIndex((r) => r.id === 'A'); S.cur = i; render(); });
  await run('section properties');
  await p.click('#addbr'); await run('jump dialog'); await p.keyboard.press('Escape');
  await p.click('#addpre'); await run('condition dialog'); await p.keyboard.press('Escape');
  await p.evaluate(() => { S.cur = 0; render(); }); await run('part properties');
  await p.evaluate(() => { S.cur = -1; render(); }); await run('test properties');
  await p.click('[data-view="points"]'); await run('points sheet');
  await p.click('#addfb'); await run('feedback dialog'); await p.keyboard.press('Escape');
  await p.click('[data-view="rules"]'); await run('rules');
  await p.click('[data-view="xml"]'); await run('xml');
  await p.click('[data-view="outline"]'); await p.click('#big'); await run('60 questions');
  await ctx.close();
}
console.log(bad ? `${bad} violation types` : 'axe: clean');
await b.close();
