// Walks the six paths of brief-3b through the real UI (mouse + keyboard), in Chromium or WebKit.
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import os from 'os';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../../..');
const PNPM = path.join(ROOT, 'node_modules/.pnpm');
const { chromium, webkit } = await import(pathToFileURL(path.join(PNPM, 'playwright@1.65.1/node_modules/playwright/index.mjs')).href);
import fs from 'fs';
const D = (process.env.OUT || path.join(os.tmpdir(), 'qti3-3b-variant-b')) + '/'; fs.mkdirSync(D, { recursive: true });
const URL = pathToFileURL(path.resolve(HERE, '../index.html')).href;
const engName = process.argv[2] || 'chromium';
const eng = engName === 'webkit' ? webkit : chromium;
const b = await eng.launch();
const p = await b.newPage({ viewport: { width: 1300, height: 1000 } });
const errs = []; p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL);
const log = []; let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const focusNotBody = async (step) => { const t = await p.evaluate(() => document.activeElement === document.body ? 'BODY' : (document.activeElement.id || document.activeElement.className?.baseVal || document.activeElement.className || document.activeElement.tagName)); ok(t !== 'BODY', `focus not on body after: ${step} (${t})`); };
const live = () => p.evaluate(() => document.querySelector('#sb-msg').textContent);
const st = (fn) => p.evaluate(fn);
async function tabTo(sel, back = false, max = 60) {
  for (let i = 0; i < max; i++) { if (await p.evaluate((s) => document.activeElement && document.activeElement.matches(s), sel)) return true; await p.keyboard.press(back ? 'Shift+Tab' : 'Tab'); }
  return false;
}
async function cvDrag(x1, y1, x2, y2) { const r = await p.locator('#cv').boundingBox(); await p.mouse.move(r.x + x1, r.y + y1); await p.mouse.down(); await p.mouse.move(r.x + (x1 + x2) / 2, r.y + (y1 + y2) / 2, { steps: 3 }); await p.mouse.move(r.x + x2, r.y + y2, { steps: 3 }); await p.mouse.up(); }
async function cvClick(x, y) { const r = await p.locator('#cv').boundingBox(); await p.mouse.click(r.x + x, r.y + y); }
let xh = null;
async function moveXh(x, y) { // arrow keys only: 10 px steps, Shift for 1 px
  const step = async (d, key) => { const n10 = Math.trunc(d / 10), n1 = d - n10 * 10; for (let i = 0; i < Math.abs(n10); i++) await p.keyboard.press(key[n10 < 0 ? 0 : 1]); for (let i = 0; i < Math.abs(n1); i++) await p.keyboard.press('Shift+' + key[n1 < 0 ? 0 : 1]); };
  await step(x - xh.x, ['ArrowLeft', 'ArrowRight']); await step(y - xh.y, ['ArrowUp', 'ArrowDown']); xh = { x, y };
}
async function insertViaGallery(type, picKey, alt, extra) {
  await p.click('#insq'); await p.click(`#gal [data-v="${type}"]`);
  await p.click(`.media button[data-k="${picKey}"]`); await p.fill('#dlg-alt', alt);
  if (extra) await extra();
  await p.click('#dlg-ok');
}

// ===== Path 1: hotspot from a picture already on the page (mouse) =====
await p.click('.picblk');
ok(await p.isVisible('#mkq'), 'P1 context group offers “Make it a question” for a selected picture');
await p.click('#mkq'); await p.click('#gal [data-v="hotspot"]');
ok(await p.isVisible('#cv'), 'P1 picture editor opens after Make it a question › Click areas');
await focusNotBody('make hotspot');
await cvDrag(104, 92, 152, 196); await p.keyboard.press('F2'); await p.keyboard.type('Left lung');
await p.click('[data-tool="circle"]'); await cvDrag(186, 164, 210, 164); await focusNotBody('draw circle'); await p.keyboard.press('F2'); await p.keyboard.type('Heart'); await p.keyboard.press('Control+Enter');
await focusNotBody('Ctrl+Enter in label');
await p.click('[data-tool="rect"]'); await cvDrag(112, 198, 214, 238); await p.keyboard.press('F2'); await p.keyboard.type('Liver'); await p.keyboard.press('Tab');
await p.click('#pp-prompt'); await p.keyboard.type('Click the heart.');
let o = await st(() => { const o = objs().find((x) => x.type === 'hotspot'); return { n: o.areas.length, shapes: o.areas.map((a) => a.shape), correct: o.areas.filter((a) => a.correct).map((a) => a.label), labels: o.areas.map((a) => a.label), alt: o.pic.alt, c: o.areas.map((a) => a.c) }; });
ok(o.n === 3 && o.shapes.join() === 'rect,circle,rect', `P1 three areas rect/circle/rect (${o.shapes})`);
ok(o.correct.join() === 'Heart', `P1 one correct: ${o.correct}`);
ok(o.labels.join() === 'Left lung,Heart,Liver', `P1 labels ${o.labels}`);
ok(o.alt.startsWith('Outline'), 'P1 picture description carried over from the page picture');
log.push('     coords ' + JSON.stringify(o.c));
// second Mark correct on Liver: offer appears
await p.click('#lg-k-2');
ok(await p.isVisible('#offer-yes'), 'P1 second Mark correct with “one area” asks: pick up to 2 / replace');
await focusNotBody('offer shown');
await p.click('#offer-no');
o = await st(() => objs()[0].areas.filter((a) => a.correct).map((a) => a.label)); ok(o.join() === 'Liver', 'P1 replace works');
await p.keyboard.press('Control+z');
o = await st(() => objs()[0].areas.filter((a) => a.correct).map((a) => a.label)); ok(o.join() === 'Heart', `P1 Ctrl+Z restores Heart as correct (${o})`);
await p.screenshot({ path: D + `${engName}-p1.png` });
await p.locator('#lg-l-0').focus(); await p.keyboard.press('Escape');
ok(await p.evaluate(() => document.activeElement.classList.contains('gobj')), 'P1 Esc closes the editor and focuses the object on the page');

// ===== Path 6: polygon, keyboard only (on the same hotspot question) =====
await p.keyboard.press('Enter');
ok(await p.evaluate(() => document.activeElement.id === 'cv'), 'P6 Enter on the object opens the editor with focus in the picture');
await p.keyboard.press('p'); xh = await st(() => S.xh);
const pts = [[220, 204], [256, 210], [260, 240], [236, 258], [214, 250], [222, 226]];
for (const [x, y] of pts) { await moveXh(x, y); await p.keyboard.press('Enter'); }
await moveXh(300, 290); await p.keyboard.press('Enter'); await p.keyboard.press('Backspace');
ok((await live()).includes('Last point removed'), 'P6 Backspace removes the last (wrong) point');
await p.keyboard.press('Shift+Enter');
await focusNotBody('Shift+Enter closes polygon');
o = await st(() => { const o = objs()[0]; const a = o.areas[o.areas.length - 1]; return { shape: a.shape, kbd: a.kbd, c: a.c }; });
ok(o.shape === 'poly' && o.kbd && o.c.join() === pts.flat().join(), `P6 polygon with 6 points drawn by keyboard (${o.c})`);
await p.keyboard.press('ArrowRight'); await p.waitForTimeout(600);
o = await st(() => objs()[0].areas[3].c[0]); ok(o === 230, `P6 arrow nudges the area 10 px (${o})`);
await p.keyboard.press('Shift+ArrowLeft'); for (let i = 0; i < 9; i++) await p.keyboard.press('Shift+ArrowLeft'); await p.waitForTimeout(600);
o = await st(() => objs()[0].areas[3].c[0]); ok(o === 220, `P6 Shift+arrow nudges 1 px back (${o})`);
await p.keyboard.press('Enter'); ok((await live()).includes('Editing points'), 'P6 Enter on a polygon edits its points');
await p.keyboard.press(']'); await p.keyboard.press('Insert');
o = await st(() => objs()[0].areas[3].c.length / 2); ok(o === 7, `P6 Insert adds a point (${o})`);
await p.keyboard.press('Delete'); o = await st(() => objs()[0].areas[3].c.length / 2); ok(o === 6, `P6 Delete removes a point (${o})`);
await p.keyboard.press('Escape'); await focusNotBody('Esc leaves point editing');
ok(await p.evaluate(() => document.activeElement.id === 'cv'), 'P6 first Esc only leaves point editing');
await p.keyboard.press('F2'); await p.keyboard.type('Stomach');
await p.keyboard.press('Alt+Shift+ArrowUp');
o = await st(() => objs()[0].areas.map((a) => a.label)); ok(o.join() === 'Left lung,Heart,Stomach,Liver', `P6 Alt+Shift+↑ moves the legend row (tab order) (${o})`);
await focusNotBody('move row');
await p.keyboard.press('Alt+Shift+ArrowDown');
await p.screenshot({ path: D + `${engName}-p6.png` });
await p.keyboard.press('Escape');
ok(await p.evaluate(() => document.activeElement.classList.contains('gobj')), 'P6 Esc from the legend returns to the object');

// ===== Try it (hotspot) via Ctrl+Shift+F2, keyboard =====
await p.keyboard.press('Control+Shift+F2');
ok(await p.isVisible('#try-fill'), 'TRY Ctrl+Shift+F2 opens Try it');
await focusNotBody('try open');
ok(await p.evaluate(() => document.activeElement.classList.contains('try-hot') || document.activeElement.closest('.try-hot') != null), 'TRY focus on the first area (tab order = legend order)');
await p.keyboard.press('Tab'); await p.keyboard.press('Space');
await p.click('#try-check'); let r = await p.textContent('#try-res'); ok(r.includes('Score 1 of 1'), `TRY keyboard pick Heart scores: ${r}`);
await p.click('#try-fill'); r = await p.textContent('#try-res'); ok(r.includes('Score 1 of 1'), `TRY Fill in the correct answer: ${r}`);
await p.screenshot({ path: D + `${engName}-try.png` });
await p.keyboard.press('Escape'); ok(await p.evaluate(() => document.activeElement.id === 'cv'), 'TRY Esc returns to editing, focus in picture');
await p.keyboard.press('Escape');

// ===== Path 2: select point, keyboard only =====
await p.locator('#insq').focus(); await p.keyboard.press('Enter');
await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter');
ok(await p.isVisible('#dlg-alt'), 'P2 gallery by keyboard opens the picture dialog');
await tabTo('.media button[data-k="island"]'); await p.keyboard.press('Space');
await tabTo('#dlg-ok'); await p.keyboard.press('Enter');
ok((await p.getAttribute('#dlg-alt', 'aria-invalid')) === 'true' && await p.evaluate(() => document.activeElement.id === 'dlg-alt'), 'P2 Insert without description is refused, focus to the field');
await p.keyboard.type('Map of an island with a river, two hills and three towns');
await tabTo('#dlg-ok'); await p.keyboard.press('Enter');
ok(await p.evaluate(() => document.activeElement.id === 'cv' && S.tool === 'point'), 'P2 editor opens with the Correct point tool');
xh = await st(() => S.xh); await moveXh(276, 226); await p.keyboard.press('Enter');
o = await st(() => { const o = cur(); return { n: o.areas.length, pt: o.areas[0] && o.areas[0].pt, c: o.areas[0] && o.areas[0].c, max: o.max }; });
ok(o.n === 1 && o.pt.join() === '276,226' && o.c.join() === '276,226,12' && o.max === 1, `P2 correct point 276,226 with accepted circle r 12, max-choices 1 (${JSON.stringify(o)})`);
await p.keyboard.press('1'); await p.keyboard.press('Alt+ArrowRight'); await p.waitForTimeout(600);
o = await st(() => cur().areas[0].c[2]); ok(o === 22, `P2 Alt+→ widens the accepted area (${o})`);
await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Shift+Tab');
await tabTo('#pp-prompt', true); await p.keyboard.type('The capital lies where the river meets the sea. Mark the capital.'); await p.keyboard.press('Enter');
ok(await p.evaluate(() => document.activeElement.id === 'cv'), 'P2 Enter in the question text goes to the picture');
await p.keyboard.press('Control+Shift+F2');
await cvClick(20, 20); await p.click('#try-check'); r = await p.textContent('#try-res'); ok(r.includes('Score 0 of 1') && r.includes('outside'), `TRY select point outside: ${r}`);
await p.click('#try-fill'); r = await p.textContent('#try-res'); ok(r.includes('Score 1 of 1') && r.includes('inside'), `TRY select point correct: ${r}`);
await p.screenshot({ path: D + `${engName}-p2-try.png` });
await p.keyboard.press('Escape'); await p.keyboard.press('Escape');

// ===== Path 3: graphic order (mouse) =====
await insertViaGallery('gorder', 'water', 'The water cycle: sea, sun, rising arrows, a white cloud, a grey rain cloud, hills and a river');
await cvDrag(70, 115, 150, 195); await p.click('[data-tool="circle"]'); await cvDrag(204, 62, 240, 62); await p.click('[data-tool="rect"]'); await cvDrag(290, 32, 378, 136); await p.click('[data-tool="rect"]'); await cvDrag(236, 150, 350, 222);
const lab3 = ['Wavy arrows rising from the sea', 'White cloud', 'Grey cloud with falling drops', 'River running down to the sea'];
for (let i = 0; i < 4; i++) { await p.fill(`#lg-l-${i}`, lab3[i]); await p.press(`#lg-l-${i}`, 'Tab'); }
for (let i = 0; i < 4; i++) { await p.locator(`#lg-l-${i}`).focus(); await p.keyboard.press('Control+Enter'); }
await p.fill('#pp-prompt', ''); await p.click('#pp-prompt'); await p.keyboard.type('Click the parts of the water cycle in order, starting with evaporation.');
o = await st(() => { const o = cur(); return { n: o.areas.length, ord: o.order.map((id) => o.areas.find((a) => a.id === id).label) }; });
ok(o.n === 4 && o.ord.join('|') === lab3.join('|'), `P3 4 areas, correct order set with Ctrl+Enter (${o.ord})`);
ok(await p.isVisible('#reorder'), 'P3 warning: tab order equals the correct order, with a one-click fix');
await p.click('#reorder');
o = await st(() => { const o = cur(); return { legend: o.areas.map((a) => a.label), ord: o.order.map((id) => o.areas.find((a) => a.id === id).label) }; });
ok(o.ord.join('|') === lab3.join('|') && o.legend.join('|') !== lab3.join('|'), `P3 reading order changes the tab order, not the answer (legend: ${o.legend})`);
await p.screenshot({ path: D + `${engName}-p3.png` });
// change type dialog: shows the table, Cancel returns focus
await p.click('#pp-swap'); await p.selectOption('#sw-t', 'gassoc');
r = await p.textContent('#sw-rows'); ok(r.includes('Correct order (4)') && r.includes('not kept'), 'SWAP dialog explains what happens (What / After / Why)');
await p.keyboard.press('Escape'); ok(await p.evaluate(() => document.activeElement.id === 'pp-swap'), 'SWAP Esc returns focus to the button');
await p.click('#pane-done');

// ===== Path 4: graphic gap match with 3 pictures =====
await insertViaGallery('ggap', 'weather', 'Weather map of a country with three towns, Northport, Westbay and Eastfield, each with an empty box');
await cvDrag(222, 40, 266, 84); await p.click('[data-tool="rect"]'); await cvDrag(100, 166, 144, 210); await p.click('[data-tool="rect"]'); await cvDrag(338, 152, 382, 196);
const lab4 = ['Box next to Northport', 'Box next to Westbay', 'Box next to Eastfield'];
for (let i = 0; i < 3; i++) await p.fill(`#lg-l-${i}`, lab4[i]);
ok(await p.evaluate(() => document.querySelector('[data-add="default"]').getAttribute('aria-disabled') === 'true'), 'P4 whole-picture area not offered for labels (HOT-01)');
await p.click('#add-plabel');
for (const k of ['sun', 'rain', 'cloud']) await p.click(`.media button[data-k="${k}"]`);
await p.fill('#dlg-d-sun', 'Sun'); await p.fill('#dlg-d-rain', 'Rain cloud'); await p.fill('#dlg-d-cloud', 'Cloud');
await p.click('#dlg-ok');
ok(await p.evaluate(() => document.activeElement.matches('.pgrid input')), 'P4 after adding labels the focus is in the placements grid');
await p.keyboard.press('Space'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Space'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Space');
o = await st(() => { const o = cur(); return { labels: o.labels.length, pairs: o.pairs.map((p) => p.join(' ')), max: effMax(o) }; });
ok(o.labels === 3 && o.pairs.join() === 'SUN AREA_1,RAIN_CLOUD AREA_2,CLOUD AREA_3' && o.max === 3, `P4 3 picture labels, 3 placements by grid keyboard, max-associations follows = 3 (${JSON.stringify(o)})`);
await p.click('#pane-try'); await p.click('#try-fill'); r = await p.textContent('#try-res'); ok(r.includes('Score 1 of 1'), `TRY gap match: ${r}`);
await p.screenshot({ path: D + `${engName}-p4-try.png` });
await p.click('#pane-try'); await p.click('#pane-done');

// ===== Path 5: position object =====
await insertViaGallery('posobj', 'coast', 'Map of a coast with a cape that sticks out into the sea and the town of Kelby', async () => { await p.fill('#dlg-oalt', 'Lighthouse'); });
ok(await st(() => S.tool === 'point' && cur().obj.key === 'lighthouse'), 'P5 editor opens with Correct point; object = lighthouse');
await cvClick(104, 98);
o = await st(() => { const o = cur(); return { n: o.areas.length, pt: o.areas[0].pt, cp: cpOf(o.obj) }; });
ok(o.n === 1 && Math.abs(o.pt[0] - 104) <= 1 && Math.abs(o.pt[1] - 98) <= 1, `P5 correct place 104,98 (${JSON.stringify(o)})`);
await p.click('#pane-try'); await cvClick(300, 200); await p.click('#try-check'); r = await p.textContent('#try-res'); ok(r.includes('Score 0 of 1'), `TRY position object wrong place: ${r}`);
await p.click('#try-fill'); r = await p.textContent('#try-res'); ok(r.includes('Score 1 of 1'), `TRY position object correct: ${r}`);
await p.screenshot({ path: D + `${engName}-p5-try.png` });
await p.click('#pane-try'); await p.click('#pane-done');

// ===== result =====
const paths = await p.evaluate(() => [...document.querySelectorAll('#path li')].map((li) => li.dataset.s + ':' + li.classList.contains('done')));
ok(paths.every((x) => x.endsWith('true')), 'All paths ticked: ' + paths.join(' '));
const xml = await p.evaluate(() => itemXML()); fs.writeFileSync(D + `${engName}-paths.xml`, xml);
await p.screenshot({ path: D + `${engName}-end.png` });
// variants: percent coordinates, picture and object embedding
const xml2 = await p.evaluate(() => { objs()[0].unit = 'pct'; objs()[1].pic.embed = 'picture'; objs()[2].pic.embed = 'object'; return itemXML(); });
fs.writeFileSync(D + `${engName}-variants.xml`, xml2);
console.log('errors:', errs); console.log(`${engName}: ${fails} failures`);
await b.close();
