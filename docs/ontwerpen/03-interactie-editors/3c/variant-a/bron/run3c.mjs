// 3c variant A: the six paths of the brief, keyboard-first, in Chromium or WebKit.
// Logs focus and announcements, runs axe on the main states, writes the XML of every document,
// and checks that the opened PCI item is saved without loss (only the intended changes).
import { pw, AxeBuilder, serve, OUTDIR, canonical } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const srv = await serve();
const engine = process.argv[2] || 'chromium';
const browser = await pw[engine].launch();
const page = await (await browser.newContext({ viewport: { width: 1300, height: 1000 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|NotSupportedError|media/i.test(m.text())) errors.push(m.text()); });
await page.goto(srv.url); await page.waitForTimeout(300);
const log = []; let body = 0, axeFails = 0;
process.on('exit', () => { if (!globalThis.__p) console.log(log.join('\n')); });
const press = async (k, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(k); await page.waitForTimeout(30); } };
const type = (t) => page.keyboard.type(t, { delay: 3 });
async function step(n) { await page.waitForTimeout(120); const s = await page.evaluate(() => { const a = document.activeElement; return { f: a === document.body ? 'BODY' : a.tagName.toLowerCase() + ' ' + (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 70), live: document.querySelector('#live').textContent }; }); if (s.f === 'BODY') body++; log.push(`[${n}] ${s.f} | "${s.live}"`); return s; }
async function axe(label) { const r = await new AxeBuilder({ page }).include('#win').analyze(); const v = r.violations.map((x) => `${x.id}(${x.impact}) ${x.nodes.length}× ${x.nodes[0].target.join(' ')}`); log.push(`AXE ${label}: ${v.length ? v.join(' ; ') : 'clean'}`); if (v.length) axeFails++; }
async function tabTo(pred, max = 60, back = false) { for (let i = 0; i < max; i++) { if (await page.evaluate(pred)) return; await press(back ? 'Shift+Tab' : 'Tab'); } throw new Error('tabTo failed: ' + pred); }
async function gallery(name) { await page.focus('#insq'); await press('Enter'); for (let i = 0; i < 10; i++) { if ((await page.evaluate(() => document.activeElement.querySelector('span')?.textContent)) === name) break; await press('ArrowDown'); } await press('Enter'); await page.waitForTimeout(120); }
async function lastEmpty() { await page.evaluate(() => { const ps = [...document.querySelectorAll('#page > p.blk')].filter((p) => !p.textContent.trim()); const p = ps[ps.length - 1]; p.focus(); const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); }); }
const obj = (type) => page.evaluate((type) => { const d = window.__qe.cur(); return Object.values(d.objs).filter((o) => o.type === type).pop(); }, type);

await step('start');
// ---------- 1 slider 0–100, step 5, correct value 35 ----------
await gallery('Choose a value on a slider'); await step('slider inserted');
await type('How many centimetres did the bean grow?');
await page.focus('#f-step'); await press('Control+a'); await type('5'); await press('Tab'); await step('step 5');
await page.evaluate(() => document.querySelector('#page .obj .prompt').focus()); await press('End'); await press('Enter'); await step('Enter in prompt -> correct-value slider');
await press('PageDown'); await press('ArrowLeft'); await step('key 35');
log.push('SLIDER key: ' + JSON.stringify(await obj('slider').then((o) => ({ key: o.key, step: o.step, lo: o.lower, hi: o.upper }))));
await axe('slider');
await press('Control+Shift+F2'); await step('try slider'); await press('Home'); await press('ArrowRight', 7); await tabTo(() => document.activeElement.dataset.t === 'check'); await press('Enter');
log.push('TRY slider: ' + await page.evaluate(() => document.querySelector('.obj.try .tryres').textContent)); await axe('try slider'); await press('Escape'); await step('back');

// ---------- 2 audio, at most 2 plays, subtitles ----------
await lastEmpty(); await gallery('Listen or watch'); await step('media dialog'); await axe('media dialog');
await tabTo(() => document.activeElement.id === 'dlg-ok'); await press('Enter'); await step('audio inserted');
await type('Listen to the garden. Which bird do you hear?');
await page.focus('#f-maxp'); await press('Control+a'); await type('2'); await step('max plays 2');
await page.evaluate(() => [...document.querySelectorAll('#page .obj')].pop().querySelector('[data-a="addtrack"]').focus()); await press('Enter'); await step('track dialog'); await axe('track dialog');
await tabTo(() => document.activeElement.id === 'dlg-ok'); await press('Enter'); await step('subtitles added');
await axe('audio');
await press('Control+Shift+F2'); await press('Enter'); await press('Enter'); await press('Enter'); await step('played until the limit');
log.push('TRY audio: ' + await page.evaluate(() => document.querySelector('.obj.try .player [role=status]').textContent)); await press('Escape');

// ---------- 3 drawing on a floor plan, scored by a person ----------
await page.focus('#tab-d1'); await press('ArrowRight'); await step('document 2');
await lastEmpty(); await gallery('Draw on a picture'); await step('picture dialog');
await tabTo(() => document.activeElement.id === 'dlg-ok'); await press('Enter'); await step('OK without description');
log.push('ALT-01 dialog stays open: ' + await page.evaluate(() => !document.querySelector('#scrim').hidden)); await axe('picture dialog with error');
await page.focus('#pk-alt'); await type('Floor plan of the school garden: vegetable beds top left, shed top right, a pond bottom right, a path and a gate.'); await tabTo(() => document.activeElement.id === 'dlg-ok'); await press('Enter'); await step('drawing inserted');
await type('Draw where the new herb bed should go. Explain with arrows.');
await page.evaluate(() => [...document.querySelectorAll('#page .obj')].pop().querySelector('[data-a="rubric"]').focus()); await press('Enter'); await step('scorer instructions');
await type('1 point: the bed gets sun (not next to the shed). 1 point: it can be reached from the path.');
await page.evaluate(() => [...document.querySelectorAll('#page .obj')].pop().focus()); await page.waitForTimeout(100);
await page.focus('#f-max'); await type('2'); await step('max points 2');
await axe('drawing with rubric');
await page.evaluate(() => [...document.querySelectorAll('#page .obj')].pop().focus()); await press('Control+Shift+F2'); await step('try drawing'); await press('Space'); await press('ArrowRight', 6); await press('ArrowDown', 4); await press('Space'); await tabTo(() => document.activeElement.dataset.t === 'check'); await press('Enter');
log.push('TRY drawing: ' + await page.evaluate(() => document.querySelector('.obj.try .tryres').textContent)); await press('Escape');

// ---------- 4 upload of a PDF ----------
await lastEmpty(); await gallery('Upload a file'); await step('upload inserted'); await type('Upload your plan as a PDF.');
await page.focus('[data-ut="0"]'); await press('Space'); await step('PDF allowed');
log.push('UPLOAD types: ' + JSON.stringify((await obj('upload')).types)); await axe('upload');

// ---------- 5 end attempt "Show hint" in an adaptive item ----------
await page.focus('#tab-d2'); await press('ArrowRight'); await step('document 3');
await page.evaluate(() => { const p = document.querySelector('#page [data-b="b9"]'); p.focus(); const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); });
await gallery('Button that ends the attempt'); await step('end attempt inserted'); await axe('end attempt popover');
await tabTo(() => document.activeElement.dataset.pa === 'try'); await press('Enter'); log.push('TRY end attempt: ' + await page.evaluate(() => document.querySelector('#ea-res').textContent));
await press('Escape'); await step('chip');
await page.evaluate(() => document.querySelector('.txt[data-f="fbk"]').focus()); await type('The Spanish brought potatoes back from South America.'); await step('hint typed');
await axe('adaptive item');

// ---------- 6 open an existing PCI, change a setting, save without loss ----------
await press('Control+o'); await step('open dialog'); await press('Enter'); await step('opened');
const sample = await page.evaluate(() => window.__qe.sample());
const untouched = await page.evaluate(() => window.__qe.xml());
log.push('LOSSLESS untouched (C14N with comments): ' + ((await canonical(untouched)) === (await canonical(sample)) ? 'identical' : 'DIFFERENT') + ' · bytes ' + (untouched === sample ? 'identical' : 'differ only in notation (attributes on one line, <x/> for <x></x>)'));
log.push('PROBLEMS: ' + await page.evaluate(() => [...document.querySelectorAll('#problems li')].map((l) => l.textContent.slice(0, 90)).join(' | ')));
await page.evaluate(() => document.querySelector('#page .obj[aria-label^="Custom interaction (PCI)"]').focus()); await press('Enter'); await step('PCI settings in Properties');
await tabTo(() => document.activeElement.dataset.dv !== undefined && document.activeElement.getAttribute('aria-label') === 'columns value'); await press('Control+a'); await type('6'); await press('Tab'); await step('columns 6');
await axe('PCI properties');
await page.evaluate(() => document.querySelector('#problems [data-fix="conv"]').focus()); await press('Enter'); await step('fallback converted');
await press('Control+s'); await step('saved');
const saved = await page.evaluate(() => window.__qe.saved('d4'));
const expected = sample.replace(' data-columns="4"', ' data-columns="6"').replace(' fallback-configuration="modules/fallback_module_resolution.js">', ' secondary-configuration="modules/fallback_module_resolution.js">');
const same = (await canonical(saved)) === (await canonical(expected));
log.push('LOSSLESS saved = original + 2 intended changes (C14N with comments): ' + (same ? 'yes' : 'NO'));
if (!same) { const a = (await canonical(saved)).split('\n'), b = (await canonical(expected)).split('\n'); a.forEach((l, i) => { if (l !== b[i]) log.push('  diff line ' + (i + 1) + ':\n   got ' + l.trim().slice(0, 160) + '\n   exp ' + (b[i] || '').trim().slice(0, 160)); }); }
await axe('opened item');
await page.click('[data-view="xml"]'); await axe('xml view'); await page.click('[data-view="page"]');

for (const id of ['d1', 'd2', 'd3']) writeFileSync(`${OUTDIR}/item-3c-${id}-${engine}.xml`, await page.evaluate((id) => window.__qe.xml(id), id));
writeFileSync(`${OUTDIR}/item-3c-d4-saved-${engine}.xml`, saved);
const done = await page.evaluate(() => [...document.querySelectorAll('#path li')].map((l) => (l.classList.contains('done') ? '✓ ' : '○ ') + l.textContent));
globalThis.__p = 1; console.log(log.join('\n')); console.log('\nPATHS:\n' + done.join('\n'));
console.log(`\nBODY ${body} · axe states with violations ${axeFails} · errors ${errors.length} ${errors.join(' | ')}`);
await browser.close(); srv.close();
