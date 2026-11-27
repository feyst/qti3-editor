// Paths 1 and 2, keyboard only: pop-up feedback when right and when wrong (planets), feedback inside each of the three
// answers (mammals). Then Try it with the pop-up (dialog, focus back). Writes the QTI of both items to OUTDIR.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml());
const who = () => page.evaluate(() => qte.who());
const save = async (f) => writeFileSync(path.join(OUTDIR, `${engine}-5a-${f}`), await xml());
const done = (n) => page.evaluate((n) => document.getElementById('p' + n).classList.add('done'), n);
const fbtKey = () => page.evaluate(() => document.activeElement.dataset.k || '');

// --- path 1 ------------------------------------------------------------------------------------------------------
t.log('path 1');
await t.axe('planets, author');
await t.focus('q-RESPONSE');
t.expect(await t.key('Control+Shift+F', 'add feedback') === 'wh-below', 'Ctrl+Shift+F opens Add feedback with the focus on “Where”');
await t.axe('add feedback dialog');
await t.key('ArrowDown'); await t.key('ArrowDown');
t.expect(await page.$eval('[data-k="wh-modal"]', (e) => e.checked), 'two arrows choose “In a pop-up after submitting”');
t.expect(await t.key('Tab') === 'w-0', 'Tab goes to “When”, on “The question is answered right”');
t.expect((await page.textContent('#af-note')).includes('writes it out as rules'), 'the dialog says the template will be written out (ADR 0014)');
await t.key('Enter', 'add');
t.expect((await fbtKey()).startsWith('fbt-'), 'after Add the caret is in the new feedback, ready to type');
await t.type('Well done: Mars looks red because of iron oxide.');
await t.key('Escape', 'back to the block');
let x = await xml();
t.expect(/<qti-modal-feedback outcome-identifier="FEEDBACK" identifier="RESPONSE_RIGHT" show-hide="show" title="Well done">/.test(x), 'QTI: modal feedback on FEEDBACK/RESPONSE_RIGHT, show-hide always written, title');
t.expect(!x.includes('template=') && x.includes('<qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/>'), 'QTI: template written out as standard rules, FEEDBACK multiple identifier declared');
t.expect((await page.textContent('.infobar')).includes('written out as rules'), 'the page shows the notice that scoring is now written out');
await t.key('Control+Shift+F', 'add the second');
t.expect(await page.$eval('[data-k="wh-modal"]', (e) => e.checked), 'from a pop-up, “Where” starts on pop-up again');
t.expect(await page.$eval('[data-k="w-1"]', (e) => e.checked), '“When” starts on the first situation without feedback: wrong or not answered');
await t.key('Enter'); await t.type('Not quite. The red planet is Mars.'); await t.key('Escape');
x = await xml();
t.expect(/<qti-or>\s*<qti-is-null>\s*<qti-variable identifier="RESPONSE"\/>\s*<\/qti-is-null>\s*<qti-not>\s*<qti-match>/.test(x), 'QTI: wrong = “wrong or empty” (ADR 0029 §2b, is-null branch)');
let w = await who();
t.expect(w.right.shown.join() === 'Well done: Mars looks red because of iron oxide.', 'session: Mars shows only the “well done” pop-up');
t.expect(w['wrong-RESPONSE'].shown.join() === 'Not quite. The red planet is Mars.' && w.none.shown.join() === 'Not quite. The red planet is Mars.', 'session: a wrong and an empty answer both show “not quite”');
t.expect((await page.textContent('table.who')).includes('Pop-up · when the question is wrong or not answered'), 'who-sees-what lists both pop-ups with their condition');
await t.axe('planets, two pop-ups, who sees what');
const r = await page.evaluate(() => qte.reread());
t.expect(r.mode === 'standard' && r.conds.join() === 'right,wrong' && r.same, 'reading the written QTI back: recognised as standard, conditions right/wrong, same QTI');
// Try it: the pop-up as a dialog, focus back to Submit
t.expect(await t.key('Control+F2', 'try it') === 't-submit', 'Ctrl+F2 opens Try it with the focus on Submit');
await t.focus('t-RESPONSE-MARS'); await t.key('Space', 'choose Mars');
await t.focus('t-submit'); t.expect(await t.key('Enter', 'submit') === 'cm-ok', 'submitting opens the pop-up as a dialog with the focus on OK');
t.expect((await page.textContent('.cmodal')).includes('Well done: Mars'), 'the pop-up has the right text and its title');
await t.axe('try it, pop-up');
t.expect(await t.key('Enter', 'close pop-up') === 't-submit', 'closing the pop-up returns the focus to Submit');
t.expect((await page.textContent('#side')).includes('RESPONSE_RIGHT'), 'Result panel: FEEDBACK holds RESPONSE_RIGHT');
await t.key('Escape', 'back to page');
// remove a pop-up with the Delete key, then Ctrl+Z
await t.focus('q-RESPONSE'); await t.key('End');
await t.key('Delete', 'remove pop-up');
t.expect((await page.$$('.obj.modal')).length === 1, 'the Delete key removes the selected pop-up');
await t.key('Control+z', 'undo');
t.expect((await page.$$('.obj.modal')).length === 2, 'Ctrl+Z brings it back');
await save('planets.xml'); await done(1);

// --- path 2 ------------------------------------------------------------------------------------------------------
t.log('path 2');
await t.focus('doc-0'); await t.key('ArrowRight', 'next document');
t.expect((await page.textContent('#wtitle')).startsWith('mammal.xml'), 'mammal.xml is open');
await t.focus('q-RESPONSE'); await t.key('Control+Shift+F');
await t.key('ArrowDown');
t.expect(await page.$eval('[data-k="wh-each"]', (e) => e.checked), 'one arrow chooses “Inside every answer”');
t.expect((await page.textContent('[data-k="af-ok"]')) === 'Add 3 pieces', 'the button says what will happen: Add 3 pieces');
await t.key('Enter');
await t.type('No: a shark is a fish; it breathes through gills.'); await t.key('Escape');
await t.key('ArrowDown', 'to Whale'); await t.key('ArrowDown', 'to its feedback');
t.expect(await t.key('Enter', 'edit') === 'fbt-' + (await page.evaluate(() => qte.S.sel.slice(3))), 'Enter on the feedback puts the caret in its text');
await t.type('Yes: a whale feeds its young with milk.'); await t.key('Escape');
await t.key('ArrowDown'); await t.key('ArrowDown'); await t.key('Enter');
await t.type('No: a trout is a fish.'); await t.key('Escape');
x = await xml();
t.expect(x.includes('<qti-outcome-declaration identifier="FEEDBACK_RESPONSE" cardinality="single" base-type="identifier"/>') && /<qti-set-outcome-value identifier="FEEDBACK_RESPONSE">\s*<qti-variable identifier="RESPONSE"\/>/.test(x), 'QTI: FEEDBACK_RESPONSE := RESPONSE (ADR 0029 §2b, per chosen answer)');
t.expect((x.match(/<qti-feedback-inline outcome-identifier="FEEDBACK_RESPONSE" identifier="(SHARK|WHALE|TROUT)" show-hide="show" aria-live="polite">/g) || []).length === 3, 'QTI: three inline feedbacks inside the choices, read out when they appear');
w = await who();
t.expect(w['wrong-RESPONSE'].shown.join() === 'No: a shark is a fish; it breathes through gills.' && w.right.shown.join() === 'Yes: a whale feeds its young with milk.' && w['chose-RESPONSE-TROUT'].shown.join() === 'No: a trout is a fish.', 'session: each chosen answer shows only its own feedback');
t.expect(w.none.shown.length === 0, 'session: nothing answered shows none of them');
await t.axe('mammals, feedback in every answer');
await save('mammal.xml'); await done(2);
await t.done();
