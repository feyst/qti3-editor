import { pw, AxeBuilder, serve, OUTDIR } from './lib.mjs';
const srv = await serve();
// 3b variant A: the six paths of the brief, keyboard-first, in Chromium or WebKit. Focus log, axe, XML.
import { writeFileSync } from 'node:fs';
const engine = process.argv[2] || 'chromium';
const OUT = OUTDIR + '/';
const browser = await pw[engine].launch();
const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 } });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(srv.url); await page.waitForTimeout(300);
const log = []; let body = 0, axeFails = 0;
process.on('exit', () => { if (!globalThis.__p) console.log(log.join('\n')); });
const press = async (k, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(k); await page.waitForTimeout(25); } };
const type = (t) => page.keyboard.type(t, { delay: 3 });
async function step(n) { await page.waitForTimeout(100); const s = await page.evaluate(() => { const a = document.activeElement; return { f: a === document.body ? 'BODY' : a.tagName.toLowerCase() + ' ' + (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 70), live: document.querySelector('#live').textContent }; }); if (s.f === 'BODY') body++; log.push(`[${n}] ${s.f} | "${s.live}"`); return s; }
async function axe(label) { const r = await new AxeBuilder({ page }).include('#win').analyze(); const v = r.violations.map((x) => `${x.id}(${x.impact}) ${x.nodes.length}× ${x.nodes[0].target.join(' ')}`); log.push(`AXE ${label}: ${v.length ? v.join(' ; ') : 'clean'}`); if (v.length) axeFails++; }
async function tabTo(pred, max = 60, back = false) { for (let i = 0; i < max; i++) { if (await page.evaluate(pred)) return true; await press(back ? 'Shift+Tab' : 'Tab'); } throw new Error('tabTo failed: ' + pred); }
async function lastEmpty() { const has = await page.evaluate(() => [...document.querySelectorAll('#page > p.blk')].some((p) => !p.textContent.trim())); if (!has) { await page.evaluate(() => { const ps = [...document.querySelectorAll('#page > p.blk')]; const p = ps[ps.length - 1]; p.focus(); }); await press('End'); await press('Enter'); } await page.evaluate(() => { const ps = [...document.querySelectorAll('#page > p.blk')].filter((p) => !p.textContent.trim()); const p = ps[ps.length - 1]; p.focus(); }); }
async function gallery(name) { await page.focus('#insq'); await press('Enter'); for (let i = 0; i < 10; i++) { if ((await page.evaluate(() => document.activeElement.querySelector('span')?.textContent)) === name) break; await press('ArrowDown'); } await press('Enter'); await page.waitForTimeout(100); }
async function dialogPick(file, alt) { // keyboard: arrows in the radio group, Tab to the description, then OK
  for (let i = 0; i < 6; i++) { if ((await page.evaluate(() => document.activeElement.value)) === file) break; await press('ArrowRight'); }
  await tabTo(() => document.activeElement.id === 'pk-alt'); await type(alt); await tabTo(() => document.activeElement.id === 'dlg-ok'); await press('Enter'); await page.waitForTimeout(150);
}
const cur = () => page.evaluate(() => { const o = Object.values(window.__qe.M().objs).pop(); return o; });
const lastObjSel = async (sel) => page.evaluate((sel) => { const os = document.querySelectorAll('#page .obj'); const el = os[os.length - 1].querySelector(sel); el.focus(); return !!el; }, sel);
async function toolButton(label) { await tabTo(() => true, 1); await page.evaluate((l) => { const os = document.querySelectorAll('#page .obj'); [...os[os.length - 1].querySelectorAll('.gtools button')].find((b) => b.textContent.trim() === l).focus(); }, label); await press('Enter'); await page.waitForTimeout(80); }
async function nameArea(name) { await press('Enter'); await type(name); await press('Escape'); }

await step('start');
// ---------- 1 hotspot: 3 areas (rect, circle, rect), one correct ----------
await gallery('Click areas on a picture'); await step('picture dialog');
// ALT-01: OK without a description stays open
await tabTo(() => document.activeElement.id === 'dlg-ok'); await press('Enter'); const st = await step('OK without description');
log.push('ALT-01 dialog stays open: ' + (await page.evaluate(() => !document.querySelector('#scrim').hidden)) + ' · ' + (await page.evaluate(() => document.querySelector('#pk-alt-err').textContent)));
await axe('picture dialog with error');
await page.focus('#pk-alt'); await type('A bean plant in a pot of soil, with the sun in the sky and two rain drops.'); await tabTo(() => document.activeElement.id === 'dlg-ok'); await press('Enter'); await step('hotspot inserted');
await type('Click the part of the plant that makes food.'); await press('Enter'); await step('Enter in prompt -> picture');
await press(']'); await step('] selects area 1'); await press('Shift+ArrowLeft', 3); await press('Shift+ArrowUp', 6); await step('area moved');
await nameArea('Leaves'); await step('named Leaves');
await toolButton('Circle'); await step('circle added'); await press('Shift+ArrowLeft', 17); await press('Shift+ArrowUp', 10); await step('circle on the sun'); await nameArea('Sun');
await toolButton('Rectangle'); await step('rect added'); await press('Shift+ArrowDown', 9); await press('Alt+Shift+ArrowRight', 6); await step('rect resized'); await nameArea('Soil');
await lastObjSel('.pic'); await press(']'); await press(']'); await press(']'); const sel = await step('cycled areas');
// mark "Leaves" correct with Ctrl+Enter in its name
await page.evaluate(() => { const f = [...document.querySelectorAll('#page .obj [data-f=label]')].find((x) => x.textContent === 'Leaves'); f.focus(); }); await press('Control+Enter'); await step('Leaves correct (Ctrl+Enter)');
// a second correct area: the question from 3a
await page.evaluate(() => { const f = [...document.querySelectorAll('#page .obj [data-f=label]')].find((x) => x.textContent === 'Soil'); f.focus(); }); await press('Control+Enter'); await step('Soil -> offer');
await tabTo(() => /No, replace/.test(document.activeElement.textContent)); await press('Enter'); await step('replace -> Soil correct');
await page.evaluate(() => { const f = [...document.querySelectorAll('#page .obj [data-f=label]')].find((x) => x.textContent === 'Leaves'); f.focus(); }); await press('Control+Enter'); await tabTo(() => /No, replace/.test(document.activeElement.textContent)); await press('Enter'); await step('Leaves correct again');
// last area cannot be deleted? (here 3 areas: delete one, then undo)
await lastObjSel('.pic'); await press(']'); await press('Delete'); await step('area deleted'); await press('Control+z'); await step('Ctrl+Z restores area');
await axe('hotspot');
await press('Control+Shift+F2'); await step('try hotspot'); await page.evaluate(() => document.querySelector('.obj.try [data-t="fill"]').focus()); await press('Enter'); await step('fill');
log.push('TRY hotspot: ' + await page.evaluate(() => document.querySelector('.obj.try .tryres').textContent)); await axe('try hotspot'); await press('Escape'); await step('back');

// ---------- 2 select point ----------
await lastEmpty(); await gallery('Click a point on a picture'); await dialogPick('images/plant.svg', 'A bean plant in a pot of soil, with the sun in the sky.'); await step('select point inserted');
await type('Click on the sun.'); await toolButton('Circle'); await step('correct area added'); await press('Shift+ArrowLeft', 17); await press('Shift+ArrowUp', 10); await step('on the sun');
await press('Control+Shift+F2'); await step('try point'); await press('Space'); await step('point in the middle');
log.push('TRY point outside: ' + await page.evaluate(() => [...document.querySelectorAll('.obj.try .tryres')].pop().textContent));
await press('Shift+ArrowLeft', 3); await press('ArrowLeft', 4); await press('Shift+ArrowUp', 2); await press('Space'); await step('point on the sun');
log.push('TRY point inside: ' + await page.evaluate(() => [...document.querySelectorAll('.obj.try .tryres')].pop().textContent));
await axe('try point'); await press('Escape');

// ---------- 3 graphic order with 4 areas, one of them a polygon drawn with the keyboard (path 6) ----------
await lastEmpty(); await gallery('Put areas in order'); await dialogPick('images/plant.svg', 'A bean plant: roots in the soil, a stem, leaves and a flower.'); await step('graphic order inserted');
await type('Click the parts in the order water travels through the plant.');
await press('Enter'); await press(']'); await press('Shift+ArrowDown', 7); await nameArea('Roots');
await toolButton('Rectangle'); await press('Shift+ArrowUp', 2); await nameArea('Stem');
await toolButton('Circle'); await press('Shift+ArrowUp', 7); await nameArea('Flower');
await toolButton('Polygon'); await step('drawing polygon');
await press('Shift+ArrowLeft', 7); await press('Shift+ArrowUp', 2); await press('Space');
await press('Shift+ArrowLeft', 4); await press('Shift+ArrowDown', 1); await press('Space');
await press('Shift+ArrowRight', 3); await press('Shift+ArrowDown', 3); await press('Space');
await press('Backspace'); await step('last point removed'); await press('Shift+ArrowRight', 1); await press('Space');
await press('Enter'); await step('polygon closed (keyboard)');
await nameArea('Leaf'); await step('polygon named');
await lastObjSel('.pic'); for (let i = 0; i < 4; i++) { await press(']'); if (/polygon/.test((await page.evaluate(() => document.querySelector('#live').textContent)))) break; }
await press('p'); await step('point mode'); await press(']'); await press('ArrowRight', 5); await press('Insert'); await press('Delete'); await press('Escape'); await step('points edited');
await axe('graphic order');
log.push('ORDER key: ' + JSON.stringify(await page.evaluate(() => { const o = Object.values(window.__qe.M().objs).find((x) => x.type === 'gorder'); return { reading: o.areas.map((a) => a.label), key: o.key.map((id) => o.areas.find((a) => a.id === id).label) }; })));
await lastObjSel('.korder li[tabindex="0"]'); await press('ArrowDown'); await press('Alt+Shift+ArrowUp'); await step('key reordered');
log.push('ORDER key now: ' + JSON.stringify(await page.evaluate(() => { const o = Object.values(window.__qe.M().objs).find((x) => x.type === 'gorder'); return o.key.map((id) => o.areas.find((a) => a.id === id).label); })));

// ---------- 4 graphic gap match with 3 pictures ----------
await lastEmpty(); await gallery('Drag pictures onto a picture'); await dialogPick('images/plant.svg', 'A bean plant in a pot, with sky above and soil below.'); await step('graphic gap match inserted');
await type('Drag each picture to where it belongs.');
const wholeDis = await page.evaluate(() => { const os = document.querySelectorAll('#page .obj'); return [...os[os.length - 1].querySelectorAll('.gtools button')].find((b) => /Whole/.test(b.textContent)).getAttribute('aria-disabled'); });
log.push('GGAP whole picture disabled (HOT-01): ' + wholeDis);
await press('Enter'); await press(']'); await press('Shift+ArrowLeft', 17); await press('Shift+ArrowUp', 10); await nameArea('Sky');
await toolButton('Rectangle'); await press('Shift+ArrowDown', 9); await nameArea('Soil');
await toolButton('Circle'); await press('Shift+ArrowLeft', 2); await press('Shift+ArrowUp', 2); await nameArea('Stem');
for (const [f, alt] of [['images/sun.svg', 'The sun'], ['images/drop.svg', 'A water drop'], ['images/leaf.svg', 'A leaf']]) { await lastObjSel('[data-a="addpic"]'); await press('Enter'); await dialogPick(f, alt); await step('picture ' + alt); }
await lastObjSel('[data-a="delchoice"]'); await press('Enter'); await step('empty label removed');
await lastObjSel('input.pc[tabindex="0"]');
const order = await page.evaluate(() => { const o = Object.values(window.__qe.M().objs).find((x) => x.type === 'ggap'); return { rows: o.choices.map((c) => c.img ? c.img.alt : c.text), cols: o.areas.map((a) => a.label) }; });
log.push('GGAP grid: ' + JSON.stringify(order));
const want = { 'The sun': 'Sky', 'A water drop': 'Soil', 'A leaf': 'Stem' };
for (let r = 0; r < order.rows.length; r++) { const c = order.cols.indexOf(want[order.rows[r]]); await page.evaluate(({ r, c }) => { const os = document.querySelectorAll('#page .obj'); const t = os[os.length - 1].querySelectorAll('table.grid tbody tr')[r]; t.querySelectorAll('input.pc')[c].focus(); }, { r, c }); await press('Space'); await step('pair ' + order.rows[r]); }
await axe('graphic gap match');
await press('Control+Shift+F2'); await page.evaluate(() => document.querySelector('.obj.try [data-t="fill"]').focus()); await press('Enter'); log.push('TRY ggap: ' + await page.evaluate(() => document.querySelector('.obj.try .tryres').textContent)); await press('Escape'); await step('back');

// ---------- 5 position object ----------
await lastEmpty(); await gallery('Place objects on a picture'); await dialogPick('images/plant.svg', 'A garden with a bean plant on the soil.'); await step('stage dialog done');
await dialogPick('images/pot.svg', 'A flower pot'); await step('position object inserted');
await lastObjSel('.pic'); await press(']'); await press('Shift+ArrowDown', 7); await step('correct place moved');
await press('Control+Shift+F2'); await step('try position'); await press('Shift+ArrowDown', 1); await press('ArrowDown', 4); await press('Space'); await page.evaluate(() => document.querySelector('.obj.try [data-t="check"]').focus()); await press('Enter');
log.push('TRY position: ' + await page.evaluate(() => document.querySelector('.obj.try .tryres').textContent)); await axe('try position'); await press('Escape');

// change type: hotspot -> graphic order -> undo
await page.evaluate(() => document.querySelector('#page .obj').focus()); await press('Shift+F10'); for (let i = 0; i < 6; i++) { if (/Change question type/.test(await page.evaluate(() => document.activeElement.textContent))) break; await press('ArrowDown'); } await press('Enter'); await step('change dialog');
log.push('CHANGE table: ' + await page.evaluate(() => [...document.querySelectorAll('#ct-carry tr')].map((r) => r.textContent).join(' | ')));
await axe('change dialog'); await tabTo(() => document.activeElement.id === 'dlg-ok'); await press('Enter'); await step('changed into graphic order'); await press('Control+z'); await step('undo');

const done = await page.evaluate(() => [...document.querySelectorAll('#path li')].map((l) => (l.classList.contains('done') ? '✓ ' : '○ ') + l.textContent));
await page.click('[data-view="xml"]'); await axe('xml view');
writeFileSync(OUT + `item-3b-${engine}.xml`, await page.evaluate(() => window.__qe.xml()));
await page.click('[data-view="page"]');
globalThis.__p = 1; console.log(log.join('\n')); console.log('\nPATHS:\n' + done.join('\n'));
console.log(`\nBODY ${body} · axe states with violations ${axeFails} · errors ${errors.length} ${errors.join(' | ')}`);
await browser.close(); srv.close();
