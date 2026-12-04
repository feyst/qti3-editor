// Paths 4–6, keyboard only: a jump "if the score of section A < 3, skip section B"; the test score as a percentage
// with weight 2 on one item and feedback at ≥ 70 %; a run with a seed, worked out by the engine.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
import { paths123 } from './setup8.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml());
const rowKey = await paths123(t);

// --- path 4 -------------------------------------------------------------------------------------------------------
t.log('path 4');
await t.focus(await rowKey('Section Section A')); await t.focus('tb-addjump'); await t.key('Enter', 'Jump…');
t.expect((await page.textContent('#dlgtitle')) === 'Jump after Section A', 'the dialog is about the section in focus');
const say0 = await page.textContent('#r-say');
t.expect(say0.includes('the score of Section A is less than 3') && say0.includes('Skips: Section B (5 items)'), 'the sentence and what it skips are shown before saving');
t.expect((await page.$eval('#r-f', (e) => e.value)) === 'SCORE_A < 3.0', 'the formula in the step-4 notation reads the outcome SCORE_A (ADR 0037; a jump may not use test functions, EXPR-02)');
t.expect(!(await page.$$eval('#r-target option', (o) => o.map((x) => x.value))).includes('EXIT_SECTION'), 'section A sits directly in the part: “end of this section” is not offered (ADR 0037, TEST-02)');
await t.axe('jump dialog');
await page.focus('#r-n'); await t.key('Enter', 'OK');
let x = await xml();
t.expect(/<qti-assessment-section identifier="A"[^>]*>\s*<qti-branch-rule target="EXIT_TESTPART"><qti-lt><qti-variable identifier="SCORE_A"\/><qti-base-value base-type="float">3.0<\/qti-base-value><\/qti-lt><\/qti-branch-rule>/.test(x), 'QTI: qti-branch-rule target EXIT_TESTPART first in section A (XSD order), reading SCORE_A');
t.expect(x.includes('<qti-outcome-declaration identifier="SCORE_A" cardinality="single" base-type="float" view="author"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>'), 'QTI (ADR 0037): SCORE_A is declared float, view author, default 0');
t.expect(/<qti-outcome-processing><qti-outcome-condition><qti-outcome-if><qti-not><qti-is-null><qti-test-variables variable-identifier="SCORE" section-identifier="A"\/><\/qti-is-null><\/qti-not><qti-set-outcome-value identifier="SCORE_A"><qti-sum><qti-test-variables variable-identifier="SCORE" section-identifier="A"\/><\/qti-sum><\/qti-set-outcome-value><\/qti-outcome-if><\/qti-outcome-condition>/.test(x), 'QTI (ADR 0037): the outcome processing keeps SCORE_A first, behind the NULL guard');
const jr = await page.$$eval('tr.rule', (r) => r.map((x) => x.getAttribute('aria-label')));
t.expect(jr.some((l) => l.startsWith('Jump: If the score of Section A is less than 3, go to the end of the test part. Skips Section B (5 items)')), 'the jump is a row in the outline, in words, with what it skips');
t.expect((await page.evaluate(() => qte.problems())).length === 0, 'no problems (linear, forward, individual)');

// --- path 5 -------------------------------------------------------------------------------------------------------
t.log('path 5');
await t.key('Control+PageDown', 'Test score sheet');
await t.focus('sm-pct'); await t.key('Space', 'percentage');
t.expect((await page.textContent('#sheet-score')).includes('Standard test score'), 'the sheet writes the standard test score');
await t.focus('w-item-01'); await page.fill('[data-k="w-item-01"]', '2'); await t.key('Tab', 'weight 2');
t.expect((await page.textContent('#sheet-score tfoot')).includes('7'), 'the engine gives MAXSCORE 7: 3 items in A (one weighs 2) + 3 chosen in B');
await t.focus('fb-title'); await t.type('Well done'); await t.focus('fb-text'); await t.type('You passed this test.'); await t.focus('fb-add'); await t.key('Enter', 'add feedback at 70');
x = await xml();
t.expect(x.includes('<qti-weight identifier="WEIGHT" value="2"/>') && x.includes('<qti-outcome-declaration identifier="PERCENT" cardinality="single" base-type="float"/>'), 'QTI: qti-weight on the item-ref and a PERCENT outcome');
t.expect(/<qti-set-outcome-value identifier="SCORE"><qti-sum><qti-test-variables variable-identifier="SCORE" weight-identifier="WEIGHT"\/><\/qti-sum>/.test(x) && /<qti-set-outcome-value identifier="MAXSCORE"><qti-sum><qti-outcome-maximum outcome-identifier="SCORE" weight-identifier="WEIGHT"\/>/.test(x), 'QTI: SCORE and MAXSCORE through TESTVARIABLES and OUTCOMEMAX with the weight');
t.expect(/<qti-outcome-if><qti-gte><qti-variable identifier="PERCENT"\/><qti-base-value base-type="float">70.0<\/qti-base-value><\/qti-gte><qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">FB_70<\/qti-base-value>/.test(x) && x.includes('<qti-test-feedback access="atEnd" outcome-identifier="FEEDBACK" identifier="FB_70" show-hide="show" title="Well done"><qti-content-body><p>You passed this test.</p></qti-content-body></qti-test-feedback>'), 'QTI: FEEDBACK = FB_70 at ≥ 70 and a qti-test-feedback at the end');
await t.axe('score sheet');
await t.key('Control+PageDown', 'Rules sheet');
const rr = await page.$$eval('#sheet-rules tr[data-k]', (r) => r.map((x) => x.getAttribute('aria-label')));
t.expect(rr.length === 7 && rr[0].startsWith('If') && rr[1].startsWith('Set SCORE_A') && rr[4].startsWith('Set PERCENT'), `the Rules sheet shows the outcome processing in the step-4 notation, SCORE_A first (${rr.length} rows)`);
x = await xml();
t.expect(x.includes('<qti-sum><qti-test-variables variable-identifier="SCORE" section-identifier="A" weight-identifier="WEIGHT"/></qti-sum>'), 'with weights in the test, SCORE_A takes the weight over (ADR 0037)');

// --- path 6 -------------------------------------------------------------------------------------------------------
t.log('path 6');
await t.key('F9', 'run the test');
let out = await page.evaluate(() => qte.run());
t.expect(out.SCORE === '7.0' && out.MAXSCORE === '7.0' && out.PERCENT === '100.0' && out.FEEDBACK === 'FB_70', `all right: SCORE 7, MAXSCORE 7, 100 %, feedback FB_70 (${JSON.stringify(out)})`);
t.expect((await page.textContent('#side')).includes('Well done'), 'the feedback is shown as the student sees it');
const notes = await page.$$eval('#side .plain li', (l) => l.map((x) => x.textContent));
t.expect(notes.some((n) => n.startsWith('Section B: chose 3 of 5')) && notes.some((n) => n.startsWith('Section B: shuffled')), 'the draw of seed 42: which 3 of section B, in which order');
await t.axe('try the test');
await page.selectOption('[data-k="t-preset"]', 'firstwrong'); await t.check('first section wrong');
await t.focus('t-run'); await t.key('Enter', 'run again');
out = await page.evaluate(() => qte.run()); const steps = await page.evaluate(() => qte.steps());
t.expect(out.SCORE === '0.0' && out.MAXSCORE === '7.0' && out.PERCENT === '0.0', `section A wrong: SCORE 0, MAXSCORE still 7 (${JSON.stringify(out)})`);
t.expect(steps.some((s) => s === 'After Section A: jump to EXIT_TESTPART? yes') && (await page.textContent('#side')).includes('still count') , 'the route shows the jump, and that the skipped items still count in MAXSCORE (ADR 0036)');
await page.fill('[data-k="t-seed"]', '7'); await t.key('Tab', 'another seed'); await t.focus('t-run'); await t.key('Enter');
const notes7 = await page.$$eval('#side .plain li', (l) => l.map((x) => x.textContent));
t.expect(notes7.join() !== notes.join(), 'another seed draws differently');
// the same through the engine directly (the item scores and the sum come from the engine, not from the page)
const direct = await page.evaluate(() => { const test = QtiE.parseXml(qte.xml()).root; const items = {}; for (const k of Object.keys(SAMPLES).filter((x) => x.startsWith('items/'))) items[k] = QtiE.parseXml(SAMPLES[k]).root; const r = qte.flow.run(test, items, {}, 42); return r.outcomes.PERCENT.value; });
t.expect(direct === 100, 'a run straight on the engine objects gives the same 100 %');
writeFileSync(path.join(OUTDIR, `${engine}-test-b.xml`), await xml());
// TEST-09 (ADR 0036): with "all at the end", the jump on section A cannot see the points of section A yet
t.log('TEST-09');
await t.key('Control+PageUp'); await t.key('Control+PageUp', 'back to the outline'); await t.focus(await rowKey('Part')); await t.key('Enter');
await page.selectOption('[data-k="p-sub"]', 'simultaneous'); await t.check('submission all at the end');
const pr = await page.evaluate(() => qte.problems());
t.expect(pr.includes('warning:TEST-09'), `a part with submission at the end gives the TEST-09 warning for the jump (${pr.join(', ')})`);
await page.selectOption('[data-k="p-sub"]', 'individual'); await t.check('per item again');
t.expect((await page.evaluate(() => qte.problems())).length === 0, 'per item again: no problems');
// ADR 0037: when the last jump that reads SCORE_A goes, SCORE_A and its condition go too
t.log('remove the jump');
const jk = await page.$eval('tr.rule', (r) => r.dataset.k); await t.focus(jk); await t.key('Delete', 'delete the jump');
x = await xml();
t.expect(!x.includes('qti-branch-rule') && !x.includes('SCORE_A') && x.includes('<qti-set-outcome-value identifier="PERCENT">'), 'jump deleted: SCORE_A and its condition are gone, the test score stays');
await t.done();
