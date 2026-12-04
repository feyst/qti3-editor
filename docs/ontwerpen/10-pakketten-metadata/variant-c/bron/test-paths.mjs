// The six paths of the brief, keyboard only (no mouse, no programmatic focus). Reading, upgrading, writing and checking are the QTI model's.
//   node test-paths.mjs [chromium|webkit]     Output: out/<state>-<engine>/… (the XML files of the saved package)
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUT } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, tabTo } = await open(eng);
await p.evaluate(() => { window.__qeNoDownload = true; });
const id = re => new Function('return ' + re + '.test(document.activeElement.id)');
const done = () => p.evaluate(() => window.__qe.done().filter(k => /^p\d$/.test(k)).sort().join(','));
const probs = () => p.evaluate(() => window.__qe.problems().map(q => q.rule + ':' + q.type).sort().join(','));
const xml = f => p.evaluate(x => window.__qe.xml(x), f);
const manifest = () => p.evaluate(() => window.__qe.manifest());
const focusText = () => p.evaluate(() => document.activeElement.textContent.trim());
// the saved zip: every QTI document and the manifest go to out/, for the two XSD validators
const save = async name => { const files = await p.evaluate(() => window.__qe.exported()); let n = 0; for (const [f, x] of Object.entries(files)) { if (!x || !/^(imsmanifest\.xml|items\/|tests\/|stimuli\/)/.test(f)) continue; const to = path.join(OUT, name + '-' + eng, f); mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, x); n++; } return { n, files }; };
const lineTo = async text => { for (let i = 0; i < 40 && (await focusText()) !== text; i++) await K('ArrowDown'); };
try {
  ok('one role=status; the page starts on “Open”; the model is on the page', await p.evaluate(() => document.querySelectorAll('[role="status"]').length === 1 && ['readPackage', 'writePackage', 'createPackage', 'addItem', 'addStimulus', 'finalizePackage', 'writeManifest', 'upgradeManifest', 'validatePackage'].every(f => typeof QtiRp[f] === 'function')) && (await act()) === 'st-tides');

  // ---- 1 open a 3.0.0 package with 8 questions and read the arrival report
  await K('Enter'); const m1 = await live();
  ok('the package opens (not refused); the status line counts what the report holds; focus on the report', /QTI 3\.0\.0 package\. It could be read completely.*adapted \(7\).*kept as it arrived \(4\).*not right yet \(3\)/.test(m1) && (await act()) === 'ar-adapted', m1);
  ok('8 questions, a test and a shared text in the package panel', await p.evaluate(() => /Questions \(8\)/.test(document.getElementById('pkglist').textContent) && /Tests \(1\)/.test(document.getElementById('pkglist').textContent)));
  await K('Enter'); const adapted = await p.textContent('#arl-adapted');
  ok('“Adapted”: version, schema address, an old kind name, the variant note, 10 documents, a label that contradicted its question, a dependency that was missing', /says it follows QTI 3\.0\.0\. From now on it says 3\.0\.1/.test(adapted) && /“dike-profile\.svg” has another version: “dike-profile-large\.svg”, described as accessMode = visual; displayTransformability = font-size \(a language or accessibility variant, AfA DRD\)\. QTI 3\.0\.1 cannot store that; it is lost when you save/.test(adapted) && /“usage-2025\.xml” was listed under an old name/.test(adapted) && /10 files say QTI 3\.0\.0/.test(adapted) && /label of “Parts of a dike” said things/.test(adapted) && /“Height of the dike” uses “dike-profile\.svg”\. The list of the package did not say so/.test(adapted), adapted);
  await K('Tab', 'Enter'); const kept = await p.textContent('#arl-kept');
  ok('“Kept as it arrived”: a foreign label line, a note on a file, a label in its own file, usage data; the variant is not among them', /sch:reviewRound = 2/.test(kept) && /a note on the file from another program \(lom:lom\)/.test(kept) && /q8-label\.xml/.test(kept) && !/accessMode/.test(kept) && /results of earlier use/.test(kept), kept);
  ok('the model finds three things that are not right: a missing file, a file on no list, a wrong key', (await probs()) === 'AUTH-11:doc,PKG-01:missing,PKG-01:stray', await probs());
  ok('the manifest in memory is written as CP 3.0.1 by the model', /<schemaversion>3\.0\.1<\/schemaversion>/.test(await manifest()) && /imsqtiv3p0p1_imscpv1p2_v1p0\.xsd/.test(await manifest()) && !/cpext:variant/.test(await manifest()));
  console.log('  paths: ' + await done());

  // ---- 2 rename a picture that three questions use
  await tabTo(id('/^pl-filter$/')); await T('dike-profile'); await K('Tab', 'Tab', 'Tab');
  ok('“Find” narrows the list to two lines; focus on the picture; its line says who uses it', (await focusText()) === 'dike-profile.svg' && /used by 3 questions: Why a dike slopes, Parts of a dike, Height of the dike/.test(await p.evaluate(() => document.getElementById(document.activeElement.getAttribute('aria-describedby').split(' ')[0]).textContent)), await focusText());
  await K('F2'); ok('F2: the name becomes a field, the extension stays outside it', (await act()) === 'rn' && await p.evaluate(() => document.getElementById('rn').value === 'dike-profile' && document.getElementById('rn-ext').textContent === '.svg'));
  await K('Control+a'); await T('sea dike'); await K('Enter');
  ok('a name with a space is refused with the reason; nothing changed', /Use letters, digits, - and _ only/.test(await live()) && (await act()) === 'rn' && (await p.evaluate(() => window.__qe.paths().includes('images/dike-profile.svg'))));
  await K('Control+a'); await T('sea-dike'); await K('Enter'); const m2 = await live();
  ok('renamed; the message names the three questions that follow; focus back on the line', /“dike-profile\.svg” is now “sea-dike\.svg”\. 3 questions point to the new name: Why a dike slopes, Parts of a dike, Height of the dike/.test(m2) && (await focusText()) === 'sea-dike.svg', m2);
  ok('XML: the three questions point to the new name; the manifest lists it and they still depend on it', (await Promise.all(['q2', 'q4', 'q7'].map(q => xml('items/' + q + '.xml')))).every(x => /src="\.\.\/images\/sea-dike\.svg"/.test(x)) && await p.evaluate(() => { const r = window.__qe.resources(), m = r.find(x => x.href === 'images/sea-dike.svg'); return !!m && m.files[0] === 'images/sea-dike.svg' && ['RES-q2', 'RES-q4', 'RES-q7'].every(q => r.find(x => x.id === q).deps.includes(m.id)) && !JSON.stringify(r).includes('dike-profile.svg'); }));
  ok('no new problem', (await probs()) === 'AUTH-11:doc,PKG-01:missing,PKG-01:stray');
  console.log('  paths: ' + await done());

  // ---- 3 find and solve a missing file and an unused file
  await K('F8'); ok('F8 goes to the first thing that is not right: the picture “Spring tide” shows and that is not there', (await act()) === 'fx-0-a' && /“Spring tide” shows “spring-tide\.png”, which is not in the package/.test(await p.textContent('#at-0')), await p.textContent('#at-0'));
  await K('Enter'); ok('“Add the file…” opens the file dialog (a stand-in)', (await act()) === 'sf-0');
  await tabTo(id('/^dlg-ok$/')); await K('Enter'); const m3 = await live();
  ok('the file is in the package; the question shows it', /“spring-tide\.png” is in the package now\. Spring tide shows it/.test(m3) && (await p.evaluate(() => window.__qe.paths().includes('images/spring-tide.png'))) && (await probs()) === 'AUTH-11:doc,PKG-01:stray', m3);
  await K('F8'); ok('next: the file that nothing uses, with two solutions', /“storm-surge-old\.png” is in the package, but nothing uses it/.test(await p.textContent('#at-0')) && (await focusText()) === 'Remove it', await focusText());
  await K('Tab'); ok('the other solution is to keep it', (await focusText()) === 'Keep it in the package'); await K('Shift+Tab', 'Enter');
  ok('removed; one thing left; Ctrl+Z is offered', /“storm-surge-old\.png” is removed from the package\. Ctrl\+Z puts it back/.test(await live()) && (await probs()) === 'AUTH-11:doc' && !(await p.evaluate(() => window.__qe.paths().includes('images/storm-surge-old.png'))));
  console.log('  paths: ' + await done());

  // ---- 4 title, language and a learning goal on a question; what is automatic
  await tabTo(id('/^pl-filter$/')); await K('Control+a'); await T('wadden sea'); await K('Tab', 'Tab', 'Tab');
  ok('the line of the question', (await focusText()) === 'The Wadden Sea on the map', await focusText());
  await K('Enter'); await tabTo(id('/-title$/')); await K('Control+a'); await T('The Wadden Sea'); await K('Tab');
  ok('the title is the question’s own: one field, the label follows', /The title is changed in the question itself; the label follows it/.test(await live()) && /title="The Wadden Sea"/.test(await xml('items/q3.xml')), await live());
  ok('focus on Language', /-lang$/.test(await act()), await act()); await p.keyboard.press('ArrowDown'); await K('Tab');
  ok('language: Nederlands, in the question and in the label', /xml:lang="nl"/.test(await xml('items/q3.xml')) && /The question is in Nederlands/.test(await live()), await live());
  const auto = await p.evaluate(() => document.querySelector('.card .auto').textContent);
  ok('“Filled in automatically” shows what the model derives from the question, without fields', /Identifier\s*q3/.test(auto) && /Kind of question\s*Multiple choice/.test(auto) && /Right answer known\s*yes/.test(auto) && /Scored by\s*the question itself/.test(auto) && await p.evaluate(() => document.querySelectorAll('.card .auto input, .card .auto select').length === 0), auto);
  await tabTo(id('/-goal-add$/')); await K('Enter'); ok('“Add a learning goal”: focus on its name', /-label$/.test(await act()));
  await T('Names the seas around the Netherlands'); await K('Tab'); await T('case.example.org/7b0f3a2e'); await K('Tab');
  ok('an address without https:// is refused with the reason', /starts with https:\/\//.test(await live()) && /-uri$/.test(await act()), await live());
  await K('Control+a'); await T('https://case.example.org/uri/7b0f3a2e-1c44'); await K('Tab'); const m4 = await live();
  ok('the goal points to the address; the code is taken from it', /Its code is 7b0f3a2e-1c44/.test(m4), m4);
  const mf = await manifest(), r3 = mf.slice(mf.indexOf('identifier="RES-q3"'), mf.indexOf('</resource>', mf.indexOf('identifier="RES-q3"')));
  ok('manifest: QTI metadata from the question, the goal as curriculum standard, LOM with identifier, title, language and format', /<qtim:interactionType>choiceInteraction<\/qtim:interactionType>/.test(r3) && /<csm:label>Names the seas around the Netherlands<\/csm:label>\s*<csm:caseItemURI>https:\/\/case\.example\.org\/uri\/7b0f3a2e-1c44<\/csm:caseItemURI>\s*<csm:GUID>7b0f3a2e-1c44<\/csm:GUID>/.test(r3) && /<lom:entry>q3<\/lom:entry>/.test(r3) && /<lom:string language="nl">The Wadden Sea<\/lom:string>/.test(r3) && /<lom:language>nl<\/lom:language>/.test(r3) && /<lom:format>text\/x-imsqti-item-xml<\/lom:format>/.test(r3), r3);
  ok('the note another program put on the picture of this question is still in the manifest', /<file href="images\/wadden-map\.svg">\s*<metadata>\s*<lom:lom>\s*<lom:rights>\s*<lom:description>\s*<lom:string language="en">Drawn by the geography department/.test(r3));
  console.log('  paths: ' + await done());

  // ---- 5 save as zip with one error, and choose
  await K('Control+Shift+S'); const d5 = await p.textContent('#dlg');
  ok('Ctrl+Shift+S checks first: one error, said in plain words; the default is to solve it', /1 error/.test(d5) && /“The flood of 1953”: the right answer is set to “E”, and there is no such choice/.test(d5) && /Solve it first, or save anyway\?/.test(d5) && (await act()) === 'ck-solve', d5);
  ok('the dialog says per file what is lost in the zip: the variant relation and its AfA description (ADR 0015)', /Lost in this zip: QTI 3\.0\.1 cannot store it\s*That “dike-profile-large\.svg” is another version of “sea-dike\.svg”, and how it is described: accessMode = visual; displayTransformability = font-size/.test(d5), d5);
  await K('Shift+Tab'); ok('the other choice', (await act()) === 'ck-any'); await K('Enter'); const m5 = await live();
  ok('“Save anyway”: the zip is saved, the question is marked as a draft; focus on the packing list', /Saved as the-wadden|Saved as tides-and-dikes-unit-5-\d{4}-\d\d-\d\d-\d{4}\.zip with 1 error\. The flood of 1953 is marked as a draft/.test(m5) && (await act()) === 'sv-go', m5 + ' ' + await act());
  let s = await save('with-error');
  ok('the zip holds the manifest, 8 questions, the test and the shared text; the draft is in the label', s.n === 11 && /<lom:status>\s*<lom:source>LOMv1\.0<\/lom:source>\s*<lom:value>draft<\/lom:value>/.test(s.files['imsmanifest.xml']) && Object.keys(s.files).includes('images/sea-dike.svg') && !Object.keys(s.files).includes('images/storm-surge-old.png'), String(s.n));
  ok('every document in the zip says 3.0.1; the manifest has no variant', Object.entries(s.files).filter(([f, x]) => x && /^(items|tests|stimuli)\//.test(f)).every(([, x]) => /imsqti_asiv3p0p1_v1p0\.xsd/.test(x)) && !/variant/.test(s.files['imsmanifest.xml']));
  await K('Enter'); ok('again: the same check', (await act()) === 'ck-solve'); await K('Enter');
  ok('“Solve it first” opens the question at its right answer; a band says what is wrong', /^ch-/.test(await act()) && /there is no such choice\. Mark the right answer below/.test(await p.textContent('#pb-0')), await act());
  await K('ArrowDown'); const m5b = await live();
  ok('marking the right answer solves it', /is the right answer now/.test(m5b) && (await probs()) === 'PKG-06:langs' && /<qti-value>[ABCD]<\/qti-value>/.test(await xml('items/q6.xml')), m5b + ' ' + await probs());
  // the label of the package came in with the zip: it is not changed silently when a question gets another language (ADR 0038)
  ok('the incoming label of the package still names one language', (await manifest()).match(/<metadata>[\s\S]*?<\/lom:general>/)[0].match(/<lom:language>/g).length === 1);
  await K('F8'); ok('F8: the labels do not name every language; the solution is one button', (await act()) === 'fx-0-a' && /do not name every language the questions use/.test(await p.textContent('#at-0')) && /Missing: Nederlands/.test(await p.textContent('#at-0')) && (await focusText()) === 'Add the languages the package uses', await p.textContent('#at-0'));
  await K('Enter'); const mg = (await manifest()).match(/<metadata>[\s\S]*?<\/lom:general>/)[0];
  ok('solved: the language of the package first, then the other languages in use', (await probs()) === '' && /<lom:language>en<\/lom:language>\s*<lom:language>nl<\/lom:language>/.test(mg), mg);
  await K('Control+Shift+S'); ok('the check finds nothing wrong; the default is to save', /Nothing wrong\. Every file is valid QTI 3\.0\.1/.test(await p.textContent('#dlg')) && (await act()) === 'ck-save'); await K('Enter');
  ok('saved', /Saved as .*\.zip: \d+ files, all valid QTI 3\.0\.1/.test(await live()), await live()); s = await save('clean');
  console.log('  paths: ' + await done());

  // ---- 6 open a loose question and save it as a package
  await K('Control+o'); ok('Ctrl+O', (await act()) === 'op-tides'); await K('Tab', 'Enter');
  ok('the loose question opens as a document; there is no packing list, and the editor says so', /question on its own\. It is not in a package/.test(await live()) && (await act()) === 'tb-pack' && /not in a package/.test(await p.textContent('#pkglist')) && await p.evaluate(() => !!document.querySelector('#page img[alt^="A salt marsh"]')), await live());
  await K('Enter'); ok('“Save as a package…” asks for a title only, and says what goes in', (await act()) === 'pk-title' && await p.evaluate(() => document.getElementById('pk-title').value === 'Plants of the salt marsh' && /salt-marsh\.svg/.test(document.getElementById('dlg').textContent)));
  await K('Enter'); const d6 = await p.textContent('#dlg');
  ok('the package is made by the model and checked at once: nothing wrong', /A package was made around the question: items\/salt-marsh\.xml, images\/salt-marsh\.svg/.test(d6) && /Nothing wrong/.test(d6) && (await act()) === 'ck-save', d6);
  await K('Enter'); ok('saved as a zip; focus on the packing list of the new package', /Saved as plants-of-the-salt-marsh-.*\.zip: 3 files/.test(await live()) && (await act()) === 'sv-go' && /1 question · 1 media file/.test(await p.textContent('#paper')), await live());
  s = await save('loose');
  ok('the question still points at its picture, from its new place; the manifest lists both', /src="\.\.\/images\/salt-marsh\.svg"/.test(s.files['items/salt-marsh.xml']) && /<file href="items\/salt-marsh\.xml"\/>\s*<file href="images\/salt-marsh\.svg"\/>/.test(s.files['imsmanifest.xml']) && /<lom:entry>salt-marsh<\/lom:entry>/.test(s.files['imsmanifest.xml']), s.files['imsmanifest.xml']);
  console.log('  paths: ' + await done());
  ok('all six paths are ticked', (await done()) === 'p1,p2,p3,p4,p5,p6', await done());
  ok('the focus never fell on body (' + st.keys + ' keys)', st.body === 0);
  ok('no script errors', errs.length === 0, errs.join(' | '));
} catch (e) { st.fails++; console.log('FAIL (exception) ' + e.message + '\n  focus: ' + await act().catch(() => '?')); }
await b.close();
console.log(st.fails ? st.fails + ' FAILED' : 'all ok (' + eng + ')');
process.exit(st.fails ? 1 : 0);
