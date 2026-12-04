// Beyond the six paths: move, remove with its question, add a file before it is used, the label (every kind of line, a second
// language, a label in its own file, many questions at once), the large package, undo, the XML view, and axe on every state.
//   node test-extra.mjs [chromium|webkit]     Output: out/extra-<engine>/… and screenshots
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUT, axeSrc } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, live } = await open(eng);
await p.evaluate(() => { window.__qeNoDownload = true; });
await p.evaluate(axeSrc());
let axeBad = 0, axeN = 0;
const axe = async name => { axeN++; const r = await p.evaluate(async () => (await window.axe.run(document.getElementById('win'))).violations.map(v => v.impact + ' ' + v.id + ' x' + v.nodes.length + ': ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | '))); if (r.length) { axeBad++; console.log('axe  ' + name + '\n       ' + r.join('\n       ')); } };
const shot = n => p.locator('#win').screenshot({ path: path.join(OUT, 'shot-' + n + '-' + eng + '.png') });
const line = t => p.locator('.lname', { hasText: t }).first();
const probs = () => p.evaluate(() => window.__qe.problems().map(q => q.rule + ':' + q.type).sort().join(','));
const xml = f => p.evaluate(x => window.__qe.xml(x), f);
const manifest = () => p.evaluate(() => window.__qe.manifest());
const res = () => p.evaluate(() => window.__qe.resources());
const save = async name => { const files = await p.evaluate(() => window.__qe.exported()); for (const [f, x] of Object.entries(files)) { if (!x || !/^(imsmanifest\.xml|items\/|tests\/|stimuli\/)/.test(f)) continue; const to = path.join(OUT, name + '-' + eng, f); mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, x); } return files; };
try {
  await axe('start'); await shot('start');
  await p.click('#st-tides'); await p.click('#ar-adapted'); await p.click('#ar-kept'); await axe('arrival report'); await shot('arrival');
  await p.click('#ar-hide'); ok('the report can be put away and shown again', await p.evaluate(() => !!document.getElementById('ar-show')));

  // the label of the package
  await p.click('#lb-pkg'); await p.fill('#f-pkg-author', 'M. Jansen'); await K('Tab'); await p.selectOption('#f-pkg-schema', 'QTI Item Bank');
  await p.fill('#f-pkg-ident', '5 tides'); await K('Tab'); ok('an identifier that cannot be one is refused', /Start with a letter/.test(await live()));
  await p.fill('#f-pkg-ident', 'tides-unit5'); await K('Tab');
  let m = await manifest();
  ok('package label: author as a vCard under lifeCycle, the kind of package in schema', /<schema>QTI Item Bank<\/schema>/.test(m) && /<lom:lifeCycle>\s*<lom:contribute>\s*<lom:role>\s*<lom:source>LOMv1\.0<\/lom:source>\s*<lom:value>author<\/lom:value>\s*<\/lom:role>\s*<lom:entity>BEGIN:VCARD[\s\S]*FN:M\. Jansen/.test(m), m.slice(0, 1500));
  await axe('package label'); await shot('package-label'); await p.click('#lb-pkg');

  // a line of every kind, a second language, kept lines
  await (await line('Why a dike slopes')).click(); const f = await p.evaluate(() => document.querySelector('.card [id$="-description"]').id.replace('description', ''));
  ok('what arrived is shown: keywords as fields, the age range as a line that QTI advises against, a foreign line as kept', await p.evaluate(x => document.getElementById(x + 'keyword').value === 'dike, waves', f) && /Age of the students[\s\S]*not advised for QTI/.test(await p.textContent('.card')) && /sch:reviewRound = 2/.test(await p.textContent('.card .kept')));
  await p.fill('#' + f + 'description', 'Why the sea side of a dike is not steep.'); await K('Tab');
  await p.click('#' + f + 'add'); await axe('add a line (menu)');
  ok('“Add a line…” offers every other LOM line, grouped, the ones QTI advises against last and marked', await p.evaluate(() => { const t = [...document.querySelectorAll('#menu [role="menuitem"]')].map(x => x.textContent); return t.length >= 28 && t.some(x => /Subject or level in a list/.test(x)) && t.some(x => /Difficulty.*not advised for QTI/.test(x)) && t.some(x => /Belongs with something else/.test(x)) && t.some(x => /Remark/.test(x)); }), String(await p.evaluate(() => document.querySelectorAll('#menu [role="menuitem"]').length)));
  await K('Escape'); ok('Esc closes the menu, focus back on the button', (await act()) === f + 'add');
  await p.click('#' + f + 'add'); await p.locator('#menu button', { hasText: 'Subject or level in a list' }).click();
  ok('the new line has its own fields; focus in the first', /-purpose$/.test(await act()), await act());
  const lid = (await act()).replace(/-purpose$/, '');
  await p.selectOption('#' + lid + '-purpose', 'discipline'); await p.fill('#' + lid + '-source', 'School subjects'); await K('Tab'); await p.fill('#' + lid + '-id', 'geo'); await K('Tab'); await p.fill('#' + lid + '-entry', 'Geography'); await K('Tab');
  await p.click('#' + f + 'add'); await p.locator('#menu button', { hasText: 'Time a student needs' }).click(); await p.keyboard.type('2'); await K('Tab');
  await p.check('#' + f + 'human'); await p.fill('#' + f + 'vendor', 'Our school'); await K('Tab');
  await p.selectOption('#' + f + 'lg', '+nl'); ok('a second language for the texts of the label', /texts in Nederlands too/.test(await live()), await live());
  await p.fill('#' + f + 'title', 'Waarom een dijk schuin is'); await K('Tab'); await p.fill('#' + f + 'description', 'Waarom de zeekant van een dijk niet steil is.'); await K('Tab');
  ok('in the other language an empty line shows the first language as a hint', await p.evaluate(x => document.getElementById(x + 'keyword').placeholder === 'dike, waves', f));
  m = await manifest(); const r2 = m.slice(m.indexOf('identifier="RES-q2"'), m.indexOf('</resource>', m.indexOf('identifier="RES-q2"')));
  ok('manifest: one LOM record with a string per language, classification, learning time, the kept lines, and the manual QTI metadata', /<lom:title>\s*<lom:string language="en">Why a dike slopes<\/lom:string>\s*<lom:string language="nl">Waarom een dijk schuin is<\/lom:string>/.test(r2) && /<lom:description>\s*<lom:string language="en">Why the sea side[^<]*<\/lom:string>\s*<lom:string language="nl">Waarom de zeekant/.test(r2) && /<lom:language>en<\/lom:language>\s*<lom:language>nl<\/lom:language>/.test(r2) && /<lom:typicalAgeRange>/.test(r2) && /<lom:typicalLearningTime>\s*<lom:duration>PT2M/.test(r2) && /<lom:classification>\s*<lom:purpose>[\s\S]*discipline[\s\S]*<lom:taxonPath>[\s\S]*<lom:id>geo<\/lom:id>/.test(r2) && /<sch:reviewRound[^>]*>2<\/sch:reviewRound>/.test(r2) && /<qtim:scoringMode>responseprocessing<\/qtim:scoringMode>\s*<qtim:scoringMode>human<\/qtim:scoringMode>/.test(r2) && /<qtim:toolVendor>Our school<\/qtim:toolVendor>/.test(r2), r2);
  await p.uncheck('#' + f + 'human').catch(() => {}); await p.selectOption('#' + f + 'lg', 'en'); await p.uncheck('#' + f + 'human');
  ok('unticking “a person” takes the scoring mode away again', !/<qtim:scoringMode>human/.test(await manifest()));
  await axe('label of a question'); await shot('label'); await p.click('#showqn'); await axe('QTI names'); await shot('qti-names'); await p.click('#showqn');
  await (await line('Why a dike slopes')).click();

  // a label in a file of its own
  await (await line('Ebb or flood')).click(); ok('the label kept in its own file is read and shown', /q8-label\.xml holds: Description “Checks whether the student knows the words ebb and flood\.”; Keywords “ebb”/.test(await p.textContent('.card')), await p.textContent('.card'));
  await p.locator('.card button', { hasText: 'Bring it into this label' }).click(); m = await manifest();
  ok('“Bring it into this label”: the lines are in the manifest, the file and its resource are gone', /<lom:string language="en">Checks whether the student knows/.test(m) && !/q8-label/.test(m) && !(await p.evaluate(() => window.__qe.paths().includes('metadata/q8-label.xml'))), await live());
  await (await line('Ebb or flood')).click();

  // move to a folder; remove a picture with the questions that show it; undo
  await (await line('dike-profile.svg')).click(); await p.locator('.card button', { hasText: 'Move to a folder' }).click(); await axe('move'); await p.fill('#mv', 'images/dikes'); await K('Enter');
  ok('moved: three questions followed, the manifest too', /is moved to images\/dikes\. 3 questions followed/.test(await live()) && /src="\.\.\/images\/dikes\/dike-profile\.svg"/.test(await xml('items/q2.xml')) && (await res()).some(r => r.href === 'images/dikes/dike-profile.svg'), await live());
  await K('Tab', 'Tab'); await K('Enter'); await axe('remove (confirm)'); await shot('remove');
  ok('removing a picture that three questions show asks first and says which; focus on “Keep it”', (await act()) === 'cf-no' && /3 questions use this picture: Why a dike slopes, Parts of a dike, Height of the dike/.test(await p.textContent('.confirm')), await act());
  await K('Tab', 'Enter'); ok('removed and taken out of the three questions: no new broken reference', /is removed and taken out of/.test(await live()) && !/<img/.test(await xml('items/q4.xml')) && (await probs()) === 'AUTH-11:doc,PKG-01:missing,PKG-01:stray', await probs());
  await K('Control+z'); ok('Ctrl+Z puts the picture and the three references back', /Undone/.test(await live()) && /src="\.\.\/images\/dikes\/dike-profile\.svg"/.test(await xml('items/q4.xml')) && (await p.evaluate(() => window.__qe.paths().includes('images/dikes/dike-profile.svg'))));

  // a file before a question uses it
  await p.click('#tb-add'); await axe('add files'); await p.click('#dlg-ok');
  ok('a file you add is on the list at once as “not used yet”, and is no problem', /1 file added: images\/sluice\.jpg/.test(await live()) && /Not used yet · added just now/.test(await p.evaluate(() => document.activeElement.closest('.line').textContent)) && (await res()).some(r => r.href === 'images/sluice.jpg' && r.type === 'webcontent') && !(await probs()).includes('sluice'), await live());
  await p.selectOption('#pl-show', 'unused'); ok('“Not used by anything” shows it with the other unused files', await p.evaluate(() => [...document.querySelectorAll('.lname')].map(x => x.textContent.trim()).join(',')).then(t => /sluice\.jpg/.test(t) && /dike-profile-large\.svg/.test(t) && /usage-2025\.xml/.test(t)));
  await axe('filter: not used'); await p.selectOption('#pl-show', 'all');
  await p.locator('#pkglist button', { hasText: 'Spring tide' }).click(); await axe('question with a missing picture'); await shot('question');
  ok('the question shows that its picture is missing, with the same solution', /This picture is not in the package: images\/spring-tide\.png/.test(await p.textContent('#page')));
  await p.selectOption('#pc-1', 'images/sluice.jpg');
  ok('choosing the added picture in the question solves the missing file; the manifest lists it under the question', /now shows “sluice\.jpg”/.test(await live()) && !(await probs()).includes('missing') && /src="\.\.\/images\/sluice\.jpg"/.test(await xml('items/q5.xml')) && !(await manifest()).includes('spring-tide'), await probs());
  await p.click('#v-xml'); ok('XML view of a question: its file, read-only', /qti-assessment-item/.test(await p.textContent('#xml'))); await axe('xml of a question'); await p.click('#v-page');
  await p.click('#tb-list'); await p.click('#v-xml'); ok('XML view of the packing list: the manifest as it will be written', /<manifest [^>]*identifier="tides-unit5"/.test(await p.textContent('#xml')) && /3\.0\.1/.test(await p.textContent('#xml'))); await axe('xml of the packing list'); await p.click('#v-page');

  // many questions at once
  await p.check('input[aria-label^="Tick High and low water"]'); await p.check('input[aria-label^="Tick Parts of a dike"]'); await p.click('#bulk-go'); await axe('label for several');
  await p.fill('#bk-author', 'M. Jansen'); await p.fill('#bk-goal', 'Explains ebb and flood'); await p.fill('#bk-uri', 'https://case.example.org/uri/tide-01'); await K('Enter'); m = await manifest();
  ok('one label action on two ticked questions: both get the author and the goal', /labels of 2 questions are changed/.test(await live()) && (m.match(/FN:M\. Jansen/g) || []).length === 3 && (m.match(/<csm:GUID>tide-01<\/csm:GUID>/g) || []).length === 2, await live());
  await p.selectOption('#pl-show', 'nogoal'); ok('“Questions without a learning goal” lists the other six', await p.evaluate(() => document.querySelectorAll('.lname').length === 6)); await p.selectOption('#pl-show', 'all');

  // properties: the manifest for who asks
  await (await line('unit.css')).focus(); await p.click('#showqn');
  ok('Properties shows the line as the manifest has it only with “QTI names” on', /resource[\s\S]*identifier="RES-the-tide"/.test(await p.textContent('#props')), await p.textContent('#props'));
  await (await line('sluice.jpg')).focus(); ok('the kind of a file that is not a QTI document can be set', await p.evaluate(() => document.getElementById('pp-type').options.length === 12)); await axe('properties'); await p.click('#showqn');

  // the check and what is saved
  await K('Control+Shift+S'); await axe('check with an error'); await shot('check'); await p.click('#ck-any'); const files = await save('extra');
  ok('the saved zip is CP 3.0.1 with every file listed', /<schemaversion>3\.0\.1/.test(files['imsmanifest.xml']) && Object.keys(files).length === 19, String(Object.keys(files).length));

  // a large package
  await K('Control+o'); await axe('open'); const t0 = Date.now(); await p.click('#op-big'); const ms = Date.now() - t0;
  ok('200 questions, 10 shared texts and 150 media files: built by the model, groups folded, in ' + ms + ' ms', await p.evaluate(() => { const t = document.getElementById('paper').textContent; return /200 questions · 10 shared texts · 150 media files/.test(t) && document.querySelectorAll('.lname').length === 10 && window.__qe.paths().length === 360; }) && ms < 8000, await p.textContent('.sum'));
  await axe('large package'); await shot('large');
  const t1 = Date.now(); await p.fill('#pl-filter', 'polders 3'); await p.waitForFunction(() => document.querySelectorAll('.lname').length > 0 && document.querySelectorAll('.lname').length < 30); const ms2 = Date.now() - t1;
  ok('typing in “Find” narrows 360 lines to a handful (' + ms2 + ' ms)', ms2 < 3000 && await p.evaluate(() => [...document.querySelectorAll('.lname')].every(x => /Polders 3/.test(x.textContent))));
  await p.fill('#pl-filter', ''); await p.selectOption('#pl-show', 'attn'); ok('“Not right yet” shows the one question with a missing picture', await p.evaluate(() => document.querySelectorAll('.lname').length >= 1 && /Not right yet/.test(document.querySelector('.line').textContent)));
  await p.selectOption('#pl-show', 'all'); await p.click('#g-items'); ok('a group opens 60 lines at a time', await p.evaluate(() => document.querySelectorAll('#gl-items .lname').length === 60 && /Show the other 140/.test(document.getElementById('gm-items').textContent)));
  await axe('large package, a group open');

  await K('Control+o'); await p.click('#op-loose'); await axe('loose question'); await shot('loose'); await p.click('#tb-pack'); await axe('save as a package');
  // ADR 0038: a package whose label and whose questions state no language gets none; nothing is guessed
  await K('Escape');
  ok('fixture: the loose question states a language', await p.evaluate(() => / xml:lang="/.test(FIX.loose['salt-marsh.xml'])));
  await p.evaluate(() => { FIX.loose['salt-marsh.xml'] = FIX.loose['salt-marsh.xml'].replace(/ xml:lang="[^"]*"/g, ''); });
  await K('Control+o'); await p.click('#op-loose'); await p.click('#tb-pack'); await p.fill('#pk-title', 'No language'); await K('Enter');
  m = await manifest();
  ok('no language anywhere: the manifest has no lom:language and no language on its strings, and the state holds none', /<lom:string>No language<\/lom:string>/.test(m) && !/<lom:language>/.test(m) && !/language="/.test(m) && await p.evaluate(() => window.__qe.S().pkgMeta.lang === ''), m.slice(0, 1500));
  await axe('package without a language');
  await K('Enter'); await save('nolang');
  ok('saved without a language', Object.keys(await p.evaluate(() => window.__qe.exported())).includes('imsmanifest.xml'), await live());
  await K('Escape'); await p.click('#lb-pkg').catch(() => {});
  ok('the label of the package says the language is not stated', /not stated/.test(await p.textContent('#win')), (await p.textContent('#win')).slice(0, 600));
  ok('axe: ' + axeN + ' states without violations', axeBad === 0);
  ok('no script errors', errs.length === 0, errs.join(' | '));
} catch (e) { st.fails++; console.log('FAIL (exception) ' + e.message + '\n  focus: ' + await act().catch(() => '?')); }
await b.close();
console.log(st.fails ? st.fails + ' FAILED' : 'all ok (' + eng + ')');
process.exit(st.fails ? 1 : 0);
