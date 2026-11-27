// Paths 3–6 on two-questions.xml: standard scoring → own rules → "both correct: 3, otherwise the sum" →
// grade table → score tester and Evaluate formula. Keyboard first; the formula is built once by typing and once
// with Insert function + Function arguments.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml('two-questions.xml'));
const score = () => page.textContent('[data-out="SCORE"] td');
const rowsText = () => page.$$eval('tr[data-row]', (rs) => rs.map((r) => r.querySelector('td:nth-child(2)').textContent.replace(/\s+/g, ' ').trim() + ' | ' + (r.querySelector('.fx-f')?.textContent || '')));
const selRowKey = () => page.evaluate(() => document.querySelector('tr[data-row][aria-selected="true"]')?.dataset.k);
const rowKey = (i) => page.evaluate((i) => document.querySelectorAll('tr[data-row]')[i].dataset.k, i);

// --- path 3: two questions, standard scoring, MAXSCORE computed, then own rules ---------------------------------------
t.log('path 3');
await t.focus('doc-0'); await t.key('ArrowRight'); await t.key('ArrowRight', 'to two-questions.xml');
await t.focus('view-scoring'); await t.key('Enter', 'Scoring view');
const pts = await page.textContent('#sheet-points');
t.expect(pts.includes('Question 2') && pts.includes('= sum of the questions') && /2\s*\(computed\)/.test(pts), 'Points sheet: two questions, SCORE = sum, MAXSCORE 2 computed');
t.expect((await page.textContent('#status')).includes('Standard · written out'), 'status bar says which layer decides: standard, written out (ADR 0029)');
await t.key('Control+PageDown'); await t.key('Control+PageDown', 'to Rules');
t.expect((await rowsText()).length === 5, 'Rules sheet shows the standard form: 1 set + 2 × (If + Set)');
await t.axe('rules sheet, standard (read-only)');
await t.focus('b-tocustom-rules'); await t.key('Enter', 'Edit rules myself…');
t.expect(await page.$('#dlgroot [role="dialog"]') !== null, 'a dialog explains what changes');
await t.axe('dialog edit rules myself');
await t.key('Enter', 'confirm');
t.expect((await page.textContent('#status')).includes('Custom rules'), 'status bar: custom rules');
t.expect((await page.textContent('#sheet-rules')).includes('exactly the standard scoring'), 'banner: these rules are exactly the standard scoring, so going back loses nothing');
// back and forth without loss
await t.focus('b-toauto-rules'); await t.key('Enter', 'Back to standard (equivalent: no dialog)');
t.expect((await page.textContent('#status')).includes('Standard · written out') && !(await page.$('#dlgroot [role="dialog"]')), 'back to standard at once, nothing lost');
await t.focus('b-tocustom-rules'); await t.key('Enter'); await t.key('Enter', 'custom again');

// --- path 4: "if question 1 and question 2 are correct then 3 points, otherwise the sum" --------------------------------
t.log('path 4');
await t.focus(await rowKey(0));
await t.focus('tb-add-if'); await t.key('Enter', 'add If');
t.expect(await t.check('after add') === 'finput', 'a new If puts the cursor in the formula bar');
await t.type('AND(RESPONSE_1 = COR');
t.expect(await page.$eval('#ac', (e) => !e.hidden && e.textContent.includes('CORRECT')), 'typing COR suggests CORRECT (autocomplete)');
await t.key('Tab', 'accept the suggestion');
await t.type('RESPONSE_1), RESPONSE_2)');
t.expect((await page.textContent('#fhint')).includes('needs true/false'), 'while typing, the hint already says what is wrong');
await t.key('Enter', 'commit');
const r1 = await page.textContent('#sheet-rules');
t.expect(r1.includes('draft') && r1.includes('needs true/false, this is a whole number'), 'a mistyped condition stays a draft with the error at its place (RESPONSE_2 is a number, not true/false)');
t.expect(!(await xml()).includes('<qti-and>'), 'the draft is not in the QTI (ADR 0014 point 4)');
t.expect((await page.textContent('#status')).includes('1 draft'), 'status bar counts the draft');
await t.axe('rules sheet with a draft');
// redo the condition with Insert function + Function arguments
await t.key('Enter', 'edit again'); await page.$eval('#finput', (e) => { e.value = ''; }); await t.check('clear');
await t.key('Shift+F3', 'Insert function');
t.expect(await page.$('#fsearch') !== null, 'Insert function dialog opens');
await t.type('all true');
t.expect((await page.textContent('#fnlist')).includes('AND'), 'searching “all true” finds AND');
await t.axe('insert function dialog');
await t.key('Enter', 'choose AND');
t.expect(await page.$('#arg-0') !== null, 'Function arguments opens for AND');
await page.focus('#arg-0'); await t.type('RESPONSE_1 = CORRECT(RESPONSE_1)');
await page.click('[data-argadd]'); await t.check('add a condition');
await page.focus('#arg-1'); await t.type('RESPONSE_2 = CORRECT(RESPONSE_2)');
await t.axe('function arguments dialog');
await t.key('Enter', 'OK');
t.expect((await page.$eval('#finput', (e) => e.value)) === 'AND(RESPONSE_1 = CORRECT(RESPONSE_1), RESPONSE_2 = CORRECT(RESPONSE_2))', 'Function arguments wrote AND(…) into the formula bar');
await t.key('Enter', 'commit the condition');
t.expect(!(await page.textContent('#status')).includes('draft'), 'no drafts left');
const ifKey = await selRowKey();
await t.key('Alt+Shift+ArrowUp', 'move the If to the top');
t.expect((await rowsText())[0].startsWith('If') && (await rowsText())[0].includes('AND('), 'the If is now row 1');
await t.focus(ifKey); await t.focus('tb-add-set'); await t.key('Enter', 'add Set inside the If');
await t.type('3.0'); await t.key('Enter');
await t.focus('tb-add-else'); await t.key('Enter', 'add Otherwise');
// move the three old rules into the Otherwise
for (let i = 0; i < 3; i++) {
  const after = await page.evaluate(() => { const r = qte.item().rp.rules[1]; return r?.t === 'cond' ? r.br[0].u : r?.u; });
  await t.focus('row-' + after); await t.key('Alt+Shift+ArrowRight', 'move into the Otherwise');
}
const struct = await page.evaluate(() => { const r = qte.item().rp.rules; return r.length + ':' + r[0].br.map((b) => b.t + b.rules.length).join(','); });
t.log('  ' + struct + ' ' + JSON.stringify(await rowsText()));
t.expect(struct === '1:if1,else3', 'structure: one If (3 points) with an Otherwise holding the three standard rules');
t.expect((await page.textContent('.rulesumm')).replace(/\s+/g, ' ').includes('If question 1 is correct and question 2 is correct:SCORE becomes 3.Otherwise:SCORE becomes 0.If question 1 is correct:SCORE becomes SCORE + 1.'), 'plain-language summary reads the rules as nested sentences');
const rowLabel = await page.$eval('tr[data-row]', (r) => r.getAttribute('aria-label'));
t.expect(rowLabel.includes('If question 1 is correct and question 2 is correct, then'), 'the treegrid row has the sentence as its name (screen reader reads the rule)');
// tester: both correct gives 3, above MAXSCORE 2
await t.focus('t-correct'); await t.key('Enter', 'use correct answers');
t.expect(await score() === '3.0', 'tester: both correct gives 3.0');
t.expect((await page.textContent('.try')).includes('higher than MAXSCORE 2'), 'tester warns: SCORE 3 is higher than MAXSCORE 2');
await t.focus('fixmax'); await t.key('Enter', 'Set MAXSCORE to 3');
const x4 = await xml();
t.expect(/identifier="MAXSCORE"[\s\S]*?<qti-value>3<\/qti-value>/.test(x4) && x4.includes('normal-maximum="3"'), 'QTI: MAXSCORE 3 and SCORE normal-maximum 3');
t.expect(/<qti-response-if>\s*<qti-and>[\s\S]*<qti-response-else>/.test(x4), 'QTI: response-if with qti-and, and a response-else');
await t.axe('rules sheet, custom, with test results');

// --- path 6: score tester on path 4 ---------------------------------------------------------------------------------------
t.log('path 6');
const testCol = () => page.$$eval('tr[data-row]', (rs) => rs.map((r) => r.querySelector('td:nth-child(4)').textContent.trim()));
let tc = await testCol();
t.expect(tc[0].includes('TRUE') && tc[0].includes('taken') && tc[1].includes('SCORE = 3.0') && tc[2].includes('not reached'), 'Test column: If TRUE → taken, SCORE = 3.0, Otherwise not reached');
await t.focus('t-save'); await t.key('Enter', 'save as a test');
await t.focus('t-RESPONSE_2'); await page.fill('[data-k="t-RESPONSE_2"]', '11'); await t.key('Tab', 'answer 11');
t.expect(await score() === '1.0', 'tester: question 2 wrong gives 1.0 (the sum)');
tc = await testCol(); t.log('  ' + JSON.stringify(tc));
t.expect(tc[0].includes('FALSE') && tc[0].includes('skipped') && tc[2].includes('taken'), 'Test column: If FALSE → skipped, Otherwise taken');
await t.focus('t-save'); await t.key('Enter', 'save second test');
await t.focus('t-RESPONSE_2'); await page.fill('[data-k="t-RESPONSE_2"]', '12'); await t.key('Tab');
await t.focus('t-RESPONSE_1-none'); await t.key('Space', 'no answer to question 1');
tc = await testCol(); t.log('  ' + JSON.stringify(tc));
t.expect(tc[0].includes('NULL') && tc[0].includes('NULL counts as not true'), 'NULL is explained where it happens: the If is skipped');
await t.focus('t-RESPONSE_1-AMS'); await t.key('Space'); await t.focus('t-RESPONSE_2'); await page.fill('[data-k="t-RESPONSE_2"]', '11'); await t.key('Tab');
await t.focus('row-' + await page.evaluate(() => qte.item().rp.rules[0].br[0].u));
await t.focus('t-eval'); await t.key('Enter', 'Evaluate selected rule');
t.expect(await page.$('#evalbox') !== null, 'Evaluate formula dialog opens');
const steps = [];
for (let i = 0; i < 12; i++) { steps.push(await page.textContent('#evalbox')); if ((await page.textContent('#evalmsg')).startsWith('Result')) break; await t.key('Enter', 'Evaluate'); }
t.expect(steps[0].includes('RESPONSE_1 = CORRECT(RESPONSE_1)') && steps.some((s) => s.includes('#AMS = #AMS')) && (await page.textContent('#evalmsg')).includes('Result: FALSE'), 'Evaluate steps through: #AMS = #AMS …, result FALSE (question 2 is 11)');
await t.axe('evaluate dialog');
await t.key('Escape', 'close');
t.expect((await page.textContent('.tests')).includes('✓ same'), 'saved tests still give the same score');

// --- path 5: conversion table SCORE → GRADE ------------------------------------------------------------------------------
t.log('path 5');
await t.focus('sheettab-rules'); await t.key('ArrowLeft', 'to Variables');
await t.axe('variables sheet');
await t.focus('tb-grade'); await t.key('Enter', 'Add a grade…');
t.expect((await page.textContent('#dlgroot')).includes('maximum 3'), 'the grade dialog starts from MAXSCORE 3');
await t.key('Enter', 'add grade');
const x5 = await xml();
t.expect(x5.includes('<qti-interpolation-table') && x5.includes('<qti-lookup-outcome-value identifier="GRADE">'), 'QTI: GRADE with an interpolation table and a lookup-outcome-value rule');
await t.focus('t-correct'); await t.key('Enter');
t.expect((await page.textContent('[data-out="GRADE"] td')) === '10.0', 'tester: all correct gives GRADE 10.0');
await t.focus('t-RESPONSE_2'); await page.fill('[data-k="t-RESPONSE_2"]', '11'); await t.key('Tab');
t.expect((await page.textContent('[data-out="GRADE"] td')) === '4.0', 'tester: SCORE 1 gives GRADE 4.0');
await t.focus('te-tgt-1'); await page.fill('[data-k="te-tgt-1"]', '7.5'); await t.key('Tab', 'change a grade in the table');
t.expect((await xml()).includes('target-value="7.5"'), 'the table is editable in Variables');
await t.axe('variables sheet with conversion table');
writeFileSync(path.join(OUTDIR, `${engine}-two-questions.xml`), await xml());
// undo still works through all of it
await t.focus('sheettab-variables'); await t.key('Control+z', 'undo');
t.expect(!(await xml()).includes('target-value="7.5"'), 'Ctrl+Z undoes the last change');
await t.done();
