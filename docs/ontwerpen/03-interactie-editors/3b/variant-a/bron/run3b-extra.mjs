import { pw, AxeBuilder, serve, OUTDIR } from './lib.mjs';
const srv = await serve();
// Mouse paths and edge cases for 3b variant A; XML of the result for XSD validation.
import { writeFileSync } from 'node:fs';
const engine = process.argv[2] || 'chromium';
const OUT = OUTDIR + '/';
const browser = await pw[engine].launch(); const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 } }); const page = await ctx.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(srv.url); await page.waitForTimeout(300);
const log = []; let body = 0;
process.on('exit', () => { if (!globalThis.__p) console.log(log.join('\n')); });
const live = () => page.evaluate(() => document.querySelector('#live').textContent);
async function chk(n) { await page.waitForTimeout(120); const f = await page.evaluate(() => document.activeElement === document.body); if (f) body++; log.push(`[${n}] ${f ? 'BODY ' : ''}"${await live()}"`); }
async function insert(name, alt) { await page.click('#insq'); await page.click(`.gallery [role=menuitem]:has-text("${name}")`); await page.fill('#pk-alt', alt); await page.click('#dlg-ok'); await page.waitForTimeout(150); }
const obj = () => page.locator('#page .obj').last();
async function picBox() { return obj().locator('.pic').boundingBox(); }
const M = () => page.evaluate(() => Object.values(window.__qe.M().objs).pop());

// graphic associate with the mouse: 4 areas, two pairs
await page.click('#page [data-b="b3"]'); await insert('Connect areas', 'A bean plant with the sun, the leaves, the roots and the soil.');
await obj().locator('.prompt').fill('Connect what belongs together.');
for (const s of ['Rectangle', 'Circle', 'Rectangle']) await obj().locator(`.gtools button:has-text("${s}")`).click();
let o = await M(); log.push('GASSOC max follows areas (4 areas): ' + o.max);
// drag area 1 with the mouse to the top left
let b = await picBox(); const a0 = o.areas[0]; const sx = b.width / o.img.w;
await page.mouse.move(b.x + (a0.c[0] + 5) * sx, b.y + (a0.c[1] + 5) * sx); await page.mouse.down(); await page.mouse.move(b.x + 40 * sx, b.y + 30 * sx, { steps: 5 }); await page.mouse.up(); await chk('area dragged with the mouse');
const labels = ['Sun', 'Light', 'Leaf', 'Roots']; o = await M();
for (let i = 0; i < 4; i++) await obj().locator('[data-f=label]').nth(i).fill(labels[i]);
await page.waitForTimeout(300);
await obj().locator('input.pc').first().check(); await chk('pair 1 (mouse)');
await obj().locator('input.pc').last().check(); await chk('pair 2 (mouse)');
o = await M(); log.push('GASSOC pairs: ' + o.pairs.length + ' · match-max ' + o.areas.map((a) => a.matchMax).join(','));
// AUTH-11 (ADR 0026): an author-set maximum below the key is an error; the declaration stays multiple
await page.fill('#f-max', '1'); await page.waitForTimeout(150);
log.push('AUTH-11 with at most 1: ' + (await page.evaluate(() => [...document.querySelectorAll('#problems li')].map((l) => l.textContent).find((t) => /AUTH-11/.test(t)) || 'none')));
log.push('GASSOC declaration: ' + (await page.evaluate(() => (window.__qe.xml().match(/<qti-response-declaration identifier="RESPONSE"[^>]*/) || [''])[0])));
const ra = await new AxeBuilder({ page }).include('#win').analyze(); log.push('AXE AUTH-11 shown: ' + (ra.violations.map((v) => v.id).join(', ') || 'clean'));
await page.fill('#f-max', '2'); await page.waitForTimeout(150);
log.push('AUTH-11 after at most 2: ' + (await page.evaluate(() => /AUTH-11/.test(document.querySelector('#problems').textContent)) ? 'still there' : 'gone'));

// hotspot: whole picture area stays last (HOT-01), percent coordinates, a polygon with the mouse, last area cannot go
await page.locator('#page p.blk').last().click(); await insert('Click areas on a picture', 'A bean plant in a pot.');
await obj().locator('.gtools button:has-text("Whole picture")').click(); await chk('whole picture added');
await obj().locator('.gtools button:has-text("Polygon")').click(); b = await picBox(); o = await M(); const k = b.width / o.img.w;
for (const [x, y] of [[300, 40], [360, 60], [340, 120], [290, 100]]) await page.mouse.click(b.x + x * k, b.y + y * k);
await page.mouse.dblclick(b.x + 290 * k, b.y + 100 * k); await chk('polygon with the mouse');
o = await M(); log.push('HOTSPOT shapes in reading order: ' + o.areas.map((a) => a.shape).join(', ') + ' (whole picture last)');
const whole = await obj().locator('.gtools button:has-text("Whole picture")').getAttribute('aria-disabled'); log.push('second whole picture disabled: ' + whole);
// handle drag: resize the first rectangle from its corner
await obj().locator('.pic').focus(); await page.keyboard.press(']'); o = await M(); b = await picBox();
const r = o.areas.find((a) => a.shape === 'rect');
await page.keyboard.press(']'); await page.keyboard.press('['); // make sure the rect is selected
const S = await page.evaluate(() => window.__qe.S().area); const sel = o.areas.find((a) => a.id === S);
if (sel && sel.shape === 'rect') { await page.mouse.move(b.x + sel.c[2] * k, b.y + sel.c[3] * k); await page.mouse.down(); await page.mouse.move(b.x + (sel.c[2] + 40) * k, b.y + (sel.c[3] + 20) * k, { steps: 4 }); await page.mouse.up(); }
await chk('handle dragged');
// Percent
await page.evaluate(() => { document.querySelector('#sec-look').open = true; }); await page.locator('#f-units button:has-text("Percent")').click(); await chk('percent');
// Mark the polygon correct with the mouse
const polyRow = obj().locator('.alist .row', { has: page.locator('.gut use[href="#i-poly"]') }); await polyRow.locator('[data-f=label]').fill('Flower'); await polyRow.locator('button.ok').click(); await chk('polygon marked correct (mouse)');
// delete areas until one is left: the last is refused
for (let i = 0; i < 4; i++) { await obj().locator('.pic').focus(); await page.keyboard.press(']'); await page.keyboard.press('Delete'); }
await chk('delete until the last'); o = await M(); log.push('areas left: ' + o.areas.length);
// change picture with scaling
await obj().locator('.gtools button:has-text("Change picture")').click(); await page.fill('#pk-w', '240'); await page.locator('#pk-w').dispatchEvent('input'); await page.click('#dlg-ok'); await chk('picture halved'); o = await M(); log.push('after scaling: ' + o.img.w + '×' + o.img.h + ' area ' + JSON.stringify(o.areas[0].c));
const r1 = await new AxeBuilder({ page }).include('#win').analyze(); log.push('AXE extra: ' + (r1.violations.map((v) => v.id).join(', ') || 'clean'));
writeFileSync(OUT + `item-3b-extra-${engine}.xml`, await page.evaluate(() => window.__qe.xml()));
globalThis.__p = 1; console.log(log.join('\n')); console.log(`BODY ${body} · errors ${errors.length} ${errors.join(' | ')}`);
await browser.close(); srv.close();
