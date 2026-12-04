// Paths 5 and 6, keyboard only: five items get the same scientific calculator from the sheet, the one that differs is
// made the same with Ctrl+D; the broken link of seals-6 is found in Problems and repaired, the missing dependency is
// added. Then the rest: ruler, protractor, other material, a copy of a shared text for one item, a stylesheet of a
// shared text, the filter of the sheet, undo. Writes every file to OUTDIR.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = (p) => page.evaluate((p) => qte.xml(p), p);
const saveAll = async (tag) => { const f = await page.evaluate(() => qte.files()); for (const [p, x] of Object.entries(f)) writeFileSync(path.join(OUTDIR, `${engine}-9b-${tag}-${p.replace(/\//g, '_')}`), x); };
const done = (n) => page.evaluate((n) => document.getElementById('p' + n).classList.add('done'), n);
const live = () => page.textContent('#smsg');
const probs = () => page.evaluate(() => qte.problems());
const comp = (id) => page.evaluate((id) => qte.item(id).comp, id);
const ITEMS = ['wadden-1', 'wadden-2', 'wadden-3', 'wadden-4', 'tides-5', 'seals-6'];
const goCol = async (label) => { const cols = await page.evaluate(() => qte.cols()); await t.key('Home'); for (let i = 0; i < cols.indexOf(label); i++) await t.key('ArrowRight'); };

// --- path 5 ------------------------------------------------------------------------------------------------------
t.log('path 5');
t.expect((await t.key('Control+Shift+K', 'sheet')).startsWith('c-'), 'Ctrl+Shift+K opens the sharing sheet, focus in the grid');
t.expect((await page.evaluate(() => qte.rows())).join() === ITEMS.join(), 'six items in the rows, in the order of the package');
await t.key('Control+Home'); await goCol('Calculator');
t.expect(await t.check('cell') === 'c-0-2', 'on wadden-1 × Calculator');
for (let i = 0; i < 4; i++) await t.key('Shift+ArrowDown');
t.expect((await page.$$('td.insel')).length === 5 && (await page.textContent('#ghint')).includes('for 5 items'), 'Shift+arrow four times: five cells; the hint says “for 5 items”');
t.expect(await t.key('Enter', 'set') === 'cm-t-scientific', 'Enter opens “Calculator for 5 items” on Scientific');
t.expect((await page.textContent('.dlg')).includes('QTI keeps it per item'), 'the dialog says that the editor writes it in each item (ADR 0015)');
await t.axe('calculator for five items dialog');
t.expect(await t.key('Enter', 'set for 5') === 'c-4-2', 'Enter sets it; the focus is back in the grid');
for (const id of ITEMS.slice(0, 5)) t.expect((await comp(id)).calc === 'Scientific', `${id}: Scientific`);
let x = await xml('items/wadden-4.xml');
t.expect(/<qti-outcome-declaration[^>]*\/>\s*<qti-companion-materials-info>\s*<qti-calculator>\s*<qti-calculator-type>scientific<\/qti-calculator-type>\s*<qti-description>A scientific calculator[^<]*<\/qti-description>\s*<\/qti-calculator>\s*<\/qti-companion-materials-info>\s*<qti-item-body>/.test(x), 'QTI: qti-companion-materials-info with qti-calculator-type (an element) and the required qti-description, before the item body');
t.expect((await page.$$('td.differs')).length === 1 && (await page.textContent('td.differs')).includes('Basic'), 'the sheet marks the one that differs: seals-6, Basic');
t.expect((await page.textContent('table.share tfoot')).includes('5 × Scientific, 1 × Basic'), 'the foot of the column counts: 5 × Scientific, 1 × Basic');
await t.axe('sheet with one cell that differs');
t.expect(await t.key('ArrowDown') === 'c-5-2', 'arrow down: seals-6');
t.expect((await page.textContent('#side')).includes('Differs from most items'), 'Properties says it differs from most items');
await t.key('Control+d', 'same as above');
t.expect((await comp('seals-6')).calc === 'Scientific' && (await page.$$('td.differs')).length === 0, 'Ctrl+D makes it the same as the cell above; nothing differs any more');
t.expect((await live()).includes('is now the same as tides-5'), 'status: seals-6 is now the same as tides-5');
const files = await page.evaluate(() => qte.files());
t.expect(ITEMS.every((id) => /<qti-calculator-type>scientific</.test(files[`items/${id}.xml`])), 'QTI: all six items have the scientific calculator');
// undo and the other way: "Make it the same as most"
await t.focus('tb-undo'); await t.key('Enter', 'undo');
t.expect((await comp('seals-6')).calc === 'Basic', 'Undo: seals-6 is Basic again');
await t.focus('c-5-2'); await t.focus('pm-usual'); await t.key('Enter', 'same as most');
t.expect((await comp('seals-6')).calc === 'Scientific', 'Properties › “Make it the same as most” does the same');
await saveAll('p5'); await done(5);

// --- path 6 ------------------------------------------------------------------------------------------------------
t.log('path 6');
t.expect((await page.textContent('#status')).includes('2 problems'), 'the status bar says 2 problems');
await t.focus('st-prob'); t.expect(await t.key('Enter', 'problems') === 'tab-problems', 'Enter on it opens Problems');
const list = await page.textContent('#panebody');
t.expect(list.includes('seals-6.xml') && list.includes('is not in the package') && list.includes('tides-5.xml'), 'Problems names the files: seals-6.xml (stimulus file not in the package) and tides-5.xml');
await t.axe('problems');
const stimAt = (await probs()).findIndex((p) => p.startsWith('STIM-01'));
await t.focus('pg-' + stimAt); t.expect(await t.key('Enter', 'go to') === 'r-wadden-old', '“Go to” opens seals-6 with the broken link selected');
t.expect((await page.textContent('.obj.lnk.broken')).includes('wadden-old.xml is not in the package'), 'the page shows where the text is missing');
await t.axe('item with a broken link');
await t.focus('pf-' + stimAt); t.expect((await t.key('Enter', 'repair')).startsWith('rp-'), '“Repair the link…” opens a dialog with the shared texts of the package');
await t.axe('repair dialog');
await t.key('ArrowUp'); await t.key('ArrowDown');
t.expect(await page.$eval('input[name="rp"]:checked', (e) => e.value) === 'stimuli/tide-table.xml', 'the first choice is a shared text of the package');
await t.key('Enter', 'repair');
x = await xml('items/seals-6.xml');
t.expect(x.includes('<qti-assessment-stimulus-ref identifier="tide-table" href="../stimuli/tide-table.xml" title="Tide table"/>') && !x.includes('wadden-old'), 'QTI: seals-6 now refers to a file that is in the package');
t.expect(/<resource identifier="seals-6"[^>]*>\s*<file[^>]*\/>\s*<dependency identifierref="tide-table"\/>/.test(await xml('imsmanifest.xml')), 'manifest: the dependency is written with it');
t.expect((await probs()).join() === 'PKG-03 warning undeclared-dependency tides-5.xml', 'rule catalog: STIM-01 is gone; PKG-03 is left');
t.expect(!(await page.evaluate(() => qte.cols())).includes('wadden-old.xml'), 'the column of the missing file is gone from the sheet');
await t.focus('pf-0'); await t.key('Enter', 'add to manifest');
t.expect(/<resource identifier="tides-5"[^>]*>\s*<file[^>]*\/>\s*<dependency identifierref="tide-table"\/>/.test(await xml('imsmanifest.xml')), '“Add it to the manifest” writes the missing dependency of tides-5');
t.expect((await probs()).length === 0 && (await page.textContent('#status')).includes('No problems'), 'rule catalog: no problems in the package');
await t.axe('no problems');
await saveAll('p6'); await done(6);

// --- the rest ----------------------------------------------------------------------------------------------------
t.log('ruler, protractor, other material');
await t.key('Control+Shift+K'); await t.key('Control+Home'); await goCol('Ruler');
t.expect(await t.key('Enter', 'ruler') === 'cm-s-si', 'Enter in the Ruler column opens the Ruler dialog on Metric');
await t.axe('ruler dialog');
await t.key('Enter', 'set');
x = await xml('items/wadden-1.xml');
t.expect(/<\/qti-calculator>\s*<qti-rule>\s*<qti-description>[^<]+<\/qti-description>\s*<qti-rule-system-si>\s*<qti-minimum-length>30<\/qti-minimum-length>\s*<qti-minor-increment unit="Millimeter">1<\/qti-minor-increment>\s*<qti-major-increment unit="Centimeter">1<\/qti-major-increment>/.test(x), 'QTI: qti-rule after the calculator, system SI, minimum length without a unit, increments with a unit');
await t.key('Enter'); await t.focus('cm-s-us'); await t.key('Space');
t.expect((await page.$eval('#cm-majoru', (e) => e.value)) === 'Foot' && (await page.$eval('#cm-minoru', (e) => e.value)) === 'Inch', 'US units: the unit lists change to inch, foot, yard, mile');
await page.fill('#cm-min', '0'); await t.focus('cm-ok'); await t.key('Enter');
t.expect((await page.textContent('#cm-note')).includes('whole number, 1 or more'), 'a length of 0 is refused in the dialog');
await page.fill('#cm-min', '1'); await t.focus('cm-ok'); await t.key('Enter');
t.expect(/<qti-rule-system-us>\s*<qti-minimum-length>1<\/qti-minimum-length>\s*<qti-minor-increment unit="Inch">/.test(await xml('items/wadden-1.xml')), 'QTI: qti-rule-system-us with US units');
await t.key('ArrowRight'); await t.key('Enter'); await t.axe('protractor dialog'); await t.key('Enter');
await t.key('ArrowRight'); await t.key('Enter'); await page.fill('#cm-desc', 'An atlas'); await t.focus('cm-ok'); await t.key('Enter');
x = await xml('items/wadden-1.xml');
t.expect(/<\/qti-rule>\s*<qti-protractor>\s*<qti-description>[^<]+<\/qti-description>\s*<qti-increment-us>\s*<qti-minor-increment unit="Degree">1<\/qti-minor-increment>\s*<qti-major-increment unit="Degree">10<\/qti-major-increment>\s*<\/qti-increment-us>\s*<\/qti-protractor>\s*<qti-physical-material>An atlas<\/qti-physical-material>/.test(x), 'QTI: protractor and physical material follow, in the fixed order');
await t.key('Delete', 'clear');
t.expect(!(await xml('items/wadden-1.xml')).includes('qti-physical-material'), 'Delete clears the cell');
// companion materials from the item itself
await t.focus('rh-1'); await t.key('Enter', 'open wadden-2'); await t.focus('q');
await t.focus('pc-rule'); await t.key('Enter'); await t.key('Enter'); await page.waitForTimeout(60);
t.expect((await comp('wadden-2')).rule.startsWith('30 centimeter'), 'in an item: Properties › Companion materials › Ruler › Add… does the same for one item');
await t.axe('item properties with companion materials');
t.expect((await page.evaluate(() => qte.reread())).length === 0, 'every file reads back to the same QTI');
await saveAll('materials');

t.log('a copy for one item, stylesheet, filter');
// a shared text used by more items: make a copy for one
await t.key('Control+Shift+K'); await t.key('Control+Home'); await t.key('Home'); await t.key('ArrowDown'); await t.key('ArrowDown'); await t.key('Space', 'link wadden-3 to the table');
t.expect((await page.evaluate(() => qte.usedBy('stimuli/tide-table.xml'))).join() === 'wadden-3,tides-5,seals-6', 'the tide table is used by three items');
await t.focus('ch-0'); await t.key('Enter', 'open the table');
await t.focus('b1'); t.expect((await t.key('Enter', 'into the table')).startsWith('tc-1-h-0'), 'Enter on the table goes into its first cell');
await t.key('Tab'); await t.key('Tab'); await t.key('Tab'); await t.key('Tab');
t.expect(await t.check('cell') === 'tc-1-0-1', 'Tab goes from cell to cell');
await t.type('4');
await t.focus('gd-2'); await t.key('Space'); await t.key('Enter', 'copy for seals-6');
t.expect((await page.evaluate(() => qte.stims())).includes('stimuli/tide-table-seals-6.xml') && (await page.evaluate(() => qte.usedBy('stimuli/tide-table.xml'))).join() === 'wadden-3,tides-5', '“Only in seals-6”: a copy is made; the table itself keeps two items');
t.expect((await page.textContent('.usedbar')).includes('Used by 1 item'), 'the copy is open and says: used by 1 item');
await t.type('9');
t.expect((await xml('stimuli/tide-table-seals-6.xml')).includes('<td>03:109</td>') && (await xml('stimuli/tide-table.xml')).includes('<td>03:10</td>'), 'typing changes the copy, not the table of the other items');
await t.key('Escape');
t.expect((await xml('items/seals-6.xml')).includes('href="../stimuli/tide-table-seals-6.xml"') && /<resource identifier="seals-6"[^>]*>\s*<file[^>]*\/>\s*<dependency identifierref="tide-table-seals-6"\/>/.test(await xml('imsmanifest.xml')), 'QTI: seals-6 refers to the copy; the manifest follows');
// a stylesheet for the shared text only
await t.focus('sum-css'); await t.key('Enter'); await t.focus('css-new'); await t.type('styles/reading.css'); await t.key('Enter', 'add stylesheet'); await page.waitForTimeout(80);
t.expect(/<qti-assessment-stimulus [^>]*>\s*<qti-stylesheet href="styles\/reading.css" type="text\/css"\/>\s*<qti-stimulus-body>/.test(await xml('stimuli/tide-table-seals-6.xml')), 'QTI: qti-stylesheet in the shared text, before the body');
t.expect((await page.textContent('#side')).includes('styles this text only'), 'Properties says it styles this text only');
const p2 = await probs(); t.log('  problems with a stylesheet that is not in the package: ' + p2.join(' | '));
t.expect(p2.length >= 1, 'the rule catalog reports the stylesheet file that is not in the package');
await t.axe('shared text with a stylesheet');
await t.focus('css-del-0'); await t.key('Enter', 'remove stylesheet');
t.expect((await probs()).length === 0, 'removed again: no problems');
// title of a shared text follows in the links
await t.focus('st-title'); await page.fill('#st-title', 'Tide table for seals'); await t.key('Tab'); await page.waitForTimeout(80);
t.expect((await xml('items/seals-6.xml')).includes('title="Tide table for seals"'), 'a new title of the shared text is written in the link of the item too');
// the sheet: filter and "items that use"
await t.key('Control+Shift+K');
await t.focus('su'); await page.selectOption('#su', 'stimuli/tide-table.xml'); await page.waitForTimeout(60);
t.expect((await page.evaluate(() => qte.rows())).join() === 'wadden-3,tides-5', 'Show › Items that use “Tide table”: two rows');
await page.selectOption('#su', ''); await t.focus('sf'); await t.type('wadden'); await page.waitForFunction(() => qte.rows().length === 4, null, { timeout: 3000 }).catch(() => {});
t.expect((await page.evaluate(() => qte.rows())).length === 4, 'Filter “wadden”: four rows');
await t.axe('sheet filtered');
await page.fill('#sf', ''); await t.focus('pkgf'); await t.type('tide'); await page.waitForFunction(() => document.querySelector('#pkgf').value === 'tide', null, { timeout: 3000 }).catch(() => {});
t.expect((await page.$$eval('#pkg .pkgf .pn', (es) => es.map((e) => e.textContent).join())) === 'wadden-4.xml,tides-5.xml,tide-table.xml,tide-table-seals-6.xml', 'the package pane filters files too, on name and title: wadden-4 (“the tide”), tides-5 and the two tide tables');
await page.fill('#pkgf', '');
await t.focus('view-xml'); await t.key('Enter'); await t.axe('manifest as QTI');
t.expect((await page.textContent('pre.xml')).includes('<manifest'), 'QTI view from the sheet shows the manifest, read-only');
t.expect((await page.evaluate(() => qte.reread())).length === 0, 'every file reads back to the same QTI');
await saveAll('rest');
await t.done();
