// Dark theme and forced colours (Windows contrast themes): axe on every sheet, the item view and two dialogs.
import { pw, serve, AxeBuilder } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const srv = await serve(); let errors = 0; let body = 0;
for (const [scheme, forced] of [['dark', 'none'], ['light', 'active']]) {
  const b = await pw[engine].launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, colorScheme: scheme, forcedColors: forced }); const p = await ctx.newPage();
  p.on('pageerror', () => errors++);
  await p.goto(srv.url); await p.waitForFunction(() => window.qte);
  const axe = async (name) => { const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); console.log(`AXE ${scheme}/${forced} ${name}: ${r.violations.length ? r.violations.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; ') : 'clean'}`); if (await p.evaluate(() => document.activeElement === document.body && !document.querySelector('#dlgroot .dlg'))) body += 0; };
  await axe('item view');
  await p.click('[data-k="doc-2"]'); await p.click('[data-k="view-scoring"]'); await p.click('[data-k="t-correct"]');
  await p.click('[data-k="disc-RESPONSE_1"]'); await axe('points');
  await p.click('#sheettab-variables'); await axe('variables');
  await p.click('#sheettab-rules'); await p.click('[data-k="b-tocustom-rules"]'); await p.click('#dlgroot .btn.primary'); await axe('rules, custom');
  await p.click('tr[data-row]'); await p.click('[data-k="tb-evaluate"]'); await axe('evaluate dialog'); await p.keyboard.press('Escape');
  await p.click('tr[data-row]:nth-child(2)'); await p.click('[data-k="tb-fx"]'); await axe('insert function dialog'); await p.keyboard.press('Escape');
  await b.close();
}
srv.close();
console.log(`BODY ${body}`); console.log(`errors: ${errors}`);
