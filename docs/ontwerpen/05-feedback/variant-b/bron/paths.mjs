// Walks the six paths of brief 5 through the real UI, in Chromium or WebKit.
// Usage: node paths.mjs chromium|webkit   (XML + screenshots to $OUT, default <tmpdir>/qti3-5-variant-b)
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import os from 'os';
import fs from 'fs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../..');
const { chromium, webkit } = await import(pathToFileURL(path.join(ROOT, 'node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const D = (process.env.OUT || path.join(os.tmpdir(), 'qti3-5-variant-b')) + '/'; fs.mkdirSync(D, { recursive: true });
const URL = pathToFileURL(path.resolve(HERE, '../index.html')).href;
const eng = process.argv[2] || 'chromium';
const b = await (eng === 'webkit' ? webkit : chromium).launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
const errs = []; p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const st = (fn, a) => p.evaluate(fn, a);
const xml = () => st(() => itemXML());
const focusOk = async (s) => { const t = await st(() => (document.activeElement === document.body ? 'BODY' : document.activeElement.id || document.activeElement.className)); ok(t !== 'BODY', `focus not on body after: ${s} (${t})`); };
const live = () => st(() => document.querySelector('#sb-msg').textContent);
async function menuPick(re) { const items = p.locator('.ctxmenu [role=menuitem]'); await items.first().waitFor(); const n = await items.count(); for (let i = 0; i < n; i++) { const t = await st(() => document.activeElement.textContent); if (re.test(t)) { await p.keyboard.press('Enter'); return true; } await p.keyboard.press('ArrowDown'); } return false; }
const typeHere = async (t) => { await p.keyboard.type(t); await p.keyboard.press('Escape'); };
const visible = (text) => st((t) => [...document.querySelectorAll('.fbtext')].some((e) => e.textContent.startsWith(t)), text);

// ===== Path 1: right and wrong, after submitting (keyboard: menu button, menu, typing) =====
await p.locator('#addfb-RESPONSE_1').focus(); await p.keyboard.press('Enter');
ok(await menuPick(/question 1 is right/), 'P1 “Add feedback” offers “The answer to question 1 is right”');
ok(await st(() => document.activeElement.classList.contains('fbtext')), 'P1 the new feedback has the focus, ready to type');
await typeHere('Well done: leaves take in carbon dioxide.');
ok(await st(() => document.activeElement.dataset.fb != null), 'P1 Esc goes from the text to the feedback object');
await p.locator('#addfb-RESPONSE_1').focus(); await p.keyboard.press('Enter'); await menuPick(/question 1 is wrong/); await typeHere('Not quite. Think about what the leaf turns into sugar.');
let x = await xml();
ok(/<qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"\/>/.test(x), 'P1 XML: outcome FEEDBACK (identifier, multiple) made by the editor');
ok(/<qti-modal-feedback outcome-identifier="FEEDBACK" identifier="Q1_RIGHT" show-hide="show">/.test(x) && /identifier="Q1_WRONG" show-hide="show"/.test(x), 'P1 XML: two qti-modal-feedback with show-hide written (no default on modal)');
ok(/<qti-or>\s*<qti-is-null>\s*<qti-variable identifier="RESPONSE_1"\/>/.test(x), 'P1 XML: “wrong” includes an empty answer (NULL would otherwise show nothing)');
ok((await p.textContent('.aftersub')).includes('shown when the answer to question 1 is wrong'), 'P1 pop-up feedback sits under “After submitting” with its when-sentence');

// ===== Path 2: per-answer feedback next to three choices =====
for (const [c, t] of [['A', 'Nitrogen is in the air, but the leaf does not use it for sugar.'], ['B', 'Oxygen is what the leaf gives off.'], ['C', 'Yes: carbon dioxide and water become sugar.']]) { await p.click(`[data-fbanswer="${c}"]`); await typeHere(t); }
x = await xml();
ok((x.match(/<qti-feedback-inline outcome-identifier="FB_RESPONSE_1" identifier="[ABC]" show-hide="show">/g) || []).length === 3, 'P2 XML: three qti-feedback-inline inside the choices');
ok(/<qti-set-outcome-value identifier="FB_RESPONSE_1">\s*<qti-variable identifier="RESPONSE_1"\/>/.test(x) && x.includes('identifier="FB_RESPONSE_1" cardinality="single" base-type="identifier"'), 'P2 XML: one rule “remember the answer”, FB_RESPONSE_1 = RESPONSE_1');

// ===== Path 3: feedback when the score is at least 2 =====
await p.click('#addfb-item'); await menuPick(/score is at least/);
await p.locator('#dlg-n').waitFor(); ok(await p.inputValue('#dlg-n') === '2', 'P3 the score dialog suggests 2 (the maximum)'); await p.keyboard.press('Enter'); await p.click('#dlg-ok').catch(() => {});
await p.waitForTimeout(100); await typeHere('Full marks: you know how leaves work.');
x = await xml(); ok(/<qti-gte>\s*<qti-variable identifier="SCORE"\/>\s*<qti-base-value base-type="float">2<\/qti-base-value>/.test(x) && x.indexOf('SCORE_AT_LEAST_2') > x.lastIndexOf('<qti-sum>'), 'P3 XML: qti-gte(SCORE, 2), after the scoring rules');

// ===== Path 4: hint and feedback after the hint (adaptive) =====
await p.click('#addhint'); ok(await st(() => document.activeElement.classList.contains('fbtext')) && (await live()).includes('adaptive'), 'P4 hint button: the item becomes adaptive (said), focus in the hint text');
await typeHere('Look at the graph: where is the curve highest?');
x = await xml();
ok(/adaptive="true"/.test(x) && /<qti-end-attempt-interaction response-identifier="HINTREQUEST" title="Show hint" count-attempt="false"\/>/.test(x) && /identifier="HINT_HINTREQUEST" show-hide="show"/.test(x) && x.includes('<qti-base-value base-type="identifier">completed</qti-base-value>'), 'P4 XML: adaptive, hint button, hint feedback block, completionStatus (ADR 0029 §2a)');
await p.selectOption('#showsel', 'hint');
ok(await visible('Look at the graph') && !(await visible('Not quite')), 'P4 engine: after asking for the hint only the hint shows, not “wrong” for the empty answers (guard)');
await p.selectOption('#showsel', 'hintthen');
ok(await visible('Look at the graph') && await visible('Well done') && await visible('Full marks'), 'P4 engine: hint, then both right: the hint stays, right and score feedback show');
await p.selectOption('#showsel', 'author');

// ===== Path 5: own rules, a feedback rule added in Rules =====
await p.click('[data-view="rules"]');
ok((await p.textContent('.rulesgrid')).includes('Feedback') && (await p.textContent('.rulesgrid')).includes('If the student did not ask for a hint'), 'P5 Rules shows the feedback rules as their own group, in words and as formulas');
await p.click('#toown'); ok((await p.textContent('.carry')).includes('still made by the feedback objects'), 'P5 the switch explains what happens to the feedback rules'); await p.click('#dlg-ok');
ok(await st(() => S.item.own && S.sameAfterOwn), 'P5 own rules start as an exact copy: XML unchanged');
await p.locator('#addfbrule').focus(); await p.keyboard.press('Enter'); await menuPick(/question 2 is wrong/);
ok((await p.textContent('.rulesgrid')).includes('Show feedback “Q2_WRONG”'), 'P5 the new rule appears in the Feedback group');
await focusOk('add feedback rule');
await p.click('[data-view="page"]'); await p.locator('.aftersub [data-fb]').last().locator('.fbtext').click(); await typeHere('Check the temperature again: read it from the top of the curve.');
x = await xml(); ok(/identifier="Q2_WRONG"/.test(x), 'P5 XML: the feedback and its rule are written');

// ===== Path 6: Show as / Try it =====
await p.locator('#showsel').focus(); await p.selectOption('#showsel', 'pickB');
ok(await visible('Oxygen is what') && !(await visible('Nitrogen is in')) && await visible('Not quite') && !(await visible('Well done')), 'P6 “picks Oxygen”: its own answer feedback and “wrong”, nothing else');
ok((await live()).startsWith('Page now shows: Student · picks “Oxygen”. Feedback shown:'), 'P6 the situation and the feedback shown are announced');
ok((await p.textContent('.showbanner')).includes('Worked out by the scoring engine'), 'P6 the banner says the engine worked it out, with the values');
await p.selectOption('#showsel', 'try');
await p.selectOption('#try1', 'C'); await p.fill('#try2', '21.6'); await p.click('#trycheck');
ok(await visible('Yes: carbon') && await visible('Well done') && await visible('Full marks') && !(await visible('Check the temperature')), 'P6 Try it: C and 21.6 → right, answer and score feedback');
ok((await p.textContent('#trylog')).includes('finished'), 'P6 Try it: the item is finished after a real check');
await p.selectOption('#showsel', 'author');

// ===== editing: when-sentence by keyboard, All feedback, FB-01 =====
await p.locator('#when-fb1').focus(); await p.keyboard.press('Enter'); await menuPick(/Every question is right/);
ok(await st(() => F('fb1').when.t === 'allright') && (await live()).includes('every question is right'), 'Edit: the when-sentence changes by keyboard; the rule follows');
await p.keyboard.press('Control+z'); ok(await st(() => F('fb1').when.t === 'right'), 'Edit: Ctrl+Z restores it');
await p.click('#st-all'); ok((await p.locator('.allitem').count()) === 8, 'All feedback lists all 8');
await p.locator('.allitem').nth(1).focus(); await p.keyboard.press('Enter'); ok(await st(() => document.activeElement.dataset.fb === 'fb2'), 'All feedback: Enter jumps to the feedback on the page');
await p.click('#st-props'); await p.click('.adv summary'); await p.fill('#pp-id', 'NOTSET'); await p.press('#pp-id', 'Tab');
ok((await p.textContent('#problems')).includes('FB-01') && (await p.textContent('#problems')).includes('never shown'), 'FB-01: a value no rule sets gives “never shown”');
await p.keyboard.press('Control+z');
fs.writeFileSync(D + `${eng}-item.xml`, await xml());
await p.screenshot({ path: D + `${eng}-end.png` });
const paths = await st(() => [...document.querySelectorAll('#path li')].map((li) => li.dataset.s + ':' + li.classList.contains('done')));
ok(paths.every((v) => v.endsWith('true')), 'All paths ticked: ' + paths.join(' '));
console.log('errors:', errs); console.log(`${eng}: ${fails} failures`);
await b.close();
