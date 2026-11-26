// Run from anywhere: node test-paths-mixed.mjs [chromium|webkit]. Output (XML, screenshots) goes to ./out (not committed).
import { mkdirSync as __mk } from 'node:fs';
import { fileURLToPath as __f } from 'node:url';
const ROOT = new URL('../../../../../../', import.meta.url);
const OUT = __f(new URL('./out', import.meta.url)); __mk(OUT, { recursive: true });
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(new URL('node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/', ROOT));
const pw = require('playwright');
const D = OUT;
const eng = process.argv[2] || 'chromium';
const b = await pw[eng].launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(new URL('../index.html', import.meta.url).href);
let bodyFocus = 0; const log = [];
const K = async (...keys) => { for (const k of keys) await p.keyboard.press(k); };
const T = async (s) => p.keyboard.type(s);
const st = async (name) => { await p.waitForTimeout(60); const r = await p.evaluate(() => { const a = document.activeElement; return { f: a ? (a.id || a.tagName) + (a.getAttribute && a.getAttribute('role') ? '[' + a.getAttribute('role') + ']' : '') : 'none', body: !a || a === document.body, live: document.getElementById('live').textContent }; }); if (r.body) bodyFocus++; log.push(`${r.body ? '!!BODY ' : ''}${name} -> focus ${r.f} | ${r.live.slice(0, 130)}`); };
const done = () => p.evaluate(() => [...document.querySelectorAll('#path li.done')].map(l => l.dataset.s).join(','));
const picBox = async (oid) => (await p.locator('#pic-' + oid + ' > svg').boundingBox());
const lastObj = () => p.evaluate(() => window.__qe.S.sel);
const insert = async (n, desc, pre) => { // keyboard only: toolbar button via focus, gallery arrows
  await p.focus('#insq'); await K('Enter'); await st('gallery open');
  for (let i = 0; i < n; i++) await K('ArrowRight');
  await K('Enter'); await st('dialog open');
  if (pre) await pre();
  await p.focus('#bg-alt'); await T(desc); await p.focus('#dlg-ok'); await K('Enter'); await st('inserted');
  return lastObj();
};

p.setDefaultTimeout(4000);
try {
// ---------- path 1
// first: OK without description must be refused
await p.focus('#insq'); await K('Enter', 'Enter'); await p.focus('#dlg-ok'); await K('Enter'); await st('insert without description refused');
log.push('  dialog still open: ' + await p.evaluate(() => !document.getElementById('scrim').hidden) + ' invalid=' + await p.getAttribute('#bg-alt', 'aria-invalid'));
await K('Escape'); await st('dialog cancelled');
let o1 = await insert(0, 'Drawing of a plant with a flower, two leaves and roots.');
await T('Click the part that takes in water.'); await K('Enter'); await st('prompt -> first area');
await T('Flower'); await K('F2'); await st('F2 to pen (unplaced: draw)');
for (let i = 0; i < 9; i++) await K('ArrowUp');
await K('Space'); await st('1 point'); await K('Enter'); await st('circle finished');
await K('Enter'); await st('Enter: new area 2'); await T('Leaves');
let bx = await picBox(o1);
await p.mouse.move(bx.x + 190, bx.y + 140); await p.mouse.down(); await p.mouse.move(bx.x + 300, bx.y + 180, { steps: 4 }); await p.mouse.move(bx.x + 412, bx.y + 216, { steps: 4 }); await p.mouse.up(); await st('mouse drag = rectangle for area 2');
await K('Enter'); await st('new area 3'); await T('Roots'); await K('F2');
for (let i = 0; i < 6; i++) await K('ArrowLeft'); for (let i = 0; i < 8; i++) await K('ArrowDown'); await K('Space');
for (let i = 0; i < 13; i++) await K('ArrowRight'); for (let i = 0; i < 9; i++) await K('ArrowDown'); await K('Space'); await st('2 points'); await K('Enter'); await st('rectangle finished');
await K('Control+Enter'); await st('Ctrl+Enter mark correct');
log.push('  PATHS after 1: ' + await done());
// second correct while "one": offer
await K('ArrowUp'); await K('Control+Enter'); await st('second correct -> offer'); await K('Tab'); await K('Enter'); await st('offer: replace'); 
await p.focus('#lab-A3'); await K('Control+Enter'); await st('roots correct again -> offer');
await K('Tab'); await K('Enter'); await st('offer: replace again');
log.push('  correct: ' + await p.evaluate(() => window.__qe.M().objs[window.__qe.S.sel].areas.filter(a => a.correct).map(a => a.label).join(',')));
// nudge + resize + points on area 3 by keyboard
await p.focus('#lab-A3'); await K('F2'); await st('F2 area mode'); await K('ArrowLeft'); await st('move'); await K('Shift+ArrowRight'); await st('resize'); await K('PageDown'); await st('point 1'); await K('ArrowUp'); await st('move point'); await K('Home'); await K('Enter'); await st('back to name');
// row menu: convert area 1 to rectangle and back
await p.focus('#lab-A1'); await K('Shift+F10'); await st('row menu'); await K('ArrowDown', 'ArrowDown', 'ArrowDown'); await st('menu item'); await K('Enter'); await st('convert to rect'); await K('Control+z'); await st('undo');
// exact coordinates in Properties
await p.focus('#lab-A2'); await p.fill('#f-c0', '180'); await K('Enter'); await st('coords typed');
log.push('  area2 coords: ' + await p.evaluate(() => JSON.stringify(window.__qe.M().objs[window.__qe.S.sel].areas[1].pts)));
await p.click('#f-aunit-pct'); await st('unit percent'); log.push('  qn: ' + await p.evaluate(() => [...document.querySelectorAll('.qn')].map(e => e.textContent).filter(t => /coords=/.test(t)).join(' ')));
await p.click('#f-aunit-px');
await p.screenshot({ path: `${D}/p1-${eng}.png` });

// ---------- path 6: free shape, keyboard only ----------
await p.focus('#lab-A3'); await K('Escape'); await st('Esc selects object'); await K('Tab', 'Tab'); await st('Tab to picture (pen free)');
for (let i = 0; i < 12; i++) await K('ArrowRight'); for (let i = 0; i < 12; i++) await K('ArrowUp'); await K('Space'); await st('poly p1');
for (let i = 0; i < 8; i++) await K('ArrowRight'); await K('Space');
for (let i = 0; i < 6; i++) await K('ArrowDown'); await K('Space'); await st('poly p3');
for (let i = 0; i < 10; i++) await K('ArrowLeft'); await K('Space'); await K('Backspace'); await st('backspace removes point'); await K('Space');
await p.screenshot({ path: `${D}/p6-draw-${eng}.png` });
await K('Enter'); await st('free shape finished'); await T('Sun');
await K('F2'); await K('PageDown'); await K('PageDown'); await st('point 2'); await K('Insert'); await st('insert point'); await K('ArrowDown'); await K('Delete'); await st('delete point'); await K('Enter'); await st('done');
log.push('  PATHS after 6: ' + await done());
log.push('  area4: ' + await p.evaluate(() => JSON.stringify(window.__qe.M().objs[window.__qe.S.sel].areas[3])));
await p.screenshot({ path: `${D}/p6-${eng}.png` });
// try it hotspot via keyboard
await K('Control+Shift+F2'); await st('try it'); await K('Space'); await st('select first area'); await p.focus('#tc-' + o1); await K('Enter'); await st('check');
log.push('  try result: ' + await p.textContent('#tres-' + o1));
await p.focus('#tf-' + o1); await K('Enter'); log.push('  fill result: ' + await p.textContent('#tres-' + o1));
await p.click('#tl-' + o1); await st('screen reader list'); await p.screenshot({ path: `${D}/try-list-${eng}.png` });
await K('Escape'); await st('back to editing');

// ---------- path 2: select point ----------
await p.focus('#b3');
let o2 = await insert(1, 'Drawing of a plant, with the sun top right.');
await T('Click where the light comes from.'); await K('Enter'); await st('prompt -> picture (no areas yet)');
for (let i = 0; i < 22; i++) await K('ArrowRight'); for (let i = 0; i < 13; i++) await K('ArrowUp');
await K('Space', 'Enter'); await st('correct area (circle)');
await K('F2'); await K('Shift+ArrowRight', 'Shift+ArrowRight'); await K('Enter'); await st('radius bigger');
log.push('  PATHS after 2: ' + await done());
await K('Control+Shift+F2'); await st('try point');
bx = await picBox(o2); await p.mouse.click(bx.x + 100, bx.y + 100); await p.click('#tc-' + o2); log.push('  outside: ' + await p.textContent('#tres-' + o2));
await p.mouse.click(bx.x + 525, bx.y + 65); await p.click('#tc-' + o2); log.push('  inside: ' + await p.textContent('#tres-' + o2));
await p.focus('#pic-' + o2); await K('ArrowLeft', 'Space'); await p.focus('#tc-' + o2); await K('Enter'); log.push('  keyboard point: ' + await p.textContent('#tres-' + o2));
await p.click('#ta-' + o2); await p.screenshot({ path: `${D}/try-point-${eng}.png` });
await K('Escape'); await st('back');

// ---------- path 3: graphic order ----------
await p.focus('#b3');
let o3 = await insert(2, 'Four drawings: seedling, seed, plant with flower, seed with root.');
await T('Put the drawings in the order in which a bean grows.'); await K('Enter');
bx = await picBox(o3);
const names = ['Seedling', 'Seed', 'Plant with a flower', 'Seed with a root'];
for (let i = 0; i < 4; i++) { await p.evaluate(id => document.getElementById('pic-' + id).scrollIntoView({ block: 'center' }), o3); bx = await picBox(o3); await p.mouse.move(bx.x + 10 + i * 150, bx.y + 10); await p.mouse.down(); await p.mouse.move(bx.x + 80 + i * 150, bx.y + 100, { steps: 3 }); await p.mouse.move(bx.x + 140 + i * 150, bx.y + 210, { steps: 3 }); await p.mouse.up(); await T(names[i]); }
await st('4 areas drawn and named');
await p.focus('#lab-' + await p.evaluate(id => window.__qe.M().objs[id].areas[1].id, o3)); await K('Alt+Shift+ArrowUp'); await st('Seed to position 1');
await K('ArrowDown', 'ArrowDown', 'ArrowDown'); await K('Alt+Shift+ArrowUp', 'Alt+Shift+ArrowUp'); await st('Seed with root to 2');
log.push('  order: ' + await p.evaluate(id => window.__qe.M().objs[id].areas.map(a => a.label).join(' > '), o3) + ' | PATHS: ' + await done());
await K('Control+Shift+F2'); await p.focus('#tf-' + o3); await K('Enter'); log.push('  order try: ' + await p.textContent('#tres-' + o3)); await K('Escape');

// ---------- path 4: graphic gap match with 3 pictures ----------
await p.focus('#b3');
let o4 = await insert(4, 'Drawing of a plant with a flower, leaves and roots.', async () => { for (const s of ['sun.svg', 'drop.svg', 'air.svg']) await p.check(`input[name="pc"][value="${s}"]`); });
await T('Drag each picture to where the plant takes it in.');
const pcs = await p.evaluate(id => window.__qe.M().objs[id].pieces.map(x => x.id), o4);
for (const [i, n] of ['Sun', 'Drop of water', 'Cloud with CO2'].entries()) { await p.focus('#plab-' + pcs[i]); await T(n); }
await st('pieces described');
bx = await picBox(o4);
const zones = [[330, 100, 420, 150, 'Leaf, top'], [236, 276, 366, 356, 'Roots'], [190, 190, 290, 240, 'Leaf, underside']];
for (const z of zones) { await p.evaluate(id => document.getElementById('pic-' + id).scrollIntoView({ block: 'center' }), o4); bx = await picBox(o4); await p.mouse.move(bx.x + z[0], bx.y + z[1]); await p.mouse.down(); await p.mouse.move(bx.x + z[2], bx.y + z[3], { steps: 5 }); await p.mouse.up(); await T(z[4]); }
await st('3 drop areas');
await p.focus(`#rows-${o4} table input[tabindex="0"]`); await K('Space'); await st('pair 1'); await K('ArrowDown', 'ArrowRight', 'Space'); await st('pair 2'); await K('ArrowDown', 'ArrowRight', 'Space'); await st('pair 3');
log.push('  pairs: ' + await p.evaluate(id => JSON.stringify(window.__qe.M().objs[id].pairs) + ' max=' + window.__qe.M().objs[id].max, o4) + ' | PATHS: ' + await done());
await p.screenshot({ path: `${D}/p4-${eng}.png` });
await K('Control+Shift+F2'); await st('try ggap'); await K('Enter'); await st('piece picked'); await p.focus('#hs-' + await p.evaluate(id => window.__qe.M().objs[id].areas[0].id, o4)); await K('Enter'); await st('placed on area');
await p.focus('#tf-' + o4); await K('Enter'); log.push('  ggap try: ' + await p.textContent('#tres-' + o4)); await K('Escape');

// ---------- path 5: position object ----------
await p.focus('#b3');
let o5 = await insert(5, 'Drawing of a room with a window, a table and a cupboard.'); await st('pos inserted (focus on object description)');
await T('Plant in a pot'); await K('F2'); await st('F2: place');
for (let i = 0; i < 15; i++) await K('ArrowLeft'); await K('ArrowUp', 'ArrowUp'); await K('Shift+ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowRight'); await st('moved + tolerance'); await K('Enter'); await st('placed');
log.push('  pos: ' + await p.evaluate(id => JSON.stringify(window.__qe.M().objs[id].objects[0]), o5) + ' | PATHS: ' + await done());
await K('Control+Shift+F2'); bx = await picBox(o5); await p.mouse.click(bx.x + 480, bx.y + 200); await p.click('#tc-' + o5); log.push('  pos wrong: ' + await p.textContent('#tres-' + o5));
await p.focus('#pic-' + o5); for (let i = 0; i < 33; i++) await K('ArrowLeft'); for (let i = 0; i < 3; i++) await K('ArrowUp'); await K('Space'); await p.focus('#tc-' + o5); await K('Enter'); log.push('  pos keyboard: ' + await p.textContent('#tres-' + o5));
await p.screenshot({ path: `${D}/try-pos-${eng}.png` }); await K('Escape');

// change type hotspot -> order, and undo
await p.focus('#obj-' + o1); await K('Shift+F10'); await K('ArrowDown', 'ArrowDown', 'Enter'); await p.selectOption('#ct-to', 'gorder'); await st('change type dialog'); await p.screenshot({ path: `${D}/ctype-${eng}.png` });
await p.focus('#dlg-ok'); await K('Enter'); await st('changed to order'); log.push('  type now: ' + await p.evaluate(id => window.__qe.M().objs[id].type, o1));
await K('Control+z'); await st('undo type change'); log.push('  type after undo: ' + await p.evaluate(id => window.__qe.M().objs[id].type, o1));
// F8 problems
await K('F8'); await st('F8');
fs.writeFileSync(`${D}/paths-${eng}.xml`, await p.evaluate(() => window.__qe.xml()));
await p.click('.views button[data-view="xml"]'); await st('XML view'); await p.click('.views button[data-view="page"]'); await st('Page view');
log.push('PATHS DONE: ' + await done()); log.push('problems: ' + JSON.stringify(await p.evaluate(() => window.__qe.problems().map(x => x.sev + ':' + x.text.slice(0, 70)))));
} catch (e) { log.push('FAILED: ' + e.message.split('\n')[0]); await p.screenshot({ path: `${D}/fail-${eng}.png` }); }
console.log(log.join('\n')); console.log('body focus count', bodyFocus, 'errors', errs);
await b.close();
