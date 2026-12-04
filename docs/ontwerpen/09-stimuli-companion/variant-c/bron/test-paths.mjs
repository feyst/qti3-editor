// The six paths of the brief, keyboard only (no mouse, no programmatic focus). The package and the check are the QTI model's.
//   node test-paths.mjs [chromium|webkit]     Output: out/<engine>/… (the whole package as files)
import { mkdirSync, writeFileSync } from 'node:fs';
import { open, OUT } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, tabTo, M } = await open(eng);
const id = re => new Function('return ' + re + '.test(document.activeElement.id)');
const done = () => p.evaluate(() => [...document.querySelectorAll('#path li.done')].map(l => l.dataset.s).join(','));
const rules = () => p.evaluate(() => [...new Set(window.__qe.model().map(q => q.rule))].sort().join(','));
const xml = path => p.evaluate(x => window.__qe.xml(x), path);
const save = async name => { for (const f of ['items/q1.xml', 'items/q2.xml', 'items/q5.xml', 'items/q6.xml', 'stimuli/the-tide.xml', 'stimuli/tide-table.xml']) { const x = await xml(f); if (x) { mkdirSync(OUT + '/' + name + '-' + eng, { recursive: true }); writeFileSync(OUT + '/' + name + '-' + eng + '/' + f.replace('/', '-'), x); } } };
try {
  ok('one role=status', await p.evaluate(() => document.querySelectorAll('[role="status"]').length) === 1);
  ok('starts in the text of question 1; packaging and validation of packages/qti-model are on the page', (await act()) === 'b1' && await p.evaluate(() => ['createPackage', 'addItem', 'addStimulus', 'finalizePackage', 'validatePackage'].every(f => typeof QtiRp[f] === 'function')));
  ok('the model finds the broken link of question 6 (STIM-01; the model reports one cause per broken reference), in its own words', (await rules()) === 'STIM-01' && /Tide 6: from the old package: /.test(await p.textContent('#problems')), await p.textContent('#problems'));

  // ---- 1 make a shared text from a question, use it in three more
  await K('Shift+ArrowDown'); ok('Shift+Down takes the next paragraph along', /2 paragraphs selected/.test(await live()));
  await K('Control+Alt+h'); ok('Make shared text: a dialog asks only for a title', (await act()) === 'ms-t'); await K('Control+a'); await T('The tide'); await K('Enter'); const m1 = await live();
  ok('the two paragraphs are a shared text now; the question shows it at the same place; focus on it', (await act()) === 'sh-the-tide' && /is now a shared text in the package/.test(m1) && await M('function (M) { return M.stims.length === 2 && M.items[0].blocks.map(function (b) { return b.k; }).join() === "slot,p,q"; }'), m1);
  let x = await xml('items/q1.xml'), sx = await xml('stimuli/the-tide.xml');
  ok('XML: a stimulus file with the text; the question refers to it and marks its place', /<qti-assessment-stimulus [^>]*identifier="the-tide" title="The tide"[^>]*>\s*<qti-stimulus-body>\s*<p>Twice a day/.test(sx) && /<qti-assessment-stimulus-ref identifier="the-tide" href="..\/stimuli\/the-tide.xml" title="The tide"\/>/.test(x) && /<qti-item-body>\s*<div class="qti-shared-stimulus" data-stimulus-idref="the-tide"><\/div>\s*<p>Read the text/.test(x) && !/Twice a day/.test(x));
  await tabTo(id('/^sh-more-/')); await K('Enter'); await K('Space', 'Tab', 'Space', 'Tab', 'Space', 'Enter'); const m1b = await live();
  ok('“Use in more questions…”: three ticks; it is used by four questions now', /is now used by 4 questions: Tide 1: the cause, Tide 2: how often, Tide 3: spring tide, Tide 4: the word/.test(m1b) && (await act()) === 'sh-more-the-tide', m1b);
  ok('the package panel shows it on the questions and on the shared text', /1 shared text/.test(await p.textContent('#pk-item-q3')) && /used by 4 questions/.test(await p.textContent('#pk-stim-the-tide')));
  ok('the manifest of the model: a stimulus resource, and a dependency from each of the four questions', await p.evaluate(() => { const m = window.__qe.manifest(); return /type="imsqti_stimulus_xmlv3p0"[^>]*href="stimuli\/the-tide.xml"|href="stimuli\/the-tide.xml"[^>]*type="imsqti_stimulus_xmlv3p0"/.test(m) && (m.match(/<dependency identifierref="RES-the-tide"\/>/g) || []).length === 4; }));
  console.log('  paths: ' + await done());

  // ---- 2 put it to the left of the question
  await tabTo(id('/^pk-item-/'), true); await K('ArrowDown', 'Enter'); ok('the package panel opens question 2; focus on its shared text, which the player places for now', (await act()) === 'sh-the-tide' && /Shown where the test player decides/.test(await p.evaluate(() => document.activeElement.getAttribute('aria-label'))), await act());
  await K('Tab'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await K('Tab');
  ok('“to the left of the question”: said, and the page shows two columns', /to the left of the question, the whole question beside it\. Without the layout of the player it comes above the question/.test(await live()) && await p.evaluate(() => { const c = document.querySelector('#page .cols'); return c && c.children.length === 2 && !!c.children[0].querySelector('.shared') && !!c.children[1].querySelector('.obj'); }));
  x = await xml('items/q2.xml'); ok('XML: a layout row the docking div inside the left column, the whole question in the right column (ADR 0040)', /<qti-item-body>\s*<div class="qti-layout-row">\s*<div class="qti-layout-col6">\s*<div class="qti-shared-stimulus" data-stimulus-idref="the-tide"><\/div>\s*<\/div>\s*<div class="qti-layout-col6">[\s\S]*<qti-choice-interaction[\s\S]*<\/div>\s*<\/div>\s*<\/qti-item-body>/.test(x));
  console.log('  paths: ' + await done());

  // ---- 3 edit it and see the four questions it changes
  await tabTo(id('/^sh-the-tide$/'), true); await K('Enter'); const m3 = await live();
  ok('Enter steps into the shared text: the band names the four questions before anything changes', /^b[12]$|^s-the-tide-b1$/.test(await act()) && /used by 4 questions: Tide 1: the cause, Tide 2: how often, Tide 3: spring tide, Tide 4: the word\. What you change here changes in all of them/.test(m3) && /4 questions/.test(await p.textContent('#band')), await act());
  ok('the rest of the question is dimmed', await p.evaluate(() => document.querySelector('#page .obj').classList.contains('dim')));
  await p.keyboard.press('End'); await T(' Sailors plan by it.'); const m3b = await live();
  ok('the first change says once more which questions change', /You are changing “The tide” for 4 questions/.test(m3b), m3b);
  ok('the stimulus file has the new text, and question 1 shows it too (it is one text)', /This is called the tide\. Sailors plan by it\.<\/p>/.test(await xml('stimuli/the-tide.xml')));
  await K('Escape'); ok('Esc steps out; focus on the shared text', (await act()) === 'sh-the-tide' && !(await p.evaluate(() => !!document.getElementById('band'))));
  console.log('  paths: ' + await done());

  // ---- 4 a second shared text (a table) in one question
  await K('Control+Alt+i'); ok('Insert shared text: the texts of the package this question does not use yet', /Tide table/.test(await p.evaluate(() => document.activeElement.textContent)) && await p.evaluate(() => document.querySelectorAll('#menu [role="menuitem"]').length === 1));
  await K('Enter'); ok('the table is added; the question has two shared texts', /now has 2 shared texts/.test(await live()) && (await act()) === 'sh-tide-table' && await p.evaluate(() => !!document.querySelector('#sh-tide-table table')));
  x = await xml('items/q2.xml'); ok('XML: two stimulus references and two places', (x.match(/<qti-assessment-stimulus-ref /g) || []).length === 2 && /data-stimulus-idref="tide-table"/.test(x) && /data-stimulus-idref="the-tide"/.test(x));
  await save('shared');
  console.log('  paths: ' + await done());

  // ---- 5 the same scientific calculator for five questions
  await tabTo(id('/^pk-item-q2$/'), true); await K('ArrowUp'); await K('Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowDown');
  ok('Shift+Down in the package selects five questions', /5 questions selected/.test(await live()) && /5 questions selected/.test(await p.textContent('#pkgsel')));
  await K('Control+Alt+t'); ok('Tools for these questions: a table with a row per question; focus on “for all”', (await act()) === 'ta-calc' && await p.evaluate(() => document.querySelectorAll('#ttab tbody tr').length === 5), await act());
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await K('Tab', 'Enter'); const m5 = await live();
  ok('four get the scientific calculator; the fifth keeps its own and is marked: nothing is overwritten silently', /4 questions now have a scientific calculator\. Tide 5: the difference keeps its graphing calculator/.test(m5) && await p.evaluate(() => document.querySelectorAll('#ttab td.differs').length === 1 && /1 cell differs/.test(document.getElementById('tdiff').textContent)), m5);
  await tabTo(id('/^ts-calc-q5$/')); await K('Enter'); ok('“Make the same” on that row', /now has a scientific calculator instead of a graphing one/.test(await live()) && /All 5 questions have the same tools/.test(await p.textContent('#tdiff')), await live());
  ok('XML: each of the five questions carries the calculator itself', (await Promise.all(['q1', 'q2', 'q3', 'q4', 'q5'].map(q => xml('items/' + q + '.xml')))).every(z => /<qti-companion-materials-info>\s*<qti-calculator>\s*<qti-calculator-type>scientific<\/qti-calculator-type>\s*<qti-description>Scientific calculator</.test(z)) && !/qti-calculator/.test(await xml('items/q6.xml')));
  console.log('  paths: ' + await done());

  // ---- 6 find and repair a broken link
  await K('F8'); const m6 = await live();
  ok('F8 goes to the problem: question 6 opens with the broken shared text, focus on the list to choose from', (await act()) === 'sh-fix-old-text' && /^Error 1 of \d+: /.test(m6) && /not in the package: stimuli\/tides-old.xml/.test(await p.textContent('#sh-old-text')), m6);
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await K('Tab', 'Enter'); const m6b = await live();
  ok('“The tide” chosen and “Use it”: repaired, and it says what it now shares', /Repaired: Tide 6: from the old package now uses “The tide”, like 4 other questions/.test(m6b) && (await act()) === 'sh-old-text', m6b);
  ok('the model has no problems left: every file and the list of the package', (await rules()) === '' && /No problems/.test(await p.textContent('#sb-probs')), await rules());
  ok('five questions depend on the shared text in the manifest now', await p.evaluate(() => (window.__qe.manifest().match(/<dependency identifierref="RES-the-tide"\/>/g) || []).length === 5));
  await save('repaired'); mkdirSync(OUT + '/repaired-' + eng, { recursive: true }); writeFileSync(OUT + '/repaired-' + eng + '/imsmanifest.xml', await p.evaluate(() => window.__qe.manifest()));
  ok('all six paths ticked', (await done()) === 'p1,p2,p3,p4,p5,p6', await done());
} catch (e) { st.fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await p.screenshot({ path: OUT + '/fail-' + eng + '.png' }); }
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok', '· keys', st.keys, '· body focus', st.body, '· errors', JSON.stringify(errs));
await b.close();
process.exit(st.fails || st.body || errs.length ? 1 : 0);
