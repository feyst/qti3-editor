// Paths 1–3, keyboard where a teacher would use it: preview a multiple-choice item (wrong, wrong, right, solution);
// find why feedback never shows (FB-01) and fix it; draw a template item five times, lock A and meet the impossible
// constraint. Writes the QTI of each item to OUTDIR.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml());
const pv = () => page.evaluate(() => qte.pv());
const live = (s) => page.waitForFunction((x) => document.querySelector('#live').textContent.includes(x), s, { timeout: 3000 }).then(() => true, () => false);
const choose = async (id) => { await page.focus(`[data-k="ch-RESPONSE-${id}"]`); await t.key('Space', 'choose ' + id); };
const submit = async () => { await t.focus('pv-submit'); await t.key('Enter', 'submit'); await page.waitForTimeout(60); };
await page.waitForTimeout(200);
await t.axe('edit view, no problems');

// --- path 1 -------------------------------------------------------------------------------------------------------
t.log('path 1');
await t.focus('it-capital.xml');
const f = await t.key('Control+F2', 'preview');
t.expect(f.startsWith('ch-RESPONSE-'), `Ctrl+F2 opens the preview with focus on the first choice (${f})`);
t.expect((await page.textContent('.scen')).includes('1 attempt · feedback shown · review · solution'), 'the scenario line shows the ADR 0015 defaults in one sentence');
t.expect((await page.textContent('.playerbar')).includes('One player (qti-components)'), 'the player bar says this is one player');
await page.selectOption('[data-k="sc-max"]', '3'); await t.check('3 attempts');
t.expect(await live('3 attempts'), 'the scenario line changes to 3 attempts; the preview starts over');
await choose('A'); await submit();
t.expect((await page.textContent('.modal-fb')).includes('Not quite'), 'wrong answer: the pop-up feedback WRONG shows');
let r = await page.textContent('#side');
t.expect(r.includes('Attempt 1: Rotterdam') && r.includes('Score 0 of 1') && r.includes('Shown: pop-up “Not quite') && r.includes('Not shown: pop-up “Well done') && r.includes('needs FEEDBACK = CORRECT; FEEDBACK is WRONG'), 'the receipt: answer, score, which feedback showed and why the other did not');
await t.focus('rc-how-0'); await t.key('Enter', 'open how');
r = await page.textContent('#side');
t.expect(r.includes('Not true: the answer is the correct answer') || r.includes('Not true:'), 'the trace in sentences: the condition that was not true');
t.expect(r.includes('So “otherwise” applies') && r.includes('→ FEEDBACK becomes WRONG'), 'the trace: “otherwise” applies and FEEDBACK becomes WRONG');
await t.axe('preview after a wrong attempt');
await choose('C'); await submit();
await choose('B'); await submit();
let s = await pv();
t.expect(s.attempts.map((a) => a.score).join(',') === '0,0,1' && s.state === 'closed', `scores 0, 0, 1 and the item is closed (${JSON.stringify(s.attempts)})`);
t.expect((await page.textContent('.modal-fb')).includes('Well done'), 'right answer: the CORRECT feedback shows');
await t.focus('pv-solution'); await t.key('Enter', 'solution');
t.expect(await page.$eval('[data-k="ch-RESPONSE-B"]', (e) => e.checked && e.closest('label').classList.contains('solution')), 'the solution view marks Amsterdam as the correct answer');
await t.axe('solution view');
await t.key('Escape', 'back to editing');
writeFileSync(path.join(OUTDIR, `${engine}-capital.xml`), await xml());

// --- path 2 -------------------------------------------------------------------------------------------------------
t.log('path 2');
await t.focus('it-river.xml'); await t.key('Enter', 'open river');
t.expect(JSON.stringify(await page.evaluate(() => qte.problems())) === '["w:FB-01"]', 'river: one warning, FB-01');
t.expect((await page.textContent('[data-k="it-river.xml"]')).includes('1 warning'), 'the package list shows the warning count');
await t.key('F8', 'first problem');
const card = await page.textContent('.cur');
t.expect(card.includes('Feedback can be seen') && card.includes('In the pop-up feedback') && card.includes('Confirmed when trying: it did not appear for any of'), 'the card says what, where, and that trying confirmed it never appears');
t.expect(await page.$eval('.page .hit', (e) => e.classList.contains('blk-w')), 'the feedback is marked on the page and highlighted');
await t.focus('cur-why'); await t.key('Enter', 'why');
t.expect((await page.$$eval('.cur details a', (as) => as.map((a) => a.href))).length > 0, '“Why?” links to the spec paragraph');
await t.axe('problem card with why');
t.expect((await page.textContent('[data-k="fix-0"]')).includes('Show it when FEEDBACK is CORRECT'), 'the fix offers the value response processing really sets: CORRECT');
await t.focus('fix-0'); await t.key('Enter', 'fix');
t.expect(JSON.stringify(await page.evaluate(() => qte.problems())) === '[]' && await live('No problems left'), 'fixed: no problems left');
t.expect(/<qti-modal-feedback (?=[^>]*outcome-identifier="FEEDBACK")(?=[^>]*identifier="CORRECT")/.test(await xml()), 'QTI: the modal feedback now has identifier CORRECT');
await t.key('Control+F2', 'preview'); await choose('B'); await submit();
t.expect((await page.textContent('.modal-fb')).includes('The Volga is about'), 'in the preview the feedback now shows');
await t.key('Escape');
writeFileSync(path.join(OUTDIR, `${engine}-river.xml`), await xml());

// --- path 3 -------------------------------------------------------------------------------------------------------
t.log('path 3');
await t.focus('it-sum.xml'); await t.key('Enter', 'open sum'); await t.key('Control+F2', 'preview');
const seen = new Set();
for (let i = 0; i < 5; i++) { await t.key('F9', 'draw again'); const v = (await pv()).values; seen.add(v.A + '+' + v.B); t.expect(+v.A < +v.B, `draw ${i + 2}: ${v.A} < ${v.B}`); }
t.expect(seen.size >= 3, `five draws give different values (${[...seen].join(', ')})`);
t.expect((await page.textContent('.page')).includes('What is ' + (await pv()).values.A), 'the drawn values are printed in the item');
await t.focus('lk-A'); await t.key('Enter', 'lock A');
t.expect(await page.getAttribute('[data-k="lk-A"]', 'aria-pressed') === 'true', 'A is locked');
await t.focus('lv-A'); await page.fill('[data-k="lv-A"]', '9'); await t.key('Enter', 'A = 9');
t.expect((await pv()).constraint && (await page.textContent('[data-k="pv-constraint"]')).includes('after 100 draws the condition “A is less than B” was never true with A locked at 9'), 'locking A at 9: the condition can never be met, after 100 draws (ADR 0014)');
await t.axe('impossible constraint');
await t.key('Escape', 'back to editing');
t.expect((await page.evaluate(() => qte.problems())).includes('t:PREV-01'), 'the problems list has it under “Found when trying”');
await t.key('F8'); t.expect((await page.textContent('[data-k="fix-0"]')).includes('Unlock A'), 'the fix is “Unlock A”');
await t.axe('found when trying');
await t.focus('fix-0'); await t.key('Enter', 'unlock');
t.expect(!(await page.evaluate(() => qte.problems())).includes('t:PREV-01'), 'unlocked: the warning is gone');
writeFileSync(path.join(OUTDIR, `${engine}-sum.xml`), await xml());
await t.done();
