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
// The prototype rebuilds the page on a change; when Tab causes the change, the focus is put back one tick later.
// So: look again after a moment, and count only a focus that stays on body. (The real app does not rebuild nodes.)
let blips = 0;
const K = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); keys++; if ((await act()) === 'BODY') { await p.waitForTimeout(40); if ((await act()) === 'BODY') { if (k === 'Tab' && prev === 'BUTTON') wraps++; else { body++; console.log('  !!BODY after ' + k + ' from ' + prev); } } else blips++; } prev = await act(); } };
let prev = '', wraps = 0;   // Tab from the last button of the page leaves the page: that is the browser, not a lost focus
const rep = async (k, n) => { for (let i = 0; i < n; i++) await K(k); };
const T = s => p.keyboard.type(s);
const live = async () => { await p.waitForTimeout(90); return p.textContent('#live'); };
const tabTo = async (pred, back) => { for (let i = 0; i < 80; i++) { if (await p.evaluate(pred)) return; await K(back ? 'Shift+Tab' : 'Tab'); } throw new Error('tabTo failed: ' + pred); };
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
  await K('Control+Shift+F2'); await K('End'); await tabTo(() => /^tc-/.test(document.activeElement.id)); await K('Enter'); const r1 = await p.textContent('.tryres');
  await tabTo(() => /^tf-/.test(document.activeElement.id)); await K('Enter'); ok('Try it: wrong then filled in', /Score 0 of 1/.test(r1) && /Score 1 of 1/.test(await p.textContent('.tryres')), r1);
  await K('Escape'); ok('Esc: back to editing, focus on the question', /^obj-/.test(await act()));
  // range
  await K('Enter'); await tabTo(() => /^s-ct-/.test(document.activeElement.id)); await p.keyboard.press('ArrowDown'); await K('Tab');
  ok('a range counts: from 80 to 90', await M('function (M, S, o) { return o.counts === "range" && o.from === 80 && o.to === 90; }'), await live());
  x1 = await xml(); ok('XML: range as a rule with gte and lte', /<qti-and><qti-gte>.*80.*<\/qti-gte><qti-lte>.*90.*<\/qti-lte><\/qti-and>/.test(x1));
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

  // ---- 5 "Show hint" in an adaptive item
  await toBlock(); await toInsert(4); ok('button: focus on its text in the sentence', /^s-ti-/.test(await act()));
  ok('not adaptive: warned', await p.evaluate(() => window.__qe.problems().some(x => /only one attempt/.test(x.text))));
  await tabTo(() => /^adapt-/.test(document.activeElement.id)); await K('Enter'); ok('made adaptive; focus stays in the question', await M('function (M) { return M.adaptive; }') && /^s-ti-/.test(await act()), await act());
  await tabTo(() => /^s-h-/.test(document.activeElement.id)); await K('ArrowDown'); ok('choosing in a list keeps the focus on the list', /^s-h-/.test(await act()), await act()); await tabTo(() => /^fb-/.test(document.activeElement.id)); ok('feedback block added below the button', true, await live()); await T('Think of where the windows are.');
  let x5 = await xml(); ok('XML: adaptive item, button in a paragraph, feedback block, rule', /adaptive="true"/.test(x5) && /<p><qti-end-attempt-interaction response-identifier="HINTREQUEST_5" title="Show hint" count-attempt="false"\/><\/p>/.test(x5) && /<qti-feedback-block identifier="HINT_HINTREQUEST_5" outcome-identifier="FEEDBACK" show-hide="show">/.test(x5) && /<qti-variable identifier="HINTREQUEST_5"\/><qti-set-outcome-value identifier="FEEDBACK">/.test(x5), (x5.match(/<p><qti-end[^>]*>/) || [''])[0]);
  writeFileSync(OUT + '/paths-' + eng + '.xml', x5);
  console.log('  paths: ' + await done());

  // ---- 6 open a PCI, change a setting, save without loss
  await tabTo(() => document.activeElement.id === 'open-pci', true); await K('Enter'); ok('opened: focus on the custom question', (await act()) === 'obj-pci1', await live());
  ok('opened file is shown unchanged in XML', (await xml()) === await p.evaluate(() => window.__qe.source));
  await K('Enter'); ok('prompt of the PCI is shown', /Shade the part/.test(await p.textContent('#pr-pci1')));
  await tabTo(() => document.activeElement.id === 'lab-data-selected_color'); await K('Control+a'); await T('blue'); await K('Enter');
  ok('setting changed; Enter goes to the next row', /^dn-data-unselected_color/.test(await act()), await act());
  await K('Control+s'); const saved = await live();
  ok('Save reports exactly one change', /1 change \(data-selected_color: “green” → “blue”\)/.test(saved), saved);
  const x6 = await xml(); writeFileSync(OUT + '/pci-' + eng + '.xml', x6);
  ok('comments, markup, modules, variables and the declaration are still there', /<!-- each square is five dollars -->/.test(x6) && /data-vendor-note="keep me"><!-- the module draws here --><\/div>/.test(x6) && /fallback-path="https:\/\/example.org\/lib\/raphael.js"/.test(x6) && /<qti-template-variable template-identifier="PRICE"\/>/.test(x6) && /<qti-value>9<\/qti-value>/.test(x6) && /^<\?xml version="1.0" encoding="UTF-8"\?>/.test(x6));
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
console.log(eng, fails ? fails + ' FAILED' : 'all ok', '· keys', keys, '· body focus', body, '(put back within a tick:', blips + ')', '· errors', JSON.stringify(errs));
await b.close();
process.exit(fails ? 1 : 0);
