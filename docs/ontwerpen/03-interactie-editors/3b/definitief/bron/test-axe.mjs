// Run from anywhere: node test-axe.mjs [chromium|webkit]. Output (XML, screenshots) goes to ./out (not committed).
import { mkdirSync as __mk } from 'node:fs';
import { fileURLToPath as __f } from 'node:url';
const ROOT = new URL('../../../../../../', import.meta.url);
const OUT = __f(new URL('./out', import.meta.url)); __mk(OUT, { recursive: true });
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(new URL('node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/', ROOT));
const pw = require('playwright');
const axeSrc = fs.readFileSync(new URL('node_modules/.pnpm/axe-core@4.14.1/node_modules/axe-core/axe.min.js', ROOT), 'utf8');
const eng = process.argv[2] || 'chromium';
const b = await pw[eng].launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
p.on('pageerror', e => console.log('ERR', String(e)));
await p.goto(new URL('../index.html', import.meta.url).href);
await p.evaluate(axeSrc);
const axe = async (name) => { const r = await p.evaluate(async () => { const r = await window.axe.run(document.getElementById('win')); return r.violations.map(v => v.impact + ' ' + v.id + ' x' + v.nodes.length + ': ' + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')); }); console.log(name, r.length ? '\n  ' + r.join('\n  ') : 'clean'); };
await axe('initial');
await p.click('#fill-all'); await axe('filled, nothing selected');
const ids = await p.evaluate(() => window.__qe.M().blocks.filter(b => b.k === 'obj').map(b => b.id));
for (const id of ids) { const f = (await p.$('#obj-' + id + ' .lab')) || (await p.$('#obj-' + id + ' [data-place]')); await f.focus(); await axe('selected ' + id); }
await p.focus('#lab-A1'); await p.keyboard.press('F2'); await p.keyboard.press('PageDown'); await axe('pen point mode');
await p.keyboard.press('Enter'); await p.keyboard.press('Shift+F10'); await axe('row menu'); await p.keyboard.press('Escape');
await p.click('#pt-a'); await axe('accessibility tab'); await p.click('#pt-p');
await p.click('#showqn'); await p.evaluate(() => { const S = window.__qe.S; S.open.look = S.open.more = true; }); await p.focus('#lab-A2'); await axe('all sections + qti names');
for (const id of ids) { await p.focus('#obj-' + id); await p.keyboard.press('Control+Shift+F2'); await axe('try ' + id); const l = await p.$('#tl-' + id); if (l) { await l.click(); await axe('try list ' + id); } await p.keyboard.press('Escape'); }
await p.focus('#insq'); await p.keyboard.press('Enter'); await axe('gallery'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await axe('insert dialog ggap');
await p.keyboard.press('Escape'); await p.focus('#obj-' + ids[0]); await p.keyboard.press('Shift+F10'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await axe('change type dialog');
await b.close();
