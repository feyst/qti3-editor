// Walks the six paths of brief 6 through the real UI, in Chromium or WebKit.
// Usage: node paths.mjs chromium|webkit   (XML + screenshots to $OUT, default <tmpdir>/qti3-6-variant-b)
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import os from 'os';
import fs from 'fs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../..');
const { chromium, webkit } = await import(pathToFileURL(path.join(ROOT, 'node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const D = (process.env.OUT || path.join(os.tmpdir(), 'qti3-6-variant-b')) + '/'; fs.mkdirSync(D, { recursive: true });
const URL = pathToFileURL(path.resolve(HERE, '../index.html')).href;
const eng = process.argv[2] || 'chromium';
const b = await (eng === 'webkit' ? webkit : chromium).launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
const errs = []; p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const st = (fn, a) => p.evaluate(fn, a);
const xml = () => st(() => itemXML());
const live = () => st(() => document.querySelector('#sb-msg').textContent);
const focusOk = async (s) => { const t = await st(() => (document.activeElement === document.body ? 'BODY' : document.activeElement.id || document.activeElement.className)); ok(t !== 'BODY', `focus not on body after: ${s} (${t})`); };
// select characters [from, from+len) of a paragraph by keyboard (Home, →, Shift+→)
async function selectChars(pkey, from, len) {
  await p.evaluate((k) => { const ed = document.querySelector(`[data-pkey="${k}"]`); ed.focus(); const r = document.createRange(); r.setStart(ed.firstChild, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, pkey);
  for (let i = 0; i < from; i++) await p.keyboard.press('ArrowRight');
  for (let i = 0; i < len; i++) await p.keyboard.press('Shift+ArrowRight');
}

// ===== Path 1: What is a × b? =====
await selectChars('p0', 8, 1); ok(await st(() => getSelection().toString()) === 'a', 'P1 the letter a is selected with the keyboard');
await p.keyboard.press('Control+F9');
ok(await p.isVisible('#d-name') && await p.inputValue('#d-name') === 'a' && await p.inputValue('#d-min') === '2' && await p.inputValue('#d-max') === '9', 'P1 Ctrl+F9: “Make it a variable” with name a, random whole number 2 to 9');
await p.keyboard.press('Enter');
ok(await st(() => S.item.paras[0]) === 'What is [[a]] × b?', 'P1 the word became a field');
await selectChars('p0', 12, 1); ok(await st(() => getSelection().toString()) === 'b', 'P1 then b is selected (the field counts as one character)');
await p.keyboard.press('Control+F9'); await p.keyboard.press('Enter');
await p.click('#q1key'); await p.locator('#k-f').focus(); await p.keyboard.type('a × b');
ok((await p.textContent('#k-prev')).includes('PRODUCT(a, b)'), 'P1 the formula is read back as PRODUCT(a, b) while typing');
await p.keyboard.press('Enter');
let x = await xml();
ok(/<qti-template-declaration identifier="a" cardinality="single" base-type="integer"\/>/.test(x) && /<qti-random-integer min="2" max="9"\/>/.test(x), 'P1 XML: template declarations and qti-random-integer 2–9');
ok(/<qti-set-correct-response identifier="RESPONSE">\s*<qti-product>/.test(x) && /<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"><\/qti-response-declaration>/.test(x), 'P1 XML: qti-set-correct-response = product, response integer without a fixed key');
ok(/What is <qti-printed-variable identifier="a"\/> × <qti-printed-variable identifier="b"\/>\?/.test(x), 'P1 XML: printed variables in the text');
const d1 = await st(() => ({ a: valOf('a').value, b: valOf('b').value, c: curDraw().res.correctResponses.RESPONSE.value }));
ok(d1.c === d1.a * d1.b, `P1 engine: the draw’s correct answer is a × b (${d1.a} × ${d1.b} = ${d1.c})`);
await focusOk('correct answer');

// ===== Path 2: condition a ≠ b (and the 100-tries warning) =====
await p.click('[data-view="vars"]'); await p.click('#addcond'); await p.keyboard.type('a > 20'); await p.keyboard.press('Tab');
ok((await p.textContent('#problems')).includes('not met in 100 tries') && await st(() => S.draws.every((d) => d.res.constraintsFailed)), 'P2 an impossible condition: every draw failed 100 tries; warned on the draws and in Problems (ADR 0014)');
await p.fill('#cond-0', 'a ≠ b'); await p.press('#cond-0', 'Tab');
ok(await st(() => S.draws.every((d) => !d.res.constraintsFailed && d.res.templateValues.a.value !== d.res.templateValues.b.value)), 'P2 a ≠ b: all five draws have different a and b');
x = await xml(); ok(/<qti-template-constraint>\s*<qti-not>\s*<qti-match>/.test(x), 'P2 XML: qti-template-constraint with NOT(MATCH(a, b))');
await p.fill('#cond-0', 'a ≠'); await p.press('#cond-0', 'Tab');
ok((await p.textContent('#conde-0')).length > 3 && (await p.getAttribute('#cond-0', 'aria-invalid')) === 'true', `P2 a broken formula is explained at the field: “${await p.textContent('#conde-0')}”`);
await p.fill('#cond-0', 'a ≠ b'); await p.press('#cond-0', 'Tab');

// ===== Path 3: a field with 2 decimals =====
await p.click('[data-view="page"]');
await selectChars('p1', 23, 3); ok(await st(() => getSelection().toString()) === 'avg', 'P3 “avg” selected');
await p.keyboard.press('Control+F9'); await p.locator('#d-f').focus(); await p.keyboard.type('(a + b) ÷ 2'); await p.keyboard.press('Enter');
ok(await st(() => VAR('avg') && VAR('avg').how === 'calc' && vtype(VAR('avg')) === 'float'), 'P3 avg is a calculated number (division gives decimals)');
await p.locator('[data-var="avg"]').focus(); await p.keyboard.press('Enter');
ok(await st(() => document.activeElement.id === 'f-fmt'), 'P3 Enter on the field opens its number format');
await p.selectOption('#f-fmt', '%.2f');
const shown = await p.textContent('[data-var="avg"]'); ok(/^\d+\.\d\d$/.test(shown), `P3 the field shows 2 decimals (${shown})`);
x = await xml(); ok(/<qti-printed-variable identifier="avg" format="%.2f"\/>/.test(x), 'P3 XML: printed-variable format="%.2f"');

// ===== Path 4: an answer shown only when a is even =====
await p.click('[data-showwhen="D"]'); await p.keyboard.type('a is even'); await p.keyboard.press('Enter');
x = await xml();
ok(/<qti-template-declaration identifier="SHOW_D" cardinality="single" base-type="identifier"\/>/.test(x) && /<qti-simple-choice identifier="D" template-identifier="SHOW_D" show-hide="show">/.test(x), 'P4 XML: identifier switch SHOW_D and the choice with template-identifier (SHOW-01)');
ok(/<qti-template-if>\s*<qti-match>\s*<qti-integer-modulus>[\s\S]*?<qti-base-value base-type="identifier">D<\/qti-base-value>[\s\S]*?<qti-template-else>[\s\S]*?NONE/.test(x), 'P4 XML: if a mod 2 = 0 then SHOW_D = “D” (the choice’s own identifier), else NONE');
ok((await live()).includes('cannot show or hide by itself (SHOW-01)'), 'P4 the editor explains why it made a switch');
const vis = await st(() => S.draws.map((d) => ({ even: d.res.templateValues.a.value % 2 === 0, sw: d.res.templateValues.SHOW_D.value })));
ok(vis.every((v) => (v.even ? v.sw === 'D' : v.sw === 'NONE')), `P4 engine: the switch follows a in every draw (${vis.map((v) => v.sw).join(',')})`);

// ===== Path 5: five draws, one locked =====
ok((await p.locator('.draw').count()) === 5, 'P5 five draws side by side');
const before = await st(() => S.draws.map((d) => JSON.stringify(Object.fromEntries(Object.entries(d.res.templateValues).map(([k, v]) => [k, v.value])))));
await p.locator('[data-lock="1"]').focus(); await p.keyboard.press('Enter'); ok(await st(() => S.draws[1].locked), 'P5 draw 2 locked (button, aria-pressed)');
await p.keyboard.press('F9');
const after = await st(() => S.draws.map((d) => JSON.stringify(Object.fromEntries(Object.entries(d.res.templateValues).map(([k, v]) => [k, v.value])))));
ok(after[1] === before[1] && after.some((v, i) => i !== 1 && v !== before[i]), 'P5 F9 draws again: the locked draw keeps its values, others change');
ok((await live()).includes('1 locked draw kept'), 'P5 announced');

// ===== Path 6: Try it on a draw =====
await p.click('[data-draw="1"]'); await p.click('#trybtn');
const want = await st(() => String(curDraw().res.correctResponses.RESPONSE.value));
await p.fill('#try1', want); await p.click('#trycheck');
ok((await p.textContent('#tryres')).includes('Score 1 of 2'), `P6 Try draw 2: Q1 = ${want} (right), Q2 empty → ${await p.textContent('#tryres')}`);
await p.check('input[name="try2"][value="A"]'); await p.click('#trycheck');
ok((await p.textContent('#tryres')).includes('Score 2 of 2'), 'P6 with Q2 right too: 2 of 2 (real item session with the draw’s values)');
await p.fill('#try1', String(+want + 1)); await p.click('#trycheck'); ok((await p.textContent('#tryres')).includes('Score 1 of 2'), 'P6 a wrong product: 1 of 2');

// ===== names/values, rules =====
await p.keyboard.press('Alt+F9'); ok((await p.textContent('[data-pkey="p0"]')).includes('{a}'), 'Alt+F9 shows field names'); await p.keyboard.press('Alt+F9');
await p.click('[data-view="rules"]'); const rt = await p.textContent('.rulesgrid');
ok(rt.includes('Before the student starts') && rt.includes('SET a = RANDOM_INTEGER') && rt.includes('CONSTRAINT NOT(MATCH(a, b))') && rt.includes('SET CORRECT RESPONSE = PRODUCT(a, b)'), 'Rules: template processing as its own group, in formulas and words');
fs.writeFileSync(D + `${eng}-item.xml`, await xml());
await p.click('[data-view="page"]'); await p.screenshot({ path: D + `${eng}-end.png` });
const paths = await st(() => [...document.querySelectorAll('#path li')].map((li) => li.dataset.s + ':' + li.classList.contains('done')));
ok(paths.every((v) => v.endsWith('true')), 'All paths ticked: ' + paths.join(' '));
console.log('errors:', errs); console.log(`${eng}: ${fails} failures`);
await b.close();
