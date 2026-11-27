// Walks the six paths of brief 8 through the real UI, mostly by keyboard, in Chromium or WebKit.
// Usage: node paths.mjs chromium|webkit   (XML + screenshots to $OUT, default <tmpdir>/qti3-8-variant-b)
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import os from 'os';
import fs from 'fs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../..');
const { chromium, webkit } = await import(pathToFileURL(path.join(ROOT, 'node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const D = (process.env.OUT || path.join(os.tmpdir(), 'qti3-8-variant-b')) + '/'; fs.mkdirSync(D, { recursive: true });
const URL = pathToFileURL(path.resolve(HERE, '../index.html')).href;
const eng = process.argv[2] || 'chromium';
const b = await (eng === 'webkit' ? webkit : chromium).launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
const errs = []; p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const st = (fn, a) => p.evaluate(fn, a);
const xml = () => st(() => testXML());
const live = () => st(() => document.querySelector('#sb-msg').textContent);
const probs = () => st(() => problems().map((x) => x.rule + ' ' + x.text));
const order = () => st(() => CUR.rows.map((r) => (r.k === 'item' ? r.ref : r.k === 'sec' ? `[${r.id}${r.lvl > 1 ? '>' + r.lvl : ''}]` : `<${r.id}>`)).join(' '));
const focused = () => st(() => (document.activeElement === document.body ? 'BODY' : document.activeElement.id || document.activeElement.dataset.row || document.activeElement.dataset.q || document.activeElement.className));
const focusOk = async (s) => { const t = await focused(); ok(t !== 'BODY', `focus is not lost after: ${s} (${t})`); };
const row = (id) => st((id) => CUR.rows.findIndex((r) => (r.k === 'item' ? r.ref : r.id) === id), id);
const focusRow = async (id) => { const i = await row(id); await p.click(`[data-row="${i}"]`); };
// package: keyboard selection of a run of questions, then Enter
async function pickByKeyboard(first, count) {
  await p.locator('#pkgfilter').focus(); await p.keyboard.press('ArrowDown');
  const idx = await st((f) => S.pkgList.indexOf(f), first);
  for (let i = 0; i < idx; i++) await p.keyboard.press('ArrowDown');
  await p.keyboard.press(' ');
  for (let i = 1; i < count; i++) await p.keyboard.press('Shift+ArrowDown');
  await p.keyboard.press('Enter');
}

// ===== Path 1: 8 questions in 2 sections, in order, one part =====
ok((await probs()).some((x) => x.startsWith('TEST-08')), 'P1 a new test has an empty Section A: TEST-08 in Problems (allowed while editing, ADR 0015)');
await focusRow('A');
await pickByKeyboard('q01', 4);
ok(await order() === '<P1> [A] q01 q02 q03 q04', `P1 Space + Shift+↓ + Enter in the package adds q01–q04 under Section A (${await order()})`);
ok((await live()).includes('4 questions added to Section A'), 'P1 announced');
await focusRow('q04'); await p.keyboard.press('Control+Enter');
ok(await order() === '<P1> [A] q01 q02 q03 q04 [B]', 'P1 Ctrl+Enter makes Section B after Section A');
ok(await focused() === String(await row('B')), 'P1 focus is on the new section');
await p.locator('[data-q="q05"]').dragTo(p.locator(`[data-row="${await row('B')}"]`));
ok(await order() === '<P1> [A] q01 q02 q03 q04 [B] q05', `P1 drag q05 from the package onto Section B (${await order()})`);
await pickByKeyboard('q06', 3);
ok(await order() === '<P1> [A] q01 q02 q03 q04 [B] q05 q06 q07 q08', 'P1 q06–q08 added below q05 by keyboard');
await focusRow('q04'); await p.keyboard.press('Alt+Shift+ArrowUp');
ok(await order() === '<P1> [A] q01 q02 q04 q03 [B] q05 q06 q07 q08' && await focused() === String(await row('q04')), 'P1 Alt+Shift+↑ moves q04 above q03, focus follows');
await p.keyboard.press('Alt+Shift+ArrowDown');
await focusRow('B'); await p.keyboard.press('Alt+Shift+ArrowUp');
ok(await order() === '<P1> [B] q05 q06 q07 q08 [A] q01 q02 q03 q04', 'P1 Alt+Shift+↑ on a section moves it with its questions');
await p.keyboard.press('Alt+Shift+ArrowDown');
await p.keyboard.press('Alt+Shift+ArrowRight');
ok(await order() === '<P1> [A] q01 q02 q03 q04 [B>2] q05 q06 q07 q08' && /<qti-assessment-section identifier="A"[\s\S]*<qti-assessment-section identifier="B"[\s\S]*<\/qti-assessment-section>\s*<\/qti-assessment-section>/.test(await xml()), 'P1 Alt+Shift+→ nests Section B inside A (XML nested)');
await p.keyboard.press('Alt+Shift+ArrowLeft');
ok(await order() === '<P1> [A] q01 q02 q03 q04 [B] q05 q06 q07 q08', 'P1 Alt+Shift+← un-nests it');
await p.keyboard.press('ArrowLeft'); ok(await st(() => CUR.rows.find((r) => r.id === 'B').collapsed) && (await p.locator('#tree [role="treeitem"]').count()) === 8, 'P1 ← collapses Section B (aria-expanded)');
await p.keyboard.press('ArrowRight');
let x = await xml();
ok((x.match(/<qti-test-part /g) || []).length === 1 && /navigation-mode="linear" submission-mode="individual"/.test(x) && (x.match(/<qti-assessment-item-ref /g) || []).length === 8 && (await probs()).length === 0, 'P1 XML: one linear test part, 2 sections, 8 item-refs; no problems');
ok(/<qti-assessment-item-ref identifier="q01" href="items\/q01.xml"\/>/.test(x), 'P1 item-ref identifier = question identifier (ADR 0015)');
await focusOk('path 1');

// ===== Path 2: Section B picks 3 of 5, shuffled =====
await focusRow('q08'); await pickByKeyboard('q09', 1);
await focusRow('B');
await p.check('input[name="pick"][value="some"]');
await p.fill('#p-pick', '6'); await p.press('#p-pick', 'Tab');
ok((await probs()).some((t) => t.startsWith('TEST-03')), 'P2 pick 6 of 5 is an error (TEST-03)');
await p.fill('#p-pick', '3'); await p.press('#p-pick', 'Tab');
await p.locator('#p-shuf').focus(); await p.keyboard.press(' ');
x = await xml();
ok(/<qti-assessment-section identifier="B"[^>]*>\s*<qti-selection select="3"\/>\s*<qti-ordering shuffle="true"\/>/.test(x), 'P2 XML: qti-selection select="3" and qti-ordering shuffle="true"');
ok((await p.textContent(`[data-row="${await row('B')}"]`)).includes('pick 3 of 5'), 'P2 the heading says “pick 3 of 5 · shuffled”');

// ===== Path 3: 30 minutes for the test, 2 tries in section A =====
await focusRow('A'); await p.keyboard.press('Home');
ok(await st(() => S.cur) === -1, 'P3 Home goes to the test line');
await p.fill('#t-max', '30'); await p.press('#t-max', 'Tab');
await focusRow('A'); await p.selectOption('#isc-tries', '2');
x = await xml();
ok(/<qti-assessment-test [^>]*>[\s\S]*?<qti-time-limits max-time="1800"\/>\s*<qti-test-part/.test(x), 'P3 XML: qti-time-limits max-time="1800" on the test');
ok(/<qti-assessment-section identifier="A"[^>]*>\s*<qti-branch-rule[\s\S]*?|<qti-assessment-section identifier="A"[^>]*>\s*<qti-item-session-control max-attempts="2"\/>/.test(x), 'P3 XML: qti-item-session-control max-attempts="2" on Section A');
await focusRow('q01');
ok((await p.textContent('#isc-tries option[value=""]')).includes('Same as Section A: 2 tries') && (await p.textContent('.origin')).includes('from Section A'), 'P3 a question in A shows “Same as Section A: 2 tries” and where it comes from');
await focusRow('q05');
ok((await p.textContent('#isc-tries option[value=""]')).includes('Default: 1 try'), 'P3 a question in B shows the QTI default: 1 try');
await p.keyboard.press('Control+Shift+Digit8');
ok((await p.textContent(`[data-row="${await row('q01')}"]`)).includes('2 tries (from Section A)'), 'P3 Ctrl+Shift+8 shows the settings on every line, with their origin');
await p.keyboard.press('Control+Shift+Digit8');

// ===== Path 4: jump: if the points in Section A < 3, skip Section B =====
await focusRow('A'); await p.click('#addbr');
ok(await st(() => document.activeElement.id) === 'c-n', 'P4 the jump dialog opens on the number');
await p.keyboard.type('3');
ok(await p.inputValue('#c-what') === 'sec' && await p.inputValue('#c-of') === 'A' && await p.inputValue('#c-op') === '<' && await p.inputValue('#j-act') === 'skip' && await p.inputValue('#j-to') === 'B', 'P4 the sentence reads: If the points in Section A are less than 3 then skip Section B');
await p.keyboard.press('Enter');
x = await xml();
ok(/<qti-branch-rule target="EXIT_TESTPART">\s*<qti-lt>\s*<qti-variable identifier="SCORE_A"\/>/.test(x), 'P4 XML: qti-branch-rule on Section A, target EXIT_TESTPART (B is last in the part), LT(SCORE_A, 3)');
ok(/<qti-set-outcome-value identifier="SCORE_A">\s*<qti-sum>\s*<qti-test-variables variable-identifier="SCORE" section-identifier="A"\/>/.test(x), 'P4 XML: the editor adds SCORE_A = SUM(TEST_VARIABLES(SCORE, section A)) to outcome processing');
ok((await live()).includes('EXPR-02'), 'P4 the editor says why it made SCORE_A');
ok((await p.textContent(`[data-row="${await row('B')}"]`)).includes('skipped if the points in Section A are less than 3'), 'P4 Section B shows that it may be skipped');

// ===== Path 5: percentage, weight 2, feedback at 70% =====
await p.click('[data-view="points"]'); await p.check('input[name="smode"][value="percent"]');
const wi = await row('q03'); await p.fill(`[data-w="${wi}"]`, '2'); await p.press(`[data-w="${wi}"]`, 'Tab');
await p.click('#addfb'); ok(await p.inputValue('#f-n') === '70', 'P5 the feedback dialog proposes “the percentage is at least 70”'); await p.keyboard.press('Enter');
x = await xml();
ok(/<qti-assessment-item-ref identifier="q03" href="items\/q03.xml">\s*<qti-weight identifier="W" value="2"\/>/.test(x) && /<qti-test-variables variable-identifier="SCORE" weight-identifier="W"\/>/.test(x) && /<qti-outcome-maximum outcome-identifier="SCORE" weight-identifier="W"\/>/.test(x), 'P5 XML: qti-weight W=2 on q03, used in SCORE and MAXSCORE');
ok(/<qti-set-outcome-value identifier="PERCENT">/.test(x) && /<qti-test-feedback access="atEnd" outcome-identifier="TEST_FEEDBACK" identifier="FB_PCT_70" show-hide="show">/.test(x), 'P5 XML: PERCENT and qti-test-feedback atEnd at ≥ 70%');

// ===== Path 6: run through with a seed =====
await p.click('[data-view="outline"]'); await focusRow('A'); await p.keyboard.press('F9');
ok(await st(() => S.run && !!S.res && !S.res.error), 'P6 F9 opens Run through');
await p.fill('#seed', '4711'); await p.press('#seed', 'Tab');
const r1 = await st(() => S.res.order.join(','));
await p.fill('#seed', '4711'); await p.press('#seed', 'Tab');
ok(await st(() => S.res.order.join(',')) === r1, `P6 the same seed gives the same run (${r1})`);
await p.selectOption('#rmode', 'right');
let o = await st(() => ({ sc: num(S.res.outcomes.SCORE), mx: num(S.res.outcomes.MAXSCORE), pc: num(S.res.outcomes.PERCENT), fb: S.res.outcomes.TEST_FEEDBACK && S.res.outcomes.TEST_FEEDBACK.value, n: S.res.order.length, bpicked: S.res.order.filter((x) => ['q05', 'q06', 'q07', 'q08', 'q09'].includes(x)).length }));
ok(o.n === 7 && o.bpicked === 3, `P6 all right: 4 questions of A and 3 of 5 of B asked (${o.n})`);
ok(o.sc === o.mx && o.pc === 100 && o.fb === 'FB_PCT_70' && (await p.textContent('#runres')).includes('feedback “Well done'), `P6 engine: score ${o.sc} of ${o.mx}, ${o.pc}%, feedback shown`);
const mxExpect = await st(() => 4 + 1 + S.res.order.filter((x) => ['q05', 'q06', 'q07', 'q08', 'q09'].includes(x)).length);
ok(o.mx === mxExpect, `P6 most points = 4 questions of A + q03 once more (weight 2) + 3 picked of B = ${mxExpect}`);
await p.selectOption('#rmode', 'lowA');
o = await st(() => ({ a: num(S.res.outcomes.SCORE_A), st: ['q05', 'q06', 'q07', 'q08', 'q09'].map((x) => S.res.status[x].st), fb: S.res.outcomes.TEST_FEEDBACK && S.res.outcomes.TEST_FEEDBACK.value, steps: S.res.steps.join(' ') }));
ok(o.a === 0 && o.st.every((s) => s === 'skipped' || s === 'notpicked') && o.st.filter((s) => s === 'skipped').length === 3 && !o.fb, `P6 wrong in Section A: SCORE_A = 0 < 3, the jump skips Section B (${o.st.join(',')}), no feedback`);
ok((await p.textContent(`[data-row="${await row('q05')}"]`)).match(/skipped|not picked/), 'P6 the outline shows which questions were skipped or not picked');
await focusRow('q01'); await p.selectOption('#p-ans', 'wrong-right');
o = await st(() => S.res.status.q01);
ok(o.tries === 2 && o.score === 1, `P6 q01 “wrong, then right” with 2 tries in Section A: 2 tries, 1 point (item session, ADR 0033)`);
await p.selectOption('#rmode', 'right'); await focusRow('q05'); await p.selectOption('#p-ans', 'wrong-right');
o = await st(() => S.res.status.q05);
ok(!o || o.st !== 'done' || (o.tries === 1 && o.score === 0), `P6 in Section B (1 try) “wrong, then right” stays wrong (${JSON.stringify(o)})`);
await p.locator('#newrun').focus(); await p.keyboard.press('Enter');
ok(await st(() => S.seed) !== 4711 && (await live()).startsWith('New run, seed'), 'P6 New run (F9) draws a new seed');
await focusOk('path 6');
fs.writeFileSync(D + `${eng}-test.xml`, await xml());
fs.writeFileSync(D + 'q01.xml', await st(() => questionXML(bankItem('q01'))));

// ===== Rules, undo, scale =====
await p.click('[data-view="rules"]'); const rt = await p.textContent('.rulesgrid');
ok(rt.includes('SET SCORE = SUM(TEST_VARIABLES(SCORE, weight: W))') && rt.includes('BRANCH after A: IF LT(SCORE_A, 3) GO TO EXIT_TESTPART'), 'Rules: outcome processing and jumps as formulas with words');
await p.click('[data-view="outline"]'); await focusRow('q09'); await p.keyboard.press('Delete');
ok(!(await order()).includes('q09') && (await probs()).some((t) => t.startsWith('TEST-03')) === false, 'Delete removes q09 (pick 3 of 4 still fine)');
await p.keyboard.press('Control+z'); ok((await order()).includes('q09'), 'Ctrl+Z brings it back');
await p.screenshot({ path: D + `${eng}-end.png` });
const paths = await st(() => [...document.querySelectorAll('#path li')].map((li) => li.dataset.s + ':' + li.classList.contains('done')));
ok(paths.every((v) => v.endsWith('true')), 'All paths ticked: ' + paths.join(' '));
await p.click('#big');
ok((await p.locator('#tree [role="treeitem"]').count()) === 8 && (await p.textContent('#tree')).includes('10 questions'), 'Scale: 60 questions in 6 sections open collapsed: 8 lines, each section says “10 questions · n points”');
await p.keyboard.press('ArrowRight'); ok((await p.locator('#tree [role="treeitem"]').count()) === 18, '→ opens one section');
await p.keyboard.press('Alt+Shift+KeyA'); ok((await p.locator('#tree [role="treeitem"]').count()) === 68, 'Alt+Shift+A shows everything (68 lines)');
await p.keyboard.press('Alt+Shift+Digit1'); ok((await p.locator('#tree [role="treeitem"]').count()) === 8, 'Alt+Shift+1 shows the headings only, as in Word');
await focusOk('scale');
fs.writeFileSync(D + `${eng}-big.xml`, await xml());
await p.screenshot({ path: D + `${eng}-big.png` });
console.log('errors:', errs); console.log(`${eng}: ${fails} failures`);
await b.close();
