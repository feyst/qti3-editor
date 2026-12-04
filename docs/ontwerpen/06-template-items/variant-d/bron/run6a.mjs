// Paths 1, 2, 5 and 6, keyboard only, on multiply.xml: two variables as merge fields and the answer as a formula;
// a condition on the values (and one that cannot be met: the 100-tries warning); five draws, lock one, draw again;
// Try it on a draw with the score. Writes the QTI to OUTDIR.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml());
const draws = () => page.evaluate(() => qte.draws());
const save = async (f) => writeFileSync(path.join(OUTDIR, `${engine}-6a-${f}`), await xml());
const done = (n) => page.evaluate((n) => document.getElementById('p' + n).classList.add('done'), n);
const live = () => page.textContent('#smsg');

// --- path 1 ------------------------------------------------------------------------------------------------------
t.log('path 1');
await t.axe('multiply, no variables');
t.expect((await page.textContent('#panebody')).includes('no variables yet'), 'the Draws pane says how to start: Alt+Shift+F');
await t.focus('b0');
t.expect(await t.key('ArrowDown') === 'b1', 'arrow down goes to the paragraph “What is”');
t.expect(await t.key('Enter', 'edit') === 'bt-1', 'Enter puts the caret in the text');
t.expect(await t.key('Alt+Shift+F', 'insert value') === 'iv-new', 'Alt+Shift+F opens “Insert the value of a variable” on “A new variable”');
await t.axe('insert value dialog');
t.expect(await page.inputValue('#iv-name') === 'a' && await page.$eval('[data-k="iv-k-int"]', (e) => e.checked) && await page.inputValue('[data-k="iv-int-lo"]') === '2' && await page.inputValue('[data-k="iv-int-hi"]') === '9', 'the dialog proposes: name a, a whole number from 2 to 9');
t.expect(await t.key('Enter', 'insert a') === 'bt-1', 'Enter inserts the value; the caret is back in the text');
t.expect((await page.textContent('[data-k="bt-1"]')).trim() === 'What is «a»', 'the text shows the merge field «a»');
await t.type(' × ');
await t.key('Alt+Shift+F', 'insert value');
t.expect(await page.inputValue('#iv-name') === 'b', 'the second time the dialog proposes the name b, same kind and range');
await t.key('Enter', 'insert b'); await t.type('?');
t.expect(await t.key('Escape', 'leave the text') === 'b1', 'Escape goes back to the paragraph');
t.expect((await page.textContent('[data-k="bt-1"]')).trim() === 'What is «a» × «b»?', 'text: What is «a» × «b»?');
let x = await xml();
t.expect(/<qti-template-declaration identifier="a" cardinality="single" base-type="integer"\/>/.test(x) && /<qti-set-template-value identifier="b">\s*<qti-random-integer min="2" max="9"\/>/.test(x), 'QTI: template declarations a and b (integer), set-template-value with random-integer 2..9');
t.expect(x.includes('<p>What is <qti-printed-variable identifier="a"/> × <qti-printed-variable identifier="b"/>?</p>'), 'QTI: two qti-printed-variable in the paragraph, in place');
let d = await draws();
t.expect(d.length === 5 && d.every((r) => +r.values.a >= 2 && +r.values.a <= 9 && +r.values.b >= 2 && +r.values.b <= 9), 'engine: five draws, every a and b from 2 to 9');
t.expect(d.every((r) => r.right === '0'), 'Draws: “A right answer scores” is 0 in every draw: there is no correct answer yet');
t.expect((await page.$$('table.draws td.bad')).length === 5, 'and the table marks those five cells');
// the correct answer as a formula
t.expect(await t.key('ArrowDown') === 'b2', 'arrow down: the paragraph with the answer box');
await t.focus('p-key'); await t.type('=a*b');
await t.key('Enter', 'apply key');
x = await xml();
t.expect(/<qti-set-correct-response identifier="RESPONSE">\s*<qti-product>\s*<qti-variable identifier="a"\/>\s*<qti-variable identifier="b"\/>\s*<\/qti-product>/.test(x), 'QTI: qti-set-correct-response RESPONSE = product(a, b)');
t.expect(!x.includes('<qti-correct-response>'), 'QTI: no fixed qti-correct-response next to the formula');
t.expect((await live()).includes('worked out per draw'), 'status: the correct answer is now worked out per draw');
d = await draws();
t.expect(d.every((r) => +r.correct.RESPONSE === +r.values.a * +r.values.b && r.right === '1'), 'engine: in every draw the correct answer is a × b and a right answer scores 1');
t.expect((await page.textContent('.blank')).includes('= a * b'), 'the answer box on the page shows the formula = a * b');
// a formula of the wrong type is refused (TPL-01)
await t.focus('p-key'); await page.fill('#p-key', '=a/b'); await t.key('Enter', 'apply wrong key');
t.expect((await page.textContent('#p-key-h')).includes('TPL-01') && (await xml()) === x, 'a formula that gives a decimal number is refused for a whole-number box (TPL-01); the QTI is unchanged');
await page.fill('#p-key', '=a*b'); await t.key('Enter', 'restore key');
await t.axe('multiply, two variables, draws');
const r = await page.evaluate(() => qte.reread());
t.expect(r.tmode === 'std' && r.vars.join() === 'a:integer,b:integer' && r.keys.join() === 'RESPONSE' && r.same, 'reading the written QTI back: recognised as made from the variables, same QTI');
t.expect((await page.evaluate(() => qte.problems())).length === 0, 'rule catalog: no problems');
await save('multiply.xml'); await done(1);

// --- path 2 ------------------------------------------------------------------------------------------------------
t.log('path 2');
await t.focus('tb-cons');
t.expect(await t.key('Enter', 'condition') === 'cd-0', 'the Condition button opens the dialog on the first suggestion');
t.expect((await page.textContent('.dlg')).includes('a and b are different') && (await page.textContent('#cd-note')).includes('100 times'), 'it offers “a and b are different” and explains the 100 tries (ADR 0014)');
await t.axe('condition dialog');
t.expect(await t.key('Enter', 'add') === 'tb-cons', 'Enter adds the condition; the focus is back on the Condition button');
x = await xml();
t.expect(/<qti-template-constraint>\s*<qti-not>\s*<qti-(equal|match)[^>]*>\s*<qti-variable identifier="a"\/>\s*<qti-variable identifier="b"\/>/.test(x), 'QTI: qti-template-constraint not(a = b)');
t.expect(x.indexOf('<qti-template-constraint>') > x.indexOf('<qti-set-template-value identifier="b">') && x.indexOf('<qti-template-constraint>') < x.indexOf('<qti-set-correct-response'), 'QTI: the constraint comes after the variables and before the correct answer');
const many = await page.evaluate(() => Array.from({ length: 300 }, (_, i) => qte.drawSeed(1000 + i)).filter((r) => r.values.a === r.values.b || r.failed).length);
t.expect(many === 0, 'engine: 300 more seeds, a and b never equal');
t.expect((await page.textContent('table.draws')).includes('Tries needed'), 'the Draws table gets a row “Tries needed”');
t.expect((await live()).includes('All five draws meet it'), 'status: all five draws meet the condition');
// a condition that cannot be met
await t.focus('tb-cons'); await t.key('Enter');
await t.focus('cd-f'); await t.type('a > 9'); await t.key('Enter', 'add impossible');
d = await draws();
t.expect(d.every((r) => r.failed && r.values.a === 'NULL'), 'engine: “a > 9” fails 100 times in every draw; the values fall back to the defaults (none: NULL)');
t.expect((await page.textContent('.warnbox')).includes('not met in 100 tries'), 'the Draws pane warns: not met in 100 tries, defaults used');
t.expect((await page.textContent('#status')).includes('1 problem'), 'the status bar counts it as a problem');
await t.axe('impossible condition');
await t.focus('tb-undo'); await t.key('Enter', 'undo');
d = await draws();
t.expect(d.every((r) => !r.failed), 'Undo removes the impossible condition; the draws are fine again');
await save('multiply-condition.xml'); await done(2);

// --- path 5 ------------------------------------------------------------------------------------------------------
t.log('path 5');
t.expect((await page.$$('table.draws thead th')).length === 6, 'the Draws table has five draws side by side');
const before = await draws();
await t.focus('col-2');
t.expect(await t.key('Tab') === 'lock-2', 'Tab from “Draw 3” goes to its Lock button');
await t.key('Enter', 'lock');
t.expect(await page.getAttribute('[data-k="lock-2"]', 'aria-pressed') === 'true' && (await live()).includes('Draw 3 locked'), 'Enter locks draw 3 (pressed, announced)');
await t.focus('d-again'); t.expect(await t.key('Enter', 'draw again') === 'd-again', 'Draw again keeps the focus on the button');
const after = await draws();
t.expect(after[2].seed === before[2].seed && JSON.stringify(after[2].values) === JSON.stringify(before[2].values), 'the locked draw keeps its seed and values');
t.expect([0, 1, 3, 4].every((i) => after[i].seed !== before[i].seed), 'the four other draws have a new seed');
t.expect((await live()).includes('4 draws drawn again; 1 locked kept'), 'status: 4 draws drawn again; 1 locked kept');
t.expect(after.every((r) => r.values.a !== r.values.b && r.right === '1'), 'every new draw meets the condition and scores 1 for a right answer');
// show the page as a draw
await t.focus('col-2'); await t.key('Enter', 'show as draw 3');
t.expect((await page.textContent('[data-k="bt-1"]')).trim() === `What is ${after[2].values.a} × ${after[2].values.b}?`, 'Enter on “Draw 3” shows the page with its values');
t.expect((await page.textContent('.banner')).includes('Showing draw 3'), 'a bar on the page says which draw is shown');
await t.axe('page shown as draw 3, one locked');
await t.focus('tb-next'); await t.key('Enter', 'next draw');
t.expect((await page.textContent('[data-k="bt-1"]')).trim() === `What is ${after[3].values.a} × ${after[3].values.b}?`, 'the next-draw button shows draw 4');
await t.focus('showas'); await page.selectOption('#showas', ''); await t.check('names');
t.expect((await page.textContent('[data-k="bt-1"]')).trim() === 'What is «a» × «b»?', 'Show › Names brings the merge fields back');
t.expect(!(await xml()).includes('seed'), 'draws, seeds and locks are not in the QTI');
await done(5);

// --- path 6 ------------------------------------------------------------------------------------------------------
t.log('path 6');
await t.focus('col-2'); await t.key('Enter', 'show as draw 3');
t.expect(await t.key('Control+F2', 'try it') === 't-submit', 'Ctrl+F2 opens Try it with the focus on Submit');
t.expect((await page.textContent('.cand')).includes(`What is ${after[2].values.a} × ${after[2].values.b}?`), 'Try it uses the draw that was shown (the locked draw 3)');
await t.focus('t-RESPONSE'); await t.type(String(+after[2].values.a * +after[2].values.b));
await t.focus('t-submit'); await t.key('Enter', 'submit');
t.expect((await page.textContent('#side')).replace(/\s+/g, ' ').includes('SCORE1'), 'the right product scores 1 (item session + response processing)');
await t.axe('try it, right');
await t.focus('t-next'); await t.key('Enter', 'next draw');
t.expect((await page.textContent('.cand')).includes(`What is ${after[3].values.a} × ${after[3].values.b}?`), 'Next draw: a new student with draw 4');
await t.focus('t-RESPONSE'); await t.type('1'); await t.focus('t-submit'); await t.key('Enter', 'submit');
t.expect((await page.textContent('#side')).replace(/\s+/g, ' ').includes('SCORE0'), 'a wrong answer scores 0');
await t.key('Enter', 'submit again');
t.expect((await live()).includes('Already submitted'), 'a second submit is refused: one attempt');
await t.focus('t-again'); await t.key('Enter', 'start again');
t.expect((await page.textContent('.cand')).includes(`What is ${after[3].values.a} × ${after[3].values.b}?`), 'Start again keeps the values of this draw (ADR 0033)');
t.expect(await t.key('Escape', 'back') !== 'BODY', 'Escape goes back to the page');
await done(6);
await t.done();
