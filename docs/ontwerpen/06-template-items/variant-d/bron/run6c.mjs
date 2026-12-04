// Dark theme and forced colours (Windows contrast themes): axe on the page with merge fields and a conditional
// answer, the Insert value dialog, a page shown as a draw, the Draws table with a lock, Problems, Rules, Variables
// and Try it.
import { pw, serve, AxeBuilder } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const srv = await serve(); let errors = 0; let body = 0;
for (const [scheme, forced] of [['dark', 'none'], ['light', 'active']]) {
  const b = await pw[engine].launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, colorScheme: scheme, forcedColors: forced }); const p = await ctx.newPage();
  p.on('pageerror', () => errors++);
  await p.goto(srv.url); await p.waitForFunction(() => window.qte);
  const axe = async (name) => { const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); console.log(`AXE ${scheme}/${forced} ${name}: ${r.violations.length ? r.violations.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; ') : 'clean'}`); if (await p.evaluate(() => document.activeElement === document.body)) body++; };
  await p.click('[data-k="doc-2"]');
  await p.focus('[data-k="o-RESPONSE-ODD"]'); await p.click('[data-k="p-show-0"]'); await p.waitForTimeout(80);
  await p.focus('[data-k="b0"]'); await p.keyboard.press('Enter');
  await axe('page with a merge field and a conditional answer');
  await p.keyboard.press('Alt+Shift+F'); await axe('insert value dialog'); await p.keyboard.press('Enter');
  await p.click('[data-k="tb-cons"]'); await axe('condition dialog'); await p.keyboard.press('Escape');
  await p.click('[data-k="lock-1"]'); await p.click('[data-k="col-1"]'); await axe('shown as a draw, one locked');
  await p.click('[data-k="banner-all"]');
  await p.click('[data-k="tab-problems"]'); await axe('problems');
  await p.click('[data-k="view-scoring"]'); await axe('rules sheet');
  await p.click('[data-k="r-add"]'); await axe('add a rule dialog'); await p.keyboard.press('Escape');
  await p.click('[data-k="sheettab-variables"]'); await axe('variables sheet');
  await p.click('[data-k="view-try"]'); await axe('try it');
  await b.close();
}
srv.close();
console.log(`BODY ${body}`); console.log(`errors: ${errors}`);
