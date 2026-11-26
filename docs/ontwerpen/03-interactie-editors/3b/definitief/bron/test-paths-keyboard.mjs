// Run from anywhere: node test-paths-keyboard.mjs [chromium|webkit]. Output (XML, screenshots) goes to ./out (not committed).
import { mkdirSync as __mk } from 'node:fs';
import { fileURLToPath as __f } from 'node:url';
const ROOT = new URL('../../../../../../', import.meta.url);
const OUT = __f(new URL('./out', import.meta.url)); __mk(OUT, { recursive: true });
// keyboard only: no mouse, no programmatic focus
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(new URL('node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/', ROOT));
const pw = require('playwright');
const D = OUT;
const eng = process.argv[2] || 'chromium';
const b = await pw[eng].launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto(new URL('../index.html', import.meta.url).href);
let body = 0, n = 0; const log = [];
const act = () => p.evaluate(() => { const a = document.activeElement; return (!a || a === document.body) ? 'BODY' : (a.id || a.tagName); });
const K = async (...keys) => { for (const k of keys) { await p.keyboard.press(k); n++; const a = await act(); if (a === 'BODY') { body++; log.push('!!BODY after ' + k); } } };
const rep = async (k, c) => { for (let i = 0; i < c; i++) await K(k); };
const T = (s) => p.keyboard.type(s);
const tabTo = async (pred, back) => { for (let i = 0; i < 60; i++) { if (await p.evaluate(pred)) return true; await K(back ? 'Shift+Tab' : 'Tab'); } throw new Error('tabTo failed ' + pred); };
const toInsert = async () => { await tabTo(() => !!document.activeElement.closest('#toolbar'), true); for (let i = 0; i < 8 && (await act()) !== 'insq'; i++) await K('ArrowRight'); await K('Enter'); };
const dlg = async (desc, extra) => { if (extra) await extra(); await tabTo(() => document.activeElement.id === 'bg-alt'); await T(desc); await tabTo(() => document.activeElement.id === 'dlg-ok'); await K('Enter'); };
const sel = () => p.evaluate(() => window.__qe.S.sel);
const live = async () => { await p.waitForTimeout(50); return p.textContent('#live'); };
const done = () => p.evaluate(() => [...document.querySelectorAll('#path li.done')].map(l => l.dataset.s).join(','));
const box = async (name, x0, y0, w, h) => { await T(name); await K('F2'); // pen starts at the placeholder centre; walk to x0,y0 in 10px steps
  const c = await p.evaluate(() => [window.__qe.S.pen.x, window.__qe.S.pen.y]);
  await rep(c[0] > x0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(c[0] - x0) / 10); await rep(c[1] > y0 ? 'ArrowUp' : 'ArrowDown', Math.abs(c[1] - y0) / 10); await K('Space');
  await rep('ArrowRight', w / 10); await rep('ArrowDown', h / 10); await K('Space', 'Enter'); };
try {
// 1 hotspot
await toInsert(); await K('Enter'); await dlg('Drawing of a plant with a flower, two leaves and roots.');
await T('Click the part that takes in water.'); await K('Enter');
await T('Flower'); await K('F2'); await rep('ArrowUp', 9); await K('Space', 'Enter'); log.push('1a ' + await live());
await K('Enter'); await box('Leaves', 190, 140, 220, 80); log.push('1b ' + await live());
await K('Enter'); await box('Roots', 240, 270, 130, 90); await K('Control+Enter'); log.push('1c ' + await live() + ' | ' + await done());
// 6 free shape
await K('Escape', 'Tab', 'Tab'); log.push('6 on ' + await act());
await rep('ArrowRight', 18); await rep('ArrowUp', 16); await K('Space'); await rep('ArrowRight', 8); await K('Space'); await rep('ArrowDown', 8); await K('Space'); await rep('ArrowLeft', 8); await K('Space', 'Enter'); await T('Sun');
log.push('6 ' + await live() + ' | ' + await done());
// try it
await K('Control+Shift+F2'); await K('Tab', 'Tab', 'Space'); await tabTo(() => /^tc-/.test(document.activeElement.id)); await K('Enter'); log.push('try ' + await p.textContent('.tryres')); await K('Escape');
// 2 select point
await toInsert(); await K('ArrowRight', 'Enter'); await dlg('Drawing of a plant, with the sun top right.');
await T('Click where the light comes from.'); await K('Enter'); await rep('ArrowRight', 22); await rep('ArrowUp', 13); await K('t'); log.push('2 ' + await live() + ' | ' + await done());
await K('Control+Shift+F2'); await rep('ArrowRight', 22); await rep('ArrowUp', 13); await K('Space'); await tabTo(() => /^tc-/.test(document.activeElement.id)); await K('Enter'); log.push('try2 ' + await p.textContent('.tryres')); await K('Escape');
// 3 graphic order
await toInsert(); await K('ArrowRight', 'ArrowRight', 'Enter'); await dlg('Four drawings: seedling, seed, plant with a flower, seed with a root.');
await T('Put the drawings in the order in which a bean grows.'); await K('Enter');
await box('Seedling', 10, 10, 130, 200); await K('Enter'); await box('Seed', 160, 10, 130, 200); await K('Enter'); await box('Plant with a flower', 310, 10, 130, 200); await K('Enter'); await box('Seed with a root', 460, 10, 130, 200);
await K('Alt+Shift+ArrowUp', 'Alt+Shift+ArrowUp'); await K('ArrowUp'); await K('Alt+Shift+ArrowUp'); log.push('3 ' + await live());
log.push('3 order ' + await p.evaluate(() => { const o = window.__qe.M().objs[window.__qe.S.sel]; return o.areas.map(a => a.label).join(' > '); }) + ' | ' + await done());
// 4 graphic gap match, 3 pictures
await toInsert(); await K('End', 'Home'); await rep('ArrowDown', 4); await K('Enter');
await dlg('Drawing of a plant with a flower, leaves and roots.', async () => { await tabTo(() => document.activeElement.name === 'pc'); await K('Space', 'Tab', 'Space', 'Tab', 'Space'); await tabTo(() => document.activeElement.name === 'bg', true); });
await T('Drag each picture to where the plant takes it in.');
await tabTo(() => /^plab-/.test(document.activeElement.id)); await T('Sun'); await K('Tab', 'Tab'); await T('Drop of water'); await K('Tab', 'Tab'); await T('Cloud with CO2');
await tabTo(() => /^lab-/.test(document.activeElement.id)); await box('Leaf, top', 330, 100, 90, 50); await K('Enter'); await box('Roots', 240, 280, 130, 80); await K('Enter'); await box('Leaf, underside', 190, 190, 100, 50);
await tabTo(() => !!document.activeElement.dataset.pair); await K('Space', 'ArrowDown', 'ArrowRight', 'Space', 'ArrowDown', 'ArrowRight', 'Space'); log.push('4 ' + await live() + ' | ' + await done());
// 5 position object
await toInsert(); await K('Home'); await rep('ArrowDown', 5); await K('Enter'); await dlg('Drawing of a room with a window, a table and a cupboard.');
await T('Plant in a pot'); await K('F2'); await rep('ArrowLeft', 15); await rep('ArrowUp', 2); await K('Shift+ArrowRight', 'Enter'); log.push('5 ' + await live() + ' | ' + await done());
await K('Control+Shift+F2'); await rep('ArrowLeft', 15); await rep('ArrowUp', 2); await K('Space'); await tabTo(() => /^tc-/.test(document.activeElement.id)); await K('Enter'); log.push('try5 ' + await p.textContent('.tryres')); await K('Escape');
} catch (e) { log.push('FAILED ' + e.message.split('\n')[0] + ' at ' + await act()); await p.screenshot({ path: `${D}/fail4-${eng}.png` }); }
fs.writeFileSync(`${D}/kb-${eng}.xml`, await p.evaluate(() => window.__qe.xml()));
console.log(log.join('\n')); console.log(eng, 'keys', n, 'body focus', body, 'errors', errs, 'DONE', await done());
await b.close();
