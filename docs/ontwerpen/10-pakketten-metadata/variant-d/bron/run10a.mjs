// Paths 1 to 3, keyboard only: open a 3.0.0 package and read the report; rename and move a picture that three
// items use; a file nothing uses and a file that is missing, each solved in every way the editor offers.
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const q = (fn, ...a) => page.evaluate(fn, ...a);
const probs = () => q(() => qte.problems());
const text = (p) => q((p) => qte.text(p), p);
const status = () => page.textContent('#smsg');
const done = async (n) => t.expect(await q((n) => document.querySelector('#p' + n).classList.contains('done'), n), `path ${n} is ticked`);
const rowOf = (p) => q((p) => qte.rows().indexOf(p), p);
const cell = async (p, c) => { const r = await rowOf(p); await t.focus(`c-${r}-${c}`); return r; };
const saveOut = async (label) => { const files = await q(() => qte.saved()); for (const [p, x] of Object.entries(files)) { if (p.startsWith('usage/')) continue; const f = path.join(OUTDIR, `${engine}-${label}`, p); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, x); } return files; };

t.log('start');
t.expect((await page.textContent('#wtitle')).startsWith('Untitled package · Not saved yet'), 'a new window: “Untitled package · Not saved yet” (ADR 0012)');
t.expect((await t.check('start')) === 'empty-open', 'the empty register offers “Open a package or an item…”, with the focus on it');
await t.axe('empty package');

t.log('path 1');
t.expect((await t.key('Control+o')) === 'op-biology', 'Ctrl+O: Open, on biology-plants.zip');
await t.axe('open dialog');
t.expect((await t.key('Enter', 'open')) === 'report', 'Enter opens it; the focus is on the report');
t.expect((await page.textContent('#wtitle')).startsWith('biology-plants.zip — '), 'title bar: biology-plants.zip');
let rep = await page.textContent('#report');
t.expect(rep.includes('Made with QTI 3.0.0') && rep.includes('your zip file is not touched until you save'), 'the report says it was made with 3.0.0 and that the zip is untouched until you save');
t.expect(rep.includes('Brought up to date (4)') && rep.includes('The package said version 3.0.0; it is now 3.0.1') && rep.includes('imsqti_usagedata_xmlv3p0'), 'brought up to date: the version, the schema addresses, the type name of the Implementation Guide (PKG-02), the items (ADR 0006)');
t.expect(rep.includes('Kept as it is, without a screen for it (3)') && rep.includes('LOM annotation') && rep.includes('usage data'), 'kept without a screen: unknown LOM fields and usage data');
t.expect(rep.includes('Cannot be stored in QTI 3.0.1 (1)') && rep.includes('Language of the adaptation: nl') && rep.includes('Is an adaptation of: photosynthesis'), 'cannot be stored: the AfA DRD variant, with its values (ADR 0015 addition)');
t.expect(rep.includes('Labels that say something else than the item (2)') && rep.includes('textEntry') && rep.includes('choice'), 'labels that differ from the item: cell-2 said textEntry and time dependent (ADR 0015 open point 3)');
t.expect(/Problems \(8\)/.test(rep) && rep.includes('nothing is refused'), 'problems: 8, and the package is open all the same');
t.expect((await q(() => qte.rows())).filter((r) => r.startsWith('items/')).length === 8, 'eight items in the register');
t.expect((await q(() => qte.manifest())).includes('<schemaversion>3.0.1</schemaversion>') && !(await q(() => qte.manifest())).includes('variant'), 'in memory the package is 3.0.1, without cpext:variant (ADR 0009)');
await t.axe('report after opening');
await done(1);
t.expect((await (async () => { await t.focus('rep-probs'); return t.key('Enter', 'show problems'); })()) === 'tab-problems', '“Show the problems” opens Problems');
const p0 = await probs(); t.log('  ' + p0.join(' | '));
t.expect(p0.includes('PKG-01 error unused old-diagram.png') && p0.includes('PKG-01 error missing root.png') && p0.includes('AUTH-11 error unknown-or-reversed light-7.xml') && p0.includes('Upgrade note lost photosynthesis.xml'), 'Problems: the file nothing uses, the missing file, the wrong key, and a note for the variant');
await t.axe('problems after opening');
await t.focus('rep-reg'); t.expect((await t.key('Enter', 'register')) === 'c-0-0', '“Show the register”: focus on the first row, the package itself');
await t.axe('register');
t.expect((await page.textContent('#side')).includes('kept by the editor') && !(await page.textContent('#sheetview')).includes('imsmanifest'), 'the register has no row for the manifest; Properties of the package says the editor keeps the package list');

t.log('path 2');
await t.focus('vw-media'); await t.key('Enter', 'view');
t.expect((await q(() => qte.rows())).join() === 'media/cell.png,media/leaf.png,media/old-diagram.png', 'Show › Pictures and media: three rows');
await cell('media/cell.png', 6);
t.expect((await q(() => qte.row('media/cell.png').used)) === '3 items' && (await page.textContent('#side')).includes('cell-3.xml'), 'cell.png: used by 3 items; Properties names them');
await t.key('F2', 'rename');
t.expect((await page.textContent('#rn-h')).includes('3 files use this picture: cell-1.xml, cell-2.xml, cell-3.xml. They will point at the new name.'), 'F2: the dialog says who uses it and that they follow');
await t.axe('rename dialog');
await t.type('plant cell'); await t.key('Enter');
t.expect((await page.textContent('#dlg-note')).includes('without spaces'), 'a name with a space is refused, with the reason');
await page.fill('#rn', 'Leaf'); await t.key('Enter');
t.expect((await page.textContent('#dlg-note')).includes('differs only in capitals'), 'Leaf.png next to leaf.png is refused: one file on Windows, two in a zip (spec brief §1)');
await page.fill('#rn', 'plant-cell'); await t.key('Enter', 'rename ok');
t.expect((await status()).includes('cell.png is now media/plant-cell.png. 3 files changed with it: cell-1.xml, cell-2.xml, cell-3.xml'), 'status: renamed, three files changed with it');
for (const i of [1, 2, 3]) t.expect((await text(`items/cell-${i}.xml`)).includes('src="../media/plant-cell.png"'), `QTI: cell-${i} points at plant-cell.png`);
let m = await q(() => qte.manifest());
t.expect(!m.includes('media/cell.png') && (m.match(/<file href="media\/plant-cell.png"\/>/g) || []).length === 3, 'the manifest follows: three file entries with the new name');
t.expect((await probs()).length === p0.length, 'no new problem');
await done(2);
t.expect((await t.key('Control+z', 'undo')) !== 'BODY' && (await text('items/cell-1.xml')).includes('src="../media/cell.png"'), 'Ctrl+Z brings the old name back, in the items too');
await t.key('Control+y', 'redo');
// move to another folder
await cell('media/plant-cell.png', 0); await t.key('F2'); await t.focus('rf'); await page.fill('#rf', 'pictures/cells'); await t.key('Enter', 'move');
t.expect((await text('items/cell-2.xml')).includes('src="../pictures/cells/plant-cell.png"') && (await q(() => qte.files())).includes('pictures/cells/plant-cell.png'), 'a new folder moves the file; the items point at pictures/cells/plant-cell.png');
// rename an item: the stimulus link and the manifest follow
await t.focus('vw-all'); await t.key('Enter'); await cell('texts/photosynthesis.xml', 0); await t.key('F2'); await t.type('light-text'); await t.key('Enter', 'rename text');
t.expect((await text('items/light-6.xml')).includes('href="../texts/light-text.xml"') && (await q(() => qte.manifest())).includes('href="texts/light-text.xml"'), 'renaming a shared text: the items that use it and the manifest follow');
await t.axe('register after renaming');

t.log('path 3');
await t.focus('vw-unused'); await t.key('Enter', 'view not used');
t.expect((await q(() => qte.rows())).join() === 'texts/photosynthesis-nl.xml,media/old-diagram.png', 'Show › Not used: the Dutch text and old-diagram.png');
await cell('media/old-diagram.png', 6);
t.expect((await page.textContent('#side')).includes('Nothing uses this file.') && !!(await page.$('[data-k="pr-keep"]')), 'Properties: “Nothing uses this file”, with Keep it and Remove it');
await t.axe('not used view');
await t.focus('st-prob'); await t.key('Enter');
let i = (await probs()).findIndex((p) => p.includes('unused'));
await t.focus('pf-' + i); await t.key('Enter', 'keep');
t.expect(!(await probs()).some((p) => p.includes('unused')) && /<resource href="media\/old-diagram.png" identifier="old-diagram" type="webcontent">/.test(await q(() => qte.manifest())), '“Keep it”: the problem is gone; the file has its own entry (webcontent) in the package list');
t.expect((await q(() => qte.row('media/old-diagram.png').used)) === 'Not used', 'the register still says “Not used”: a state, not a problem');
await t.key('Control+z', 'undo');
i = (await probs()).findIndex((p) => p.includes('unused'));
await t.focus('pr-' + i); await t.key('Enter', 'remove');
t.expect(!(await q(() => qte.files())).includes('media/old-diagram.png') && !(await probs()).some((p) => p.includes('unused')), '“Remove it”: the file is out of the package');
// the missing file
await t.focus('vw-missing'); await t.key('Enter', 'view missing');
t.expect((await q(() => qte.rows())).join() === 'media/root.png' && (await q(() => qte.row('media/root.png'))).used === '1 item needs it', 'Show › Missing: root.png, 1 item needs it');
await t.axe('missing view');
await cell('media/root.png', 0);
t.expect((await t.key('Enter', 'solve')) === 'ms-add', 'Enter on the row: “root.png is missing”, on “Add the file from this computer”');
await t.axe('missing dialog');
await t.key('ArrowDown'); await t.key('ArrowDown');
t.expect((await t.check('radio')) === 'ms-drop', 'arrow keys go through the three choices');
await t.key('Enter', 'drop');
t.expect(!(await text('items/root-5.xml')).includes('root.png') && !(await probs()).some((p) => p.includes('missing')), '“Take it out of root-5.xml”: the picture is gone from the item, the problem too');
writeFileSync(path.join(OUTDIR, `${engine}-10a-root-5-without-picture.xml`), await text('items/root-5.xml'));
await t.key('Control+z', 'undo');
await t.focus('vw-missing'); await t.key('Enter'); await cell('media/root.png', 0); await t.key('Enter'); await t.key('ArrowDown'); await t.focus('ms-pick'); await page.selectOption('#ms-pick', 'media/leaf.png'); await t.focus('ms-other'); await t.key('Enter', 'use other');
t.expect((await text('items/root-5.xml')).includes('src="../media/leaf.png"') && (await q(() => qte.usedBy('media/leaf.png'))).length === 2, '“Use a picture that is in the package”: root-5 now uses leaf.png');
await t.key('Control+z', 'undo');
await t.focus('vw-missing'); await t.key('Enter'); await cell('media/root.png', 0); await t.key('Enter'); await t.key('Enter', 'add');
t.expect((await q(() => qte.files())).includes('media/root.png') && !(await probs()).some((p) => p.includes('missing')) && /<resource [^>]*identifier="root-5"[^>]*>(?:(?!<\/resource>)[\s\S])*<file href="media\/root.png"\/>/.test(await q(() => qte.manifest())), '“Add the file”: root.png is in the package and listed with root-5');
t.expect((await status()).includes('root.png added'), 'status says so');
await done(3);
// an item without a language: the content language of the package is the first proposal (ADR 0038)
i = (await probs()).findIndex((p) => p.includes('AUTH-16')); t.expect((await page.textContent(`[data-k="pf-${i}"]`)) === 'Set language: English', 'Problems, item without a language: “Set language: English”, the content language of the package (ADR 0038)');
await t.focus('pf-' + i); await t.key('Enter', 'set language');
t.expect((await text('items/seed-8.xml')).includes('xml:lang="en"') && !(await probs()).some((p) => p.includes('AUTH-16')), 'one key: seed-8 has xml:lang="en"');
await t.key('Control+z', 'undo');
await t.focus('vw-all'); await t.key('Enter');
// add files: not used yet is a state
await t.focus('tb-add'); await t.key('Enter'); await t.axe('add files dialog'); await t.key('Enter', 'add');
t.expect((await q(() => qte.row('media/stem.png').used)) === 'Not used yet' && !(await probs()).some((p) => p.includes('stem')), 'Add files: stem.png is “Not used yet”, with a “new” mark and without a problem');
t.expect((await q(() => qte.check())).filter((p) => p.includes('stem') || p.includes('file-not-in-resource')).length === 0, 'the check before saving has nothing to say about it either');
await t.axe('register with a new file');
// delete a file that is in use
await cell('media/leaf.png', 0); await t.key('Delete', 'delete');
t.expect((await page.textContent('#scrim')).includes('leaf.png is used by leaf-4.xml') && (await t.check('dlg')) === 'rm-drop', 'Delete on a file in use: the dialog names the item and asks what happens there');
await t.axe('remove dialog'); await t.key('Escape');
await t.done();
