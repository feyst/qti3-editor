// axe-core (WCAG 2.2 AA tags) on the main states of the step 11 variant B prototype, player included.
// Usage: node axe.mjs chromium|webkit
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PNPM = path.join(path.resolve(HERE, '../../../../..'), 'node_modules/.pnpm');
const { chromium, webkit } = await import(pathToFileURL(path.join(PNPM, 'playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const { default: AxeBuilder } = await import(pathToFileURL(path.join(PNPM, '@axe-core+playwright@4.14.1_playwright-core@1.65.1/node_modules/@axe-core/playwright/dist/index.mjs')).href);
const URL = pathToFileURL(path.resolve(HERE, '../index.html')).href;
const b = await (process.argv[2] === 'webkit' ? webkit : chromium).launch();
let bad = 0; let states = 0;
for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 1340, height: 1100 }, colorScheme: scheme, reducedMotion: 'reduce' }); const p = await ctx.newPage();
  await p.goto(URL); await p.waitForTimeout(400);
  const run = async (name) => { await p.waitForTimeout(250); states++; const r = await new AxeBuilder({ page: p }).include('#win').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); bad += r.violations.length; if (r.violations.length) console.log(scheme, name, r.violations.map((v) => `${v.impact} ${v.id} (${v.nodes.length}) ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`)); };
  const q = async (t) => { await p.locator('#pkglist [role="option"]', { hasText: t }).click(); await p.waitForTimeout(150); };
  const fill = async (k) => { await p.evaluate((x) => FILL[x](), k); await p.waitForTimeout(1500); };
  await run('start, Bees 1');
  await q('Bees 6'); await run('30 problems');
  await p.keyboard.press('F8'); await run('a problem open with its fixes');
  await p.locator('[data-filter="error"]').click(); await p.keyboard.press('F8'); await run('errors, grouped');
  await p.locator('.prow.sel details.why summary').click(); await run('why');
  const fx = p.locator('.prow.sel [data-fix]', { hasText: 'Describe' }); if (await fx.count()) { await fx.click(); await run('describe the picture'); await p.keyboard.press('Escape'); }
  await p.locator('[data-scope="pkg"]').click(); await run('whole package'); await p.locator('[data-scope="doc"]').click();
  await fill('1'); await run('try: right answer after three attempts');
  await p.locator('#pvpil').click(); await run('show hidden'); await p.locator('#pvpil').click();
  await p.locator('#st-more').click(); await run('more settings'); await p.keyboard.press('Escape');
  await fill('2'); await run('try: partial feedback after the fix');
  await fill('3'); await run('try: draw fails');
  await fill('4'); await run('try: read aloud and glossary');
  await fill('5'); await run('try: answer not valid');
  await p.keyboard.press('Escape'); await q('Bees 5'); await p.keyboard.press('Control+F2'); await p.waitForTimeout(600); await run('try: adaptive with a hint button');
  await p.keyboard.press('Escape'); await fill('6'); await run('after three fixes');
  await p.locator('#openbank').click(); await p.waitForTimeout(600); await run('200 questions');
  await p.locator('[data-scope="pkg"]').click(); await p.locator('#plist [data-pg]').first().click(); await run('200: a group open');
  await ctx.close();
}
console.log(bad ? `${bad} violation types` : `axe: clean (${states} states)`);
await b.close();
