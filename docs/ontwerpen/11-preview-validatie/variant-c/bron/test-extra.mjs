// Everything outside the six paths, and axe (WCAG 2.2 AA) on every state, light and dark.
//   node test-extra.mjs [chromium|webkit]     Output: out/extra-<engine>/ (XML) and screenshots in out/
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUT, axeSrc } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live } = await open(eng);
const text = (s) => p.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, s);
const notes = (d) => p.evaluate((d) => window.__qe.notes(d), d);
const xml = (d) => p.evaluate((d) => window.__qe.xml(d), d);
const go = (d) => p.evaluate((d) => A.open(d), d);
const btn = (label, scope) => p.locator((scope || '#win') + ' button', { hasText: label }).first().click();
const shot = (n) => p.screenshot({ path: path.join(OUT, n + '-' + eng + '.png') });
let axed = 0, bad = 0;
await p.addScriptTag({ content: axeSrc() });
const axe = async (name) => { const r = await p.evaluate(async () => { const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }); return r.violations.map(v => v.id + ' (' + v.impact + '): ' + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')); }); axed++; if (r.length) bad++; ok('axe: ' + name, r.length === 0, r.join(' ;; ')); };
const t0 = Date.now();
await p.waitForFunction(() => /All 208 checked/.test(document.getElementById('sb-check').textContent), null, { timeout: 30000 });
ok('208 questions checked in the background within a few seconds, the window usable meanwhile', Date.now() - t0 < 8000, (Date.now() - t0) + ' ms');
await axe('a question with nothing to note'); await shot('clean');

// ---- the page and its margin
await go('items/gauge-readings.xml'); await axe('thirty notes, same kind together'); await shot('notes');
ok('squiggles on the page: errors and warnings on the thing itself, also behind the page', await p.evaluate(() => document.querySelectorAll('#page .sq-e').length >= 8 && document.querySelectorAll('#page .sq-w').length >= 2 && !!document.querySelector('#page .behind .sq-e')));
ok('an update from QTI 3.0.0 is a note of its own kind, not an error', (await notes()).some(n => n.sev === 'u' && /said QTI 3\.0\.0\. It is saved as QTI 3\.0\.1/.test(n.text)) && /Updated from QTI 3\.0\.0/.test(await text('#margin')));
await p.selectOption('#mg-show', 'u'); await p.waitForTimeout(40); ok('“Show: Updates”: only that note', await p.evaluate(() => document.querySelectorAll('#margin .note2').length === 1));
await p.selectOption('#mg-show', 'run'); await p.waitForTimeout(40); ok('“Show: Seen while trying”: what only a run shows', /seen while trying/.test(await text('#margin')) && /showed in none of the try-outs/.test(await text('#margin')), await text('#margin'));
await p.selectOption('#mg-show', 'all'); await p.waitForTimeout(40);
await btn('Same kind together'); ok('every note on its own, in the order of the page', await p.evaluate(() => document.querySelectorAll('#margin .note2').length) === (await notes()).length, await live());
await axe('thirty notes one by one');
// why
await p.locator('#margin .note2', { hasText: 'mastery value' }).locator('button', { hasText: 'Why' }).click();
ok('“Why”: whose rule it is, what an error stops, the rule and the paragraph of the specification', /The QTI specification asks this\. An error never stops saving; it stops export for delivery\..*Rule OUTCOME-01 · .*Information Model/.test(await text('#margin .why')), await text('#margin .why'));
await axe('a note with its why open');
// show where and back
await p.locator('#margin .note2', { hasText: 'role "banner"' }).locator('button', { hasText: 'Show where' }).click();
ok('“Show where”: the focus is on the thing in the page', await p.evaluate(() => document.activeElement.closest('#page') && /Reading the tide gauge/.test(document.activeElement.textContent)), await live());
await K('Enter'); ok('Enter on the thing goes back to its note', await p.evaluate(() => document.activeElement.classList.contains('note2') && /banner/.test(document.activeElement.textContent)));
await K('ArrowDown'); ok('↓ goes to the next note', await p.evaluate(() => document.activeElement.classList.contains('note2') && !/banner/.test(document.activeElement.textContent)));
// all of one kind
await btn('Same kind together'); const before = (await notes()).length;
await p.locator('#margin .note2', { hasText: 'Empty choice' }).locator('button', { hasText: 'Remove the empty choice, all 2' }).click();
ok('“…, all 2”: both empty choices removed in one go; Ctrl+Z brings them back', (await notes()).length <= before - 2 && !/<qti-simple-choice identifier="d"\/>/.test(await xml()), await live());
await K('Control+z'); ok('undone', (await notes()).length === before, await live());
// QTI names
await btn('QTI names'); ok('“QTI names”: the element names appear', await p.evaluate(() => getComputedStyle(document.querySelector('#page .qn')).display !== 'none') && /qti-assessment-item/.test(await text('#page')));
await axe('QTI names on'); await btn('QTI names');
// properties: valid answer
await go('items/tidal-places.xml');
await p.fill('#pa-0-min-choices', 'two'); await p.keyboard.press('Enter'); ok('Properties › Valid answer refuses a word where a number belongs', /Type a whole number/.test(await live()), await live());
await p.fill('#pa-0-min-choices', '4'); await p.keyboard.press('Enter'); await p.waitForTimeout(40);
ok('the least above the most: the note is there at once', (await notes()).some(n => n.rule === 'MINMAX-01'), JSON.stringify(await notes()));
await p.focus('#tb-next'); await K('Control+z'); ok('undone: no notes', (await notes()).length === 0);
await p.fill('#pa-0-data-min-selections-message', 'Pick two or three.'); await p.keyboard.press('Enter');
ok('the words for too few choices are written into the question', /data-min-selections-message="Pick two or three\."/.test(await xml()));
await axe('properties of a question');
// XML
await btn('XML'); ok('XML view: the file as it is written', /<qti-assessment-item /.test(await text('#xmltext'))); await axe('XML view'); await btn('Page');

// ---- trying
await go('items/high-tide.xml'); await K('F5'); await axe('trying, before the first attempt'); await shot('try-start');
ok('the scorer’s note is hidden from a student', !/One point for/.test(await text('#page')));
await p.selectOption('#sc-view', 'scorer'); await p.waitForTimeout(40); ok('looking as the scorer shows it', /Only for: the scorer One point for “the moon”/.test(await text('#page')), await text('#page'));
await p.selectOption('#sc-view', 'candidate'); await p.waitForTimeout(40);
await p.click('#sc-fb'); await p.waitForTimeout(40);
ok('one attempt and feedback off: Properties and the sentence say the student never sees feedback (ADR 0033)', /No feedback: there is only one attempt and feedback after it is off\./.test(await text('#sc-fb-note')) && /no feedback: there is only one attempt and feedback after it is off/.test(await text('#sent')), await text('#sent'));
await p.click('#c-RESPONSE-wind'); await K('Control+Enter');
ok('feedback off after the last attempt: nothing shows, and the margin says that is why', !/Not yet\. Think/.test(await text('#page')) && /Not shown: block .* feedback is off after the last attempt in this sitting/.test(await text('#margin')), await text('#margin'));
await p.click('#sc-fb'); await p.waitForTimeout(40); ok('turned on again: it shows', /Not yet\. Think/.test(await text('#page')));
// feedback off says nothing about the attempts before the last one (info§7.19.1)
await p.selectOption('#se-max', '2'); await p.waitForTimeout(40); await p.click('#sc-fb'); await p.waitForTimeout(40);
ok('two attempts and feedback off: no "never" note', !(await p.$('#sc-fb-note')) && /feedback goes after the last attempt/.test(await text('#sent')), await text('#sent'));
await p.click('#c-RESPONSE-wind'); await K('Control+Enter');
ok('after the first of two attempts the feedback shows, although feedback is off', /Not yet\. Think/.test(await text('#page')) && /Shown: block/.test(await text('#margin')), await text('#margin'));
await p.click('#c-RESPONSE-sun'); await K('Control+Enter');
ok('after the last attempt it is gone', !/Not yet\. Think/.test(await text('#page')) && /feedback is off after the last attempt in this sitting/.test(await text('#margin')));
await p.click('#sc-fb'); await p.waitForTimeout(40); await p.selectOption('#se-max', '1'); await p.waitForTimeout(40);
await p.click('#c-RESPONSE-wind'); await K('Control+Enter');
await axe('trying, closed, with the log'); await shot('try-closed');
await p.click('#sc-rev'); await p.waitForTimeout(40); ok('review not allowed: no button for it', !(await p.$('#b-review')) && !!(await p.$('#b-solution')));
await p.click('#sc-rev'); await p.waitForTimeout(40);
await p.click('#b-solution'); await axe('solution'); await p.click('#b-back');
await p.click('[data-a="det"]'); await axe('details for the test constructor');
await p.click('#sc-skip'); await p.waitForTimeout(40); await K('Shift+F5'); await K('Control+Enter');
ok('skipping not allowed: an empty answer is refused', /Not handed in: this sitting does not allow skipping/.test(await live()), await live());
const o1 = await p.evaluate(() => [...document.querySelectorAll('input[name="in-RESPONSE"]')].map(x => x.value).join()); await K('F9'); await K('F9');
const o2 = await p.evaluate(() => [...document.querySelectorAll('input[name="in-RESPONSE"]')].map(x => x.value).join());
ok('F9 shuffles the choices again; the fixed one stays last', /none$/.test(o1) && /none$/.test(o2) && o1.length === o2.length, o1 + ' → ' + o2);

// adaptive, with a hint button
await go('items/neap-tide.xml'); await K('F5');
ok('a question that repeats itself: the sentence says so', /attempts until it is right/.test(await text('#sent')) && /until it is right/.test(await text('#props')));
await p.click('#end-HINT'); ok('the hint button ends an attempt that does not count', /Hint asked; it does not count as an attempt\. Score 0\. Shown: block “Hint: at neap tide/.test(await live()) && /Hint asked \(costs no attempt\)/.test(await text('#margin')), await live());
await p.click('#c-RESPONSE-full'); await K('Control+Enter'); ok('wrong: not completed, the question can be answered again', /Attempt 1 handed in\. Score 0\. Shown: block “No\. Try again\.”\.$/.test(await live()) && /Not completed yet/.test(await text('#margin')), await live());
await p.click('#c-RESPONSE-half'); await K('Control+Enter'); ok('right: the question says it is completed and the sitting closes', /Attempt 2 handed in\. Score 1\..*The sitting is closed/.test(await live()) && /the question says it is completed/.test(await text('#margin')), await live());
await p.click('#det-3').catch(() => {}); await axe('adaptive question, closed'); await shot('adaptive');

// what cannot be tried, a pattern, a value from outside
await go('items/storm-surge.xml');
ok('a custom operator: a note that no player can run it', (await notes()).some(n => n.rule === 'PREV-03' && n.sev === 'n') && /Cannot be tried here/.test(await text('#margin')), JSON.stringify(await notes()));
await K('F5'); ok('…and the sitting says it again at the start', /Cannot be tried here.*custom operator/.test(await text('#margin')), await text('#margin'));
await p.click('#sc-val'); await p.waitForTimeout(40); await p.fill('#t-RESPONSE', 'about 4'); await K('Control+Enter');
ok('an answer that breaks the pattern is refused with the question’s own words', /does not have the form the question asks\. The student sees: “Type a number with a point, for example 3\.9”/.test(await live()) && /Type a number with a point/.test(await text('#page .vmsg')), await live());
await axe('refused answer with its message');
await p.fill('#t-RESPONSE', '3.9'); await K('Control+Enter'); ok('a valid answer is handed in', /Attempt 1 handed in\. Score 1/.test(await live()), await live());
await p.fill('#ctx-LEVEL', 'advanced'); await p.keyboard.press('Enter'); await p.fill('#t-RESPONSE', '3.9'); await K('Control+Enter');
ok('a value from outside (LEVEL = advanced) changes what shows', /Shown: block “For the advanced group/.test(await live()), await live());

// ---- the package
await p.evaluate(() => A.checkup()); await axe('checkup by kind'); await shot('checkup');
const t1 = await p.evaluate(() => window.__qe.totals());
ok('the checkup: every kind of problem once, with how often and in how many questions', /Picture without a description/.test(await text('.checkup')) && /16 places in 10 questions/.test(await text('.checkup')) && await p.evaluate(() => document.querySelectorAll('.crow').length < 25), await text('.checkup'));
await p.locator('.crow', { hasText: 'The most is smaller than the least' }).locator('button.exp').click();
ok('a kind opens to its places', await p.evaluate(() => document.querySelectorAll('.crow ul li').length) >= 5);
await p.locator('.crow ul li button').nth(2).click();
ok('a place opens the question at that note', /Opened .*\. Error \d+ of \d+: The maximum number of choices/.test(await live()) && await p.evaluate(() => document.activeElement.classList.contains('note2')), await live());
await p.evaluate(() => A.checkup());
await p.locator('.crow', { hasText: 'Picture without a description' }).locator('button', { hasText: 'It is decoration, all' }).click();
const t2 = await p.evaluate(() => window.__qe.totals());
ok('“…, all 16” over the whole package', t2.e === t1.e - 16 && /Done for 16 places in the package/.test(await live()), await live());
await p.selectOption('#cu-by', 'doc'); await p.waitForTimeout(40); ok('by question: one row per question with its counts', /Reading the tide gauge/.test(await text('.checkup')) && await p.evaluate(() => document.querySelectorAll('.crow').length >= 10)); await axe('checkup by question');
await p.selectOption('#cu-show', 'u'); await p.waitForTimeout(40); ok('updates on their own', await p.evaluate(() => document.querySelectorAll('.crow').length === 1));
await K('Control+s'); ok('Ctrl+S saves, checks everything and never refuses', /Saved\. Everything is checked: \d+ errors in \d+ questions, \d+ warnings\. Saving is never refused/.test(await live()) && /saved \d\d:\d\d/.test(await text('#sb-check')), await live());
await p.fill('#pkg-filter', 'Dunes 2'); ok('the filter of the package panel narrows 208 questions', await p.evaluate(() => document.querySelectorAll('#pkglist button').length) < 12); await p.fill('#pkg-filter', '');
// F8 across the package
await go('items/high-tide.xml'); await K('F8'); ok('F8 in a question without problems goes to the next question that has one', /Nothing left in this question\. Opened /.test(await live()), await live());
// F6
const zones = []; for (let i = 0; i < 5; i++) { await K('F6'); zones.push(await p.evaluate(() => { const a = document.activeElement; return a.closest('nav.pkg') ? 'package' : a.closest('#page') ? 'page' : a.closest('#margin') ? 'margin' : a.closest('aside.props') ? 'properties' : a.closest('.commands') ? 'commands' : '?'; })); }
ok('F6 goes round the parts of the window', new Set(zones).size >= 4 && !zones.includes('?'), zones.join(' → '));
// dark
await p.emulateMedia({ colorScheme: 'dark' }); await go('items/gauge-readings.xml'); await axe('dark: notes'); await shot('dark-notes'); await go('items/high-tide.xml'); await K('F5'); await p.click('#c-RESPONSE-wind'); await K('Control+Enter'); await axe('dark: trying'); await shot('dark-try'); await p.emulateMedia({ colorScheme: 'light' });

const dir = path.join(OUT, 'extra-' + eng); mkdirSync(dir, { recursive: true });
for (const d of ['items/gauge-readings.xml', 'items/tidal-places.xml', 'items/neap-tide.xml', 'items/storm-surge.xml', 'bank/bank-006.xml', 'bank/bank-014.xml']) writeFileSync(path.join(dir, d.replace(/\//g, '_')), await xml(d));
console.log('\n' + eng + (st.fails ? ' ' + st.fails + ' FAILED' : ' all ok') + ' · axe: ' + axed + ' states, ' + bad + ' with violations · body focus ' + st.body + ' · errors ' + JSON.stringify(errs));
await b.close(); process.exit(st.fails || errs.length ? 1 : 0);
