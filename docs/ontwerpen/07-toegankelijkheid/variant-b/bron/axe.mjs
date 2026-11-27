// axe-core (WCAG 2.2 AA tags) on the main states of the step 7 variant B prototype.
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
  await run('page, start');
  await p.locator('[data-key="p1"]').focus(); await p.keyboard.press('Shift+F10'); await run('context menu'); await p.keyboard.press('Escape');
  await p.keyboard.press('Control+Alt+KeyM'); await run('alternative dialog'); await p.keyboard.press('Escape');
  await p.click('#matbtn'); await run('materials dialog'); await p.keyboard.press('Escape');
  await p.click('#fillall'); await run('page, all paths, markup');
  await p.evaluate(() => { const b = S.item.blocks.find((x) => x.id === 'p2'); const si = b.segs.findIndex((s) => s.cat); S.view = 'page'; S.sel = { kind: 'seg', key: 'p2', si }; render(); });
  await run('word properties');
  await p.click('#s-pron'); await run('pronunciation dialog'); await p.keyboard.press('Escape');
  await p.click('#s-trans'); await run('translation dialog'); await p.keyboard.press('Escape');
  await p.click('#s-gloss'); await run('glossary dialog'); await p.keyboard.press('Escape');
  await p.evaluate(() => { S.sel = { kind: 'block', key: 'p3' }; S.open.aria = true; render(); }); await run('paragraph properties with ARIA');
  await p.evaluate(() => { S.sel = { kind: 'img', key: 'img1' }; render(); }); await run('alt text');
  await p.evaluate(() => { S.sel = { kind: 'math', key: 'p2', si: 1 }; render(); }); await run('formula');
  await p.click('#readbtn'); await run('read aloud'); await p.click('#r-close');
  await p.click('[data-view="pnp"]'); await run('simulate PNP sign + tts');
  await p.selectOption('#pf-preset', 'lang'); await run('simulate PNP second language');
  await p.click('[data-view="xml"]'); await run('xml');
  await ctx.close();
}
console.log(bad ? `${bad} violation types` : 'axe: clean');
await b.close();
