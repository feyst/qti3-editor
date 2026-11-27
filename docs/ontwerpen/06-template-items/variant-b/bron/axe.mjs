// axe-core (WCAG 2.2 AA tags) on the main states of the step 6 variant B prototype.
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
  await p.evaluate(() => { const ed = document.querySelector('[data-pkey="p0"]'); ed.focus(); const r = document.createRange(); r.setStart(ed.firstChild, 8); r.setEnd(ed.firstChild, 9); getSelection().removeAllRanges(); getSelection().addRange(r); });
  await p.keyboard.press('Control+F9'); await run('make variable dialog'); await p.keyboard.press('Escape');
  await p.evaluate(() => { FILL[1](); FILL[2](); FILL[3](); FILL[4](); });
  await run('page filled, draws');
  await p.click('[data-var="avg"]'); await run('field properties');
  await p.click('#q1key'); await run('answer dialog'); await p.keyboard.press('Escape');
  await p.click('#trybtn'); await run('try row');
  await p.click('[data-view="vars"]'); await run('variables sheet');
  await p.click('[data-vsel="a"]'); await run('variable properties');
  await p.click('[data-view="rules"]'); await run('rules');
  await ctx.close();
}
console.log(bad ? `${bad} violation types` : 'axe: clean'); await b.close();
