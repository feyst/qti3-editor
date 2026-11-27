// Dark theme and forced colours (Windows contrast themes): axe on the page with feedback of all kinds, Show as, the
// who-sees-what table, the problem list, the Rules sheet, Try it and the Add feedback dialog.
import { pw, serve, AxeBuilder } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const srv = await serve(); let errors = 0; let body = 0;
for (const [scheme, forced] of [['dark', 'none'], ['light', 'active']]) {
  const b = await pw[engine].launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, colorScheme: scheme, forcedColors: forced }); const p = await ctx.newPage();
  p.on('pageerror', () => errors++);
  await p.goto(srv.url); await p.waitForFunction(() => window.qte);
  const axe = async (name) => { const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); console.log(`AXE ${scheme}/${forced} ${name}: ${r.violations.length ? r.violations.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; ') : 'clean'}`); if (await p.evaluate(() => document.activeElement === document.body)) body++; };
  await p.evaluate(() => qte.open(qte.sample('6-hint-example.xml'), 'hint-example.xml'));
  await p.focus('[data-k="q-RESPONSE_1"]');
  await axe('page with feedback');
  await p.keyboard.press('Control+Shift+F'); await axe('add feedback dialog'); await p.keyboard.press('Escape');
  await p.click('[data-k="tb-next"]'); await axe('show as');
  await p.click('[data-k="banner-all"]');
  await p.click('[data-k="tab-problems"]'); await axe('problems');
  await p.click('[data-k="view-scoring"]'); await axe('rules sheet');
  await p.click('[data-k="view-try"]'); await p.click('[data-k="t-HINT_1"]'); await axe('try it after a hint');
  await b.close();
}
srv.close();
console.log(`BODY ${body}`); console.log(`errors: ${errors}`);
