// axe-core (WCAG 2.2 AA tags) on the main states of the step 10 variant B prototype.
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
  const esc = () => p.keyboard.press('Escape');
  await run('empty package');
  await p.click('#filebtn'); await run('File › Info, empty');
  await p.click('[data-bs="open"]'); await run('File › Open');
  await p.click('[data-openf="0"]'); await run('import report'); await esc();
  await run('package, q1');
  await p.click('#filebtn'); await run('File › Info, compatibility mode');
  await p.click('[data-bs="check"]'); await run('File › Check package');
  await p.click('[data-bs="save"]'); await run('File › Save as'); await esc();
  await p.click('#linksbtn'); await run('links to files');
  await p.click('[data-pt="images/graph.png"]'); await run('point to another file'); await esc();
  await p.click('#linksbtn'); await p.click('[data-ren="images/bee.png"]'); await run('rename'); await esc();
  await p.click('#addfiles'); await run('add files'); await esc();
  await p.click('#inspic'); await run('insert picture'); await esc();
  await p.click('[data-p="items/q8.xml"]'); await run('q8 without language');
  await p.click('#addgoal'); await run('learning goal'); await esc();
  await p.click('#more summary'); await run('all properties');
  await p.click('[data-view="files"]'); await run('files view');
  await p.click('[data-view="manifest"]'); await run('package structure'); await p.click('[data-view="page"]');
  await p.click('#filebtn'); await p.click('[data-bs="save"]'); await p.click('#sv-go'); await run('save: 4 errors'); await p.click('#dlg-cancel'); await run('saved');
  await p.click('[data-bs="open"]'); await p.click('[data-openf="1"]'); await p.click('#filebtn'); await run('single question, Info'); await esc();
  await p.click('#filebtn'); await p.click('[data-bs="open"]'); await p.click('[data-openf="2"]'); await run('200 questions');
  await ctx.close();
}
console.log(bad ? `${bad} violation types` : 'axe: clean');
await b.close();
