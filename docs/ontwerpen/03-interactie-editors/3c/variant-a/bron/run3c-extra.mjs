// 3c variant A: every rare option of family 4 must reach the XML (lesson of the 3b jury).
// Sets each option through the UI (mouse and fields), then checks the attribute or element in the
// XML of that document. Writes the XML for XSD validation; prints MISSING for anything not written.
import { pw, AxeBuilder, serve, OUTDIR, canonical } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const srv = await serve();
const engine = process.argv[2] || 'chromium';
const browser = await pw[engine].launch();
const page = await (await browser.newContext({ viewport: { width: 1300, height: 1000 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(srv.url); await page.waitForTimeout(300);
const log = []; let missing = 0, body = 0, axeFails = 0;
process.on('exit', () => { if (!globalThis.__p) console.log(log.join('\n')); });
const xml = (id) => page.evaluate((id) => window.__qe.xml(id), id);
async function expectIn(id, needles) { const x = await xml(id); for (const n of needles) { const ok = n instanceof RegExp ? n.test(x) : x.includes(n); if (!ok) missing++; log.push(`${ok ? 'ok     ' : 'MISSING'} ${id}: ${n}`); } }
async function noBody(n) { if (await page.evaluate(() => document.activeElement === document.body)) { body++; log.push('BODY after ' + n); } }
async function insert(name) { await page.click('#insq'); await page.click(`.gallery [role=menuitem]:has-text("${name}")`); await page.waitForTimeout(150); }
async function lastEmpty() { await page.evaluate(() => { const ps = [...document.querySelectorAll('#page > p.blk')].filter((p) => !p.textContent.trim()); const p = ps[ps.length - 1]; p.focus(); const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); }); }
const openSec = (id) => page.evaluate((id) => { const d = document.getElementById(id); if (d) d.open = true; }, id);
async function setField(sel, v) { await page.fill(sel, String(v)); await page.press(sel, 'Tab'); await page.waitForTimeout(80); await noBody(sel); }

// ---------- slider: range key (mouse), decimals, step labels, vertical, reverse, starting value ----------
await page.click('#page [data-b="b3"]'); await insert('Choose a value on a slider');
await page.click('.obj [data-a="keymode"][data-v="range"]');
const sl = await page.locator('.obj .sl').boundingBox();
await page.mouse.click(sl.x + sl.width * 0.3, sl.y + 25); await page.mouse.click(sl.x + sl.width * 0.45, sl.y + 25); await noBody('range by mouse');
await page.selectOption('#f-bt', 'float'); await setField('#f-step', '0.5');
await page.check('#f-sl'); await page.selectOption('#f-or', 'vertical'); await page.check('#f-rev'); await setField('#f-start', '10');
await expectIn('d1', ['base-type="float"', 'step="0.5"', 'step-label="true"', 'orientation="vertical"', 'reverse="true"', '<qti-default-value><qti-value>10</qti-value>', /<qti-gte><qti-variable identifier="RESPONSE"\/><qti-base-value base-type="float">[\d.]+<\/qti-base-value><\/qti-gte><qti-lte>/]);
// bounds coupled (MINMAX-05) and never negative (ADR 0011)
await setField('#f-hi', '-5'); log.push('slider bounds after highest -5 (refused, stays 0–100): ' + await page.evaluate(() => { const o = Object.values(window.__qe.cur().objs).find((x) => x.type === 'slider'); return o.lower + '–' + o.upper; }));

// ---------- media: every attribute and data-qti-media-player-* ----------
await lastEmpty(); await insert('Listen or watch'); await page.click('#dlg-ok');
await page.check('#f-auto'); await setField('#f-minp', '1'); await setField('#f-maxp', '3'); await page.check('#f-loop');
await openSec('sec-look'); await setField('#f-ctl', 'play pause'); await setField('#f-pd', '1'); await setField('#f-pdu', '2'); await setField('#f-pc', '1'); await setField('#f-coords', '10,10,330,190');
await page.click('.obj:last-of-type [data-a="addtrack"]'); await page.selectOption('#tr-kind', 'captions'); await page.selectOption('#tr-file', 'media/birds-en.vtt'); await page.click('#dlg-ok');
await page.click('.obj:last-of-type [data-a="addtrack"]'); await page.selectOption('#tr-kind', 'descriptions'); await page.click('#dlg-ok');
await expectIn('d1', ['autostart="true"', 'min-plays="1"', 'max-plays="3"', 'loop="true"', 'coords="10,10,330,190"', 'data-qti-media-player-controls="play pause"', 'data-qti-media-player-pause-delay="1"', 'data-qti-media-player-pause-duration="2"', 'data-qti-media-player-pause-count="1"', '<track kind="captions" src="media/birds-en.vtt" srclang="en" default="true"/>', '<track kind="descriptions"', '<source src="media/birds.wav" type="audio/wav"/>']);
// MINMAX-04: at most never below at least
await setField('#f-maxp', '0'); await setField('#f-minp', '2'); await expectIn('d1', [/min-plays="2"(?![^>]*max-plays)/]);

// ---------- drawing + upload: another system scores, maximum points, other MIME types ----------
await page.click('#tab-d2'); await lastEmpty(); await insert('Draw on a picture'); await page.fill('#pk-alt', 'Floor plan of the school garden.'); await page.click('#dlg-ok');
await page.check('input[name=f-who][value=externalMachine]'); await setField('#f-max', '3');
await lastEmpty(); await insert('Upload a file'); await page.check('[data-ut="2"]'); await setField('#f-otype', 'text/csv application/zip');
await expectIn('d2', ['base-type="file"', 'external-scored="externalMachine"', 'normal-maximum="3"', '<img src="media/garden-plan.svg" alt="Floor plan of the school garden." width="480" height="320"/>', /type="image\/png image\/jpeg text\/csv application\/zip"|type="text\/csv application\/zip image\/png image\/jpeg"/]);
await expectIn('d2', [/^(?![\s\S]*<qti-response-processing>)/]); // externally scored: no RP for SCORE

// ---------- end attempt: counts as an attempt, nothing yet (no hint) ----------
await page.click('#tab-d3'); await page.evaluate(() => { const p = document.querySelector('#page [data-b="b9"]'); p.focus(); const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); });
await insert('Button that ends the attempt'); await page.fill('#ea-title', 'I give up'); await page.check('#ea-count'); await page.check('input[name=ea-does][value=none]'); await page.click('.pop [data-pa="done"]');
await expectIn('d3', ['title="I give up"', 'count-attempt="true"', 'adaptive="true"', 'base-type="boolean"']);
await expectIn('d3', [/^(?![\s\S]*identifier="HINT")/]); // no hint block when "nothing yet"
// a new PCI from the package (insert path)
await lastEmpty(); await insert('Custom interaction (PCI)'); await page.fill('#np-urn', 'urn:example:pci:likert'); await page.selectOption('#np-mod', 'modules/likert.js'); await page.click('#dlg-ok');
await page.fill('#f-pcr', 'agree'); await page.press('#f-pcr', 'Tab');
await expectIn('d3', ['custom-interaction-type-identifier="urn:example:pci:likert"', '<qti-interaction-module id="likert" primary-path="modules/likert.js"/>', '<qti-interaction-markup/>', '<qti-value>agree</qti-value>']);

// ---------- opened PCI: every editable part, then undo, then lossless check ----------
await page.keyboard.press('Control+o'); await page.click('#dlg-ok'); await page.waitForTimeout(200);
const sample = await page.evaluate(() => window.__qe.sample());
await page.click('#page .obj[aria-label^="Custom interaction (PCI)"]'); await page.waitForTimeout(100);
await setField('#p-module', 'shading2'); await openSec('sec-look'); await setField('#p-class', 'pci-wide pci-tall');
await openSec('sec-adv'); await setField('[data-mp="1"]', 'modules/lib/grid2.js'); await setField('[data-mf="1"]', 'modules/lib/grid-fallback.js'); await setField('#p-pconf', 'modules/resolution.js');
await page.click('#p-conv');
await page.click('#p-addset'); await page.fill('[data-dk="6"]', 'level'); await page.press('[data-dk="6"]', 'Tab'); await page.waitForTimeout(80); await setField('[data-dv="6"]', 'easy');
await page.click('[data-dd="2"]'); // remove data-shape
await openSec('sec-key'); await setField('#p-cr', '2'); await page.selectOption('#p-card', 'single');
await page.fill('#p-markup', '<div class="shading-grid"><p>Shade the slices.</p></div>'); await page.press('#p-markup', 'Tab'); await page.waitForTimeout(100);
await page.fill('#p-markup', '<div><p>unclosed'); await page.press('#p-markup', 'Tab'); await page.waitForTimeout(100);
log.push('malformed markup refused: ' + await page.evaluate(() => document.querySelector('#live').textContent));
const x4 = await xml();
for (const n of ['module="shading2"', 'class="pci-wide pci-tall"', 'primary-path="modules/lib/grid2.js" fallback-path="modules/lib/grid-fallback.js"', 'primary-configuration="modules/resolution.js"', 'secondary-configuration="modules/fallback_module_resolution.js"', 'data-level="easy"', '<qti-value>2</qti-value>', '<p>Shade the slices.</p>', 'ext:widget="slice-counter"', '<!-- Written by another tool;', '<qti-stylesheet href="styles/shading.css" type="text/css"/>', '<qti-template-variable template-identifier="PARTS"/>']) { const ok = x4.includes(n); if (!ok) missing++; log.push(`${ok ? 'ok     ' : 'MISSING'} d4: ${n}`); }
for (const n of ['data-shape=', 'fallback-configuration=']) { const ok = !x4.includes(n); if (!ok) missing++; log.push(`${ok ? 'ok     ' : 'STILL  '} d4 removed: ${n}`); }
writeFileSync(`${OUTDIR}/item-3c-extra-d4-${engine}.xml`, x4);
await page.evaluate(() => document.querySelector('#page .obj').focus()); await page.keyboard.press('Control+z'); await page.waitForTimeout(150); await noBody('undo in opened item');
log.push('undo of the last change: markup back = ' + (await xml()).includes('<p>Shade the slices.</p>') + ' (should be false only if the last change was markup)');
const r = await new AxeBuilder({ page }).include('#win').analyze(); if (r.violations.length) axeFails++; log.push('AXE opened PCI with all sections: ' + (r.violations.map((v) => v.id).join(', ') || 'clean'));
for (const id of ['d1', 'd2', 'd3']) writeFileSync(`${OUTDIR}/item-3c-extra-${id}-${engine}.xml`, await xml(id));
globalThis.__p = 1; console.log(log.join('\n'));
console.log(`\nMISSING ${missing} · BODY ${body} · axe states with violations ${axeFails} · errors ${errors.length} ${errors.join(' | ')}`);
await browser.close(); srv.close();
if (missing) process.exitCode = 1;
