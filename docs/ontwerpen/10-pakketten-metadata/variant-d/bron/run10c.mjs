// Dark theme and forced colours (Windows contrast themes): axe on the report, the register with a selection, the
// views for "not used" and "missing", Properties of an item, the dialogs, Problems and the check before saving.
import { pw, serve, AxeBuilder } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const srv = await serve(); let errors = 0; let body = 0;
for (const [scheme, forced] of [['dark', 'none'], ['light', 'active']]) {
  const b = await pw[engine].launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, colorScheme: scheme, forcedColors: forced }); const p = await ctx.newPage();
  p.on('pageerror', () => errors++);
  await p.goto(srv.url); await p.waitForFunction(() => window.qte);
  const axe = async (name) => { await p.waitForTimeout(60); const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); console.log(`AXE ${scheme}/${forced} ${name}: ${r.violations.length ? r.violations.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; ') : 'clean'}`); if (await p.evaluate(() => document.activeElement === document.body)) body++; };
  await p.keyboard.press('Control+o'); await axe('open dialog'); await p.keyboard.press('Enter'); await axe('report after opening');
  await p.focus('[data-k="doc-reg"]'); await p.keyboard.press('Enter'); await p.focus('[data-k="c-1-4"]'); await p.keyboard.press('Shift+ArrowDown'); await p.keyboard.press('Shift+ArrowDown'); await axe('register, three rows selected');
  await p.keyboard.press('Enter'); await axe('keywords dialog'); await p.keyboard.type('plants'); await p.keyboard.press('Enter');
  await p.click('[data-k="c-8-5"]'); await p.keyboard.press('Enter'); await p.keyboard.type('Goal'); await p.focus('[data-k="gu"]'); await p.keyboard.type('https://case.example.org/CFItems/abc'); await p.keyboard.press('Enter'); await axe('item with a learning goal, properties');
  await p.focus('[data-k="vw-missing"]'); await p.keyboard.press('Enter'); await p.focus('[data-k="c-0-0"]'); await axe('missing view'); await p.keyboard.press('Enter'); await axe('missing dialog'); await p.keyboard.press('Escape');
  await p.focus('[data-k="st-prob"]'); await p.keyboard.press('Enter'); await axe('problems');
  await p.keyboard.press('Control+s'); await axe('check before saving'); await p.focus('[data-k="dlg-anyway"]'); await p.keyboard.press('Enter'); await axe('report after saving');
  await b.close();
}
srv.close();
console.log(`BODY ${body}`); console.log(`errors: ${errors}`);
