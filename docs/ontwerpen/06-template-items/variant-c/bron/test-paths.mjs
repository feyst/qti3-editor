// The six paths of the brief, keyboard only (no mouse, no programmatic focus). Every draw and score is the engine's.
//   node test-paths.mjs [chromium|webkit]     Output: out/*.xml
import { writeFileSync } from 'node:fs';
import { open, OUT } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, tabTo, xml, M } = await open(eng);
const id = re => new Function('return ' + re + '.test(document.activeElement.id)');
const done = () => p.evaluate(() => [...document.querySelectorAll('#path li.done')].map(l => l.dataset.s).join(','));
const draws = () => p.evaluate(() => window.__qe.M().draws.map((d, i) => window.__qe.draw(i)));
const rep = async (k, n) => { for (let i = 0; i < n; i++) await p.keyboard.press(k); };
// select `len` characters that start `at` characters into the paragraph that has the focus
const selectAt = async (at, len) => { await p.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home'); await rep('ArrowRight', at); await rep('Shift+ArrowRight', len); };
try {
  ok('one role=status', await p.evaluate(() => document.querySelectorAll('[role="status"]').length) === 1);
  ok('starts in the text; the engine of packages/qti-model is on the page', (await act()) === 'b1' && await p.evaluate(() => typeof QtiRp.runTemplateProcessing === 'function' && typeof QtiRp.createItemSession === 'function'));
  ok('a fixed question: no template rules in the file', !/qti-template/.test(await xml()));

  // ---- 1 two numbers from 2 to 9, the answer as a formula
  await selectAt(22, 1); await K('Control+Alt+v'); const m1 = await live();
  ok('the selected 4 became the value a, a random whole number from 2 to 9; focus on its start', (await act()) === 's-lo-a' && /“4” is now the value a: a random whole number from 2 to 9/.test(m1) && /Draw 1 is your own example, locked/.test(m1), m1);
  await K('Escape'); ok('Esc closes the sentence; focus on the value in the text', /^pv-/.test(await act()) && /Value a: 4 in this draw/.test(await p.evaluate(() => document.activeElement.getAttribute('aria-label'))));
  await K('Shift+Tab'); await selectAt(12, 1); await K('Control+Alt+v'); await K('Escape');
  ok('the 7 became b; the page still shows my own example, 7 rows of 4', await M('function (M) { return M.vars.map(function (x) { return x.id + x.lo + x.hi; }).join() === "a29,b29"; }') && /A box holds 7 rows of 4 pencils\./.test((await p.textContent('#b1')).replace(/\s+/g, ' ')), await p.textContent('#b1'));
  await tabTo(id('/^q-co-b2$/')); ok('a fixed correct answer in a varying question: warned', await p.evaluate(() => window.__qe.problems().some(q => /in every draw, while the numbers in the text change/.test(q.text))));
  await K('Control+a'); await T('=a*b'); await K('Enter'); const m2 = await live();
  ok('“=a*b”: the correct answer follows the draw, 28 in my example', /follows the draw: a \* b/.test(m2) && /→ 28 in this draw/.test(await p.textContent('#now-b2')), m2);
  let x = await xml();
  ok('XML: two template declarations, two random integers 2–9, and the correct answer as a product', /<qti-template-declaration identifier="a" cardinality="single" base-type="integer"\/>/.test(x) && (x.match(/<qti-random-integer min="2" max="9"\/>/g) || []).length === 2 && /<qti-set-correct-response identifier="RESPONSE">\s*<qti-product>\s*<qti-variable identifier="a"\/>\s*<qti-variable identifier="b"\/>\s*<\/qti-product>/.test(x) && /<qti-printed-variable identifier="b"\/> rows of <qti-printed-variable identifier="a"\/>/.test(x) && !/<qti-correct-response>/.test(x.split('RESPONSE_2')[0]));
  let d = await draws();
  ok('five draws from the engine: every value 2–9 and every correct answer a × b', d.length === 5 && d.every(r => r.a >= 2 && r.a <= 9 && r.b >= 2 && r.b <= 9 && r['correct:RESPONSE'] === r.a * r.b) && d[0].a === 4 && d[0].b === 7, JSON.stringify(d.map(r => [r.a, r.b, r['correct:RESPONSE']])));
  writeFileSync(OUT + '/product-' + eng + '.xml', x);
  console.log('  paths: ' + await done());

  // ---- 2 only draws where a is not b
  await tabTo(id('/^add-con$/')); await K('Enter'); const m3 = await live();
  ok('“Only draws where a is not equal to b”: one sentence, focus on its first field', (await act()) === 'c-l-con0' && /Only draws where a is not equal to b/.test(m3) && /at most 100 times/.test(m3), m3);
  x = await xml(); ok('XML: a template constraint after the values', /<\/qti-set-template-value>\s*<qti-template-constraint>\s*<qti-not>\s*<qti-match>\s*<qti-variable identifier="a"\/>\s*<qti-variable identifier="b"\/>/.test(x));
  const many = await p.evaluate(() => { const root = QtiRp.parseItem(window.__qe.xml()).root; let same = 0, retried = 0; for (let s = 1; s <= 300; s++) { const r = QtiRp.runTemplateProcessing(root, { random: QtiRp.seededRandom(s) }); if (r.templateValues.a.value === r.templateValues.b.value) same++; if (r.attempts > 1) retried++; } return { same, retried }; });
  ok('300 draws by the engine: never a = b, and some needed a second try', many.same === 0 && many.retried > 0, JSON.stringify(many));
  ok('my own example still fits and is still draw 1', (await draws())[0].a === 4 && (await draws())[0].b === 7);
  console.log('  paths: ' + await done());

  // ---- 3 a value printed with 2 decimals
  await tabTo(id('/^b1b$/'), true); await selectAt(17, 4); await K('Control+Alt+v');
  ok('0.35 became c, a random number with decimals from 0 to 1, shown with 2 decimals as typed', await M('function (M) { var c = M.vars[2], pv = M.pvs[Object.keys(M.pvs)[2]]; return c.id === "c" && c.kind === "randfloat" && String(c.lo) === "0" && String(c.hi) === "1" && pv.dec === "2"; }'), await live());
  await K('Control+a'); await T('0.2'); await K('Tab'); await K('Control+a'); await T('0.9'); await K('Enter');
  ok('the page prints it with exactly two decimals', /^One pencil costs 0\.\d\d euro\.$/.test((await p.textContent('#b1b')).trim()), await p.textContent('#b1b'));
  x = await xml(); ok('XML: a random float and a printed variable with format %.2f', /<qti-random-float min="0.2" max="0.9"\/>/.test(x) && /costs <qti-printed-variable identifier="c" format="%.2f"\/> euro/.test(x) && /identifier="c" cardinality="single" base-type="float"/.test(x));
  console.log('  paths: ' + await done());

  // ---- 4 an answer that shows only when a is even
  await K('Escape'); await tabTo(id('/^cw-HALF$/')); await K('Enter'); const m4 = await live();
  ok('“Only in some draws…”: a sentence under the answer, default “only when a is even”', (await act()) === 'c-l-HALF' && /shows only when a is even/.test(m4), m4);
  x = await xml();
  ok('XML: a hidden name-value per answer, set by a template condition, and template-identifier on the choice', /<qti-template-declaration identifier="SHOW_HALF" cardinality="single" base-type="identifier"\/>/.test(x) && /<qti-template-if>\s*<qti-match>\s*<qti-integer-modulus>\s*<qti-variable identifier="a"\/>\s*<qti-base-value base-type="integer">2<\/qti-base-value>\s*<\/qti-integer-modulus>\s*<qti-base-value base-type="integer">0<\/qti-base-value>\s*<\/qti-match>\s*<qti-set-template-value identifier="SHOW_HALF">\s*<qti-base-value base-type="identifier">HALF</.test(x) && /<qti-simple-choice identifier="HALF" template-identifier="SHOW_HALF" show-hide="show">/.test(x));
  d = await draws(); ok('per draw (engine): the answer is there exactly when a is even', d.every(r => (r.SHOW_HALF === 'HALF') === (r.a % 2 === 0)) && d.some(r => r.a % 2 === 1), JSON.stringify(d.map(r => [r.a, r.SHOW_HALF])));
  ok('draw 1 has a = 4: the answer shows on the page and the table says so', !/not in this draw/.test(await p.textContent('#cr-HALF')) && /“By halving the rows and doubling”/.test(await p.textContent('#dr-0')));
  writeFileSync(OUT + '/full-' + eng + '.xml', x);
  console.log('  paths: ' + await done());

  // ---- 5 five draws, keep one, draw again
  await tabTo(id('/^dr-0$/')); await K('ArrowDown', 'ArrowDown'); const m5 = await live();
  ok('arrow down twice: draw 3 is on the page, and its values are said', (await act()) === 'dr-2' && /^Draw 3: a = \d, b = \d, c = [\d.]+, correct answer \d+\.$/.test(m5) && /This is draw 3 of 5/.test(await p.textContent('#banner')), m5);
  const before = await draws(); await K('Space'); ok('Space keeps draw 3', await M('function (M) { return M.draws[2].locked; }') && /is kept/.test(await live()));
  await K('F9'); const after = await draws(), m6 = await live();
  ok('F9 draws again: draws 1 (my example) and 3 are the same, the others are new; focus stays', JSON.stringify(after[0]) === JSON.stringify(before[0]) && JSON.stringify(after[2]) === JSON.stringify(before[2]) && JSON.stringify(after[1]) !== JSON.stringify(before[1]) && (await act()) === 'dr-2' && /3 new draws, 2 kept/.test(m6), m6);
  console.log('  paths: ' + await done());

  // ---- 6 try a draw and see the score
  const me = after[2]; await K('Control+Shift+F2'); ok('Try it on draw 3: focus in the answer box, the text has its numbers', (await act()) === 'tr-RESPONSE' && new RegExp('A box holds ' + me.b + ' rows of ' + me.a + ' pencils').test(await p.textContent('#page')));
  ok('the conditional answer is there only if a is even in this draw', (await p.locator('#tr-RESPONSE_2-HALF').count() === 1) === (me.a % 2 === 0));
  await T(String(me.a * me.b)); await K('Enter'); const m7 = await live();
  ok('the right product: score 1 of 1 from the item session of the engine; finished', new RegExp('Score 1 of 1: the correct answer in this draw is ' + me.a * me.b).test(m7) && /finished/.test(m7) && (await act()) === 'try-again', m7);
  await K('Enter'); await T(String(me.a * me.b + 1)); await K('Enter'); ok('start again with the same values, one more: score 0', /Score 0 of 1/.test(await live()) && new RegExp(me.b + ' rows of ' + me.a).test(await p.textContent('#page')));
  await K('Escape'); ok('Esc: back to editing', (await act()) === 'try-btn');
  ok('all six paths ticked', (await done()) === 'p1,p2,p3,p4,p5,p6', await done());
} catch (e) { st.fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await p.screenshot({ path: OUT + '/fail-' + eng + '.png' }); }
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok', '· keys', st.keys, '· body focus', st.body, '· errors', JSON.stringify(errs));
await b.close();
process.exit(st.fails || st.body || errs.length ? 1 : 0);
