// Paths 5 and 6, keyboard only.
// 5: an item with custom rules (speed): a feedback rule in the Rules sheet, feedback added on the page gets its rule at
//    the end of the author's rules, FB-01 from the rule catalog, step by step (adaptive) → ADAPT-01 and its fix.
// 6: Show as and Try it on the official ADR 0029 example (recognised as standard): the page per example student, and a
//    hint attempt followed by a submission in Try it, kept as an example student.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml());
const who = () => page.evaluate(() => qte.who());
const save = async (f) => writeFileSync(path.join(OUTDIR, `${engine}-5c-${f}`), await xml());
const done = (n) => page.evaluate((n) => document.getElementById('p' + n).classList.add('done'), n);

// --- path 5 ------------------------------------------------------------------------------------------------------
t.log('path 5');
await t.focus('doc-4'); await t.key('Enter', 'open custom.xml');
t.expect((await page.textContent('#wtitle')).startsWith('custom.xml'), 'custom.xml is open');
t.expect((await page.textContent('#status')).includes('Scoring: custom'), 'status bar: scoring is custom (not the standard form)');
await t.focus('view-scoring'); await t.key('Enter', 'scoring view');
t.expect((await page.textContent('.mode')).includes('Scoring is custom'), 'Rules sheet: banner “Scoring is custom”');
t.expect(await t.key('Control+Shift+F', 'add feedback rule') === 'ar-fb', 'Ctrl+Shift+F in the Rules sheet opens “Add a feedback rule”');
t.expect((await page.$eval('[data-k="ar-fb"]', (e) => e.value)) === 'new-block', 'no feedback on the page yet: “New feedback in the text” is the choice');
await t.axe('add a feedback rule dialog');
await t.key('Tab'); await t.key('Tab');
t.expect(await t.check('to formula') === 'ar-f', 'two Tabs reach the formula');
await t.type('SCORE >= 3');
t.expect((await page.textContent('#ar-say')).includes('SCORE is at least 3'), 'the formula is read back in words while typing');
await t.key('Enter', 'add rule');
t.expect((await t.check('after add')).startsWith('row') && (await page.$eval('#finput', (e) => e.value)) === 'IF SCORE >= 3', 'after Add rule the new rule is selected, its formula in the formula bar');
t.expect((await page.textContent('#tg')).includes('show “(empty)”'), 'Rules › In words: the feedback rule names the feedback it shows');
let x = await xml();
t.expect(/<qti-gte>\s*<qti-variable identifier="SCORE"\/>\s*<qti-base-value base-type="float">3.0<\/qti-base-value>|<qti-gte>\s*<qti-variable identifier="SCORE"\/>\s*<qti-base-value base-type="(integer|float)">3(\.0)?<\/qti-base-value>/.test(x), 'QTI: a rule IF SCORE >= 3 at the end of the rules');
t.expect(/<qti-feedback-block outcome-identifier="FEEDBACK" identifier="RULE_\d+" show-hide="show"/.test(x) && x.includes('<qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/>'), 'QTI: a new feedback block on the page, FEEDBACK declared; no identifier typed by the author');
t.expect(x.includes('identifier="RESPONSE_1"/>\n          <qti-correct identifier="RESPONSE_1"/>') || x.includes('tolerance="0.5"'), 'QTI: the author’s own rules are untouched');
await t.axe('rules sheet, custom, with feedback rule');
// write its text on the page, through the who-sees-what row
await t.focus('view-page'); await t.key('Enter', 'page');
const fid = await page.evaluate(() => Object.values(qte.it().fbs)[0].fid);
await t.focus('row-' + fid); t.expect(await t.key('Enter', 'go to feedback') === 'fb-' + fid, 'Who sees what › row: Enter selects the feedback on the page');
await t.key('Enter'); await t.type('Excellent: right unit and right speed.'); await t.key('Escape');
let w = await who();
t.expect(w.right.shown.join() === 'Excellent: right unit and right speed.' && w['wrong-RESPONSE_2'].shown.length === 0, 'session: shown with score 3, not with score 1');
// feedback added on the page in a custom item gets its rule at the end
await t.focus('q-RESPONSE_1'); await t.key('Control+Shift+F');
t.expect((await page.textContent('#af-note')).includes('added at the end of your rules'), 'the dialog says where the rule goes');
await t.key('Tab'); await t.key('ArrowDown'); await t.key('Enter');
await t.type('Speed is distance per time, so km/h.'); await t.key('Escape');
x = await xml();
t.expect(x.lastIndexOf('RESPONSE_1_WRONG') > x.lastIndexOf('RULE_'), 'QTI: the wrong-answer rule is appended after the earlier rules');
w = await who();
t.expect(w['wrong-RESPONSE_1'].shown.join() === 'Speed is distance per time, so km/h.', 'session: the unit feedback shows when question 1 is wrong');
t.expect((await page.textContent('#side')).includes('Set by rule'), 'Properties say which rule sets it (custom scoring)');
// FB-01 from the rule catalog
await t.focus('sum-vars'); await t.key('Enter', 'open Feedback variable and more');
await t.focus('p-id'); await t.key('Control+a'); await t.type('TYPO'); await t.key('Tab');
t.expect((await page.evaluate(() => qte.problems())).some((p) => p.startsWith('FB-01')), 'rule catalog: FB-01 when no rule sets the value');
t.expect((await page.textContent('#panebody')).length > 0, 'problem shown');
await t.focus(await page.evaluate(() => qte.S.sel)); await t.key('Control+z', 'undo');
t.expect(!(await page.evaluate(() => qte.problems())).some((p) => p.startsWith('FB-01')), 'Ctrl+Z: FB-01 is gone');
await save('speed.xml');
// step by step (adaptive beyond hints) on the planets item
await t.focus('doc-4'); await t.focus('doc-0'); await t.key('Enter', 'first document');
await t.focus('q-RESPONSE'); await t.key('Control+Shift+F'); await t.key('Tab');
for (let i = 0; i < 12; i++) { if (await t.check('x') === 'w-step') break; await t.key('ArrowDown'); }
t.expect(await t.check('step') === 'w-step', 'arrows reach “After a wrong answer, let the student try again”');
t.expect((await page.textContent('[data-k="af-ok"]')) === 'Make it step by step', 'the button says what happens');
await t.key('Enter'); await t.type('Try again: think of rust.'); await t.key('Escape');
t.expect((await page.evaluate(() => qte.problems())).includes('ADAPT-01 warning'), 'rule catalog: ADAPT-01 (the item never ends) in Problems');
await t.focus('st-prob'); await t.key('Enter', 'problems');
await page.focus('[data-k^="prob-fix-"]'); t.expect((await t.key('Enter', 'fix')) !== 'BODY', 'quick fix: add a rule that ends the item');
t.expect((await page.evaluate(() => qte.problems())).length === 0, 'no problems after the fix');
w = await who();
t.expect(w.right.status === 'completed' && w['wrong-RESPONSE'].status === 'unknown' && w['wrong-RESPONSE'].shown.join() === 'Try again: think of rust.', 'session: right ends the item; wrong shows “try again” and keeps it open');
await t.axe('planets, step by step');
await save('planets-step.xml'); await done(5);

// --- path 6 ------------------------------------------------------------------------------------------------------
t.log('path 6');
const o = await page.evaluate(() => qte.open(qte.sample('6-hint-example.xml'), 'hint-example.xml'));
t.expect(o.mode === 'standard' && o.conds.join() === 'hint,right,wrong', 'the official example of ADR 0029 §2b opens as standard, with hint/right/wrong feedback');
await t.focus('tb-next'); await t.key('Enter', 'next student');
t.expect((await page.textContent('.banner')).includes('Showing as: All right'), 'Show as ▶: the first example student, “All right”');
t.expect((await page.textContent('#paper')).includes('Right: Mars.') && !(await page.textContent('#paper')).includes('Its colour comes'), 'page as “All right”: only “Right: Mars.”; the rest become one-line rows');
await t.axe('show as, all right');
for (let i = 0; i < 2; i++) await t.key('Enter', 'next');
t.expect((await page.textContent('.banner')).includes('Nothing answered') && (await page.textContent('#paper')).includes('Not right. The red planet is Mars.'), 'Show as: nothing answered shows “Not right” (wrong or empty)');
await t.key('Enter'); t.expect((await page.textContent('.banner')).includes('Asked for the hint') && (await page.textContent('#paper')).includes('Its colour comes from iron oxide.') && !(await page.textContent('#paper')).includes('Not right.'), 'Show as: after only the hint, only the hint shows (guard)');
await t.focus('banner-all'); await t.key('Enter', 'show everything');
t.expect(!(await page.$('.banner')), '“Show everything” goes back to the author view');
// Try it: hint, then Venus
await t.key('Control+F2', 'try it');
await t.focus('t-HINT_1'); await t.key('Enter', 'ask for the hint');
t.expect((await page.textContent('.cand')).includes('Its colour comes from iron oxide.') && !(await page.textContent('.cand')).includes('Not right'), 'Try it, hint: only the hint shows');
t.expect((await page.textContent('#side')).includes('no attempt used'), 'Result: the hint used no attempt');
await t.focus('t-RESPONSE_1-JUPITER'); await t.key('Space');
await t.focus('t-submit'); await t.key('Enter', 'submit');
t.expect((await page.textContent('.cand')).includes('Not right. The red planet is Mars.'), 'Try it, submit Jupiter: the wrong-answer feedback shows');
t.expect((await page.textContent('#side')).includes('completed'), 'Result: completionStatus completed');
await t.axe('try it, adaptive');
await t.focus('t-keep'); await t.key('Enter', 'keep');
await t.key('Escape', 'back');
await t.focus('st-who'); await t.key('Enter', 'who sees what');
t.expect((await page.textContent('table.who')).includes('My student 1'), 'the kept student is a column in Who sees what');
const ws = await who();
t.expect(ws['kept-1'].shown.length === 2 && ws['kept-1'].status === 'completed', 'session: the kept student (hint, then Jupiter) sees the hint and “Not right”');
await t.focus('col-kept-1'); await t.key('Enter', 'show as kept student');
t.expect((await page.textContent('.banner')).includes('My student 1'), 'a column header shows the page as that student');
await t.axe('show as, kept student');
await done(6);
await t.done();
