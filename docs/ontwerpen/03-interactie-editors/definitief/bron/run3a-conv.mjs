import { pw, AxeBuilder, serve, OUTDIR } from './lib.mjs';
const srv = await serve();
// Every conversion in the change table, via the dialog; XML after each change for XSD validation.
import { writeFileSync, mkdirSync } from 'node:fs';
const engine = process.argv[2] || 'chromium';
const OUT = OUTDIR + '/conv/'; mkdirSync(OUT, { recursive: true });
const browser = await pw[engine].launch(); const page = await (await browser.newContext({ viewport: { width: 1300, height: 1000 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(srv.url); await page.waitForTimeout(300);
const press = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(50); };
const type = (t) => page.keyboard.type(t, { delay: 3 });
let n = 0, body = 0; const log = [];
async function focusInfo() { return page.evaluate(() => { const a = document.activeElement; return a === document.body ? 'BODY' : a.tagName.toLowerCase() + ' ' + (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 50); }); }
async function lastEmpty() { await page.evaluate(() => { let ps = [...document.querySelectorAll('#page > p.blk')].filter((p) => !p.textContent.trim()); const p = ps[ps.length - 1]; p.focus(); const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); }); }
async function gallery(name) { await page.focus('#insq'); await press('Enter'); for (let i = 0; i < 12; i++) { if ((await page.evaluate(() => document.activeElement.querySelector('span')?.textContent)) === name) break; await press('ArrowDown'); } await press('Enter'); }
async function change(objSel, to) {
  await page.evaluate((s) => { const el = typeof s === 'string' ? document.querySelector(s) : null; el.focus(); }, objSel);
  await press('Shift+F10'); for (let i = 0; i < 9; i++) { if (/Change question type/.test(await page.evaluate(() => document.activeElement.textContent))) break; await press('ArrowDown'); }
  await press('Enter'); await page.selectOption('#ct-to', to); await page.waitForTimeout(60);
  const rows = await page.evaluate(() => [...document.querySelectorAll('#ct-carry tbody tr')].map((r) => [...r.cells].map((c) => c.textContent).join(' | ')));
  const dis = await page.evaluate(() => document.querySelector('#dlg-ok').disabled);
  if (dis) { await press('Escape'); } else { await page.focus('#dlg-ok'); await press('Enter'); }
  await page.waitForTimeout(150);
  const f = await focusInfo(); if (f === 'BODY') body++;
  const live = await page.evaluate(() => document.querySelector('#live').textContent);
  n++; writeFileSync(OUT + `${engine}-${String(n).padStart(2, '0')}-${to}.xml`, await page.evaluate(() => window.__qe.xml()));
  log.push(`#${n} → ${to}${dis ? ' NOT POSSIBLE' : ''}\n   table: ${rows.join('\n          ')}\n   focus: ${f}\n   said: ${live}`);
}
const lastObj = '#page > .obj:last-of-type';
const sel = (type) => `#page .obj[data-obj="${type}"]`;
async function objId(t) { return page.evaluate((t) => Object.values(window.__qe.M().objs).filter((o) => o.type === t).pop().id, t); }

// choice with one correct → inline → choice
await lastEmpty(); await gallery('Multiple choice'); await type('Plants make food from'); await press('Enter'); await type('sunlight'); await press('Control+Enter'); await press('Enter'); await type('soil'); await press('Enter'); await type('rain');
let id = await objId('choice');
await change(`.obj[data-obj="${id}"]`, 'inline');
await change(`.ichip[data-obj="${id}"]`, 'choice');
// choice → hot (not possible), choice → match, match → assoc, assoc → match, match → gap (not possible)
await change(`.obj[data-obj="${id}"]`, 'hot');
await change(`.obj[data-obj="${id}"]`, 'match');
await page.focus(`.obj[data-obj="${id}"] [data-f="tgt"]`); await type('food'); await press('Enter'); await type('water');
await page.focus(`.obj[data-obj="${id}"] input.pc[tabindex="0"]`); await press('Space');
await change(`.obj[data-obj="${id}"]`, 'assoc');
await change(`.obj[data-obj="${id}"]`, 'match');
await change(`.obj[data-obj="${id}"]`, 'gap');
// order → choice
await lastEmpty(); await gallery('Put in order'); await type('Order'); await press('Enter'); await type('a'); await press('Enter'); await type('b'); await press('Enter'); await type('c');
id = await objId('order'); await change(`.obj[data-obj="${id}"]`, 'choice');
// hottext → choice
await lastEmpty(); await type('Leaves are green because of chlorophyll.');
await page.evaluate(() => { const p = [...document.querySelectorAll('#page > p.blk')].find((x) => x.textContent.includes('Leaves are green')); const t = p.firstChild; const i = t.data.indexOf('green'); const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 5); p.focus(); getSelection().removeAllRanges(); getSelection().addRange(r); });
await page.waitForTimeout(80); await page.click('[data-cmd="makehot"]'); await press('Enter');
id = await objId('hot'); await change(`.obj[data-obj="${id}"]`, 'choice');
// text entry → long answer → text entry
await page.evaluate(() => { const ps = [...document.querySelectorAll('#page > p.blk')]; const p = ps[ps.length - 1]; p.focus(); const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); });
await press('Enter'); await type('The pigment is chlorophyll');
await page.evaluate(() => { const p = [...document.querySelectorAll('#page > p.blk')].find((x) => x.textContent.includes('The pigment is')); const t = p.firstChild; const i = t.data.indexOf('chlorophyll'); const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 11); p.focus(); getSelection().removeAllRanges(); getSelection().addRange(r); });
await page.waitForTimeout(80); await page.click('[data-cmd="maketext"]'); await press('Escape');
id = await objId('text'); await change(`.tchip[data-obj="${id}"]`, 'ext');
await page.focus(`.obj[data-obj="${id}"] .prompt`); await type('Name the pigment.');
await change(`.obj[data-obj="${id}"]`, 'text');
// undo the last change: focus back on the object
await press('Control+z'); await page.waitForTimeout(100); const fu = await focusInfo(); if (fu === 'BODY') body++; log.push('UNDO focus: ' + fu);
console.log(log.join('\n')); console.log(`BODY ${body} · errors ${errors.length} ${errors.join(' | ')}`);
await browser.close(); srv.close();
