// Demo content, rare options, the fallback-configuration case, mouse on the slider, and axe on every state.
//   node test-extra.mjs [chromium|webkit]     Output: out/*.xml, out/*.png
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const ROOT = new URL('../../../../../../', import.meta.url);
const OUT = fileURLToPath(new URL('./out', import.meta.url)); mkdirSync(OUT, { recursive: true });
const require = createRequire(new URL('node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/', ROOT));
const pw = require('playwright');
const axeSrc = readFileSync(new URL('node_modules/.pnpm/axe-core@4.14.1/node_modules/axe-core/axe.min.js', ROOT), 'utf8');
const eng = process.argv[2] || 'chromium';
const b = await pw[eng].launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
p.setDefaultTimeout(4000);
const errs = []; p.on('pageerror', e => { if (!/XMLHttpRequest cannot load file/.test(String(e))) errs.push(String(e)); });   // axe reads the style sheet over file://, which WebKit refuses
await p.goto(new URL('../index.html', import.meta.url).href);
await p.evaluate(axeSrc);
let fails = 0, axeBad = 0, axeN = 0;
const ok = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (extra ? '  — ' + extra : '')); };
const axe = async name => { axeN++; const r = await p.evaluate(async () => (await window.axe.run(document.getElementById('win'))).violations.map(v => v.impact + ' ' + v.id + ' x' + v.nodes.length + ': ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | '))); if (r.length) { axeBad++; console.log('axe  ' + name + '\n       ' + r.join('\n       ')); } };
const K = async (...ks) => { for (const k of ks) await p.keyboard.press(k); };
const live = async () => { await p.waitForTimeout(90); return p.textContent('#live'); };
const xml = () => p.evaluate(() => window.__qe.xml());
const ids = () => p.evaluate(() => { const m = window.__qe.M(), out = []; m.blocks.forEach(x => { if (x.k === 'obj') out.push({ id: x.id, type: m.objs[x.id].type }); else (x.html || '').replace(/data-ea="([^"]+)"/g, (a, id) => { out.push({ id, type: 'endattempt' }); }); }); return out; });
const shot = n => p.screenshot({ path: OUT + '/' + n + '-' + eng + '.png' });
try {
  await axe('start');
  await p.click('#insq'); await axe('gallery'); await K('Escape');
  await p.click('#fill-all');
  writeFileSync(OUT + '/fill-' + eng + '.xml', await xml());
  await shot('fill'); await axe('filled');
  const list = await ids(), by = t => list.find(o => o.type === t).id;
  ok('demo: six objects', list.length === 6, list.map(o => o.type).join(' '));
  const x0 = await xml();
  ok('XML: several externally scored questions each get their own outcome; SCORE stays for the rule', /identifier="SCORE_RESPONSE_3"[^>]*external-scored="human" normal-maximum="3"/.test(x0) && /identifier="SCORE_RESPONSE_4"[^>]*external-scored="human" normal-maximum="10"/.test(x0) && /identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"><qti-default-value>/.test(x0) && !/identifier="SCORE"[^>]*external-scored/.test(x0));
  ok('the hint button stands in the line of text, also in the XML', await p.evaluate(() => !!document.querySelector('p.blk .eachip')) && /<p>Stuck on the floor plan\? <qti-end-attempt-interaction [^>]*\/><\/p>/.test(x0));
  ok('every question says in its name who scores it', await p.evaluate(() => [...document.querySelectorAll('#page .obj[aria-roledescription]')].filter(e => !/outdated/.test(e.getAttribute('aria-roledescription'))).every(e => /scored|as an attempt/.test(e.getAttribute('aria-label')))));
  ok('XML: the outdated custom question is written back unchanged', x0.includes('<qti-custom-interaction response-identifier="LEGACY" xmlns:acme="http://example.org/acme" acme:mode="map" data-zoom="3"><acme:widget zoom="3"><acme:layer name="rivers"/></acme:widget></qti-custom-interaction>'));
  for (const o of list) { await p.focus('#obj-' + o.id); await p.evaluate(() => { const S = window.__qe.S; S.open.look = S.open.more = true; }); await K('Enter'); await axe('selected ' + o.type); await p.click('#pt-a'); await axe('accessibility ' + o.type); await p.click('#pt-p'); }
  await p.click('#showqn'); await p.focus('#obj-' + by('media')); await K('Enter'); await shot('media-props'); await axe('media with QTI names');
  // slider: mouse on the track; rare options
  await p.focus('#obj-' + by('slider')); await p.locator('#trk-' + by('slider')).scrollIntoViewIfNeeded(); const tr = await p.locator('#trk-' + by('slider')).boundingBox();
  await p.mouse.click(tr.x + tr.width * 0.5, tr.y + 17); ok('mouse on the slider sets the correct value (50)', await p.evaluate(id => window.__qe.M().objs[id].correct === 50, by('slider')), await live());
  ok('focus on the slider after the click', await p.evaluate(() => /^tr-/.test(document.activeElement.id)));
  ok('the range follows the correct value, so the key stays inside it', await p.evaluate(id => { const o = window.__qe.M().objs[id]; return o.from === 50 && o.to === 90; }, by('slider')));
  const rt = await p.locator('#rt-' + by('slider')).boundingBox(); await p.mouse.move(rt.x + rt.width / 2, rt.y + rt.height / 2); await p.mouse.down(); await p.mouse.move(tr.x + tr.width * 0.7, tr.y + 17, { steps: 4 }); await p.mouse.up();
  ok('dragging an end of the range on the slider (to 70)', await p.evaluate(id => { const o = window.__qe.M().objs[id]; return o.to === 70 && o.correct === 50; }, by('slider')), await live());
  await axe('slider with a range');
  await p.fill('#f-step', '2.5'); await K('Enter'); ok('a step with decimals makes the answer a number with decimals', await p.evaluate(id => window.__qe.M().objs[id].num === 'float', by('slider')), await live());
  await p.check('#f-rev'); await p.selectOption('#f-or', 'vertical'); await p.fill('#f-start', '20'); await K('Enter');
  let xs = await xml(); ok('XML: float, step, orientation, reverse, step-label, starting value', /base-type="float">\s*<qti-default-value><qti-value>20<\/qti-value>/.test(xs) && /step="2.5" step-label="true" orientation="vertical" reverse="true"/.test(xs));
  await shot('slider');
  // media: second track, default switches, video, loop, coords
  await p.focus('#obj-' + by('media')); await p.click('#add-' + by('media')); await p.selectOption('#tk', 'captions'); await p.click('#dlg-ok');
  ok('second text track; the first stays the default', await p.evaluate(id => { const o = window.__qe.M().objs[id]; return o.tracks.length === 2 && o.tracks[0].def && !o.tracks[1].def; }, by('media')));
  await K('Control+Enter'); ok('Ctrl+Enter in a track name: shown by default (one default at a time)', await p.evaluate(id => { const o = window.__qe.M().objs[id]; return !o.tracks[0].def && o.tracks[1].def; }, by('media')), await live());
  await K('Alt+Shift+ArrowUp'); ok('Alt+Shift+Up moves the track', await p.evaluate(id => window.__qe.M().objs[id].tracks[0].kind === 'captions', by('media')), await live());
  await K('Shift+F10'); await axe('row menu'); await K('Escape');
  await p.selectOption('#f-kind', 'video'); await p.check('#f-loop'); await p.fill('#f-coords', '10,10,200,120'); await K('Enter'); await p.fill('#f-coords', 'abc'); await K('Enter');
  ok('coords: wrong notation refused', (await p.getAttribute('#f-coords', 'aria-invalid')) === 'true' && await p.evaluate(id => window.__qe.M().objs[id].coords === '10,10,200,120', by('media')));
  await p.selectOption('#f-pc', 'false'); await p.fill('#f-pcount', '2'); await K('Enter'); await p.fill('#f-pdelay', '5'); await K('Enter'); await p.fill('#f-pdur', '30'); await K('Enter');
  ok('XML: the four data-qti-media-player-* settings', /data-qti-media-player-controls="false" data-qti-media-player-pause-count="2" data-qti-media-player-pause-delay="5" data-qti-media-player-pause-duration="30"/.test(await xml()));
  xs = await xml(); ok('XML: video with size, loop, coords, two tracks', /<qti-media-interaction [^>]*loop="true" coords="10,10,200,120" data-qti/.test(xs) && /<video width="320" height="180" controls="controls">/.test(xs) && (xs.match(/<track /g) || []).length === 2);
  // one externally scored question only: SCORE itself
  writeFileSync(OUT + '/media-' + eng + '.xml', await xml());
  await p.focus('#obj-' + by('slider')); await K('Delete'); const mv = await live();
  ok('the message says that the scores moved into SCORE and that the split is gone', /now goes into SCORE, the score of the item/.test(mv) && /split per question is gone/.test(mv), mv);
  xs = await xml(); ok('nothing automatic left: SCORE itself is scored from outside with the sum of the points; the rules never set it (ADR 0029 §5)', /<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" external-scored="human" normal-maximum="13"\/>/.test(xs) && /identifier="MAXSCORE"[^>]*><qti-default-value><qti-value>13</.test(xs) && !/SCORE_RESPONSE/.test(xs) && !/qti-set-outcome-value identifier="SCORE"/.test(xs) && /completionStatus/.test(xs));
  writeFileSync(OUT + '/two-external-' + eng + '.xml', xs);
  await p.keyboard.press('Control+z'); ok('Ctrl+Z puts the slider and the split back', /SCORE_RESPONSE_3/.test(await xml())); await p.focus('#obj-' + by('slider')); await K('Delete');
  await p.focus('#obj-' + by('upload')); await K('Enter'); await p.selectOption('#s-sc-' + by('upload'), 'none');
  ok('a choice that cannot be made is offered with its reason', await p.evaluate(id => document.querySelector('#s-sc-' + id + ' option[value="auto"]').disabled, by('upload')) && /cannot be checked by a rule/.test(await p.textContent('#pb-p')));
  xs = await xml(); ok('one scored question left: SCORE itself is externally scored', /<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" external-scored="human" normal-maximum="3"\/>/.test(xs) && !/SCORE_RESPONSE/.test(xs));
  await p.focus('#obj-' + by('drawing')); await K('Enter'); await p.selectOption('#s-sc-' + by('drawing'), 'externalMachine'); ok('scored by another system', /external-scored="externalMachine"/.test(await xml()), await live());
  await p.selectOption('#f-as', 'picture');
  writeFileSync(OUT + '/rare-' + eng + '.xml', await xml());
  await p.focus('#obj-' + by('endattempt')); await K('Enter'); await axe('hint button open'); await shot('hint'); await K('Escape');
  ok('Esc closes the fields of the button; focus on the button in the text', await p.evaluate(() => document.activeElement.classList.contains('eachip') && !document.querySelector('.inpop')));
  await p.focus('#obj-' + by('endattempt')); await K('Delete'); const gone = await live(); ok('the last hint button deleted: the item is no longer adaptive, and it says so', /no longer adaptive/.test(gone) && /adaptive="false"/.test(await xml()) && !/completionStatus|FEEDBACK/.test(await xml()), gone); await K('Control+z'); ok('Ctrl+Z: button, hint and adaptive are back', /adaptive="true"/.test(await xml()) && /qti-end-attempt-interaction/.test(await xml()));
  // try states
  for (const t of ['media', 'drawing', 'endattempt']) { await p.focus('#obj-' + by(t)); await K('Control+Shift+F2'); if (t === 'endattempt') await K('Enter'); await axe('try ' + t); if (t === 'endattempt') ok('Try it: the hint shows after the button', /Think of where the windows are/.test(await p.textContent('#pop-' + by(t))) && /does not count/.test(await p.textContent('.tryres'))); await K('Escape'); }
  // a new PCI from a module in the package
  await p.focus('#b3'); await p.click('#insq'); await p.click('#menu [data-i="5"]'); await axe('PCI dialog'); await p.click('#dlg-ok');
  const np = await p.evaluate(() => window.__qe.S.sel); await p.keyboard.type('How well do you know this?');
  ok('new PCI: Likert module with two settings', await p.locator('#rows-' + np + ' .row').count() === 2);
  await p.click('#add-' + np); await p.keyboard.type('Steps'); await K('Tab'); ok('setting name with a capital is refused', /starts with a small letter/.test(await live()), await live());
  await K('Control+a'); await p.keyboard.type('steps'); await K('Enter'); await p.keyboard.type('7'); await K('Enter');
  xs = await xml(); ok('XML: new PCI with module, type, settings as data-*, markup, prompt and declaration', /<qti-portable-custom-interaction response-identifier="RESPONSE_\d+" module="exampleLikertScale" custom-interaction-type-identifier="urn:fdc:example.com:202308:pci:likertScale" data-label-min="Very poorly" data-label-max="Very well" data-steps="7"><qti-prompt>How well do you know this\?<\/qti-prompt><qti-interaction-markup\/><\/qti-portable-custom-interaction>/.test(xs) && /cardinality="single" base-type="string"\/>/.test(xs), (xs.match(/<qti-portable[^\n]*/) || [''])[0].slice(0, 200));
  writeFileSync(OUT + '/newpci-' + eng + '.xml', xs);
  await axe('new PCI'); await K('Control+Shift+F2'); await axe('try PCI'); await K('Escape');
  // opened file with the Implementation Guide attribute (ADR 0010)
  await p.click('#open-pci'); await p.evaluate(() => { const d = window.__qe.M(); d.src = d.src.replace('<qti-interaction-modules>', '<qti-interaction-modules fallback-configuration="modules/fallback.js">'); });
  await K('Enter', 'Escape'); await p.evaluate(() => { window.__qe.S.open.more = true; }); await K('F8');
  ok('fallback-configuration: an error, F8 goes to the rename button', await p.evaluate(() => window.__qe.problems().some(x => x.sev === 'e' && /fallback-configuration/.test(x.text)) && document.activeElement.id === 'f-fbc'), await p.evaluate(() => document.activeElement.id));
  await axe('PCI with the offer'); await shot('pci');
  await K('Enter'); ok('the change is asked first (ADR 0010)', await p.evaluate(() => !document.getElementById('scrim').hidden && /This changes your file/.test(document.getElementById('scrim').textContent)) && /fallback-configuration=/.test(await xml())); await axe('confirm the change');
  await K('Escape'); ok('Cancel leaves the file as it is; focus back on the button', /fallback-configuration=/.test(await xml()) && await p.evaluate(() => document.activeElement.id === 'f-fbc'));
  await K('Enter'); await K('Enter'); xs = await xml(); ok('renamed to secondary-configuration, nothing else touched', /<qti-interaction-modules secondary-configuration="modules\/fallback.js">/.test(xs) && !/fallback-configuration/.test(xs) && /<!-- each square is five dollars -->/.test(xs), await live());
  ok('focus after the rename is on the field', await p.evaluate(() => document.activeElement.id === 'f-sec'));
  writeFileSync(OUT + '/pci-renamed-' + eng + '.xml', xs);
  await p.fill('#f-mp0', 'modules/lib/nope.js'); await K('Enter');
  ok('a module file that is not in the package: said at the field and an error in Problems', /not in the package/.test(await p.textContent('.modtab')) && await p.evaluate(() => window.__qe.problems().some(x => x.sev === 'e' && /nope.js, which is not in the package/.test(x.text))), await live());
  await K('Control+z'); await K('Control+s'); await axe('save dialog'); await shot('save'); ok('Save lists the change of the attribute name', /secondary-configuration="modules\/fallback.js" added/.test(await p.textContent('#sv-list')), await p.textContent('#sv-list')); await K('Escape');
  await p.click('.views button[data-view="xml"]'); await axe('XML view'); await p.click('.views button[data-view="page"]');
} catch (e) { fails++; console.log('FAILED', e.message.split('\n')[0]); await shot('fail-extra'); }
console.log(eng, fails ? fails + ' FAILED' : 'all ok', '· axe:', axeN, 'states,', axeBad, 'with violations · errors', JSON.stringify(errs));
await b.close();
process.exit(fails || axeBad ? 1 : 0);
