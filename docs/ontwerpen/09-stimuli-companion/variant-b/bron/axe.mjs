// axe-core (WCAG 2.2 AA tags) on the main states of the step 9 variant B prototype.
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
  await run('start, problems');
  await p.click('[data-oi="0"]'); await p.keyboard.press('Shift+ArrowDown'); await p.keyboard.press('Control+Alt+KeyS'); await run('make shared text dialog'); await p.click('#dlg-ok');
  await p.click('#ps [data-ps="reading-text"], #ps [data-ps="the-life-of-a-bee"]'); await run('shared text as document');
  await p.click('#pbody details.adv summary'); await run('shared text, more');
  await p.click('#useinq'); await run('use in other questions dialog'); await p.keyboard.press('Escape');
  await p.reload(); await p.click('#fillall');
  await p.evaluate(() => openDoc('q2')); await run('q2, shared text left of the question');
  await p.click('[data-place]'); await run('place dialog'); await p.keyboard.press('Escape');
  await p.evaluate(() => { S.okChange = {}; }); await p.focus('.stimbox'); await p.keyboard.press('Enter'); await run('editing the shared text');
  await p.keyboard.type('x'); await run('warning before the first change'); await p.click('#w-no'); await p.keyboard.press('Escape');
  await p.evaluate(() => openDoc('q3')); await run('q3, two shared texts');
  await p.keyboard.press('Control+Alt+KeyT'); await p.keyboard.press('Escape');
  await p.evaluate(() => { S.qsel = new Set(['q1', 'q2', 'q3', 'q4', 'q5', 'q6']); render(); }); await p.click('#selmat'); await run('materials for 6 questions (Different)'); await p.keyboard.press('Escape');
  await p.click('[data-fix^="gloss"]'); await run('glossary dialog'); await p.keyboard.press('Escape');
  await p.click('[data-view="xml"]'); await run('xml');
  await p.click('[data-view="manifest"]'); await run('package manifest');
  await p.click('#qnbtn'); await p.click('[data-view="page"]'); await run('QTI names on');
  await ctx.close();
}
console.log(bad ? `${bad} violation types` : 'axe: clean');
await b.close();
