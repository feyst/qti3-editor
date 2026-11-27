// The template that is written out, show/hide, kinds, new situations, the feedback list, problems, own rules, and axe on every state.
//   node test-extra.mjs [chromium|webkit]     Output: out/*.xml, out/*.png
import { writeFileSync } from 'node:fs';
import { open, OUT, axeSrc } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, xml, M } = await open(eng);
await p.evaluate(axeSrc());
let axeBad = 0, axeN = 0;
const axe = async name => { axeN++; const r = await p.evaluate(async () => (await window.axe.run(document.getElementById('win'))).violations.map(v => v.impact + ' ' + v.id + ' x' + v.nodes.length + ': ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | '))); if (r.length) { axeBad++; console.log('axe  ' + name + '\n       ' + r.join('\n       ')); } };
const shot = n => p.screenshot({ path: OUT + '/' + n + '-' + eng + '.png' });
const seen = steps => p.evaluate(s => window.__qe.seen(s).join(' | '), steps);
const last = f => M('function (M, S, f) { var x = M.fbs[M.fbs.length - 1]; return (' + f + ')(x); }');
try {
  await axe('start');
  // ---- one question called RESPONSE: the template, written out when feedback comes (ADR 0014)
  await p.click('#dt-2'); ok('one question called RESPONSE: the template', /template="[^"]*match_correct.xml"/.test(await xml()) && /Written as the template/.test(await p.evaluate(() => document.getElementById('rulesview').textContent)));
  writeFileSync(OUT + '/template-' + eng + '.xml', await xml());
  await p.click('#ins-fb'); await axe('insert menu'); await shot('menu'); await K('Enter'); const tm = await live();
  ok('the first feedback: the template is written out as the same rules, and it is said', /used the template match_correct/.test(tm) && /score does not change/.test(tm) && !/template=/.test(await xml()) && /<qti-match>/.test(await xml()), tm);
  await T('Right.'); writeFileSync(OUT + '/template-out-' + eng + '.xml', await xml());
  await K('Escape'); await K('Control+z'); ok('Ctrl+Z takes the feedback away again, and the template is back', /template="[^"]*match_correct.xml"/.test(await xml()) && await M('function (M) { return M.fbs.length === 0; }'), await act());

  // ---- first document: kinds, show and hide, the sentence
  await p.click('#dt-0'); await p.focus('#b2'); await K('Control+Alt+f'); await K('ArrowDown', 'Enter'); await T('Read the question again.'); await K('Escape'); await axe('feedback block selected'); await shot('block');
  const fid = await p.evaluate(() => window.__qe.S.sel);
  await p.selectOption('#w-sh-' + fid, 'hide'); ok('“unless”: shown all the time except when right', /Shown all the time/.test(await live()) && /show-hide="hide"/.test(await xml()) && (await seen([])) === 'Read the question again.' && (await seen([{ ans: { RESPONSE_1: 'KMH' } }])) === '');
  await p.selectOption('#w-is-' + fid, 'none'); ok('“is not given”: its own mark and rule', /identifier="RESPONSE_1_EMPTY"/.test(await xml()) && /<qti-response-if>\s*<qti-is-null>\s*<qti-variable identifier="RESPONSE_1"\/>/.test(await xml()));
  await p.selectOption('#w-is-' + fid, 'c:KM'); ok('“is km”: the outcome with the chosen answer', /outcome-identifier="FEEDBACK_RESPONSE_1" identifier="KM" show-hide="hide"/.test(await xml()));
  await p.selectOption('#w-sh-' + fid, 'show'); await p.selectOption('#w-ki-' + fid, 'inline');
  ok('as part of the line: inline feedback in the paragraph of the question, and the limits are said', /<qti-feedback-inline outcome-identifier="FEEDBACK_RESPONSE_1" identifier="KM">Read the question again.<\/qti-feedback-inline>/.test(await xml()) && /no paragraphs/.test(await live()), await live());
  await p.selectOption('#p-ki', 'modal'); await p.fill('#p-ti', 'Try again'); await K('Enter');
  ok('as a message, with a title (Properties): written with show-hide and title', /<qti-modal-feedback outcome-identifier="FEEDBACK_RESPONSE_1" identifier="KM" show-hide="show" title="Try again">/.test(await xml()));
  ok('Properties: the outcome and the value are shown, not typed', await p.evaluate(() => /FEEDBACK_RESPONSE_1/.test(document.getElementById('pb-p').textContent) && !document.querySelector('#pb-p input[id*="ident"]')));
  await p.click('#showqn'); await axe('properties with QTI names'); await p.click('#showqn');
  writeFileSync(OUT + '/kinds-' + eng + '.xml', await xml());

  // ---- a new situation in plain words; nothing in the file until feedback is put in it
  const x0 = await xml(); await p.click('#sit-new'); await axe('new situation'); await shot('situation');
  await p.selectOption('#ns-su', 'score'); await p.selectOption('#ns-is', 'lt'); await p.fill('#ns-n', '1'); await p.click('#dlg-ok');
  ok('new situation “Score less than 1”: shown, file unchanged', /Showing as: Score less than 1/.test(await p.textContent('#banner')) && (await xml()) === x0, await live());
  await axe('student situation'); await shot('student');
  await K('Control+Alt+f'); await K('ArrowDown', 'Enter'); await T('Nothing right yet: ask for help.');
  ok('feedback inserted there belongs to it', await last('function (x) { return x.cond.k === "score" && x.cond.op === "lt" && x.cond.n === 1; }') && /identifier="SCORE_BELOW_1"/.test(await xml()) && /<qti-lt>/.test(await xml()));
  ok('you can keep typing in a student situation; the hidden ones are one line each', await p.evaluate(() => document.querySelectorAll('#page .hiddenline').length >= 1 && !document.querySelector('#page .otab')));
  await p.click('#showall'); ok('Show everything: back to Author', /shows everything again/.test(await live()));

  // ---- the list of all feedback, problems, F8
  await p.click('#dt-fb'); await axe('feedback list'); await shot('list');
  ok('the list: every feedback with when, how, text and where it is seen', await p.evaluate(() => { const r = [...document.querySelectorAll('#fblist tbody tr')]; return r.length === window.__qe.M().fbs.length && r.some(t => /Score less than 1/.test(t.lastElementChild.textContent)); }));
  await p.click('#fblist tbody tr:last-child button'); ok('a row jumps to the feedback on the page', /^fbt-/.test(await act()));
  await K('Control+a'); await p.keyboard.press('Delete'); ok('empty feedback: a warning (AUTH-08)', await p.evaluate(() => window.__qe.problems().some(q => q.rule === 'AUTH-08')));
  await K('Escape', 'F8'); ok('F8 goes to it', /^fbt-/.test(await act()) && /is empty/.test(await live())); await T('Ask for help.');
  await K('Escape'); await K('Delete'); ok('Delete on a feedback removes it with its rule; said', /deleted, with its rule/.test(await live()) && !/SCORE_BELOW_1/.test(await xml())); await K('Control+z'); ok('Ctrl+Z puts it back', /SCORE_BELOW_1/.test(await xml()));
  // adaptive without anything that finishes it
  await p.focus('#b1'); await p.evaluate(() => { window.__qe.S.sel = null; }); await p.click('#sit-author'); await p.focus('#sit-author');
  await p.evaluate(() => { const S = window.__qe.S; S.sel = null; }); await p.click('#dt-0');
  await p.check('#p-ad'); ok('adaptive ticked without a hint button: ADAPT-01 warns that nothing finishes the item', await p.evaluate(() => window.__qe.problems().some(q => q.rule === 'ADAPT-01')) && /needs your own rules/.test(await p.textContent('#pb-p')), await live());
  await p.uncheck('#p-ad');

  // ---- own rules
  await p.click('#dt-1'); await p.focus('#b2'); await p.click('#ins-fb'); await K('ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  ok('a hint button is refused with own rules, with the reason', /needs rules of your own/.test(await live()) && await M('function (M) { return !M.adaptive; }'));
  await p.focus('#b2'); await K('Control+Alt+f'); await K('Enter'); const os = await live(); await T('Good.');
  ok('feedback “when right” in own rules: the rule is added at the end of my rules, and it is said', /was added at the end of your own rules/.test(os) && await M('function (M) { return M.own.length === 5; }'), os);
  await p.click('#view-rules'); await axe('rules tab'); await shot('rules');
  ok('Rules tab: the rule with the feedback that uses it, as a link', await p.evaluate(() => /Add the mark RESPONSE_1_RIGHT to FEEDBACK/.test(document.getElementById('rulesview').textContent) && !!document.querySelector('#rulesview [data-gofb]')));
  await p.click('#add-fbrule'); await axe('feedback rule dialog'); await T('2 fast'); await p.uncheck('#fr-blk'); await p.click('#dlg-ok');
  ok('a rule without a block: the name becomes a valid identifier, and the Rules tab says no feedback uses it', /<qti-base-value base-type="identifier">FB_2_FAST</.test(await xml()) && /no feedback uses this mark yet/.test(await p.textContent('#rulesview')), await live());
  await p.click('#rulesview [data-gofb]'); ok('the link in the Rules tab jumps to the feedback on the page', /^fbt-/.test(await act()));
  const f2 = await p.evaluate(() => window.__qe.S.sel); await p.selectOption('#w-su-' + f2, 'rules');
  ok('“the rules mark”: a list of my marks by their names', /“2 fast”/.test(await p.textContent('#w-mk-' + f2)) && /outcome-identifier="FEEDBACK" identifier="FB_2_FAST"/.test(await xml()), await live());
  ok('the situation bar says it cannot make up answers for a mark of my own rules', await p.evaluate(() => window.__qe.situations().some(s => s.unknown)));
  writeFileSync(OUT + '/own-extra-' + eng + '.xml', await xml());
  await p.click('.views [data-view="xml"]'); await axe('XML view'); await p.click('.views [data-view="page"]');
  await p.click('#try-btn'); await axe('try it'); await p.click('#tr-RESPONSE_1-KMH'); await p.click('#try-submit'); await axe('try it, handed in'); await shot('try');
  ok('Try it, not adaptive: one attempt, then finished', /the item is finished/.test(await p.textContent('#try-state')) && await p.evaluate(() => document.getElementById('try-submit').disabled));
} catch (e) { st.fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await shot('fail-extra'); }
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok', '· axe:', axeN, 'states,', axeBad, 'with violations · errors', JSON.stringify(errs));
await b.close();
process.exit(st.fails || axeBad || errs.length ? 1 : 0);
