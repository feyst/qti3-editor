// ---------- UI ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = escX;
const ico = (id) => `<svg class="i" aria-hidden="true"><use href="#${id}"/></svg>`;
let liveT;
function say(msg) { const l = $('#live'); l.textContent = ''; clearTimeout(liveT); liveT = setTimeout(() => { l.textContent = msg; }, 30); $('#sb-msg').textContent = msg; }

let S, UNDO = [];
const newSeed = () => (Math.random() * 2 ** 32) >>> 0;
function init() { S = { item: initItem(), view: 'page', names: false, sel: null, draws: [], cur: 0, tryOpen: false, tryA: { q1: '', q2: '' }, tryRes: null, done: {} }; S.draws = Array.from({ length: 5 }, (_, i) => ({ seed: 1000 + i * 7919, locked: false, res: null })); UNDO = []; redraw(); }
function snap() { UNDO.push(JSON.stringify({ item: S.item })); if (UNDO.length > 100) UNDO.shift(); }
function undo() { const u = UNDO.pop(); if (!u) { say('Nothing to undo.'); return; } S.item = JSON.parse(u).item; redraw(); render(); say('Undone.'); }
function redraw() { S.draws.forEach((d) => { d.res = drawWith(d.seed); }); }
function changed(msg) { redraw(); render(); if (msg) say(msg); }
const curDraw = () => S.draws[S.cur];
const valOf = (name, d = curDraw()) => (d && d.res && d.res.templateValues ? d.res.templateValues[name] : undefined);

// ---------- the page ----------
function textHTML(s, pkey) {
  let k = 0;
  return s.split(/(\[\[[^\]]+\]\])/).map((part) => {
    const m = /^\[\[([^\]|]+)\]\]$/.exec(part);
    if (!m) return esc(part);
    const name = m[1], key = `${pkey}:${k++}`, f = S.item.fmts[key] || {};
    const v = valOf(name); const shown = S.names || !S.item.vars.some((x) => x.id === name) ? `{${name}}` : (v == null ? '∅' : fmtValue(v, f));
    const sel = S.sel && S.sel.kind === 'field' && S.sel.key === key;
    return `<span class="fld${sel ? ' sel' : ''}" contenteditable="false" tabindex="0" role="button" data-fld="${key}" data-var="${esc(name)}" aria-label="Field ${esc(name)}${S.names ? '' : `, now ${esc(shown)}`}${f.format ? `, format ${esc(f.format)}` : ''}. Enter for its settings." title="${esc(name)}">${esc(shown)}</span>`;
  }).join('');
}
function pageHTML() {
  const it = S.item; const q1 = it.q1, q2 = it.q2; const d = curDraw();
  const cr = d && d.res && d.res.correctResponses && d.res.correctResponses[q1.rid];
  const ans = q1.f ? `= ${esc(niceF(q1.f))}${cr ? ` <span class="muted">(now ${esc(fmtValue(cr))})</span>` : ''}` : esc(q1.fixed);
  return `<article class="paper" aria-label="Item text"><h2>${esc(it.title)}</h2>
    ${it.paras.map((p, i) => `<p class="ed" contenteditable="true" data-pkey="p${i}" aria-label="Paragraph ${i + 1}">${textHTML(p, 'p' + i)}</p>`).join('')}
    <div class="pobj" role="group" aria-label="Answer box question 1"><span class="otab">Question 1 · answer box</span><p style="margin:0">${esc(q1.prompt)} <span class="box">${q1.f && cr ? esc(fmtValue(cr)) : esc(q1.fixed)}</span></p>
      <div class="pfoot"><span class="grow">Correct answer: <b>${ans}</b></span><button class="qe-btn" type="button" id="q1key" aria-haspopup="dialog">Correct answer…</button></div></div>
    <div class="pobj" role="group" aria-label="Multiple choice question 2"><span class="otab">Question 2 · multiple choice</span><p style="font-weight:600;margin:0 0 4px">${esc(q2.prompt)}</p>
      <ol class="choices">${q2.choices.map((c) => { const sw = c.show && SW(c.show); const hidden = sw && d && d.res && d.res.templateValues && (d.res.templateValues[c.show] || {}).value !== c.id && !S.names; return `<li class="${q2.correct === c.id ? 'ok' : ''}${hidden ? ' gone' : ''}"><span class="ctl" aria-hidden="true"></span><span class="ed" contenteditable="true" data-pkey="c${c.id}" aria-label="Answer ${c.id}">${textHTML(c.text, 'c' + c.id)}</span>${q2.correct === c.id ? ' <span class="ok-t" style="font:600 12px var(--qe-font-ui)">✓ Correct</span>' : ''}${sw ? `<span class="showtag">${hidden ? 'hidden in this draw · ' : ''}only when ${esc(niceF(sw.f))}</span>` : ''}<button class="qe-btn chbtn" type="button" data-showwhen="${c.id}" aria-haspopup="dialog" aria-label="${sw ? 'Change condition…' : 'Show only when…'}, answer ${c.id}">${sw ? 'Change condition…' : 'Show only when…'}</button></li>`; }).join('')}</ol></div>
  </article>`;
}
function drawsHTML() {
  const q1 = S.item.q1; const names = S.item.vars.map((v) => v.id);
  const card = (d, i) => {
    const tv = d.res && d.res.templateValues || {}; const cr = d.res && d.res.correctResponses && d.res.correctResponses[q1.rid];
    return `<div class="draw${i === S.cur ? ' cur' : ''}${d.locked ? ' locked' : ''}" role="group" aria-label="Draw ${i + 1}"><button type="button" class="drawpick" data-draw="${i}" aria-pressed="${i === S.cur}"><b>Draw ${i + 1}</b>${names.length ? names.map((n) => `<span><i>${esc(n)}</i> ${esc(tv[n] == null ? '∅' : fmtValue(tv[n]))}</span>`).join('') : '<span class="muted">no variables yet</span>'}${q1.f ? `<span class="ans">answer ${esc(cr ? fmtValue(cr) : '∅')}</span>` : ''}${d.res && d.res.constraintsFailed ? `<span class="warn-t">${ico('i-warn')} conditions not met in 100 tries</span>` : ''}${d.res && d.res.error ? '<span class="err-t">not drawn: fix the problems</span>' : ''}</button><button type="button" class="lockbtn" data-lock="${i}" aria-pressed="${d.locked}" aria-label="Lock draw ${i + 1}" title="${d.locked ? 'Locked: Draw again keeps it' : 'Lock these values'}">${ico(d.locked ? 'i-lock' : 'i-unlock')}</button></div>`;
  };
  const t = S.tryOpen ? tryHTML() : '';
  return `<div class="drawbar" role="region" aria-label="Draws"><div class="drawrow">${S.draws.map(card).join('')}<div class="drawacts"><button class="qe-btn qe-btn-default" type="button" id="redraw" title="F9">Draw again</button><button class="qe-btn" type="button" id="trybtn" aria-expanded="${S.tryOpen}">Try draw ${S.cur + 1}…</button><button class="qe-btn" type="button" id="namesbtn" aria-pressed="${S.names}" title="Alt+F9">${S.names ? 'Show values' : 'Show names'}</button></div></div>${t}</div>`;
}
function tryHTML() {
  const q2 = S.item.q2; const d = curDraw(); const tv = d.res.templateValues || {};
  const vis = q2.choices.filter((c) => !c.show || (tv[c.show] || {}).value === c.id);
  const txt = (c) => c.text.replace(/\[\[([^\]]+)\]\]/g, (_, n) => (tv[n] == null ? '' : fmtValue(tv[n], S.item.fmts[`c${c.id}:0`])));
  const r = S.tryRes;
  return `<div class="tryrow2" role="group" aria-label="Try draw ${S.cur + 1} as a student"><b>Try draw ${S.cur + 1}:</b><label>Q1 <input class="qe-input num" id="try1" value="${esc(S.tryA.q1)}"></label><span id="try2-l">Q2</span><span role="radiogroup" aria-labelledby="try2-l" class="row">${vis.map((c) => `<label><input type="radio" name="try2" value="${c.id}" ${S.tryA.q2 === c.id ? 'checked' : ''}> ${esc(txt(c))}</label>`).join('')}</span><button class="qe-btn" type="button" id="trycheck">Check</button><span id="tryres" role="status">${r ? `Score <b>${r.SCORE && r.SCORE.value != null ? r.SCORE.value : 0}</b> of 2` : ''}</span></div>`;
}

// ---------- variables sheet ----------
function varsHTML() {
  const it = S.item; const ds = S.draws;
  const vrow = (v) => { const sel = S.sel && S.sel.kind === 'var' && S.sel.id === v.id; let fine = true; try { if (v.how === 'calc') parseFormula(v.f); } catch (e) { fine = false; } return `<tr class="${sel ? 'sel' : ''}"><td><button class="qe-btn plain" type="button" data-vsel="${v.id}"><b>${esc(v.id)}</b></button><span class="qn"> qti-template-declaration</span></td><td>${esc(varSay(v))}${fine ? '' : ' <span class="err-t">· check the formula</span>'}${v.math ? ' <span class="tag">in formulas</span>' : ''}</td><td>${esc({ int: 'whole number', float: 'number', str: 'text', bool: 'yes/no' }[vtype(v)] || vtype(v))}</td>${ds.map((d) => `<td class="n">${esc(d.res && d.res.templateValues && d.res.templateValues[v.id] != null ? fmtValue(d.res.templateValues[v.id]) : '∅')}</td>`).join('')}</tr>`; };
  const swrow = (s) => `<tr><td><b>${esc(s.id)}</b></td><td>“${esc(s.val)}” when ${esc(niceF(s.f))}, otherwise “NONE” <span class="muted">· made for “Show answer ${esc(s.val)} only when”</span></td><td>choice</td>${ds.map((d) => `<td class="n">${esc((d.res && d.res.templateValues && d.res.templateValues[s.id] || {}).value || '∅')}</td>`).join('')}</tr>`;
  const head = `<thead><tr><th scope="col">Name</th><th scope="col">What it is</th><th scope="col">Kind</th>${ds.map((d, i) => `<th scope="col" class="n">Draw ${i + 1}${d.locked ? ' (locked)' : ''}</th>`).join('')}</tr></thead>`;
  const condErr = (c) => { try { const e = parseFormula(c); return ftype(e) === 'bool' ? '' : 'not a yes/no statement'; } catch (e) { return e.message; } };
  const q1 = it.q1; const q1err = q1.f ? condErr(q1.f) : '';
  return `<div class="sv">
    <div class="mode"><span class="sum"><b>Variables</b> sheet of the scoring workbook (ADR 0034). Before a student starts, each variable gets a value: that is one <b>draw</b>. The columns show the five draws above.</span></div>
    <section class="layer" aria-labelledby="v1"><h2 id="v1">Variables</h2><div class="card"><table class="grid" aria-label="Variables">${head}<tbody>${it.vars.map(vrow).join('')}${it.switches.map(swrow).join('')}${!it.vars.length && !it.switches.length ? `<tr><td colspan="${3 + ds.length}" class="muted">None yet. Select a word on the page and press Ctrl+F9, or add one here.</td></tr>` : ''}</tbody></table>
      <div class="rulesbar" style="border-bottom:0;border-top:1px solid var(--qe-rule)"><button class="qe-btn" type="button" id="addvar">${ico('i-plus')} Add a variable…</button></div></div></section>
    <section class="layer" aria-labelledby="v2"><h2 id="v2">Draw again until</h2><p class="sub">Conditions every draw must meet. A draw that fails is made again, at most 100 times; after that the starting values are used (ADR 0014).</p><div class="card"><table class="grid" aria-label="Conditions"><tbody>${it.conds.map((c, i) => `<tr><td style="width:30px">${i + 1}</td><td><input class="qe-input" id="cond-${i}" data-cond="${i}" value="${esc(niceF(c))}" aria-label="Condition ${i + 1}" aria-invalid="${!!condErr(c)}" aria-describedby="conde-${i}"><span class="err" id="conde-${i}">${esc(condErr(c))}</span></td><td style="width:40px"><button class="qe-btn" type="button" data-delcond="${i}" aria-label="Remove condition ${i + 1}">×</button></td></tr>`).join('') || '<tr><td class="muted">No conditions.</td></tr>'}</tbody></table>
      <div class="rulesbar" style="border-bottom:0;border-top:1px solid var(--qe-rule)"><button class="qe-btn" type="button" id="addcond">${ico('i-plus')} Add a condition</button><span class="muted" style="font-size:var(--qe-fs-s)">Write it like: a ≠ b · a + b &lt; 20 · a is even · b &gt; 2 and b &lt; a</span></div></div></section>
    <section class="layer" aria-labelledby="v3"><h2 id="v3">Answers that move with the draw</h2><div class="card"><table class="grid" aria-label="Answers"><thead><tr><th scope="col">Question</th><th scope="col">Formula</th>${ds.map((d, i) => `<th scope="col" class="n">Draw ${i + 1}</th>`).join('')}</tr></thead><tbody>
      <tr><td>Question 1 · correct answer</td><td><input class="qe-input" id="q1f" value="${esc(niceF(q1.f))}" placeholder="fixed: ${esc(q1.fixed)}" aria-label="Formula for the correct answer of question 1" aria-invalid="${!!(q1.f && condErr(q1.f) && condErr(q1.f) !== 'not a yes/no statement')}"><span class="err">${esc(q1err && q1err !== 'not a yes/no statement' ? q1err : '')}</span></td>${ds.map((d) => `<td class="n">${esc(d.res && d.res.correctResponses && d.res.correctResponses[q1.rid] ? fmtValue(d.res.correctResponses[q1.rid]) : q1.f ? '∅' : q1.fixed)}</td>`).join('')}</tr>
      <tr><td>Question 1 · starts filled in with</td><td><input class="qe-input" id="q1d" value="${esc(niceF(q1.deff))}" placeholder="empty (most questions)" aria-label="Formula for the starting value of question 1"></td>${ds.map((d) => `<td class="n">${esc(d.res && d.res.defaults && d.res.defaults[q1.rid] ? fmtValue(d.res.defaults[q1.rid]) : '—')}</td>`).join('')}</tr></tbody></table></div></section>
  </div>`;
}
function rulesHTML() {
  const rows = []; let n = 0;
  const row = (code, sentence, lvl = 0) => { n++; rows.push(`<tr class="g-fb"><td class="n">${n}</td><td style="padding-left:${10 + lvl * 18}px"><code>${esc(code)}</code><div class="sent">${esc(sentence)}</div></td></tr>`); };
  rows.push('<tr class="grp"><th colspan="2" scope="rowgroup">Before the student starts <span class="muted" style="font-weight:400">template processing · made from the Variables sheet; recognised and kept up to date</span></th></tr>');
  templateRules().forEach((r) => {
    if (r.k === 'set') row(`SET ${r.out} = ${formulaOf(r.e)}`, r.say);
    if (r.k === 'constraint') row(`CONSTRAINT ${formulaOf(r.e)}`, r.say);
    if (r.k === 'correct') row(`SET CORRECT ${r.out} = ${formulaOf(r.e)}`, r.say);
    if (r.k === 'default') row(`SET DEFAULT ${r.out} = ${formulaOf(r.e)}`, r.say);
    if (r.k === 'cond') { row(`IF ${formulaOf(r.test)}`, r.say); row(`SET ${r.then.out} = "yes"`, '', 1); row('ELSE', '', 0); row(`SET ${r.els.out} = "no"`, '', 1); }
  });
  rows.push('<tr class="grp"><th colspan="2" scope="rowgroup">Scoring <span class="muted" style="font-weight:400">standard (ADR 0029) · the correct answers come from the draw</span></th></tr>');
  row('SET SCORE = 0', 'SCORE becomes 0'); row('IF MATCH(RESPONSE, CORRECT(RESPONSE))', 'If question 1 is right: add 1 to SCORE'); row('IF MATCH(RESPONSE_2, CORRECT(RESPONSE_2))', 'If question 2 is right: add 1 to SCORE');
  return `<div class="sv"><div class="mode"><span class="sum"><b>Rules</b> sheet. Template processing runs once, before the student starts; its values stay the same for every attempt (ADR 0033).</span></div><div class="card" style="margin-top:12px"><table class="grid rulesgrid" aria-label="Rules" tabindex="0"><thead><tr><th scope="col" style="width:40px">#</th><th scope="col">Rule · in words</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div>`;
}

// ---------- properties ----------
const FORMATS = [['', 'Automatic'], ['%d', 'Whole number (7)'], ['%.1f', '1 decimal (7.5)'], ['%.2f', '2 decimals (7.50)'], ['%e', 'Scientific (7.5e+0)']];
function propsHTML() {
  const s = S.sel;
  if (s && s.kind === 'field') {
    const [pkey] = s.key.split(':'); const name = fieldName(s.key); const f = S.item.fmts[s.key] || {}; const v = valOf(name); const custom = f.format && !FORMATS.some(([x]) => x === f.format);
    return `<h3>Field ${esc(name)}</h3><div class="explain">Shows the value of <b>${esc(name)}</b> in the text. Now (draw ${S.cur + 1}): <b>${esc(v == null ? 'nothing' : fmtValue(v, f))}</b></div>
      <div class="pfield"><label for="f-fmt">Number format</label><select class="qe-input" id="f-fmt">${FORMATS.map(([x, t]) => `<option value="${x}" ${!custom && (f.format || '') === x ? 'selected' : ''}>${t}</option>`).join('')}<option value="custom" ${custom ? 'selected' : ''}>Custom…</option></select><span class="qn">format</span></div>
      ${custom ? `<div class="pfield"><label for="f-cus">Format code</label><input class="qe-input" id="f-cus" value="${esc(f.format)}"><span class="help">ISO C printf, e.g. %.3f</span></div>` : ''}
      <div class="pfield"><span></span><label><input type="checkbox" class="qe-checkbox" id="f-pow" ${f.power ? 'checked' : ''}> Powers of ten as 7.5 × 10³</label><span class="qn">power-form</span></div>
      <details class="adv"><summary>More</summary>
        <div class="pfield"><label for="f-base">Number base</label><input class="qe-input num" id="f-base" value="${esc(f.base || '')}" placeholder="10"><span class="qn">base</span></div>
        <div class="pfield"><label for="f-idx">Which value</label><input class="qe-input num" id="f-idx" value="${esc(f.index || '')}" placeholder="all"><span class="help">For a list: the n-th value.</span><span class="qn">index</span></div>
        <div class="pfield"><label for="f-del">Between values</label><input class="qe-input num" id="f-del" value="${esc(f.delimiter || '')}" placeholder=";"><span class="qn">delimiter</span></div>
        <div class="pfield"><label for="f-fld">Record field</label><input class="qe-input" id="f-fld" value="${esc(f.field || '')}"><span class="qn">field</span></div>
        <div class="pfield"><label for="f-map">Mapping sign</label><input class="qe-input num" id="f-map" value="${esc(f.mapping || '')}" placeholder="="><span class="qn">mapping-indicator</span></div></details>
      <button class="qe-btn" type="button" id="f-var">Edit variable ${esc(name)}…</button>`;
  }
  if (s && s.kind === 'var') { const v = VAR(s.id); return varForm(v, 'p'); }
  return `<p class="muted" style="margin:0">Select a field on the page, or a variable in the Variables sheet.</p><div class="explain"><b>Variables, like fields in Word.</b> Select a word in the text and press <kbd>Ctrl+F9</kbd> to make it a variable. <kbd>Alt+F9</kbd> shows names or values, <kbd>F9</kbd> draws again.</div>`;
}
function fieldName(key) { const [pkey, k] = key.split(':'); const src = pkey.startsWith('p') ? S.item.paras[+pkey.slice(1)] : S.item.q2.choices.find((c) => 'c' + c.id === pkey).text; const m = [...src.matchAll(/\[\[([^\]|]+)\]\]/g)][+k]; return m ? m[1] : ''; }
function varForm(v, px) {
  const r = (how, label, extra) => `<label class="qe-choice"><input type="radio" name="${px}-how" value="${how}" ${v.how === how ? 'checked' : ''}><span>${label}</span>${extra ? `<small>${extra}</small>` : ''}</label>`;
  return `<h3>Variable ${esc(v.id)}</h3>
    <fieldset class="qe-fieldset" style="border:0;padding:0;margin:0"><legend class="sr">What is it?</legend>
    ${r('int', `a random whole number from <input class="qe-input num" id="${px}-min" value="${esc(v.min)}" aria-label="from"> to <input class="qe-input num" id="${px}-max" value="${esc(v.max)}" aria-label="to"> in steps of <input class="qe-input num" id="${px}-step" value="${esc(v.step)}" aria-label="step">`)}
    ${r('float', `a random number from <input class="qe-input num" id="${px}-fmin" value="${esc(v.min)}" aria-label="from"> to <input class="qe-input num" id="${px}-fmax" value="${esc(v.max)}" aria-label="to">, rounded to <input class="qe-input num" id="${px}-dec" value="${esc(v.dec)}" aria-label="decimals"> decimals`)}
    ${r('pick', `one of these: <input class="qe-input" id="${px}-list" value="${esc(v.list)}" aria-label="values, separated by commas" style="width:140px">`)}
    ${r('calc', `calculated: <input class="qe-input" id="${px}-f" value="${esc(niceF(v.f))}" aria-label="formula" style="width:140px">`, 'e.g. a × b, (a + b) ÷ 2, round(a ÷ 3)')}
    ${r('fixed', `always <input class="qe-input num" id="${px}-fix" value="${esc(v.f)}" aria-label="value">`)}</fieldset>
    <span class="err" id="${px}-err"></span>
    <div class="pfield"><span></span><label><input type="checkbox" class="qe-checkbox" id="${px}-math" ${v.math ? 'checked' : ''}> Use in formulas (the letter ${esc(v.id)} in a formula shows the value)</label><span class="qn">math-variable</span></div>
    <details class="adv"><summary>More</summary><div class="pfield"><label for="${px}-def">Starting value</label><input class="qe-input num" id="${px}-def" value="${esc(v.def ?? '')}" placeholder="none"><span class="help">Used when the conditions fail 100 times. Without it the variable is empty (ADR 0021).</span><span class="qn">qti-default-value</span></div>
      <div class="pfield"><span></span><label><input type="checkbox" class="qe-checkbox" id="${px}-param" ${v.param ? 'checked' : ''}> Pass to object parameters</label><span class="qn">param-variable</span></div></details>
    ${px === 'p' ? '<button class="qe-btn" type="button" id="p-apply">Apply</button>' : ''}`;
}
function readVarForm(v, px) {
  const g = (id) => { const e = $(`#${px}-${id}`); return e ? e.value.trim() : ''; };
  const how = ($(`input[name="${px}-how"]:checked`) || {}).value || 'int';
  const n = { ...v, how, math: $(`#${px}-math`).checked, param: $(`#${px}-param`).checked, def: g('def') };
  if (how === 'int') Object.assign(n, { min: g('min'), max: g('max'), step: g('step') || '1' });
  if (how === 'float') Object.assign(n, { min: g('fmin'), max: g('fmax'), dec: g('dec') || '2' });
  if (how === 'pick') n.list = g('list');
  if (how === 'calc') n.f = g('f');
  if (how === 'fixed') n.f = g('fix');
  if (how === 'calc') { try { parseFormula(n.f); } catch (e) { return { err: e.message }; } }
  if (how === 'int' && !(+n.min <= +n.max)) return { err: '“from” must be at most “to”.' };
  return { v: n };
}

// ---------- dialogs ----------
let dlgBack = null;
function openDialog(html) { dlgBack = document.activeElement; const sc = $('#scrim'); sc.innerHTML = html; sc.hidden = false; const d = $('[role="dialog"]', sc); d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialog(); } if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'radio' && e.target.type !== 'checkbox') { e.preventDefault(); const ok = $('#dlg-ok'); ok && ok.click(); } if (e.key === 'Tab') { const f = $$('button, input, select', d).filter((x) => !x.disabled && x.offsetParent); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } }); return d; }
function closeDialog(target) { const sc = $('#scrim'); sc.hidden = true; sc.innerHTML = ''; const t = target || dlgBack; if (t && t !== document.body && document.body.contains(t)) t.focus(); }
function varDialog(name, onOk, preset) {
  const v = { id: name, how: 'int', min: '2', max: '9', step: '1', dec: '2', list: '', f: '', def: '', math: false, param: false, ...(preset || {}) };
  openDialog(`<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:560px"><div class="qe-dialog-title" id="dlg-t">Make it a variable</div><div class="qe-dialog-body">
    <label class="qe-field"><span>Name</span><input class="qe-input" id="d-name" value="${esc(name)}" aria-describedby="d-name-e"><span class="err" id="d-name-e"></span></label>
    <div><b style="font-size:var(--qe-fs-m)">What is it?</b></div>${varForm(v, 'd').replace(/<h3>.*?<\/h3>/, '')}</div>
    <div class="qe-dialog-buttons"><button class="qe-btn qe-btn-default" type="button" id="dlg-ok">OK</button><button class="qe-btn" type="button" id="dlg-cancel">Cancel</button></div></div>`);
  $$('input[name="d-how"]').forEach((r) => r.closest('label').addEventListener('focusin', () => { r.checked = true; }));
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    const nm = $('#d-name').value.trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(nm) || ['SCORE', 'MAXSCORE', 'RESPONSE', 'RESPONSE_2', 'completionStatus', 'numAttempts', 'duration'].includes(nm) || (VAR(nm) && VAR(nm) !== preset)) { $('#d-name-e').textContent = 'Use a new name that starts with a letter (DECL-01).'; $('#d-name').setAttribute('aria-invalid', 'true'); $('#d-name').focus(); return; }
    const r = readVarForm(v, 'd'); if (r.err) { $('#d-err').textContent = r.err; $('#d-f') && $('#d-f').focus(); return; }
    r.v.id = nm; closeDialog(document.body); onOk(r.v);
  };
  $('#d-name').select ? $('#d-name').focus() : 0;
}
function formulaDialog(title, help, value, onOk) {
  openDialog(`<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:480px"><div class="qe-dialog-title" id="dlg-t">${esc(title)}</div><div class="qe-dialog-body"><label class="qe-field"><span>${esc(help)}</span><input class="qe-input" id="d-f" value="${esc(niceF(value))}" aria-describedby="d-f-e"><span class="err" id="d-f-e"></span></label><p class="help" style="margin:0" id="d-prev"></p></div><div class="qe-dialog-buttons"><button class="qe-btn qe-btn-default" type="button" id="dlg-ok">OK</button><button class="qe-btn" type="button" id="dlg-cancel">Cancel</button></div></div>`);
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { const src = $('#d-f').value.trim(); const err = onOk(src, true); if (err) { $('#d-f-e').textContent = err; $('#d-f').setAttribute('aria-invalid', 'true'); $('#d-f').focus(); return; } closeDialog(document.body); onOk(src, false); };
  $('#d-f').focus();
}
function q1KeyDialog() {
  const q1 = S.item.q1;
  openDialog(`<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:500px"><div class="qe-dialog-title" id="dlg-t">Correct answer of question 1</div><div class="qe-dialog-body">
    <label class="qe-choice"><input type="radio" name="k" value="fixed" ${q1.f ? '' : 'checked'}><span>Always <input class="qe-input num" id="k-fix" value="${esc(q1.fixed)}" aria-label="fixed answer"></span></label>
    <label class="qe-choice"><input type="radio" name="k" value="calc" ${q1.f ? 'checked' : ''}><span>Calculated from the draw: <input class="qe-input" id="k-f" value="${esc(niceF(q1.f))}" placeholder="a × b" aria-label="formula" style="width:160px"></span><small>Every student gets the answer that fits their numbers.</small></label>
    <span class="err" id="k-err"></span><p class="help" style="margin:0" id="k-prev"></p></div>
    <div class="qe-dialog-buttons"><button class="qe-btn qe-btn-default" type="button" id="dlg-ok">OK</button><button class="qe-btn" type="button" id="dlg-cancel">Cancel</button></div></div>`);
  $('#k-f').addEventListener('focus', () => { $('input[name="k"][value="calc"]').checked = true; });
  ($('input[name="k"]:checked') || $('input[name="k"]')).focus();
  $('#k-f').addEventListener('input', () => { try { const e = parseFormula($('#k-f').value); $('#k-prev').textContent = `Reads as: ${formulaOf(toQ(e))}`; $('#k-err').textContent = ''; } catch (er) { $('#k-prev').textContent = ''; } });
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    const calc = $('input[name="k"]:checked').value === 'calc';
    if (calc) { try { const e = parseFormula($('#k-f').value); if (ftype(e) === 'bool') throw new Error('That is a yes/no statement, not a value'); } catch (er) { $('#k-err').textContent = er.message + '.'; $('#k-f').setAttribute('aria-invalid', 'true'); $('#k-f').focus(); return; } }
    snap(); if (calc) q1.f = $('#k-f').value.trim(); else { q1.f = ''; q1.fixed = $('#k-fix').value.trim(); }
    closeDialog(document.body); changed(calc ? `Correct answer of question 1 = ${niceF(q1.f)}. In draw ${S.cur + 1} that is ${fmtValue(curDraw().res.correctResponses[q1.rid])}.` : 'Correct answer is fixed.'); $('#q1key').focus();
  };
}

// ---------- making a variable from the selection (Ctrl+F9) ----------
function selectionInEd() {
  const sel = window.getSelection(); if (!sel.rangeCount) return null;
  const r = sel.getRangeAt(0); const ed = r.startContainer.nodeType === 1 ? r.startContainer.closest('.ed') : r.startContainer.parentElement.closest('.ed');
  if (!ed || !ed.contains(r.endContainer)) return null;
  const off = (node, o) => { let n = 0; for (const c of ed.childNodes) { if (c === node || c.contains(node)) { return n + (c.nodeType === 3 ? o : 0); } n += c.nodeType === 3 ? c.textContent.length : `[[${c.dataset.var}]]`.length; } return n; };
  return { ed, pkey: ed.dataset.pkey, start: off(r.startContainer, r.startOffset), end: off(r.endContainer, r.endOffset), text: sel.toString() };
}
function serialize(ed) { return [...ed.childNodes].map((c) => (c.nodeType === 3 ? c.textContent : c.dataset && c.dataset.var ? `[[${c.dataset.var}]]` : c.textContent)).join(''); }
function getSrc(pkey) { return pkey.startsWith('p') ? S.item.paras[+pkey.slice(1)] : S.item.q2.choices.find((c) => 'c' + c.id === pkey).text; }
function setSrc(pkey, s) { if (pkey.startsWith('p')) S.item.paras[+pkey.slice(1)] = s; else S.item.q2.choices.find((c) => 'c' + c.id === pkey).text = s; }
function makeVariable() {
  const s = selectionInEd();
  if (!s || s.start === s.end) { say('Select a word in the text first, e.g. the letter a, then press Ctrl+F9.'); return; }
  const word = s.text.trim(); const name = /^[A-Za-z_][A-Za-z0-9_]*$/.test(word) ? word : 'x';
  const insert = (v) => { const src = getSrc(s.pkey); setSrc(s.pkey, src.slice(0, s.start) + `[[${v.id}]]` + src.slice(s.end)); };
  if (VAR(name)) { snap(); insert(VAR(name)); changed(`Field ${name} inserted (the variable already exists).`); return; }
  varDialog(name, (v) => { snap(); S.item.vars.push(v); insert(v); changed(`${v.id} is now ${varSay(v)}. In draw ${S.cur + 1} it is ${valOf(v.id) ? fmtValue(valOf(v.id)) : 'empty'}.`); const f = $(`[data-var="${v.id}"]`); f && f.focus(); });
}

// ---------- render & bind ----------
function renderPath() {
  const d = S.done; const it = S.item;
  d.p1 = d.p1 || (VAR('a') && VAR('b') && VAR('a').how === 'int' && +VAR('a').min === 2 && +VAR('a').max === 9 && it.q1.f.replace(/\s/g, '').match(/^a[×*]b$/) && it.paras[0].includes('[[a]]') && it.paras[0].includes('[[b]]'));
  d.p2 = d.p2 || it.conds.some((c) => niceF(c).replace(/\s/g, '') === 'a≠b');
  d.p3 = d.p3 || Object.entries(it.fmts).some(([k, f]) => f.format === '%.2f' && VAR(fieldName(k)) && vtype(VAR(fieldName(k))) === 'float');
  d.p4 = d.p4 || it.q2.choices.some((c) => c.show && SW(c.show) && niceF(SW(c.show).f).replace(/\s/g, '') === 'aiseven');
  d.p5 = d.p5 || (S.draws.some((x) => x.locked) && S.didRedraw && S.item.vars.length);
  d.p6 = d.p6 || (S.tryRes && S.tryRes.SCORE && S.tryRes.SCORE.value > 0);
  $$('#path li').forEach((li) => li.classList.toggle('done', !!d[li.dataset.s]));
}
function render() {
  const a = document.activeElement; const fid = a && (a.id || (a.dataset && (a.dataset.fld || a.dataset.draw || a.dataset.lock)));
  $('#drawhost').innerHTML = S.view === 'page' || S.view === 'vars' ? drawsHTML() : '';
  $('#desk').innerHTML = S.view === 'page' ? pageHTML() : S.view === 'vars' ? varsHTML() : S.view === 'rules' ? rulesHTML() : `<pre class="xmlv" tabindex="0" aria-label="XML of the item">${esc(itemXML())}</pre>`;
  $('#pbody').innerHTML = propsHTML();
  $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === S.view)));
  const ps = problems(); const e = ps.filter((p) => p.sev === 'e').length, w = ps.filter((p) => p.sev === 'w').length;
  $('#sb-probs').innerHTML = !e && !w ? `<span class="ok-t">${ico('i-ok')} No problems</span>` : `${e ? `<span class="err-t">${ico('i-error')} ${e} error${e === 1 ? '' : 's'}</span>` : ''} ${w ? `<span class="warn-t">${ico('i-warn')} ${w} warning${w === 1 ? '' : 's'}</span>` : ''}`;
  $('#problems').innerHTML = ps.map((p) => `<li><button type="button" class="qe-problem qe-sev-${p.sev === 'e' ? 'error' : 'warning'}" data-at="${esc(p.at)}"><span class="qe-problem-sev">${p.sev === 'e' ? ico('i-error') + ' Error' : ico('i-warn') + ' Warning'}</span><span class="qe-problem-msg">${esc(p.text)}</span><span class="qe-problem-place">${esc(p.rule)}</span></button></li>`).join('') || '<li class="muted" style="padding:6px 12px">No problems in this item.</li>';
  renderPath(); bind();
  if (fid && document.activeElement === document.body) { const n = document.getElementById(fid) || $(`[data-fld="${fid}"]`) || $(`[data-draw="${fid}"]`) || $(`[data-lock="${fid}"]`); n && n.focus(); }
}
function bind() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  // draws
  $$('[data-draw]').forEach((b) => b.onclick = () => { S.cur = +b.dataset.draw; S.tryRes = null; render(); $(`[data-draw="${S.cur}"]`).focus(); say(`Draw ${S.cur + 1}: ${S.item.vars.map((v) => `${v.id} ${fmtValue(valOf(v.id)) || 'empty'}`).join(', ')}.`); });
  $$('[data-lock]').forEach((b) => b.onclick = () => { const d = S.draws[+b.dataset.lock]; d.locked = !d.locked; render(); $(`[data-lock="${b.dataset.lock}"]`).focus(); say(d.locked ? `Draw ${+b.dataset.lock + 1} locked: Draw again keeps its values.` : `Draw ${+b.dataset.lock + 1} unlocked.`); });
  on('redraw', 'onclick', () => { redrawAll(); $('#redraw').focus(); });
  on('namesbtn', 'onclick', () => { S.names = !S.names; render(); $('#namesbtn').focus(); say(S.names ? 'Fields show their names.' : 'Fields show the values of the current draw.'); });
  on('trybtn', 'onclick', () => { S.tryOpen = !S.tryOpen; S.tryRes = null; render(); const f = $('#try1'); f ? f.focus() : $('#trybtn').focus(); });
  on('try1', 'oninput', (e) => { S.tryA.q1 = e.target.value; });
  $$('input[name="try2"]').forEach((r) => r.onchange = () => { S.tryA.q2 = r.value; });
  on('trycheck', 'onclick', () => { S.tryRes = tryDraw(curDraw(), S.tryA); render(); $('#trycheck').focus(); say(`Draw ${S.cur + 1}: score ${S.tryRes.SCORE ? S.tryRes.SCORE.value : 0} of 2. The correct answer of question 1 in this draw is ${fmtValue(curDraw().res.correctResponses[S.item.q1.rid]) || S.item.q1.fixed}.`); });
  // page
  $$('.ed').forEach((ed) => { ed.oninput = () => { if (!ed._s) { snap(); ed._s = 1; } setSrc(ed.dataset.pkey, serialize(ed)); }; ed.onblur = () => { renderPath(); }; });
  $$('[data-fld]').forEach((f) => { const open = () => { S.sel = { kind: 'field', key: f.dataset.fld }; $('#pbody').innerHTML = propsHTML(); bindProps(); $$('[data-fld]').forEach((x) => x.classList.toggle('sel', x === f)); }; f.onclick = open; f.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); $('#f-fmt').focus(); } }; f.onfocus = open; });
  on('q1key', 'onclick', q1KeyDialog);
  $$('[data-showwhen]').forEach((b) => b.onclick = () => { const c = S.item.q2.choices.find((x) => x.id === b.dataset.showwhen); const cur = c.show ? SW(c.show).f : ''; formulaDialog(`Show answer ${c.id} only when`, 'Condition (e.g. a is even, a > 5)', cur, (src, check) => { try { const e = parseFormula(src); if (ftype(e) !== 'bool') return 'Write a yes/no statement, e.g. a is even.'; } catch (er) { return er.message + '.'; } if (check) return null; snap(); const id = c.show || `SHOW_${c.id}`; if (!SW(id)) S.item.switches.push({ id, f: src, val: c.id }); else SW(id).f = src; c.show = id; changed(`Answer ${c.id} is now shown only when ${niceF(src)}. A numeric condition cannot show or hide by itself (SHOW-01), so the editor made the variable ${id}: it becomes ${c.id} when the condition holds. In draw ${S.cur + 1} the answer is ${(valOf(id) || {}).value === c.id ? 'shown' : 'hidden'}.`); $(`[data-showwhen="${c.id}"]`).focus(); return null; }); });
  // variables sheet
  $$('[data-vsel]').forEach((b) => b.onclick = () => { S.sel = { kind: 'var', id: b.dataset.vsel }; render(); $(`[data-vsel="${b.dataset.vsel}"]`).focus(); });
  on('addvar', 'onclick', () => varDialog('c', (v) => { snap(); S.item.vars.push(v); changed(`${v.id} added: ${varSay(v)}. Select a word on the page and press Ctrl+F9 to show it in the text.`); $('#addvar').focus(); }, null));
  on('addcond', 'onclick', () => { snap(); S.item.conds.push(''); render(); $(`#cond-${S.item.conds.length - 1}`).focus(); });
  $$('[data-cond]').forEach((i) => i.onchange = () => { snap(); S.item.conds[+i.dataset.cond] = i.value.trim(); changed(); const n = $(`#cond-${i.dataset.cond}`); n && n.focus(); const fails = S.draws.filter((d) => d.res.constraintsFailed).length; say(fails ? `Condition: ${i.value}. ${fails} draws could not meet it in 100 tries; they use the starting values.` : `Condition: draw again until ${i.value}. All draws meet it.`); });
  $$('[data-delcond]').forEach((b) => b.onclick = () => { snap(); S.item.conds.splice(+b.dataset.delcond, 1); changed('Condition removed.'); $('#addcond').focus(); });
  on('q1f', 'onchange', (e) => { snap(); S.item.q1.f = e.target.value.trim(); changed(); $('#q1f').focus(); });
  on('q1d', 'onchange', (e) => { snap(); S.item.q1.deff = e.target.value.trim(); changed(); $('#q1d').focus(); });
  $$('[data-at]').forEach((b) => b.onclick = () => { const at = b.dataset.at; S.view = at.startsWith('var') || at.startsWith('cond') || at === 'conds' ? 'vars' : 'page'; render(); });
  bindProps();
}
function redrawAll() { S.draws.forEach((d) => { if (!d.locked) d.seed = newSeed(); }); S.didRedraw = true; redraw(); render(); const lk = S.draws.filter((d) => d.locked).length; say(`Drew again${lk ? `; ${lk} locked draw${lk === 1 ? '' : 's'} kept` : ''}. Draw ${S.cur + 1}: ${S.item.vars.map((v) => `${v.id} ${fmtValue(valOf(v.id))}`).join(', ')}.`); }
function bindProps() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  const s = S.sel;
  if (s && s.kind === 'field') {
    const f = (S.item.fmts[s.key] = S.item.fmts[s.key] || {});
    const upd = (k, v, fid) => { snap(); if (v === '' || v === false) delete f[k]; else f[k] = v; render(); const n = $('#' + fid); n && n.focus(); say(`Field ${fieldName(s.key)} now shows ${fmtValue(valOf(fieldName(s.key)), f) || 'nothing'}.`); };
    on('f-fmt', 'onchange', (e) => upd('format', e.target.value === 'custom' ? '%.3f' : e.target.value, 'f-fmt'));
    on('f-cus', 'onchange', (e) => upd('format', e.target.value.trim(), 'f-cus'));
    on('f-pow', 'onchange', (e) => upd('power', e.target.checked, 'f-pow'));
    [['f-base', 'base'], ['f-idx', 'index'], ['f-del', 'delimiter'], ['f-fld', 'field'], ['f-map', 'mapping']].forEach(([id, k]) => on(id, 'onchange', (e) => upd(k, e.target.value.trim(), id)));
    on('f-var', 'onclick', () => { S.view = 'vars'; S.sel = { kind: 'var', id: fieldName(s.key) }; render(); const b = $(`[data-vsel="${S.sel.id}"]`); b && b.focus(); });
  }
  if (s && s.kind === 'var') on('p-apply', 'onclick', () => { const v = VAR(s.id); const r = readVarForm(v, 'p'); if (r.err) { $('#p-err').textContent = r.err; return; } snap(); Object.assign(v, r.v); changed(`${v.id} is now ${varSay(v)}.`); $('#p-apply').focus(); });
}
function wire() {
  $$('[data-view]').forEach((b) => b.onclick = () => { S.view = b.dataset.view; render(); b.focus(); });
  $('#qnbtn').onclick = (e) => { const on = !$('#win').classList.contains('show-qn'); $('#win').classList.toggle('show-qn', on); e.currentTarget.setAttribute('aria-pressed', String(on)); };
  $('#mkvar').onclick = makeVariable;
  $('#mkvar').onmousedown = (e) => e.preventDefault(); // keep the text selection
  document.addEventListener('keydown', (e) => {
    if (e.key === 'F9' && e.ctrlKey && !e.altKey) { e.preventDefault(); makeVariable(); return; }
    if (e.key === 'F9' && e.altKey) { e.preventDefault(); S.names = !S.names; render(); say(S.names ? 'Fields show their names.' : 'Fields show the values of the current draw.'); return; }
    if (e.key === 'F9' && !e.ctrlKey && !e.altKey && $('#scrim').hidden) { e.preventDefault(); redrawAll(); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && $('#scrim').hidden && !e.target.isContentEditable && !e.target.closest('input')) { e.preventDefault(); undo(); }
  });
  $('#fillone').onclick = () => FILL[$('#fillsel').value]();
  $('#fillall').onclick = () => { ['1', '2', '3', '4', '5', '6'].forEach((k) => FILL[k]()); say('All six paths filled in.'); };
}
const FILL = {
  1() { if (VAR('a')) return; snap(); S.item.vars.push({ id: 'a', how: 'int', min: '2', max: '9', step: '1', dec: '2', list: '', f: '', def: '', math: false, param: false }, { id: 'b', how: 'int', min: '2', max: '9', step: '1', dec: '2', list: '', f: '', def: '', math: false, param: false }); S.item.paras[0] = 'What is [[a]] × [[b]]?'; S.item.q1.f = 'a × b'; changed(); },
  2() { if (!VAR('a')) FILL[1](); if (S.item.conds.length) return; snap(); S.item.conds.push('a ≠ b'); changed(); },
  3() { if (VAR('avg')) return; if (!VAR('a')) FILL[1](); snap(); S.item.vars.push({ id: 'avg', how: 'calc', f: '(a + b) ÷ 2', min: '', max: '', step: '1', dec: '2', list: '', def: '', math: false, param: false }); S.item.paras[1] = 'Hint: their average is [[avg]].'; S.item.fmts['p1:0'] = { format: '%.2f' }; changed(); },
  4() { if (S.item.switches.length) return; if (!VAR('a')) FILL[1](); snap(); const cv = (id, f) => ({ id, how: 'calc', f, min: '', max: '', step: '1', dec: '2', list: '', def: '', math: false, param: false }); if (!VAR('p')) S.item.vars.push(cv('p', 'a × b'), cv('s', 'a + b'), cv('q', 'a × b + 1')); const ch = S.item.q2.choices; ch[0].text = '[[p]]'; ch[1].text = '[[s]]'; ch[2].text = '[[q]]'; S.item.switches.push({ id: 'SHOW_D', f: 'a is even', val: 'D' }); S.item.q2.choices.find((c) => c.id === 'D').show = 'SHOW_D'; changed(); },
  5() { if (!VAR('a')) FILL[1](); S.draws[1].locked = true; redrawAll(); },
  6() { if (!VAR('a')) FILL[1](); S.cur = 1; S.tryOpen = true; S.tryA = { q1: String(fmtValue(curDraw().res.correctResponses[S.item.q1.rid])), q2: 'A' }; S.tryRes = tryDraw(curDraw(), S.tryA); S.view = 'page'; render(); },
};
init(); wire(); render();
