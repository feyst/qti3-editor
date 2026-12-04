// Paths 1 to 4, keyboard only: the reading text of wadden-1 becomes a shared text and is linked to three more items
// in the sheet; in wadden-2 it goes left of the question (ADR 0040); the text is changed in its source after the
// "used by 4 items" question; wadden-3 gets a second shared text (the tide table). Writes every file to OUTDIR.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = (p) => page.evaluate((p) => qte.xml(p), p);
const saveAll = async (tag) => { const f = await page.evaluate(() => qte.files()); for (const [p, x] of Object.entries(f)) writeFileSync(path.join(OUTDIR, `${engine}-9a-${tag}-${p.replace(/\//g, '_')}`), x); };
const done = (n) => page.evaluate((n) => document.getElementById('p' + n).classList.add('done'), n);
const live = () => page.textContent('#smsg');
const used = (p) => page.evaluate((p) => qte.usedBy(p), p);
const WAD = 'stimuli/the-wadden-sea.xml';

// --- path 1 ------------------------------------------------------------------------------------------------------
t.log('path 1');
await t.axe('item with its own reading text');
t.expect((await page.evaluate(() => qte.problems())).sort().join(' | ') === 'PKG-03 warning undeclared-dependency tides-5.xml | STIM-01 error file-missing seals-6.xml', 'the package starts with two problems from the rule catalog: STIM-01 (seals-6) and PKG-03 (tides-5)');
await t.focus('b0');
await t.key('Shift+ArrowDown'); await t.key('Shift+ArrowDown');
t.expect((await page.$$('.pblock.is-sel')).length === 3 && (await live()).includes('3 paragraphs selected'), 'Shift+arrow selects the heading and the two paragraphs (announced)');
t.expect(await t.key('Control+Shift+M', 'share text') === 'sh-title', 'Ctrl+Shift+M opens “Make a shared text” with the focus on the title');
t.expect(await page.inputValue('#sh-title') === 'The Wadden Sea', 'the title is proposed from the heading');
await t.axe('make a shared text dialog');
t.expect(await t.key('Enter', 'make') === 'info-sheet', 'Enter makes it; the focus is on “Use it in other items…”');
t.expect((await page.evaluate(() => qte.stims())).includes(WAD), 'the package has a new file stimuli/the-wadden-sea.xml');
let s = await xml(WAD);
t.expect(/<qti-assessment-stimulus [^>]*identifier="the-wadden-sea" title="The Wadden Sea"/.test(s) && /<qti-stimulus-body>\s*<h2>The Wadden Sea<\/h2>\s*<p>The Wadden Sea is a shallow sea[^<]*<\/p>\s*<p>Millions of birds/.test(s), 'QTI: qti-assessment-stimulus with the heading and both paragraphs in qti-stimulus-body');
let x = await xml('items/wadden-1.xml');
t.expect(x.includes('<qti-assessment-stimulus-ref identifier="the-wadden-sea" href="../stimuli/the-wadden-sea.xml" title="The Wadden Sea"/>'), 'QTI: wadden-1 has a qti-assessment-stimulus-ref with a relative href');
t.expect(/<qti-item-body>\s*<div class="qti-shared-stimulus" data-stimulus-idref="the-wadden-sea"><\/div>\s*<qti-choice-interaction/.test(x) && !x.includes('shallow sea'), 'QTI: the text is gone from the item body; a docking div holds its place (ADR 0015)');
let m = await xml('imsmanifest.xml');
t.expect(/<resource identifier="the-wadden-sea" type="imsqti_stimulus_xmlv3p0" href="stimuli\/the-wadden-sea.xml">/.test(m) && /<resource identifier="wadden-1"[^>]*>\s*<file href="items\/wadden-1.xml"\/>\s*<dependency identifierref="the-wadden-sea"\/>/.test(m), 'manifest: the shared text is a stimulus resource and wadden-1 depends on it (PKG-03)');
t.expect((await page.textContent('.obj.lnk')).includes('shallow sea') && (await page.textContent('.obj.lnk .otab')).includes('used by 1 item'), 'on the page the text still stands where it stood, now as a linked object “used by 1 item”');
await t.axe('item with a linked shared text');
// use it in three more items: the sheet
t.expect(await t.key('Enter', 'use it in other items') === 'c-0-1', 'the button opens the sharing sheet on the cell wadden-1 × The Wadden Sea');
t.expect((await page.evaluate(() => qte.cols())).join() === 'Tide table,The Wadden Sea,wadden-old.xml,Calculator,Ruler,Protractor,Other material', 'the sheet has a column per shared text, one for the missing file, and four for companion materials');
await t.axe('sharing sheet');
t.expect(await t.key('ArrowDown') === 'c-1-1', 'arrow down: wadden-2');
await t.key('Shift+ArrowDown'); await t.key('Shift+ArrowDown');
t.expect((await page.$$('td.insel')).length === 3, 'Shift+arrow twice: three cells selected (wadden-2, -3, -4)');
await t.key('Space', 'link');
t.expect((await used(WAD)).join() === 'wadden-1,wadden-2,wadden-3,wadden-4', 'Space links the text to all three: used by wadden-1 to wadden-4');
t.expect((await live()).includes('Used by 4 items now'), 'status: used by 4 items now');
x = await xml('items/wadden-3.xml'); m = await xml('imsmanifest.xml');
t.expect(x.includes('<qti-assessment-stimulus-ref identifier="the-wadden-sea" href="../stimuli/the-wadden-sea.xml"') && !x.includes('data-stimulus-idref'), 'QTI: wadden-3 has the reference and no docking element: the player decides the place');
t.expect((m.match(/<dependency identifierref="the-wadden-sea"\/>/g) || []).length === 4, 'manifest: four items depend on the shared text');
t.expect((await page.textContent('table.share tfoot')).includes('4 of 6'), 'the foot of the column says 4 of 6');
t.expect((await page.evaluate(() => qte.reread())).length === 0, 'every file reads back to the same QTI');
await saveAll('p1'); await done(1);

// --- path 2 ------------------------------------------------------------------------------------------------------
t.log('path 2');
await t.key('ArrowUp'); await t.key('ArrowUp');
t.expect(await t.check('cell') === 'c-1-1', 'back on wadden-2 × The Wadden Sea');
t.expect(await t.key('Enter', 'open item') === 'r-the-wadden-sea', 'Enter opens wadden-2 with the shared text selected');
t.expect((await page.textContent('.obj.lnk .otab')).includes('the player decides where it goes'), 'the linked text says: the player decides where it goes');
await t.focus('pl-left'); await t.key('Space', 'left'); await page.waitForTimeout(80);
x = await xml('items/wadden-2.xml');
t.expect(/<qti-item-body>\s*<div class="qti-layout-row">\s*<div class="qti-layout-col6">\s*<div class="qti-shared-stimulus" data-stimulus-idref="the-wadden-sea"><\/div>\s*<\/div>\s*<div class="qti-layout-col6">\s*<qti-choice-interaction/.test(x), 'QTI: qti-layout-row with two qti-layout-col6; the docking div in the left one, the question in the right one (ADR 0040, impl §3.7.7)');
const box = async (sel) => (await (await page.$(sel)).boundingBox());
t.expect((await box('.scol')).x < (await box('.qcol')).x, 'on the page the text stands left of the question');
await page.selectOption('#pl-w', '4'); await page.waitForTimeout(80);
x = await xml('items/wadden-2.xml');
t.expect(x.includes('<div class="qti-layout-col4">') && x.includes('<div class="qti-layout-col8">'), 'Width “A third”: qti-layout-col4 and qti-layout-col8');
await t.axe('item, text left of the question');
await t.focus('pl-right'); await t.key('Space'); await page.waitForTimeout(80);
x = await xml('items/wadden-2.xml');
t.expect(x.indexOf('qti-layout-col8') < x.indexOf('qti-layout-col4') && (await box('.scol')).x > (await box('.qcol')).x, '“Right of the question” swaps the columns, in the QTI and on the page');
await t.focus('pl-here'); await t.key('Space'); await page.waitForTimeout(80);
t.expect(/<qti-item-body>\s*<div class="qti-shared-stimulus" data-stimulus-idref="the-wadden-sea"><\/div>\s*<qti-choice-interaction/.test(await xml('items/wadden-2.xml')), '“In the text, at a fixed spot”: only the docking div, no layout row');
await t.focus('pl-left'); await t.key('Space'); await page.waitForTimeout(80);
await page.selectOption('#pl-w', '6'); await page.waitForTimeout(80);
await t.focus('tb-student'); await t.key('Enter', 'student view');
t.expect((await page.$eval('.obj.lnk .otab', (e) => getComputedStyle(e).display)) === 'none', '“As the student sees it” hides the editor labels');
await t.axe('item as the student sees it');
await t.key('Enter', 'labels back');
t.expect((await page.evaluate(() => qte.item('wadden-2').refs)).join() === 'the-wadden-sea:left', 'wadden-2: the text is left of the question');
t.expect((await page.evaluate(() => qte.reread())).length === 0, 'the layout form is recognised when the file is read again');
await saveAll('p2'); await done(2);

// --- path 3 ------------------------------------------------------------------------------------------------------
t.log('path 3');
await t.focus('r-the-wadden-sea');
t.expect(await t.key('Enter', 'open source') === 'b0', 'Enter on the linked text opens its source: the shared text as its own document');
t.expect((await page.textContent('.usedbar')).replace(/\s+/g, ' ').includes('Used by 4 items') && (await page.$$eval('.usedbar .link', (b) => b.map((e) => e.textContent).join())) === 'wadden-1,wadden-2,wadden-3,wadden-4', 'a bar above the text names the four items that use it');
t.expect((await page.textContent('#side')).includes('wadden-2 — left of the question') && (await page.textContent('#side')).includes('wadden-1 — in the text'), 'Properties lists them with the place in each item');
await t.axe('shared text document');
await t.key('ArrowDown'); t.expect(await t.key('Enter', 'edit') === 'bt-1', 'Enter puts the caret in the first paragraph');
const before = await xml(WAD);
await t.type('x');
t.expect(await t.check('guard') === 'gd-all', 'the first key does not change the text: a question appears, on “The text in all 4 items”');
t.expect((await xml(WAD)) === before, 'nothing has changed yet');
const g = await page.textContent('.dlg');
t.expect(g.includes('used by 4 items') && ['wadden-1', 'wadden-2', 'wadden-3', 'wadden-4'].every((i) => g.includes(i)) && g.includes('make a copy for that item'), 'it names the four items and offers a copy for one item instead');
await t.axe('used by four items dialog');
t.expect(await t.key('Enter', 'go on') === 'bt-1', 'Enter: go on; the caret is back in the paragraph');
await t.type(' Seals eat fish.');
await t.key('Escape');
s = await xml(WAD);
t.expect(s.includes('fall dry. These mudflats are full of worms, shellfish and crabs. Seals eat fish.</p>'), 'QTI: the shared text has the new sentence');
await t.focus('b2'); await t.key('Enter'); await t.type('!');
t.expect(await t.check('no second question') === 'bt-2', 'the question is asked once per text, not for every key');
await t.key('Escape');
await t.focus('ub-2'); await t.key('Enter', 'open wadden-3');
t.expect((await page.textContent('.obj.lnk')).includes('Seals eat fish.'), 'wadden-3 shows the changed text');
t.expect(!(await xml('items/wadden-3.xml')).includes('Seals eat fish'), 'QTI: the item file itself did not change');
await saveAll('p3'); await done(3);

// --- path 4 ------------------------------------------------------------------------------------------------------
t.log('path 4');
t.expect((await t.key('Control+Shift+K', 'sheet')).startsWith('c-'), 'Ctrl+Shift+K opens the sharing sheet');
await t.key('Control+Home'); await t.key('Home'); await t.key('ArrowDown'); await t.key('ArrowDown');
t.expect(await t.check('cell') === 'c-2-0', 'on wadden-3 × Tide table');
await t.key('Space', 'link the table');
t.expect((await page.evaluate(() => qte.item('wadden-3').refs)).join() === 'the-wadden-sea:player,tide-table:player', 'Space: wadden-3 now has two shared texts');
x = await xml('items/wadden-3.xml');
t.expect(/<qti-assessment-stimulus-ref identifier="the-wadden-sea"[^>]*\/>\s*<qti-assessment-stimulus-ref identifier="tide-table" href="..\/stimuli\/tide-table.xml" title="Tide table"\/>/.test(x), 'QTI: two qti-assessment-stimulus-ref in wadden-3');
t.expect(/<resource identifier="wadden-3"[^>]*>\s*<file[^>]*\/>\s*<dependency identifierref="the-wadden-sea"\/>\s*<dependency identifierref="tide-table"\/>/.test(await xml('imsmanifest.xml')), 'manifest: wadden-3 depends on both');
t.expect(await t.key('Enter', 'open item') === 'r-tide-table', 'Enter opens wadden-3 with the table selected');
t.expect((await page.$$('.obj.lnk')).length === 2 && (await page.$$('.obj.lnk table.stbl')).length === 1, 'the page shows both: the text and the tide table');
await t.axe('item with two shared texts');
// two texts beside the question: one column with both docks (ADR 0040, 5)
await t.focus('pl-left'); await t.key('Space'); await page.waitForTimeout(80);
await t.focus('r-the-wadden-sea'); await t.focus('pl-left'); await t.key('Space'); await page.waitForTimeout(80);
x = await xml('items/wadden-3.xml');
t.expect(/<div class="qti-layout-col6">\s*<div class="qti-shared-stimulus" data-stimulus-idref="the-wadden-sea"><\/div>\s*<div class="qti-shared-stimulus" data-stimulus-idref="tide-table"><\/div>\s*<\/div>/.test(x), 'both left: one column with two docking divs, in the order of the references');
t.expect((await page.evaluate(() => qte.reread())).length === 0, 'read back the same');
// link from the item itself, and remove with Delete
await t.focus('doc-1'); await t.key('Enter');
await t.focus('q');
await t.key('Alt+i'); await t.key('ArrowDown');
t.expect((await page.evaluate(() => document.activeElement.textContent)).includes('Existing shared text'), 'Insert › Existing shared text…');
await t.key('Enter'); await t.axe('use a shared text dialog');
t.expect(await t.key('Enter', 'use it') === 'r-tide-table', 'Enter links the tide table to wadden-1 and selects it');
t.expect(await t.key('Delete', 'remove') !== 'BODY' && (await page.evaluate(() => qte.item('wadden-1').refs)).join() === 'the-wadden-sea:here', 'Delete removes the link again (the text stays in the package)');
t.expect((await used('stimuli/tide-table.xml')).join() === 'wadden-3,tides-5', 'the tide table is used by wadden-3 and tides-5');
t.expect((await page.evaluate(() => qte.problems())).length === 2, 'still the two problems of the start; nothing new');
// review of the spec analyst (ADR 0038, ADR 0040 point 4)
const src = await xml('items/wadden-2.xml');
let pr = await page.evaluate((x) => qte.probe(x.replace(/ xml:lang="[^"]*"/, '')), src);
t.expect(pr.lang === null && !pr.out.includes('xml:lang'), 'ADR 0038: an item without xml:lang is written without it, never with a guessed language');
pr = await page.evaluate((x) => qte.probe(x.replace(/ xml:lang="[^"]*"/, ' xml:lang=""')), src);
t.expect(pr.lang === '' && pr.out.includes('xml:lang=""'), 'ADR 0016: xml:lang="" (unknown, on purpose) is kept and written back');
pr = await page.evaluate((x) => qte.probe(x.replace(/<qti-item-body>[\s\S]*?(<qti-choice-interaction[\s\S]*<\/qti-choice-interaction>)[\s\S]*<\/qti-item-body>/, '<qti-item-body><div class="qti-layout-row"><div class="qti-layout-col5 qti-shared-stimulus" data-stimulus-idref="the-wadden-sea"/><div class="qti-layout-col7">$1</div></div></qti-item-body>')), src);
t.expect(pr.refs === 'the-wadden-sea:left' && pr.w === 5, 'ADR 0040 point 4: the docking div with the column class on the same element is read as Left, width 5');
t.expect(/<div class="qti-layout-col5">\s*<div class="qti-shared-stimulus" data-stimulus-idref="the-wadden-sea"><\/div>\s*<\/div>/.test(pr.out), 'and written in the nested form of ADR 0040');
await saveAll('p4'); await done(4);
await t.done();
