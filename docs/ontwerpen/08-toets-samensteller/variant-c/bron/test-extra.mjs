// Sixty questions, moving and dragging, every setting per level, the rules of the model (TEST-01, -03, -04, -06), profiles, axe.
//   node test-extra.mjs [chromium|webkit]     Output: out/*.xml, out/*.png
import { writeFileSync } from 'node:fs';
import { open, OUT, axeSrc } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, xml, M } = await open(eng);
await p.evaluate(axeSrc());
let axeBad = 0, axeN = 0;
const axe = async name => { axeN++; const r = await p.evaluate(async () => (await window.axe.run(document.getElementById('win'))).violations.map(v => v.impact + ' ' + v.id + ' x' + v.nodes.length + ': ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | '))); if (r.length) { axeBad++; console.log('axe  ' + name + '\n       ' + r.join('\n       ')); } };
const shot = n => p.screenshot({ path: OUT + '/' + n + '-' + eng + '.png' });
const rules = () => p.evaluate(() => window.__qe.model().map(q => q.rule).join(','));
const run = i => p.evaluate(n => window.__qe.run(n), i);
const field = async (id, v) => { await p.fill('#' + id, String(v)); await p.press('#' + id, 'Enter'); };
const order = () => M('function (M) { var o = []; (function w(l) { l.forEach(function (n) { o.push(n.id); w(n.kids); }); })(M.parts); return o.join(" "); }');
try {
  await axe('empty test'); await shot('start');
  // ---- the year test: sixty questions in six sections stay readable
  await p.click('#dt-1');
  ok('sixty questions in six sections: nine rows, each section folded with its count', await p.evaluate(() => document.querySelectorAll('#sheet .srow[data-row]').length === 8 && /10 questions/.test(document.getElementById('row-S1').textContent) && document.getElementById('row-S1').getAttribute('aria-expanded') === 'false'));
  let r = await run(0); ok('the engine runs the whole sitting: 44 questions (10+10+6+6+6+6), a percentage', r.n === 44 && r.outcomes.MAXSCORE === 44 && r.outcomes.PERCENT > 0 && r.outcomes.PERCENT <= 100, JSON.stringify(r.outcomes));
  await axe('sixty questions'); await shot('sixty');
  await p.focus('#row-S3'); await K('ArrowRight'); ok('arrow right unfolds a section', await p.evaluate(() => document.querySelectorAll('#sheet .srow[data-row]').length === 18));
  ok('a folded section still shows its result per sitting', /\d+ of 10/.test(await p.evaluate(() => document.querySelector('#row-S1 .c-x').textContent)));
  await K('ArrowLeft'); ok('arrow left folds it again and says how many are inside', /folded: 10 questions inside/.test(await live()));
  writeFileSync(OUT + '/sixty-' + eng + '.xml', await xml());

  // ---- build a test; move with the keyboard and by dragging
  await p.click('#dt-0'); await p.focus('#row-S1'); await K('Insert'); await p.fill('#ai-n', '4'); await K('Enter'); await K('Control+Alt+s'); await K('Insert'); await p.fill('#ai-f', 'Force'); await p.check('#ai-list input[value="q11"]'); await p.check('#ai-list input[value="q12"]'); await p.fill('#ai-f', 'Speed 1'); await p.check('#ai-list input[value="q01"]'); await axe('add questions dialog'); await shot('dialog'); await K('Enter');
  ok('ticked questions are added; a question that is already in the test gets its own identifier (ADR 0015)', /q11 q12 q01_2$/.test(await order()), await order());
  await p.focus('#row-q02'); await K('Alt+Shift+ArrowUp'); ok('Alt+Shift+Up moves a question; it says the new place', /^P1 S1 q02 q01/.test(await order()) && /now 1 of 4/.test(await live()));
  await K('Alt+Shift+ArrowUp'); ok('at the top it stops, and says how to get out of the section', /Already the first here/.test(await live()));
  await p.focus('#row-S2'); await K('Alt+Shift+ArrowRight'); ok('Alt+Shift+Right puts Section B inside Section A (nested sections)', /^P1 S1 q02 q01 q03 q04 S2 q11/.test(await order()) && await p.evaluate(() => document.getElementById('row-S2').getAttribute('aria-level') === '4'), await live());
  await K('Alt+Shift+ArrowLeft'); ok('Alt+Shift+Left takes it out again', await p.evaluate(() => document.getElementById('row-S2').getAttribute('aria-level') === '3'));
  await p.dragAndDrop('#row-q04 .c-w .iname', '#row-S2 .c-w .muted'); ok('dragging a question onto a section puts it in that section', /S2 q11 q12 q01_2 q04$/.test(await order()), await order() + ' / ' + await live());
  await p.dragAndDrop('#row-q04 .c-w .iname', '#row-q11 .c-w .iname'); ok('dragging onto a question puts it before that question', /S2 q04 q11 q12 q01_2$/.test(await order()), await order());
  await p.focus('#row-q04'); await K('Delete'); ok('Delete takes it out of the test (not out of the package)', !/q04/.test(await order()) && /stays in the package/.test(await live())); await K('Control+z'); ok('Ctrl+Z puts it back', /q04/.test(await order()));

  // ---- rules of the model on what the author does
  await field('p-S2', 9); ok('pick 9 of 4: the model says it (TEST-03), in its own words, on Section B', /TEST-03/.test(await rules()) && /Section B: /.test(await p.textContent('#problems')), await p.textContent('#problems'));
  await K('F8'); ok('F8 goes to that row', (await act()) === 'row-S2'); await field('p-S2', 2);
  await p.click('#pb-S2'); await p.click('#add-pre-S2'); ok('“Only if…” on Section B proposes the score of the section before it', /Section B is only given if the score of Section A is at least 1/.test(await live()), await live());
  await axe('path rules'); await shot('path');
  let x = await xml(); ok('XML: a pre-condition that reads the outcome with the score of Section A', /<qti-assessment-section identifier="S2"[^>]*>\s*<qti-pre-condition><qti-gte><qti-variable identifier="SCORE_S1"\/>/.test(x));
  await p.selectOption('#r-p-0', 'wrong'); r = await run(0); ok('a student with everything wrong does not get Section B: “its condition is not met”', r.n === 3 && /condition is not met/.test(r.state.S2 || ''), JSON.stringify(r.state));
  await p.selectOption('#n-nav-P1', 'nonlinear'); ok('in any order: said at once, the model warns (TEST-01), and the rule row says the rules do nothing', /no longer do anything/.test(await live()) && /TEST-01/.test(await rules()));
  r = await run(0); ok('and the sitting ignores the rule then', r.n === 5, String(r.n));
  ok('the opened path row warns too', /do nothing there \(TEST-01\)/.test(await p.textContent('#pop-S2'))); await p.selectOption('#n-nav-P1', 'linear');
  // tries: the profile "right at the second try"
  await p.selectOption('#r-p-0', 'second'); r = await run(0); ok('one try (the default): a student who is right at the second try scores 0', r.outcomes.SCORE === 0, JSON.stringify(r.outcomes));
  await field('a-P1', 2); r = await run(0); ok('two tries on the part: the item session of the engine gives every question a second try, and the score counts', r.outcomes.SCORE === r.n && r.tries.q01 === 2 && /\(2 tries\)/.test(await p.textContent('#row-q01')), JSON.stringify(r.outcomes));
  await field('a-q03', 1); r = await run(0); ok('one question says 1 itself: the nearest level wins', r.score.q03 === 0 && r.score.q01 === 1);

  // ---- every setting per level, in Properties
  await p.focus('#row-P1'); await p.selectOption('#q-sub', 'simultaneous'); for (const [i, v] of [[1, 'true'], [2, 'false'], [3, 'true'], [4, 'true'], [5, 'false'], [6, 'true']]) await p.selectOption('#q-isc' + i, v);
  ok('skipping and validating in a part that hands in all at once: the model says it (TEST-06)', /TEST-06/.test(await rules()));
  await p.selectOption('#q-sub', 'individual'); await field('q-tmin', 5); await p.check('#q-late'); await p.click('#q-rba'); await p.keyboard.type('Read every question first.'); await K('Enter');
  x = await xml(); ok('XML: all seven settings of item session control, time limits and an instruction on the part', /<qti-item-session-control max-attempts="2" show-feedback="true" allow-review="false" show-solution="true" allow-comment="true" allow-skipping="false" validate-responses="true"\/>\s*<qti-time-limits min-time="300" allow-late-submission="true"\/>\s*<qti-rubric-block view="candidate">\s*<qti-content-body><p>Read every question first\.<\/p>/.test(x), (x.match(/<qti-item-session-control[^>]*>/) || [''])[0]);
  ok('a section shows where each setting comes from', await (async () => { await p.focus('#row-S1'); return /yes \(Part 1\)/.test(await p.textContent('#q-isc1')); })());
  await p.uncheck('#q-vis'); await p.check('#q-req'); await p.check('#q-fix'); await p.uncheck('#q-keep'); await p.check('#q-repl'); await field('q-sel', 3);
  x = await xml(); ok('XML: visible, required, fixed, keep-together and with-replacement on the section', /<qti-assessment-section identifier="S1" title="Section A" visible="false" required="true" fixed="true" keep-together="false">[\s\S]*?<qti-selection select="3" with-replacement="true"\/>/.test(x));
  await p.check('#q-vis');
  await p.focus('#row-q01'); await p.check('#q-req'); await p.check('#q-fix'); await field('q-ca', 'recall hard'); await p.fill('#q-map', 'POINTS=SCORE'); await p.fill('#q-td', 'a=5'); await field('q-tmax', 2);
  x = await xml(); ok('XML: required, fixed, category, time limit, variable mapping, weight and template default on an item reference', /<qti-assessment-item-ref identifier="q01" href="items\/q01.xml" required="true" fixed="true" category="recall hard">\s*<qti-time-limits max-time="120"\/>\s*<qti-variable-mapping source-identifier="SCORE" target-identifier="POINTS"\/>\s*<qti-template-default template-identifier="a"><qti-base-value base-type="integer">5</.test(x), (x.match(/<qti-assessment-item-ref identifier="q01"[\s\S]*?<\/qti-assessment-item-ref>/) || [''])[0]);
  ok('the model notices that the question has no varying value “a” (TPL-01), on that row', (await rules()) === 'TPL-01' && /Speed 1: /.test(await p.textContent('#problems')), await p.textContent('#problems'));
  await field('q-id', 'q01.b'); ok('a dot in an identifier is refused with the reason (TEST-04)', /TEST-04/.test(await live()));
  await field('q-id', 'q02'); ok('an identifier that exists is refused (TEST-04)', /already used/.test(await live()));
  await field('q-id', 'first'); ok('another identifier than the question’s own: allowed, with the warning of ADR 0015', /ADR 0015/.test(await live()) && /identifier="first" href="items\/q01.xml"/.test(await xml()));
  await p.fill('#q-td', ''); await p.focus('#q-ca');
  await p.click('#add-part'); await p.focus('#row-S3'); await K('Insert'); await K('Enter'); await p.focus('#row-S3'); await field('q-cat', 'cat/engine.json');
  x = await xml(); ok('XML: a second part, and a section picked by an outside engine instead of pick and order', /<qti-test-part identifier="P2"[\s\S]*<qti-adaptive-selection>\s*<qti-adaptive-engine-ref identifier="engine" href="cat\/engine.json"\/>/.test(x));
  await p.focus('#row-T'); await p.click('#q-rba'); await p.keyboard.type('Good luck.'); await K('Enter');
  await axe('properties'); await shot('props'); await p.click('#showqn'); await axe('QTI names'); await p.click('#showqn');
  writeFileSync(OUT + '/extra-' + eng + '.xml', await xml());
  await p.click('#view-rules'); await axe('rules tab'); await shot('rules');
  ok('Scoring: the outcome rules in workbook notation with a column per sitting, and the path rules where they stand', await p.evaluate(() => { const t = document.getElementById('rulesview').textContent; return /SUM\(TESTVARIABLES\(SCORE\)\)/.test(t) && /SUM\(OUTCOMEMAXIMUM\(SCORE\)\)/.test(t) && /Set SCORE_S1 \(for the path rules\)/.test(t) && /Before Section B: only if/.test(t) && /SCORE_S1 >= 1/.test(t); }));
  await p.click('.views [data-view="xml"]'); await axe('XML view'); await p.click('.views [data-view="sheet"]');
  await p.click('#add-run'); await p.click('#add-fb'); await axe('three sittings and a message'); await shot('runs');
  ok('an empty message of the test is a warning', await p.evaluate(() => window.__qe.problems().some(q => q.rule === 'AUTH-08')));
} catch (e) { st.fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await shot('fail-extra'); }
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok', '· axe:', axeN, 'states,', axeBad, 'with violations · errors', JSON.stringify(errs));
await b.close();
process.exit(st.fails || axeBad || errs.length ? 1 : 0);
