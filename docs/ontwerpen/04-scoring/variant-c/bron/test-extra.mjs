// Layers back and forth, the template, areas, kinds that do not fit, every expression of the catalogue, and axe on every state.
//   node test-extra.mjs [chromium|webkit]     Output: out/*.xml, out/*.png
import { writeFileSync } from 'node:fs';
import { open, OUT, axeSrc } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, xml, M } = await open(eng);
await p.evaluate(axeSrc());
let axeBad = 0, axeN = 0;
const axe = async name => { axeN++; const r = await p.evaluate(async () => (await window.axe.run(document.getElementById('win'))).violations.map(v => v.impact + ' ' + v.id + ' x' + v.nodes.length + ': ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | '))); if (r.length) { axeBad++; console.log('axe  ' + name + '\n       ' + r.join('\n       ')); } };
const shot = n => p.screenshot({ path: OUT + '/' + n + '-' + eng + '.png' });
const total = (name, col) => p.evaluate(([r, c]) => document.querySelectorAll('#tot-' + r + ' .c-x')[c].textContent.trim(), [name, col]);
try {
  await axe('start'); await shot('start');
  // ---- the second document: one question called RESPONSE, areas, the template
  await p.click('#dt-1'); let x = await xml();
  ok('one question called RESPONSE with areas: the template map_response_point, SCORE without a default, no MAXSCORE', /<qti-response-processing template="https:\/\/purl.imsglobal.org\/spec\/qti\/v3p0\/rptemplates\/map_response_point.xml"\/>/.test(x) && /<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"\/>/.test(x) && !/MAXSCORE/.test(x) && /<qti-area-map-entry shape="circle" coords="120,90,30" mapped-value="2"\/>/.test(x));
  ok('the sheet still shows what happens: bull’s eye 2, near 1 (the first area that fits wins)', (await total('SCORE', 0)) === '2' && (await total('SCORE', 1)) === '1');
  writeFileSync(OUT + '/template-' + eng + '.xml', x); await axe('areas'); await shot('areas');
  await p.fill('#s-co-RESPONSE-0', 'abc'); await K('Enter'); ok('coordinates: wrong notation refused (COORDS-01)', (await p.getAttribute('#s-co-RESPONSE-0', 'aria-invalid')) === 'true' && /COORDS-01/.test(await live()));
  await p.fill('#s-co-RESPONSE-0', '120,90,30'); await K('Enter');
  await p.fill('#s-pt-RESPONSE', '4'); await K('Enter'); ok('“4 points” scales the rows: 4 and 2', await M('function (M) { var e = M.qs[0].area.entries; return e[0].val === 4 && e[1].val === 2; }'), await live());
  await p.focus('#mode-btn'); ok('the layer button selects the scoring of the item in Properties', await p.locator('#h-tpl').count() === 1);
  await p.selectOption('#h-tpl', 'CC2_map_response'); await p.fill('#h-loc', 'templates/CC2_map_response.xml'); await K('Enter');
  ok('another standard template and a local copy', /template="[^"]*CC2_map_response.xml" template-location="templates\/CC2_map_response.xml"/.test(await xml()));
  writeFileSync(OUT + '/template-cc2-' + eng + '.xml', await xml());
  await p.focus('#mode-btn'); await p.selectOption('#h-tpl', ''); await p.click('#mode-btn'); const tsay = await live();
  ok('template → own rules: written out, said so, the same score', /written out from the template map_response_point/.test(tsay) && /<qti-map-response-point identifier="RESPONSE"\/>/.test(await xml()) && (await total('SCORE', 0)) === '4', tsay);
  writeFileSync(OUT + '/template-own-' + eng + '.xml', await xml());
  await p.click('#mode-btn'); ok('and back: recognised, the template again', /nothing was lost/.test(await live()) && /template="[^"]*map_response_point.xml"/.test(await xml()));

  // ---- first document: own rules, change the points there, go back: taken over
  await p.click('#dt-0'); await p.click('#mode-btn'); await axe('own rules');
  await p.click('#sheet .srow[aria-level="2"] .tok.leaf >> nth=1'); await axe('part selected'); await shot('own');
  ok('Properties of a part: what it says, what it gives, what happens with empty, its fields', /Gives/.test(await p.textContent('#pb-p')) && /When something is empty/.test(await p.textContent('#pb-p')) && await p.locator('#a-base-type').count() === 1);
  await p.fill('#a-value', '2.5'); await K('Enter');
  ok('2.5 points in my own rule: still the standard form', /still the standard form/.test(await p.textContent('#shead')));
  await p.click('#mode-btn'); ok('back to standard: the 2.5 points were taken from my rules', await M('function (M) { return M.mode === "standard" && M.qs[0].n === 2.5; }') && /identifier="MAXSCORE"[^>]*>\s*<qti-default-value><qti-value>3.5</.test(await xml()), await live());
  // ---- own rules that are not standard: going back asks first
  await p.click('#mode-btn'); await p.focus('#sheet .srow[data-row] >> nth=0'); await K('Delete');
  ok('the first line deleted: no longer standard, Ctrl+Z offered', /Line deleted/.test(await live()) && /would lose them: the first line no longer sets SCORE to 0/.test(await p.textContent('#shead')));
  await p.click('#mode-btn'); await axe('confirm going back'); ok('going back asks first', /Going back throws them away/.test(await p.textContent('#scrim')));
  await K('Escape'); ok('Cancel keeps my rules', await M('function (M) { return M.mode === "own" && M.rules.length === 2; }'));
  await K('Control+z'); ok('undo puts the line back', await M('function (M) { return M.rules.length === 3; }'));

  // ---- kinds: what does not fit is said, not written
  await p.focus('#sheet .srow[data-row] >> nth=0'); await K('Insert'); await axe('rule menu'); await K('ArrowDown', 'Enter');
  ok('a new “Set” line after the first one', await M('function (M) { return M.rules[1].k === "set" && M.rules[1].e === null; }'));
  await K('Enter'); await axe('picker'); await shot('picker');
  await T('qti-match'); ok('search on the QTI name finds “is the same as”, switched off with the reason', await p.evaluate(() => { const li = document.querySelector('#pk-list [role="option"]'); return /is the same as/.test(li.textContent) && li.getAttribute('aria-disabled') === 'true' && /gives a yes or no/.test(li.textContent); }));
  await K('Enter'); ok('choosing it is refused: the picker stays', (await act()) === 'pk-in' && /does not fit here/.test(await live()));
  await K('Control+a'); await T('rounded to a whole'); await K('Enter');
  ok('“rounded” gives a whole number and SCORE needs decimals: refused with the reason', (await act()) === 'pk-in' && /gives a whole number/.test(await live()), await live());
  await K('Control+a'); await T('7'); await K('Enter'); await p.selectOption('#a-base-type', 'integer');
  ok('a whole number made by hand in Properties: an error at once (RP-02), and the rule is a draft', await p.evaluate(() => window.__qe.problems().some(q => q.rule === 'RP-02' && /not converted by themselves/.test(q.text))) && /still missing or wrong/.test(await p.textContent('#shead')) && !/<qti-base-value base-type="integer">7/.test(await xml()));
  await K('F8'); ok('F8 goes to the part with the problem', /^t-r\d+-/.test(await act()), await act());
  await p.keyboard.press('Shift+F10'); await axe('part menu'); await K('Escape');
  await K('Enter'); await T('as a number with'); await K('Enter'); await K('Enter'); await T('rounded to a whole'); await K('Enter'); await K('Enter'); await T('answer to question 2'); await K('Enter');
  ok('inside “as a number with decimals” a rounded value does fit; written when complete', /<qti-integer-to-float>\s*<qti-round>\s*<qti-variable identifier="RESPONSE_2"\/>/.test(await xml()) && !/still missing/.test(await p.textContent('#shead')), await live());
  await K('ArrowLeft'); await K('Shift+Enter'); await T('highest of'); await K('Enter'); await K('+');
  ok('Shift+Enter puts a part inside “the highest of”, + adds a part to it', await M('function (M) { var e = M.rules[1].e.ops[0].ops[0]; return e.q === "qti-max" && e.ops.length === 2 && e.ops[0].q === "qti-variable" && e.ops[1] === null; }'), await live());
  await K('Delete'); ok('Delete on the empty extra part takes it away again', await M('function (M) { return M.rules[1].e.ops[0].ops[0].ops.length === 1; }'), await live());
  // else-if, else, stop, group, include, fold
  await p.click('#add-rule'); await K('Enter'); await K('Enter'); await T('question 1 is'); await K('Enter'); await K('Escape');
  await p.keyboard.press('Shift+F10'); await K('ArrowDown', 'ArrowDown', 'Enter'); ok('“Otherwise” added', await M('function (M) { var c = M.rules[M.rules.length - 1]; return c.branches.length === 2 && c.branches[1].t === "else"; }'), await live());
  await K('Insert', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter'); ok('“Stop” inside the Otherwise', await M('function (M) { var c = M.rules[M.rules.length - 1]; return c.branches[1].rules[0].k === "exit"; }'));
  await K('ArrowUp'); await p.keyboard.press('Shift+F10'); await K('ArrowDown', 'Enter'); await K('Enter'); await T('is empty'); await K('Enter'); await K('Enter'); await T('answer to question 2'); await K('Enter');
  ok('“Otherwise, if … is empty” stands before the Otherwise', await M('function (M) { var c = M.rules[M.rules.length - 1]; return c.branches.map(function (b) { return b.t; }).join() === "if,elif,else" && c.branches[1].e.q === "qti-is-null" && c.branches[1].e.ops[0].q === "qti-variable"; }'), await live());
  await p.click('#add-rule'); await K('End', 'ArrowUp', 'Enter'); await p.click('#add-rule'); await K('End', 'Enter'); await T('rules/bonus.xml'); await K('Enter');
  x = await xml(); ok('XML: else-if, else with exit, a fragment and an include', /<qti-response-else-if>\s*<qti-is-null>/.test(x) && /<qti-response-else>\s*<qti-exit-response\/>/.test(x) && /<qti-response-processing-fragment>/.test(x) && /<xi:include xmlns:xi="http:\/\/www.w3.org\/2001\/XInclude" href="rules\/bonus.xml"\/>/.test(x), '');
  await axe('long rules'); await shot('long');
  const ifRow = await p.evaluate(() => [...document.querySelectorAll('#sheet .srow[aria-expanded]')][0].id); await p.focus('#' + ifRow); const n0 = await p.locator('#sheet .srow[data-row]').count(); await K('ArrowLeft');
  ok('arrow left folds an “If” with what is under it; it is said', (await p.locator('#sheet .srow[data-row]').count()) < n0 && (await p.getAttribute('#' + ifRow, 'aria-expanded')) === 'false' && /Folded/.test(await live())); await K('ArrowRight');
  writeFileSync(OUT + '/long-' + eng + '.xml', x);

  // ---- outcomes: every attribute; the names that QTI keeps
  await p.click('#add-outcome'); await K('Control+a'); await T('duration'); await K('Enter'); ok('a name QTI keeps for itself is refused', /keeps for itself/.test(await live()));
  await K('Control+a'); await T('RESPONSE_1'); await K('Enter'); ok('a name that exists is refused (DECL-01)', /DECL-01/.test(await live()));
  await K('Control+a'); await T('PASSED'); await K('Enter'); ok('PASSED must be yes or no (OUT-01)', await p.evaluate(() => window.__qe.problems().some(q => q.rule === 'OUT-01')));
  await p.selectOption('#p-PASSED-bt', 'boolean'); await p.fill('#p-PASSED-in', 'passed or not'); await K('Enter'); await p.fill('#p-PASSED-li', 'https://example.org/passed'); await K('Enter'); await p.check('#p-PASSED-v-scorer'); await p.check('#p-PASSED-v-author'); await p.fill('#p-PASSED-def', 'false'); await K('Enter'); await p.fill('#p-PASSED-di', 'not yet'); await K('Enter');
  await p.click('#add-outcome'); await K('Control+a'); await T('ESSAY'); await K('Enter'); await p.selectOption('#p-ESSAY-ex', 'human'); await p.fill('#p-ESSAY-nmax', '5'); await K('Enter'); await p.fill('#p-ESSAY-nmin', '1'); await K('Enter'); await p.fill('#p-ESSAY-ma', '9'); await K('Enter');
  ok('pass mark outside the range: error (OUTCOME-01)', await p.evaluate(() => window.__qe.problems().some(q => q.rule === 'OUTCOME-01'))); await p.fill('#p-ESSAY-ma', '3'); await K('Enter'); await p.fill('#p-ESSAY-vr', 'RESPONSE_2'); await K('Enter');
  await p.click('#add-template'); await K('Control+a'); await T('PRICE'); await K('Enter'); await p.selectOption('#p-PRICE-bt', 'integer'); await p.check('#p-PRICE-mv'); await p.check('#p-PRICE-pv');
  await p.click('#add-context'); await K('Control+a'); await T('SCHOOL'); await K('Enter'); await p.selectOption('#p-SCHOOL-card', 'record'); await p.click('#p-SCHOOL-fa'); await K('Control+a'); await T('level'); await K('Tab'); await p.selectOption('#p-SCHOOL-fb0', 'integer'); await p.fill('#p-SCHOOL-fv0', '3'); await K('Enter');
  x = await xml();
  ok('XML: outcome attributes, external scoring, template and context declarations, a record value', /<qti-outcome-declaration identifier="PASSED" cardinality="single" base-type="boolean" view="scorer author" interpretation="passed or not" long-interpretation="https:\/\/example.org\/passed">\s*<qti-default-value interpretation="not yet"><qti-value>false<\/qti-value>/.test(x) && /identifier="ESSAY"[^>]*normal-maximum="5" normal-minimum="1" mastery-value="3" external-scored="human" variable-identifier-ref="RESPONSE_2"/.test(x) && /<qti-template-declaration identifier="PRICE" cardinality="single" base-type="integer" param-variable="true" math-variable="true"\/>/.test(x) && /<qti-context-declaration identifier="SCHOOL" cardinality="record">\s*<qti-default-value><qti-value field-identifier="level" base-type="integer">3<\/qti-value>/.test(x), (x.match(/<qti-outcome-declaration identifier="PASSED"[^\n]*/) || [''])[0]);
  writeFileSync(OUT + '/variables-' + eng + '.xml', x); await axe('variables'); await shot('variables');
  await p.click('#showqn'); await axe('QTI names');
  await p.click('.views [data-view="xml"]'); await axe('XML view'); await p.click('.views [data-view="page"]'); await axe('page view'); await p.click('#door-RESPONSE_1'); ok('the door “Scoring…” on the page opens the sheet', await p.evaluate(() => !document.getElementById('sheetview').hidden));

  // ---- every expression of the catalogue: sentence, kind, value, XML
  const all = await p.evaluate(() => {
    const M = window.__qe.M(), cat = window.__qe.catalog, leaf = (s) => { const c = s.c || ['single'], b = !s.b ? 'integer' : s.b.indexOf('float') >= 0 ? 'float' : s.b[0], v = { boolean: 'true', string: 'abc', point: '1 1', duration: '5', identifier: 'A' }[b] || '2', one = vBase(b, v); return c.indexOf('single') >= 0 ? one : c[0] === 'record' ? vVar('QTI_CONTEXT') : X(c[0] === 'ordered' ? 'qti-ordered' : 'qti-multiple', {}, [one, vBase(b, v)]); };
    const made = cat.filter(e => e.g !== 'F' && e.g !== 'G').map(e => { const n = newExpr(e.q); n.ops = n.ops.map((o, i) => leaf(slotOf(n, i))); e.at.forEach(a => { if (a.req && n.at[a.k] == null) n.at[a.k] = a.t === 'var' ? 'SCORE' : a.t === 'resp' ? 'RESPONSE_1' : a.k === 'max' ? '3' : a.k === 'pattern' ? 'a.c' : a.k === 'field-identifier' ? 'testIdentifier' : a.d || '1'; }); if (e.q === 'qti-base-value') n.at = { 'base-type': 'integer', value: '1' }; return n; });
    M.rules = [{ k: 'set', uid: 'r9001', id: 'SCORE', e: vBase('float', 0) }].concat(made.map((n, i) => ({ k: 'cond', uid: 'c' + i, branches: [{ t: 'if', uid: 'cb' + i, e: X('qti-is-null', {}, [n]), rules: [{ k: 'exit', uid: 'cx' + i }] }] })));
    const env = env0(); env.vars = { SCORE: val('single', 'float', 1), RESPONSE_1: val('single', 'identifier', 'KMH') }; env.defaults = {};
    return { n: made.length, probs: made.map(n => checkExpr(n, null, env).filter(q => !q.warn && q.rule !== 'RPT-01').map(q => n.q + ': ' + q.text)).flat(), says: made.map(n => say(n, env)), types: made.filter(n => !typeOf(n, env)).map(n => n.q), crashed: made.filter(n => { try { ev(n, env); return false; } catch (err) { return true; } }).map(n => n.q), total: cat.length };
  });
  ok('the catalogue has all 64 expressions; 55 can be made in an item', all.total === 64 && all.n === 55, all.total + ' / ' + all.n);
  ok('each one type-checks with operands of the right kind', all.probs.length === 0, all.probs.slice(0, 3).join(' | '));
  ok('each one has a sentence, a kind and can be run', all.says.every(s => s && !/\{/.test(s)) && all.types.length === 0 && all.crashed.length === 0, all.types.concat(all.crashed).join());
  writeFileSync(OUT + '/all-expressions-' + eng + '.xml', await xml());
  console.log('  for example: ' + all.says.slice(14, 20).join(' · '));
} catch (e) { st.fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await shot('fail-extra'); }
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok', '· axe:', axeN, 'states,', axeBad, 'with violations · errors', JSON.stringify(errs));
await b.close();
process.exit(st.fails || axeBad || errs.length ? 1 : 0);
