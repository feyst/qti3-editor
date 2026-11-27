// The six paths of the brief, keyboard only (no mouse, no programmatic focus), with checks on rules and XML.
//   node test-paths.mjs [chromium|webkit]     Output: out/*.xml
import { writeFileSync } from 'node:fs';
import { open, OUT } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, tabTo, xml, M } = await open(eng);
const id = re => new Function('return ' + re + '.test(document.activeElement.id)');
const setField = async (re, v) => { await tabTo(id(re)); await K('Control+a'); await T(String(v)); await K('Enter'); };
const cell = (row, col) => p.evaluate(([r, c]) => document.querySelectorAll('#' + r + ' .c-x')[c].textContent.trim(), [row, col]);
const total = (name, col) => cell('tot-' + name, col);
const done = () => p.evaluate(() => [...document.querySelectorAll('#path li.done')].map(l => l.dataset.s).join(','));
// choose in the picker: Enter on the part, type the search text, Enter
const pick = async text => { await K('Enter'); ok('  picker open for “' + text + '”', (await act()) === 'pk-in'); await T(text); await K('Enter'); };
try {
  ok('one role=status', await p.evaluate(() => document.querySelectorAll('[role="status"]').length) === 1);
  ok('starts on the layer button; the sheet has the standard lines', (await act()) === 'mode-btn' && await p.evaluate(() => document.querySelectorAll('#sheet .srow[data-row]').length) === 3);
  ok('two questions: the file gets the standard rules, with SCORE and MAXSCORE', /<qti-response-processing>\s*<qti-set-outcome-value identifier="SCORE">/.test(await xml()) && /identifier="MAXSCORE"[^>]*>\s*<qti-default-value><qti-value>2</.test(await xml()));
  ok('the example columns show each line: Ann 2, Ben 0, Cas 0', (await total('SCORE', 0)) === '2' && (await total('SCORE', 1)) === '0' && (await total('SCORE', 2)) === '0' && /yes \+1 → 1/.test(await cell('row-q-RESPONSE_1', 0)) && /no answer/.test(await cell('row-q-RESPONSE_1', 2)), await cell('row-q-RESPONSE_1', 0));

  // ---- 1 choice worth 2 points, points per answer
  await tabTo(id('/^row-/')); await K('ArrowDown'); ok('arrow down: the line of question 1', (await act()) === 'row-q-RESPONSE_1');
  await K('Enter'); ok('Enter goes into the line: the points', (await act()) === 's-pt-RESPONSE_1', await act());
  await K('Control+a'); await T('2'); await K('Enter'); ok('2 points', await M('function (M) { return M.qs[0].n === 2; }') && (await total('SCORE', 0)) === '3');
  await K('Tab'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await K('Tab');
  ok('“worth points per answer”: a row per choice, the correct one has the 2 points', await M('function (M) { var m = M.qs[0].mapping; return M.qs[0].form === "map" && m.entries.length === 3 && m.entries[0].val === 2 && m.entries[1].val === 0; }'), await live());
  ok('options that cannot be: margin and range are offered but switched off for a choice', await p.evaluate(() => document.querySelector('#s-form-RESPONSE_1 option[value="margin"]').disabled && document.querySelector('#s-form-RESPONSE_1 option[value="area"]').disabled));
  await K('Escape', 'ArrowDown', 'ArrowDown', 'Enter'); await K('Control+a'); await T('1'); await K('Enter');
  ok('m/s² gives 1 point; Ben now gets it', await M('function (M) { return M.qs[0].mapping.entries[1].val === 1; }') && /yes \+1 → 1/.test(await cell('row-q-RESPONSE_1', 1)), await cell('row-q-RESPONSE_1', 1));
  let x = await xml();
  ok('XML: mapping with the three entries, and the rule with map-response behind “not empty”', /<qti-mapping default-value="0">\s*<qti-map-entry map-key="KMH" mapped-value="2"\/>\s*<qti-map-entry map-key="MS" mapped-value="1"\/>/.test(x) && /<qti-not>\s*<qti-is-null>\s*<qti-variable identifier="RESPONSE_1"\/>\s*<\/qti-is-null>\s*<\/qti-not>\s*<qti-set-outcome-value identifier="SCORE">\s*<qti-sum>\s*<qti-variable identifier="SCORE"\/>\s*<qti-map-response identifier="RESPONSE_1"\/>/.test(x));
  console.log('  paths: ' + await done());

  // ---- 2 number with a margin of 0.5
  await K('Escape'); await tabTo(id('/^m-RESPONSE_1-1$/')); await K('ArrowDown', 'ArrowDown', 'ArrowDown'); ok('down to question 2', (await act()) === 'row-q-RESPONSE_2', await act());
  ok('a number with decimals scored exactly: warned (EXPR-03)', await p.evaluate(() => window.__qe.problems().some(q => q.rule === 'EXPR-03')));
  await K('Enter', 'Tab'); await p.keyboard.press('ArrowDown'); await K('Tab');
  ok('“right within a margin”: 0.5 either way by default, focus on the size', await M('function (M) { var q = M.qs[1]; return q.form === "margin" && q.tol.t === 0.5 && q.tol.mode === "absolute"; }') && (await act()) === 's-tol-RESPONSE_2', await act());
  ok('Ben (12.9) is inside the margin, the warning is gone', /yes \+1/.test(await cell('row-q-RESPONSE_2', 1)) && !(await p.evaluate(() => window.__qe.problems().some(q => q.rule === 'EXPR-03'))));
  x = await xml(); ok('XML: qti-equal with the key first, absolute 0.5 (ADR 0029 “marge”)', /<qti-equal tolerance-mode="absolute" tolerance="0.5">\s*<qti-correct identifier="RESPONSE_2"\/>\s*<qti-variable identifier="RESPONSE_2"\/>\s*<\/qti-equal>/.test(x) && /identifier="MAXSCORE"[^>]*>\s*<qti-default-value><qti-value>3</.test(x) && /normal-maximum="3"/.test(x));
  writeFileSync(OUT + '/standard-' + eng + '.xml', x);
  console.log('  paths: ' + await done());

  // ---- 3 two questions added up, then own rules
  ok('SCORE is the sum and MAXSCORE is computed: 3', /at most 3/.test(await p.textContent('#tot-SCORE')) && (await total('MAXSCORE', 0)) === '3');
  await tabTo(id('/^mode-btn$/'), true); await K('Enter'); const sw = await live();
  ok('own rules: the same lines, said so, focus stays on the button', await M('function (M) { return M.mode === "own" && M.rules.length === 3; }') && /score exactly as before/.test(sw) && (await act()) === 'mode-btn', sw);
  ok('the file is the same as before the switch', (await xml()) === x);
  ok('still the standard form: going back loses nothing', /still the standard form/.test(await p.textContent('#shead')));
  console.log('  paths: ' + await done());

  // ---- 4 "if question 1 and question 2 are right: 3 points"
  await tabTo(id('/^add-rule$/')); await K('Enter', 'Enter');
  ok('“If” line added, focus on its empty condition', /^t-b\d+-r$/.test(await act()) && /Empty: needs a yes or no/.test(await p.evaluate(() => document.activeElement.getAttribute('aria-label'))), await act());
  ok('a line with a gap is a draft: the file keeps the last complete rules', /still missing/.test(await p.textContent('#shead')) && (await xml()) === x);
  await pick('all of'); ok('“all of these are true” with two gaps; focus on the first', /-0$/.test(await act()), await live());
  await pick('question 1 is'); await K('ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight');
  ok('arrow right walks the parts to the second gap', /Empty/.test(await p.evaluate(() => document.activeElement.getAttribute('aria-label'))), await act());
  await pick('question 2 is');
  const said = await p.evaluate(() => document.querySelector('#sheet .srow.is-sel .tok.op').getAttribute('aria-label'));
  ok('the condition reads as a sentence, with its kind', /is the same as the correct answer of question 1 \(RESPONSE_1\)\) and \(the correct answer of question 2 \(RESPONSE_2\) is equal to .* give or take 0\.5\)\. Gives a yes or no\./.test(said), said);
  await K('Escape', 'Insert', 'ArrowDown', 'Enter'); ok('“Set” line inside the If, focus on its value', /^t-r\d+-r$/.test(await act()), await act());
  await pick('3'); ok('typed 3: offered as a number with decimals, because SCORE is one', await M('function (M) { var r = M.rules[3].branches[0].rules[0]; return r.k === "set" && r.id === "SCORE" && r.e.at["base-type"] === "float" && r.e.at.value === "3"; }'), await live());
  ok('complete again: no draft', !/still missing/.test(await p.textContent('#shead')) && /In the file: these rules/.test(await p.textContent('#shead')));
  x = await xml(); ok('XML: the condition with qti-and, qti-match and qti-equal, and SCORE := 3', /<qti-response-if>\s*<qti-and>\s*<qti-match>\s*<qti-variable identifier="RESPONSE_1"\/>\s*<qti-correct identifier="RESPONSE_1"\/>\s*<\/qti-match>\s*<qti-equal tolerance-mode="absolute" tolerance="0.5">[\s\S]*<\/qti-and>\s*<qti-set-outcome-value identifier="SCORE">\s*<qti-base-value base-type="float">3<\/qti-base-value>/.test(x));
  ok('no longer the standard form: said so, and noted in Problems', /would lose them: line 4/.test(await p.textContent('#shead')) && await p.evaluate(() => window.__qe.problems().some(q => /Scoring is custom/.test(q.text))));
  writeFileSync(OUT + '/own-' + eng + '.xml', x);
  console.log('  paths: ' + await done());

  // ---- 5 a table that turns SCORE into a grade
  await tabTo(id('/^add-outcome$/')); await K('Enter'); ok('outcome added, focus on its name in Properties', /^p-OUTCOME1-id$/.test(await act()), await act());
  await K('Control+a'); await T('GRADE'); await K('Enter'); await tabTo(id('/^p-GRADE-bt$/')); await p.keyboard.press('Home'); await K('Tab');
  ok('GRADE holds a name', await M('function (M) { var d = M.decls.find(function (z) { return z.id === "GRADE"; }); return d && d.bt === "identifier"; }'));
  await tabTo(id('/^p-GRADE-tt$/')); await p.keyboard.press('ArrowDown'); await K('Tab'); ok('table added, focus on its first row', (await act()) === 'p-GRADE-ts0', await act());
  await K('Control+a'); await T('3'); await K('Tab'); await T('A'); await K('Enter');
  await tabTo(id('/^p-GRADE-ta$/')); await K('Enter'); await K('Control+a'); await T('2'); await K('Tab'); await T('B'); await K('Enter');
  await tabTo(id('/^p-GRADE-td$/')); await T('C'); await K('Enter');
  await K('Escape'); await tabTo(id('/^add-rule$/')); await K('Enter', 'ArrowDown', 'ArrowDown', 'Enter');
  ok('“Look up” line added at the end; its outcome is still to choose (draft)', await M('function (M) { return M.rules[4].k === "lookup" && M.rules[4].id === ""; }') && /still missing/.test(await p.textContent('#shead')), await act());
  await K('Enter'); ok('Enter goes to the outcome list', /^f-r\d+$/.test(await act()), await act()); await p.keyboard.press('ArrowDown'); await K('Tab');
  ok('GRADE is the only outcome with a table', await M('function (M) { return M.rules[4].id === "GRADE"; }') && await p.evaluate(() => document.querySelectorAll('.srow.is-sel select option').length === 2));
  ok('the grades show per example: A, B, C', (await total('GRADE', 0)) === 'A' && (await total('GRADE', 1)) === 'B' && (await total('GRADE', 2)) === 'C', [await total('GRADE', 0), await total('GRADE', 1), await total('GRADE', 2)].join());
  x = await xml(); ok('XML: interpolation table on GRADE and the look-up rule', /<qti-outcome-declaration identifier="GRADE" cardinality="single" base-type="identifier">\s*<qti-interpolation-table default-value="C">\s*<qti-interpolation-table-entry source-value="3" target-value="A"\/>\s*<qti-interpolation-table-entry source-value="2" target-value="B"\/>/.test(x) && /<qti-lookup-outcome-value identifier="GRADE">\s*<qti-variable identifier="SCORE"\/>/.test(x));
  writeFileSync(OUT + '/lookup-' + eng + '.xml', x);
  console.log('  paths: ' + await done());

  // ---- 6 try answers and see every line
  ok('Ann: the If line says yes and sets 3', /yes/.test(await p.evaluate(() => document.querySelectorAll('#sheet .srow[aria-level="1"]')[3].querySelector('.c-x').textContent)) && (await total('SCORE', 0)) === '3');
  await tabTo(id('/^add-ex$/'), true); await K('Enter'); await T('Dee: half'); await K('Enter');
  await tabTo(id('/^xa-3-RESPONSE_1$/')); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await K('Tab');
  await tabTo(id('/^xa-3-RESPONSE_2$/')); await T('13'); await K('Enter');
  ok('Dee (m/s² and 13): 1 + 1 = 2, the If says no, grade B', (await total('SCORE', 3)) === '2' && (await total('GRADE', 3)) === 'B' && /^no$/.test(await p.evaluate(() => document.querySelectorAll('#sheet .srow[aria-level="1"]')[3].querySelectorAll('.c-x')[3].textContent.trim())), await total('SCORE', 3));
  await K('Control+a'); await T('13.01'); await K('Enter'); ok('13.01 is just outside the margin: the line of question 2 says no', /^no$/.test(await cell(await p.evaluate(() => document.querySelectorAll('#sheet .srow[aria-level="1"]')[2].id), 3)) && (await total('SCORE', 3)) === '1');
  ok('all six paths ticked', (await done()) === 'p1,p2,p3,p4,p5,p6', await done());
} catch (e) { st.fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await p.screenshot({ path: OUT + '/fail-' + eng + '.png' }); }
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok', '· keys', st.keys, '· body focus', st.body, '· errors', JSON.stringify(errs));
await b.close();
process.exit(st.fails || st.body || errs.length ? 1 : 0);
