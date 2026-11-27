// Kinds of values, formulas and their errors, an impossible condition, text for some draws, every print setting, the Rules tab, axe.
//   node test-extra.mjs [chromium|webkit]     Output: out/*.xml, out/*.png
import { writeFileSync } from 'node:fs';
import { open, OUT, axeSrc } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, xml, M } = await open(eng);
await p.evaluate(axeSrc());
let axeBad = 0, axeN = 0;
const axe = async name => { axeN++; const r = await p.evaluate(async () => (await window.axe.run(document.getElementById('win'))).violations.map(v => v.impact + ' ' + v.id + ' x' + v.nodes.length + ': ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | '))); if (r.length) { axeBad++; console.log('axe  ' + name + '\n       ' + r.join('\n       ')); } };
const shot = n => p.screenshot({ path: OUT + '/' + n + '-' + eng + '.png' });
const draws = () => p.evaluate(() => window.__qe.M().draws.map((d, i) => window.__qe.draw(i)));
const rep = async (k, n) => { for (let i = 0; i < n; i++) await p.keyboard.press(k); };
const vary = async (blk, at, len) => { await p.focus('#' + blk); await p.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home'); await rep('ArrowRight', at); await rep('Shift+ArrowRight', len); await K('Control+Alt+v'); };
const field = async (id, v) => { await p.fill('#' + id, v); await p.press('#' + id, 'Enter'); };
try {
  await axe('fixed question'); await shot('start');
  await p.click('#cw-HALF'); ok('a condition on an answer before anything varies: refused with the reason', /Nothing varies yet/.test(await live()));
  await vary('b1', 22, 1); await axe('value sentence open'); await shot('value'); await K('Escape'); await vary('b1', 12, 1); await K('Escape');
  await field('q-co-b2', '=a*b');
  // ---- formulas: what is wrong is said in plain words and not written
  await field('q-co-b2', '=a*'); ok('a formula that stops too early is refused, the old one stays', /stops too early/.test(await live()) && await M('function (M) { return M.blocks[2].correct === "=a*b"; }'));
  await field('q-co-b2', '=a*z'); ok('an unknown name is refused', /There is no value called z/.test(await live()));
  await field('q-co-b2', '=a>b'); ok('a formula that gives yes or no is not an answer', /gives a yes or no; an answer box needs a number/.test(await live()));
  await field('q-co-b2', '=a/b'); ok('a division gives decimals: the answer box follows, and it is said', /now takes a number with decimals/.test(await live()) && /identifier="RESPONSE" cardinality="single" base-type="float"/.test(await xml()) && /<qti-equal>\s*<qti-variable identifier="RESPONSE"\/>/.test(await xml()));
  await field('q-co-b2', '=a*b');
  // ---- other kinds of value
  await vary('b1b', 17, 4); await p.selectOption('#s-kd-c', 'oneof'); await field('s-li-c', '0.25; 0.5; 0.75');
  let x = await xml(); ok('one of a list: qti-random over the list', /<qti-set-template-value identifier="c">\s*<qti-random>\s*<qti-multiple>\s*<qti-base-value base-type="float">0.25</.test(x) && (await draws()).every(r => [0.25, 0.5, 0.75].includes(r.c)));
  await p.selectOption('#s-kd-c', 'formula'); await field('s-fx-c', 'a / 4'); ok('worked out from another value: the engine gives a / 4 in every draw', (await draws()).every(r => r.c === r.a / 4) && /<qti-divide>/.test(await xml()));
  await field('s-fx-c', 'MOD(a, 2.5)'); ok('MOD on a number with decimals: refused with the way out', /whole numbers only; use ROUND or TRUNC first/.test(await live()));
  await field('s-fx-c', 'ROUNDTO(a / 3, 1) + MAX(a, b)'); ok('functions and brackets: read, typed and run by the engine', (await draws()).every(r => Math.abs(r.c - (Math.round(r.a / 3 * 10) / 10 + Math.max(r.a, r.b))) < 1e-9), JSON.stringify((await draws())[0]));
  await field('s-nm-c', 'b'); ok('a name that exists is refused (DECL-01)', /DECL-01/.test(await live()));
  await field('s-nm-c', 'price'); ok('renamed: the text and the file follow', /<qti-printed-variable identifier="price" format="%.2f"\/>/.test(await xml()) && /Renamed to price/.test(await live()));
  await p.selectOption('#s-kd-price', 'fixed'); await field('s-fx-price', '1.5'); ok('always the same: a fixed value set by the template', /<qti-set-template-value identifier="price">\s*<qti-base-value base-type="float">1.5</.test(await xml()));
  await p.selectOption('#s-kd-price', 'randfloat'); await field('s-lo-price', '1'); await field('s-hi-price', 'a'); ok('an end may be the name of another value (TPL-02)', /<qti-random-float min="1" max="a"\/>/.test(await xml()) && (await draws()).every(r => r.price >= 1 && r.price <= r.a));
  // ---- every setting of a printed value
  await p.fill('#p-dec', ''); await p.press('#p-dec', 'Enter'); await field('p-fmt', '%.1e'); await p.check('#p-pow'); await field('p-base', '10'); await field('p-idx', '1'); await field('p-del', ', '); await field('p-fld', 'amount'); await field('p-map', ': ');
  ok('XML: format, index, power-form, field, delimiter, mapping-indicator on the printed variable', /<qti-printed-variable identifier="price" format="%.1e" index="1" power-form="true" field="amount" delimiter=", " mapping-indicator=": "\/>/.test(await xml()), ((await xml()).match(/<qti-printed-variable identifier="price"[^>]*>/) || [''])[0]);
  await field('p-fmt', '2 decimals'); ok('a format that is not one is refused', /starts with %/.test(await live()));
  await p.fill('#p-fmt', ''); await p.press('#p-fmt', 'Enter'); await p.fill('#p-idx', ''); await p.press('#p-idx', 'Enter'); await p.fill('#p-fld', ''); await p.press('#p-fld', 'Enter'); await p.uncheck('#p-pow'); await field('p-dec', '2');
  await p.check('#p-mv'); await p.check('#p-pv'); await field('p-def', '2.5');
  ok('XML: math-variable, param-variable and a starting value on the declaration', /<qti-template-declaration identifier="price" cardinality="single" base-type="float" param-variable="true" math-variable="true">\s*<qti-default-value><qti-value>2.5</.test(await xml()));
  await axe('properties of a value'); await shot('props'); await p.click('#showqn'); await axe('QTI names'); await p.click('#showqn');
  writeFileSync(OUT + '/kinds-' + eng + '.xml', await xml());
  // ---- conditions: an impossible one, and a formula
  await p.click('#add-con'); await p.selectOption('#c-op-con0', 'lt'); await field('c-r-con0', '2');
  const d = await draws(); ok('a condition no draw can meet: the engine gives up after 100 tries; warned, with what students then get', d.every(r => r.failed && r.tries === 100) && await p.evaluate(() => window.__qe.problems().some(q => q.rule === 'ADR 0014' && /after 100 tries/.test(q.text))) && /none fits/.test(await p.textContent('#dtable')), JSON.stringify(d[0]));
  await axe('no draw fits'); await shot('impossible'); writeFileSync(OUT + '/impossible-' + eng + '.xml', await xml());
  await K('F8'); ok('F8 goes to the condition', /^c-/.test(await act()), await act());
  await p.selectOption('#c-op-con0', 'formula'); await field('c-f-con0', 'a + b'); ok('a formula that is not a condition is refused with an example', /not yes or no/.test(await live()) && /a \+ b > 0/.test(await live()));
  await field('c-f-con0', 'a + b < 12'); ok('“a + b < 12” as a formula: every draw of the engine obeys it', (await draws()).every(r => !r.failed && r.a + r.b < 12) && /<qti-template-constraint>\s*<qti-lt>\s*<qti-sum>/.test(await xml()), JSON.stringify((await draws()).map(r => [r.a, r.b])));
  ok('my own example (4 and 7) fits it and is still draw 1', (await draws())[0].a === 4 && (await draws())[0].b === 7);
  // ---- text for some draws, “except when”
  await p.focus('#b1b'); await p.keyboard.press('End'); await p.click('#ins-tb'); await T('Tip: halve the rows first.');
  const tb = await p.evaluate(() => window.__qe.S.sel); await p.selectOption('#c-sh-' + tb, 'hide'); await p.selectOption('#c-op-' + tb, 'odd');
  x = await xml(); ok('XML: a template block with show-hide="hide" on its own hidden value', new RegExp('<qti-template-block template-identifier="SHOW_' + tb + '" identifier="' + tb + '" show-hide="hide">\\s*<qti-content-body><p>Tip: halve the rows first.</p>').test(x) && new RegExp('<qti-set-template-value identifier="SHOW_' + tb + '">').test(x));
  ok('“except when a is odd” shows in the draws where a is even (engine)', (await draws()).every(r => (r['SHOW_' + tb] === tb) === (r.a % 2 === 1)) && /shown in this draw/.test(await p.textContent('#o-' + tb)));
  await axe('text for some draws'); await shot('block');
  // ---- start value by formula, the Rules tab, try, undo
  await p.focus('#o-b2'); await field('p-de', '=a'); ok('“Filled in beforehand” by formula: qti-set-default-value', /<qti-set-default-value identifier="RESPONSE">\s*<qti-variable identifier="a"\/>/.test(await xml()));
  await p.click('#view-rules'); await axe('rules tab'); await shot('rules');
  ok('Rules tab: the template rules first, in workbook notation, with a column per draw from the engine', await p.evaluate(() => { const t = document.getElementById('rulesview').textContent; return /Before the question/.test(t) && /RANDBETWEEN\(2, 9\)/.test(t) && /a \+ b < 12/.test(t) && /Correct answer of RESPONSE/.test(t) && /After handing in/.test(t) && document.querySelectorAll('#rulesview thead th').length === 3 + window.__qe.M().draws.length; }));
  await p.click('.views [data-view="xml"]'); await axe('XML view'); writeFileSync(OUT + '/extra-' + eng + '.xml', await xml()); await p.click('.views [data-view="page"]');
  await p.click('#try-btn'); await axe('try it'); ok('Try it: the answer box starts with the value of a (engine default)', (await p.inputValue('#tr-RESPONSE')) === '4'); await p.click('#try-submit'); await axe('try it, handed in'); await shot('try');
  ok('handing in 4 for 28: score 0 of 1 from the session', /Score 0 of 1/.test(await p.textContent('#try-state'))); await p.click('#try-stop');
  await p.click('#dt-pr'); await axe('problems list');
  await p.click('#dt-dr'); await p.click('#vh-a'); await field('p-step', '2'); ok('a step on a random whole number: only even values of a, by the engine', /<qti-random-integer min="2" max="9" step="2"\/>/.test(await xml()) && (await draws()).every(r => r.a % 2 === 0));
  await p.click('#vh-a'); await p.click('#p-delv'); const un = await live();
  ok('“Make a fixed again”: the text gets the number of this draw; formulas that used it become drafts, said in Problems', /a is fixed again: the text has 4/.test(un) && /rows of 4 pencils/.test(await p.textContent('#b1')) && await p.evaluate(() => window.__qe.problems().some(q => /There is no value called a/.test(q.text))), un);
  await K('Control+z'); ok('Ctrl+Z puts the value back', await M('function (M) { return M.vars.some(function (x) { return x.id === "a"; }); }'));
} catch (e) { st.fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await shot('fail-extra'); }
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok', '· axe:', axeN, 'states,', axeBad, 'with violations · errors', JSON.stringify(errs));
await b.close();
process.exit(st.fails || axeBad || errs.length ? 1 : 0);
