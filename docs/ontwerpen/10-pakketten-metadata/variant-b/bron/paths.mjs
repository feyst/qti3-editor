// Walks the six paths of brief 10 through the real UI, mostly by keyboard, in Chromium or WebKit.
// Usage: node paths.mjs chromium|webkit   (saved packages unzipped + screenshots to $OUT, default <tmpdir>/qti3-10-variant-b)
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import os from 'os';
import fs from 'fs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../..');
const { chromium, webkit } = await import(pathToFileURL(path.join(ROOT, 'node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const D = (process.env.OUT || path.join(os.tmpdir(), 'qti3-10-variant-b')) + '/'; fs.mkdirSync(D, { recursive: true });
const URL = pathToFileURL(path.resolve(HERE, '../index.html')).href;
const eng = process.argv[2] || 'chromium';
const b = await (eng === 'webkit' ? webkit : chromium).launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
const errs = []; p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const st = (fn, a) => p.evaluate(fn, a);
const live = () => st(() => document.querySelector('#sb-msg').textContent);
const probs = () => st(() => PROBS().map((x) => `${x.sev} ${x.rule} ${x.path}: ${x.text}`));
const fileText = (f) => st((f) => T.bytesToText(W.pkg.files.get(f)), f);
const focused = () => st(() => { const a = document.activeElement; return a === document.body ? 'BODY' : a.id || (a.dataset && (a.dataset.p || a.dataset.fix || a.dataset.bs)) || a.className || a.tagName; });
const focusOk = async (s) => { const t = await focused(); ok(t !== 'BODY', `focus is not lost after: ${s} (${t})`); };
const dump = async (tag) => { const files = await st(() => [...S.lastFiles].filter(([k]) => k.endsWith('.xml')).map(([k, v]) => [k, T.bytesToText(v)])); for (const [k, v] of files) fs.writeFileSync(D + `${eng}-${tag}-${k.replace(/\//g, '_')}`, v); return files.length; };

// ===== Start =====
ok((await p.textContent('#docname')) === 'Untitled package · Not saved yet', 'Start: an empty package, “Untitled package · Not saved yet” (ADR 0012)');

// ===== Path 1: open the 3.0.0 package and read the report =====
await p.keyboard.press('Alt+KeyF');
ok(await p.isVisible('.bsw') && (await focused()) === 'info', 'P1 Alt+F opens File (Info), as in Word');
await p.focus('[data-bs="open"]'); await p.keyboard.press('Enter');
await p.focus('[data-openf="0"]'); await p.keyboard.press('Enter');
ok(await p.isVisible('#scrim [role="dialog"]') && (await p.textContent('#dlg-t')).includes('Bees (from another tool).zip'), 'P1 opening shows the report straight away');
let t = await p.textContent('#scrim');
ok(t.includes('8 questions, 1 shared text') && t.includes('Made for QTI 3.0.0') && t.includes('changes nothing until you save'), 'P1 the report: what was opened, and that nothing changes until saving');
ok((await p.textContent('#rep-upd')).includes('saved as 3.0.1') && (await p.textContent('#rep-upd')).includes('q3: the stored description says otherwise'), 'P1 “Updated when you save”: version (upgradeManifest) and q3’s generated metadata (ADR 0015)');
ok((await p.textContent('#rep-drop')).includes('alternative version (accessibility metadata, AfA)'), 'P1 “Left out when you save”: the AfA variant, which 3.0.1 cannot hold (ADR 0009)');
ok((await p.textContent('#rep-kept')).includes('q1: LOM classification, school:reviewStatus'), 'P1 “Kept as it is”: unknown LOM and an extension');
ok((await p.textContent('#rep-probs')).includes('4 errors') && (await p.textContent('#rep-probs')).includes('Nothing was refused'), 'P1 problems counted; the package opened anyway');
await p.keyboard.press('Escape');
ok((await p.textContent('#compat')) === '[Compatibility Mode]' && (await p.locator('#pl-q [role="option"]').count()) === 8, 'P1 title bar “[Compatibility Mode]”; 8 questions in the package panel');
ok((await st(() => cpVersionOfNow())) === '3.0.0', 'P1 the manifest in memory is still 3.0.0 (nothing silently changed)');
await p.click('#filebtn');
ok((await p.textContent('.tiles')).includes('Compatibility mode') && (await p.textContent('.tiles')).includes('1 file not found, 3 files not used'), 'P1 File › Info: tiles for compatibility mode, check and links');
await p.click('#showreport'); ok(await p.isVisible('#rep-upd'), 'P1 “Show what changes” opens the report again'); await p.keyboard.press('Escape');
await p.keyboard.press('Escape');
ok(!(await p.isVisible('.bsw')), 'P1 Esc closes File');
await focusOk('path 1');

// ===== Path 2: rename bee.png (used by q1, q3, q5) =====
await p.focus('#pl-m');
const idx = await st(() => [...document.querySelectorAll('#pl-m [role="option"]')].findIndex((o) => o.dataset.p === 'images/bee.png'));
for (let i = 0; i < idx; i++) await p.keyboard.press('ArrowDown');
await p.keyboard.press('F2');
ok((await p.textContent('#rn-note')).includes('3 questions use it: q1, q3, q5. Their links change with it.'), 'P2 F2 on bee.png: “3 questions use it: q1, q3, q5. Their links change with it.”');
ok((await st(() => { const i = document.querySelector('#rn-name'); return i.value.slice(i.selectionStart, i.selectionEnd); })) === 'bee', 'P2 the name without extension is selected, as in Explorer');
await p.fill('#rn-name', 'Flower.JPG'); await p.keyboard.press('Enter');
ok((await p.textContent('#rn-err')).includes('only in capitals'), 'P2 a name that differs only in capitals from another file is refused (zip paths are case-sensitive)');
await p.fill('#rn-name', 'honeybee.png'); await p.keyboard.press('Enter');
ok(await st(() => W.pkg.files.has('images/honeybee.png') && !W.pkg.files.has('images/bee.png')), 'P2 the file is now images/honeybee.png');
for (const q of ['q1', 'q3', 'q5']) ok((await fileText(`items/${q}.xml`)).includes('src="../images/honeybee.png"'), `P2 ${q} points to ../images/honeybee.png`);
const man = await st(() => T.writeManifest(W.pkg.manifest).xml);
ok(man.includes('href="images/honeybee.png"') && !man.includes('images/bee.png'), 'P2 the manifest follows');
ok((await live()).includes('3 questions follow: q1, q3, q5'), 'P2 the status bar says which questions followed');
await p.focus('#pl-m'); await p.keyboard.press('Control+z');
ok(await st(() => W.pkg.files.has('images/bee.png')) && (await fileText('items/q1.xml')).includes('../images/bee.png'), 'Ctrl+Z puts bee.png and the links back');
await st(() => { snap(); renameFile('images/bee.png', 'images/honeybee.png'); changed(); });
await focusOk('path 2');

// ===== Path 3: an unused and a missing file =====
await p.click('#linksbtn');
ok((await p.textContent('[data-row="images/graph.png"]')).includes('Not found') && (await p.textContent('[data-row="images/old-logo.png"]')).includes('Not used'), 'P3 Links to files: graph.png “Not found” (q7), old-logo.png “Not used”');
await p.focus('[data-pt="images/graph.png"]'); await p.keyboard.press('Enter');
ok((await p.textContent('#scrim')).includes('images/Graph.png · same name, other capitals') && await p.isChecked('input[name="pt"][value="images/Graph.png"]'), 'P3 “Point to another file…” suggests images/Graph.png (same name, other capitals)');
await p.click('#dlg-ok');
ok((await fileText('items/q7.xml')).includes('src="../images/Graph.png"') && (await p.textContent('[data-row="images/Graph.png"]')).includes('OK'), 'P3 q7 now uses Graph.png; it is OK in the list');
await p.focus('[data-rm="images/old-logo.png"]'); await p.keyboard.press('Enter');
ok(!(await st(() => W.pkg.files.has('images/old-logo.png'))) && !(await st(() => T.writeManifest(W.pkg.manifest).xml)).includes('old-logo'), 'P3 “Remove from package”: the file and its resource are gone');
ok((await p.textContent('[data-row="media/q2-spoken.mp3"]')).includes('alternative version of q2'), 'P3 the spoken version of q2 says where it came from (AfA)');
await p.focus('[data-keep="media/q2-spoken.mp3"]'); await p.keyboard.press('Enter');
ok((await p.textContent('[data-row="media/q2-spoken.mp3"]')).includes('Not used · kept'), 'P3 “Keep”: stays, marked kept');
await p.keyboard.press('Escape');
let pr = await probs();
ok(!pr.some((x) => x.includes('PKG-01')), 'P3 no PKG-01 left (the editor completed the manifest: finalizePackage)');
// the moment in between: a picture added before a question uses it
await p.keyboard.press('Control+Shift+KeyA');
await p.click('#dlg-ok');
ok((await p.textContent('#pl-m')).includes('hive.jpg') && (await p.textContent('#pl-m')).includes('not used yet'), 'P3 Add files: hive.jpg is in the package, “not used yet” (no problem)');
ok(!(await probs()).some((x) => x.includes('hive')), 'P3 … and not a problem in the list');
await p.click('[data-p="items/q4.xml"]'); await p.click('#inspic');
await p.check('input[name="ip"][value="images/hive.jpg"]'); await p.fill('#ip-alt', 'A beehive'); await p.click('#dlg-ok');
ok(/<img alt="A beehive"[^>]*src="..\/images\/hive.jpg"/.test(await fileText('items/q4.xml')) && (await p.textContent('#pl-m')).includes('used by 1 question'), 'P3 Insert picture: q4 uses hive.jpg now');
await focusOk('path 3');

// ===== Path 4: title, language, learning goal for q8; what is automatic =====
await p.focus('#pl-q'); for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowDown');
await p.click('[data-p="items/q8.xml"]');
ok((await p.inputValue('#i-lang')) === '*' && (await p.textContent('#pbody')).includes('Read-aloud and screen readers do not know the language'), 'P4 q8 has no language: “Not set”, nothing filled in silently (ADR 0038)');
ok((await probs()).some((x) => x.includes('AUTH-16 items/q8.xml')), 'P4 AUTH-16 in Problems');
await p.focus('#setlang'); await p.keyboard.press('Enter');
ok((await fileText('items/q8.xml')).includes('xml:lang="en"') && (await p.inputValue('#i-lang')) === 'en', 'P4 “Set to English” (the package’s content language): xml:lang="en"');
await p.fill('#i-title', 'Bees 8 · Can a bee sting twice?'); await p.press('#i-title', 'Tab');
ok((await fileText('items/q8.xml')).includes('title="Bees 8 · Can a bee sting twice?"'), 'P4 the title is in the question');
let m = await st(() => readMeta(docAt('items/q8.xml').res.element));
ok(m.title.en === 'Bees 8 · Can a bee sting twice?' && m.languages.join() === 'en', 'P4 and in the description: one LOM record, title with language en (PKG-04, ADR 0041)');
await p.click('#addgoal');
await p.fill('#g-label', 'Describes how bees defend the hive');
await p.fill('#g-uri', 'https://case.example.org/uri/7d1e5c2a-0b4f-4c55-9a51-2f0e6b8c1d23');
ok((await p.inputValue('#g-guid')) === '7d1e5c2a-0b4f-4c55-9a51-2f0e6b8c1d23', 'P4 the GUID is taken from the CASE address');
await p.click('#dlg-ok');
ok((await p.textContent('#goals')).includes('Describes how bees defend the hive'), 'P4 the goal is listed under Learning goals');
ok((await st(() => T.writeManifest(W.pkg.manifest).xml)).includes('<csm:caseItemURI>https://case.example.org/uri/7d1e5c2a-0b4f-4c55-9a51-2f0e6b8c1d23</csm:caseItemURI>'), 'P4 manifest: csm:labelledGUID with caseItemURI');
t = await p.textContent('dl.auto');
ok(t.includes('Identifier') && t.includes('q8') && t.includes('text/x-imsqti-item-xml') && t.includes('choice') && (await p.locator('dl.auto input').count()) === 0, 'P4 “Automatic”: identifier, format, kind of question… shown, not editable');
// translations: one record, a string per language
await p.click('#more summary'); await p.selectOption('#tr-new', 'nl'); await p.fill('#tr-nl', 'Bijen 8 · Kan een bij twee keer steken?'); await p.press('#tr-nl', 'Tab');
m = await st(() => readMeta(docAt('items/q8.xml').res.element));
ok(m.title.nl === 'Bijen 8 · Kan een bij twee keer steken?' && m.title.en, 'P4 “In other languages”: the Dutch title is a second string in the same record (ADR 0041)');
await focusOk('path 4');

// ===== Path 5: save with one error =====
pr = await probs();
ok(pr.filter((x) => x.startsWith('error')).length === 1 && pr.some((x) => x.startsWith('error PKG-04 items/q5.xml')), 'P5 one error left: PKG-04 (q5’s description has another title)');
await p.keyboard.press('Alt+KeyF'); await p.click('[data-bs="save"]');
await p.click('#sv-go');
ok((await p.textContent('#dlg-t')) === '1 error in the package' && (await p.textContent('#dlg-ok')) === 'Fix it first' && (await p.textContent('#dlg-cancel')) === 'Save anyway', 'P5 Save: “1 error in the package” with “Fix it first” and “Save anyway”');
await p.click('#dlg-cancel');
ok((await p.textContent('#saved')).includes('Bees (from another tool).zip') && (await p.textContent('#saved')).includes('with 1 error'), 'P5 “Save anyway”: saved, and it says so');
ok((await p.textContent('#compat')) === '' && (await st(() => cpVersionOfNow())) === '3.0.1', 'P5 after saving: compatibility mode is gone, the package is 3.0.1');
ok(await st(() => { const z = QtiEngine.unzipPackage(S.lastZip); return z.files.some((f) => f.path === 'imsmanifest.xml') && z.files.length === S.lastFiles.size; }), 'P5 the zip holds the manifest and every file');
await dump('anyway');
await p.click('#sv-go');
await p.click('#dlg-ok');
ok(!(await p.isVisible('.bsw')) && (await p.textContent('#pbody')).includes('q5'), 'P5 “Fix it first”: back in the package with q5 open');
await p.focus('#problems [data-fix^="title|"]'); await p.keyboard.press('Enter');
ok(!(await probs()).some((x) => x.startsWith('error')), 'P5 “Use the question’s title”: no errors left');
await p.keyboard.press('Alt+KeyF'); await p.click('[data-bs="save"]'); await p.fill('#sv-name', 'Bees'); await p.click('#sv-go');
if (await p.isVisible('#scrim [role="dialog"]')) { ok((await p.textContent('#dlg-t')) === 'Before you save', 'P5 only warnings left: “Before you save” with Save'); await p.click('#dlg-ok'); }
ok((await p.textContent('#saved')).includes('Bees.zip') && !(await p.textContent('#saved')).includes('error'), 'P5 saved Bees.zip without errors');
const n5 = await dump('bees'); ok(n5 === 10, `P5 10 XML files in the zip (${n5})`);
await p.keyboard.press('Escape');
await focusOk('path 5');

// ===== Path 6: a single question, saved as a package =====
await p.keyboard.press('Alt+KeyF'); await p.click('[data-bs="open"]'); await p.click('[data-openf="1"]');
ok((await p.textContent('#docname')) === 'Photosynthesis 1.xml' && (await p.textContent('#compat')) === '[Single question]', 'P6 title bar: “Photosynthesis 1.xml [Single question]”');
await p.keyboard.press('Alt+KeyF');
ok((await p.textContent('.tiles')).includes('A single question'), 'P6 Info: “A single question … Save it as a package”');
await p.click('.tile [data-bs="save"]');
ok((await p.inputValue('#sv-type')) === 'zip' && (await p.locator('#sv-type option').count()) === 2, 'P6 Save as type: QTI package (.zip) or single question (.xml)');
await p.click('#sv-go');
ok((await p.textContent('#saved')).includes('Photosynthesis 1.zip'), 'P6 saved as Photosynthesis 1.zip');
const f6 = await st(() => [...S.lastFiles.keys()].join(','));
ok(f6 === 'imsmanifest.xml,items/photosynthesis-1.xml', `P6 the zip: the editor made the manifest (${f6})`);
ok((await st(() => T.bytesToText(S.lastFiles.get('imsmanifest.xml')))).includes('<lom:entry>photosynthesis-1</lom:entry>'), 'P6 the manifest has the generated description (LOM identifier, title, language, format)');
await dump('loose');
await p.keyboard.press('Escape');
await focusOk('path 6');

// ===== Scale, views, undo =====
await p.keyboard.press('Alt+KeyF'); await p.click('[data-bs="open"]'); await p.click('[data-openf="2"]');
ok((await p.locator('#pkgbody [role="option"]').count()) === 0 && (await p.textContent('#pkgbody')).includes('Questions (200)') && (await p.textContent('#pkgbody')).includes('Pictures and media (150)'), 'Scale: 200 questions, 10 shared texts, 150 files open as three closed groups with counts');
await p.click('[data-view="files"]');
ok((await p.locator('table.files tbody tr').count()) === 120 && (await p.textContent('#desk')).includes('Showing 120 of 360'), 'Scale: View › Files shows 120 of 360 rows');
await p.fill('#pkgfilter', 'pic-14'); const n14 = await p.locator('table.files tbody tr').count(); ok(n14 === 10, `Scale: Filter “pic-14” → pic-140 to pic-149 (${n14} rows)`);
await p.fill('#pkgfilter', 'pic-149'); ok((await p.locator('table.files tbody tr').count()) === 1, 'Scale: typing on narrows further (pic-149 → 1 row)');
await p.fill('#pkgfilter', ''); ok((await p.locator('table.files tbody tr').count()) === 120, 'Scale: an empty filter shows everything again');
await p.click('[data-view="manifest"]'); ok((await p.textContent('.xmlv')).includes('<schemaversion>3.0.1</schemaversion>'), 'Package structure shows the manifest only when asked');
await p.click('[data-view="page"]');
await p.screenshot({ path: D + `${eng}-big.png` });
console.log('errors:', errs); ok(errs.length === 0, 'no console errors');
const paths = await st(() => [...document.querySelectorAll('#path li')].map((li) => li.dataset.s + ':' + li.classList.contains('done')));
ok(paths.every((v) => v.endsWith('true')), 'All paths ticked: ' + paths.join(' '));
console.log(`${eng}: ${fails} failures`);
await b.close();
