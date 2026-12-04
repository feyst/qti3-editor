// Dark theme and forced colours (Windows contrast themes): axe on an item with a linked text beside the question, the
// dialogs, the shared text as a document, the sharing sheet with a selection and a cell that differs, Problems.
import { pw, serve, AxeBuilder } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const srv = await serve(); let errors = 0; let body = 0;
for (const [scheme, forced] of [['dark', 'none'], ['light', 'active']]) {
  const b = await pw[engine].launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, colorScheme: scheme, forcedColors: forced }); const p = await ctx.newPage();
  p.on('pageerror', () => errors++);
  await p.goto(srv.url); await p.waitForFunction(() => window.qte);
  const axe = async (name) => { const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); console.log(`AXE ${scheme}/${forced} ${name}: ${r.violations.length ? r.violations.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; ') : 'clean'}`); if (await p.evaluate(() => document.activeElement === document.body)) body++; };
  await p.focus('[data-k="b0"]'); await p.keyboard.press('Shift+ArrowDown'); await p.keyboard.press('Shift+ArrowDown');
  await axe('item, three paragraphs selected');
  await p.keyboard.press('Control+Shift+M'); await axe('make a shared text dialog'); await p.keyboard.press('Enter');
  await p.click('[data-k="pl-left"]'); await p.waitForTimeout(80); await axe('item, linked text left of the question');
  await p.keyboard.press('Control+Shift+K'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Shift+ArrowDown'); await p.keyboard.press('Space');
  await p.keyboard.press('End'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Enter');
  await axe('calculator dialog'); await p.keyboard.press('Enter'); await axe('sheet with a selection and a cell that differs');
  await p.click('[data-k="ch-1"]'); await axe('shared text document');
  await p.focus('[data-k="b1"]'); await p.keyboard.press('Enter'); await p.keyboard.type('x'); await axe('used by three items dialog'); await p.keyboard.press('Escape');
  await p.click('[data-k="st-prob"]'); await axe('problems');
  await p.click('[data-k="pg-0"]'); await axe('item with a broken link');
  await b.close();
}
srv.close();
console.log(`BODY ${body}`); console.log(`errors: ${errors}`);
