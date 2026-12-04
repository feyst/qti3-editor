// Walks the six paths of brief 9 through the real UI, mostly by keyboard, in Chromium or WebKit.
// Usage: node paths.mjs chromium|webkit   (XML + screenshots to $OUT, default <tmpdir>/qti3-9-variant-b)
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import os from 'os';
import fs from 'fs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../..');
const { chromium, webkit } = await import(pathToFileURL(path.join(ROOT, 'node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const D = (process.env.OUT || path.join(os.tmpdir(), 'qti3-9-variant-b')) + '/'; fs.mkdirSync(D, { recursive: true });
const URL = pathToFileURL(path.resolve(HERE, '../index.html')).href;
const eng = process.argv[2] || 'chromium';
const b = await (eng === 'webkit' ? webkit : chromium).launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
const errs = []; p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const st = (fn, a) => p.evaluate(fn, a);
const live = () => st(() => document.querySelector('#sb-msg').textContent);
const probs = () => st(() => S.probs.map((x) => `${x.rule} ${x.doc ? x.doc.id : x.path}: ${x.text}`));
const xmlOf = (id) => st((id) => docXML(docById(id)), id);
const focused = () => st(() => { const a = document.activeElement; return a === document.body ? 'BODY' : a.id || (a.dataset && (a.dataset.oi || a.dataset.sb || a.dataset.fix)) || a.className; });
const focusOk = async (s) => { const t = await focused(); ok(t !== 'BODY', `focus is not lost after: ${s} (${t})`); };
const openInPkg = async (list, id) => { await p.click(`#${list} [data-p${list === 'pq' ? 'q' : 's'}="${id}"]`); };

// ===== Start: the package as it comes in =====
let pr = await probs();
ok(pr.some((x) => x.startsWith('STIM-01 q6')) && pr.some((x) => x.startsWith('CAT-03 q5')) && pr.some((x) => x.startsWith('CAT-01 · IDREF-01 bee-facts')), 'Start: Problems shows STIM-01 (q6), CAT-03 (q5) and CAT-01 for the shared text, from validatePackage');
ok(pr.length === 3, `Start: CAT-01 and IDREF-01 on the same glossary word are one line (${pr.length} lines)`);

// ===== Path 1: reading text of q1 becomes a shared text, used in q2, q3, q4 =====
await p.click('[data-oi="0"]');
for (let i = 0; i < 3; i++) await p.keyboard.press('Shift+ArrowDown');
ok((await st(() => S.bsel.length)) === 4, 'P1 ↑↓ and Shift+↓ select the heading, two paragraphs and the picture (4 blocks)');
await p.keyboard.press('Control+Alt+KeyS');
ok(await p.isVisible('[role="dialog"]') && (await p.inputValue('#m-title')) === 'The life of a bee', 'P1 Ctrl+Alt+S opens “Make a shared text”, titled after the heading');
ok((await p.textContent('[role="dialog"]')).includes('glossary for “pollen” moves along'), 'P1 the dialog says the glossary moves along into the shared text');
await p.keyboard.press('Enter');
let s = await st(() => { const x = docById('the-life-of-a-bee'); return x && { n: x.blocks.length, cat: x.catalogs.map((c) => c.id), css: x.css }; });
ok(s && s.n === 4 && s.cat.includes('glossary-pollen') && s.css[0] === '../styles/reading.css', 'P1 stimuli/the-life-of-a-bee.xml exists with the 4 blocks, its own glossary and its own stylesheet');
ok((await xmlOf('q1')).includes('<qti-assessment-stimulus-ref identifier="STIM-BEES" href="../stimuli/the-life-of-a-bee.xml"') && (await xmlOf('q1')).includes('<div class="qti-shared-stimulus" data-stimulus-idref="STIM-BEES"></div>'), 'P1 q1 gets a stimulus-ref and keeps the text in its place (data-stimulus-idref)');
ok(!(await xmlOf('q1')).includes('qti-catalog-info'), 'P1 the glossary has left q1 (CAT-01: it only works where the text is)');
ok(await p.isVisible('.stimbox[data-ref="STIM-BEES"]'), 'P1 in q1 the text now shows as a grey shared text');
await focusOk('make shared text');
await openInPkg('ps', 'the-life-of-a-bee');
ok((await p.textContent('.stimdoc .kind')).includes('no questions, no scoring'), 'P1 the shared text opens as its own document: “no questions, no scoring”');
await p.click('#useinq');
for (const id of ['q2', 'q3', 'q4']) { await p.focus(`[data-useq="${id}"]`); await p.keyboard.press(' '); }
await p.click('#dlg-ok');
ok((await st(() => usedBy(P, docById('the-life-of-a-bee')).map((x) => x.id).join(','))) === 'q1,q2,q3,q4', 'P1 “Use in other questions”: used by q1, q2, q3, q4');
ok((await p.textContent('#pbody')).includes('Used by 4 questions') && (await p.textContent('#ps')).includes('used by 4 questions'), 'P1 Properties and the package panel say “used by 4 questions”');
let man = await st(() => manifestXML(P));
ok(/identifier="RES-q2"[\s\S]*?<dependency identifierref="RES-the-life-of-a-bee"/.test(man) && man.includes('type="imsqti_stimulus_xmlv3p0"'), 'P1 the manifest has the shared text as a stimulus resource and a dependency from q2 (PKG-03)');
await focusOk('path 1');

// ===== Path 2: in q2 the shared text goes left of the question =====
await openInPkg('pq', 'q2');
await p.click('[data-place="STIM-BEES"]');
ok(await p.isChecked('input[name="pl"][value="player"]'), 'P2 “Place…”: now “Where the player decides”');
await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp');
ok(await p.isChecked('input[name="pl"][value="left"]'), 'P2 ↑ picks “Left of the question”');
ok(!(await p.isDisabled('#pl-w')) && (await p.inputValue('#pl-w')) === '6' && (await p.textContent('#pl-note')).includes('left becomes above'), 'P2 width 6 of 12 by default; the dialog says what a player without layout styles does (ADR 0040)');
await p.selectOption('#pl-w', '5');
await p.click('#dlg-ok');
let x = await xmlOf('q2');
ok(x.includes('<div class="qti-layout-row">') && /qti-layout-col5">\s*<div class="qti-shared-stimulus" data-stimulus-idref="STIM-BEES"><\/div>\s*<\/div>\s*<div class="qti-layout-col7">/.test(x), 'P2 XML: the placeholder sits alone in the left column, 5 + 7 = 12 (impl §3.7.7, ADR 0040)');
ok(await p.isVisible('.paper.wide .cols .stimbox'), 'P2 the page shows the text left of the question, as students see it');
ok((await p.textContent('#pbody')).includes('left of the question') && (await p.textContent('#pbody')).includes('Without layout styles a player puts it above the question'), 'P2 Properties: “left of the question” and the fallback without layout styles');
await focusOk('path 2');

// ===== Path 3: edit the shared text in q2 and see the four questions =====
await p.focus('.stimbox[data-ref="STIM-BEES"]'); await p.keyboard.press('Enter');
ok(await p.isVisible('.editbar') && (await p.textContent('.editbar')).replace(/\s+/g, ' ').includes('used by q1 q2 q3 q4'), 'P3 Enter on the grey text edits it; the bar lists q1 q2 q3 q4 (Word: a header)');
ok(await p.isVisible('.paper.dimmed'), 'P3 the question dims while the shared text is edited');
await p.keyboard.press('End'); await p.keyboard.type('X');
ok(await p.isVisible('.warnbar') && (await p.textContent('.warnbar')).includes('used by 4 questions: q1, q2, q3, q4'), 'P3 the first keystroke is held back: “It is used by 4 questions: q1, q2, q3, q4”');
ok((await focused()) === 'w-all', 'P3 focus is on “Change it in all 4”');
ok(!(await st(() => docById('the-life-of-a-bee').blocks[1].t)).includes('X'), 'P3 nothing has changed yet');
await p.keyboard.press('Enter');
await p.keyboard.press('Control+End'); await p.keyboard.type(' Some colonies are bigger.');
ok((await st(() => docById('the-life-of-a-bee').blocks[1].t)).endsWith('Some colonies are bigger.'), 'P3 after confirming, typing changes the shared text');
await p.keyboard.press('Escape');
ok(!(await p.isVisible('.editbar')), 'P3 Esc closes the shared text, back in the question');
await openInPkg('pq', 'q4');
ok((await p.textContent('.stimbox')).includes('Some colonies are bigger.'), 'P3 q4 shows the change too');
ok((await xmlOf('q4')).includes('href="../stimuli/the-life-of-a-bee.xml"') && !(await xmlOf('q4')).includes('Some colonies'), 'P3 the text lives only in the stimulus file, the question only refers to it');
await focusOk('path 3');

// ===== Path 4: a second shared text (a table) in q3 =====
await openInPkg('pq', 'q3');
await p.click('[data-oi="0"]');
await p.keyboard.press('Control+Alt+KeyT');
ok((await p.textContent('[role="dialog"]')).includes('Bee facts') && !(await p.textContent('[role="dialog"]')).includes('The life of a bee'), 'P4 Ctrl+Alt+T lists the shared texts q3 does not use yet');
await p.click('#dlg-ok');
x = await xmlOf('q3');
ok((x.match(/<qti-assessment-stimulus-ref /g) || []).length === 2 && x.includes('href="../stimuli/bee-facts.xml"'), 'P4 q3 has two stimulus-refs');
ok((await p.locator('.stimbox').count()) === 2 && await p.isVisible('.stimbox table.facts'), 'P4 the page shows both, the table above the question');
ok((await p.textContent('#pbody')).includes('Bee facts') && (await p.textContent('#pbody')).includes('The life of a bee'), 'P4 Properties lists both shared texts');
await focusOk('path 4');

// ===== Path 5: the same scientific calculator in q1–q5, q4 brought in line =====
await p.focus('#pq'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp');
await p.keyboard.press(' ');
for (let i = 0; i < 4; i++) await p.keyboard.press('Shift+ArrowDown');
ok((await st(() => [...S.qsel].sort().join(','))) === 'q1,q2,q3,q4,q5', 'P5 Space and Shift+↓ select q1–q5 in the package');
await p.click('#selmat');
ok((await p.inputValue('#mm-calc')) === '*' && (await p.textContent('#mm-calc option:checked')).includes('Different'), 'P5 Calculator says “Different — keep each”, as Word does for mixed fonts');
ok((await p.locator('#mm-rows tr.diff').count()) === 1 && (await p.textContent('#mm-rows tr.diff')).includes('q4'), 'P5 the table marks q4 (basic) as the one that differs');
await p.focus('[data-same="q4"]'); await p.keyboard.press('Enter');
ok((await p.inputValue('#mm-calc')) === 'scientific' && (await p.locator('#mm-rows tr.diff').count()) === 0, 'P5 “Make the same”: all five scientific, “Different” is gone');
await p.click('#dlg-ok');
ok((await st(() => ['q1', 'q2', 'q3', 'q4', 'q5'].map((id) => docById(id).mat.calc).join(','))) === 'scientific,scientific,scientific,scientific,scientific', 'P5 written into each of the five questions');
ok((await xmlOf('q4')).includes('<qti-calculator-type>scientific</qti-calculator-type>'), 'P5 q4 XML: qti-calculator-type scientific');
ok((await live()).includes('5 questions now have the same materials'), 'P5 the status bar confirms');
await focusOk('path 5');
// every other material, on q6 alone
await openInPkg('pq', 'q6');
await p.click('#p-mat');
await p.selectOption('#mm-ruler', 'us'); await p.selectOption('#mm-prot', 'rad'); await p.fill('#mm-physical', 'A pair of compasses'); await p.press('#mm-physical', 'Tab');
await p.click('#dlg-ok');
x = await xmlOf('q6');
ok(x.includes('<qti-rule-system-us>') && x.includes('<qti-increment-si>') && x.includes('<qti-physical-material>A pair of compasses</qti-physical-material>'), 'Materials: ruler (inches), protractor (radians) and physical material written in the XSD order');

// ===== Path 6: find and repair the broken reference =====
ok((await p.textContent('.stimbox.broken')).includes('../stimuli/bee-life-v1.xml'), 'P6 q6 shows the missing shared text in the page, with the path');
await p.keyboard.press('F6'); await p.keyboard.press('F6');
await p.focus('#problems [data-fix^="point|q6"]');
ok((await p.textContent('#problems [data-fix^="point|q6"]')).includes('Point to “The life of a bee”'), 'P6 the STIM-01 line offers “Point to “The life of a bee””');
await p.keyboard.press('Enter');
pr = await probs();
ok(!pr.some((t) => t.startsWith('STIM-01')) && pr.some((t) => t.startsWith('PKG-03 q6')), 'P6 STIM-01 is gone; PKG-03 now says the dependency is missing (the item was imported)');
await p.focus('#problems [data-fix="dep|q6"]'); await p.keyboard.press('Enter');
pr = await probs();
ok(!pr.some((t) => / q6:/.test(t)), 'P6 “Add the dependency”: q6 has no problems left');
ok(await p.isVisible('.stimbox[data-ref="STIM-BEES"]:not(.broken)'), 'P6 q6 shows the shared text again');
await focusOk('path 6');

// ===== The other problems: CAT-03 and CAT-01 with their fix =====
await p.focus('#problems [data-fix^="file|q5"]'); await p.keyboard.press('Enter');
ok(!(await probs()).some((t) => t.startsWith('CAT-03')), 'CAT-03 “Add formula-sheet.pdf to the package” clears it');
await p.focus('#problems [data-fix^="gloss|bee-facts"]'); await p.keyboard.press('Enter');
ok(await p.isVisible('#g-def'), 'CAT-01 “Explain “drone”…” asks for the explanation');
await p.fill('#g-def', 'A male bee.'); await p.click('#dlg-ok');
ok((await probs()).length === 0 && (await p.textContent('#sb-probs')).includes('Package OK'), 'CAT-01: the glossary is added to the shared text itself; Package OK');
ok((await xmlOf('bee-facts')).includes('<qti-catalog id="glossary-drone">'), 'CAT-01: the catalog is in the stimulus');
await focusOk('problems');

// ===== The shared text's own properties =====
await openInPkg('ps', 'bee-facts');
await p.click('#pbody details.adv summary');
await p.selectOption('#s-lang', 'nl'); await p.fill('#s-label', 'Biology 2'); await p.press('#s-label', 'Tab');
x = await xmlOf('bee-facts');
ok(x.includes('label="Biology 2"') && x.includes('xml:lang="nl"') && x.includes('tool-name="QTI 3 Editor"'), 'Stimulus: language, label and tool-name in qti-assessment-stimulus');
ok((await p.textContent('.stimdoc')).includes('Insert › Question is switched off'), 'Stimulus: no questions (ADR 0015)');

// ===== Undo, paths, XML =====
await p.focus('#pq');
await p.keyboard.press('Control+z');
ok(!(await xmlOf('bee-facts')).includes('Biology 2'), 'Ctrl+Z undoes the last change');
await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z');
await st(() => { S.view = 'page'; openDoc('bee-facts'); });
const paths = await st(() => [...document.querySelectorAll('#path li')].map((li) => li.dataset.s + ':' + li.classList.contains('done')));
ok(paths.every((v) => v.endsWith('true')), 'All paths ticked: ' + paths.join(' '));
// redo the end state for the XML: Fill in all six on a clean page + the fixes
await p.reload();
await p.click('#fillall');
await st(() => { P.files.push('files/formula-sheet.pdf'); docById('bee-facts').catalogs.push({ id: 'glossary-drone', def: 'A male bee.' }); docById('q6').mat = { ...MAT0(), ruler: 'si', prot: 'deg', physical: 'A pair of compasses' }; render(); });
ok((await probs()).length === 0, '“Fill in all six” + fixes: package OK');
for (const [n, xml] of await st(() => [...ALLDOCS(P).map((d) => [d.path, docXML(d)]), ['imsmanifest.xml', manifestXML(P)]])) fs.writeFileSync(D + `${eng}-${n.replace(/\//g, '_')}`, xml);
await p.screenshot({ path: D + `${eng}-end.png` });
await st(() => openDoc('q2')); await p.screenshot({ path: D + `${eng}-q2-left.png` });
console.log('errors:', errs); ok(errs.length === 0, 'no console errors');
console.log(`${eng}: ${fails} failures`);
await b.close();
