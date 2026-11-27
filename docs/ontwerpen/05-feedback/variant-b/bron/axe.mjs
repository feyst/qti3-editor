// axe-core (WCAG 2.2 AA tags) on the main states of the step 5 variant B prototype.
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
  await run('page, empty');
  await p.click('#addfb-RESPONSE_1'); await run('when menu'); await p.keyboard.press('Escape');
  await p.evaluate(() => { FILL[1](); FILL[2](); FILL[3](); FILL[4](); });
  await p.click('[data-fb="fb1"]'); await run('author, all feedback, properties');
  await p.click('#st-all'); await run('all feedback list'); await p.click('#st-props');
  await p.click('#addfb-item'); await p.keyboard.press('End'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('Enter'); await p.waitForTimeout(50); await run('score dialog'); await p.keyboard.press('Escape');
  await p.selectOption('#showsel', 'pickB'); await run('show as: picks B');
  await p.selectOption('#showsel', 'try'); await run('try it');
  await p.selectOption('#showsel', 'author'); await p.click('[data-view="rules"]'); await run('rules');
  await p.click('#toown'); await run('own rules dialog'); await p.click('#dlg-ok');
  await ctx.close();
}
console.log(bad ? `${bad} violation types` : 'axe: clean'); await b.close();
