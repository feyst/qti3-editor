// The six paths of the brief, keyboard only (no mouse, no programmatic focus), with checks on rules, session and XML.
//   node test-paths.mjs [chromium|webkit]     Output: out/*.xml
import { writeFileSync } from 'node:fs';
import { open, OUT } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, tabTo, xml, M } = await open(eng);
const id = re => new Function('return ' + re + '.test(document.activeElement.id)');
const done = () => p.evaluate(() => [...document.querySelectorAll('#path li.done')].map(l => l.dataset.s).join(','));
const seen = steps => p.evaluate(s => window.__qe.seen(s).join(' | '), steps);
const insert = async downs => { await K('Control+Alt+f'); for (let i = 0; i < downs; i++) await K('ArrowDown'); await K('Enter'); };
try {
  ok('one role=status', await p.evaluate(() => document.querySelectorAll('[role="status"]').length) === 1);
  ok('starts in the situation bar, on Author', (await act()) === 'sit-author');
  ok('the situations follow from the item: before answering, and right and wrong per question', await p.evaluate(() => window.__qe.situations().map(s => s.name).join(' · ')) === 'Author (everything) · Before answering · Question 1 is right · Question 1 is wrong · Question 2 is right · Question 2 is wrong');

  // ---- 1 a message when right and when wrong
  await K('ArrowRight', 'ArrowRight'); ok('arrow right twice: the page shows “Question 1 is right”, and says so', /Page now shows: Question 1 is right/.test(await live()) && /Showing as: Question 1 is right/.test(await p.textContent('#banner')) && await p.evaluate(() => /chosen in this situation/.test(document.querySelector('.choices li.on').textContent)));
  await insert(0); ok('Insert feedback, first choice: a message, for this situation; focus in its text', /^fbt-/.test(await act()) && /Message after handing in inserted, shown when the answer to question 1 is right/.test(await live()), await live());
  await T('Well done: a speed is a distance per time.');
  await tabTo(id('/^sit-/'), true); await K('ArrowRight'); await insert(0); await T('Not quite. Look at what is divided by what.');
  ok('the second message belongs to “Question 1 is wrong”', await M('function (M) { return M.fbs.length === 2 && M.fbs[1].cond.k === "wrong" && M.fbs[1].kind === "modal"; }'));
  ok('in this situation only the wrong-message shows; the other one is a line that says why not', /Not quite/.test(await p.textContent('#page')) && !/Well done/.test(await p.evaluate(() => [...document.querySelectorAll('#page .fbo.shown')].map(e => e.textContent).join(''))) && /Not shown in this situation: feedback shown when the answer to question 1 is right/.test(await p.textContent('.hiddenline')));
  let x = await xml();
  ok('XML: two modal feedbacks after the rules, show-hide always written', /<\/qti-response-processing>\s*<qti-modal-feedback outcome-identifier="FEEDBACK" identifier="RESPONSE_1_RIGHT" show-hide="show">\s*<qti-content-body><p>Well done[^<]*<\/p><\/qti-content-body>\s*<\/qti-modal-feedback>\s*<qti-modal-feedback outcome-identifier="FEEDBACK" identifier="RESPONSE_1_WRONG" show-hide="show">/.test(x));
  ok('XML: FEEDBACK declared as a list of names; the feedback rules come after the scoring', /<qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"\/>/.test(x) && /<qti-sum>[\s\S]*<qti-match>\s*<qti-variable identifier="RESPONSE_1"\/>\s*<qti-correct identifier="RESPONSE_1"\/>\s*<\/qti-match>\s*<qti-set-outcome-value identifier="FEEDBACK">\s*<qti-multiple>\s*<qti-variable identifier="FEEDBACK"\/>\s*<qti-base-value base-type="identifier">RESPONSE_1_RIGHT<\/qti-base-value>/.test(x));
  ok('XML: “wrong” is answered and not right, so an empty answer gets no “wrong” message', /<qti-and>\s*<qti-not>\s*<qti-is-null>\s*<qti-variable identifier="RESPONSE_1"\/>\s*<\/qti-is-null>\s*<\/qti-not>\s*<qti-not>\s*<qti-match>/.test(x) && (await seen([{ ans: {} }])) === '');
  writeFileSync(OUT + '/modal-' + eng + '.xml', x);
  console.log('  paths: ' + await done());

  // ---- 2 a line of feedback in each of three answers
  await tabTo(id('/^sit-/'), true); await K('Escape'); ok('Esc in the bar: back to Author', (await act()) === 'sit-author' && /shows everything again/.test(await live()));
  await tabTo(id('/^b2$/')); await insert(3);
  ok('“A line in every answer”: three lines at once, focus in the first', await M('function (M) { return M.fbs.filter(function (f) { return f.at && f.at.choice; }).length === 3; }') && /^fbt-/.test(await act()), await live());
  await T('Yes.'); await K('Enter'); await T('That is a distance.'); await K('Enter'); await T('That is a time.');
  ok('Enter went from answer to answer', await M('function (M) { return M.fbs.filter(function (f) { return f.at && f.at.choice; }).map(function (f) { return f.text; }).join("|") === "Yes.|That is a distance.|That is a time."; }'));
  x = await xml();
  ok('XML: inline feedback inside each choice, on an outcome that simply holds the chosen answer', /<qti-simple-choice identifier="KM">km <qti-feedback-inline outcome-identifier="FEEDBACK_RESPONSE_1" identifier="KM">That is a distance.<\/qti-feedback-inline><\/qti-simple-choice>/.test(x) && /<qti-outcome-declaration identifier="FEEDBACK_RESPONSE_1" cardinality="single" base-type="identifier"\/>/.test(x) && /<qti-set-outcome-value identifier="FEEDBACK_RESPONSE_1">\s*<qti-variable identifier="RESPONSE_1"\/>/.test(x));
  ok('the student who chose km sees that line and the wrong-message, nothing else', (await seen([{ ans: { RESPONSE_1: 'KM' } }])) === 'Not quite. Look at what is divided by what. | That is a distance.');
  console.log('  paths: ' + await done());

  // ---- 3 feedback when the score is at least 2
  await K('Escape'); await insert(1); ok('a block on the page, after the question', await M('function (M) { var f = M.fbs[M.fbs.length - 1]; return f.kind === "block" && f.at.after === "b2"; }'));
  await T('Both right: you can go on to the next chapter.'); await K('Escape'); await K('Tab', 'Tab'); ok('Tab from the feedback walks the fields of its sentence', /^w-su-/.test(await act()), await act());
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await K('Tab');
  ok('“the score” “is at least” 2: the sentence changed, the focus is on the next field', await M('function (M) { var c = M.fbs[M.fbs.length - 1].cond; return c.k === "score" && c.op === "gte" && c.n === 2; }') && /^w-op-/.test(await act()), await act());
  x = await xml(); ok('XML: a block with its own mark, set when SCORE is at least 2, after the scoring', /<qti-feedback-block outcome-identifier="FEEDBACK" identifier="SCORE_AT_LEAST_2">\s*<qti-content-body><p>Both right/.test(x) && /<qti-gte>\s*<qti-variable identifier="SCORE"\/>\s*<qti-base-value base-type="float">2<\/qti-base-value>/.test(x));
  ok('a new situation appeared for it; one right is not enough', await p.evaluate(() => window.__qe.situations().some(s => s.name === 'Score at least 2')) && !/Both right/.test(await seen([{ ans: { RESPONSE_1: 'KMH' } }])) && /Both right/.test(await seen([{ ans: { RESPONSE_1: 'KMH', RESPONSE_2: '12.9' } }])));
  writeFileSync(OUT + '/score-' + eng + '.xml', x);
  console.log('  paths: ' + await done());

  // ---- 4 a hint, and feedback after the hint
  await insert(4); const hs = await live();
  ok('hint button in one step: adaptive, hint below it, said with what it means', await M('function (M) { return M.adaptive && M.blocks.some(function (b) { return b.k === "hint"; }); }') && /now adaptive/.test(hs) && /only when the student hands in/.test(hs) && /Ctrl\+Z/.test(hs), hs);
  await T('Speed is distance divided by time.'); await insert(0); await T('A hint does not cost an attempt.');
  ok('feedback inserted on a hint belongs to “pressed Show hint”', await M('function (M) { var f = M.fbs[M.fbs.length - 1]; return f.cond.k === "hint" && f.kind === "modal"; }'), await live());
  x = await xml();
  ok('XML: adaptive; the feedback rules stand inside “no hint button pressed”; the hint mark and the finish follow (ADR 0029 §2a)', /adaptive="true"/.test(x) && /<qti-response-if>\s*<qti-or>\s*<qti-is-null>\s*<qti-variable identifier="HINT"\/>\s*<\/qti-is-null>\s*<qti-not>\s*<qti-variable identifier="HINT"\/>\s*<\/qti-not>\s*<\/qti-or>\s*<qti-response-condition>[\s\S]*RESPONSE_1_RIGHT[\s\S]*<qti-variable identifier="HINT"\/>\s*<qti-set-outcome-value identifier="FEEDBACK">[\s\S]*HINT_HINT[\s\S]*completionStatus/.test(x) && /<qti-feedback-block outcome-identifier="FEEDBACK" identifier="HINT_HINT">/.test(x) && /<qti-modal-feedback outcome-identifier="FEEDBACK" identifier="HINT_HINT" show-hide="show">/.test(x) && /count-attempt="false"/.test(x) && !/FEEDBACK_ATTEMPT/.test(x));
  const s1 = await seen([{ press: 'HINT', ans: { RESPONSE_1: 'KM' } }]), s2 = await seen([{ press: 'HINT' }, { ans: { RESPONSE_1: 'KM' } }]), s3 = await seen([{ press: 'HINT' }, { ans: { RESPONSE_1: 'KMH' } }]);
  ok('session: asking a hint with a wrong answer filled in shows only the hint; handing in wrong then adds “not quite” and the hint stays; handing in right gives “well done”', /^Speed is distance[^|]*\| A hint does not cost an attempt\.$/.test(s1) && /Not quite/.test(s2) && /That is a distance/.test(s2) && /Speed is distance/.test(s2) && !/Not quite/.test(s3) && /Well done/.test(s3) && /Speed is distance/.test(s3), s1 + ' // ' + s3);
  writeFileSync(OUT + '/adaptive-' + eng + '.xml', x);
  console.log('  paths: ' + await done());

  // ---- 6 see per situation, and try it (on this document)
  await tabTo(id('/^sit-/'), true); await K('ArrowRight', 'ArrowRight', 'ArrowRight');
  ok('“Question 1 is wrong”: the counter on the chip, the wrong answer marked, hidden feedback as lines', /Question 1 is wrong/.test(await p.textContent('#banner')) && await p.evaluate(() => document.querySelectorAll('#page .hiddenline').length >= 3) && /That is a distance/.test(await p.evaluate(() => document.querySelector('.choices li.on').textContent)));
  await K('Control+Shift+F2'); ok('Try it: focus on the first answer', /^tr-RESPONSE_1-KMH$/.test(await act()), await act());
  await K('ArrowDown'); await tabTo(id('/^tr-HINT$/')); await K('Enter'); const t1 = await live();
  ok('the hint button with km filled in: only the hint is announced, the item is not finished', /Hint asked\. Feedback: Speed is distance[^·]*· A hint does not cost an attempt\. You can answer again/.test(t1) && /not finished/.test(await p.textContent('#try-state')) && (await act()) === 'tr-HINT', t1);
  await tabTo(id('/^tr-RESPONSE_1-/'), true); await K('ArrowUp'); await tabTo(id('/^tr-RESPONSE_2$/')); await T('12.9'); await tabTo(id('/^try-submit$/')); await K('Enter'); const t2 = await live();
  ok('then handed in, both right: well done, the line of km/h, the score block; the hint stays; finished; focus on Start again', /Well done/.test(t2) && /Yes\./.test(t2) && /Both right/.test(t2) && /Speed is distance/.test(t2) && !/Not quite/.test(t2) && /The item is finished/.test(t2) && (await act()) === 'try-again', t2);
  await K('Escape'); ok('Esc: back to editing', (await act()) === 'try-btn' && !(await p.evaluate(() => !!document.getElementById('try-submit'))));

  // ---- 5 own rules: add a feedback rule
  await tabTo(id('/^dt-0$/'), true); await K('ArrowRight'); await tabTo(id('/^sit-/'), true); await tabTo(() => document.activeElement.dataset.view === 'page', true); await K('ArrowRight', 'Enter');
  ok('Scoring view: the Rules tab says these are own rules; focus on “Add a feedback rule”', (await act()) === 'add-fbrule' && /Your own rules decide the score/.test(await p.textContent('#rulesview')));
  await K('Enter'); await K('Enter'); ok('a rule needs a name: refused without one', await p.evaluate(() => !document.getElementById('scrim').hidden && /Give the moment a name/.test(document.getElementById('fr-err').textContent)));
  await T('Both right'); await K('Tab'); await p.keyboard.press('End'); await p.keyboard.press('ArrowUp'); await K('Enter'); const fr = await live();
  ok('rule added inside the If, a block for it on the page, focus in its text', /^fbt-/.test(await act()) && /marks “Both right” inside that If/.test(fr), fr);
  await T('Both right: one bonus point.');
  x = await xml(); ok('XML: the mark is set inside my own If; the identifier came from the name', /<qti-set-outcome-value identifier="SCORE">\s*<qti-base-value base-type="float">3<\/qti-base-value>\s*<\/qti-set-outcome-value>\s*<qti-set-outcome-value identifier="FEEDBACK">\s*<qti-multiple>\s*<qti-variable identifier="FEEDBACK"\/>\s*<qti-base-value base-type="identifier">BOTH_RIGHT<\/qti-base-value>/.test(x) && /<qti-feedback-block outcome-identifier="FEEDBACK" identifier="BOTH_RIGHT">/.test(x));
  ok('the sentence on the block: shown when the rules mark “Both right”', /the rules mark/.test(await p.evaluate(() => document.querySelector('#page .fbo .sentence').textContent)) && /“Both right”/.test(await p.evaluate(() => document.querySelector('[id^="w-mk-"]').selectedOptions[0].textContent)));
  ok('it shows only when both are right', /Both right: one bonus/.test(await seen([{ ans: { RESPONSE_1: 'KMH', RESPONSE_2: '12.5' } }])) && (await seen([{ ans: { RESPONSE_1: 'KMH' } }])) === '');
  writeFileSync(OUT + '/own-' + eng + '.xml', x);
  ok('all six paths ticked', (await done()) === 'p1,p2,p3,p4,p5,p6', await done());
} catch (e) { st.fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await p.screenshot({ path: OUT + '/fail-' + eng + '.png' }); }
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok', '· keys', st.keys, '· body focus', st.body, '· errors', JSON.stringify(errs));
await b.close();
process.exit(st.fails || st.body || errs.length ? 1 : 0);
