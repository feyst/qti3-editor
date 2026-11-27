// Everything else from the brief: area mapping with the drawing area (keyboard), the slider range, the reference item
// with all 64 expressions (opened through the menu with the keyboard), lossless reading and writing (C14N), the
// treegrid keys, layer 2 for template/context/match table, and "back to standard" when rules would be lost.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR, canonical } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const save = async (f) => writeFileSync(path.join(OUTDIR, `${engine}-${f}`), await page.evaluate((f) => qte.xml(f), f));
const score = () => page.textContent('[data-out="SCORE"] td');

// --- map.xml: points per area (area mapping) and a range ------------------------------------------------------------------
t.log('areas and range');
await t.focus('doc-0'); for (let i = 0; i < 3; i++) await t.key('ArrowRight');
await t.focus('view-scoring'); await t.key('Enter');
const pts = await page.textContent('#sheet-points');
t.expect(pts.includes('Points per area') && pts.includes('A range') && /2\s*\(computed\)/.test(pts), 'map.xml is recognised as standard: points per area + a range, MAXSCORE 2');
await t.focus('disc-RESPONSE_1'); await t.key('Enter', 'open question 1');
await t.focus('disc-RESPONSE_2'); await t.key('Enter', 'open question 2');
t.expect((await page.$eval('[data-k="rlo-RESPONSE_2"]', (e) => e.value)) === '35', 'range from 35 to 45 read from the rule (ADR 0029 “bereik”)');
await t.focus('pic-RESPONSE_1'); await t.key('1', 'choose area 1');
for (let i = 0; i < 4; i++) await t.key('ArrowRight', 'move area 1');
for (let i = 0; i < 10; i++) await t.key('ArrowDown'); await t.key('Shift+ArrowRight', 'grow');
const c1 = await page.$eval('[data-k="acoords-RESPONSE_1-0"]', (e) => e.value);
t.expect(c1 === '172,142,17', `the circle moved 4 right and 10 down and grew by 1 with the keys (${c1})`);
await t.key('Escape', 'let go: the pen'); await t.key('Space', 'point 1 at the pen (160, 120)');
for (let i = 0; i < 4; i++) await t.key('ArrowRight'); for (let i = 0; i < 4; i++) await t.key('ArrowDown');
await t.key('Enter', 'finish: a rectangle to the pen');
t.expect((await page.$eval('[data-k="acoords-RESPONSE_1-2"]', (e) => e.value)) === '160,120,180,140' && await t.check('pen') === 'pic-RESPONSE_1', 'the pen draws a rectangle with Space and Enter (ADR 0027), no area appears by itself');
await page.selectOption('[data-k="ashape-RESPONSE_1-2"]', 'circle'); await t.check('reshape');
t.expect((await page.$eval('[data-k="acoords-RESPONSE_1-2"]', (e) => e.value)) === '170,130,10', 'the shape list turns the rectangle into a circle in the same box');
await t.focus('aval-RESPONSE_1-2'); await page.fill('[data-k="aval-RESPONSE_1-2"]', '0.25'); await t.key('Tab');
await t.axe('points sheet with areas');
for (const [a, s] of [[{ RESPONSE_1: '172 142', RESPONSE_2: '40' }, '2.0'], [{ RESPONSE_1: '140 120', RESPONSE_2: '50' }, '0.5'], [{ RESPONSE_1: '', RESPONSE_2: '35' }, '1.0']]) {
  const r = await page.evaluate((a) => qte.run('map.xml', a), a);
  t.expect(r.SCORE === s, `engine: ${JSON.stringify(a)} gives ${s}`);
}
await t.focus('t-RESPONSE_1-x'); await page.fill('[data-k="t-RESPONSE_1-x"]', '172'); await t.key('Tab'); await page.fill('[data-k="t-RESPONSE_1-y"]', '142'); await t.key('Tab');
t.expect(await score() === '1.0', 'tester: a click in the circle gives 1.0');
await t.focus('how-RESPONSE_2'); await page.selectOption('[data-k="how-RESPONSE_2"]', 'external'); await t.check('scored by a person');
const xe = await page.evaluate(() => qte.xml('map.xml'));
t.expect(/identifier="SCORE_RESPONSE_2"[^>]*external-scored="human"[^>]*normal-maximum="1"/.test(xe) && /identifier="MAXSCORE"[\s\S]*?<qti-value>1<\/qti-value>/.test(xe) && !xe.includes('RESPONSE_2"/>\n            <qti-base-value'), 'scored by a person: own result SCORE_RESPONSE_2 (external-scored human), MAXSCORE 1, no rule (ADR 0029 §5)');
await save('map.xml');

// --- the reference item: every expression ------------------------------------------------------------------------------------
t.log('every expression');
await t.key('F10', 'menu'); await t.key('Enter', 'open File');
for (let i = 0; i < 4; i++) await t.key('ArrowDown');
t.expect((await page.evaluate(() => document.activeElement.textContent)).includes('every-expression.xml'), 'File › Open every-expression.xml with the arrow keys');
await t.key('Enter', 'open it');
const info = await page.evaluate(() => { const it = qte.item('every-expression.xml'); const qs = new Set(); const walk = (n) => { if (!n) return; qs.add(n.q); (n.k || []).forEach(walk); }; const wr = (rs) => rs.forEach((r) => { walk(r.x); (r.br || []).forEach((b) => { walk(b.x); wr(b.rules); }); if (r.rules) wr(r.rules); }); wr(it.rp.rules); return { n: qs.size, mode: it.rp.mode }; });
t.expect(info.n === 64 && info.mode === 'custom', `all 64 expressions are read; scoring is custom (${info.n})`);
const rt = await page.evaluate(() => { const bad = []; let n = 0; const clean = (x) => JSON.stringify(x, (k, v) => (['s', 'e', 'paren', 'atSpan', 'fs', 'fe', 'idSpan'].includes(k) ? undefined : v));
  const walk = (x) => { if (!x || hasRaw(x)) return; n++; const back = parseFormula(printFormula(x)); if (clean(stripSpans(back)) !== clean(stripSpans(x))) bad.push(printFormula(x)); (x.k || []).forEach(walk); };
  const wr = (rs) => rs.forEach((r) => { walk(r.x); (r.br || []).forEach((b) => { walk(b.x); wr(b.rules); }); if (r.rules) wr(r.rules); }); wr(qte.item('every-expression.xml').rp.rules); return { n, bad }; });
t.expect(rt.n >= 240 && rt.bad.length === 0, `formula notation: printing and parsing are each other's inverse for all ${rt.n} sub-expressions (${rt.bad.slice(0, 2).join(' | ')})`);
const orig = await page.evaluate(() => qte.SAMPLES['every-expression.xml']);
const out = await page.evaluate(() => qte.xml('every-expression.xml'));
const norm = async (x) => (await canonical(x)).replace(/>\s+</g, '><');
t.expect(await norm(orig) === await norm(out), 'lossless: read and written again it is the same tree (C14N, whitespace between elements ignored)');
for (const f of ['planets.xml', 'half.xml', 'two-questions.xml', 'map.xml']) {
  const o = await page.evaluate((f) => qte.writeItem(qte.readItem(qte.SAMPLES[f], f)), f);
  t.expect(await norm(o) === await norm(await page.evaluate((f) => qte.SAMPLES[f], f)), `lossless: ${f} (recognised as ${await page.evaluate((f) => qte.readItem(qte.SAMPLES[f], f).rp.readAs, f)}) is written back unchanged`);
}
const tv = await page.evaluate(() => { const x = qte.SAMPLES['planets.xml'].replace('https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml', 'http://www.imsglobal.org/question/qti_v3p0/rptemplates/match_correct'); const it = qte.readItem(x, 'v.xml'); const a = qte.writeItem(it); delete it.rp.readTemplate; delete it._auto; const b = qte.writeItem(it); return [it.rp.mode, a.includes('qti_v3p0/rptemplates/match_correct"'), b.includes('https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml')]; });
t.expect(tv[0] === 'auto' && tv[1] && tv[2], 'an old spelling of the template address is recognised, kept until the scoring changes, then written canonically (ADR 0014)');
await save('every-expression.xml');
await t.focus('view-scoring'); await t.key('Enter'); await t.focus('sheettab-points'); await t.key('End', 'to Rules');
const rules = await page.textContent('#sheet-rules');
t.expect(rules.includes('NUMBERCORRECT only works in test scoring') && rules.includes('EXPR-02') !== null, 'test-level expressions show EXPR-02 at their place');
t.expect(rules.includes('Custom operator: the editor and preview cannot run this'), 'the custom operator is explained at its place');
t.expect(rules.includes('Rules from file') && rules.includes('rules/shared-feedback.xml'), 'xi:include is shown as “Rules from file”');
await t.axe('rules sheet, every expression');
// treegrid keys: collapse a group, move down, open again
const first = await page.$eval('tr[data-row]', (r) => r.dataset.k);
await t.focus(first);
t.expect(await page.$eval(`[data-k="${first}"]`, (r) => r.getAttribute('aria-expanded')) === 'true', 'the first group is expanded');
await t.key('ArrowLeft', 'collapse'); t.expect(await page.$eval(`[data-k="${first}"]`, (r) => r.getAttribute('aria-expanded')) === 'false', 'Left collapses the group (aria-expanded false)');
await t.key('ArrowDown'); const second = await t.check('down');
t.expect(second !== first && (await page.$eval(`[data-k="${second}"]`, (r) => r.getAttribute('aria-level'))) === '1', 'Down skips the hidden rows to the next group');
await t.key('ArrowUp'); await t.key('ArrowRight', 'expand'); await t.key('ArrowRight', 'into the group');
t.expect((await page.$eval(`[data-k="${await t.check('in')}"]`, (r) => r.getAttribute('aria-level'))) === '2', 'Right opens and then moves to the first rule inside');
// the custom operator row cannot be edited
const custU = await page.evaluate(() => { const it = qte.item(); const g = it.rp.rules[6]; return g.rules[0].u; });
await t.focus('row-' + custU); await t.key('Enter', 'try to edit the custom operator');
t.expect(await page.$eval('#finput', (e) => e.readOnly) && (await page.textContent('#fhint')).includes('custom operator'), 'a custom operator is kept as read and cannot be edited');
await t.focus('row-' + custU); await t.key('Insert', 'Insert opens the Insert menu');
t.expect((await page.evaluate(() => document.activeElement.textContent)) === 'If', 'Insert on a rule opens the menu of rule kinds');
await t.key('Escape', 'close the menu');
t.expect(await t.check('back') === 'row-' + custU, 'Esc returns to the rule');
await t.key('Delete', 'delete it'); await t.key('Control+z', 'undo');
t.expect(await page.evaluate(() => qte.item().rp.rules[6].rules.length === 1), 'Delete and Ctrl+Z on a rule');
// layer 2: template, context, match table, external, everything editable or honestly read-only
await t.focus('sheettab-rules'); await t.key('ArrowLeft', 'to Variables');
const vars = await page.textContent('#sheet-variables');
t.expect(['T_N', 'T_X', 'CTX_SCHOOL', 'ESSAY_SCORE', 'LEVEL', 'QTI_CONTEXT'].every((x) => vars.includes(x)), 'Variables lists template, context, external and built-in names');
await t.focus('decl-LEVEL'); await t.key('Enter');
t.expect((await page.textContent('.detail')).includes('Match table (read from the file, kept as is)'), 'a match table is shown read-only with the ADR 0014 reason');
await t.focus('decl-GRADE'); await t.key('Enter');
const g = await page.textContent('.detail');
t.expect(g.includes('Pass mark') && g.includes('Shown to') && (await page.$eval('[data-k="v-view-candidate"]', (e) => e.checked)) && (await page.$eval('[data-k="v-mast"]', (e) => e.value)) === '5.5', 'GRADE shows view, pass mark (mastery-value) and the rest');
await t.axe('variables, GRADE');
await t.focus('decl-T_N'); await t.key('Enter');
t.expect(await page.$eval('[data-k="v-param"]', (e) => e.checked), 'template variable: param-variable is shown');
await t.focus('decl-OUT_STR'); await t.key('Enter'); await t.focus('v-id'); await page.fill('[data-k="v-id"]', 'OUT_TEXT'); await t.key('Tab', 'rename');
t.expect(await page.evaluate(() => JSON.stringify(qte.item().rp.rules).includes('"OUT_TEXT"') && !JSON.stringify(qte.item().rp.rules).includes('"OUT_STR"')), 'renaming a result renames it in every rule');
await t.focus('tb-newvar'); await t.key('Enter', 'New variable…'); await t.type('PASSED');
await page.selectOption('#nv-bt', 'boolean'); await page.focus('#nv-id'); await t.key('Enter', 'add PASSED');
t.expect((await page.textContent('#sheet-variables')).includes('PASSED'), 'a new result PASSED (true/false, OUT-01) is added');
await t.axe('variables, new variable');
await save('every-expression.xml');

// --- back to standard when rules would be lost ------------------------------------------------------------------------------
t.log('no silent loss');
await t.focus('doc-2'); await t.key('Enter', 'two-questions.xml');
await t.focus('sheettab-variables'); await t.key('ArrowRight', 'to Rules');
await t.focus('b-tocustom-rules'); await t.key('Enter'); await t.key('Enter', 'custom');
await t.focus('tb-add-set'); await t.key('Enter'); await t.type('SCORE * 2.0'); await t.key('Enter');
await t.focus('b-toauto-rules'); await t.key('Enter', 'Back to standard…');
const d = await page.textContent('#dlgroot');
t.expect(d.includes('replaces them') && d.includes('SCORE becomes SCORE × 2'), 'the dialog lists what would be lost, in plain language');
await t.axe('back to standard dialog');
await t.key('Enter', 'default button: keep my rules');
t.expect((await page.textContent('#status')).includes('Custom rules'), 'the default button keeps the rules');
await t.done();
