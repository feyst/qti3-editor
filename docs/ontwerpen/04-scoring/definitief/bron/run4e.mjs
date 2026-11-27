// The take-overs and repairs of ADR 0034 that the six paths do not cover: adaptive (ADR 0029 §1, ADAPT-01),
// the lexical form of literals, the layer bar naming the deviating rule, named groups, F8 to the next problem,
// a long condition split into a step, "go to the rule that set SCORE", MAXSCORE "set by you", and i18n.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR, canonical } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = (f) => page.evaluate((f) => qte.xml(f), f);
const save = async (f, name) => writeFileSync(path.join(OUTDIR, `${engine}-e-${name || f}`), await xml(f));
const norm = async (x) => (await canonical(x)).replace(/>\s+</g, '><');

// --- adaptive (ADR 0029 §1) ---------------------------------------------------------------------------------------------
t.log('adaptive');
await t.focus('door-0'); await t.key('Enter', 'Points sheet of planets.xml');
await t.focus('adaptive'); await t.key('Space', 'make the item adaptive');
t.expect((await page.textContent('#live')).includes('This item is now adaptive: scoring becomes custom'), 'turning adaptive on in standard scoring says that scoring becomes custom (ADR 0029 §1)');
const pb = await page.textContent('#sheet-points');
t.expect(pb.includes('(adaptive item)') && pb.includes('ADAPT-01') && pb.includes('adaptive, so its scoring is always your own rules'), 'the banner says “adaptive item”, why it is custom, and warns ADAPT-01');
let x = await xml('planets.xml');
t.expect(x.includes('adaptive="true"') && !x.includes('template=') && x.includes('<qti-response-else>'), 'QTI: adaptive, the template written out as rules (unchanged score)');
await t.focus('b-adaptfix-points'); await t.key('Enter', 'add completionStatus');
x = await xml('planets.xml');
t.expect(/<qti-set-outcome-value identifier="completionStatus">\s*<qti-base-value base-type="identifier">completed<\/qti-base-value>/.test(x) && !(await page.textContent('#sheet-points')).includes('ADAPT-01'), 'the quick fix adds “completionStatus becomes #completed”; ADAPT-01 is gone');
const rd = await page.evaluate((x) => { const it = qte.readItem(x, 'a.xml'); return it.rp.mode + '|' + it.rp.readAs; }, x);
t.expect(rd === 'custom|custom (adaptive item)', 'an adaptive item is read as custom, never as the standard form');
const done = await page.evaluate(() => qte.run('planets.xml', { RESPONSE: ['MARS', 'VENUS'] }));
t.expect(done.SCORE === '1.0' && done.completionStatus === 'completed', 'engine: the adaptive item scores and ends (completionStatus completed)');
await t.axe('points, adaptive');
await save('planets.xml', 'adaptive.xml');
await t.key('Control+z', 'undo the quick fix'); await t.focus('adaptive'); await t.key('Control+z', 'undo adaptive');
t.expect((await xml('planets.xml')).includes('template=') && !(await xml('planets.xml')).includes('adaptive="true"'), 'Ctrl+Z goes back to the template');

// --- two-questions: lexical literals, deviation, split, go to, MAXSCORE ---------------------------------------------------
t.log('custom rules');
await t.focus('doc-0'); await t.key('ArrowRight'); await t.key('ArrowRight', 'two-questions.xml');
await t.focus('b-tocustom-points'); await t.key('Enter'); await t.key('Enter', 'edit rules myself');
const first = await page.evaluate(() => qte.item().rp.rules[0].u);
await t.focus('row-' + first); await t.key('F2'); await page.$eval('#finput', (e) => { e.value = 'VALUE("0", float) + 0.0'; }); await page.fill('#finput', '0.0 '); await t.key('Enter', 'commit 0.0 with a space');
t.expect(/<qti-set-outcome-value identifier="SCORE">\s*<qti-base-value base-type="float">0<\/qti-base-value>/.test(await xml('two-questions.xml')), 'a float 0 that the author did not change stays “0”, not “0.0” (lexical form kept)');
const setU = await page.evaluate(() => qte.item().rp.rules[1].br[0].rules[0].u);
await t.focus('row-' + setU); await t.key('F2'); await page.fill('#finput', 'SUM(SCORE, 1.0)'); await t.key('Enter', 'same sum written as a function');
t.expect(!(await xml('two-questions.xml')).includes('>1.0<'), '…also inside a changed formula: SUM(SCORE, 1.0) keeps the 1 of the file');
t.expect((await page.textContent('#sheet-rules')).includes('give exactly the standard scoring'), 'still exactly the standard scoring');
await t.focus('row-' + setU); await t.focus('tb-add-if'); await t.key('Enter', 'add an If (after the selected Set, inside question 1)');
await page.fill('#finput', 'AND(RESPONSE_1 = CORRECT(RESPONSE_1), OR(EQUAL(CORRECT(RESPONSE_2), RESPONSE_2, tolerance-mode: absolute, tolerance: 0.5), RESPONSE_2 >= 20))'); await t.key('Enter', 'the jury rule');
await t.key('Alt+Shift+ArrowLeft', 'move it out of the If'); await t.key('Alt+Shift+ArrowDown', 'and below question 2');
const banner = await page.textContent('#sheet-rules .mode');
t.expect(/Row 6 \(If question 1 is correct and \(question 2 is within ±0\.5 of the correct answer or question 2 is at least 20\), then:\) is not one of the standard forms/.test(banner), 'the layer bar names the deviating rule, with brackets (from C)');
const ifU = await page.evaluate(() => qte.item().rp.rules[3].br[0].u);
t.expect(await page.$(`[data-split="${ifU}"]`) !== null, 'a long condition offers “Make a step of the longest part”');
await page.click(`[data-split="${ifU}"]`); await t.check('split');
const sp = await page.evaluate(() => { const r = qte.item().rp.rules; return [r[3].t, r[3].id, printFormula(r[4].br[0].x)]; });
t.expect(sp[0] === 'set' && sp[1] === 'STEP_1' && sp[2] === 'AND(RESPONSE_1 = CORRECT(RESPONSE_1), STEP_1)', 'the longest part became STEP_1, set just before the If');
await t.focus('row-' + ifU); await t.focus('tb-add-set'); await t.key('Enter'); await page.fill('#finput', '3.0'); await t.key('Enter', 'then SCORE becomes 3');
await t.focus('t-RESPONSE_1-AMS'); await t.key('Space'); await t.focus('t-RESPONSE_2'); await page.fill('[data-k="t-RESPONSE_2"]', '19'); await t.key('Tab');
t.expect((await page.textContent('[data-out="SCORE"] td')) === '1.0' && (await page.textContent('[data-out="STEP_1"] td')) === 'false', 'engine: 19 is neither within ±0.5 of 12 nor ≥ 20: STEP_1 false, SCORE 1.0');
await page.fill('[data-k="t-RESPONSE_2"]', '12.4'); await t.key('Tab');
t.expect((await page.textContent('.try')).includes('Not a whole number'), 'a decimal answer to a whole-number question is refused by the tester');
await page.fill('[data-k="t-RESPONSE_2"]', '25'); await t.key('Tab');
t.expect((await page.textContent('[data-out="SCORE"] td')) === '3.0', 'engine: 25 ≥ 20, so SCORE 3.0');
await t.focus('t-goto'); await t.key('Enter', 'go to the rule that set SCORE last');
const gone = await t.check('goto');
t.expect(gone === 'row-' + await page.evaluate(() => qte.item().rp.rules[4].br[0].rules[0].u), 'from the tester to the rule that set SCORE last');
await t.focus('sheettab-rules'); await t.key('ArrowLeft', 'Variables'); await t.focus('decl-MAXSCORE'); await t.key('Enter');
await t.focus('v-def'); await page.fill('[data-k="v-def"]', ''); await t.key('Tab', 'empty MAXSCORE');
x = await xml('two-questions.xml');
t.expect(!/identifier="MAXSCORE"[^>]*>\s*<qti-default-value>/.test(x) && !/identifier="SCORE"[^>]*normal-maximum/.test(x), 'an empty MAXSCORE also clears the normal maximum of SCORE');
await t.focus('sheettab-variables'); await t.key('ArrowLeft', 'Points');
t.expect((await page.textContent('tfoot')).includes('a test cannot scale this item'), 'the Points sheet notes what an empty MAXSCORE means (ADR 0021)');
await t.key('Control+z', 'undo'); await t.check('undo');
t.expect((await page.textContent('tfoot')).includes('set by you'), 'MAXSCORE in own rules is “set by you” (beslispunt 4)');
await t.axe('points, custom, MAXSCORE set by you');
await save('two-questions.xml');

// --- every-expression: F8, named group, lossless with the name --------------------------------------------------------------
t.log('long RP');
await t.key('F10'); await t.key('Enter'); for (let i = 0; i < 4; i++) await t.key('ArrowDown'); await t.key('Enter', 'open every-expression.xml');
await t.focus('view-scoring'); await t.key('Enter'); await t.focus('sheettab-points'); await t.key('End', 'Rules');
await t.key('F8', 'next problem');
const live = await page.textContent('#live'); const on = await t.check('f8');
t.expect(/^Problem 1 of \d+: Row \d+:/.test(live) && on.startsWith('row-'), `F8 goes to the first problem and says it (${live.slice(0, 60)}…)`);
const g0 = await page.evaluate(() => qte.item().rp.rules[0].u);
await t.focus('row-' + g0); await page.fill('[data-k="namebox"]', 'Values'); await t.key('Tab', 'name the group');
const xe = await xml('every-expression.xml');
t.expect(xe.includes('<qti-response-processing-fragment>\n      <!--qte-label: Values -->'), 'a named group keeps its name as a comment inside the fragment');
const back = await page.evaluate((x) => qte.writeItem(qte.readItem(x, 'e.xml')), xe);
t.expect(await norm(back) === await norm(xe), 'the name survives reading and writing (lossless, C14N with comments)');
t.expect((await page.textContent('.rulesumm')).includes('Group “Values”:'), '“In short” uses the group name');
await t.focus('row-' + g0); await t.key('ArrowLeft', 'collapse');
t.expect((await page.$eval(`[data-k="row-${g0}"]`, (r) => r.getAttribute('aria-label'))).includes('rules hidden'), 'a collapsed group says how many rules it hides');
await save('every-expression.xml', 'every-expression-named.xml');

// --- i18n (ADR 0034 point 3) ------------------------------------------------------------------------------------------------
t.log('i18n');
await t.focus('doc-2'); await t.key('Enter', 'two-questions.xml'); await t.focus('view-scoring'); await t.key('Enter'); await t.focus('sheettab-points'); await t.key('End');
await t.key('F10'); await t.key('ArrowRight'); await t.key('ArrowRight'); await t.key('Enter', 'View menu');
for (let i = 0; i < 5; i++) await t.key('ArrowDown');
t.expect((await page.evaluate(() => document.activeElement.textContent)).includes('Nederlands'), 'View › Language of the sentences: Nederlands');
await t.key('Enter', 'switch to Dutch');
const nl = await page.textContent('#sheet-rules');
t.expect(nl.includes('Als vraag 1 goed is en') && nl.includes('AND(RESPONSE_1 = CORRECT(RESPONSE_1)'), 'sentences in Dutch, the formula unchanged');
const ifRow = await page.evaluate(() => qte.item().rp.rules.find((r) => r.t === 'cond').br[0].u);
await t.focus('row-' + ifRow); await t.key('F2'); await t.key('End'); await t.key('Shift+F3', 'Insert function in Dutch');
await t.type('minstens');
t.expect((await page.$eval('#fnlist [aria-selected="true"]', (e) => e.textContent)).startsWith('GTE') && (await page.textContent('#fnlist')).includes('Minstens één waar'), 'search on the translated name: “minstens” finds GTE first, OR after it');
await page.fill('#fsearch', 'qti-gte'); await t.check('qti name');
t.expect((await page.$eval('#fnlist [aria-selected="true"]', (e) => e.textContent)).startsWith('GTE'), 'search on the QTI name works too');
await t.key('Escape', 'close');
await t.axe('rules in Dutch');
await t.done();
