// The six paths of the brief, with the keyboard only. Every key is checked: the focus never falls on body.
//   node test-paths.mjs [chromium|webkit]     Output: out/<state>-<engine>/… (the XML of the questions, for the two XSD validators)
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUT } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, tabTo } = await open(eng);
const done = () => p.evaluate(() => window.__qe.done().sort().join(','));
const notes = (d) => p.evaluate((d) => window.__qe.notes(d), d);
const rules = async (d) => (await notes(d)).map(n => n.sev + ':' + n.rule).join(' ');
const xml = (d) => p.evaluate((d) => window.__qe.xml(d), d);
const text = (s) => p.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, s);
const dump = async (state, docs) => { const dir = path.join(OUT, state + '-' + eng); mkdirSync(dir, { recursive: true }); for (const d of docs) writeFileSync(path.join(dir, d.replace(/\//g, '_')), await xml(d)); };
// opens a question through the package panel: F6 to the filter, type, Tab to the row, Enter
const openQ = async (name) => { for (let i = 0; i < 6 && (await act()) !== 'pkg-filter'; i++) await K('F6'); await K('Control+a'); await T(name); await tabTo(`document.activeElement.textContent.trim().indexOf(${JSON.stringify(name)}) === 0 && /^pk-/.test(document.activeElement.id)`); await K('Enter'); };
// in a group of radio buttons: the first is focused; Space takes it, ArrowDown takes the next
const pick = async (rid, id) => { const i = await p.evaluate(([rid, id]) => [...document.querySelectorAll('input[name="in-' + rid + '"]')].findIndex(x => x.value === id), [rid, id]); await tabTo(`document.activeElement.name === 'in-${rid}'`); const at = await p.evaluate((rid) => [...document.querySelectorAll('input[name="in-' + rid + '"]')].indexOf(document.activeElement), rid); if (at === i) await K('Space'); for (let k = at; k < i; k++) await K('ArrowDown'); for (let k = at; k > i; k--) await K('ArrowUp'); };
const zone = async (sel, back) => { for (let i = 0; i < 6; i++) { if (await p.evaluate((s) => !!document.activeElement.closest(s), sel)) return; await K(back ? 'Shift+F6' : 'F6'); } throw new Error('zone ' + sel); };

await p.waitForFunction(() => /All 208 checked/.test(document.getElementById('sb-check').textContent), null, { timeout: 30000 });
ok('one role=status', await p.evaluate(() => document.querySelectorAll('[role=status]').length === 1));
ok('208 questions checked behind the work; the first question has nothing to note', /All 208 checked/.test(await text('#sb-check')) && /Nothing to note/.test(await text('#margin')), await text('.statusbar'));
await dump('start', (await p.evaluate(() => window.__qe.docs())).slice(0, 30));

// ---- path 1: twice wrong, once right, the solution
console.log('\n1. Twice wrong, once right, then the solution');
await K('F5'); ok('F5: the question as a student gets it; the margin says what was drawn', /A new sitting/.test(await text('#margin')) && /keeps its place/.test(await text('#margin')) && /Trying High tide as a student/.test(await live()), await live());
await K('Shift+Tab'); ok('the sentence above the page: attempts', (await act()) === 'se-max'); await T('3'); await p.waitForTimeout(60);
ok('three attempts: said, and the sitting starts again', /3 attempts\. The sitting starts again/.test(await live()), await live());
await pick('RESPONSE', 'wind'); await K('Control+Enter');
ok('attempt 1 wrong: score 0, the block shows, the pop-up does not, with the reason', /Attempt 1 handed in\. Score 0\. Shown: block/.test(await live()) && /Not shown: pop-up .* FEEDBACK is “wrong”, not “right”/.test(await text('#margin')) && /Shown: block .* because FEEDBACK is “wrong”/.test(await text('#margin')) && /Not yet\. Think of what pulls/.test(await text('#page')), await live());
await pick('RESPONSE', 'sun'); await K('Control+Enter');
ok('attempt 2 wrong: the sitting is still open', /Attempt 2 handed in\. Score 0/.test(await live()) && /Attempt 3 of 3/.test(await text('#page')));
await pick('RESPONSE', 'moon'); await K('Control+Enter');
ok('attempt 3 right: score 1, the pop-up and the remark in the text show, the sitting closes', /Attempt 3 handed in\. Score 1\. Shown: remark in the text .*pop-up .*The sitting is closed/.test(await live()) && /The moon pulls the water towards it/.test(await text('.modalfb')) && (await act()) === 'b-review', await live());
await K('Enter'); ok('review: the answers as handed in, nothing can be changed', /Review: the answers as they were handed in/.test(await live()) && await p.evaluate(() => [...document.querySelectorAll('#page input')].every(i => i.disabled) && document.querySelector('#c-RESPONSE-moon').checked));
await K('Enter'); await K('Tab'); ok('back at the result; the solution is the next button', (await act()) === 'b-solution');
await K('Enter'); ok('solution: the right answer is filled in and marked', /Solution: the right answers are filled in/.test(await live()) && /The pull of the moon right answer/.test(await text('#page')));
ok('path 1 done', (await done()).includes('p1'), await done());
// details for the constructor
await zone('#margin'); await tabTo(`/^det-/.test(document.activeElement.id)`); await K('Enter');
ok('details: the results before and after, and the rules that ran, from the trace of the engine', /FEEDBACK\s*empty\s*wrong/.test(await text('#margin table')) && /Took: else: FEEDBACK := “wrong”/.test(await text('#margin ol.trace')) && /Stored: FEEDBACK := “wrong”/.test(await text('#margin ol.trace')), await text('#margin ol.trace'));

// ---- path 2: feedback that never shows
console.log('\n2. Feedback that never shows: see why, repair it');
await openQ('Spring tide');
ok('the page underlines it and the margin says it in words', (await rules('items/spring-tide.xml')) === 'w:FB-01' && /never set to "incorrect".* The rules only ever make it “right” or “wrong”/.test(await text('#margin')) && await p.evaluate(() => !!document.querySelector('#page .fbk.sq-w')), await text('#margin .note2'));
await K('F8'); ok('F8 goes to the warning when there are no errors; the focus is on the note', /Warning 1 of 1: The outcome "FEEDBACK" is never set to "incorrect"/.test(await live()) && await p.evaluate(() => document.activeElement.classList.contains('note2')), await live());
await K('F5'); await pick('RESPONSE', 'half'); await K('Control+Enter');
ok('tried: the margin says why it did not show, that it never will, and offers the repair', /Not shown: block “Look again at the picture.*FEEDBACK is “wrong”, not “incorrect”\. It never will: The rules only ever make it “right” or “wrong”/.test(await text('#margin')), await text('#margin'));
await zone('#margin'); await tabTo(`document.activeElement.textContent === 'Show it when FEEDBACK is “wrong”'`); await K('Enter');
ok('repaired from the margin: the sitting starts again with the repaired question', /Done: show it when feedback is “wrong”\. This question has no errors or warnings left\. The sitting starts again/.test(await live()) && (await rules('items/spring-tide.xml')) === '', await live());
await pick('RESPONSE', 'half'); await K('Control+Enter');
ok('the same wrong answer now shows the feedback', /Shown: block “Look again at the picture/.test(await live()), await live());
ok('XML: the feedback listens to the value the rules give', /<qti-feedback-block identifier="wrong" outcome-identifier="FEEDBACK" show-hide="show">\s*<qti-content-body><p>Look again/.test(await xml('items/spring-tide.xml')));
ok('path 2 done', (await done()).includes('p2'), await done());

// ---- path 3: draw again, lock, the condition that cannot be met
console.log('\n3. Draw five times, lock a value, the condition that cannot be met');
await openQ('Water against'); await K('F5');
const draws = [await text('#page')];
for (let i = 0; i < 5; i++) { await K('F9'); draws.push(await text('#page')); }
const nums = draws.map(t => /stands (\d+) m against the dike\. The tide then rises (\d+) m/.exec(t)).map(m => [Number(m[1]), Number(m[2])]);
ok('five new draws: the numbers on the page change and always meet the condition A + B < 10', new Set(nums.map(String)).size >= 3 && nums.every(([a, b]) => a >= 2 && a <= 9 && b >= 1 && a + b < 10) && /Drawn again \(draw 6\)\. A = \d, B = \d\./.test(await live()), JSON.stringify(nums));
await zone('aside.props'); await tabTo(`document.activeElement.id === 'lock-A'`); await T('9'); await K('Enter');
ok('A fixed at 9: said at once that the condition cannot be met', /A is fixed at 9\. With that, the condition cannot be met/.test(await live()), await live());
ok('the margin: after 100 tries, which condition, how often it failed, and the way back', /Numbers that cannot be drawn.*after 100 tries the condition was still not met.*The condition: only if A \+ B < 10, not met in any of the 100 tries\. You fixed A at 9\./.test(await text('#margin')) && await p.evaluate(() => !!document.getElementById('free-A')), await text('#margin'));
ok('path 3 done', (await done()).includes('p3'), await done());
await zone('#margin'); await tabTo(`document.activeElement.id === 'free-A'`); await K('Enter');
ok('“Let A go free”: drawn again, the condition holds', /A is drawn again\. A = \d, B = \d\./.test(await live()) && !/cannot be drawn/.test(await text('#margin')), await live());
// answer it: the right answer comes from template processing
{ const m = /stands (\d+) m against the dike\. The tide then rises (\d+) m/.exec(await text('#page')); await zone('#page', true); await tabTo(`document.activeElement.id === 't-RESPONSE'`); await T(String(Number(m[1]) + Number(m[2]))); await K('Control+Enter'); ok('the sum is right: the right answer of this draw comes from the engine', /Attempt 1 handed in\. Score 1/.test(await live()), await live()); }

// ---- path 4: simulate PNP
console.log('\n4. The read-aloud text and the glossary');
await openQ('Ebb and flood'); await K('F5');
ok('without support the extra content is not on the page', !/read aloud as/.test(await text('#page')) && !/the hours in which/.test(await text('#page')));
await zone('aside.props'); await tabTo(`document.activeElement.id === 'sup-spoken'`); await K('Space'); await p.waitForTimeout(40);
ok('“Other words to read aloud”: the text for the voice stands at the word; what is kept silent is marked', /ebb read aloud as: “ebb, the falling tide”/.test(await text('#page')) && /\(see fig\. 2\) not read aloud/.test(await text('#page')) && (await act()) === 'sup-spoken', await text('#page'));
await tabTo(`document.activeElement.id === 'sup-glossary-on-screen'`); await K('Space'); await p.waitForTimeout(40);
ok('“Glossary”: the hidden definitions stand under the paragraph', /ebb — Ebb: the hours in which the sea level falls\./.test(await text('#page')) && /tidal flat — Tidal flat: sea floor that lies dry/.test(await text('#page')), await text('#page'));
ok('path 4 done', (await done()).includes('p4'), await done());
await tabTo(`document.activeElement.id === 'sup-keyword-translation'`); await K('Space'); await p.waitForTimeout(40); await tabTo(`document.activeElement.id === 'sc-lang'`); await T('d'); await p.waitForTimeout(60);
ok('translation in another language of the card', /translation of the word: “de: Ebbe”/.test(await text('#page')), await text('#page'));

// ---- path 5: an answer that is not valid
console.log('\n5. Too few choices: the answer is refused');
await openQ('Where the tide'); await K('F5');
await K('Space'); await K('Control+Enter');
ok('without the rule one choice is accepted, and the margin says it is not a valid answer', /Attempt 1 handed in/.test(await live()) && /The answer has 1 choice; the question asks at least 2\. This sitting accepts that/.test(await text('#margin')), await text('#margin'));
await zone('aside.props'); await tabTo(`document.activeElement.id === 'sc-val'`); await K('Space'); await p.waitForTimeout(40);
await K('Shift+F5'); await K('Space'); await K('Control+Enter');
ok('refused: the student sees the question’s own words, no attempt is counted', /Not handed in\. The answer has 1 choice; the question asks at least 2\. The student sees: “Choose at least two places\.”/.test(await live()) && /Choose at least two places\. the question’s own words/.test(await text('#page .vmsg')) && /No attempt is counted and no rule ran/.test(await text('#margin')) && /Attempt 1 of 1/.test(await text('#page')), await live());
ok('path 5 done', (await done()).includes('p5'), await done());
await K('Tab'); await K('Tab'); await K('Space'); await K('Control+Enter');
ok('a second choice: handed in and scored by the mapping', /Attempt 1 handed in\. Score 2/.test(await live()), await live());

// ---- path 6: thirty notes
console.log('\n6. Thirty notes: F8 along the errors, solve three');
await openQ('Reading the tide');
const n0 = await notes('items/gauge-readings.xml');
ok('more than thirty notes, kept together by kind in the margin', n0.length >= 30 && /7 places/.test(await text('#margin')) && await p.evaluate(() => document.querySelectorAll('#margin .note2').length < 20), n0.length + ' notes, ' + await p.evaluate(() => document.querySelectorAll('#margin .note2').length) + ' cards');
await K('F8'); ok('F8: the first error, in the order of the page', /Error 1 of 2\d: The attribute "lang" is not allowed here.*Tab for the way out/.test(await live()), await live());
await K('Tab'); await K('Enter');
ok('solved 1: “nl” becomes the language; the warning about the language goes with it', /Done: make “nl” the language of the question\. 2 notes went with it/.test(await live()) && /xml:lang="nl"/.test(await xml('items/gauge-readings.xml')) && !/ lang="nl"/.test(await xml('items/gauge-readings.xml')), await live());
await K('F8'); ok('F8: the next error (one without a ready way out)', /Error 1 of 2\d: The correct response value "c" does not match/.test(await live()), await live());
await K('F8'); ok('F8: the next', /Error 2 of 2\d: The mastery value \(6\) is above the normal maximum \(5\)/.test(await live()), await live());
await K('Tab'); await K('Enter'); ok('solved 2: mastery value 5', /Done: make it 5/.test(await live()) && /mastery-value="5"/.test(await xml('items/gauge-readings.xml')), await live());
await K('F8'); ok('F8 goes on from where you were, not from the top', /The role "banner" is not allowed on h1/.test(await live()), await live());
await K('Tab'); await K('Enter'); ok('solved 3: the role is off', /Done: take the role off/.test(await live()), await live());
ok('path 6 done', (await done()).includes('p6'), await done());
await K('F8'); ok('F8: a picture without a description; the group opens for it', /Picture is not described yet/.test(await live()), await live());
await K('Tab'); await T('Gauge at 08:00, the water at 0.4 m'); await K('Enter');
ok('solved 4 by typing the description in the note', /Done: save the description/.test(await live()) && /alt="Gauge at 08:00, the water at 0\.4 m"/.test(await xml('items/gauge-readings.xml')), await live());
const n1 = await notes('items/gauge-readings.xml');
ok('five notes fewer; the status bar counts along', n1.length === n0.length - 5 && new RegExp('This question: ' + n1.filter(n => n.sev === 'e').length + ' errors').test(await text('#sb-probs')), n1.length + ' ' + await text('#sb-probs'));
await K('Control+z'); ok('Ctrl+Z puts the last one back', (await notes('items/gauge-readings.xml')).length === n1.length + 1 && /Undone/.test(await live()), await live());
await dump('paths', ['items/gauge-readings.xml', 'items/spring-tide.xml', 'items/dike-height.xml', 'items/tidal-places.xml', 'items/ebb-and-flood.xml', 'items/high-tide.xml']);

console.log('\n' + eng + (st.fails ? ' ' + st.fails + ' FAILED' : ' all ok') + ' · keys ' + st.keys + ' · body focus ' + st.body + ' · errors ' + JSON.stringify(errs));
await b.close(); process.exit(st.fails || st.body || errs.length ? 1 : 0);
