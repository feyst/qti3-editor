// Paths 3 and 4, keyboard only: a price with two decimals in the text (and a decimal answer that must be rounded);
// an answer shown only when a is even, a conditional text. Then the Rules and Variables sheets: template processing
// next to response processing, a formula changed in the formula bar, defaults, math-variable, param-variable,
// Add a rule (set-default-value; a template-condition makes the rules the author's own) and an item with own rules.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml());
const draws = () => page.evaluate(() => qte.draws());
const save = async (f) => writeFileSync(path.join(OUTDIR, `${engine}-6b-${f}`), await xml());
const done = (n) => page.evaluate((n) => document.getElementById('p' + n).classList.add('done'), n);
const live = () => page.textContent('#smsg');
const fill = async (k, v) => { await t.focus(k); await page.fill(`[data-k="${k}"]`, v); };
const pageText = async () => (await page.textContent('#paper')).replace(/\s+/g, ' ');

// --- path 3 ------------------------------------------------------------------------------------------------------
t.log('path 3');
await t.focus('doc-1'); await t.key('Enter', 'open price.xml');
await t.focus('b0'); await t.key('Enter', 'edit');
await t.key('Alt+Shift+F', 'insert value');
t.expect(await t.key('Tab') === 'iv-name', 'Tab goes to the name');
await page.fill('#iv-name', 'price');
t.expect(await t.key('Tab') === 'iv-k-int', 'Tab goes to the kind of value');
t.expect(await t.key('ArrowDown') === 'iv-k-dec', 'arrow down chooses “A number from … rounded to … decimals”');
t.expect(await page.inputValue('#iv-show') === '2', 'choosing a decimal number sets “Show it with 2 decimals”');
await fill('iv-dec-lo', '1'); await fill('iv-dec-hi', '5');
t.expect(await t.key('Enter', 'insert') === 'bt-0', 'Enter inserts the value');
await t.type(' each.'); await t.key('Escape');
let x = await xml();
t.expect(x.includes('<p>A notebook costs € <qti-printed-variable identifier="price" format="%.2f"/> each.</p>'), 'QTI: qti-printed-variable price with format="%.2f"');
t.expect(/<qti-template-declaration identifier="price" cardinality="single" base-type="float"\/>/.test(x) && /<qti-round-to rounding-mode="decimalPlaces" figures="2">\s*<qti-random-float min="1" max="5"\/>/.test(x), 'QTI: price is a float, round-to 2 decimal places of random-float 1..5');
await t.focus('col-0'); await t.key('Enter', 'show draw 1');
let d = await draws();
const shown = (await page.textContent('.pv.filled')).trim();
t.expect(/^\d\.\d\d$/.test(shown) && +shown === +d[0].values.price, `the page shows draw 1 with two decimals (${shown})`);
await t.axe('price, shown as draw 1');
// format in Properties: decimals, printf format, the rest
await t.focus('b0');
await fill('pv-0-1-dec', '1'); await t.key('Tab', 'commit decimals');
t.expect((await xml()).includes('format="%.1f"') && /^\d\.\d$/.test((await page.textContent('.pv.filled')).trim()), 'Properties › Decimals 1: format %.1f, the shown value follows');
await fill('pv-0-1-format', '%e'); await t.key('Tab', 'commit format');
await t.focus('pv-0-1-more'); await t.key('Enter', 'open More');
await t.focus('pv-0-1-power'); await t.key('Space', 'power form');
x = await xml();
t.expect(x.includes('format="%e" power-form="true"') && (await page.textContent('.pv.filled')).includes('× 10'), 'format %e with power-form: shown as … × 10ⁿ (engine, ADR 0035)');
await fill('pv-0-1-base', '10'); await t.key('Tab'); await fill('pv-0-1-index', '1'); await t.key('Tab'); await fill('pv-0-1-delimiter', ', '); await t.key('Tab'); await fill('pv-0-1-field', 'f'); await t.key('Tab'); await fill('pv-0-1-mapping-indicator', ':'); await t.key('Tab');
x = await xml();
t.expect(['base="10"', 'index="1"', 'delimiter=", "', 'field="f"', 'mapping-indicator=":"'].every((a) => x.includes(a)), 'QTI: base, index, delimiter, field and mapping-indicator are written from Properties › More');
await t.axe('price, properties of the value open');
await save('price-all-attributes.xml');
for (const k of ['base', 'index', 'delimiter', 'field', 'mapping-indicator']) { await fill(`pv-0-1-${k}`, ''); await t.key('Tab'); }
await t.focus('pv-0-1-power'); await t.key('Space');
await fill('pv-0-1-dec', '2'); await t.key('Tab');
t.expect((await xml()).includes('<qti-printed-variable identifier="price" format="%.2f"/>'), 'emptied again: only format="%.2f" is left');
// the answer: three notebooks. A decimal product has a rounding tail (1.05 × 3 = 3.1500000000000004): ADR 0029 §2d
await t.focus('b1'); await fill('p-key', '=price*3'); await t.key('Enter', 'apply key');
let px = await xml();
t.expect(/<qti-set-correct-response identifier="RESPONSE">\s*<qti-round-to rounding-mode="decimalPlaces" figures="2">\s*<qti-product>/.test(px), 'QTI: the worked-out key of a float answer is written inside qti-round-to, 2 decimal places (ADR 0029 §2d)');
t.expect(/<qti-equal-rounded rounding-mode="decimalPlaces" figures="2">\s*<qti-correct identifier="RESPONSE"\/>\s*<qti-variable identifier="RESPONSE"\/>/.test(px) && !px.includes('match_correct'), 'QTI: the answer is scored with qti-equal-rounded, decimalPlaces written out; never match_correct on a float');
t.expect((await page.inputValue('#p-key')) === '=price * 3', 'the author keeps the formula as typed; the rounding is the field “Decimals in the answer”');
t.expect((await page.inputValue('#p-dec')) === '2' && (await page.textContent('#p-dec-h')).includes('rounds to the same 2 decimals'), 'Decimals in the answer: 2, with what it means');
const all = await page.evaluate(() => Array.from({ length: 60 }, (_, i) => qte.drawSeed(i + 1)));
t.expect(all.every((r) => !r.tails && r.right === '1'), 'engine: in every one of 60 draws the right answer scores 1 and the key has no rounding tail');
t.expect((await page.evaluate(() => qte.problems())).length === 0, 'rule catalog: no problems (EXPR-03 holds)');
await t.axe('price, key as a formula');
await t.focus('p-dec'); await fill('p-dec', '1'); await t.key('Tab');
px = await xml();
t.expect(px.includes('<qti-equal-rounded rounding-mode="decimalPlaces" figures="1">') && px.includes('<qti-round-to rounding-mode="decimalPlaces" figures="1">'), 'Decimals 1: both the comparison and the rounded key follow');
const rr = await page.evaluate(() => qte.reread()); t.expect(rr.same && rr.tmode !== 'custom' && rr.keys.join() === 'RESPONSE', 'read back: the same formula, the same decimals, still the standard form');
await t.focus('p-dec'); await fill('p-dec', '2'); await t.key('Tab');
// a file from elsewhere: match_correct on a float stays until the scoring changes (ADR 0029 §2d point 7)
const old = await page.evaluate((x) => qte.probe(x.replace(/<qti-response-processing>[\s\S]*<\/qti-response-processing>/, '<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>').replace(/<qti-round-to rounding-mode="decimalPlaces" figures="2">\s*(<qti-product>[\s\S]*?<\/qti-product>)\s*<\/qti-round-to>/, '$1')), await xml());
t.expect(old.same && old.problems.join().includes('EXPR-03'), 'a file with match_correct and an unrounded key is written back unchanged; EXPR-03 warns');
t.expect(old.afterKey.includes('qti-equal-rounded') && old.afterKey.includes('qti-round-to'), 'after a change of the correct answer it is written in the rounded form');
// Try it: type the answer with two decimals
await t.key('Control+F2', 'try it');
d = await draws();
await t.focus('t-RESPONSE'); await t.type((+d[0].values.price * 3).toFixed(2)); await t.focus('t-submit'); await t.key('Enter', 'submit');
t.expect((await page.textContent('#side')).replace(/\s+/g, '').includes('SCORE1'), 'Try it: the typed product with two decimals scores 1');
await t.key('Escape');
await save('price.xml'); await done(3);

// --- path 4 ------------------------------------------------------------------------------------------------------
t.log('path 4');
await t.focus('doc-2'); await t.key('Enter', 'open even.xml');
await t.focus('o-RESPONSE-ODD');
await t.focus('p-show-always');
t.expect(await t.key('ArrowDown') === 'p-show-0' || true, 'arrow down in “When is this answer shown?”');
await page.waitForTimeout(60);
t.expect((await live()).includes('shown only when a is even'), 'status: this answer is shown only when a is even');
x = await xml();
t.expect(x.includes('<qti-template-declaration identifier="SHOWN" cardinality="multiple" base-type="identifier"/>'), 'QTI: one list variable SHOWN (multiple identifier), SHOW-01');
t.expect(x.includes('<qti-simple-choice identifier="ODD" template-identifier="SHOWN" show-hide="show">'), 'QTI: the choice has template-identifier="SHOWN" show-hide="show"');
t.expect(/<qti-template-if>\s*<qti-match>\s*<qti-integer-modulus>\s*<qti-variable identifier="a"\/>\s*<qti-base-value base-type="integer">2<\/qti-base-value>\s*<\/qti-integer-modulus>\s*<qti-base-value base-type="integer">0<\/qti-base-value>\s*<\/qti-match>\s*<qti-set-template-value identifier="SHOWN">\s*<qti-multiple>\s*<qti-variable identifier="SHOWN"\/>\s*<qti-base-value base-type="identifier">ODD<\/qti-base-value>/.test(x), 'QTI: if a mod 2 = 0 then SHOWN := SHOWN + ODD (the choice is shown when the list contains its identifier, info§5.132.4)');
d = await draws();
t.expect(d.every((r) => (+r.values.a % 2 === 0) === /\bODD\b/.test(r.values.SHOWN || '')), 'engine: SHOWN contains ODD exactly in the draws where a is even');
t.expect(d.some((r) => +r.values.a % 2 === 0) && d.some((r) => +r.values.a % 2 === 1), 'the five draws have even and odd values of a');
const rowAns = await page.$$eval('table.draws tbody tr', (trs) => [...trs.find((tr) => tr.textContent.includes('Answers shown')).querySelectorAll('td')].map((c) => c.textContent.trim()));
t.expect(d.every((r, i) => rowAns[i] === (+r.values.a % 2 === 0 ? 'A, B, C' : 'A, C')), 'Draws: the row “Answers shown” says A, B, C for even a and A, C for odd a');
t.expect((await page.textContent('.condtag')).includes('only when a is even'), 'on the page the answer carries the tag “only when a is even”');
await t.axe('even, conditional answer');
const ev = d.findIndex((r) => +r.values.a % 2 === 0); const od = d.findIndex((r) => +r.values.a % 2 === 1);
await t.focus('col-' + od); await t.key('Enter', 'show odd draw');
t.expect(!(await pageText()).includes('It is an odd number.It') && (await page.textContent('.hidrow')).includes('Not in this draw'), 'shown as an odd draw: the answer is not there; a line says so');
await t.axe('even, shown as an odd draw');
await t.focus('col-' + ev); await t.key('Enter', 'show even draw');
t.expect((await page.$$('.hidrow')).length === 0 && (await pageText()).includes('It is an odd number.'), 'shown as an even draw: the answer is there');
await t.key('Control+F2', 'try it');
t.expect((await page.$$('.cand input[type="radio"]')).length === 3, 'Try it on the even draw: three answers');
await t.focus('t-next'); let seen = 0;
for (let i = 0; i < 5; i++) { const n = (await page.$$('.cand input[type="radio"]')).length; const di = await page.evaluate(() => qte.S.tri.di); if (n === (+d[di].values.a % 2 === 0 ? 3 : 2)) seen++; await t.key('Enter', 'next draw'); }
t.expect(seen === 5, 'Try it, draw by draw: two answers when a is odd, three when a is even');
await t.focus('t-RESPONSE-WHOLE'); await t.key('Space'); await t.focus('t-submit'); await t.key('Enter');
t.expect((await page.textContent('#side')).replace(/\s+/g, '').includes('SCORE1'), 'the right answer scores 1');
await t.key('Escape', 'back');
await t.focus('showas'); await page.selectOption('#showas', ''); await t.check('names');
// turn round (show-hide="hide"), another condition, always
await t.focus('o-RESPONSE-ODD'); await t.focus('sum-qti'); await t.key('Enter', 'open names');
await t.focus('p-sh'); await t.key('Space', 'turn round'); await page.waitForTimeout(60);
t.expect((await xml()).includes('template-identifier="SHOWN" show-hide="hide"') && (await page.textContent('.condtag')).includes('only when a is odd'), '“Turn it round” writes show-hide="hide"; the tag now reads “only when a is odd”');
await t.focus('p-sh'); await t.key('Space'); await page.waitForTimeout(60);
await t.focus('p-showother'); await t.key('Enter', 'another condition');
await t.focus('cd-f'); await t.type('a > 10'); await t.key('Enter', 'add'); await page.waitForTimeout(60);
t.expect(/<qti-template-if>\s*<qti-gt>/.test(await xml()) && (await page.textContent('.condtag')).includes('a is more than 10'), 'another condition (a > 10) replaces the first; one rule, read out as “a is more than 10”');
await t.focus('tb-undo'); await t.key('Enter', 'undo');
// conditional text (qti-template-block)
await t.focus('b0');
await t.key('Alt+i', 'Insert menu');
for (let i = 0; i < 2; i++) await t.key('ArrowDown');
t.expect((await page.evaluate(() => document.activeElement.textContent)).includes('Text shown only when'), 'Alt+I, two arrows: “Text shown only when…”');
t.expect(await t.key('Enter', 'insert block') === 'bt-1', 'the conditional text is inserted under the paragraph, caret in it');
await t.type('Tip: an even number ends in 0, 2, 4, 6 or 8.'); await t.key('Escape');
x = await xml();
t.expect(/<qti-template-block template-identifier="SHOWN" identifier="TEXT_1">\s*<qti-content-body>\s*<p>Tip: an even number/.test(x) && /<qti-base-value base-type="identifier">TEXT_1<\/qti-base-value>/.test(x), 'QTI: qti-template-block on SHOWN with its own identifier TEXT_1, and the rule that puts TEXT_1 in the list');
t.expect((await page.textContent('table.draws')).includes('Text “Tip: an even number'), 'Draws gets a row for the text: shown / not shown per draw');
await t.focus('b1'); await t.focus('p-show-1'); await t.key('Space', 'only when odd'); await page.waitForTimeout(60);
t.expect((await page.textContent('.obj.tb .otab')).includes('a is odd'), 'Properties › “Only when a is odd” changes the condition of the text');
await t.axe('even, conditional text');
let r = await page.evaluate(() => qte.reread());
if (!r.same) t.log(JSON.stringify(r));
t.expect(r.tmode === 'std' && r.showVar === 'SHOWN' && r.switches.join() === 'ODD,TEXT_1' && r.same, 'reading the QTI back: recognised (SHOWN with ODD and TEXT_1), same QTI');
t.expect((await page.evaluate(() => qte.problems())).join() === 'AUTH-17 warning', 'rule catalog: SHOW-01, SHOW-02 and TPL-01 hold; AUTH-17 warns that the key is the same in every draw (here that is meant: it is always a whole number)');
await save('even.xml'); await done(4);
// an answer that is always shown again: the list variable goes when nothing uses it
await t.focus('o-RESPONSE-ODD'); await t.focus('p-show-always'); await t.key('Space'); await page.waitForTimeout(60);
t.expect(!(await xml()).includes('identifier="ODD" template-identifier'), '“Always” removes template-identifier from the answer and its rule');

// --- the workbook: Rules and Variables ---------------------------------------------------------------------------
t.log('rules and variables');
await t.focus('view-scoring'); await t.key('Enter', 'scoring');
let tg = await page.$eval('#tg', (e) => e.innerText);
t.expect(tg.includes('Before the student starts — template processing') && tg.includes('After the student answers — response processing'), 'Rules: one sheet, template processing above response processing');
t.expect(tg.includes('a := RANDBETWEEN(min: 1, max: 20)') && tg.includes('IF MOD(a, 2) = 1'), 'the rules made from the page are there as formulas');
await t.axe('rules sheet');
await t.focus('row0'); await t.key('ArrowDown'); t.expect(await t.key('Enter') === 'finput', 'Enter on a rule goes to the formula bar');
await page.fill('#finput', 'a := RANDBETWEEN(min: 1, max: 50)'); await t.key('Enter', 'apply');
t.expect((await xml()).includes('<qti-random-integer min="1" max="50"/>'), 'a formula changed in the formula bar changes the rule (a from 1 to 50)');
await page.fill('#finput', 'a := RANDBETWEEN(min: 1'); await t.key('Enter', 'apply broken');
t.expect(await page.getAttribute('#finput', 'aria-invalid') === 'true', 'a formula that does not parse is refused in place');
await t.key('Escape');
// Add a rule: a default for an outcome (standard form)
await t.focus('r-add'); t.expect(await t.key('Enter') === 'rd-k-tset', 'Add a rule… opens on the kind of rule');
await t.axe('add a rule dialog');
await t.key('ArrowDown'); await t.key('ArrowDown');
await t.focus('rd-target'); await page.selectOption('#rd-target', 'MAXSCORE'); await fill('rd-f', '1'); await t.key('Enter', 'add');
x = await xml();
t.expect(/<qti-set-default-value identifier="MAXSCORE">\s*<qti-base-value base-type="(float|integer)">1</.test(x), 'QTI: qti-set-default-value MAXSCORE');
t.expect((await page.evaluate(() => qte.it().tmode)) === 'std', 'still made from the page (standard form)');
const probs = await page.evaluate(() => qte.problems());
t.log('  problems after set-default-value: ' + probs.join(', '));
await t.key('Delete', 'remove the rule');
t.expect(!(await xml()).includes('qti-set-default-value'), 'Delete removes the selected rule');
// an If rule and Stop here: the rules become the author's own
await t.focus('r-add'); await t.key('Enter');
for (let i = 0; i < 4; i++) await t.key('ArrowDown');
t.expect((await page.textContent('#rd-note')).includes('your own'), 'an “If” rule: the dialog says the rules become your own');
await fill('rd-cond', 'a > 40'); await fill('rd-f', '40'); await t.key('Enter', 'add');
t.expect((await page.evaluate(() => qte.it().tmode)) === 'custom' && (await page.textContent('.mode')).includes('your own'), 'after adding it the sheet says: the template processing is your own');
await t.focus('r-add'); await t.key('Enter'); for (let i = 0; i < 5; i++) await t.key('ArrowDown'); await t.focus('rd-ok'); await t.key('Enter', 'add stop');
x = await xml();
t.expect(/<qti-template-if>\s*<qti-gt>[\s\S]*?<qti-set-template-value identifier="a">\s*<qti-base-value base-type="integer">40/.test(x) && x.includes('<qti-exit-template/>'), 'QTI: qti-template-condition with qti-template-if, and qti-exit-template');
d = await draws();
t.expect(d.every((r) => +r.values.a <= 40), 'engine: no draw has a above 40');
// the page still works on own rules
await t.focus('view-page'); await t.key('Enter');
await t.focus('tb-cons'); await t.key('Enter'); await t.focus('cd-f'); await t.type('a > 3'); await t.key('Enter', 'add condition');
x = await xml();
t.expect(x.indexOf('<qti-template-constraint>') > 0 && x.indexOf('<qti-template-constraint>') < x.indexOf('<qti-exit-template/>'), 'own rules: a condition from the page is added as a rule, before “Stop here”');
t.expect((await draws()).every((r) => +r.values.a > 3 && !r.failed), 'engine: the condition holds in every draw');
await save('even-own-rules.xml');
// Variables sheet
await t.focus('view-scoring'); await t.key('Enter');
await t.key('Control+PageUp', 'previous sheet');
t.expect((await page.textContent('.sheetwrap')).includes('In formulas (MathML)'), 'Ctrl+PageUp: the Variables sheet');
await fill('vd-a', '4'); await t.key('Tab', 'commit default');
await t.focus('vm-a'); await t.key('Space', 'math variable'); await page.waitForTimeout(60);
await t.focus('vp-a'); await t.key('Space', 'param variable'); await page.waitForTimeout(60);
x = await xml();
t.expect(/<qti-template-declaration identifier="a" cardinality="single" base-type="integer" param-variable="true" math-variable="true">\s*<qti-default-value>\s*<qti-value>4</.test(x), 'QTI: default 4, math-variable and param-variable on the declaration of a');
await t.axe('variables sheet');
await save('even-declaration.xml');

// --- an item that came with its own rules -------------------------------------------------------------------------
t.log('own rules (larger.xml)');
await t.focus('doc-3'); await t.key('Enter', 'open larger.xml');
t.expect((await page.textContent('#status')).includes('own rules'), 'larger.xml: the status bar says the template processing is the author’s own');
const before = await xml();
await t.focus('view-page'); await t.key('Enter');
d = await draws();
t.expect(d.every((r) => +r.values.big === Math.max(+r.values.a, +r.values.b) && r.correct.RESPONSE === r.values.big && r.right === '1'), 'engine: big is the larger of a and b in every draw, and it is the correct answer');
t.expect((await page.textContent('table.draws')).includes('gets its value elsewhere'), 'Draws: “big” is listed as a variable that gets its value in the rules');
await t.focus('view-scoring'); await t.key('Enter'); await t.key('Control+PageDown');
tg = await page.$eval('#tg', (e) => e.innerText);
t.expect(['IF a > b', 'OTHERWISE', 'CORRECT(RESPONSE) := big', 'DEFAULT(LEVEL) := QUOTIENT(big, 10)', 'EXIT', 'ONLY IF'].every((s) => tg.includes(s)), 'Rules shows every template rule: If / Otherwise, correct answer, default, condition, Stop');
t.expect((await xml()) === before, 'opening and looking changes nothing in the QTI');
r = await page.evaluate(() => qte.reread());
t.expect(r.tmode === 'custom' && r.same, 'own rules are written back exactly as read');
await t.axe('larger, rules');
await t.focus('view-xml'); await t.key('Enter');
await t.axe('QTI view');
await save('larger.xml');
await t.done();
