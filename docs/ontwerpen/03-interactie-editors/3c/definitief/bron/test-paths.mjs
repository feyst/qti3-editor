// The six paths of brief-3c, keyboard only (no mouse, no programmatic focus), plus checks on rules and XML.
//   node test-paths.mjs [chromium|webkit]     Output: out/*.xml
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const ROOT = new URL('../../../../../../', import.meta.url);
const OUT = fileURLToPath(new URL('./out', import.meta.url)); mkdirSync(OUT, { recursive: true });
const require = createRequire(new URL('node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/', ROOT));
const pw = require('playwright');
const eng = process.argv[2] || 'chromium';
const b = await pw[eng].launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
p.setDefaultTimeout(4000);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto(new URL('../index.html', import.meta.url).href);
let fails = 0, body = 0, keys = 0;
const ok = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (extra ? '  — ' + extra : '')); };
const act = () => p.evaluate(() => { const a = document.activeElement; return !a || a === document.body ? 'BODY' : (a.id || a.tagName); });
// The final design updates the page in place (ADR 0032), so 'blips' must stay 0: the focus never leaves.
let blips = 0;
const K = async (...ks) => { for (const k of ks) { const edge = await p.evaluate(() => { const f = [...document.querySelectorAll('button, input, select, textarea, [tabindex="0"], [contenteditable="true"]')].filter(e => e.offsetParent); return document.activeElement === f[0] || document.activeElement === f[f.length - 1]; }); await p.keyboard.press(k); keys++; if ((await act()) === 'BODY') { await p.waitForTimeout(40); if ((await act()) === 'BODY') { if (/Tab$/.test(k) && edge) wraps++; else { body++; console.log('  !!BODY after ' + k + ' from ' + prev); } } else blips++; } prev = await act(); } };
let prev = '', wraps = 0;   // Tab from the last button of the page leaves the page: that is the browser, not a lost focus
const rep = async (k, n) => { for (let i = 0; i < n; i++) await K(k); };
const T = s => p.keyboard.type(s);
const live = async () => { await p.waitForTimeout(90); return p.textContent('#live'); };
const tabTo = async (pred, back) => { for (let i = 0; i < 240; i++) { if (await p.evaluate(pred)) return; await K(back ? 'Shift+Tab' : 'Tab'); } throw new Error('tabTo failed: ' + pred); };
const toInsert = async n => { await tabTo(() => !!document.activeElement.closest('#toolbar'), true); for (let i = 0; i < 8 && (await act()) !== 'insq'; i++) await K('ArrowRight'); await K('Enter'); await rep('ArrowDown', n); await K('Enter'); };
const toBlock = async () => { await tabTo(() => document.activeElement.id === 'b3'); };   // forward: wraps round through the browser's own controls
const setField = async (id, v) => { await tabTo(new Function('return document.activeElement.id.indexOf("' + id + '") === 0')); await K('Control+a'); await T(String(v)); await K('Tab'); };
const M = (f, arg) => p.evaluate(new Function('arg', 'var M = window.__qe.M(), S = window.__qe.S, o = M.objs[S.sel]; return (' + f + ')(M, S, o, arg);'), arg);
const xml = () => p.evaluate(() => window.__qe.xml());
const done = () => p.evaluate(() => [...document.querySelectorAll('#path li.done')].map(l => l.dataset.s).join(','));
try {
  ok('one role=status', await p.evaluate(() => document.querySelectorAll('[role="status"], [aria-live]').length) === 1);
  // ---- 1 slider 0–100, step 5, correct value
  await toInsert(0); ok('slider: focus on the prompt', /^pr-/.test(await act()));
  await T('How many percent of the light does a leaf take in?'); await K('Enter'); ok('Enter in the prompt goes to the slider', /^tr-/.test(await act()), await act());
  await setField('s-st-', 5); ok('step 5 in the sentence', await M('function (M, S, o) { return o.step === 5 && o.lo === 0 && o.hi === 100; }'));
  await tabTo(() => /^tr-/.test(document.activeElement.id), true); await K('Home'); await rep('ArrowRight', 7); await rep('PageUp', 1);
  ok('arrows and Page Up set the correct value on the slider (0 + 7×5 + 10×5 = 85)', await M('function (M, S, o) { return o.correct === 85; }'), await live());
  await K('End', 'ArrowRight'); ok('the value stops at the highest end', await M('function (M, S, o) { return o.correct === 100; }'));
  await setField('s-co-', 83); ok('typed 83 snaps to the step (85)', await M('function (M, S, o) { return o.correct === 85; }'), await live());
  await setField('s-lo-', 200); ok('lowest above highest: the other end moves along (MINMAX-05)', await M('function (M, S, o) { return o.lo === 200 && o.hi === 200; }'), await live());
  await K('Control+z'); ok('undo', await M('function (M, S, o) { return o.lo === 0 && o.hi === 100; }'));
  ok('negative end is not accepted', await p.getAttribute('[id^="s-lo-"]', 'min') === '0');
  let x1 = await xml(); ok('XML: bounds, step, correct value', /<qti-slider-interaction response-identifier="RESPONSE" lower-bound="0" upper-bound="100" step="5">/.test(x1) && /<qti-correct-response><qti-value>85<\/qti-value>/.test(x1));
  ok('XML: one question named RESPONSE with an exact key uses the match_correct template (ADR 0029)', /<qti-response-processing template="[^"]*match_correct.xml"\/>/.test(x1) && !/MAXSCORE/.test(x1));
  writeFileSync(OUT + '/slider-' + eng + '.xml', x1);
  await K('Control+Shift+F2'); await K('End'); await tabTo(() => /^tc-/.test(document.activeElement.id)); await K('Enter'); const r1 = await p.textContent('.tryres');
  await tabTo(() => /^tf-/.test(document.activeElement.id)); await K('Enter'); ok('Try it: wrong then filled in', /Score 0 of 1/.test(r1) && /Score 1 of 1/.test(await p.textContent('.tryres')), r1);
  await K('Escape'); ok('Esc: back to editing, focus on the question', /^obj-/.test(await act()));
  // range
  await K('Enter'); await tabTo(() => /^s-ct-/.test(document.activeElement.id)); await p.keyboard.press('ArrowDown'); await K('Tab');
  ok('a range counts: from 80 to 90', await M('function (M, S, o) { return o.counts === "range" && o.from === 80 && o.to === 90; }'), await live());
  ok('Tab from a changed field of the sentence goes to the next control, not to the question', !/^obj-/.test(await act()) && (await act()) !== 'BODY', await act());
  x1 = await xml(); ok('XML: range as a rule with gte and lte in the base-type of the answer', /<qti-and><qti-gte><qti-variable identifier="RESPONSE"\/><qti-base-value base-type="integer">80<\/qti-base-value><\/qti-gte><qti-lte><qti-variable identifier="RESPONSE"\/><qti-base-value base-type="integer">90<\/qti-base-value><\/qti-lte><\/qti-and>/.test(x1));
  ok('XML: standard form: SCORE set to 0 first, default 0, normal-maximum, MAXSCORE (ADR 0029)', /<qti-response-processing>\s*<qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</.test(x1) && /identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"><qti-default-value><qti-value>0</.test(x1) && /identifier="MAXSCORE"[^>]*><qti-default-value><qti-value>1</.test(x1) && !/template=/.test(x1));
  ok('the sentence has at most six fields', await p.evaluate(() => [...document.querySelectorAll('.sentence')].every(s => s.querySelectorAll('.sf').length <= 6)));
  await tabTo(() => /^rf-/.test(document.activeElement.id), true); await K('ArrowLeft'); ok('the range has two ends on the slider: arrow left on the first makes it 75', await M('function (M, S, o) { return o.from === 75 && o.to === 90; }'), await live());
  await K('Tab'); ok('Tab goes to the other end', /^rt-/.test(await act()), await act()); await K('ArrowRight'); await K('End', 'ArrowLeft', 'ArrowLeft');
  ok('the correct value stays inside: the answer shown is the key', await M('function (M, S, o) { return o.to === 90 && o.correct === 85; }') && /<qti-correct-response><qti-value>85</.test(await xml()), await live());
  await K('Shift+Tab', 'ArrowRight');
  writeFileSync(OUT + '/range-' + eng + '.xml', await xml());
  console.log('  paths: ' + await done());

  // ---- 2 audio, max 2 plays, subtitles
  await toBlock(); await toInsert(1); ok('media dialog: focus on the chosen file', await p.evaluate(() => document.activeElement.type === 'radio' && document.activeElement.checked));
  await K('Enter'); await T('Listen to the explanation.');
  await tabTo(() => /^add-/.test(document.activeElement.id)); await K('Enter'); ok('subtitle dialog proposes the file that belongs to the recording', await p.evaluate(() => document.querySelector('input[name="tf"]:checked').value === 'media/welcome.en.vtt'));
  await K('Enter'); ok('track added, focus on its name, shown by default', /^lab-/.test(await act()) && await M('function (M, S, o) { return o.tracks.length === 1 && o.tracks[0].def && o.tracks[0].label === "English" && o.sources.length === 2; }'), await live());
  await tabTo(() => /^s-lim-/.test(document.activeElement.id)); await p.keyboard.press('ArrowDown'); await K('Tab');
  ok('at most 2 plays', await M('function (M, S, o) { return o.maxPlays === 2; }'));
  await setField('s-min-', 3); ok('minimum above maximum: the maximum goes up (MINMAX-04)', await M('function (M, S, o) { return o.minPlays === 3 && o.maxPlays === 3; }'), await live());
  await K('Control+z');
  let x2 = await xml(); ok('XML: autostart always, max-plays, sources and track', /<qti-media-interaction response-identifier="RESPONSE_2" autostart="false" max-plays="2">/.test(x2) && /<source src="media\/welcome.mp3" type="audio\/mpeg"\/>/.test(x2) && /<track kind="subtitles" src="media\/welcome.en.vtt" srclang="en" label="English" default="default"\/>/.test(x2) && /identifier="RESPONSE_2" cardinality="single" base-type="integer"/.test(x2));
  await K('Control+Shift+F2'); await K('Enter', 'Enter', 'Enter'); ok('Try it: the third play is refused', /that is the limit/.test(await p.textContent('.tryres')) && /Played 2 of 2/.test(await p.textContent('.tryline')));
  await K('Escape'); console.log('  paths: ' + await done());

  // ---- 3 drawing on a floor plan, scored by a person
  await toBlock(); await toInsert(2); await tabTo(() => document.activeElement.id === 'dlg-ok'); await K('Enter');
  ok('drawing: no picture without a description', await p.evaluate(() => !document.getElementById('scrim').hidden && document.getElementById('df-alt').getAttribute('aria-invalid') === 'true'));
  await T('Floor plan of a flat with five rooms.'); await tabTo(() => document.activeElement.id === 'dlg-ok'); await K('Enter');
  await T('Draw where you would put three plants.');
  ok('scored by a person by default; SCORE of its own because the slider is scored by a rule', await M('function (M, S, o) { return o.scored === "human"; }') && /SCORE_RESPONSE_3/.test(await p.textContent('#sen-' + await p.evaluate(() => window.__qe.S.sel))));
  ok('AUTH-12 note: no instructions for the scorer', await p.evaluate(() => window.__qe.problems().some(x => x.rule === 'AUTH-12' && x.sev === 'n')));
  await tabTo(() => /^rub-/.test(document.activeElement.id)); await K('Enter'); ok('scorer instructions: focus in the new block', /^rb-/.test(await act())); await T('One point for each plant next to a window.');
  ok('AUTH-12 gone', !(await p.evaluate(() => window.__qe.problems().some(x => x.rule === 'AUTH-12'))));
  let x3 = await xml(); ok('XML: own outcome with external-scored and the rubric for the scorer', /<qti-outcome-declaration identifier="SCORE_RESPONSE_3" cardinality="single" base-type="float" external-scored="human" normal-maximum="1"\/>/.test(x3) && /<qti-rubric-block use="scoring" view="scorer">/.test(x3) && /<qti-drawing-interaction response-identifier="RESPONSE_3">/.test(x3) && /base-type="file"/.test(x3));
  console.log('  paths: ' + await done());

  // ---- 4 upload of a PDF
  await toBlock(); await toInsert(3); await T('Hand in your lab report.');
  await tabTo(() => /^add-/.test(document.activeElement.id)); await K('Enter'); ok('file type menu opens on the first type', /PDF document/.test(await p.evaluate(() => document.activeElement.textContent)));
  await K('Enter'); ok('PDF listed; focus back on Add a file type', /^add-/.test(await act()) && await M('function (M, S, o) { return o.types.length === 1 && o.types[0].mime === "application/pdf"; }'), await live());
  await K('Enter'); ok('a listed type cannot be added twice', await p.evaluate(() => document.activeElement.getAttribute('aria-disabled') === 'true')); await K('Escape');
  let x4 = await xml(); ok('XML: type attribute', /<qti-upload-interaction response-identifier="RESPONSE_4" type="application\/pdf">/.test(x4));
  await K('Control+Shift+F2'); await K('Tab', 'Enter'); await tabTo(() => /^tc-/.test(document.activeElement.id)); await K('Enter'); ok('Try it: a PNG is not a listed type', /not one of the listed types/.test(await p.textContent('.tryres')), await p.textContent('.tryres'));
  await K('Escape'); console.log('  paths: ' + await done());

  // ---- 5 "Show hint" in an adaptive item: one step, in the line of text
  await toBlock(); await T('Stuck on the floor plan?'); await toInsert(4); ok('button: focus on its text in the sentence', /^s-ti-/.test(await act()));
  const said = await live();
  ok('one step: the item is adaptive, the feedback block is there, and the message says what it means for the other questions', await M('function (M) { return M.adaptive && M.blocks.some(function (b) { return b.k === "fb"; }); }') && /now adaptive/.test(said) && /other questions/.test(said) && /Ctrl\+Z/.test(said), said);
  ok('the button stands inside the paragraph', await p.evaluate(() => !!document.querySelector('#b3 .eachip') && /Stuck on the floor plan\?/.test(document.getElementById('b3').textContent)));
  await K('Control+z'); ok('Ctrl+Z takes all of it back: no button, no feedback, not adaptive', await p.evaluate(() => { const m = window.__qe.M(); return !m.adaptive && !m.blocks.some(b => b.k === 'fb') && !/data-ea/.test(m.blocks.find(b => b.id === 'b3').html) && !document.querySelector('.eachip'); }), await act());
  await toInsert(4); await tabTo(() => /^ad-/.test(document.activeElement.id)); ok('the tick "students can answer again" is on', await p.evaluate(() => document.activeElement.checked));
  await K('Space'); ok('tick off: not adaptive, warned, focus stays on the tick', await M('function (M) { return !M.adaptive; }') && /^ad-/.test(await act()) && await p.evaluate(() => window.__qe.problems().some(x => /only one attempt/.test(x.text))), await live());
  await K('Space'); ok('tick on again', await M('function (M) { return M.adaptive; }'));
  await tabTo(() => /^s-cn-/.test(document.activeElement.id), true); await p.keyboard.press('ArrowDown'); ok('choosing in a list keeps the focus on the list', /^s-cn-/.test(await act()), await act()); await p.keyboard.press('ArrowUp');
  await tabTo(() => /^goh-/.test(document.activeElement.id)); await K('Enter'); ok('Go to the hint: focus in the feedback block', /^fb-/.test(await act()), await act()); await T('Think of where the windows are.');
  let x5 = await xml(); ok('XML: adaptive item, button inline in the paragraph, feedback block', /adaptive="true"/.test(x5) && /<p>Stuck on the floor plan\?\s+<qti-end-attempt-interaction response-identifier="HINTREQUEST_5" title="Show hint" count-attempt="false"\/><\/p>/.test(x5) && /<qti-feedback-block identifier="HINT_HINTREQUEST_5" outcome-identifier="FEEDBACK" show-hide="show">/.test(x5), (x5.match(/<p>[^\n]*<qti-end[^>]*>/) || [''])[0]);
  ok('XML: adaptive-safe form (ADR 0029 §2a): SCORE from 0 and the rules first, then the hint added to FEEDBACK, last completionStatus when no hint was asked', /<qti-response-processing>\s*<qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0<[\s\S]*<qti-gte>[\s\S]*<qti-response-if><qti-variable identifier="HINTREQUEST_5"\/><qti-set-outcome-value identifier="FEEDBACK"><qti-multiple><qti-variable identifier="FEEDBACK"\/><qti-base-value base-type="identifier">HINT_HINTREQUEST_5<\/qti-base-value><\/qti-multiple>[\s\S]*<qti-response-if><qti-or><qti-is-null><qti-variable identifier="HINTREQUEST_5"\/><\/qti-is-null><qti-not><qti-variable identifier="HINTREQUEST_5"\/><\/qti-not><\/qti-or><qti-set-outcome-value identifier="completionStatus"><qti-base-value base-type="identifier">completed</.test(x5) && /identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/.test(x5) && !/identifier="completionStatus" cardinality/.test(x5));
  writeFileSync(OUT + '/paths-' + eng + '.xml', x5);
  await tabTo(() => /^obj-/.test(document.activeElement.id) && document.activeElement.classList.contains('eachip'), true); ok('the button in the text is one Tab stop with the facts in its name', /shows a hint, does not count as an attempt/.test(await p.evaluate(() => document.activeElement.getAttribute('aria-label'))));
  await K('Control+Shift+F2'); await K('Enter'); ok('Try it: the hint shows, the score is not touched, the item is not finished', /Think of where the windows are/.test(await p.textContent('.inpop')) && /stays shown/.test(await p.textContent('.tryres')) && /not finished/.test(await p.textContent('.tryres')));
  await K('Tab', 'Enter'); ok('Try it: an ordinary hand-in finishes the item', /completionStatus = completed/.test(await p.textContent('.tryres')), await p.textContent('.tryres'));
  await K('Escape'); ok('Esc: back on the button in the text', await p.evaluate(() => document.activeElement.classList.contains('eachip')));
  console.log('  paths: ' + await done());

  // ---- 6 open a PCI, change a setting, save without loss
  await tabTo(() => document.activeElement.id === 'open-pci', true); await K('Enter'); const opened = await live(); ok('opened: focus on the custom question; the round trip was checked first', (await act()) === 'obj-pci1' && /writes this file back unchanged/.test(opened) && /Checked on opening/.test(await p.textContent('#rt-pci1')), opened);
  ok('module files: where each one is', /eve · in the package/.test((await p.textContent('.pcicard')).replace(/\s+/g, ' ')) && /fallback from the internet/.test(await p.textContent('.pcicard')));
  ok('the markup is shown but not run', await p.evaluate(() => { const b = document.querySelector('.inertbox'); return b.hasAttribute('inert') && /Click a square to shade it/.test(b.textContent) && !b.querySelector('script, [id], [onclick]'); }));
  ok('opened file is shown unchanged in XML', (await xml()) === await p.evaluate(() => window.__qe.source));
  await K('Enter'); ok('prompt of the PCI is shown', /Shade the part/.test(await p.textContent('#pr-pci1')));
  await tabTo(() => document.activeElement.id === 'lab-data-selected_color'); await K('Control+a'); await T('blue'); await K('Enter');
  ok('setting changed; Enter goes to the next row', /^dn-data-unselected_color/.test(await act()), await act());
  ok('the changed row says what it was', /was green/.test(await p.textContent('#dh-data-selected_color')));
  await K('Control+s'); const sum = await p.textContent('#sv-sum');
  ok('Save first shows the difference with the opened file', /^1 line changes; the other \d+ lines stay exactly as they were/.test(sum) && /data-selected_color: “green” → “blue”/.test(await p.textContent('#sv-list')) && (await act()) === 'dlg-ok', sum);
  await K('Enter'); const saved = await live();
  ok('focus is back where it was after saving', /^dn-data-unselected_color/.test(await act()), await act());
  ok('Save reports exactly one change', /1 change \(data-selected_color: “green” → “blue”\)/.test(saved), saved);
  const x6 = await xml(); writeFileSync(OUT + '/pci-' + eng + '.xml', x6);
  ok('comments, markup, modules, variables and the declaration are still there', /<!-- each square is five dollars -->/.test(x6) && /data-vendor-note="keep me"><!-- the module draws here --><p class="hint">/.test(x6) && /fallback-path="https:\/\/example.org\/lib\/raphael.js"/.test(x6) && /<qti-template-variable template-identifier="PRICE"\/>/.test(x6) && /<qti-value>9<\/qti-value>/.test(x6) && /^<\?xml version="1.0" encoding="UTF-8"\?>/.test(x6));
  ok('byte for byte: the saved text is the opened text with only that value replaced (its own quotes kept)', x6 === (await p.evaluate(() => window.__qe.source)).replace("data-selected_color='green'", "data-selected_color='blue'"));
  ok('only that attribute differs (tree compare)', await p.evaluate(() => { const a = new DOMParser().parseFromString(window.__qe.source, 'application/xml'), c = new DOMParser().parseFromString(window.__qe.xml(), 'application/xml'); const pa = a.getElementsByTagName('qti-portable-custom-interaction')[0], pc = c.getElementsByTagName('qti-portable-custom-interaction')[0]; pc.setAttribute('data-selected_color', 'green'); return a.documentElement.isEqualNode(c.documentElement) && [...pa.attributes].map(x => x.name).join() === [...pc.attributes].map(x => x.name).join(); }));
  // modules, fallback configuration, variables
  await p.evaluate(() => { window.__qe.S.open.more = true; }); await K('Escape', 'Enter');
  await tabTo(() => document.activeElement.id === 'f-sec'); await T('modules/fallback_module_resolution.js'); await K('Enter');
  ok('Fallback configuration is written as secondary-configuration (ADR 0010)', /<qti-interaction-modules secondary-configuration="modules\/fallback_module_resolution.js">/.test(await xml()));
  await tabTo(() => document.activeElement.id === 'f-tv-PRICE'); await K('Space'); ok('template variable no longer passed', !/qti-template-variable/.test(await xml()), await live());
  await K('Space'); ok('and passed again, before the context variable', /<qti-template-variable template-identifier="PRICE"\/>\s*<qti-context-variable identifier="QTI_CONTEXT"\/>/.test(await xml()));
  await tabTo(() => document.activeElement.id === 'f-markup', true); await K('Control+a'); await T('<div class="x">'); await K('Tab');
  ok('markup that is not well-formed is refused; the last valid version stays', /not well-formed/.test(await live()) && /data-vendor-note="keep me"/.test(await xml()));
  writeFileSync(OUT + '/pci2-' + eng + '.xml', await xml());
  await K('Control+Shift+F2'); ok('Try it shows what the module receives', /"selected_color": "blue"/.test(await p.textContent('.rawxml'))); await K('Escape');
  ok('all six paths and Try it ticked', (await done()) === 'p1,p2,p3,p4,p5,p6,try', await done());
} catch (e) { fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await p.screenshot({ path: OUT + '/fail-' + eng + '.png' }); }
console.log(eng, fails ? fails + ' FAILED' : 'all ok', '· keys', keys, '· body focus', body, '(left and came back:', blips + ')', '· errors', JSON.stringify(errs));
await b.close();
process.exit(fails || body || blips ? 1 : 0);
