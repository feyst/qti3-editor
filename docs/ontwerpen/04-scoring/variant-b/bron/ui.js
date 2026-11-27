// ---------- UI ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = escX;
const ico = (id) => `<svg class="i" aria-hidden="true"><use href="#${id}"/></svg>`;
let liveT;
function say(msg) { const l = $('#live'); l.textContent = ''; clearTimeout(liveT); liveT = setTimeout(() => { l.textContent = msg; }, 30); $('#sb-msg').textContent = msg; }

let S, UNDO = [];
function init() {
  NID = 0;
  S = { item: initItem(), mode: 'standard', rules: [], lastGood: null, view: 'page', sel: null, open: { RESPONSE_1: false, RESPONSE_2: false }, closed: new Set(), openE: new Set(), focus: null, range: [],
    tester: { RESPONSE_1: [], RESPONSE_2: '', on: false, res: null, trace: null }, done: {}, qn: false, pick: null };
  UNDO = [];
}
function snap() { UNDO.push(JSON.stringify({ item: S.item, mode: S.mode, rules: S.rules, lastGood: S.lastGood })); if (UNDO.length > 100) UNDO.shift(); }
function undo() { const u = UNDO.pop(); if (!u) { say('Nothing to undo.'); return; } Object.assign(S, JSON.parse(u)); render(); say('Undone.'); }
function changedRules() { if (complete(S.rules)) S.lastGood = clone(S.rules); }

// ---------- page view ----------
function pageHTML() {
  const [q1, q2] = S.item.qs;
  const foot = (q) => `<div class="pfoot"><span class="grow">${scoreLine(q)}</span><button class="qe-btn" type="button" data-door="${q.rid}">Scoring…</button></div>`;
  return `<article class="paper" aria-label="Item text"><h2>${esc(S.item.title)}</h2>
    <div class="pobj" role="group" aria-label="Multiple choice question 1"><span class="otab">Multiple choice · students pick up to ${q1.max}</span><p style="font-weight:600;margin:0 0 4px">${esc(q1.prompt)}</p><ol>${q1.choices.map(([id, t]) => `<li class="${q1.correct.includes(id) ? 'ok' : ''}"><span class="ctl" aria-hidden="true"></span>${esc(t)}${q1.correct.includes(id) ? ' <span class="ok-t" style="font:600 12px var(--qe-font-ui)">✓ Correct</span>' : ''}</li>`).join('')}</ol>${foot(q1)}</div>
    <div class="pobj" role="group" aria-label="Answer box question 2"><span class="otab">Answer box · a number</span><p style="margin:0">${esc(q2.prompt)} <span class="box">${esc(q2.correct)}</span> °C</p>${foot(q2)}</div>
  </article>`;
}
function scoreLine(q) {
  if (S.mode === 'custom') return `Scored by your own rules · <a href="#" data-door="${q.rid}">see Scoring</a>`;
  const m = q.sc.mode;
  if (m === 'match') return `${q.sc.pts} point${q.sc.pts === 1 ? '' : 's'} when the answer is correct`;
  if (m === 'map') return `points per answer · up to ${fmt(qMax(q))}`;
  if (m === 'tol') return `${q.sc.pts} point${q.sc.pts === 1 ? '' : 's'} for ${q.correct} ± ${q.sc.tol.v}`;
  return 'not scored';
}

// ---------- scoring view ----------
function scoringHTML() {
  const ms = maxScore();
  const std = S.mode === 'standard';
  const eq = std || isStandardEquivalent();
  const mode = `<div class="mode" role="group" aria-label="How this item scores">
    <span class="sum"><b>How this item scores:</b> ${std ? 'SCORE = the sum of the questions' : `your own rules${S.rules.length ? ` (${S.rules.length} rule${S.rules.length === 1 ? '' : 's'})` : ''}`} · MAXSCORE ${ms != null ? `<b>${fmt(ms)}</b>${std ? ' (calculated)' : ' (set by you)'}` : '<b>unknown</b>'}<br><span class="formula">${std ? `SCORE = ${S.item.qs.map((q) => `Q${q.n}`).join(' + ')}` : 'SCORE = see rule list below'}</span></span>
    <span class="qe-segment" role="group" aria-label="Scoring layer"><button type="button" id="mode-std" aria-pressed="${std}">Points per question</button><button type="button" id="mode-cus" aria-pressed="${!std}">Own rules</button></span></div>`;
  // layer 1
  const rows = S.item.qs.map((q) => {
    const sel = S.sel && S.sel.kind === 'q' && S.sel.id === q.rid;
    const how = `<select class="qe-input" style="width:auto" id="how-${q.rid}" data-how="${q.rid}" aria-label="How Question ${q.n} scores" ${std ? '' : 'disabled'}>${[['match', 'Correct answer gives points'], ['map', 'Points per answer'], ...(q.bt === 'float' || q.bt === 'integer' ? [['tol', 'Correct number with a margin']] : []), ['none', 'Not scored']].map(([v, t]) => `<option value="${v}" ${q.sc.mode === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    const pts = q.sc.mode === 'match' || q.sc.mode === 'tol' ? `<input class="qe-input num" type="number" min="0" step="0.5" id="pts-${q.rid}" data-pts="${q.rid}" value="${q.sc.pts}" aria-label="Points for Question ${q.n}" ${std ? '' : 'disabled'}>` : `<span>${fmt(qMax(q))}</span>`;
    const open = S.open[q.rid] && (q.sc.mode === 'map' || q.sc.mode === 'tol');
    return `<tr class="${sel ? 'sel' : ''}" data-qrow="${q.rid}"><td><button class="qe-btn" type="button" data-qsel="${q.rid}" aria-expanded="${!!open}" aria-controls="sub-${q.rid}" style="border:0;background:none;padding:0;font-weight:600">${ico('i-chev')} Question ${q.n}</button><div class="muted" style="font-size:var(--qe-fs-s);max-width:42ch">${esc(q.prompt)}</div></td><td>${q.type === 'choice' ? 'Multiple choice' : 'Answer box (number)'}</td><td>${how}</td><td class="n">${pts}</td></tr>${open ? `<tr id="sub-${q.rid}"><td colspan="4" style="padding:0">${subEditor(q, std)}</td></tr>` : ''}`;
  }).join('');
  const layer1 = `<section class="layer" aria-labelledby="l1"><h2 id="l1"><span class="step">1</span>Points per question ${std ? '<span class="active">● in use</span>' : ''}</h2>
    <p class="sub">${std ? 'Each question adds its points to SCORE. No rules needed.' : 'Your own rules decide the score now. The answer keys and point tables below are still used by them.'}</p>
    <div class="card"><table class="grid" aria-label="Points per question"><thead><tr><th scope="col">Question</th><th scope="col">Type</th><th scope="col">How it scores</th><th scope="col" style="text-align:right">Points</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td colspan="3">Maximum (MAXSCORE)</td><td class="n" id="maxcell">${ms != null ? fmt(ms) : 'unknown'}</td></tr></tfoot></table></div></section>`;
  // layer 2
  const orow = S.item.outs.map((o) => { const sel = S.sel && S.sel.kind === 'out' && S.sel.id === o.id; const def = o.id === 'MAXSCORE' ? (ms != null ? fmt(ms) : '—') : o.def || '—'; return `<tr class="${sel ? 'sel' : ''}"><td><button class="qe-btn" type="button" data-osel="${o.id}" style="border:0;background:none;padding:0;font-weight:600">${o.id}</button> <span class="qn">qti-outcome-declaration</span></td><td>${kindText({ k: BT2K[o.bt], c: 's' })}</td><td>${esc(def)}${o.id === 'MAXSCORE' && std ? ' <span class="muted">(calculated)</span>' : ''}</td><td>${o.views.length ? o.views.join(', ') : '<span class="muted">everyone</span>'}</td><td>${o.table ? `${o.table.rows.length} rows · <button class="qe-btn" type="button" data-otab="${o.id}">Table…</button>` : '<span class="muted">—</span>'}</td></tr>${S.open['T_' + o.id] && o.table ? `<tr><td colspan="5" style="padding:0">${tableEditor(o)}</td></tr>` : ''}`; }).join('');
  const layer2 = `<section class="layer" aria-labelledby="l2"><h2 id="l2"><span class="step">2</span>Results</h2>
    <p class="sub">What the item reports: SCORE and MAXSCORE, and your own results such as a grade. Select one for all its settings.</p>
    <div class="card"><table class="grid" aria-label="Results"><thead><tr><th scope="col">Name</th><th scope="col">Kind</th><th scope="col">Starts at</th><th scope="col">Shown to</th><th scope="col">Lookup table</th></tr></thead><tbody>${orow}</tbody></table>
    <div class="rulesbar" style="border-bottom:0;border-top:1px solid var(--qe-rule)"><button class="qe-btn" type="button" id="addout">${ico('i-plus')} Add a result…</button><span class="muted" style="font-size:var(--qe-fs-s)">Template variables: none (step 6) · Context: QTI_CONTEXT is built in${S.item.ctx.length ? ' · ' + S.item.ctx.map((c) => c.id).join(', ') : ''}</span><span class="grow"></span><button class="qe-btn" type="button" id="addctx">Add a context variable…</button></div></div></section>`;
  // layer 3
  const ps = std ? [] : problemsOfRules(S.rules).filter((p) => p.sev === 'e');
  const layer3 = `<section class="layer" aria-labelledby="l3"><h2 id="l3"><span class="step">3</span>Rules ${!std ? '<span class="active">● in use</span>' : '<span class="muted" style="font-size:var(--qe-fs-s);font-weight:400">written for you, read-only</span>'}</h2>
    <p class="sub">${std ? 'These are the rules the standard writes. To change them, switch to Own rules: you start from exactly these.' : `${ps.length ? `<span class="err-t">Draft: ${ps.length} place${ps.length === 1 ? '' : 's'} to fill. The item keeps the last complete rules until then.</span>` : 'Complete.'} ${eq ? '<span class="ok-t">Same as the standard</span>: you can go back without losing anything.' : ''}`}</p>
    <div class="card">${testerHTML()}
    <div class="rulesbar">${std ? `<button class="qe-btn" type="button" id="tocustom">Edit as own rules…</button>` : `<button class="qe-btn" type="button" id="addrule">${ico('i-plus')} Add a rule</button><button class="qe-btn" type="button" id="wrapif" title="Ctrl+Shift+I">Put in “If … otherwise”</button><button class="qe-btn" type="button" id="readrule" title="Ctrl+Shift+R">${ico('i-speak')} Read aloud</button>`}<span class="grow"></span><button class="qe-btn" type="button" id="collapseall">Collapse all</button><button class="qe-btn" type="button" id="expandall">Expand all</button></div>
    <ul class="tree" role="tree" aria-label="Rules${std ? ' (read-only)' : ''}" aria-multiselectable="true" id="tree">${treeHTML()}</ul>
    <div class="rsum">In short: ${activeRules().map((r, i) => `${i + 1}. ${esc(ruleSay(r))}`).join(' · ')}</div></div></section>`;
  return `<div class="sv">${mode}${layer1}${layer2}${layer3}</div>`;
}
function subEditor(q, std) {
  if (q.sc.mode === 'map') {
    const m = q.sc.map;
    return `<div class="sub-editor" role="group" aria-label="Points per answer, Question ${q.n}"><table class="grid" aria-label="Points per answer"><thead><tr><th scope="col">Answer</th><th scope="col">Points</th></tr></thead><tbody>${q.choices.map(([id, t]) => `<tr><td>${id}. ${esc(t)} ${q.correct.includes(id) ? '<span class="ok-t">✓</span>' : ''} <span class="qn">map-key="${id}"</span></td><td><input class="qe-input num" type="number" step="0.5" id="me-${q.rid}-${id}" data-me="${q.rid}" data-key="${id}" value="${m.entries[id] ?? ''}" aria-label="Points for ${esc(t)}"></td></tr>`).join('')}</tbody></table>
      <div class="row"><label>Any other answer <input class="qe-input num" type="number" step="0.5" id="md-${q.rid}" data-mdef="${q.rid}" value="${m.def}"></label><label>Total at least <input class="qe-input num" type="number" step="0.5" id="ml-${q.rid}" data-mlo="${q.rid}" value="${m.lower}" placeholder="—"></label><label>at most <input class="qe-input num" type="number" step="0.5" id="mu-${q.rid}" data-mup="${q.rid}" value="${m.upper}" placeholder="—"></label><button class="qe-btn" type="button" data-mfill="${q.rid}">Fill from the correct answer</button></div>
      <p class="help" style="margin:0">Each different answer counts once. “At least / at most” limit the total of several answers, so a wrong pick cannot make it negative. <span class="qn">qti-mapping default-value · lower-bound · upper-bound</span></p></div>`;
  }
  const t = q.sc.tol; const lo = t.mode === 'absolute' ? +q.correct - t.v : +q.correct * (1 - t.v / 100), hi = t.mode === 'absolute' ? +q.correct + t.v : +q.correct * (1 + t.v / 100);
  return `<div class="sub-editor" role="group" aria-label="Margin, Question ${q.n}"><div class="row"><label>Correct number <input class="qe-input num" id="tc-${q.rid}" data-tcor="${q.rid}" value="${esc(q.correct)}"></label><label>Margin ± <input class="qe-input num" type="number" min="0" step="0.1" id="tv-${q.rid}" data-tval="${q.rid}" value="${t.v}"></label><select class="qe-input" style="width:auto" id="tm-${q.rid}" data-tmode="${q.rid}" aria-label="Margin as"><option value="absolute" ${t.mode === 'absolute' ? 'selected' : ''}>units</option><option value="relative" ${t.mode === 'relative' ? 'selected' : ''}>percent</option></select><label><input type="checkbox" class="qe-checkbox" id="tb-${q.rid}" data-tbound="${q.rid}" ${t.lo !== false ? 'checked' : ''}> include the edges</label></div>
    <p class="help" style="margin:0">Counts as correct: <b>${fmt(lo)} to ${fmt(hi)}</b>${t.lo !== false ? ', edges included' : ', edges not included'}. Written as “equals (with a margin)” around the correct number. <span class="qn">qti-equal tolerance-mode="${t.mode}" tolerance="${t.v}"</span></p></div>`;
}
function tableEditor(o) {
  const t = o.table;
  return `<div class="sub-editor" role="group" aria-label="Lookup table of ${o.id}"><table class="grid" aria-label="Lookup table rows"><thead><tr><th scope="col">When the value is at least</th><th scope="col">${o.id} becomes</th><th scope="col"><span class="sr">Remove</span></th></tr></thead><tbody>${t.rows.map((r, i) => `<tr><td><input class="qe-input num" id="ts-${i}" data-tsrc="${i}" value="${r.src}" aria-label="Row ${i + 1}: at least"></td><td><input class="qe-input num" id="tt-${i}" data-ttgt="${i}" value="${r.tgt}" aria-label="Row ${i + 1}: becomes"></td><td><button class="qe-btn" type="button" data-tdel="${i}" aria-label="Remove row ${i + 1}">×</button></td></tr>`).join('')}</tbody></table>
    <div class="row"><button class="qe-btn" type="button" id="trow">${ico('i-plus')} Add a row</button><label>Otherwise <input class="qe-input num" id="tdef" value="${t.def}"></label></div>
    <p class="help" style="margin:0">Read from the top: the first row that fits wins. <span class="qn">qti-interpolation-table · source-value · target-value · default-value</span> Text grades (A, B …) are not possible: a QTI match table cannot hold text (spec error, ADR 0014).</p></div>`;
}

// ---------- tree ----------
function flatRows() {
  const rules = activeRules(); const rows = [];
  const addExpr = (e, want, lvl, pid, holder) => { const kids = e.a || []; rows.push({ id: e.id, pid, lvl, kind: e.op === 'slot' ? 'slot' : 'expr', node: e, want, holder, hasKids: kids.length > 0 }); kids.forEach((x, i) => addExpr(x, wantOf(e.op, i, kids), lvl + 1, e.id, { expr: e, index: i })); };
  const addRules = (list, lvl, pid) => list.forEach((r, i) => {
    const hasKids = r.k === 'set' || r.k === 'lookup' || r.k === 'cond' || (r.k === 'frag' && r.body.length);
    rows.push({ id: r.id, pid, lvl, kind: 'rule', node: r, list, index: i, hasKids });
    if (r.k === 'set' || r.k === 'lookup') addExpr(r.e, r.k === 'set' ? outWant(r.out) : { k: 'num', c: 's' }, lvl + 1, r.id, { rule: r });
    if (r.k === 'cond') {
      r.br.forEach((b, bi) => { rows.push({ id: b.id, pid: r.id, lvl: lvl + 1, kind: 'branch', node: b, rule: r, bi, hasKids: true }); addExpr(b.test, { k: 'bool', c: 's' }, lvl + 2, b.id, { branch: b }); addRules(b.body, lvl + 2, b.id); });
      if (r.els) { rows.push({ id: r.els.id, pid: r.id, lvl: lvl + 1, kind: 'else', node: r.els, rule: r, hasKids: r.els.body.length > 0 }); addRules(r.els.body, lvl + 2, r.els.id); }
    }
    if (r.k === 'frag') addRules(r.body, lvl + 1, r.id);
  });
  addRules(rules, 0, null);
  const by = Object.fromEntries(rows.map((r) => [r.id, r]));
  const isOpen = (r) => (r.kind === 'expr' ? S.openE.has(r.id) : !S.closed.has(r.id));
  rows.forEach((r) => { let p = r.pid ? by[r.pid] : null, vis = true; while (p) { if (!isOpen(p)) { vis = false; break; } p = p.pid ? by[p.pid] : null; } r.vis = vis; r.open = isOpen(r); });
  return rows;
}
function rowLabel(r) {
  if (r.kind === 'rule') { const n = r.node; if (n.k === 'cond' && r.open) { const nb = n.br.length + (n.els ? 1 : 0); return `<span class="sr">${esc(ruleSay(n))}</span><span aria-hidden="true"><span class="kw">If</span> …${n.els ? ' <span class="kw">otherwise</span> …' : ''} <span class="muted">(${nb} branch${nb === 1 ? '' : 'es'})</span></span>`; } return esc(ruleSay(n)).replace(/^(Set|Add|Look up|If|Stop scoring here|Group)/, '<span class="kw">$1</span>'); }
  if (r.kind === 'branch') return `<span class="kw">${r.bi ? 'Otherwise, if' : 'If'}</span> ${esc(plainSay(r.node.test))}`;
  if (r.kind === 'else') return '<span class="kw">Otherwise</span>';
  if (r.kind === 'slot') return `<span class="sr">Empty: </span><span class="slot">choose ${esc(kindText(r.want))}</span>`;
  const t = esc(plainSay(r.node)); return t;
}
function rowSpeech(r) {
  if (r.kind === 'rule') return ruleSay(r.node);
  if (r.kind === 'branch') return `${r.bi ? 'Otherwise, if' : 'If'} ${plainSay(r.node.test)}`;
  if (r.kind === 'else') return 'Otherwise';
  if (r.kind === 'slot') return `Empty: choose ${kindText(r.want)}`;
  const t = typeOf(r.node); return `${plainSay(r.node)}, gives ${kindText(t)}${fits(r.want, t) ? '' : `, but this place needs ${kindText(r.want)}`}`;
}
function traceBadge(r) {
  const tr = S.tester.on && S.tester.trace ? S.tester.trace[r.id] : undefined;
  if (tr === undefined) return '';
  if (tr === 'skip') return '<span class="tv skip">skipped</span>';
  const v = tr.v; const vs = v === undefined ? (tr.ran ? 'ran' : '') : v == null ? 'NULL' : v.c === 'c' ? `{${v.v.join(', ')}}` : v.k === 'bool' ? (v.v ? 'true' : 'false') : typeof v.v === 'number' ? fmt(v.v) : v.v;
  if (r.kind === 'branch' || r.kind === 'else') return `<span class="tv ${tr.ran ? 'ran' : 'skip'}">${tr.ran ? 'taken' : 'not taken'}${v != null && v !== undefined ? ` · ${vs}` : ''}</span>`;
  if (r.kind === 'rule' && r.node.k === 'cond') return '';
  const cls = v == null ? (v === undefined ? 'on' : 'null') : v.k === 'bool' ? String(v.v) : 'on';
  return `<span class="tv ${cls}">${r.kind === 'rule' ? '→ ' : '= '}${esc(vs)}</span>`;
}
function treeHTML() {
  const rows = flatRows().filter((r) => r.vis);
  if (!rows.length) return '<li class="muted" style="padding:8px 12px">No rules. Add a rule.</li>';
  const foc = S.focus && rows.some((r) => r.id === S.focus) ? S.focus : rows[0].id;
  return rows.map((r) => {
    const t = r.kind === 'expr' ? typeOf(r.node) : null; const bad = r.kind === 'expr' && !fits(r.want, t);
    const ty = r.kind === 'expr' ? `<span class="ty${bad ? ' bad' : ''}"><span class="sr">, ${bad ? 'gives ' + esc(kindText(t)) + ', but this place ' : 'gives '}</span>${bad ? `needs ${esc(kindText(r.want))}` : esc(kindText(t))}</span>` : r.kind === 'slot' ? `<span class="ty">${esc(kindText(r.want))}</span>` : '';
    const qn = r.kind === 'expr' || r.kind === 'slot' ? (r.kind === 'slot' ? '' : r.node.op) : r.kind === 'rule' ? ({ set: 'qti-set-outcome-value', lookup: 'qti-lookup-outcome-value', cond: 'qti-response-condition', exit: 'qti-exit-response', frag: 'qti-response-processing-fragment' })[r.node.k] : r.kind === 'branch' ? (r.bi ? 'qti-response-else-if' : 'qti-response-if') : 'qti-response-else';
    const sel = r.id === S.focus || S.range.includes(r.id);
    return `<li class="tr ${r.kind === 'rule' ? 'rule-row' : ''}${S.range.includes(r.id) ? ' insel' : ''}" role="treeitem" id="row-${r.id}" data-row="${r.id}" aria-level="${r.lvl + 1}" ${r.hasKids ? `aria-expanded="${r.open}"` : ''} aria-selected="${sel}" tabindex="${r.id === foc ? 0 : -1}" style="--lvl:${r.lvl}">
      <span class="tw${r.open ? ' open' : ''}" aria-hidden="true">${r.hasKids ? '<svg class="i"><use href="#i-chev"/></svg>' : ''}</span><span class="sent">${rowLabel(r)} <span class="qn">${qn}</span></span>${ty}${traceBadge(r)}</li>`;
  }).join('');
}

// ---------- tester ----------
function testerHTML() {
  const [q1, q2] = S.item.qs; const t = S.tester;
  let res = '';
  if (t.res) {
    if (t.res.error) res = `<span class="err-t">Engine: ${esc(t.res.error)}</span>`;
    else {
      const out = t.res.outcomes; const names = S.item.outs.map((o) => o.id);
      const agree = names.every((n) => { const a = out[n] ? out[n].value : null, b = t.env[n] ? t.env[n].v : null; return (a == null && b == null) || Math.abs((a ?? NaN) - (b ?? NaN)) < 1e-9 || a === b; });
      res = `<span class="outs" role="status" id="tres">${names.map((n) => `${n} <b>${out[n] && out[n].value != null ? fmt(out[n].value) : 'NULL'}</b>`).join(' · ')}</span> <span class="engine ${agree ? 'ok-t' : 'err-t'}">${ico(agree ? 'i-ok' : 'i-warn')} ${agree ? 'the app’s engine gives the same as the rule list' : 'engine and rule list differ'}</span>`;
    }
  }
  return `<div class="tester" role="group" aria-labelledby="tst-t"><div class="row"><b id="tst-t">Try answers</b><span class="muted" style="font-size:var(--qe-fs-s)">Runs the rules with these answers, using the app’s scoring engine.</span></div>
    <div class="row"><span>Question 1:</span>${q1.choices.map(([id, txt]) => `<label><input type="checkbox" class="qe-checkbox" id="t1-${id}" data-t1="${id}" ${t.RESPONSE_1.includes(id) ? 'checked' : ''}> ${esc(txt)}</label>`).join('')}</div>
    <div class="row"><label>Question 2: <input class="qe-input num" id="t2" value="${esc(t.RESPONSE_2)}" placeholder="no answer"></label> °C <span class="muted">Quick:</span><button class="qe-btn" type="button" data-preset="all">both right</button><button class="qe-btn" type="button" data-preset="one">one gas right</button><button class="qe-btn" type="button" data-preset="none">no answers</button></div>
    <div class="row"><button class="qe-btn qe-btn-default" type="button" id="trun">${ico('i-play')} Score these answers</button><label><input type="checkbox" class="qe-checkbox" id="tshow" ${t.on ? 'checked' : ''}> Show values in the rules</label>${res}</div></div>`;
}
function testerResponses() { const t = S.tester; return { RESPONSE_1: t.RESPONSE_1.length ? V('id', [...t.RESPONSE_1], 'c') : null, RESPONSE_2: String(t.RESPONSE_2).trim() === '' ? null : V('float', +String(t.RESPONSE_2).replace(',', '.')) }; }
function runTester() {
  const rs = testerResponses(); const rules = S.mode === 'standard' ? activeRules() : complete(S.rules) ? S.rules : null;
  if (!rules) { say('The rules have empty places; the tester uses complete rules only. Fill them first (see Problems).'); return; }
  const { env, trace } = evalRules(rules, rs);
  S.tester.env = env; S.tester.trace = trace; S.tester.on = true; S.tester.res = engineRun(rs);
  S.done.p6 = S.done.p6 || (S.mode === 'custom' && S.done.p4);
  render();
  const o = S.tester.res.outcomes || {}; say(`Scored: ${S.item.outs.map((x) => `${x.id} ${o[x.id] && o[x.id].value != null ? fmt(o[x.id].value) : 'NULL'}`).join(', ')}.`);
}

// ---------- properties ----------
function propsHTML() {
  const s = S.sel;
  if (S.view === 'page' || !s) return `<p class="muted" style="margin:0">${S.view === 'page' ? 'Use “Scoring…” under a question, or the Scoring view (Ctrl+Shift+4).' : 'Select a question, a result or a rule.'}</p>`;
  if (s.kind === 'q') { const q = Q(s.id); return `<h3>Question ${q.n}</h3><div class="explain">${esc(q.prompt)}</div><div class="pfield"><span>Answer stored as</span><span>${q.card === 'single' ? 'one' : 'several'} ${kindText({ k: BT2K[q.bt], c: 's' })}${q.card === 'single' ? '' : 's'}</span><span class="qn">${q.rid} · ${q.bt} · ${q.card}</span></div><div class="pfield"><span>Correct answer</span><span>${esc(q.card === 'single' ? q.correct : q.correct.join(', '))}</span><span class="qn">qti-correct-response</span></div><div class="pfield"><span>Maximum</span><span>${fmt(qMax(q))}</span><span class="help">ADR 0029: ${q.sc.mode === 'map' ? 'the best answers together, within “at most”' : 'its points'}.</span></div>`; }
  if (s.kind === 'out') return outProps(OUT(s.id));
  const r = flatRows().find((x) => x.id === s.id); if (!r) return '';
  return nodeProps(r);
}
function outProps(o) {
  const ro = S.mode === 'standard' && o.id === 'MAXSCORE';
  const fld = (id, lab, ctl, help, qn) => `<div class="pfield"><label for="${id}">${lab}</label>${ctl}${help ? `<span class="help">${help}</span>` : ''}<span class="qn">${qn}</span></div>`;
  return `<h3>Result ${o.id}</h3>
    ${fld('o-kind', 'Kind', `<select class="qe-input" id="o-kind" ${o.fixed ? 'disabled' : ''}>${['float', 'integer', 'boolean', 'identifier', 'string'].map((b) => `<option value="${b}" ${o.bt === b ? 'selected' : ''}>${kindText({ k: BT2K[b], c: 's' })}</option>`).join('')}</select>`, o.fixed ? 'SCORE and MAXSCORE are always numbers with decimals (OUT-01).' : '', 'base-type · cardinality single')}
    ${fld('o-def', 'Starts at', `<input class="qe-input" id="o-def" value="${esc(o.id === 'MAXSCORE' ? (maxScore() ?? '') : o.def)}" ${ro ? 'disabled' : ''}>`, ro ? 'Calculated from the questions (ADR 0029).' : o.id === 'MAXSCORE' ? 'Own rules: not calculated any more. Check it.' : 'Reset before every scoring.', 'qti-default-value')}
    <div class="pfield"><span>Shown to</span><span>${['candidate', 'scorer', 'author', 'proctor', 'tutor', 'testConstructor'].map((v) => `<label style="display:inline-flex;gap:3px;margin-right:6px"><input type="checkbox" class="qe-checkbox" data-oview="${v}" ${o.views.includes(v) ? 'checked' : ''}> ${v}</label>`).join('')}</span><span class="help">None ticked: everyone.</span><span class="qn">view</span></div>
    ${fld('o-int', 'Meaning', `<input class="qe-input" id="o-int" value="${esc(o.interp)}">`, '', 'interpretation')}
    ${fld('o-li', 'More about it (link)', `<input class="qe-input" id="o-li" value="${esc(o.longi)}" placeholder="https://…">`, '', 'long-interpretation')}
    <div class="pfield"><span>Normal range</span><span class="row"><input class="qe-input num" id="o-nmin" value="${esc(o.nmin)}" placeholder="0" aria-label="Normal minimum"> to <input class="qe-input num" id="o-nmax" value="${esc(o.nmax === 'auto' ? (maxScore() ?? '') : o.nmax)}" ${o.nmax === 'auto' ? 'disabled' : ''} aria-label="Normal maximum"></span>${o.nmax === 'auto' ? '<span class="help">SCORE’s maximum follows MAXSCORE.</span>' : ''}<span class="qn">normal-minimum · normal-maximum</span></div>
    ${fld('o-mas', 'Pass mark', `<input class="qe-input num" id="o-mas" value="${esc(o.mastery)}">`, 'Between the normal minimum and maximum (OUTCOME-01).', 'mastery-value')}
    ${fld('o-ext', 'Scored outside', `<select class="qe-input" id="o-ext"><option value="">No: these rules set it</option><option value="human" ${o.ext === 'human' ? 'selected' : ''}>By a person</option><option value="externalMachine" ${o.ext === 'externalMachine' ? 'selected' : ''}>By another system</option></select>`, 'Never on a result the rules set (ADR 0032).', 'external-scored')}
    ${fld('o-vref', 'Linked variable', `<input class="qe-input" id="o-vref" value="${esc(o.vref)}">`, 'Free field; the spec does not say what it points to (ADR 0014).', 'variable-identifier-ref')}
    <div class="pfield"><span>Lookup table</span><span>${o.table ? `<button class="qe-btn" type="button" data-otab="${o.id}">Edit the table…</button>` : `<button class="qe-btn" type="button" id="o-addtab">Add a table from number ranges…</button>`}</span><span class="help">Match tables cannot hold real values in QTI (ADR 0014): not offered.</span><span class="qn">qti-interpolation-table</span></div>`;
}
function nodeProps(r) {
  const ro = S.mode === 'standard';
  let h = `<h3>${r.kind === 'rule' ? 'Rule' : r.kind === 'branch' ? 'Branch' : r.kind === 'else' ? 'Otherwise' : r.kind === 'slot' ? 'Empty place' : 'Value'}</h3><div class="explain" id="np-say">${esc(rowSpeech(r))}</div>`;
  if (ro) h += `<p class="help" style="margin:0">Written for you by the standard. <button class="qe-btn" type="button" id="np-tocustom">Edit as own rules…</button></p>`;
  if (r.kind === 'rule' && (r.node.k === 'set' || r.node.k === 'lookup')) h += `<div class="pfield"><label for="np-out">Result</label><select class="qe-input" id="np-out" ${ro ? 'disabled' : ''}>${S.item.outs.filter((o) => r.node.k === 'set' || o.table).map((o) => `<option ${o.id === r.node.out ? 'selected' : ''}>${o.id}</option>`).join('')}</select><span class="qn">identifier</span></div>`;
  if (r.kind === 'rule' && r.node.k === 'cond' && !ro) h += `<div class="row"><button class="qe-btn" type="button" id="np-elif">Add “otherwise, if”</button>${r.node.els ? '' : '<button class="qe-btn" type="button" id="np-else">Add “otherwise”</button>'}</div>`;
  if (r.kind === 'slot') h += `<p class="help" style="margin:0">Needs ${esc(kindText(r.want))}. Press Enter to choose.</p><button class="qe-btn" type="button" id="np-pick" ${ro ? 'disabled' : ''}>Choose…</button>`;
  if (r.kind === 'expr') {
    const c = CATBY[r.node.op]; const t = typeOf(r.node);
    h += `<div class="pfield"><span>Kind</span><span>${esc(c.name)}</span><span class="qn">${r.node.op} · group ${c.g}</span></div><div class="pfield"><span>Gives</span><span>${esc(kindText(t))}</span></div><div class="pfield"><span>Needs here</span><span class="${fits(r.want, t) ? '' : 'err-t'}">${esc(kindText(r.want))}</span></div>`;
    if (!fits(r.want, t) && r.want.k === 'float' && t && t.k === 'int') h += `<button class="qe-btn" type="button" id="np-tofloat">Make it a decimal number (wrap in “as a decimal number”)</button>`;
    if (r.node.op === 'qti-base-value') h += `<div class="pfield"><label for="np-bv">Value</label><input class="qe-input" id="np-bv" value="${esc(r.node.v)}" ${ro ? 'disabled' : ''}></div><div class="pfield"><label for="np-bt">Type</label><select class="qe-input" id="np-bt" ${ro ? 'disabled' : ''}>${Object.keys(BT2K).map((b) => `<option ${r.node.at['base-type'] === b ? 'selected' : ''}>${b}</option>`).join('')}</select><span class="qn">base-type</span></div>`;
    (c.attrs || []).forEach((a) => { if (r.node.op === 'qti-base-value') return; const v = r.node.at[a.n] ?? ''; h += `<div class="pfield"><label for="np-at-${a.n}">${a.n}${a.req ? ' *' : ''}</label>${a.n === 'identifier' ? `<select class="qe-input" id="np-at-${a.n}" data-at="${a.n}" ${ro ? 'disabled' : ''}>${[...S.item.qs.map((q) => q.rid), ...S.item.outs.map((o) => o.id), ...Object.keys(BUILTIN)].map((id) => `<option value="${id}" ${id === v ? 'selected' : ''}>${esc(vname(id))}${Q(id) ? ` (${id})` : ''}</option>`).join('')}</select>` : a.en ? `<select class="qe-input" id="np-at-${a.n}" data-at="${a.n}" ${ro ? 'disabled' : ''}>${a.req ? '' : '<option value="">(default)</option>'}${a.en.map((x) => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('')}</select>` : `<input class="qe-input" id="np-at-${a.n}" data-at="${a.n}" value="${esc(v)}" ${ro ? 'disabled' : ''}>`}${a.v ? '<span class="help">A number, or the name of a variable.</span>' : ''}${a.old ? '<span class="help">Old: use “text appears in text”.</span>' : ''}</div>`; });
    if (c.nul) h += `<div class="explain"><b>Good to know.</b> ${esc(c.nul)}</div>`;
    h += `<div class="explain"><b>No answer?</b> Most values become NULL when there is no answer, and a condition that is NULL counts as <i>not true</i>: its branch is skipped.</div>`;
  }
  return h;
}

// ---------- problems ----------
function allProblems() {
  const ps = [];
  if (S.mode === 'standard') S.item.qs.forEach((q) => { if (q.bt === 'float' && q.sc.mode === 'match') ps.push({ sev: 'w', rule: 'EXPR-03', text: `Question ${q.n} compares a decimal number exactly (21.5 ≠ 21.50000001). Choose “Correct number with a margin”.`, q: q.rid }); });
  if (S.mode === 'custom') { problemsOfRules(S.rules).forEach((p) => ps.push(p)); if (maxScore() == null) ps.push({ sev: 'w', rule: 'ADR 0029', text: 'MAXSCORE is unknown with own rules: set it under Results.' }); else ps.push({ sev: 'n', rule: 'ADR 0029', text: `Own rules: MAXSCORE (${fmt(maxScore())}) is not calculated any more. Check it when you change the rules.`, out: 'MAXSCORE' }); }
  S.item.outs.forEach((o) => { if (o.table && !(S.mode === 'custom' ? S.rules : []).some(function f(r) { return (r.k === 'lookup' && r.out === o.id) || (r.br && r.br.some((b) => b.body.some(f))) || (r.els && r.els.body.some(f)); })) ps.push({ sev: 'w', rule: 'RP-02', text: `${o.id} has a lookup table, but no rule looks it up.`, out: o.id }); });
  return ps;
}
function renderProblems() {
  const ps = allProblems(); const e = ps.filter((p) => p.sev === 'e').length, w = ps.filter((p) => p.sev === 'w').length;
  $('#sb-probs').innerHTML = !e && !w ? `<span class="ok-t">${ico('i-ok')} No problems</span>` : `${e ? `<span class="err-t">${ico('i-error')} ${e} error${e === 1 ? '' : 's'}</span>` : ''} ${w ? `<span class="warn-t">${ico('i-warn')} ${w} warning${w === 1 ? '' : 's'}</span>` : ''}`;
  $('#problems').innerHTML = ps.map((p, k) => `<li><button type="button" class="qe-problem qe-sev-${p.sev === 'e' ? 'error' : p.sev === 'w' ? 'warning' : 'note'}" data-prob="${k}"><span class="qe-problem-sev">${p.sev === 'e' ? ico('i-error') + ' Error' : p.sev === 'w' ? ico('i-warn') + ' Warning' : '○ Note'}</span><span class="qe-problem-msg">${esc(p.text)}</span><span class="qe-problem-place">${esc(p.rule)}</span></button></li>`).join('') || '<li class="muted" style="padding:6px 12px">No problems in this item.</li>';
  $$('#problems [data-prob]').forEach((b) => b.onclick = () => { const p = ps[+b.dataset.prob]; S.view = 'scoring'; if (p.id) { revealRow(p.id); S.focus = p.id; S.sel = { kind: 'node', id: p.id }; } else if (p.out) S.sel = { kind: 'out', id: p.out }; else if (p.q) { S.sel = { kind: 'q', id: p.q }; } render(); const el = p.id ? $(`#row-${p.id}`) : p.q ? $(`#how-${p.q}`) : $(`[data-osel="${p.out}"]`); el && el.focus(); });
}
function revealRow(id) { const rows = flatRows(); const by = Object.fromEntries(rows.map((r) => [r.id, r])); let p = by[id] && by[id].pid ? by[by[id].pid] : null; while (p) { if (p.kind === 'expr') S.openE.add(p.id); else S.closed.delete(p.id); p = p.pid ? by[p.pid] : null; } }

// ---------- render ----------
function renderPath() {
  const d = S.done; const [q1, q2] = S.item.qs;
  d.p1 = d.p1 || (q1.sc.mode === 'map' && qMax(q1) === 2 && Object.values(q1.sc.map.entries).some((v) => +v > 0 && +v < 2));
  d.p2 = d.p2 || (q2.sc.mode === 'tol' && +q2.sc.tol.v === 0.5 && q2.sc.tol.mode === 'absolute');
  d.p3 = d.p3 || (d.p1 && d.p2 && S.mode === 'custom' && S.convertedEqual);
  d.p4 = d.p4 || (S.mode === 'custom' && complete(S.rules) && S.rules.some((r) => r.k === 'cond' && r.els && r.br[0].test.op === 'qti-and' && r.br[0].body.some((b) => b.k === 'set' && b.e.op === 'qti-base-value' && +b.e.v === 3)));
  d.p5 = d.p5 || S.item.outs.some((o) => o.table && o.table.rows.length >= 2) && S.rules.some((r) => r.k === 'lookup');
  $$('#path li').forEach((li) => li.classList.toggle('done', !!d[li.dataset.s]));
}
function render() {
  const a = document.activeElement; const fid = a && a.id; const ss = a && a.selectionStart;
  const desk = $('#desk');
  desk.innerHTML = S.view === 'page' ? pageHTML() : S.view === 'scoring' ? scoringHTML() : `<pre style="margin:16px;padding:12px;background:var(--qe-surface);border:1px solid var(--qe-rule);border-radius:var(--qe-radius);font:11.5px/1.45 var(--qe-font-mono);white-space:pre-wrap" id="xmlpre" tabindex="0" aria-label="XML of the item">${esc(itemXML())}</pre>`;
  $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === S.view)));
  $('#pbody').innerHTML = propsHTML();
  renderProblems(); renderPath(); bind();
  if (fid && document.activeElement === document.body) { const n = document.getElementById(fid); if (n) { n.focus(); try { if (ss != null) n.setSelectionRange(ss, ss); } catch (e) { } } }
}
function setView(v, focus) { closePicker(); S.view = v; render(); if (focus) { const f = $(focus); f && f.focus(); } else desk().focus(); }
const desk = () => { const d = $('#desk'); d.tabIndex = -1; return d; };

// ---------- binding ----------
function bind() {
  $$('[data-door]').forEach((b) => b.onclick = (e) => { e.preventDefault(); const rid = b.dataset.door; S.sel = { kind: 'q', id: rid }; S.open[rid] = true; setView('scoring', `#how-${rid}`); say(`Scoring of Question ${Q(rid).n}. ${scoreLine(Q(rid)).replace(/<[^>]+>/g, '')}.`); });
  if (S.view !== 'scoring') return;
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  on('mode-std', 'onclick', () => toStandard());
  on('mode-cus', 'onclick', () => toCustom());
  on('tocustom', 'onclick', () => toCustom());
  $$('[data-qsel]').forEach((b) => b.onclick = () => { const rid = b.dataset.qsel; S.open[rid] = !S.open[rid]; S.sel = { kind: 'q', id: rid }; render(); $(`[data-qsel="${rid}"]`).focus(); });
  $$('[data-how]').forEach((s) => s.onchange = () => { const q = Q(s.dataset.how); snap(); q.sc.mode = s.value; if (s.value === 'map' && !q.sc.map) fillMap(q); if (s.value === 'tol' && !q.sc.tol) q.sc.tol = { mode: 'absolute', v: 0.5, lo: true, hi: true }; S.open[q.rid] = true; S.sel = { kind: 'q', id: q.rid }; render(); $(`#how-${q.rid}`).focus(); say(`Question ${q.n}: ${s.selectedOptions[0].text}. Maximum ${fmt(qMax(q))}; MAXSCORE ${fmt(maxScore())}.`); });
  $$('[data-pts]').forEach((i) => i.onchange = () => { snap(); Q(i.dataset.pts).sc.pts = Math.max(0, +i.value || 0); render(); say(`MAXSCORE is now ${fmt(maxScore())}.`); });
  $$('[data-me]').forEach((i) => i.onchange = () => { snap(); Q(i.dataset.me).sc.map.entries[i.dataset.key] = i.value === '' ? 0 : +i.value; render(); say(`Points for answer ${i.dataset.key}: ${i.value}. Maximum for the question ${fmt(qMax(Q(i.dataset.me)))}.`); });
  $$('[data-mdef]').forEach((i) => i.onchange = () => { snap(); Q(i.dataset.mdef).sc.map.def = +i.value || 0; render(); });
  $$('[data-mlo]').forEach((i) => i.onchange = () => { snap(); Q(i.dataset.mlo).sc.map.lower = i.value; render(); });
  $$('[data-mup]').forEach((i) => i.onchange = () => { snap(); Q(i.dataset.mup).sc.map.upper = i.value; render(); say(`The question gives at most ${i.value || 'the sum of its best answers'}.`); });
  $$('[data-mfill]').forEach((b) => b.onclick = () => { snap(); fillMap(Q(b.dataset.mfill)); render(); });
  $$('[data-tval]').forEach((i) => i.onchange = () => { snap(); Q(i.dataset.tval).sc.tol.v = Math.max(0, +i.value || 0); render(); say(`Margin ± ${i.value}.`); });
  $$('[data-tmode]').forEach((i) => i.onchange = () => { snap(); Q(i.dataset.tmode).sc.tol.mode = i.value; render(); });
  $$('[data-tcor]').forEach((i) => i.onchange = () => { snap(); Q(i.dataset.tcor).correct = i.value.replace(',', '.'); render(); });
  $$('[data-tbound]').forEach((i) => i.onchange = () => { snap(); const t = Q(i.dataset.tbound).sc.tol; t.lo = t.hi = i.checked; render(); });
  $$('[data-osel]').forEach((b) => b.onclick = () => { S.sel = { kind: 'out', id: b.dataset.osel }; render(); $(`[data-osel="${b.dataset.osel}"]`).focus(); });
  $$('[data-otab]').forEach((b) => b.onclick = () => { S.open['T_' + b.dataset.otab] = !S.open['T_' + b.dataset.otab]; render(); const f = $('#ts-0'); f && f.focus(); });
  on('addout', 'onclick', () => addOutcomeDialog());
  on('addctx', 'onclick', () => { const id = 'TEST_FORM'; if (!S.item.ctx.some((c) => c.id === id)) { snap(); S.item.ctx.push({ id, bt: 'identifier' }); render(); say('Context variable TEST_FORM added (filled in by the delivery system).'); } });
  // table editor
  const tabOut = S.item.outs.find((o) => S.open['T_' + o.id] && o.table);
  if (tabOut) {
    $$('[data-tsrc]').forEach((i) => i.onchange = () => { snap(); tabOut.table.rows[+i.dataset.tsrc].src = i.value; renderLight(); });
    $$('[data-ttgt]').forEach((i) => i.onchange = () => { snap(); tabOut.table.rows[+i.dataset.ttgt].tgt = i.value; renderLight(); });
    $$('[data-tdel]').forEach((b) => b.onclick = () => { snap(); tabOut.table.rows.splice(+b.dataset.tdel, 1); render(); });
    on('trow', 'onclick', () => { snap(); tabOut.table.rows.push({ src: '0', tgt: '0' }); render(); $(`#ts-${tabOut.table.rows.length - 1}`).focus(); });
    on('tdef', 'onchange', (e) => { snap(); tabOut.table.def = e.target.value; renderLight(); });
  }
  // outcome props
  if (S.sel && S.sel.kind === 'out') bindOutProps(OUT(S.sel.id));
  // tester
  $$('[data-t1]').forEach((c) => c.onchange = () => { const t = S.tester.RESPONSE_1; const id = c.dataset.t1; if (c.checked && !t.includes(id)) t.push(id); if (!c.checked) t.splice(t.indexOf(id), 1); });
  on('t2', 'oninput', (e) => { S.tester.RESPONSE_2 = e.target.value; });
  $$('[data-preset]').forEach((b) => b.onclick = () => { const p = b.dataset.preset; S.tester.RESPONSE_1 = p === 'all' ? ['B', 'C'] : p === 'one' ? ['B'] : []; S.tester.RESPONSE_2 = p === 'none' ? '' : '21.7'; runTester(); $(`[data-preset="${p}"]`).focus(); });
  on('trun', 'onclick', () => { runTester(); $('#trun').focus(); });
  on('tshow', 'onchange', (e) => { S.tester.on = e.target.checked; render(); $('#tshow').focus(); });
  $$('.tester input').forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runTester(); } }));
  // rules bar
  on('addrule', 'onclick', () => { const r = flatRows().find((x) => x.id === S.focus && x.kind === 'rule'); openPicker(r || null, 'addrule', $('#addrule')); });
  on('wrapif', 'onclick', () => wrapInIf());
  on('readrule', 'onclick', () => readRule());
  on('collapseall', 'onclick', () => { flatRows().forEach((r) => { if (r.kind === 'rule' && r.node.k === 'cond') S.closed.add(r.id); }); S.openE.clear(); render(); });
  on('expandall', 'onclick', () => { S.closed.clear(); flatRows().forEach((r) => { if (r.kind === 'expr' && r.hasKids) S.openE.add(r.id); }); render(); });
  // tree
  $$('#tree [role="treeitem"]').forEach((li) => {
    li.onclick = (e) => { setFocusRow(li.dataset.row, e.shiftKey); if (e.target.closest('.tw')) toggle(li.dataset.row); };
    li.ondblclick = () => activate(li.dataset.row);
    li.onkeydown = treeKey;
  });
  // node props
  bindNodeProps();
}
function renderLight() { const a = document.activeElement && document.activeElement.id; renderProblems(); renderPath(); const mc = $('#maxcell'); if (mc) mc.textContent = maxScore() != null ? fmt(maxScore()) : 'unknown'; }
function fillMap(q) { q.sc.map = { entries: Object.fromEntries(q.choices.map(([id]) => [id, q.correct.includes(id) ? 1 : 0])), def: 0, lower: '0', upper: '', cs: false }; }

function bindOutProps(o) {
  const on = (id, fn) => { const e = $('#' + id); if (e) e.onchange = fn; };
  on('o-kind', (e) => { snap(); o.bt = e.target.value; render(); });
  on('o-def', (e) => { snap(); if (o.id === 'MAXSCORE') OUT('MAXSCORE').manual = e.target.value === '' ? null : +e.target.value; else o.def = e.target.value; render(); $('#o-def').focus(); say(`${o.id} starts at ${e.target.value || 'nothing'}.`); });
  on('o-int', (e) => { o.interp = e.target.value; });
  on('o-li', (e) => { o.longi = e.target.value; });
  on('o-nmin', (e) => { o.nmin = e.target.value; renderLight(); });
  on('o-nmax', (e) => { o.nmax = e.target.value; renderLight(); });
  on('o-mas', (e) => { o.mastery = e.target.value; renderLight(); });
  on('o-ext', (e) => { if (e.target.value && (S.mode === 'standard' ? ['SCORE'] : setsOf(S.rules)).includes(o.id)) { e.target.value = ''; say(`Not possible: the rules set ${o.id}, so it cannot be scored outside (ADR 0032).`); return; } o.ext = e.target.value; });
  on('o-vref', (e) => { o.vref = e.target.value; });
  $$('[data-oview]').forEach((c) => c.onchange = () => { o.views = $$('[data-oview]').filter((x) => x.checked).map((x) => x.dataset.oview); });
  const at = $('#o-addtab'); if (at) at.onclick = () => { snap(); o.table = { rows: [{ src: '1', tgt: '1' }], def: '' }; S.open['T_' + o.id] = true; render(); $('#ts-0').focus(); };
}
function setsOf(rules) { const out = []; walk(rules, (r) => { if (r.kind === 'rule' && (r.node.k === 'set' || r.node.k === 'lookup')) out.push(r.node.out); }); return out; }

// ---------- layer switching ----------
function toCustom() {
  if (S.mode === 'custom') return;
  openDialog(`<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:560px"><div class="qe-dialog-title" id="dlg-t">Score with your own rules</div><div class="qe-dialog-body">
    <table class="carry"><thead><tr><th>What</th><th>After the change</th><th>Why</th></tr></thead><tbody>
    <tr><td>The score</td><td>exactly the same: your rules start as a copy of the standard</td><td>Nothing is lost.</td></tr>
    <tr><td>New questions</td><td>not added to the score automatically</td><td>You decide the rules now (ADR 0029 §4).</td></tr>
    <tr><td>MAXSCORE</td><td>stays at ${fmt(maxScore())}, no longer calculated</td><td>Own rules can give any maximum.</td></tr>
    <tr><td>Going back</td><td>one click, as long as the rules are still the standard</td><td>Otherwise you see what would be lost first.</td></tr></tbody></table></div>
    <div class="qe-dialog-buttons"><button class="qe-btn qe-btn-default" type="button" id="dlg-ok">Use own rules</button><button class="qe-btn" type="button" id="dlg-cancel">Cancel</button></div></div>`);
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    snap(); const before = itemXML(); const ms = maxScore();
    S.rules = standardRules(); S.lastGood = clone(S.rules); S.mode = 'custom'; OUT('MAXSCORE').manual = ms;
    S.convertedEqual = rpPart(itemXML()) === rpPart(before);
    closeDialog(document.body); S.view = 'scoring'; S.focus = S.rules[0].id; S.sel = { kind: 'node', id: S.focus }; render(); $(`#row-${S.focus}`).focus();
    say(`Own rules: ${S.rules.length} rules, the same as the standard. The response processing in the XML is ${S.convertedEqual ? 'unchanged' : 'changed'}.`);
  };
  $('#dlg-ok').focus();
}
const rpPart = (x) => (x.match(/<qti-response-processing>[\s\S]*<\/qti-response-processing>/) || [''])[0];
function toStandard() {
  if (S.mode === 'standard') return;
  if (isStandardEquivalent()) { snap(); S.mode = 'standard'; S.rules = []; OUT('MAXSCORE').manual = undefined; render(); $('#mode-std').focus(); say('Back to points per question. Nothing was lost: your rules were the standard.'); return; }
  const extra = S.rules.map(ruleSay);
  openDialog(`<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:560px"><div class="qe-dialog-title" id="dlg-t">Back to points per question?</div><div class="qe-dialog-body"><p style="margin:0">Your rules do more than the standard. Going back <b>replaces</b> them with the sum of the questions. These rules would be gone:</p><ol style="margin:0">${extra.map((t) => `<li>${esc(t)}</li>`).join('')}</ol><p class="help" style="margin:0">Ctrl+Z brings them back.</p></div>
    <div class="qe-dialog-buttons"><button class="qe-btn" type="button" id="dlg-ok">Replace my rules</button><button class="qe-btn qe-btn-default" type="button" id="dlg-cancel">Keep my rules</button></div></div>`);
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { snap(); S.mode = 'standard'; S.rules = []; OUT('MAXSCORE').manual = undefined; closeDialog(document.body); render(); $('#mode-std').focus(); say('Back to points per question. Ctrl+Z restores your rules.'); };
  $('#dlg-cancel').focus();
}

// ---------- tree interaction ----------
function setFocusRow(id, extend) {
  const rows = flatRows(); const r = rows.find((x) => x.id === id);
  if (extend && r && r.kind === 'rule') { const cur = rows.find((x) => x.id === S.focus); if (cur && cur.kind === 'rule' && cur.list === r.list) { const a = Math.min(cur.index, r.index), b = Math.max(cur.index, r.index); S.range = r.list.slice(a, b + 1).map((x) => x.id); } }
  else S.range = [];
  S.focus = id; S.sel = { kind: 'node', id };
  $$('#tree [role="treeitem"]').forEach((li) => { const on = li.dataset.row === id || S.range.includes(li.dataset.row); li.setAttribute('aria-selected', String(on)); li.classList.toggle('insel', S.range.includes(li.dataset.row)); li.tabIndex = li.dataset.row === id ? 0 : -1; });
  const li = $(`#row-${id}`); li && li.focus();
  $('#pbody').innerHTML = propsHTML(); bindNodeProps();
}
function toggle(id) { const r = flatRows().find((x) => x.id === id); if (!r || !r.hasKids) return; if (r.kind === 'expr') { S.openE.has(id) ? S.openE.delete(id) : S.openE.add(id); } else { S.closed.has(id) ? S.closed.delete(id) : S.closed.add(id); } rerenderTree(id); }
function rerenderTree(focusId) { const t = $('#tree'); if (!t) { render(); return; } t.innerHTML = treeHTML(); $$('#tree [role="treeitem"]').forEach((li) => { li.onclick = (e) => { setFocusRow(li.dataset.row, e.shiftKey); if (e.target.closest('.tw')) toggle(li.dataset.row); }; li.ondblclick = () => activate(li.dataset.row); li.onkeydown = treeKey; }); const f = $(`#row-${focusId}`); f && f.focus(); }
function treeKey(e) {
  const id = e.currentTarget.dataset.row; const rows = flatRows(); const vis = rows.filter((r) => r.vis); const i = vis.findIndex((r) => r.id === id); const r = vis[i]; const ro = S.mode === 'standard';
  const k = e.key, ctrl = e.ctrlKey || e.metaKey;
  const go = (j) => { const n = vis[Math.max(0, Math.min(vis.length - 1, j))]; setFocusRow(n.id, false); };
  if (k === 'ArrowDown' && e.shiftKey && !e.altKey) { e.preventDefault(); const sib = r.kind === 'rule' && r.list[r.index + 1]; if (sib) { const start = S.range.length ? S.range[0] : id; const list = r.list; const a = list.findIndex((x) => x.id === start); const b = r.index + 1; S.range = list.slice(Math.min(a, b), Math.max(a, b) + 1).map((x) => x.id); S.focus = sib.id; rerenderTree(sib.id); $('#pbody').innerHTML = propsHTML(); say(`${S.range.length} rules selected.`); } return; }
  if (k === 'ArrowDown' && !e.altKey) { e.preventDefault(); go(i + 1); return; }
  if (k === 'ArrowUp' && !e.altKey) { e.preventDefault(); go(i - 1); return; }
  if (k === 'Home') { e.preventDefault(); go(0); return; }
  if (k === 'End') { e.preventDefault(); go(vis.length - 1); return; }
  if (k === 'ArrowRight') { e.preventDefault(); if (r.hasKids && !r.open) toggle(id); else if (r.hasKids) go(i + 1); return; }
  if (k === 'ArrowLeft') { e.preventDefault(); if (r.hasKids && r.open) toggle(id); else if (r.pid) setFocusRow(r.pid); return; }
  if (ctrl && e.shiftKey && (k === 'R' || k === 'r')) { e.preventDefault(); readRule(); return; }
  if (ctrl && !e.shiftKey && (k === 'z' || k === 'Z')) { e.preventDefault(); undo(); return; }
  if (ro && ['Enter', 'Insert', 'Delete', 'Backspace'].includes(k) || ro && ctrl && e.shiftKey && ['I', 'i', 'W', 'w'].includes(k)) { e.preventDefault(); say('These rules are written for you. Switch to Own rules to change them (the button “Edit as own rules”).'); return; }
  if (k === 'Enter') { e.preventDefault(); activate(id); return; }
  if (k === 'F10' && e.shiftKey || k === 'ContextMenu') { e.preventDefault(); rowMenu(r); return; }
  if (k === 'Insert') { e.preventDefault(); insertAfter(r); return; }
  if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); removeRow(r); return; }
  if (e.altKey && e.shiftKey && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); moveRule(r, k === 'ArrowUp' ? -1 : 1); return; }
  if (ctrl && e.shiftKey && (k === 'I' || k === 'i')) { e.preventDefault(); wrapInIf(); return; }
  if (ctrl && e.shiftKey && (k === 'W' || k === 'w')) { e.preventDefault(); if (r.kind === 'expr') openPicker(r, 'wrap'); return; }
}
function activate(id) {
  const r = flatRows().find((x) => x.id === id); if (!r) return;
  if (S.mode === 'standard') { say('Written for you. Use “Edit as own rules” to change it.'); return; }
  if (r.kind === 'slot' || r.kind === 'expr') { openPicker(r, 'replace'); return; }
  if (r.kind === 'rule' && (r.node.k === 'set' || r.node.k === 'lookup')) { const f = $('#np-out'); f && f.focus(); say('Choose which result this rule sets (in Properties).'); return; }
  if (r.kind === 'branch') { setFocusRow(r.node.test.id); return; }
  toggle(id);
}
function nodeRef(r) { // returns {get, set} to replace the expression in its holder
  const h = r.holder;
  if (h.rule) return (e) => { h.rule.e = e; };
  if (h.branch) return (e) => { h.branch.test = e; };
  if (h.expr) return (e) => { h.expr.a[h.index] = e; };
}
function afterEdit(focusId, msg) { changedRules(); render(); revealRow(focusId); rerenderTree(focusId); setFocusRow(focusId); if (msg) say(msg); }
function placeExpr(r, e) {
  snap(); nodeRef(r)(e);
  const firstSlot = (x) => { if (x.op === 'slot') return x; for (const c of x.a || []) { const s = firstSlot(c); if (s) return s; } return null; };
  const s = firstSlot(e); if (s && e.a && e.a.length) S.openE.add(e.id); // open only what still needs filling
  afterEdit(s ? s.id : e.id, `${plainSay(e)}.${s ? ' Next: choose ' + kindText(flatRows().find((x) => x.id === s.id)?.want) + '.' : ''}`);
}
function insertAfter(r) {
  if (r.kind === 'expr' || r.kind === 'slot') {
    const h = r.holder; if (h && h.expr) { const c = CATBY[h.expr.op]; if (c.ops && (c.ops.max == null || h.expr.a.length < c.ops.max)) { snap(); const s = E.slot(); h.expr.a.splice(h.index + 1, 0, s); afterEdit(s.id, `Added a place for one more ${kindText(wantOf(h.expr.op, h.index + 1, h.expr.a))}.`); return; } }
    say('Here you can only replace the value (Enter).'); return;
  }
  openPicker(r, 'addrule');
}
function addRule(after, k) {
  snap(); const out = S.item.outs[0].id;
  const n = k === 'set' ? R.set(out, E.slot()) : k === 'cond' ? R.cond(E.slot(), [], null) : k === 'lookup' ? R.look((S.item.outs.find((o) => o.table) || {}).id || '', E.slot()) : k === 'exit' ? { id: nid(), k: 'exit' } : { id: nid(), k: 'frag', name: 'Group', body: [] };
  let list = S.rules, idx = list.length;
  if (after) { if (after.kind === 'rule') { list = after.list; idx = after.index + 1; } else if (after.kind === 'branch') { list = after.node.body; idx = list.length; } else if (after.kind === 'else') { list = after.node.body; idx = list.length; } }
  list.splice(idx, 0, n);
  const focus = n.k === 'set' || n.k === 'lookup' ? n.e.id : n.k === 'cond' ? n.br[0].test.id : n.id;
  afterEdit(focus, `Rule added: ${ruleSay(n)}.`);
}
function removeRow(r) {
  if (r.kind === 'expr') { snap(); const s = E.slot(); nodeRef(r)(s); afterEdit(s.id, 'Emptied. Choose a new value, or Ctrl+Z.'); return; }
  if (r.kind === 'slot') { const h = r.holder; if (h && h.expr) { const c = CATBY[h.expr.op]; if (c.ops && h.expr.a.length > Math.max(1, c.ops.min)) { snap(); h.expr.a.splice(h.index, 1); afterEdit(h.expr.id, 'Place removed.'); return; } } say('This place is needed. Choose a value (Enter).'); return; }
  if (r.kind === 'rule') { snap(); const ids = S.range.length ? S.range : [r.node.id]; const list = r.list; for (const id of ids) { const j = list.findIndex((x) => x.id === id); if (j >= 0) list.splice(j, 1); } S.range = []; const next = list[Math.min(r.index, list.length - 1)]; afterEdit(next ? next.id : (r.pid || (S.rules[0] || {}).id), `Removed ${ids.length} rule${ids.length === 1 ? '' : 's'}. Ctrl+Z brings ${ids.length === 1 ? 'it' : 'them'} back.`); return; }
  if (r.kind === 'branch' && r.bi > 0) { snap(); r.rule.br.splice(r.bi, 1); afterEdit(r.rule.id, 'Branch removed.'); return; }
  if (r.kind === 'else') { snap(); r.rule.els = null; afterEdit(r.rule.id, '“Otherwise” removed.'); return; }
  say('Remove the whole rule instead (select the rule row).');
}
function moveRule(r, d) {
  if (r.kind !== 'rule') { say('Only whole rules move. Select the rule row.'); return; }
  const j = r.index + d; if (j < 0 || j >= r.list.length) { say(d < 0 ? 'Already the first rule here.' : 'Already the last rule here.'); return; }
  snap(); const [x] = r.list.splice(r.index, 1); r.list.splice(j, 0, x); afterEdit(x.id, `Moved to place ${j + 1} of ${r.list.length}. Rules run from top to bottom.`);
}
function wrapInIf() {
  const rows = flatRows(); const cur = rows.find((x) => x.id === S.focus);
  if (!cur || cur.kind !== 'rule') { say('Select one or more rules first (Shift+↓ selects more).'); return; }
  const ids = S.range.length ? S.range : [cur.id]; const list = cur.list;
  const idxs = ids.map((id) => list.findIndex((x) => x.id === id)).sort((a, b) => a - b);
  snap(); const picked = idxs.map((j) => list[j]);
  const n = R.cond(E.slot(), [R.set('SCORE', E.slot())], picked);
  list.splice(idxs[0], idxs.length, n); S.range = [];
  afterEdit(n.br[0].test.id, `Put ${picked.length} rule${picked.length === 1 ? '' : 's'} under “Otherwise”. Now choose the condition (Enter).`);
}
function readRule() {
  const rows = flatRows(); let r = rows.find((x) => x.id === S.focus); const by = Object.fromEntries(rows.map((x) => [x.id, x]));
  while (r && !(r.kind === 'rule' && r.lvl === 0)) r = r.pid ? by[r.pid] : null;
  if (!r) { say('Select a rule.'); return; } const txt = ruleSay(r.node) + '.'; say(txt); const np = $('#np-say'); if (np) np.textContent = txt;
}
function rowMenu(r) {
  const items = [];
  if (r.kind === 'expr' || r.kind === 'slot') { items.push(['Change… (Enter)', () => openPicker(r, 'replace')]); if (r.kind === 'expr') items.push(['Wrap in… (Ctrl+Shift+W)', () => openPicker(r, 'wrap')]); items.push(['Empty it (Delete)', () => removeRow(r)]); items.push(['Add one more here (Insert)', () => insertAfter(r)]); }
  if (r.kind === 'rule') { items.push(['Add a rule after (Insert)', () => openPicker(r, 'addrule')], ['Put in “If … otherwise” (Ctrl+Shift+I)', wrapInIf], ['Move up (Alt+Shift+↑)', () => moveRule(r, -1)], ['Move down (Alt+Shift+↓)', () => moveRule(r, 1)], ['Read aloud (Ctrl+Shift+R)', readRule], ['Remove (Delete)', () => removeRow(r)]); }
  if (r.kind === 'branch' || r.kind === 'else') items.push(['Add a rule inside', () => openPicker(r, 'addrule')], ['Remove', () => removeRow(r)]);
  const li = $(`#row-${r.id}`); const host = $('#win'); const rr = li.getBoundingClientRect(), w = host.getBoundingClientRect();
  const m = document.createElement('ul'); m.className = 'qe-menu ctxmenu'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'Actions'); m.style.left = (rr.left - w.left + 40) + 'px'; m.style.top = (rr.bottom - w.top) + 'px';
  m.innerHTML = items.map(([t], i) => `<li class="qe-menuitem" role="menuitem" tabindex="-1" data-i="${i}">${esc(t)}</li>`).join(''); host.appendChild(m);
  const its = $$('[role="menuitem"]', m); its[0].focus();
  const close = (back) => { m.remove(); if (back) li.focus(); };
  m.onkeydown = (e) => { const j = its.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); its[(j + (e.key === 'ArrowDown' ? 1 : -1) + its.length) % its.length].focus(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); } if (e.key === 'Enter') { e.preventDefault(); const f = items[j][1]; close(false); f(); } };
  its.forEach((x, j) => x.onclick = () => { close(false); items[j][1](); });
}
function bindNodeProps() {
  const r = S.sel && S.sel.kind === 'node' && flatRows().find((x) => x.id === S.sel.id); if (!r) return;
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  on('np-tocustom', 'onclick', toCustom);
  on('np-pick', 'onclick', () => openPicker(r, 'replace'));
  on('np-out', 'onchange', (e) => { snap(); r.node.out = e.target.value; afterEdit(r.id, ruleSay(r.node)); });
  on('np-elif', 'onclick', () => { snap(); const b = { id: nid(), test: E.slot(), body: [] }; r.node.br.push(b); afterEdit(b.test.id, 'Added “otherwise, if”. Choose its condition.'); });
  on('np-else', 'onclick', () => { snap(); r.node.els = { id: nid(), body: [] }; afterEdit(r.node.els.id, 'Added “otherwise”. Insert adds a rule inside.'); });
  on('np-tofloat', 'onclick', () => { snap(); const w = E.op('qti-integer-to-float', [r.node]); nodeRef(r)(w); afterEdit(w.id, 'Wrapped in “as a decimal number”.'); });
  on('np-bv', 'onchange', (e) => { snap(); r.node.v = e.target.value; afterEdit(r.id); $('#np-bv').focus(); });
  on('np-bt', 'onchange', (e) => { snap(); r.node.at['base-type'] = e.target.value; afterEdit(r.id); });
  $$('[data-at]').forEach((i) => i.onchange = () => { snap(); if (i.value === '') delete r.node.at[i.dataset.at]; else r.node.at[i.dataset.at] = i.value; afterEdit(r.id); const n = $(`[data-at="${i.dataset.at}"]`); n && n.focus(); });
}

// ---------- the picker (typed: only what fits this place) ----------
function closePicker() { const p = $('#picker'); if (p) p.remove(); S.pick = null; }
function openPicker(r, mode, anchor) {
  closePicker();
  const want = r && (r.kind === 'slot' || r.kind === 'expr') ? r.want : null;
  const cur = r && r.kind === 'expr' ? typeOf(r.node) : null;
  const host = $('#win'); const a = anchor || (r ? $(`#row-${r.id}`) : $('#addrule')); const ar = a.getBoundingClientRect(), w = host.getBoundingClientRect();
  const p = document.createElement('div'); p.className = 'picker'; p.id = 'picker'; p.setAttribute('role', 'dialog');
  const title = mode === 'addrule' ? 'Add a rule' : mode === 'wrap' ? `Wrap “${plainSay(r.node)}” in …` : `Choose ${kindText(want)}`;
  p.setAttribute('aria-label', title);
  p.style.left = Math.max(8, Math.min(ar.left - w.left + 40, w.width - 480)) + 'px'; p.style.top = Math.min(ar.bottom - w.top + 2, w.height - 480) + 'px';
  p.innerHTML = `<div class="ph">${esc(title)}</div><div class="ps"><input class="qe-input" id="pk-q" role="combobox" aria-expanded="true" aria-controls="pk-list" aria-autocomplete="list" aria-label="Search by name or QTI name" placeholder="Search: “sum”, “correct”, “qti-equal”, or type a number"></div><ul role="listbox" id="pk-list" aria-label="${esc(title)}"></ul><div class="pf"><label><input type="checkbox" class="qe-checkbox" id="pk-all"> Show what does not fit here</label><span style="margin-left:auto">↑↓ Enter · Esc</span></div>`;
  host.appendChild(p); S.pick = { r, mode, act: 0 };
  const input = $('#pk-q');
  const build = () => {
    const q = input.value.trim().toLowerCase(); const all = $('#pk-all').checked; let opts = [];
    if (mode === 'addrule') opts = RULES.map((x) => ({ label: x.name, qn: x.q, ok: true, run: () => addRule(r, x.k) }));
    else {
      const num = /^-?\d+([.,]\d+)?$/.test(q);
      if (num && mode === 'replace') { const v = q.replace(',', '.'); const bt = want && want.k === 'int' ? 'integer' : 'float'; opts.push({ label: `the number ${v}`, qn: `qti-base-value base-type="${bt}"`, ok: true, grp: 'Typed', run: () => placeExpr(r, E.num(v, bt)) }); }
      if (mode === 'replace' && (q === 'yes' || q === 'no' || q === 'true' || q === 'false')) opts.push({ label: q === 'yes' || q === 'true' ? 'yes (true)' : 'no (false)', qn: 'qti-base-value base-type="boolean"', ok: true, grp: 'Typed', run: () => placeExpr(r, { id: nid(), op: 'qti-base-value', at: { 'base-type': 'boolean' }, v: String(q === 'yes' || q === 'true') }) });
      if (mode === 'replace') quickValues().forEach((v) => { const e = v.make(); const t = typeOf(e); opts.push({ label: v.label, qn: v.q, ok: fits(want, t), why: `gives ${kindText(t)}`, grp: 'Values in this item', run: () => placeExpr(r, v.make()), sub: v.sub }); });
      CAT.filter((c) => !c.leaf || c.leaf === 'const').forEach((c) => {
        let ok, why = '';
        if (c.test) { ok = false; why = 'test scoring only (step 8, EXPR-02)'; }
        else if (c.keep) { ok = false; why = 'kept when imported; cannot be made here'; }
        else if (mode === 'wrap') { const w0 = c.args ? c.args[0] : c.ops; const res = typeOf({ op: c.q, a: [r.node], at: {} }); ok = !!w0 && fits(w0, cur) && fits(want, res); why = !w0 ? 'has no operand' : !fits(w0, cur) ? `takes ${kindText(w0)}` : `gives ${kindText(res)}`; }
        else { const res = c.leaf === 'const' ? { k: 'any', c: 's' } : typeOf({ op: c.q, a: [], at: {} }); ok = fits(want, res); why = `gives ${kindText(res)}`; }
        opts.push({ label: c.name, qn: c.q, ok, why, grp: GROUPS[c.g], run: () => { if (mode === 'wrap') { snap(); const n = newExpr(c.q); if (n.a.length) n.a[0] = r.node; else n.a = [r.node]; nodeRef(r)(n); S.openE.add(n.id); afterEdit(n.id, `Wrapped: ${plainSay(n)}.`); } else if (c.q === 'qti-base-value') { placeExpr(r, E.num(want && want.k === 'int' ? '0' : '0', want && want.k === 'int' ? 'integer' : 'float')); } else placeExpr(r, newExpr(c.q)); } });
      });
    }
    if (q && !/^-?\d/.test(q)) opts = opts.filter((o) => (o.label + ' ' + o.qn + ' ' + (o.grp || '')).toLowerCase().includes(q));
    const hidden = opts.filter((o) => !o.ok).length; if (!all) opts = opts.filter((o) => o.ok);
    S.pick.opts = opts; S.pick.act = Math.min(S.pick.act, Math.max(0, opts.length - 1));
    let g = null; const L = $('#pk-list');
    L.innerHTML = opts.map((o, i) => { const head = o.grp !== g ? (g = o.grp, `<li role="presentation" class="grp">${esc(o.grp || '')}</li>`) : ''; return `${head}<li role="option" id="pk-o-${i}" aria-selected="${i === S.pick.act}" ${o.ok ? '' : 'aria-disabled="true"'} data-i="${i}"><span>${esc(o.label)}${o.sub ? ` <span class="muted">· ${esc(o.sub)}</span>` : ''}</span><code>${esc(o.qn)}</code>${o.ok ? '' : `<small>Does not fit: ${esc(o.why)}; this place needs ${esc(kindText(want))}.</small>`}</li>`; }).join('') || `<li class="grp">Nothing found${hidden ? ` that fits (${hidden} hidden)` : ''}.</li>`;
    $('#pk-all').nextSibling.textContent = ` Show what does not fit here (${hidden})`;
    input.setAttribute('aria-activedescendant', opts.length ? `pk-o-${S.pick.act}` : '');
    $$('[role="option"]', L).forEach((li) => li.onclick = () => choose(+li.dataset.i));
  };
  const choose = (i) => { const o = S.pick.opts[i]; if (!o) return; if (!o.ok) { say(`Does not fit: ${o.why}.`); return; } closePicker(); o.run(); };
  input.oninput = () => { S.pick.act = 0; build(); };
  $('#pk-all').onchange = build;
  p.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = S.pick.opts.length; if (!n) return; S.pick.act = (S.pick.act + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; $$('#pk-list [role="option"]').forEach((li) => li.setAttribute('aria-selected', String(+li.dataset.i === S.pick.act))); input.setAttribute('aria-activedescendant', `pk-o-${S.pick.act}`); const a2 = $(`#pk-o-${S.pick.act}`); a2 && a2.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); choose(S.pick.act); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePicker(); const back = r ? $(`#row-${r.id}`) : $('#addrule'); back && back.focus(); }
    if (e.key === 'Tab') { e.preventDefault(); const f = [input, $('#pk-all')]; f[(f.indexOf(document.activeElement) + 1) % 2].focus(); }
  };
  build(); input.focus();
}

// ---------- dialogs ----------
let dlgBack = null;
function openDialog(html) { dlgBack = document.activeElement; const sc = $('#scrim'); sc.innerHTML = html; sc.hidden = false; const d = $('[role="dialog"]', sc); d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialog(); } if (e.key === 'Tab') { const f = $$('button, input, select', d).filter((x) => !x.disabled); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } }); return d; }
function closeDialog(target) { const sc = $('#scrim'); sc.hidden = true; sc.innerHTML = ''; const t = target || dlgBack; if (t && t !== document.body && document.body.contains(t)) t.focus(); }
function addOutcomeDialog() {
  openDialog(`<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:520px"><div class="qe-dialog-title" id="dlg-t">Add a result</div><div class="qe-dialog-body">
    <label class="qe-field"><span>Name</span><input class="qe-input" id="ao-id" value="GRADE" aria-describedby="ao-err"><span class="err" id="ao-err"></span></label>
    <label class="qe-field"><span>Kind</span><select class="qe-input" id="ao-kind"><option value="float">number</option><option value="integer">whole number</option><option value="boolean">yes/no</option><option value="identifier">choice</option></select></label>
    <label class="qe-field"><span>Shown to</span><select class="qe-input" id="ao-view"><option value="">everyone</option><option value="candidate" selected>the student</option><option value="scorer">scorers</option><option value="author">authors only</option></select></label>
    <fieldset class="qe-fieldset" style="border:0;padding:0;margin:0"><legend style="font-weight:600;font-size:var(--qe-fs-m)">How it gets its value</legend>
      <label class="qe-choice"><input type="radio" name="ao-how" value="table" checked><span>From SCORE, with a table of ranges (e.g. a grade)</span><small>A lookup table plus one rule after the scoring.${S.mode === 'standard' ? ' The scoring then becomes “own rules” (same score; MAXSCORE stays as it is).' : ''}</small></label>
      <label class="qe-choice"><input type="radio" name="ao-how" value="rule"><span>From my own rules</span></label>
      <label class="qe-choice"><input type="radio" name="ao-how" value="ext"><span>Scored outside the item (person or other system)</span></label></fieldset></div>
    <div class="qe-dialog-buttons"><button class="qe-btn qe-btn-default" type="button" id="dlg-ok">Add</button><button class="qe-btn" type="button" id="dlg-cancel">Cancel</button></div></div>`);
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    const id = $('#ao-id').value.trim();
    if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(id) || declOf(id) || ['completionStatus', 'numAttempts', 'duration', 'QTI_CONTEXT'].includes(id)) { $('#ao-err').textContent = 'Use a new name that starts with a letter (DECL-01).'; $('#ao-id').setAttribute('aria-invalid', 'true'); $('#ao-id').focus(); return; }
    const how = $('input[name="ao-how"]:checked').value;
    snap(); const o = { id, bt: $('#ao-kind').value, card: 'single', def: '', views: $('#ao-view').value ? [$('#ao-view').value] : [], interp: how === 'table' ? 'Grade from 1 to 10' : '', longi: '', nmin: '', nmax: '', mastery: '', ext: how === 'ext' ? 'human' : '', vref: '', table: null };
    if (how === 'table') { o.table = { rows: [{ src: '3', tgt: '10' }, { src: '2', tgt: '7.5' }, { src: '1', tgt: '5.5' }], def: '1' }; S.open['T_' + id] = true; }
    S.item.outs.push(o);
    if (how === 'table') { if (S.mode === 'standard') { S.rules = standardRules(); OUT('MAXSCORE').manual = maxScore(); S.mode = 'custom'; } S.rules.push(R.look(id, E.v('SCORE'))); changedRules(); }
    closeDialog(document.body); S.sel = { kind: 'out', id }; render(); const f = $('#ts-0') || $(`[data-osel="${id}"]`); f && f.focus();
    say(how === 'table' ? `${id} added, with a table from SCORE and a rule at the end: “Look up ${id} in its table, using SCORE”. Edit the ranges now.` : `${id} added.`);
  };
  $('#ao-id').focus();
}

// ---------- global ----------
function wire() {
  $$('[data-view]').forEach((b) => b.onclick = () => { setView(b.dataset.view); b.focus(); });
  $('#qnbtn').onclick = (e) => { S.qn = !S.qn; $('#win').classList.toggle('show-qn', S.qn); e.currentTarget.setAttribute('aria-pressed', String(S.qn)); };
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === '4' || e.key === '$' || e.code === 'Digit4')) { e.preventDefault(); setView('scoring', '#mode-std'); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && $('#scrim').hidden && !e.target.closest('input, textarea, [role="treeitem"]')) { e.preventDefault(); undo(); }
  });
  document.addEventListener('pointerdown', (e) => { if (S.pick && !e.target.closest('#picker')) closePicker(); const m = $('.ctxmenu'); if (m && !m.contains(e.target)) m.remove(); });
  $('#fillone').onclick = () => FILL[$('#fillsel').value]();
  $('#fillall').onclick = () => { ['1', '2', '3', '4', '5', '6'].forEach((k) => FILL[k]()); say('All six paths filled in.'); };
}
const FILL = {
  1() { const q = Q('RESPONSE_1'); snap(); q.sc.mode = 'map'; fillMap(q); q.sc.map.entries.A = -1; q.sc.map.upper = '2'; S.view = 'scoring'; S.open.RESPONSE_1 = true; render(); },
  2() { const q = Q('RESPONSE_2'); snap(); q.sc.mode = 'tol'; q.sc.tol = { mode: 'absolute', v: 0.5, lo: true, hi: true }; S.view = 'scoring'; S.open.RESPONSE_2 = true; render(); },
  3() { if (S.mode === 'custom') return; const before = itemXML(); const ms = maxScore(); snap(); S.rules = standardRules(); S.lastGood = clone(S.rules); S.mode = 'custom'; OUT('MAXSCORE').manual = ms; S.convertedEqual = rpPart(itemXML()) === rpPart(before); S.view = 'scoring'; render(); },
  4() {
    if (S.mode !== 'custom') FILL[3]();
    if (S.rules.some((r) => r.k === 'cond' && r.els)) return;
    snap(); const scoreRules = S.rules.slice(1, 3);
    const both = E.op('qti-and', [E.op('qti-match', [E.v('RESPONSE_1'), E.cor('RESPONSE_1')]), tolEq(Q('RESPONSE_2'))]);
    S.rules.splice(1, 2, R.cond(both, [R.set('SCORE', E.num(3))], scoreRules)); OUT('MAXSCORE').manual = 3; changedRules(); S.view = 'scoring'; render();
  },
  5() { if (!S.item.outs.some((o) => o.id === 'GRADE')) { snap(); S.item.outs.push({ id: 'GRADE', bt: 'float', card: 'single', def: '', views: ['candidate'], interp: 'Grade from 1 to 10', longi: '', nmin: '', nmax: '', mastery: '', ext: '', vref: '', table: { rows: [{ src: '3', tgt: '10' }, { src: '2', tgt: '7.5' }, { src: '1', tgt: '5.5' }], def: '1' } }); if (S.mode === 'standard') FILL[3](); S.rules.push(R.look('GRADE', E.v('SCORE'))); changedRules(); } S.view = 'scoring'; render(); },
  6() { if (!S.done.p4) FILL[4](); S.view = 'scoring'; S.tester.RESPONSE_1 = ['B', 'C']; S.tester.RESPONSE_2 = '21.7'; runTester(); },
};
init(); wire(); render();
