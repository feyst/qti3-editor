// Walks the six paths of brief-3c through the real UI (mouse + keyboard), in Chromium or WebKit.
// Usage: node paths.mjs chromium|webkit   (screenshots and XML go to $OUT, default <tmpdir>/qti3-3c-variant-b)
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import os from 'os';
import fs from 'fs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../../..');
const { chromium, webkit } = await import(pathToFileURL(path.join(ROOT, 'node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const D = (process.env.OUT || path.join(os.tmpdir(), 'qti3-3c-variant-b')) + '/'; fs.mkdirSync(D, { recursive: true });
const URL = pathToFileURL(path.resolve(HERE, '../index.html')).href;
const engName = process.argv[2] || 'chromium';
const b = await (engName === 'webkit' ? webkit : chromium).launch();
const p = await b.newPage({ viewport: { width: 1300, height: 1000 } });
const errs = []; p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL);
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const act = () => p.evaluate(() => { const a = document.activeElement; return a === document.body ? 'BODY' : (a.id || a.className || a.tagName); });
const focusOk = async (step) => { const t = await act(); ok(t !== 'BODY', `focus not on body after: ${step} (${t})`); };
const live = () => p.evaluate(() => document.querySelector('#sb-msg').textContent);
const st = (fn, a) => p.evaluate(fn, a);
async function tabTo(sel, back = false, max = 80) { for (let i = 0; i < max; i++) { if (await p.evaluate((s) => document.activeElement && document.activeElement.matches(s), sel)) return true; await p.keyboard.press(back ? 'Shift+Tab' : 'Tab'); } return false; }
async function gallery(type) { await p.locator('#insq').focus(); await p.keyboard.press('Enter'); for (let i = 0; i < 8; i++) { if (await p.evaluate((t) => document.activeElement.dataset.v === t, type)) break; await p.keyboard.press('ArrowDown'); } await p.keyboard.press('Enter'); }
const xml = (i) => p.evaluate((i) => docXML(S.docs[i]), i);
ok(await st(() => S.docs[2].roundTrip), 'imported PCI item: parse + serialize gives exactly the same text');

// ===== Path 1: slider 0–100 step 5 with a correct value (keyboard only) =====
await p.click('#page p[data-bi="2"]');
await gallery('slider');
ok(await p.evaluate(() => document.activeElement.id === 'pp-hi'), 'P1 after insert the focus is on “to” in Properties');
await p.keyboard.press('Control+a'); await p.keyboard.type('100'); await p.keyboard.press('Tab');
await tabTo('#pp-step'); await p.keyboard.press('Control+a'); await p.keyboard.type('5'); await p.keyboard.press('Tab');
await tabTo('#pp-lo', true); await p.keyboard.press('Control+a'); await p.keyboard.type('-10'); await p.keyboard.press('Tab');
ok((await live()).includes('ADR 0011') && await st(() => objs(S.docs[0])[0].lo) === 0, 'P1 a negative lower bound is refused with the reason (ADR 0011)');
let o = await st(() => { const o = objs(S.docs[0])[0]; return { lo: o.lo, hi: o.hi, step: o.step }; });
ok(o.lo === 0 && o.hi === 100 && o.step === 5, `P1 range 0–100, step 5 (${JSON.stringify(o)})`);
await p.locator('.obj[data-obj]').first().focus(); await p.keyboard.press('Enter');
ok(await p.evaluate(() => document.activeElement.matches('.sl-thumb')), 'P1 Enter on the object puts the focus on the slider');
await p.keyboard.press('Home'); for (let i = 0; i < 13; i++) await p.keyboard.press('ArrowRight');
await p.keyboard.press('Control+Enter');
o = await st(() => objs(S.docs[0])[0].key); ok(o === 65, `P1 Ctrl+Enter on the slider sets the correct value (${o})`);
await focusOk('mark slider correct');
await p.locator('#pp-tol').focus(); await p.keyboard.press('Control+a'); await p.keyboard.type('5'); await p.keyboard.press('Tab');
let x = await xml(0); ok(x.includes('<qti-value>65</qti-value>') && x.includes('step="5"') && x.includes('<qti-base-value base-type="integer">60</qti-base-value>'), 'P1 XML: correct response 65, step 5, accepts 60–70');
await p.locator('.obj[data-obj]').first().focus(); await p.keyboard.press('Control+Shift+F2');
ok(await p.evaluate(() => document.activeElement.matches('.sl-thumb')), 'TRY slider: focus on the student slider');
await p.keyboard.press('End'); await p.click('#try-check'); let r = await p.textContent('#try-res'); ok(r.includes('Score 0 of 1'), `TRY slider 100: ${r}`);
await p.click('#try-fill'); r = await p.textContent('#try-res'); ok(r.includes('Score 1 of 1'), `TRY slider fill: ${r}`);
await p.click('#try-back'); await focusOk('slider back to editing');
await p.screenshot({ path: D + `${engName}-p1.png` });

// ===== Path 2: audio, at most 2 plays, captions =====
await gallery('media');
await p.click('.media button[data-i="0"]'); await p.click('#dlg-ok');
ok(await p.evaluate(() => document.activeElement.closest('#pp-plays') != null), 'P2 after insert the focus is on “Students may play it”');
await p.keyboard.press('ArrowRight');
o = await st(() => objs(S.docs[0]).find((o) => o.type === 'media').maxPlays); ok(o === 2, `P2 “At most…” gives max-plays 2 (${o})`);
await p.click('#pp-addtrack'); await p.click('#dlg-ok');
o = await st(() => objs(S.docs[0]).find((o) => o.type === 'media').tracks); ok(o.length === 1 && o[0].label === 'English' && o[0].kind === 'captions', `P2 captions track added (${JSON.stringify(o)})`);
ok(await p.evaluate(() => document.activeElement.id === 'pp-addtrack'), 'P2 focus back on Add captions');
x = await xml(0); ok(/max-plays="2"/.test(x) && /autostart="false"/.test(x) && /<track kind="captions"[^>]*label="English"/.test(x), 'P2 XML: max-plays 2, autostart written, track with label');
const mid = await st(() => objs(S.docs[0]).find((o) => o.type === 'media').id);
await p.click(`.obj[data-obj="${mid}"] [data-try]`); await p.click('#try-play'); await p.click('#try-play');
ok(await p.isDisabled('#try-play'), 'TRY audio: after 2 plays the play button is off'); r = await p.textContent('#try-res'); ok(r.includes('Played 2 of 2'), `TRY audio: ${r}`);
await focusOk('no plays left'); await p.click('#try-back');

// ===== Path 3: drawing on a floor plan, scored by a person =====
await gallery('drawing');
await p.click('.media button[data-k="floorplan"]'); await p.click('#dlg-ok');
ok(await p.getAttribute('#dlg-alt', 'aria-invalid') === 'true', 'P3 insert without a description is refused (ALT-01)');
await p.fill('#dlg-alt', 'Floor plan of a flat with a kitchen, living room, bedroom and bathroom'); await p.click('#dlg-ok');
ok(await p.evaluate(() => document.activeElement.id === 'pp-instr'), 'P3 focus on “For the scorer”');
ok(await p.evaluate(() => [...document.querySelectorAll('#problems li')].some((li) => /Note/.test(li.textContent) && /no instructions for the scorer/.test(li.textContent) && /AUTH-12/.test(li.textContent))), 'P3 no scorer instructions yet: a Note (AUTH-12), not a warning');
await p.keyboard.type('2 points: one line from the front door to the kitchen through doorways.'); await p.keyboard.press('Tab');
o = await st(() => { const o = objs(S.docs[0]).find((o) => o.type === 'drawing'); return { who: o.score.who, pts: o.score.points }; });
ok(o.who === 'person' && o.pts === 2, `P3 scored by a person, 2 points by default (${JSON.stringify(o)})`);
ok(await p.evaluate(() => document.querySelector('#pp-who [data-v="auto"]').getAttribute('aria-disabled') === 'true'), 'P3 “Automatically” is off for a drawing, with a reason');
x = await xml(0); ok(/external-scored="human" normal-maximum="2"/.test(x) && x.includes('<qti-rubric-block use="scoring" view="scorer">') && x.includes('base-type="file"'), 'P3 XML: own outcome external-scored human, rubric block for the scorer, file response');
const did = await st(() => objs(S.docs[0]).find((o) => o.type === 'drawing').id);
await p.click(`.obj[data-obj="${did}"] [data-try]`); const sv = await p.locator('#drawsvg').boundingBox();
await p.mouse.move(sv.x + 30, sv.y + 220); await p.mouse.down(); await p.mouse.move(sv.x + 80, sv.y + 150, { steps: 5 }); await p.mouse.up();
r = await p.textContent('#try-res'); ok(r.includes('a person scores it'), `TRY drawing: ${r}`); await p.click('#try-back');
await p.screenshot({ path: D + `${engName}-p3.png` });

// ===== Path 4: upload of a PDF =====
await gallery('upload');
ok(await p.evaluate(() => document.activeElement.id === 'pp-t-0' && document.activeElement.checked), 'P4 focus on the file types, PDF ticked');
await tabTo('#pp-instr'); await p.keyboard.type('Use the report rubric in the course guide.'); await p.keyboard.press('Tab');
x = await xml(0); ok(x.includes('<qti-upload-interaction') && x.includes('type="application/pdf"'), 'P4 XML: type="application/pdf"');
const uid = await st(() => objs(S.docs[0]).find((o) => o.type === 'upload').id);
await p.click(`.obj[data-obj="${uid}"] [data-try]`); await p.click('[data-upf="essay.docx"]'); r = await p.textContent('#try-res'); ok(r.includes('not accepted'), `TRY upload docx: ${r}`);
await p.click('[data-upf="report.pdf"]'); r = await p.textContent('#try-res'); ok(r.includes('handed in'), `TRY upload pdf: ${r}`); await p.click('#try-back');
fs.writeFileSync(D + `${engName}-doc1.xml`, await xml(0));
await p.screenshot({ path: D + `${engName}-doc1.png`, fullPage: true });

// ===== Path 5: "Show hint" in an adaptive item (keyboard only) =====
await p.locator('#doctabs [data-doc="0"]').focus(); await p.keyboard.press('ArrowRight');
ok(await st(() => S.cur === 1), 'P5 doc tab with arrow keys');
await p.click('#page p[data-bi="2"]');
await gallery('ea');
ok(await p.evaluate(() => document.activeElement.id === 'ea-title'), 'P5 popover opens with the focus on the button text');
ok(await p.inputValue('#ea-title') === 'Show hint', 'P5 button text starts as “Show hint”');
await tabTo('#ea-hint'); await p.keyboard.type('It lies on the river Tagus, near the coast.');
ok(await st(() => S.docs[1].adaptive), 'P5 the item is adaptive (students can answer again)');
await p.keyboard.press('Escape');
ok(await p.evaluate(() => document.activeElement.classList.contains('eachip')), 'P5 Esc closes the popover and focuses the button in the text');
x = await xml(1);
ok(/adaptive="true"/.test(x) && /<qti-end-attempt-interaction response-identifier="HINTREQUEST" title="Show hint" count-attempt="false"\/>/.test(x) && x.includes('identifier="completionStatus"') && x.includes('<qti-feedback-block outcome-identifier="FEEDBACK" identifier="HINT"'), 'P5 XML: adaptive, end attempt, count-attempt false, hint feedback, completionStatus');
fs.writeFileSync(D + `${engName}-doc2.xml`, x);
await p.keyboard.press('Control+Shift+F2');
ok(await p.isVisible('#t-ea'), 'TRY end attempt opens the student view');
await p.click('#t-ea'); r = await p.textContent('#t-res'); ok(r.includes('still answer') && await p.isVisible('#t-hint'), `TRY hint: ${r}`);
await p.check('input[name="tq"][value="1"]'); await p.click('#t-submit'); r = await p.textContent('#t-res'); ok(r.includes('Score 1 of 1'), `TRY after hint: ${r}`);
await p.screenshot({ path: D + `${engName}-p5-try.png` });
await p.keyboard.press('Escape'); await focusOk('close try dialog');

// ===== Path 6: open an imported PCI, change a setting, save without loss (keyboard only) =====
await p.locator('#doctabs [data-doc="1"]').focus(); await p.keyboard.press('ArrowRight');
await tabTo('#page [data-pci]'); await p.keyboard.press('Enter');
ok(await p.isVisible('.pane'), 'P6 Enter on the custom question opens its panel');
await tabTo('#set-1'); ok(await p.evaluate(() => document.activeElement.dataset.attr === 'data-columns'), 'P6 the “Columns” setting is a field');
await p.keyboard.press('Control+a'); await p.keyboard.type('3'); await p.keyboard.press('Tab');
await focusOk('change setting');
ok((await p.textContent('#pane-sum')).includes('1 change'), 'P6 footer: 1 change since the last save');
await tabTo('#markup-edit'); await p.keyboard.press('Enter'); await p.keyboard.press('End'); await p.keyboard.type('<p>broken');
await tabTo('#markup-apply'); await p.keyboard.press('Enter');
ok((await p.textContent('#markup-err')).includes('Not applied'), 'P6 markup that is not well-formed is refused');
await p.keyboard.press('Escape'); ok(await p.isVisible('#markup-edit'), 'P6 Esc cancels markup editing');
await p.keyboard.press('Control+s');
ok(await p.isVisible('.diff'), 'P6 Ctrl+S shows what changes before saving');
const diff = await p.textContent('.diff'); ok(/data-columns="2"/.test(diff) && /data-columns="3"/.test(diff) && (diff.match(/^line /gm) || []).length === 1, `P6 exactly one line changes: ${diff.replace(/\n/g, ' | ').slice(0, 160)}…`);
await p.keyboard.press('Enter');
x = await xml(2); const orig = await st(() => PCI_XML);
const a = orig.split('\n'), bb = x.split('\n'); const dl = a.map((l, i) => l === bb[i] ? 0 : 1).reduce((s, v) => s + v, 0);
ok(a.length === bb.length && dl === 1 && x.includes('<!-- Imported from the 2025 maths bank.') && x.includes('legacy:grid'), `P6 saved file differs from the original in 1 line only; comment and old custom question kept (${dl})`);
fs.writeFileSync(D + `${engName}-doc3.xml`, x);
await p.screenshot({ path: D + `${engName}-p6.png` });
await p.keyboard.press('Escape');
ok(await p.evaluate(() => document.activeElement.matches('[data-pci]')), 'P6 Esc closes the panel and focuses the custom question');

const paths = await p.evaluate(() => [...document.querySelectorAll('#path li')].map((li) => li.dataset.s + ':' + li.classList.contains('done')));
ok(paths.every((v) => v.endsWith('true')), 'All paths ticked: ' + paths.join(' '));
console.log('errors:', errs); console.log(`${engName}: ${fails} failures`);
await b.close();
