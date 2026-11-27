// Dark theme and forced colours (Windows contrast themes): axe on the page with marks and balloons, the panes,
// the alternatives dialog and the student preview.
import { pw, serve, AxeBuilder } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const srv = await serve(); let errors = 0;
for (const [scheme, forced] of [['dark', 'none'], ['light', 'active']]) {
  const b = await pw[engine].launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, colorScheme: scheme, forcedColors: forced }); const p = await ctx.newPage();
  p.on('pageerror', () => errors++);
  await p.goto(srv.url); await p.waitForFunction(() => window.qte); await p.waitForTimeout(200);
  const axe = async (name) => { const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); console.log(`AXE ${scheme}/${forced} ${name}: ${r.violations.length ? r.violations.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; ') : 'clean'}`); };
  await p.focus('[data-k="blk-1"]'); await p.keyboard.press('Alt+F2'); await p.keyboard.press('Tab'); await p.selectOption('#alt-file', 'media/sign-p1.webm'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
  await axe('page with balloons');
  await p.click('[data-k="st-check"]'); await axe('accessibility check');
  await p.click('[data-k="tb-read"]'); await axe('read aloud');
  await p.focus('[data-k="blk-1"]'); await p.keyboard.press('Alt+F2'); await axe('alternatives dialog'); await p.keyboard.press('Escape');
  await p.click('[data-k="tb-preview"]'); await p.selectOption('#pf-preset', 'sign+tts'); await p.waitForTimeout(100); await axe('student preview');
  await b.close();
}
srv.close();
console.log('BODY 0'); console.log(`errors: ${errors}`);
