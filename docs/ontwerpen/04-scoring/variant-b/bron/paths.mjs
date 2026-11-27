// Walks the six paths of brief 4 through the real UI, in Chromium or WebKit. Path 4 and 6 keyboard only.
// Usage: node paths.mjs chromium|webkit   (XML + screenshots to $OUT, default <tmpdir>/qti3-4-variant-b)
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import os from 'os';
import fs from 'fs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../..');
const { chromium, webkit } = await import(pathToFileURL(path.join(ROOT, 'node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const D = (process.env.OUT || path.join(os.tmpdir(), 'qti3-4-variant-b')) + '/'; fs.mkdirSync(D, { recursive: true });
const URL = pathToFileURL(path.resolve(HERE, '../index.html')).href;
const eng = process.argv[2] || 'chromium';
const b = await (eng === 'webkit' ? webkit : chromium).launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
const errs = []; p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const act = () => p.evaluate(() => { const a = document.activeElement; return a === document.body ? 'BODY' : (a.id || a.getAttribute('aria-label') || a.tagName); });
const focusOk = async (s) => { const t = await act(); ok(t !== 'BODY', `focus not on body after: ${s} (${String(t).slice(0, 50)})`); };
const st = (fn, a) => p.evaluate(fn, a);
const xml = () => st(() => itemXML());
const rowLabel = () => p.evaluate(() => { const c = document.activeElement.cloneNode(true); c.querySelectorAll('[aria-hidden="true"], .qn').forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); }); // the accessible name: content minus aria-hidden
const live = () => p.evaluate(() => document.querySelector('#sb-msg').textContent);
async function pick(text) { await p.keyboard.press('Enter'); await p.locator('#pk-q').waitFor(); await p.keyboard.type(text); await p.keyboard.press('Enter'); }

// ===== Path 1: multiple choice, 2 points, points per answer =====
await p.click('[data-door="RESPONSE_1"]');
ok(await p.evaluate(() => document.activeElement.id === 'how-RESPONSE_1'), 'P1 “Scoring…” under the question opens the Scoring view on that question');
await p.selectOption('#how-RESPONSE_1', 'map');
ok(await p.isVisible('#me-RESPONSE_1-A'), 'P1 points per answer: a table filled from the correct answer');
await p.fill('#me-RESPONSE_1-A', '-1'); await p.press('#me-RESPONSE_1-A', 'Tab');
await p.fill('#mu-RESPONSE_1', '2'); await p.press('#mu-RESPONSE_1', 'Tab');
let o = await st(() => ({ max: qMax(Q('RESPONSE_1')), m: Q('RESPONSE_1').sc.map }));
ok(o.max === 2 && o.m.entries.B === 1 && o.m.entries.C === 1 && o.m.entries.A === -1 && o.m.lower === '0', `P1 B 1, C 1, A −1, total 0…2 (${JSON.stringify(o)})`);
let x = await xml(); ok(/<qti-mapping default-value="0" lower-bound="0" upper-bound="2">/.test(x) && x.includes('<qti-map-response identifier="RESPONSE_1"/>'), 'P1 XML: mapping with lower/upper bound, rule with qti-map-response (ADR 0029)');

// ===== Path 2: number with a margin of ± 0.5 =====
ok((await p.textContent('#problems')).includes('EXPR-03'), 'P2 before: exact match on a decimal number gives warning EXPR-03 (as the rule catalog does)');
await p.selectOption('#how-RESPONSE_2', 'tol');
ok((await p.textContent('#sub-RESPONSE_2')).includes('21 to 22'), 'P2 “Counts as correct: 21 to 22, edges included”');
ok(!(await p.textContent('#problems')).includes('EXPR-03'), 'P2 after: the warning is gone');
x = await xml(); ok(/<qti-equal tolerance-mode="absolute" tolerance="0.5">\s*<qti-correct identifier="RESPONSE_2"\/>\s*<qti-variable identifier="RESPONSE_2"\/>/.test(x), 'P2 XML: qti-equal with absolute tolerance, margin around the correct number (first operand)');

// ===== Path 3: two questions, SCORE = sum, MAXSCORE calculated; then own rules =====
ok((await p.textContent('#maxcell')).trim() === '3' && (await p.textContent('.formula')).includes('SCORE = Q1 + Q2'), 'P3 SCORE = Q1 + Q2, MAXSCORE 3 calculated');
x = await xml(); ok(/identifier="MAXSCORE"[^>]*>\s*<qti-default-value><qti-value>3<\/qti-value>/.test(x) && /identifier="SCORE"[^>]*normal-maximum="3"/.test(x), 'P3 XML: MAXSCORE default 3 and SCORE normal-maximum 3 (ADR 0029 §3)');
ok((await p.locator('#tree [role=treeitem]').count()) > 3 && (await p.textContent('.rsum')).includes('Add the points for Question 1 to SCORE'), 'P3 the standard rules are visible read-only, in plain language');
await p.locator('#tree [role=treeitem]').first().focus(); await p.keyboard.press('Enter');
ok((await live()).includes('Switch to Own rules') || (await live()).includes('Written for you') || (await live()).includes('written for you'), 'P3 read-only rules refuse editing with the reason');
const rpBefore = (x.match(/<qti-response-processing>[\s\S]*<\/qti-response-processing>/) || [''])[0];
await p.click('#mode-cus'); ok(await p.isVisible('.carry'), 'P3 switching layers shows What / After / Why first');
await p.click('#dlg-ok');
x = await xml(); const rpAfter = (x.match(/<qti-response-processing>[\s\S]*<\/qti-response-processing>/) || [''])[0];
ok(rpBefore === rpAfter && await st(() => S.mode === 'custom'), 'P3 own rules start as an exact copy: the response processing in the XML is unchanged');
ok((await p.textContent('#l3 + p')).includes('Same as the standard'), 'P3 “Same as the standard: you can go back without losing anything”');
await focusOk('switch to own rules');

// ===== Path 4: own rule, keyboard only =====
await p.locator('#tree [role=treeitem]').first().focus();
for (let i = 0; i < 2; i++) await p.keyboard.press('ArrowDown');
ok((await rowLabel()).startsWith('If Question 1 is answered'), `P4 arrow keys reach the rule for Question 1 (${(await rowLabel()).slice(0, 40)})`);
await p.keyboard.press('Shift+ArrowDown'); ok((await live()).includes('2 rules selected'), 'P4 Shift+↓ selects the two question rules');
await p.keyboard.press('Control+Shift+I');
ok((await rowLabel()).startsWith('Empty: choose yes/no'), 'P4 Ctrl+Shift+I puts them under “Otherwise”; focus on the empty condition');
await pick('all of'); ok((await rowLabel()).startsWith('Empty: choose yes/no'), 'P4 “all of these are true” chosen; focus on its first empty place');
await p.keyboard.press('Enter'); await p.locator('#pk-q').waitFor(); await p.keyboard.type('Question 1 is answered');
ok(await p.evaluate(() => S.pick.opts.length >= 1), 'P4 search by plain name finds values of this item'); await p.keyboard.press('Escape');
ok((await rowLabel()).startsWith('Empty'), 'P4 Esc closes the picker and returns to the place');
await pick('Question 1 is correct');
await p.keyboard.press('ArrowDown'); ok((await rowLabel()).startsWith('Empty: choose yes/no'), 'P4 ↓ goes to the second place of “all of”');
await pick('Question 2 is correct within');
// the type system: a number cannot go into a yes/no place
for (let i = 0; i < 6 && !(await rowLabel()).startsWith('Empty: choose number'); i++) await p.keyboard.press('ArrowDown');
ok((await rowLabel()).startsWith('Empty: choose number'), 'P4 ↓ reaches “Set SCORE to [number]”');
await p.keyboard.press('Enter'); await p.keyboard.type('Question 1 is correct');
ok(await p.evaluate(() => S.pick.opts.length === 0), 'P4 typed: “Question 1 is correct” (yes/no) is not offered in a number place');
await p.check('#pk-all'); ok(await p.evaluate(() => S.pick.opts.some((o) => !o.ok && /needs number/.test(document.querySelector(`#pk-o-${S.pick.opts.indexOf(o)}`).textContent))), 'P4 “Show what does not fit” explains why: gives yes/no, needs number');
await p.keyboard.press('Escape'); await pick('3');
let r = await st(() => ({ ok: complete(S.rules), say: S.rules.map(ruleSay) }));
ok(r.ok && r.say[1].startsWith('If Question 1 is correct and Question 2 is correct within ± 0.5: Set SCORE to 3; otherwise:'), `P4 rule reads: ${r.say[1].slice(0, 110)}…`);
await focusOk('build own rule');
await p.keyboard.press('Control+Shift+R'); ok((await live()).startsWith('If Question 1 is correct and Question 2'), 'P4 Ctrl+Shift+R reads the whole rule aloud');
x = await xml(); ok(/<qti-response-if>\s*<qti-and>\s*<qti-match>/.test(x) && /<qti-response-else>\s*<qti-response-condition>/.test(x) && x.includes('<qti-base-value base-type="float">3</qti-base-value>'), 'P4 XML: qti-and in the if, the sum rules in qti-response-else, float 3');
ok(!(await p.textContent('#l3 + p')).includes('Same as the standard'), 'P4 no longer “same as the standard”');
await p.click('#mode-std'); ok((await p.textContent('[role=dialog]')).includes('would be gone'), 'P4 going back lists what would be lost (no silent loss)');
await p.click('#dlg-cancel'); ok(await st(() => S.mode === 'custom'), 'P4 “Keep my rules” keeps them');

// ===== Path 5: lookup table SCORE → grade =====
await p.click('#addout'); await p.click('#dlg-ok');
o = await st(() => ({ t: OUT('GRADE').table, last: ruleSay(S.rules[S.rules.length - 1]) }));
ok(o.t.rows.length === 3 && o.last === 'Look up GRADE in its table, using SCORE', `P5 GRADE with a table and the rule “${o.last}”`);
await p.fill('#tt-2', '6'); await p.press('#tt-2', 'Tab');
x = await xml(); ok(/<qti-interpolation-table default-value="1">[\s\S]*source-value="1" target-value="6"/.test(x) && x.includes('<qti-lookup-outcome-value identifier="GRADE">'), 'P5 XML: interpolation table and qti-lookup-outcome-value');

// ===== Path 6: score tester on path 4 (keyboard only) =====
await p.locator('#t1-B').focus(); await p.keyboard.press('Space'); await p.keyboard.press('Tab'); await p.keyboard.press('Space');
await p.locator('#t2').focus(); await p.keyboard.type('21.7'); await p.keyboard.press('Control+Enter');
let t = await p.textContent('#tres'); ok(/SCORE\s*3/.test(t) && /GRADE\s*10/.test(t), `P6 both right: ${t}`);
ok((await p.textContent('.engine')).includes('same as the rule list'), 'P6 the app’s real engine gives the same result as the rule list');
ok(await p.evaluate(() => [...document.querySelectorAll('#tree .tv')].some((e) => e.textContent.startsWith('taken'))), 'P6 the tree shows which branch was taken');
await p.locator('#t1-C').focus(); await p.keyboard.press('Space'); await p.locator('#t2').focus(); await p.keyboard.press('Control+Enter');
t = await p.textContent('#tres'); ok(/SCORE\s*2/.test(t) && /GRADE\s*7\.5/.test(t), `P6 one gas right: ${t}`);
await p.locator('#t2').fill('23'); await p.locator('#t2').press('Control+Enter');
t = await p.textContent('#tres'); ok(/SCORE\s*1/.test(t) && /GRADE\s*6/.test(t), `P6 outside the margin (row 3 now gives 6): ${t}`);
await p.click('[data-preset="none"]'); t = await p.textContent('#tres'); ok(/SCORE\s*0/.test(t) && /GRADE\s*1/.test(t), `P6 no answers: ${t}`);
await focusOk('tester');
fs.writeFileSync(D + `${eng}-item.xml`, await xml());
await p.screenshot({ path: D + `${eng}-end.png`, fullPage: true });
const paths = await p.evaluate(() => [...document.querySelectorAll('#path li')].map((li) => li.dataset.s + ':' + li.classList.contains('done')));
ok(paths.every((v) => v.endsWith('true')), 'All paths ticked: ' + paths.join(' '));
console.log('errors:', errs); console.log(`${eng}: ${fails} failures`);
await b.close();
