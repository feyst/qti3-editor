// Paths 3 and 4, keyboard only: feedback at a total score of at least 2 in an item with two questions (water);
// a hint button, the hint text ("feedback after the hint") and wrong-answer feedback in an adaptive item (red planet),
// with the guard of ADR 0029 §2b checked attempt by attempt in the item session.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml());
const who = () => page.evaluate(() => qte.who());
const save = async (f) => writeFileSync(path.join(OUTDIR, `${engine}-5b-${f}`), await xml());
const done = (n) => page.evaluate((n) => document.getElementById('p' + n).classList.add('done'), n);

// --- path 3 ------------------------------------------------------------------------------------------------------
t.log('path 3');
await t.focus('doc-0'); await t.key('ArrowRight'); await t.key('ArrowRight', 'third document');
t.expect((await page.textContent('#wtitle')).startsWith('two-questions.xml'), 'two-questions.xml is open (standard scoring, two questions)');
await t.focus('q-RESPONSE_2'); await t.key('Control+Shift+F');
t.expect(await t.key('Tab') === 'w-6', '“When” starts on question 2 answered right');
await t.key('ArrowDown'); await t.key('ArrowDown'); await t.key('ArrowDown');
t.expect(await t.check('arrows') === 'w-9', 'three arrows reach “The total score is at least”');
t.expect(await page.$eval('[data-k="wn-9"]', (e) => e.value) === '2', 'the score field starts at the maximum, 2');
await t.key('Enter'); await t.type('Both right: well done.'); await t.key('Escape');
const x = await xml();
t.expect(/<qti-gte>\s*<qti-variable identifier="SCORE"\/>\s*<qti-base-value base-type="float">2<\/qti-base-value>\s*<\/qti-gte>\s*<qti-set-outcome-value identifier="FEEDBACK">\s*<qti-multiple>\s*<qti-variable identifier="FEEDBACK"\/>\s*<qti-base-value base-type="identifier">SCORE_AT_LEAST_2<\/qti-base-value>/.test(x), 'QTI: if SCORE ≥ 2 then SCORE_AT_LEAST_2 goes into FEEDBACK');
t.expect(x.indexOf('SCORE_AT_LEAST_2</qti-base-value>') > x.lastIndexOf('identifier="RESPONSE_2"/>\n          <qti-correct'), 'QTI: the feedback rule comes after the scoring rules (ADR 0029 §2.4)');
const w = await who();
t.expect(w.right.shown.join() === 'Both right: well done.' && w['wrong-RESPONSE_1'].shown.length === 0 && w['wrong-RESPONSE_2'].shown.length === 0, 'session: only “all right” (score 2) shows it; one wrong (score 1) does not');
t.expect(w.right.score === '2' && w['wrong-RESPONSE_2'].score === '1', 'session: scores 2 and 1');
// change the condition in Properties: at least 1
await t.focus('sum-vars');
await t.focus('p-n'); await t.key('Control+a'); await t.type('1'); await t.key('Tab', 'leave the score field');
const w1 = await who();
t.expect(w1['wrong-RESPONSE_1'].shown.join() === 'Both right: well done.' && w1.none.shown.length === 0, 'Properties: “at least 1” now also shows it with one question right');
t.expect((await xml()).includes('SCORE_AT_LEAST_1'), 'QTI: the mark follows the condition (SCORE_AT_LEAST_1)');
await t.focus(await page.evaluate(() => qte.S.sel)); await t.key('Control+z', 'undo on the page');
t.expect((await xml()).includes('SCORE_AT_LEAST_2'), 'Ctrl+Z goes back to at least 2');
const rr = await page.evaluate(() => qte.reread());
t.expect(rr.mode === 'standard' && rr.conds.join() === 'atLeast' && rr.same, 'read back: standard, condition “score at least”, same QTI');
await t.axe('water, score feedback');
await save('water.xml');
// identifier typed by hand in a standard item: the scoring becomes custom, FB-01 says no rule sets it, Ctrl+Z undoes
await t.focus('sum-vars'); await t.key('Enter', 'open Feedback variable and more');
await t.focus('p-id'); await t.key('Control+a'); await t.type('MY_MARK'); await t.key('Tab');
t.expect((await page.textContent('#status')).includes('Scoring: custom') && (await page.evaluate(() => qte.problems())).some((p) => p.startsWith('FB-01')), 'typing your own value: scoring becomes custom, FB-01 warns that no rule sets MY_MARK');
await t.focus(await page.evaluate(() => qte.S.sel)); await t.key('Control+z', 'undo');
t.expect((await page.textContent('#status')).includes('Scoring: standard') && (await xml()).includes('SCORE_AT_LEAST_2'), 'Ctrl+Z: standard again');
await done(3);

// --- path 4 ------------------------------------------------------------------------------------------------------
t.log('path 4');
await t.focus('doc-2'); await t.key('ArrowRight', 'fourth document');
t.expect((await page.textContent('#wtitle')).startsWith('red-planet.xml'), 'red-planet.xml is open');
await t.focus('q-RESPONSE'); await t.focus('tb-hint');
t.expect(await t.key('Enter', 'insert hint button') === 'wh-below', 'Hint button: Add feedback opens at once for the hint text');
t.expect(await page.$eval('input[name="when"]:checked', (e) => e.closest('label').textContent.includes('asks for the hint')), '“When” is preselected: the student asks for the hint');
await t.key('Enter'); await t.type('Think of what happens to an old bike left in the rain.'); await t.key('Escape');
t.expect((await page.textContent('.infobar')).includes('now adaptive'), 'notice: the item is now adaptive so that a hint does not cost an attempt');
await t.key('Home'); await t.key('ArrowDown', 'to the question');
await t.key('Control+Shift+F'); await t.key('Tab');
t.expect(await t.check('when') === 'w-0', '“When” starts on “answered right” for the question');
await t.key('ArrowDown'); await t.key('Enter');
await t.type('Not right: the red comes from iron oxide, rust.'); await t.key('Escape');
const y = await xml();
t.expect(y.includes('adaptive="true"') && y.includes('count-attempt="false"'), 'QTI: adaptive item, hint button with count-attempt="false"');
t.expect(/<qti-response-condition>\s*<qti-response-if>\s*<qti-or>\s*<qti-is-null>\s*<qti-variable identifier="HINT_1"\/>\s*<\/qti-is-null>\s*<qti-not>\s*<qti-variable identifier="HINT_1"\/>\s*<\/qti-not>\s*<\/qti-or>\s*<qti-response-condition>/.test(y), 'QTI: the wrong-answer feedback sits inside the guard “no hint asked” (ADR 0029 §2b)');
t.expect(/<qti-base-value base-type="identifier">completed<\/qti-base-value>/.test(y) && /<qti-member>\s*<qti-base-value base-type="identifier">HINT_HINT_1/.test(y), 'QTI: hint rule with the duplicate guard and the finishing rule (ADR 0029 §2a)');
const v = await who();
t.expect(v['hint-HINT_1'].shown.join() === 'Think of what happens to an old bike left in the rain.' && v['hint-HINT_1'].status === 'unknown', 'session: asking for the hint shows only the hint; the item is not finished');
t.expect(v['hint-wrong-HINT_1'].shown.length === 2 && v['hint-wrong-HINT_1'].status === 'completed', 'session: hint, then wrong shows the hint and the wrong-answer feedback; completed');
t.expect(v.right.shown.length === 0 && v.right.score === '1', 'session: right at once shows nothing, score 1');
t.expect(v.none.shown.join() === 'Not right: the red comes from iron oxide, rust.', 'session: an empty submission counts as wrong (fout of leeg)');
const r4 = await page.evaluate(() => qte.reread());
t.expect(r4.mode === 'standard' && r4.same, 'read back: still the recognised standard form');
t.expect((await page.evaluate(() => qte.problems())).length === 0, 'rule catalog: no problems (ADAPT-01 satisfied)');
// Rules sheet shows the groups
await t.focus('view-scoring'); await t.key('Enter', 'scoring');
const rules = await page.textContent('#tg');
t.expect(['Score', 'Feedback', 'Hints', 'Finish'].every((g) => rules.includes(g)), 'Rules sheet: groups Score · Feedback · Hints · Finish');
t.expect(await page.$eval('#finput', (e) => e.readOnly), 'standard rules are read-only in the formula bar');
await t.axe('rules sheet, adaptive with hint');
await t.focus('view-page'); await t.key('Enter', 'page');
await t.axe('red planet, hint and feedback');
await save('red-planet.xml'); await done(4);
await t.done();
