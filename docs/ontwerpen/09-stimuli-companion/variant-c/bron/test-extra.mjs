// The shared text as its own document, style sheet and catalog only for it, places, removing, tools over questions, PKG-03, axe.
//   node test-extra.mjs [chromium|webkit]     Output: out/extra-<engine>/…, out/*.png
import { mkdirSync, writeFileSync } from 'node:fs';
import { open, OUT, axeSrc } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, M } = await open(eng);
await p.evaluate(axeSrc());
let axeBad = 0, axeN = 0;
const axe = async name => { axeN++; const r = await p.evaluate(async () => (await window.axe.run(document.getElementById('win'))).violations.map(v => v.impact + ' ' + v.id + ' x' + v.nodes.length + ': ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | '))); if (r.length) { axeBad++; console.log('axe  ' + name + '\n       ' + r.join('\n       ')); } };
const shot = n => p.screenshot({ path: OUT + '/' + n + '-' + eng + '.png' });
const rules = () => p.evaluate(() => [...new Set(window.__qe.model().map(q => q.rule))].sort().join(','));
const xml = path => p.evaluate(x => window.__qe.xml(x), path);
const man = () => p.evaluate(() => window.__qe.manifest());
try {
  await axe('start'); await shot('start');
  await p.focus('#b1'); await K('Control+Alt+h'); await axe('make shared text'); await p.fill('#ms-t', 'The tide'); await K('Enter');
  await p.click('#sh-more-the-tide'); await axe('use in more questions'); await p.check('#mq-list input[value="q2"]'); await p.check('#mq-list input[value="q3"]'); await K('Enter');
  ok('one paragraph made shared, used by three questions', await M('function (M) { return M.stims[1].blocks.length === 1 && M.items.filter(function (i) { return i.refs.length; }).length === 4; }'));
  await axe('question with a shared text'); await shot('question');
  // ---- places
  await p.selectOption('#sh-pl-the-tide', 'right'); ok('to the right: the question first, the shared text in the second half', /<qti-item-body>\s*<div class="qti-layout-row">\s*<div class="qti-layout-col6">[\s\S]*<qti-choice-interaction[\s\S]*<\/div>\s*<div class="qti-layout-col6">\s*<div class="qti-shared-stimulus" data-stimulus-idref="the-tide"><\/div>\s*<\/div>\s*<\/div>\s*<\/qti-item-body>/.test(await xml('items/q1.xml')), await xml('items/q1.xml'));
  await p.selectOption('#pr-width', '4'); { const x1 = await xml('items/q1.xml'); ok('width a third: col8 for the question, col4 for the shared text; said what a player without layout does', /<div class="qti-layout-col8">[\s\S]*<div class="qti-layout-col4">\s*<div class="qti-shared-stimulus"/.test(x1) && /shows the shared text below the question/.test(await p.textContent('#pb-p')), await live()); }
  await p.selectOption('#pr-width', '6');
  await axe('two columns'); await shot('columns');
  await p.selectOption('#sh-pl-the-tide', ''); ok('“where the test player decides”: no place is written, the reference stays', !/data-stimulus-idref/.test(await xml('items/q1.xml')) && /<qti-assessment-stimulus-ref identifier="the-tide"/.test(await xml('items/q1.xml')) && /Nothing about its place is written/.test(await live()));
  await p.selectOption('#sh-pl-the-tide', 'here');
  // ---- the shared text as its own document: style sheet and catalog only for it
  await p.click('#sh-open-the-tide'); ok('opened on its own: the band says which questions use it, each a link', /used by 3 questions/.test(await p.textContent('#band')) && await p.locator('#band [data-open]').count() === 3);
  await axe('shared text on its own'); await shot('stimulus');
  await p.selectOption('#q-ss', 'styles/reading.css'); const ms = await live(); await p.selectOption('#q-sg', 'media/tide-ngt.mp4');
  let sx = await xml('stimuli/the-tide.xml');
  ok('XML: the style sheet and the catalog with the video are in the stimulus file, and say they are only for it', /<qti-stylesheet href="..\/styles\/reading.css" type="text\/css"\/>\s*<qti-stimulus-body data-catalog-idref="cat-the-tide">/.test(sx) && /<qti-catalog-info>\s*<qti-catalog id="cat-the-tide">\s*<qti-card support="sign-language">\s*<qti-file-href mime-type="video\/mp4">..\/media\/tide-ngt.mp4</.test(sx) && /applies to this shared text only/.test(ms) && !/reading.css|tide-ngt/.test(await xml('items/q1.xml')));
  ok('the model: catalog and files hold (CAT-01, CAT-03), and the package lists both files with the stimulus', !/CAT-0/.test(await rules()) && /styles\/reading.css/.test(await man()) && /media\/tide-ngt.mp4/.test(await man()), await rules());
  await p.fill('#q-ti', ''); await p.press('#q-ti', 'Enter'); ok('a shared text needs a title', /needs a title/.test(await live()));
  await p.fill('#q-id', 'q1'); await p.press('#q-id', 'Enter'); ok('an identifier that exists in the package is refused', /already used in the package/.test(await live()));
  await p.fill('#q-lb', 'draft 2'); await p.press('#q-lb', 'Enter'); ok('an author label also writes the name of the tool', /label="draft 2" tool-name="QTI Editor" tool-version="0.1"/.test(await xml('stimuli/the-tide.xml')));
  await p.focus('#s-the-tide-b1'); await p.keyboard.press('End'); await T(' It never stops.'); ok('typing in the shared text says which questions change', /You are changing “The tide” for 3 questions/.test(await live()));
  await K('Control+z'); ok('Ctrl+Z takes the change in the shared text back', !/It never stops/.test(await xml('stimuli/the-tide.xml')), await live());
  await p.click('#showqn'); await axe('properties with QTI names'); await p.click('#showqn');
  // ---- a question from another package: its dependency is missing (PKG-03), one click adds it
  await p.evaluate(() => { window.__qe.M().items[1].noDeps = true; }); await p.click('#pk-item-q2');
  ok('a question whose use of the shared text is not in the package list: PKG-03 from the model, with a way out', /PKG-03/.test(await rules()) && /Add it to the list of the package/.test(await p.textContent('#problems')), await p.textContent('#problems'));
  await axe('problem with a fix'); await shot('problems');
  await p.click('#problems button:has-text("Add it to the list")'); ok('“Add it to the list of the package”: gone', !/PKG-03/.test(await rules()) && /now lists what Tide 2: how often uses/.test(await live()));
  // ---- removing, and the same text cannot be linked twice
  await p.focus('#sh-the-tide'); await K('Delete'); ok('Delete on the shared text takes it out of this question only', /no longer used by this question; it stays in the package for 2 other questions/.test(await live()) && !/stimulus-ref/.test(await xml('items/q2.xml')));
  await K('Control+z'); ok('Ctrl+Z puts it back', /stimulus-ref/.test(await xml('items/q2.xml')));
  await p.click('#pk-item-q6'); await p.selectOption('#sh-fix-old-text', 'tide-table'); await p.click('#sh-fixgo-old-text'); await K('Control+Alt+i'); await K('Enter');
  await p.click('#pk-item-q6'); ok('question 6: repaired with the table, and the other text added', await M('function (M) { return M.items[5].refs.length === 2; }'));
  ok('Insert shared text has nothing left to offer and says so', await (async () => { await K('Control+Alt+i'); return /already uses every shared text/.test(await live()); })());
  // ---- tools over all questions
  await p.fill('#pkg-filter', 'spring'); ok('the filter of the package', await p.locator('#pkglist [data-pk]').count() === 1); await p.fill('#pkg-filter', '');
  await p.click('#tools-btn'); ok('nothing selected: the table is for all six questions', /all 6 questions/.test(await p.textContent('.docline')) && await p.locator('#ttab tbody tr').count() === 6);
  await axe('tools table'); await shot('tools');
  await p.click('#ta-calc-go'); ok('“Give it” without a choice is refused', /Choose the kind of calculator/.test(await live()));
  await p.click('#ta-ruler'); await p.click('#ta-sheet'); await p.fill('#tc-desk-q3', 'scrap paper'); await p.press('#tc-desk-q3', 'Enter'); await p.uncheck('#tc-ruler-q4');
  ok('a ruler and the formula sheet for all; two cells differ now (one desk, one ruler) plus the calculator of question 5', await p.evaluate(() => document.querySelectorAll('#ttab td.differs').length === 3), await p.textContent('#tdiff'));
  await shot('differs'); await axe('tools that differ');
  await p.click('#same-all'); ok('“Make them all the same”: the usual value wins in every column', /All 6 questions now have the same tools/.test(await live()) && await p.evaluate(() => document.querySelectorAll('#ttab td.differs').length === 0));
  let x = await xml('items/q3.xml'); ok('XML: ruler and file in each question, in the order of the schema; the file is in the package once', /<qti-companion-materials-info>\s*<qti-rule>[\s\S]*<qti-digital-material mime-type="application\/pdf" label="Formula sheet">\s*<qti-file-href>..\/docs\/formula-sheet.pdf<\/qti-file-href>/.test(x) && ((await man()).match(/<file href="docs\/formula-sheet.pdf"\/>/g) || []).length === 1);
  ok('the model has no problems for the whole package', (await rules()) === '', await rules() + ' ' + await p.textContent('#problems'));
  await p.click('.views [data-view="xml"]'); ok('XML of “Tools”: the list of the package as the model writes it', /<manifest /.test(await p.textContent('#altview')) && /imsqti_stimulus_xmlv3p0/.test(await p.textContent('#altview'))); await axe('XML view'); await p.click('.views [data-view="page"]');
  const dir = OUT + '/extra-' + eng; mkdirSync(dir, { recursive: true }); for (const f of ['items/q1.xml', 'items/q3.xml', 'items/q6.xml', 'stimuli/the-tide.xml']) writeFileSync(dir + '/' + f.replace('/', '-'), await xml(f)); writeFileSync(dir + '/imsmanifest.xml', await man());
} catch (e) { st.fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await shot('fail-extra'); }
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok', '· axe:', axeN, 'states,', axeBad, 'with violations · errors', JSON.stringify(errs));
await b.close();
process.exit(st.fails || axeBad || errs.length ? 1 : 0);
