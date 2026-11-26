import { pw, AxeBuilder, serve, OUTDIR } from './lib.mjs';
const srv = await serve();
// Walks all 3a paths keyboard-first in Chromium or WebKit, logs focus and announcements,
// runs axe on several states and writes the item XML for XSD validation.
import { writeFileSync } from 'node:fs';

const engine = process.argv[2] || 'chromium';
const OUT = OUTDIR + '/';
const URLP = srv.url;
const browser = await pw[engine].launch();
process.on('exit', () => { if (!globalThis.__printed) console.log(log.join('\n')); });
const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto(URLP);
await page.waitForTimeout(300);
const isMac = false;
const log = [];
let bodyHits = 0;
async function step(name) {
  await page.waitForTimeout(120);
  const st = await page.evaluate(() => {
    const a = document.activeElement;
    const d = a === document.body ? 'BODY' : (a.tagName.toLowerCase() + (a.className ? '.' + String(a.className).split(' ')[0] : '') + ' ' + (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 50));
    return { focus: d, live: document.querySelector('#live').textContent, status: document.querySelector('#sb-msg').textContent };
  });
  if (st.focus === 'BODY') bodyHits++;
  log.push(`[${name}] focus=${st.focus} | live="${st.live}"`);
  return st;
}
const press = (k) => page.keyboard.press(k);
const type = (t) => page.keyboard.type(t, { delay: 5 });
async function selectWord(sel, word, nth = 0, within = '') {
  await page.evaluate(({ sel, word, nth, within }) => {
    for (const host of document.querySelectorAll(sel)) { if (within && !host.textContent.includes(within)) continue;
    const w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) { const i = n.data.indexOf(word); if (i >= 0) { host.focus(); const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + word.length); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return; } } }
    throw new Error('word not found: ' + word);
  }, { sel, word, nth, within });
  await page.waitForTimeout(80);
}
async function lastEmptyPara() {
  const has = await page.evaluate(() => [...document.querySelectorAll('#page > p.blk')].some((p) => !p.textContent.trim()));
  if (!has) { await page.evaluate(() => { const ps = [...document.querySelectorAll('#page > p.blk')]; const p = ps[ps.length - 1]; p.focus(); const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); }); await press('Enter'); await page.waitForTimeout(80); }
  await page.evaluate(() => { const ps = [...document.querySelectorAll('#page > p.blk')].filter((p) => !p.textContent.trim()); const p = ps[ps.length - 1]; p.focus(); const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  await page.waitForTimeout(60);
}
async function newPara(text) {
  await lastEmptyPara(); await type(text); await page.waitForTimeout(250);
}
async function gallery(name) {
  await page.focus('#insq'); await press('Enter'); await page.waitForTimeout(80);
  for (let i = 0; i < 12; i++) {
    const t = await page.evaluate(() => document.activeElement.querySelector('span')?.textContent);
    if (t === name) break; await press('ArrowDown');
  }
  await press('Enter');
}
async function axe(label) {
  const r = await new AxeBuilder({ page }).include('#win').analyze();
  const v = r.violations.map((x) => `${x.id}(${x.impact}) ${x.nodes.length}× ${x.nodes[0].target.join(' ')}`);
  log.push(`AXE ${label}: ${v.length ? v.join(' ; ') : 'clean'}`);
  return v.length;
}
const objs = () => page.evaluate(() => Object.values(window.__qe.M().objs).map((o) => o.type + ':' + o.id));
let axeFails = 0;

// ---------- 1 multiple choice ----------
await step('start');
await gallery('Multiple choice');
await step('choice inserted');
await type('Which plants grew towards the light?'); await press('Enter');
await type('The bean in sunlight'); await press('Enter');
await type('The bean in the dark'); await press('Enter');
await type('A sunflower'); await press('Enter');
await type('All of the above');
await step('4 answers typed');
await page.focus('.obj .rt[data-ph="Answer A"]'); await press('Control+Enter'); await step('A correct (Ctrl+Enter)');
// mouse path for B (R8)
await page.click('.obj .row:nth-child(3) .kbtn.ok'); await step('C Mark correct by mouse -> offer');
await press('Enter'); await step('let students pick up to 2');
await page.focus('#f-shuffle'); await press('Space'); await step('shuffle on');
await page.focus('.obj .rt[data-ph="Answer D"]'); await press('Shift+F10'); await step('row menu');
for (let i = 0; i < 6; i++) { const t = await page.evaluate(() => document.activeElement.textContent); if (/Keep in place/.test(t)) break; await press('ArrowDown'); }
await press('Enter'); await step('D fixed');
axeFails += await axe('after path 1');
// AUTH-11 (ADR 0026): an author-set maximum below the key is an error; back to 2 clears it
await page.evaluate(() => { const d = document.querySelector('#sec-how'); if (d) d.open = true; });
await page.fill('#f-max', '1'); await page.waitForTimeout(150);
const a11 = await page.evaluate(() => [...document.querySelectorAll('#problems li')].map((l) => l.textContent).find((t) => /AUTH-11/.test(t)) || 'none');
log.push('AUTH-11 with at most 1: ' + a11);
axeFails += await axe('AUTH-11 shown');
await page.fill('#f-max', '2'); await page.waitForTimeout(150);
log.push('AUTH-11 after at most 2: ' + (await page.evaluate(() => /AUTH-11/.test(document.querySelector('#problems').textContent)) ? 'still there' : 'gone'));

// ---------- 2 order ----------
await lastEmptyPara(); await gallery('Put in order'); await step('order inserted');
await type('Put the stages in order.'); await press('Enter');
await type('Sprout'); await press('Enter'); await type('Seed'); await press('Enter'); await type('Flower');
await page.focus('.obj:last-of-type .rt[data-ph="Answer B"]'); await press('Alt+Shift+ArrowUp'); await step('Seed moved up');

// ---------- 3 match ----------
await lastEmptyPara(); await gallery('Match two lists'); await step('match inserted');
await type('Match each plant with what it got.'); await press('Enter');
await type('Bean A'); await press('Enter'); await type('Bean B');
await press('Enter'); await step('third left item (max follows)');
const max3 = await page.evaluate(() => Object.values(window.__qe.M().objs).find((o) => o.type === 'match').max);
await press('Backspace'); await step('third left item removed');
const max2 = await page.evaluate(() => Object.values(window.__qe.M().objs).find((o) => o.type === 'match').max);
log.push(`MATCH max follows rows: 3 rows -> ${max3}, 2 rows -> ${max2}`);
await page.focus('.obj [data-f="tgt"]'); await type('Sunlight'); await press('Enter'); await type('Darkness'); await press('Enter'); await type('Water');
await page.focus('.obj input.pc[tabindex="0"]'); await press('Space'); await step('pair 1 (Space)');
await press('ArrowDown'); await press('ArrowRight'); await press('Space'); await step('pair 2 (arrows + Space)');
axeFails += await axe('after path 3');
// try it on match
await press('Control+Shift+F2'); await step('try it');
await page.click('.obj.try [data-t="fill"]'); await step('fill in correct');
const tryRes = await page.evaluate(() => document.querySelector('.obj.try .tryres').textContent);
log.push('TRY match: ' + tryRes);
axeFails += await axe('try it');
await press('Escape'); await step('back from try');
// change dialog: match -> gap not possible
await page.evaluate(() => document.querySelector('.obj.blk:nth-of-type(1)'));
await page.focus('.obj input.pc[tabindex="0"]'); await press('Escape'); await step('Esc on grid selects object');
await press('Shift+F10'); for (let i = 0; i < 8; i++) { const t = await page.evaluate(() => document.activeElement.textContent); if (/Change question type/.test(t)) break; await press('ArrowDown'); }
await press('Enter'); await step('change dialog');
await page.selectOption('#ct-to', 'gap'); await page.waitForTimeout(80);
const np = await page.evaluate(() => ({ dis: document.querySelector('#dlg-ok').disabled, txt: document.querySelector('#ct-carry').textContent }));
log.push('MATCH->GAP: ok disabled=' + np.dis + ' · ' + np.txt.slice(0, 120));
axeFails += await axe('change dialog');
await press('Escape'); await step('dialog cancelled');

// ---------- 4 gap match from a selected word ----------
await newPara('Plants make sugar with chlorophyll in their leaves.');
// gallery without selection: gap must be disabled
await page.evaluate(() => { const p = [...document.querySelectorAll('#page > p.blk')].pop(); p.focus(); const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); });
await page.focus('#insq'); await press('Enter');
const gapItem = await page.evaluate(() => { const g = document.querySelector('.gallery [data-type="gap"]'); return g.getAttribute('aria-disabled') + ' · ' + g.textContent; });
log.push('GALLERY gap without selection: ' + gapItem);
axeFails += await axe('gallery');
await press('Escape');
await selectWord('#page > p.blk', 'chlorophyll', 0, 'make sugar'); await press('Control+g'); await step('gap 1 from selection (Ctrl+G)');
await selectWord('.gtext', 'leaves'); await press('Control+g'); await step('gap 2 (Ctrl+G)');
await page.click('.obj [data-a="addword"]'); await type('roots'); await step('extra word');
const gapObj = await page.evaluate(() => { const o = Object.values(window.__qe.M().objs).find((o) => o.type === 'gap'); return { max: o.max, words: o.words.length, gaps: Object.keys(o.gaps).length }; });
log.push('GAP: ' + JSON.stringify(gapObj));
await page.focus('.gap'); await press('Enter'); await step('gap menu'); axeFails += await axe('gap menu'); await press('Escape'); await step('gap menu closed');

// placeholder gap match in an empty paragraph, then remove its last gap -> text, Ctrl+Z, delete
await lastEmptyPara(); await gallery('Drag words into gaps'); await step('placeholder gap match');
await page.focus('.obj.blk:has(.gap) >> nth=-1');
await page.evaluate(() => { const gs = document.querySelectorAll('.gap'); gs[gs.length - 1].focus(); });
await press('Delete'); await step('last gap deleted -> text');
const afterLast = await objs();
await press('Control+z'); await step('Ctrl+Z restores gap match');
const afterUndo = await objs();
log.push(`LAST GAP: objects after delete ${afterLast.filter((x) => x.startsWith('gap')).length}, after undo ${afterUndo.filter((x) => x.startsWith('gap')).length}`);
await press('Escape').catch(() => {});
await page.evaluate(() => { const gs = document.querySelectorAll('.gap'); gs[gs.length - 1].focus(); });
await press('Escape'); await step('Esc on gap selects object'); await press('Delete'); await step('placeholder gap match deleted');

// ---------- 5 inline choice ----------
await newPara('Leaves turn sunlight into food.');
await selectWord('#page > p.blk', 'sunlight', 0, 'Leaves turn');
await page.click('[data-cmd="makeinline"]'); await step('dropdown from selection');
await type('water'); await press('Enter'); await type('soil'); await press('Escape'); await step('dropdown done');
await page.evaluate(() => document.querySelector('.ichip').focus()); await press('Enter'); await step('popover reopened');
axeFails += await axe('dropdown popover');
await page.click('.pop [data-pa="tryfill"]'); const itry = await page.evaluate(() => document.querySelector('#pt-res').textContent); log.push('TRY dropdown: ' + itry);
await press('Escape');
await page.focus('#f-req'); await press('Space'); await step('answer required');

// ---------- 6 text entry ----------
await newPara('The green pigment is chlorophyll.');
await selectWord('#page > p.blk', 'chlorophyll', 0, 'green pigment');
await page.click('[data-cmd="maketext"]'); await step('answer box from selection');
await page.click('.pop [data-pa="addans"]'); await type('chlorofyl'); await step('second accepted answer');
await page.fill('#pt-in', 'CHLOROFYL'); await page.click('.pop [data-pa="trycheck"]'); const ttry = await page.evaluate(() => document.querySelector('#pt-res').textContent); log.push('TRY answer box (CHLOROFYL): ' + ttry);
await press('Escape'); await step('answer box done');

// ---------- 7 extended text ----------
await lastEmptyPara(); await gallery('Long answer'); await step('long answer');
await type('Explain why the bean in the dark grew taller.');
await page.fill('#f-lines', '8'); await page.focus('#f-lines'); await press('End'); await step('8 lines');

// ---------- 8 choice -> order ----------
await lastEmptyPara(); await gallery('Multiple choice');
await type('Which comes first?'); await press('Enter'); await type('Root'); await press('Enter'); await type('Shoot'); await press('Enter'); await type('Leaf');
await press('Escape'); await step('choice selected');
await press('Shift+F10'); for (let i = 0; i < 8; i++) { const t = await page.evaluate(() => document.activeElement.textContent); if (/Change question type/.test(t)) break; await press('ArrowDown'); }
await press('Enter'); await step('change dialog (order)');
await page.focus('#dlg-ok'); await press('Enter'); await step('changed into order -> focus on key');
const offer = await page.evaluate(() => !!document.querySelector('[data-a="orderok"]'));
log.push('ORDER check-offer shown: ' + offer);
await press('Control+z'); await step('Ctrl+Z after change');
const backType = await page.evaluate(() => { const a = document.activeElement.closest('[data-obj]'); return a && window.__qe.M().objs[a.dataset.obj].type; });
log.push('UNDO restores type: ' + backType);
await press('Shift+F10'); for (let i = 0; i < 8; i++) { const t = await page.evaluate(() => document.activeElement.textContent); if (/Change question type/.test(t)) break; await press('ArrowDown'); }
await press('Enter'); await page.focus('#dlg-ok'); await press('Enter'); await step('changed again');
await page.click('[data-a="orderok"]'); await step('order confirmed');

// ---------- 9 associate ----------
await lastEmptyPara(); await gallery('Connect pairs'); await step('associate inserted');
await type('Connect what belongs together.'); await press('Enter');
await type('Sun'); await press('Enter'); await type('Light'); await press('Enter'); await type('Leaf'); await press('Enter'); await type('Chlorophyll');
await page.evaluate(() => { const g = [...document.querySelectorAll('.obj')].pop(); g.querySelector('input.pc[tabindex="0"]').focus(); });
await press('Space'); await step('pair Sun-Light');
await press('ArrowRight'); await press('ArrowRight'); await press('ArrowDown'); await press('ArrowDown'); await step('moved in triangle');
await press('Space'); await step('pair 2');
const assoc = await page.evaluate(() => { const o = Object.values(window.__qe.M().objs).find((o) => o.type === 'assoc'); return { pairs: o.pairs, max: o.max }; });
log.push('ASSOC: ' + JSON.stringify(assoc));
log.push('ASSOC declaration: ' + (await page.evaluate(() => (window.__qe.xml().match(/identifier="RESPONSE_10"[^>]*/) || [''])[0])));
axeFails += await axe('associate');

// ---------- 10 hottext ----------
await newPara('Plants need light, water and music to grow.');
await selectWord('#page > p.blk', 'light', 0, 'Plants need');
await page.click('[data-cmd="makehot"]'); await step('hottext from selection');
await selectWord('.obj [data-f="hottext"]', 'water'); await page.click('[data-cmd="makehot"]'); await step('water selectable');
await selectWord('.obj [data-f="hottext"]', 'music'); await page.click('[data-cmd="makehot"]'); await step('music selectable');
await page.evaluate(() => document.querySelector('.hot[aria-label*="light"]').focus()); await press('Enter'); await step('light correct');
await page.evaluate(() => document.querySelector('.hot[aria-label*="water"]').focus()); await press('Control+Enter'); await step('water -> offer');
await press('Enter'); await step('pick up to 2');
axeFails += await axe('hottext');
await press('Control+Shift+F2'); await page.click('.obj.try [data-t="fill"]'); const htry = await page.evaluate(() => document.querySelector('.obj.try .tryres').textContent); log.push('TRY hottext: ' + htry); await press('Escape'); await step('back');

// ---------- final ----------
const done = await page.evaluate(() => [...document.querySelectorAll('#path li')].map((l) => (l.classList.contains('done') ? '✓ ' : '○ ') + l.textContent));
await page.click('[data-view="xml"]'); await step('xml view'); axeFails += await axe('xml view');
writeFileSync(OUT + `item-3a-${engine}.xml`, await page.evaluate(() => window.__qe.xml()));
await page.click('[data-view="page"]');
globalThis.__printed = 1; console.log(log.join('\n'));
console.log('\nPATHS:\n' + done.join('\n'));
console.log(`\nBODY focus hits: ${bodyHits} · axe states with violations: ${axeFails} · errors: ${errors.length}`);
errors.forEach((e) => console.log('  ' + e));
await browser.close(); srv.close();
