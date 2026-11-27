// The six paths of the brief, keyboard only (no mouse, no programmatic focus). Scores, conditions and the check are the engine's.
//   node test-paths.mjs [chromium|webkit]     Output: out/*.xml
import { writeFileSync } from 'node:fs';
import { open, OUT } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, tabTo, xml, M } = await open(eng);
const id = re => new Function('return ' + re + '.test(document.activeElement.id)');
const done = () => p.evaluate(() => [...document.querySelectorAll('#path li.done')].map(l => l.dataset.s).join(','));
const rules = () => p.evaluate(() => window.__qe.model().map(q => q.rule).join(','));
const run = i => p.evaluate(n => window.__qe.run(n), i);
const type = async s => { await K('Control+a'); await T(String(s)); await K('Enter'); };
try {
  ok('one role=status', await p.evaluate(() => document.querySelectorAll('[role="status"]').length) === 1);
  ok('starts on the empty Section A; the engine and the validation of packages/qti-model are on the page', (await act()) === 'row-S1' && await p.evaluate(() => ['createItemSession', 'createTestEnvironment', 'evaluateRuleCondition', 'runOutcomeProcessing', 'validate'].every(f => typeof QtiRp[f] === 'function')));
  ok('an empty section is an error of the model (TEST-08)', /TEST-08/.test(await rules()) && /Section A: /.test(await p.textContent('#problems')), await p.textContent('#problems'));

  // ---- 1 eight questions in two sections, in order, one part
  await K('Insert'); ok('Insert: a dialog to add questions, focus on “the next 4”', (await act()) === 'ai-n'); await T('3'); await K('Enter');
  ok('three questions in Section A; focus on the first', (await act()) === 'row-q01' && /3 questions added to Section A: Speed 1, Speed 2, Speed 3/.test(await live()), await live());
  await K('Control+Alt+s'); ok('Ctrl+Alt+S: Section B after Section A, focus on it', (await act()) === 'row-S2' && /Section B added/.test(await live()));
  await K('Insert'); await T('5'); await K('Enter');
  ok('eight questions, two sections, one part, in order; the model has nothing left', await M('function (M) { return M.parts.length === 1 && M.parts[0].nav === "linear" && M.parts[0].kids.map(function (s) { return s.kids.length; }).join() === "3,5"; }') && (await rules()) === '', await rules());
  let x = await xml();
  ok('XML: test, one linear part, two visible sections, item references with the identifier of the question', /<qti-test-part identifier="P1" title="Part 1" navigation-mode="linear" submission-mode="individual">\s*<qti-assessment-section identifier="S1" title="Section A" visible="true">\s*<qti-assessment-item-ref identifier="q01" href="items\/q01.xml"\/>/.test(x) && (x.match(/<qti-assessment-item-ref /g) || []).length === 8);
  let r0 = await run(0);
  ok('sitting 1 (everything right), by the engine: 8 questions in order, score 8 of 8', r0.n === 8 && r0.pos.q01 === 1 && r0.pos.q08 === 8 && r0.outcomes.SCORE === 8 && r0.outcomes.MAXSCORE === 8, JSON.stringify(r0.outcomes));
  console.log('  paths: ' + await done());

  // ---- 2 section B: pick 3 of 5, shuffled
  await K('ArrowUp'); ok('arrow up: Section B', (await act()) === 'row-S2'); await K('Enter', 'Tab'); ok('Enter goes into the row, Tab to Pick', (await act()) === 'p-S2');
  await T('3'); await K('Tab'); await p.keyboard.press('ArrowDown'); await K('Tab');
  ok('pick 3 of 5, shuffled', await M('function (M) { var s = M.parts[0].kids[1]; return s.sel === "3" && s.shuffle; }') && / of 5/.test(await p.textContent('#row-S2')));
  x = await xml(); ok('XML: selection and ordering in Section B', /<qti-assessment-section identifier="S2" title="Section B" visible="true">\s*<qti-selection select="3"\/>\s*<qti-ordering shuffle="true"\/>/.test(x));
  r0 = await run(0); const picked = ['q04', 'q05', 'q06', 'q07', 'q08'].filter(q => r0.pos[q]);
  ok('sitting 1: three of the five are given, the other two say “not picked”; six questions in all', picked.length === 3 && r0.n === 6 && Object.values(r0.state).filter(s => s === 'not picked').length === 2 && /not picked/.test(await p.textContent('#sheet')), JSON.stringify(r0.pos));
  console.log('  paths: ' + await done());

  // ---- 3 thirty minutes for the test, two tries in section A
  await K('Escape', 'Home'); ok('Home: the row of the test', (await act()) === 'row-T'); await K('Enter', 'Tab'); ok('its time limit', (await act()) === 't-T'); await type(30);
  ok('30 minutes, and it says what counts', /At most 30 minutes for the whole test, moving between questions included/.test(await live()));
  await K('Escape', 'ArrowDown', 'ArrowDown', 'Enter'); await tabTo(id('/^a-S1$/')); await type(2);
  ok('2 tries for every question in Section A', /2 tries for every question in Section A, unless a question says otherwise/.test(await live()));
  ok('the questions of A show the 2 as coming from Section A; those of B show the default 1', await p.evaluate(() => { const a = document.getElementById('a-q01'), c = document.getElementById('a-q04'); return a.placeholder === '2' && a.value === '' && /from Section A/.test(a.parentNode.textContent) && c.placeholder === '1' && /the default/.test(c.parentNode.textContent); }));
  x = await xml(); ok('XML: time limit in seconds on the test, item session control on the section', /<qti-time-limits max-time="1800"\/>\s*<qti-test-part/.test(x) && /identifier="S1" title="Section A" visible="true">\s*<qti-item-session-control max-attempts="2"\/>/.test(x));
  console.log('  paths: ' + await done());

  // ---- 4 if the score of A is below 3, skip B
  await tabTo(id('/^pb-S1$/')); await K('Enter'); ok('Path on Section A: a row opens under it, focus on “After this, if…”', (await act()) === 'add-br-S1' && /Path rules of Section A: none yet/.test(await live()), await act());
  await K('Enter'); const m4 = await live();
  ok('one sentence, with the usual case already filled in; focus on the number', /^After Section A, if the score of Section A is less than 3: skip Section B\./.test(m4) && /^c-n-br-S1-0$/.test(await act()), m4);
  x = await xml(); ok('XML: a branch rule on Section A to the end of the part; it reads an outcome that the outcome rules fill with the score of the section (EXPR-02)', /<qti-branch-rule target="EXIT_TESTPART"><qti-lt><qti-variable identifier="SCORE_S1"\/><qti-base-value base-type="float">3<\/qti-base-value><\/qti-lt><\/qti-branch-rule>/.test(x) && /<qti-outcome-declaration identifier="SCORE_S1" cardinality="single" base-type="float"\/>/.test(x) && /<qti-set-outcome-value identifier="SCORE_S1"><qti-sum><qti-test-variables variable-identifier="SCORE" section-identifier="S1"\/><\/qti-sum>/.test(x) && (await rules()) === '', await rules());
  r0 = await run(0); let r1 = await run(1);
  ok('the engine decides: sitting 1 (3 of 3 in A) goes on into B; sitting 2 (2 of 3) skips B', r0.n === 6 && r1.n === 3 && r1.outcomes.SCORE === 2 && /skipped by the rule on Section A/.test(r1.state.S2 || r1.state.q04), JSON.stringify(r1.state));
  ok('the column of sitting 2 says so on Section B', /skipped by the rule on Section A/.test(await p.evaluate(() => document.querySelectorAll('#row-S2 .c-x')[1].textContent)));
  await K('Escape'); ok('Esc closes the rules; focus on the Path cell, which now reads as a sentence', (await act()) === 'pb-S1' && /if the score of Section A is less than 3: skip Section B/.test(await p.textContent('#pb-S1')));
  writeFileSync(OUT + '/branch-' + eng + '.xml', x);
  console.log('  paths: ' + await done());

  // ---- 5 a percentage, weight 2 on one question, a message from 70
  await tabTo(id('/^sc-kind$/')); await p.keyboard.press('ArrowDown'); await K('Tab');
  await tabTo(id('/^row-S1$/'), true); await K('ArrowDown', 'ArrowDown', 'Enter'); await tabTo(id('/^w-q02$/')); await type(2);
  ok('weight 2 on the second question', /Counts 2 times in the test score/.test(await live()));
  await tabTo(id('/^add-fb$/')); await K('Enter'); ok('a message of the test: at the end, percentage at least 70; focus on its text', (await act()) === 'f-tx-0' && /when the percentage is at least 70/.test(await live()), await live());
  await T('You passed. Well done!'); await K('Enter');
  x = await xml();
  ok('XML: the weight on the item reference, the three outcome rules with the weight, the message', /<qti-assessment-item-ref identifier="q02" href="items\/q02.xml">\s*<qti-weight identifier="W" value="2"\/>/.test(x) && /<qti-set-outcome-value identifier="SCORE"><qti-sum><qti-test-variables variable-identifier="SCORE" weight-identifier="W"\/>/.test(x) && /<qti-outcome-maximum outcome-identifier="SCORE" weight-identifier="W"\/>/.test(x) && /identifier="PERCENT"><qti-product><qti-divide>/.test(x) && /<qti-test-feedback access="atEnd" outcome-identifier="FEEDBACK" identifier="MSG1" show-hide="show" title="Well done">\s*<qti-content-body><p>You passed. Well done!<\/p>/.test(x));
  r0 = await run(0); r1 = await run(1);
  ok('the engine: sitting 1 has 7 of 7 = 100% and gets the message; sitting 2 has 2 of 4 = 50% and does not', r0.outcomes.SCORE === 7 && r0.outcomes.MAXSCORE === 7 && r0.outcomes.PERCENT === 100 && r0.outcomes.FEEDBACK.includes('MSG1') && r1.outcomes.SCORE === 2 && r1.outcomes.MAXSCORE === 4 && r1.outcomes.PERCENT === 50 && !(r1.outcomes.FEEDBACK || []).includes('MSG1'), JSON.stringify([r0.outcomes, r1.outcomes]));
  ok('the sheet shows it: the percentage and “shown” per sitting', /7 of 7 = 100%/.test(await p.textContent('#sheet')) && /2 of 4 = 50%/.test(await p.textContent('#sheet')) && await p.evaluate(() => { const c = document.querySelectorAll('#sen-fb-0')[0].closest('.srow').querySelectorAll('.c-x'); return /^shown$/.test(c[0].textContent.trim()) && /not shown/.test(c[1].textContent); }));
  writeFileSync(OUT + '/full-' + eng + '.xml', x);
  console.log('  paths: ' + await done());

  // ---- 6 simulate a sitting with a seed
  await tabTo(id('/^r-s-0$/'), true); const before = JSON.stringify((await run(0)).pos); await type(5); const s5 = JSON.stringify((await run(0)).pos);
  await type(1); ok('seed 5 and back to seed 1: the same seed gives the same sitting again', JSON.stringify((await run(0)).pos) === before, before + ' / ' + s5);
  const seeds = []; for (const s of [2, 3, 4, 5, 6, 7]) { await type(s); const r = await run(0); seeds.push(['q04', 'q05', 'q06', 'q07', 'q08'].filter(q => r.pos[q]).sort((a, c) => r.pos[a] - r.pos[c]).join('')); }
  ok('other seeds give other picks and orders in Section B, always three', new Set(seeds).size > 1 && seeds.every(s => s.length === 9), seeds.join(' '));
  ok('all six paths ticked', (await done()) === 'p1,p2,p3,p4,p5,p6', await done());
} catch (e) { st.fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await p.screenshot({ path: OUT + '/fail-' + eng + '.png' }); }
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok', '· keys', st.keys, '· body focus', st.body, '· errors', JSON.stringify(errs));
await b.close();
process.exit(st.fails || st.body || errs.length ? 1 : 0);
