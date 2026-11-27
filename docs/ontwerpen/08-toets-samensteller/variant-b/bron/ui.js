// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = escX;
const ico = (id) => `<svg class="i" aria-hidden="true"><use href="#${id}"/></svg>`;
let liveT;
function say(msg) { const l = $('#live'); l.textContent = ''; clearTimeout(liveT); liveT = setTimeout(() => { l.textContent = msg; }, 30); $('#sb-msg').textContent = msg; }
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

let S, UNDO = [];
function init() { CUR = newTest(); S = { view: 'outline', cur: 1, pkgSel: new Set(), pkgFocus: 0, filter: '', showSet: false, run: false, seed: 4711, mode: 'mixed', over: {}, res: null, done: {}, runs: 0 }; UNDO = []; }
function snap() { UNDO.push(JSON.stringify(CUR)); if (UNDO.length > 100) UNDO.shift(); }
function undo() { const u = UNDO.pop(); if (!u) { say('Nothing to undo.'); return; } CUR = JSON.parse(u); S.cur = Math.min(S.cur, CUR.rows.length - 1); changed('Undone.'); focusRow(); }
function changed(msg) { if (S.run) rerun(); render(); if (msg) say(msg); }
function rerun() { S.res = simulate(CUR, S.seed, S.mode, S.over); S.runs++; }
const T = () => CUR;
const nameOf = (i) => (i < 0 ? CUR.title : LVLNAME(CUR.rows[i]));

// ---------- the outline ----------
function visibleRows() {
  const out = []; let hideUntil = null;
  CUR.rows.forEach((r, i) => {
    if (hideUntil !== null) { if (i < hideUntil) return; hideUntil = null; }
    out.push(i);
    if ((r.k === 'sec' || r.k === 'part') && r.collapsed) hideUntil = blockEnd(CUR, i);
  });
  return out;
}
function skippedBy() { // rows a jump may skip: { rowIndex: sentence }
  const m = {}; CUR.rows.forEach((r) => (r.br || []).forEach((j) => { if (j.to.startsWith('skip:')) { const i = CUR.rows.findIndex((x) => rowId(x) === j.to.slice(5)); if (i >= 0) for (let k = i; k < blockEnd(CUR, i); k++) m[k] = `skipped ${condSay(j.cond).replace(/^/, 'if ')}`; } })); return m;
}
function chipsOf(r, i) {
  const c = [];
  if (r.k === 'part') { c.push(r.nav === 'linear' ? 'in order' : 'free to move'); c.push(r.sub === 'individual' ? 'hand in each answer' : 'hand in at the end'); }
  if (r.k === 'sec' && r.visible === false) c.push('title hidden');
  if (r.k === 'sec' && r.pick) c.push(`pick ${r.pick} of ${(nodeIndex(CUR).get(i) || { kids: [] }).kids.length}`);
  if (r.k === 'sec' && r.shuffle) c.push('shuffled');
  if (r.time && r.time.max) c.push(`${ico('i-clock')} at most ${r.time.max} min`);
  if (r.time && r.time.min) c.push(`at least ${r.time.min} min`);
  ISC.forEach(([k]) => { if (r.isc && r.isc[k] !== undefined) c.push(sayIsc(k, r.isc[k])); });
  if (r.k === 'item' && r.weight !== '' && +r.weight !== 1) c.push(`counts ×${+r.weight}`);
  if (r.k === 'item' && r.cat.length) c.push(`tags: ${r.cat.join(', ')}`);
  if (r.required) c.push('always included'); if (r.fixed) c.push('stays in place');
  (r.pre || []).forEach((p) => c.push(`only if ${condSay(p)}`));
  return c;
}
function effLine(i) {
  const r = CUR.rows[i]; if (r.k !== 'item') return '';
  const parts = []; const t = effIsc(CUR, i, 'tries'); parts.push(`${sayIsc('tries', t.v)} <span class="from">${t.from === 'here' ? '(here)' : t.from === 'default' ? '(default)' : `(from ${esc(t.from)})`}</span>`);
  ISC.slice(1).forEach(([k, , , d]) => { const e = effIsc(CUR, i, k); if (e.v !== d) parts.push(`${esc(sayIsc(k, e.v))} <span class="from">(from ${esc(e.from === 'here' ? 'here' : e.from)})</span>`); });
  return parts.join(' · ');
}
function runNote(i) {
  const r = CUR.rows[i]; if (!S.run || !S.res || S.res.error || r.k !== 'item') return '';
  const s = S.res.status[r.ref]; if (!s) return '<span class="rn dim">not in this run</span>';
  if (s.st === 'notpicked') return '<span class="rn dim">not picked</span>';
  if (s.st === 'skipped') return `<span class="rn dim">${ico('i-jump')} skipped: ${esc(s.why)}</span>`;
  const nr = S.res.order.indexOf(r.ref) + 1;
  const what = s.ans === 'right' ? 'right' : s.ans === 'wrong' ? 'wrong' : s.tries > 1 ? 'wrong, then right' : 'wrong (one try)';
  return `<span class="rn"><b>#${nr}</b> ${esc(what)}${s.tries > 1 ? ` · ${s.tries} tries` : ''} · <b>${s.score} pt</b></span>`;
}
function outlineHTML() {
  const vis = visibleRows(); const sk = skippedBy(); const idx = nodeIndex(CUR);
  const pts = (n) => { let p = 0, q = 0; const walk = (x) => { if (x.row.k === 'item') { q++; const b = bankItem2(x.row.item); p += (b ? b.points : 1) * (x.row.weight !== '' ? +x.row.weight : 1); } x.kids.forEach(walk); }; walk(n); return [q, p]; };
  const row = (i) => {
    const r = CUR.rows[i]; const n = idx.get(i);
    const lvl = r.k === 'part' ? 2 : r.k === 'sec' ? 2 + r.lvl : 2 + ((n && n.parent && n.parent.row.k === 'sec') ? n.parent.row.lvl + 1 : 1);
    const exp = r.k === 'item' ? '' : ` aria-expanded="${!r.collapsed}"`;
    const [q, p] = r.k === 'item' ? [0, 0] : pts(n || { row: r, kids: [] });
    const b = r.k === 'item' ? bankItem2(r.item) : null;
    const title = r.k === 'item' ? `<span class="qid">${esc(r.ref)}</span> ${esc(b ? b.title : r.item)}` : esc(r.title);
    const meta = r.k === 'item' ? `${b ? plural(b.points, 'point') : ''}` : `${plural(q, 'question')} · ${plural(p, 'point')}`;
    const chips = chipsOf(r, i).map((c) => `<span class="chip">${c}</span>`).join('');
    const jumps = (r.br || []).map((j) => `<span class="chip jump">${ico('i-jump')} after this: ${esc(jumpSay(CUR, j))}</span>`).join('');
    const skip = sk[i] && (r.k !== 'item' || !sk[i - 1] || CUR.rows[i - 1].k === 'part') ? `<span class="chip skipnote">${esc(sk[i])}</span>` : '';
    const eff = S.showSet && r.k === 'item' ? `<span class="eff">${effLine(i)}</span>` : '';
    return `<div role="treeitem" class="orow k-${r.k}${i === S.cur ? ' cur' : ''}${sk[i] ? ' mayskip' : ''}${S.run && S.res && r.k === 'item' && S.res.status && S.res.status[r.ref] && S.res.status[r.ref].st !== 'done' ? ' faded' : ''}" data-row="${i}" aria-level="${lvl}"${exp} aria-selected="${i === S.cur}" tabindex="${i === S.cur ? 0 : -1}" style="--lvl:${lvl - 2}" draggable="true">
      <span class="tw${r.collapsed ? '' : ' open'}" aria-hidden="true">${r.k === 'item' ? '' : ico('i-chev')}</span>
      ${r.k === 'item' ? `<span class="qi" aria-hidden="true">${ico('i-q')}</span>` : ''}
      <span class="ot">${title}</span><span class="meta">${meta}</span>
      <span class="chips">${chips}${jumps}${skip}${eff}${runNote(i)}</span></div>`;
  };
  const tchips = [CUR.time.max ? `${ico('i-clock')} at most ${CUR.time.max} min` : '', CUR.time.min ? `at least ${CUR.time.min} min` : '', CUR.score.mode === 'percent' ? 'score as a percentage' : 'score: sum of points', CUR.score.fb.length ? plural(CUR.score.fb.length, 'feedback text') + ' at the end' : ''].filter(Boolean).map((c) => `<span class="chip">${c}</span>`).join('');
  const top = `<div role="treeitem" class="orow k-test${S.cur === -1 ? ' cur' : ''}" data-row="-1" aria-level="1" aria-expanded="true" aria-selected="${S.cur === -1}" tabindex="${S.cur === -1 ? 0 : -1}" style="--lvl:0"><span class="tw" aria-hidden="true"></span><span class="ot">${esc(CUR.title)}</span><span class="meta">test · ${plural(CUR.rows.filter((r) => r.k === 'item').length, 'question')}</span><span class="chips">${tchips}</span></div>`;
  const runSum = S.run && S.res && !S.res.error ? `<div class="endrow">End of the test · ${esc(resultLine())}</div>` : '';
  return `<div class="outline"><div role="tree" aria-label="Outline of the test" id="tree">${top}${vis.map(row).join('')}</div>${runSum}</div>`;
}
function bankItem2(id) { return CUR.bank.find((b) => b.id === id); }

// ---------- package panel ----------
function pkgHTML() {
  const f = S.filter.trim().toLowerCase();
  const list = CUR.bank.filter((b) => !f || (b.id + ' ' + b.title).toLowerCase().includes(f));
  const used = {}; CUR.rows.forEach((r) => { if (r.k === 'item') used[r.item] = (used[r.item] || 0) + 1; });
  S.pkgList = list.map((b) => b.id);
  if (S.pkgFocus >= list.length) S.pkgFocus = Math.max(0, list.length - 1);
  return `<div class="pkgtop"><label class="sr" for="pkgfilter">Filter questions</label><input class="qe-input" id="pkgfilter" placeholder="Filter" value="${esc(S.filter)}"></div>
  <div role="listbox" id="pkglist" aria-label="Questions" aria-multiselectable="true" class="pkglist">${list.map((b, k) => `<div role="option" id="opt-${b.id}" data-q="${b.id}" aria-selected="${S.pkgSel.has(b.id)}" tabindex="${k === S.pkgFocus ? 0 : -1}" draggable="true"><span class="qid">${b.id}</span> ${esc(b.title)}${used[b.id] ? `<span class="inuse">in test${used[b.id] > 1 ? ` ×${used[b.id]}` : ''}</span>` : ''}</div>`).join('') || '<p class="muted" style="padding:6px 10px">No questions match.</p>'}</div>
  <div class="pkgfoot"><button class="qe-btn" type="button" id="addq"${S.pkgSel.size ? '' : ' disabled'}>${ico('i-plus')} Add ${S.pkgSel.size ? plural(S.pkgSel.size, 'question') : ''} below “${esc(S.cur >= 0 && CUR.rows[S.cur] ? nameOf(S.cur) : CUR.title)}”</button><p class="help">Select with <kbd>Space</kbd> or <kbd>Shift+↓</kbd>, add with <kbd>Enter</kbd>, or drag into the outline.</p></div>`;
}
function insertAt() { // after the current row; on a part: after its first section heading
  let i = S.cur; if (i < 0) i = CUR.rows.findIndex((r) => r.k === 'sec');
  if (CUR.rows[i] && CUR.rows[i].k === 'part') { const s = CUR.rows.findIndex((r, k) => k > i && r.k === 'sec'); i = s < 0 ? i : s; }
  return i + 1;
}
function addQuestions(ids, at) {
  if (!ids.length) return; snap(); let pos = at ?? insertAt();
  const added = ids.map((id) => { const r = newRef(CUR, id); CUR.rows.splice(pos++, 0, r); return r; });
  S.cur = pos - 1; S.pkgSel.clear();
  const n = nodeIndex(CUR).get(S.cur); const sec = n && n.parent ? nameOf(n.parent.i) : '';
  changed(`${plural(added.length, 'question')} added to ${sec}: ${added.map((r) => r.ref).join(', ')}.${added.some((r) => r.ref !== r.item) ? ' A question that was already in the test gets its own name (ADR 0015).' : ''}`);
}

// ---------- properties ----------
function iscHTML(i) {
  const r = CUR.rows[i];
  const rows = ISC.map(([k, a, label, d, kind]) => {
    const own = r.isc[k]; const anc = ancestors(CUR, i).map((n) => n.row).find((x) => x.isc && x.isc[k] !== undefined);
    const inh = anc ? { v: anc.isc[k], from: anc.k === 'item' ? anc.ref : anc.title } : { v: d, from: 'default' };
    const inhTxt = `${inh.from === 'default' ? 'Default' : `Same as ${inh.from}`}: ${kind === 'tries' ? sayIsc('tries', inh.v) : inh.v ? 'yes' : 'no'}`;
    const opts = kind === 'tries' ? [['', inhTxt], ['1', '1 try'], ['2', '2 tries'], ['3', '3 tries'], ['5', '5 tries'], ['0', 'Unlimited']] : [['', inhTxt], ['true', 'Yes'], ['false', 'No']];
    const cur = own === undefined ? '' : String(own);
    const isTry = k === 'tries';
    return `${isTry ? '' : ''}<div class="pfield${isTry ? '' : ' adv-i'}"><label for="isc-${k}">${esc(label)}</label><select class="qe-input" id="isc-${k}" data-isc="${k}">${opts.map(([v, t]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select><span class="origin">${own === undefined ? (inh.from === 'default' ? 'QTI default' : `from ${esc(inh.from)}`) : '<b>set here</b>'}</span><span class="qn">${a}</span></div>`;
  });
  const scope = r.k === 'item' ? 'this question' : r.k === 'sec' ? `every question in ${esc(r.title)}` : `every question in ${esc(r.title)}`;
  const t = effIsc(CUR, i, 'tries'); const fbOn = effIsc(CUR, i, 'fb').v;
  const tip = +t.v > 1 && !fbOn ? '<p class="help">With more than one try, students need to know if they were right: consider “Show feedback after the last try” and feedback in the questions.</p>' : '';
  return `<h3>Question settings <span class="muted" style="font-weight:400">for ${scope}</span></h3>${rows[0]}${tip}<details class="adv"><summary>More question settings</summary>${rows.slice(1).join('')}</details>`;
}
function timeHTML(t, scope) {
  return `<h3>${ico('i-clock')} Time <span class="muted" style="font-weight:400">for ${esc(scope)}</span></h3>
  <div class="pfield"><label for="t-max">At most</label><span><input class="qe-input num" id="t-max" inputmode="numeric" value="${esc(t.max ?? '')}" placeholder="no limit"> minutes</span><span class="qn">qti-time-limits max-time (seconds)</span></div>
  <details class="adv"><summary>More about time</summary><div class="pfield"><label for="t-min">At least</label><span><input class="qe-input num" id="t-min" value="${esc(t.min ?? '')}" placeholder="none"> minutes</span><span class="qn">min-time</span></div><div class="pfield"><span></span><label><input type="checkbox" class="qe-checkbox" id="t-late" ${t.late ? 'checked' : ''}> Accept answers handed in late</label><span class="qn">allow-late-submission</span></div></details>`;
}
function condHTML(i) {
  const r = CUR.rows[i];
  const pre = r.pre.map((c, k) => `<li><span>Only if ${esc(condSay(c))}</span><button class="qe-btn plain" type="button" data-delpre="${k}" aria-label="Remove condition: only if ${esc(condSay(c))}">Remove</button></li>`).join('');
  const br = r.br.map((j, k) => `<li><span>After this: ${esc(jumpSay(CUR, j))}</span><button class="qe-btn plain" type="button" data-delbr="${k}" aria-label="Remove jump: ${esc(jumpSay(CUR, j))}">Remove</button></li>`).join('');
  const p = partOf(CUR, i); const nl = p && p.row.nav === 'nonlinear' && r.k !== 'part';
  return `<h3>${ico('i-jump')} Conditions and jumps</h3>${nl ? '<p class="help warn-t">Students can move freely in this part, so these are ignored (TEST-01).</p>' : ''}
  <ul class="rlist">${pre}${br}</ul>
  <div class="row"><button class="qe-btn" type="button" id="addpre">Ask only if…</button><button class="qe-btn" type="button" id="addbr">Add a jump…</button></div>
  <span class="qn">qti-pre-condition · qti-branch-rule</span>`;
}
function propsHTML() {
  const i = S.cur;
  if (i === -1) return `<div class="pfield"><label for="p-title">Title</label><input class="qe-input" id="p-title" value="${esc(CUR.title)}"><span class="qn">qti-assessment-test title</span></div>
    ${timeHTML(CUR.time, 'the whole test')}
    <h3>Score</h3><p class="explain">${CUR.score.mode === 'percent' ? 'Percentage of the most points possible' : 'All points added up'}${weighted(CUR) ? ', with weights' : ''}${CUR.score.fb.length ? `; ${plural(CUR.score.fb.length, 'feedback text')} at the end` : ''}.</p><button class="qe-btn" type="button" id="gopoints">Open the Points sheet</button>
    <details class="adv"><summary>More</summary><div class="pfield"><label for="p-id">Name</label><input class="qe-input" id="p-id" value="${esc(CUR.id)}"><span class="qn">identifier</span></div></details>`;
  const r = CUR.rows[i]; if (!r) return '<p class="muted">Select a line in the outline.</p>';
  if (r.k === 'part') return `<div class="pfield"><label for="p-title">Title</label><input class="qe-input" id="p-title" value="${esc(r.title)}"><span class="qn">qti-test-part</span></div>
    <fieldset class="pset"><legend>How students go through ${esc(r.title)}</legend><label><input type="radio" name="nav" value="linear" ${r.nav === 'linear' ? 'checked' : ''}> One question at a time, in order</label><label><input type="radio" name="nav" value="nonlinear" ${r.nav === 'nonlinear' ? 'checked' : ''}> Freely, back and forth</label><span class="qn">navigation-mode</span></fieldset>
    <fieldset class="pset"><legend>When answers are handed in</legend><label><input type="radio" name="sub" value="individual" ${r.sub === 'individual' ? 'checked' : ''}> After each question</label><label><input type="radio" name="sub" value="simultaneous" ${r.sub === 'simultaneous' ? 'checked' : ''}> All together at the end of the part</label><span class="qn">submission-mode</span></fieldset>
    ${iscHTML(i)}${timeHTML(r.time, r.title)}${condHTML(i)}
    <details class="adv"><summary>More</summary><div class="pfield"><label for="p-id">Name</label><input class="qe-input" id="p-id" value="${esc(r.id)}"><span class="qn">identifier</span></div></details>`;
  if (r.k === 'sec') { const n = nodeIndex(CUR).get(i); const nk = n ? n.kids.length : 0;
    return `<div class="pfield"><label for="p-title">Title</label><input class="qe-input" id="p-title" value="${esc(r.title)}"><span class="qn">qti-assessment-section title</span></div>
    <div class="pfield"><span></span><label><input type="checkbox" class="qe-checkbox" id="p-vis" ${r.visible ? 'checked' : ''}> Students see this title</label><span class="qn">visible</span></div>
    <fieldset class="pset"><legend>Which questions, in which order</legend><label><input type="radio" name="pick" value="all" ${!r.pick ? 'checked' : ''}> All ${nk}</label><label><input type="radio" name="pick" value="some" ${r.pick ? 'checked' : ''}> Pick <input class="qe-input num" id="p-pick" aria-label="How many to pick" value="${r.pick || ''}" ${r.pick ? '' : 'disabled'}> of ${nk} at random</label><label><input type="checkbox" class="qe-checkbox" id="p-shuf" ${r.shuffle ? 'checked' : ''}> Shuffle the order</label><span class="help">A section inside this one counts as one. Questions marked “always included” are picked first.</span><span class="qn">qti-selection select · qti-ordering shuffle</span>
    <details class="adv"><summary>More</summary><label><input type="checkbox" class="qe-checkbox" id="p-repl" ${r.repl ? 'checked' : ''}> A question can be picked more than once</label><span class="qn">with-replacement</span></details></fieldset>
    ${iscHTML(i)}${timeHTML(r.time, r.title)}${condHTML(i)}
    <details class="adv"><summary>More</summary>
      <div class="pfield"><span></span><label><input type="checkbox" class="qe-checkbox" id="p-req" ${r.required ? 'checked' : ''}> Always include this section when its parent picks</label><span class="qn">required</span></div>
      <div class="pfield"><span></span><label><input type="checkbox" class="qe-checkbox" id="p-fix" ${r.fixed ? 'checked' : ''}> Keep in place when its parent shuffles</label><span class="qn">fixed</span></div>
      <div class="pfield"><span></span><label><input type="checkbox" class="qe-checkbox" id="p-keep" ${r.keep ? 'checked' : ''}> Keep its questions together when shuffled (only when the title is hidden)</label><span class="qn">keep-together</span></div>
      <div class="pfield"><label for="p-id">Name</label><input class="qe-input" id="p-id" value="${esc(r.id)}"><span class="qn">identifier</span></div></details>`; }
  const b = bankItem2(r.item);
  const runSel = S.run ? `<div class="pfield runf"><label for="p-ans">In this run</label><select class="qe-input" id="p-ans"><option value="">As the run says</option><option value="right" ${S.over[r.ref] === 'right' ? 'selected' : ''}>Right</option><option value="wrong" ${S.over[r.ref] === 'wrong' ? 'selected' : ''}>Wrong</option><option value="wrong-right" ${S.over[r.ref] === 'wrong-right' ? 'selected' : ''}>Wrong, then right</option></select></div>` : '';
  return `<p class="explain"><b>${esc(r.ref)}</b> · ${esc(b ? b.title : r.item)} · ${plural(b ? b.points : 1, 'point')}<br><span class="muted">from items/${esc(r.item)}.xml</span></p>${runSel}
    <h3>Score</h3>
    <div class="pfield"><label for="p-w">Counts</label><span><input class="qe-input num" id="p-w" value="${esc(r.weight === '' ? '1' : r.weight)}" inputmode="decimal"> times</span><span class="help">2 means this question’s points count twice in the test score.</span><span class="qn">qti-weight</span></div>
    <div class="pfield"><label for="p-cat">Tags</label><input class="qe-input" id="p-cat" value="${esc(r.cat.join(', '))}" placeholder="e.g. fractions, hard"><span class="help">For a score per tag in Rules.</span><span class="qn">category</span></div>
    <div class="pfield"><span></span><label><input type="checkbox" class="qe-checkbox" id="p-req" ${r.required ? 'checked' : ''}> Always included when the section picks</label><span class="qn">required</span></div>
    <div class="pfield"><span></span><label><input type="checkbox" class="qe-checkbox" id="p-fix" ${r.fixed ? 'checked' : ''}> Stays in place when the section shuffles</label><span class="qn">fixed</span></div>
    ${iscHTML(i)}${timeHTML(r.time, 'this question')}${condHTML(i)}
    <details class="adv"><summary>More</summary>
      <div class="pfield"><label for="p-id">Name in the test</label><input class="qe-input" id="p-id" value="${esc(r.ref)}"><span class="help">Normally the question’s own name (ADR 0015).</span><span class="qn">identifier</span></div>
      <div class="pfield"><label for="p-map">SCORE is called</label><input class="qe-input" id="p-map" value="${esc((r.map[0] || {}).tgt || '')}" placeholder="SCORE"><span class="help">Rename a result so the test can add it up with others.</span><span class="qn">qti-variable-mapping</span></div>
      <p class="help">Starting values for variables: this question has no variables (step 6). <span class="qn">qti-template-default</span></p></details>`;
}

// ---------- dialogs ----------
let dlgBack = null;
function openDialog(html) { dlgBack = document.activeElement; const sc = $('#scrim'); sc.innerHTML = html; sc.hidden = false; const d = $('[role="dialog"]', sc); d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialog(); } if (e.key === 'Enter' && (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' || e.target.tagName === 'SELECT')) { e.preventDefault(); const ok = $('#dlg-ok'); ok && ok.click(); } if (e.key === 'Tab') { const f = $$('button, input, select, textarea', d).filter((x) => !x.disabled && x.offsetParent); const k = f.indexOf(document.activeElement); if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && k === f.length - 1) { e.preventDefault(); f[0].focus(); } } }); return d; }
function closeDialog(target) { const sc = $('#scrim'); sc.hidden = true; sc.innerHTML = ''; const t = target || dlgBack; if (t && t !== document.body && document.body.contains(t)) t.focus(); }
const dlgBtns = '<div class="qe-dialog-buttons"><button class="qe-btn qe-btn-default" type="button" id="dlg-ok">OK</button><button class="qe-btn" type="button" id="dlg-cancel">Cancel</button></div>';
function condFields(c, i) {
  const secs = CUR.rows.filter((r) => r.k === 'sec'); const items = CUR.rows.filter((r) => r.k === 'item');
  const ofOpts = (w) => (w === 'sec' ? secs.map((s) => [s.id, s.title]) : w === 'item' ? items.map((x) => [x.ref, `question ${x.ref}`]) : []);
  return `<div class="sentence"><span>If</span>
    <select class="qe-input" id="c-what" aria-label="What to look at"><option value="sec" ${c.what === 'sec' ? 'selected' : ''}>the points in</option><option value="item" ${c.what === 'item' ? 'selected' : ''}>the points for</option><option value="test" ${c.what === 'test' ? 'selected' : ''}>the test score so far</option><option value="pct" ${c.what === 'pct' ? 'selected' : ''}>the percentage so far</option></select>
    <select class="qe-input" id="c-of" aria-label="Which section or question" ${c.what === 'sec' || c.what === 'item' ? '' : 'hidden'}>${ofOpts(c.what).map(([v, t]) => `<option value="${v}" ${v === c.of ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    <span>${c.what === 'sec' || c.what === 'item' ? 'are' : 'is'}</span>
    <select class="qe-input" id="c-op" aria-label="Comparison">${Object.entries(OPS).map(([k, v]) => `<option value="${k}" ${k === c.op ? 'selected' : ''}>${v[1]}</option>`).join('')}</select>
    <input class="qe-input num" id="c-n" aria-label="Number" value="${esc(c.n ?? '')}" inputmode="decimal"></div>`;
}
function readCond() { const what = $('#c-what').value; const n = $('#c-n').value.trim().replace(',', '.'); if (n === '' || isNaN(+n)) return { err: 'Type a number.' }; return { c: { what, of: what === 'sec' || what === 'item' ? $('#c-of').value : '', op: $('#c-op').value, n: +n } }; }
function defaultCond(i) { const n = nodeIndex(CUR).get(i); const r = CUR.rows[i]; const sec = r.k === 'sec' ? r.id : n && n.parent && n.parent.row.k === 'sec' ? n.parent.row.id : (CUR.rows.find((x) => x.k === 'sec') || {}).id; return { what: 'sec', of: sec, op: '<', n: '' }; }
function wireCondFields(c) { $('#c-what').onchange = () => { const k = readCond(); const nc = { ...c, ...(k.c || {}), what: $('#c-what').value, of: '' }; if (nc.what === 'sec') nc.of = (CUR.rows.find((r) => r.k === 'sec') || {}).id; if (nc.what === 'item') nc.of = (CUR.rows.find((r) => r.k === 'item') || {}).ref; nc.op = $('#c-op').value; nc.n = $('#c-n').value; $('#c-host').innerHTML = condFields(nc); wireCondFields(nc); $('#c-what').focus(); }; }
function jumpDialog(i) {
  const r = CUR.rows[i]; const c = defaultCond(i);
  const after = CUR.rows.map((x, k) => ({ x, k })).filter(({ x, k }) => k >= blockEnd(CUR, i) && x.k !== 'part' && (partOf(CUR, k) || {}).i === (partOf(CUR, i) || {}).i);
  const nextSec = after.find(({ x }) => x.k === 'sec');
  const d = openDialog(`<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:600px"><div class="qe-dialog-title" id="dlg-t">Jump after ${esc(nameOf(i))}</div><div class="qe-dialog-body">
    <p class="help" style="margin:0">Checked when students finish ${esc(nameOf(i))}. Jumps only go forward and only work when students go through the part in order.</p>
    <div id="c-host">${condFields(c, i)}</div>
    <div class="sentence"><span>then</span><select class="qe-input" id="j-act" aria-label="What happens"><option value="skip">skip</option><option value="goto">go on at</option><option value="EXIT_SECTION">leave this section</option><option value="EXIT_TESTPART">end the part</option><option value="EXIT_TEST">end the test</option></select>
    <select class="qe-input" id="j-to" aria-label="Where to">${after.map(({ x }) => `<option value="${esc(rowId(x))}" ${nextSec && x === nextSec.x ? 'selected' : ''}>${esc(x.k === 'sec' ? x.title : 'question ' + x.ref)}</option>`).join('')}</select></div>
    <p class="err" id="c-err" role="alert"></p><p class="help" id="c-prev"></p></div>${dlgBtns}</div>`);
  wireCondFields(c);
  const act = $('#j-act'); act.onchange = () => { $('#j-to').hidden = !(act.value === 'skip' || act.value === 'goto'); };
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    const k = readCond(); if (k.err) { $('#c-err').textContent = k.err; $('#c-n').focus(); return; }
    const to = act.value === 'skip' || act.value === 'goto' ? `${act.value}:${$('#j-to').value}` : act.value;
    snap(); const j = { cond: k.c, to }; r.br.push(j);
    const made = k.c.what === 'sec' ? ` The editor keeps the points in ${titleOf(k.c.of)} in the test result ${secScoreVar(k.c.of)}, because a jump cannot add up points itself (EXPR-02).` : '';
    closeDialog($('#addbr')); changed(`Jump added after ${nameOf(i)}: ${jumpSay(CUR, j)}. In QTI the jump goes to ${jumpTarget(CUR, j)}.${made}`); const b = $('#addbr'); b && b.focus();
  };
  $('#c-n').focus();
}
function preDialog(i) {
  const r = CUR.rows[i]; const c = { ...defaultCond(i) }; if (r.k === 'sec') { const prev = CUR.rows.slice(0, i).reverse().find((x) => x.k === 'sec'); c.of = prev ? prev.id : r.id; }
  openDialog(`<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:560px"><div class="qe-dialog-title" id="dlg-t">Ask ${esc(nameOf(i))} only if…</div><div class="qe-dialog-body"><p class="help" style="margin:0">Checked just before ${esc(nameOf(i))} starts. If it is not true, students skip it.</p><div id="c-host">${condFields(c, i)}</div><p class="err" id="c-err" role="alert"></p></div>${dlgBtns}</div>`);
  wireCondFields(c); $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { const k = readCond(); if (k.err) { $('#c-err').textContent = k.err; $('#c-n').focus(); return; } snap(); r.pre.push(k.c); closeDialog($('#addpre')); changed(`${nameOf(i)} is now asked only if ${condSay(k.c)}.`); const b = $('#addpre'); b && b.focus(); };
  $('#c-n').focus();
}
function fbDialog() {
  openDialog(`<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:560px"><div class="qe-dialog-title" id="dlg-t">Feedback at the end of the test</div><div class="qe-dialog-body">
    <div class="sentence"><span>Show when</span><select class="qe-input" id="f-what" aria-label="What to look at"><option value="pct">the percentage</option><option value="test">the score</option></select><span>is at least</span><input class="qe-input num" id="f-n" aria-label="Number" value="70" inputmode="decimal"></div>
    <label class="qe-field"><span>Text</span><textarea class="qe-input" id="f-text" rows="3">Well done! You know your fractions.</textarea></label>
    <p class="err" id="f-err" role="alert"></p></div>${dlgBtns}</div>`);
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { const n = $('#f-n').value.trim(); if (n === '' || isNaN(+n)) { $('#f-err').textContent = 'Type a number.'; $('#f-n').focus(); return; } snap(); const f = { what: $('#f-what').value, n: +n, text: $('#f-text').value.trim() || 'Well done!' }; CUR.score.fb.push(f); closeDialog($('#addfb')); changed(`Feedback added: shown at the end when ${f.what === 'pct' ? 'the percentage' : 'the score'} is at least ${f.n}${f.what === 'pct' ? '%' : ''}.${f.what === 'pct' && CUR.score.mode !== 'percent' ? ' The editor works out the percentage for it.' : ''}`); const b = $('#addfb'); b && b.focus(); };
  $('#f-n').focus(); $('#f-n').select();
}

// ---------- points sheet, rules, run bar ----------
function pointsHTML() {
  const idx = nodeIndex(CUR); let max = 0;
  const rows = CUR.rows.map((r, i) => {
    if (r.k !== 'item') return ''; const b = bankItem2(r.item); const n = idx.get(i); const w = r.weight === '' ? 1 : +r.weight; max += (b ? b.points : 1) * w;
    const st = S.run && S.res && S.res.status ? S.res.status[r.ref] : null;
    return `<tr><td>${esc(n && n.parent ? nameOf(n.parent.i) : '')}</td><td><span class="qid">${esc(r.ref)}</span> ${esc(b ? b.title : '')}</td><td class="n">${b ? b.points : 1}</td><td><input class="qe-input num" data-w="${i}" value="${w}" aria-label="${esc(r.ref)} counts this many times" inputmode="decimal"></td><td><input class="qe-input" data-cat="${i}" value="${esc(r.cat.join(', '))}" aria-label="Tags of ${esc(r.ref)}" style="width:120px"></td>${S.run ? `<td class="n">${st ? (st.st === 'done' ? st.score : st.st === 'notpicked' ? 'not picked' : 'skipped') : '—'}</td>` : ''}</tr>`;
  }).join('');
  const fb = CUR.score.fb.map((f, k) => `<li><span>When ${f.what === 'pct' ? 'the percentage' : 'the score'} is at least ${f.n}${f.what === 'pct' ? '%' : ''}: “${esc(f.text)}”</span><button class="qe-btn plain" type="button" data-delfb="${k}" aria-label="Remove feedback at ${f.n}">Remove</button></li>`).join('');
  return `<div class="sv"><h2>Points</h2>
  <fieldset class="pset wide"><legend>The test score is</legend><label><input type="radio" name="smode" value="sum" ${CUR.score.mode === 'sum' ? 'checked' : ''}> All points added up</label><label><input type="radio" name="smode" value="percent" ${CUR.score.mode === 'percent' ? 'checked' : ''}> A percentage of the most points possible</label></fieldset>
  <table class="grid pts"><caption class="sr">Points per question</caption><thead><tr><th>Section</th><th>Question</th><th>Points</th><th>Counts ×</th><th>Tags</th>${S.run ? '<th>This run</th>' : ''}</tr></thead><tbody>${rows}</tbody><tfoot><tr><td></td><td>Most points possible if every question is asked</td><td></td><td class="n"><b>${+max.toFixed(2)}</b></td><td></td>${S.run ? '<td></td>' : ''}</tr></tfoot></table>
  <p class="help">A section that picks 3 of 5 only counts the picked questions. A question skipped by a jump still counts in the most points possible.</p>
  <h3>Feedback at the end of the test</h3><ul class="rlist">${fb || '<li class="muted">None yet.</li>'}</ul><button class="qe-btn" type="button" id="addfb">${ico('i-plus')} Add feedback…</button><span class="qn">qti-test-feedback access="atEnd"</span></div>`;
}
function rulesHTML() {
  const rows = []; const row = (f, s) => rows.push(`<tr><td class="formula">${esc(f)}</td><td>${esc(s)}</td></tr>`);
  rows.push('<tr class="grp"><th colspan="2" scope="colgroup">After every answer (outcome processing)</th></tr>');
  opRules(CUR).forEach((r) => row(`SET ${r.out} = ${r.f}`, r.say));
  CUR.score.fb.forEach((f) => row(`IF GTE(${f.what === 'pct' ? 'PERCENT' : 'SCORE'}, ${f.n}) SET TEST_FEEDBACK = ${fbVar(f)}`, `Feedback “${f.text.slice(0, 40)}” at the end when ${f.what === 'pct' ? 'the percentage' : 'the score'} is at least ${f.n}`));
  rows.push('<tr class="grp"><th colspan="2" scope="colgroup">Paths through the test (pre-conditions and jumps)</th></tr>');
  let any = false; CUR.rows.forEach((r) => { (r.pre || []).forEach((c) => { any = true; row(`PRE-CONDITION ${rowId(r)}: ${condFormula(c)}`, `${LVLNAME(r)} only if ${condSay(c)}`); }); (r.br || []).forEach((j) => { any = true; row(`BRANCH after ${rowId(r)}: IF ${condFormula(j.cond)} GO TO ${jumpTarget(CUR, j)}`, `After ${LVLNAME(r)}: ${jumpSay(CUR, j)}`); }); });
  if (!any) rows.push('<tr><td colspan="2" class="muted">No conditions or jumps.</td></tr>');
  return `<div class="sv"><h2>Rules</h2><p class="help">The same workbook as the scoring of a question (ADR 0034). Test-only formulas such as TEST_VARIABLES and OUTCOME_MAXIMUM can be used here.</p><table class="grid rulesgrid" aria-label="Rules of the test" tabindex="0"><thead><tr><th>Formula</th><th>In words</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function resultLine() {
  const o = S.res.outcomes; const sc = num(o.SCORE), mx = num(o.MAXSCORE), pc = num(o.PERCENT);
  const fb = o.TEST_FEEDBACK && o.TEST_FEEDBACK.value ? CUR.score.fb.find((f) => fbVar(f) === o.TEST_FEEDBACK.value) : null;
  return `score ${sc ?? 0} of ${mx ?? 0} points${pc != null && (CUR.score.mode === 'percent' || CUR.score.fb.length) ? ` · ${pc}%` : ''} · ${fb ? `feedback “${fb.text}”` : 'no feedback'}`;
}
function runHTML() {
  if (!S.run) return '';
  const res = S.res; const err = res && res.error;
  const outs = res && !err ? Object.entries(res.outcomes).filter(([k]) => k !== 'completionStatus').map(([k, v]) => `<span><span class="qn-always">${esc(k)}</span> <b>${esc(v == null ? 'NULL' : String(num(v) ?? v.value))}</b></span>`).join('') : '';
  return `<div class="runbar" role="region" aria-label="Run through"><div class="row">
    <b>Run through</b><label>Seed <input class="qe-input num" id="seed" value="${S.seed}" inputmode="numeric"></label>
    <button class="qe-btn qe-btn-default" type="button" id="newrun" title="F9">New run</button>
    <label>Answers <select class="qe-input" id="rmode" style="width:auto"><option value="mixed" ${S.mode === 'mixed' ? 'selected' : ''}>Some right, some wrong (from the seed)</option><option value="right" ${S.mode === 'right' ? 'selected' : ''}>All right</option><option value="wrong" ${S.mode === 'wrong' ? 'selected' : ''}>All wrong</option><option value="lowA" ${S.mode === 'lowA' ? 'selected' : ''}>Wrong in the first section, then right</option></select></label>
    <span class="grow"></span></div>
    ${err ? `<p class="err-t">${esc(err)}</p>` : `<p class="runres" id="runres"><b>${esc(resultLine())}</b> · ${plural(res.order.length, 'question')} asked${res.order.length <= 12 ? `: ${esc(res.order.join(', '))}` : ''}${res.steps.length ? ` · ${esc(res.steps.join('; '))}` : ''}</p>
    <details class="adv"><summary>How this score was worked out</summary><p class="help">Order in this run: ${esc(res.order.join(', '))}.</p><p class="help">Every question ran in the app’s item session with its own tries; after each answer the test’s outcome processing ran (createTestEnvironment + runOutcomeProcessing). Test results after the last answer:</p><div class="outs">${outs}</div></details>`}</div>`;
}

// ---------- render & bind ----------
function renderPath() {
  const d = S.done; const t = CUR; const tree = buildTree(t);
  const secs = t.rows.filter((r) => r.k === 'sec'); const idx = nodeIndex(t);
  const kids = (r) => (idx.get(t.rows.indexOf(r)) || { kids: [] }).kids.length;
  d.p1 = d.p1 || (tree.length === 1 && tree[0].row.nav === 'linear' && secs.length >= 2 && t.rows.filter((r) => r.k === 'item').length >= 8 && secs.every((s) => kids(s) >= 4) && !problems().some((p) => p.sev === 'e'));
  const sb = secs[1]; d.p2 = d.p2 || (sb && sb.pick === 3 && kids(sb) === 5 && sb.shuffle);
  d.p3 = d.p3 || (+t.time.max === 30 && secs[0] && +secs[0].isc.tries === 2);
  d.p4 = d.p4 || (secs[0] && sb && secs[0].br.some((j) => j.cond.what === 'sec' && j.cond.of === secs[0].id && j.cond.op === '<' && +j.cond.n === 3 && j.to === 'skip:' + sb.id));
  d.p5 = d.p5 || (t.score.mode === 'percent' && t.rows.some((r) => r.k === 'item' && +r.weight === 2) && t.score.fb.some((f) => f.what === 'pct' && +f.n === 70));
  d.p6 = d.p6 || (S.run && S.res && !S.res.error && S.runs > 1);
  $$('#path li').forEach((li) => li.classList.toggle('done', !!d[li.dataset.s]));
}
function render() {
  const a = document.activeElement; const fid = a && a.id; const frow = a && a.dataset && a.dataset.row; const fq = a && a.dataset && a.dataset.q;
  $('#runhost').innerHTML = runHTML();
  $('#desk').innerHTML = S.view === 'outline' ? outlineHTML() : S.view === 'points' ? pointsHTML() : S.view === 'rules' ? rulesHTML() : `<pre class="xmlv" tabindex="0" aria-label="XML of the test">${esc(testXML())}</pre>`;
  $('#pkgbody').innerHTML = pkgHTML();
  $('#pbody').innerHTML = propsHTML();
  $('#doctab').textContent = `${CUR.title} •`;
  $('#showset').setAttribute('aria-pressed', String(S.showSet)); $('#runbtn').setAttribute('aria-pressed', String(S.run));
  $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === S.view)));
  const ps = problems(); const e = ps.filter((p) => p.sev === 'e').length, w = ps.filter((p) => p.sev === 'w').length;
  $('#sb-probs').innerHTML = !e && !w ? `<span class="ok-t">${ico('i-ok')} No problems</span>` : `${e ? `<span class="err-t">${ico('i-error')} ${plural(e, 'error')}</span>` : ''} ${w ? `<span class="warn-t">${ico('i-warn')} ${plural(w, 'warning')}</span>` : ''}`;
  $('#problems').innerHTML = ps.map((p) => `<li><button type="button" class="qe-problem qe-sev-${p.sev === 'e' ? 'error' : 'warning'}" data-at="${p.at}"><span class="qe-problem-sev">${p.sev === 'e' ? ico('i-error') + ' Error' : ico('i-warn') + ' Warning'}</span><span class="qe-problem-msg">${esc(p.text)}</span><span class="qe-problem-place">${esc(p.rule)}</span></button></li>`).join('') || '<li class="muted" style="padding:6px 12px">No problems in this test.</li>';
  renderPath(); bind();
  if (document.activeElement === document.body) { const n = (fid && document.getElementById(fid)) || (frow !== undefined && $(`[data-row="${frow}"]`)) || (fq && $(`[data-q="${fq}"]`)); n && n.focus(); }
}
function focusRow() { const n = $(`[data-row="${S.cur}"]`); n && n.focus(); }
function select(i, focus = true) { S.cur = i; $$('#tree [role="treeitem"]').forEach((n) => { const me = +n.dataset.row === i; n.classList.toggle('cur', me); n.setAttribute('aria-selected', String(me)); n.tabIndex = me ? 0 : -1; }); $('#pbody').innerHTML = propsHTML(); $('#pkgbody').innerHTML = pkgHTML(); bindProps(); bindPkg(); if (focus) focusRow(); }

// moving lines (Word: Alt+Shift+arrows)
function moveRow(dir) {
  const i = S.cur; if (i < 0) return; const r = CUR.rows[i]; if (r.k === 'part') { say('A part cannot be moved here.'); return; }
  const end = blockEnd(CUR, i); const blk = CUR.rows.slice(i, end); snap();
  if (r.k === 'item') {
    const j = dir < 0 ? i - 1 : i + 1; if (j < 0 || j >= CUR.rows.length || (dir < 0 && CUR.rows[j].k === 'part' && j === 0)) { UNDO.pop(); return; }
    if (dir < 0 && CUR.rows[j].k === 'part') { UNDO.pop(); say('This is the first line of the part.'); return; }
    if (dir > 0 && CUR.rows[j].k === 'part') { UNDO.pop(); say('This is the last line of the part.'); return; }
    [CUR.rows[i], CUR.rows[j]] = [CUR.rows[j], CUR.rows[i]]; S.cur = j;
  } else {
    let j = -1;
    if (dir < 0) { for (let k = i - 1; k >= 0; k--) { const x = CUR.rows[k]; if (x.k === 'part' || (x.k === 'sec' && x.lvl < r.lvl)) break; if (x.k === 'sec' && x.lvl === r.lvl) { j = k; break; } } if (j < 0) { UNDO.pop(); say(`${r.title} is already the first section here.`); return; } CUR.rows.splice(i, blk.length); CUR.rows.splice(j, 0, ...blk); S.cur = j; }
    else { const nx = CUR.rows[end]; if (!nx || nx.k !== 'sec' || nx.lvl !== r.lvl) { UNDO.pop(); say(`${r.title} is already the last section here.`); return; } const e2 = blockEnd(CUR, end); const nb = CUR.rows.slice(end, e2); CUR.rows.splice(i, blk.length + nb.length, ...nb, ...blk); S.cur = i + nb.length; }
  }
  S.didMove = true; const n = nodeIndex(CUR).get(S.cur);
  changed(`${nameOf(S.cur)} moved ${dir < 0 ? 'up' : 'down'}${r.k === 'item' && n && n.parent ? `; it is in ${nameOf(n.parent.i)}` : r.k === 'sec' ? ` with its ${plural(blk.length - 1, 'line')}` : ''}.`); focusRow();
}
function nest(dir) {
  const i = S.cur; const r = CUR.rows[i]; if (!r || r.k !== 'sec') { say(r && r.k === 'item' ? 'A question belongs to the section above it. Use Alt+Shift+↑ or ↓ to move it to another section.' : 'Only a section can be nested.'); return; }
  const end = blockEnd(CUR, i);
  if (dir > 0) { const prev = CUR.rows.slice(0, i).reverse().find((x) => x.k === 'sec' || x.k === 'part'); if (!prev || prev.k === 'part' || prev.lvl < r.lvl) { say(`${r.title} needs a section above it to go inside.`); return; } snap(); for (let k = i; k < end; k++) if (CUR.rows[k].k === 'sec') CUR.rows[k].lvl++; const n = nodeIndex(CUR).get(i); changed(`${r.title} is now inside ${n && n.parent ? nameOf(n.parent.i) : ''}. When ${n && n.parent ? nameOf(n.parent.i) : 'its parent'} picks questions, ${r.title} counts as one.`); }
  else { if (r.lvl <= 1) { say(`${r.title} is already at the top level.`); return; } snap(); for (let k = i; k < end; k++) if (CUR.rows[k].k === 'sec') CUR.rows[k].lvl--; changed(`${r.title} is no longer nested.`); }
  focusRow();
}
function newSectionCmd() {
  const i = S.cur; let at, lvl = 1;
  const r = CUR.rows[i];
  if (!r || r.k === 'part') { at = blockEnd(CUR, Math.max(0, i)); }
  else { const n = nodeIndex(CUR).get(i); const sec = r.k === 'sec' ? i : n && n.parent && n.parent.row.k === 'sec' ? n.parent.i : -1; if (sec < 0) at = i + 1; else { lvl = CUR.rows[sec].lvl; at = blockEnd(CUR, sec); } }
  const used = new Set(CUR.rows.filter((x) => x.k === 'sec').map((x) => x.id)); let c = 65; while (used.has(String.fromCharCode(c))) c++;
  snap(); CUR.rows.splice(at, 0, newSection(String.fromCharCode(c), lvl)); S.cur = at;
  changed(`${CUR.rows[at].title} added. It is empty until you add questions (TEST-08).`); focusRow();
}
function removeRow() {
  const i = S.cur; const r = CUR.rows[i]; if (!r || r.k === 'part') { say('A part cannot be removed here.'); return; }
  const end = blockEnd(CUR, i); snap(); const gone = CUR.rows.splice(i, end - i);
  S.cur = Math.min(i, CUR.rows.length - 1);
  CUR.rows.forEach((x) => { x.br = (x.br || []).filter((j) => !gone.some((g) => j.to.endsWith(':' + rowId(g)))); });
  changed(`${LVLNAME(r)}${gone.length > 1 ? ` and its ${plural(gone.length - 1, 'line')}` : ''} removed. Ctrl+Z brings ${gone.length > 1 ? 'them' : 'it'} back.`); focusRow();
}
function treeKey(e) {
  const vis = [-1, ...visibleRows()]; const k = vis.indexOf(S.cur);
  if (e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); moveRow(e.key === 'ArrowUp' ? -1 : 1); return; }
  if (e.altKey && e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); nest(e.key === 'ArrowRight' ? 1 : -1); return; }
  if (e.altKey && e.shiftKey && (e.key === '1' || e.code === 'Digit1' || e.key === 'a' || e.key === 'A' || e.code === 'KeyA')) { e.preventDefault(); const all = e.code === 'KeyA' || e.key === 'a' || e.key === 'A'; CUR.rows.forEach((x) => { if (x.k === 'sec') x.collapsed = !all; }); if (!all && CUR.rows[S.cur] && CUR.rows[S.cur].k === 'item') { const n = nodeIndex(CUR).get(S.cur); let top = n; while (top.parent && top.parent.row.k === 'sec') top = top.parent; S.cur = top.i; } render(); focusRow(); say(all ? 'Everything shown.' : 'Only the headings are shown. Press → on a section to open it.'); return; }
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const r = CUR.rows[S.cur];
  if (e.key === 'ArrowDown') { e.preventDefault(); if (k < vis.length - 1) select(vis[k + 1]); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); if (k > 0) select(vis[k - 1]); }
  else if (e.key === 'Home') { e.preventDefault(); select(-1); } else if (e.key === 'End') { e.preventDefault(); select(vis[vis.length - 1]); }
  else if (e.key === 'ArrowRight' && r && r.k !== 'item') { e.preventDefault(); if (r.collapsed) { r.collapsed = false; render(); focusRow(); say(`${r.title} expanded.`); } else if (k < vis.length - 1) select(vis[k + 1]); }
  else if (e.key === 'ArrowLeft' && S.cur >= 0) { e.preventDefault(); if (r.k !== 'item' && !r.collapsed) { r.collapsed = true; render(); focusRow(); say(`${r.title} collapsed.`); } else { const n = nodeIndex(CUR).get(S.cur); if (n && n.parent) select(n.parent.i); else select(-1); } }
  else if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); const f = $('#p-title') || $('#p-w'); f && f.focus(); f && f.select && e.key === 'F2' && f.select(); }
  else if (e.key === 'Delete') { e.preventDefault(); removeRow(); }
}
let drag = null;
function bind() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  $$('#tree [role="treeitem"]').forEach((n) => {
    n.onclick = () => select(+n.dataset.row);
    n.onkeydown = treeKey;
    n.ondragstart = (e) => { if (+n.dataset.row < 0) { e.preventDefault(); return; } drag = { row: +n.dataset.row }; e.dataTransfer.setData('text/plain', 'row'); };
    n.ondragover = (e) => { e.preventDefault(); n.classList.add('dropafter'); };
    n.ondragleave = () => n.classList.remove('dropafter');
    n.ondrop = (e) => { e.preventDefault(); n.classList.remove('dropafter'); const to = +n.dataset.row; if (!drag) return;
      if (drag.q) { addQuestions(drag.q, to < 0 ? insertAt() : (CUR.rows[to].k === 'part' ? to + 2 : to + 1)); }
      else if (drag.row !== undefined && drag.row !== to) { const i = drag.row; const end = blockEnd(CUR, i); if (to >= i && to < end) { drag = null; return; } snap(); const blk = CUR.rows.splice(i, end - i); let at = to < 0 ? 1 : to + (to > i ? 1 - blk.length : 1); if (to >= 0 && CUR.rows[at - 1] && CUR.rows[at - 1].k === 'part' && blk[0].k === 'item') at++; CUR.rows.splice(at, 0, ...blk); S.cur = at; S.didMove = true; changed(`${LVLNAME(blk[0])} moved below ${nameOf(at - 1)}.`); focusRow(); }
      drag = null; };
  });
  on('newrun', 'onclick', () => { newRun(); $('#newrun').focus(); });
  on('seed', 'onchange', (e) => { S.seed = (+e.target.value >>> 0) || 1; rerun(); render(); say(`Run with seed ${S.seed}: ${resultLine()}.`); });
  on('rmode', 'onchange', (e) => { S.mode = e.target.value; rerun(); render(); say(`Answers: ${e.target.selectedOptions[0].text}. ${resultLine()}.`); });
  $$('[data-at]').forEach((b) => b.onclick = () => { S.view = 'outline'; S.cur = +b.dataset.at; render(); focusRow(); });
  // points sheet
  $$('input[name="smode"]').forEach((x) => x.onchange = () => { snap(); CUR.score.mode = x.value; changed(x.value === 'percent' ? 'The test score is now a percentage of the most points possible.' : 'The test score is now all points added up.'); $(`input[name="smode"][value="${x.value}"]`).focus(); });
  $$('[data-w]').forEach((x) => x.onchange = () => { const v = x.value.trim().replace(',', '.'); if (v !== '' && (isNaN(+v) || +v < 0)) { say('Type a number, e.g. 2.'); return; } snap(); const r = CUR.rows[+x.dataset.w]; r.weight = v === '' || +v === 1 ? '' : String(+v); changed(`${r.ref} counts ${v || 1} times.${weighted(CUR) ? ' The editor adds the weight W to the score and to the most points possible.' : ''}`); const n = $(`[data-w="${x.dataset.w}"]`); n && n.focus(); });
  $$('[data-cat]').forEach((x) => x.onchange = () => { snap(); const r = CUR.rows[+x.dataset.cat]; r.cat = x.value.split(/[,\s]+/).filter(Boolean); changed(`Tags of ${r.ref}: ${r.cat.join(', ') || 'none'}.`); });
  on('addfb', 'onclick', fbDialog);
  $$('[data-delfb]').forEach((b) => b.onclick = () => { snap(); CUR.score.fb.splice(+b.dataset.delfb, 1); changed('Feedback removed.'); $('#addfb').focus(); });
  bindProps(); bindPkg();
}
function bindPkg() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  on('pkgfilter', 'oninput', (e) => { S.filter = e.target.value; S.pkgFocus = 0; $('#pkgbody').innerHTML = pkgHTML(); bindPkg(); const f = $('#pkgfilter'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); });
  on('pkgfilter', 'onkeydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); const o = $('#pkglist [role="option"]'); o && o.focus(); } });
  const opts = $$('#pkglist [role="option"]');
  const foc = (k) => { S.pkgFocus = k; opts.forEach((o, j) => { o.tabIndex = j === k ? 0 : -1; }); opts[k] && opts[k].focus(); };
  const upd = () => { opts.forEach((o) => o.setAttribute('aria-selected', String(S.pkgSel.has(o.dataset.q)))); const b = $('#addq'); b.disabled = !S.pkgSel.size; b.innerHTML = `${ico('i-plus')} Add ${S.pkgSel.size ? plural(S.pkgSel.size, 'question') : ''} below “${esc(S.cur >= 0 && CUR.rows[S.cur] ? nameOf(S.cur) : CUR.title)}”`; };
  opts.forEach((o, k) => {
    o.onclick = (e) => { if (e.shiftKey) { const a = Math.min(S.pkgFocus, k), b = Math.max(S.pkgFocus, k); for (let j = a; j <= b; j++) S.pkgSel.add(opts[j].dataset.q); } else if (e.ctrlKey || e.metaKey) { S.pkgSel.has(o.dataset.q) ? S.pkgSel.delete(o.dataset.q) : S.pkgSel.add(o.dataset.q); } else { S.pkgSel = new Set([o.dataset.q]); } foc(k); upd(); };
    o.ondblclick = () => addQuestions([o.dataset.q]);
    o.ondragstart = (e) => { const ids = S.pkgSel.has(o.dataset.q) ? S.pkgList.filter((x) => S.pkgSel.has(x)) : [o.dataset.q]; drag = { q: ids }; e.dataTransfer.setData('text/plain', ids.join(',')); };
    o.onkeydown = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const j = Math.max(0, Math.min(opts.length - 1, k + (e.key === 'ArrowDown' ? 1 : -1))); if (e.shiftKey) { S.pkgSel.add(opts[k].dataset.q); S.pkgSel.add(opts[j].dataset.q); } foc(j); upd(); if (e.shiftKey) say(`${plural(S.pkgSel.size, 'question')} selected.`); }
      else if (e.key === ' ') { e.preventDefault(); S.pkgSel.has(o.dataset.q) ? S.pkgSel.delete(o.dataset.q) : S.pkgSel.add(o.dataset.q); upd(); say(`${o.dataset.q} ${S.pkgSel.has(o.dataset.q) ? 'selected' : 'not selected'}; ${plural(S.pkgSel.size, 'question')} selected.`); }
      else if (e.key === 'Enter') { e.preventDefault(); const ids = S.pkgSel.size ? S.pkgList.filter((x) => S.pkgSel.has(x)) : [o.dataset.q]; addQuestions(ids); const n = $(`[data-q="${o.dataset.q}"]`); n && n.focus(); }
      else if (e.key === 'Home') { e.preventDefault(); foc(0); } else if (e.key === 'End') { e.preventDefault(); foc(opts.length - 1); }
      else if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A')) { e.preventDefault(); opts.forEach((x) => S.pkgSel.add(x.dataset.q)); upd(); }
    };
  });
  on('addq', 'onclick', () => addQuestions(S.pkgList.filter((x) => S.pkgSel.has(x))));
}
function bindProps() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  const i = S.cur; const r = i >= 0 ? CUR.rows[i] : null; const tgt = i === -1 ? CUR : r; if (!tgt) return;
  const keep = (id) => { const n = $('#' + id); n && n.focus(); };
  on('p-title', 'onchange', (e) => { snap(); tgt.title = e.target.value.trim() || tgt.title; changed(`Title: ${tgt.title}.`); keep('p-title'); });
  on('p-id', 'onchange', (e) => { const v = e.target.value.trim(); if (!/^[A-Za-z_][\w-]*$/.test(v)) { say('A name starts with a letter and has no spaces or full stops (TEST-04).'); return; } snap(); const old = i === -1 ? CUR.id : rowId(r); if (i === -1) CUR.id = v; else if (r.k === 'item') r.ref = v; else r.id = v; CUR.rows.forEach((x) => (x.br || []).forEach((j) => { if (j.to.endsWith(':' + old)) j.to = j.to.replace(':' + old, ':' + v); if (j.cond.of === old) j.cond.of = v; })); changed(`Name: ${v}.`); keep('p-id'); });
  on('gopoints', 'onclick', () => { S.view = 'points'; render(); const x = $('input[name="smode"]:checked'); x && x.focus(); });
  // time
  const tm = tgt.time; const setT = (k, v, id, label) => { snap(); if (v === '' || v === false) delete tm[k]; else tm[k] = v; changed(label); keep(id); };
  on('t-max', 'onchange', (e) => { const v = e.target.value.trim(); if (v !== '' && (isNaN(+v) || +v < 0)) { say('Type minutes, e.g. 30.'); return; } setT('max', v === '' ? '' : +v, 't-max', v ? `${i === -1 ? 'The whole test' : nameOf(i)}: at most ${v} minutes, including moving between questions.` : 'No time limit.'); });
  on('t-min', 'onchange', (e) => { const v = e.target.value.trim(); setT('min', v === '' ? '' : +v, 't-min', v ? `At least ${v} minutes.` : 'No minimum time.'); });
  on('t-late', 'onchange', (e) => setT('late', e.target.checked, 't-late', e.target.checked ? 'Late answers are accepted.' : 'Late answers are not accepted.'));
  if (!r) return;
  // item session control
  $$('[data-isc]').forEach((s) => s.onchange = () => { const k = s.dataset.isc; snap(); if (s.value === '') delete r.isc[k]; else r.isc[k] = k === 'tries' ? +s.value : s.value === 'true'; const scope = r.k === 'item' ? r.ref : `every question in ${r.title}`; changed(s.value === '' ? `${ISC.find((x) => x[0] === k)[2]}: ${nameOf(i)} now follows ${effIsc(CUR, i, k).from === 'default' ? 'the default' : effIsc(CUR, i, k).from}.` : `${scope}: ${sayIsc(k, r.isc[k])}. ${r.k === 'item' ? '' : 'A question can still set its own.'}`); keep('isc-' + k); });
  on('addpre', 'onclick', () => preDialog(i)); on('addbr', 'onclick', () => jumpDialog(i));
  $$('[data-delpre]').forEach((b) => b.onclick = () => { snap(); r.pre.splice(+b.dataset.delpre, 1); changed('Condition removed.'); keep('addpre'); });
  $$('[data-delbr]').forEach((b) => b.onclick = () => { snap(); r.br.splice(+b.dataset.delbr, 1); changed('Jump removed.'); keep('addbr'); });
  // part
  $$('input[name="nav"]').forEach((x) => x.onchange = () => { snap(); r.nav = x.value; changed(x.value === 'linear' ? `${r.title}: one question at a time, in order.` : `${r.title}: students move freely. Jumps and conditions inside it are ignored (TEST-01).`); $(`input[name="nav"][value="${x.value}"]`).focus(); });
  $$('input[name="sub"]').forEach((x) => x.onchange = () => { snap(); r.sub = x.value; changed(x.value === 'individual' ? `${r.title}: answers are handed in after each question.` : `${r.title}: answers are handed in together; one try per question, no feedback during the part.`); $(`input[name="sub"][value="${x.value}"]`).focus(); });
  // section
  on('p-vis', 'onchange', (e) => { snap(); r.visible = e.target.checked; changed(r.visible ? `Students see the title ${r.title}.` : `Students do not see ${r.title}; its questions seem to belong to the section above.`); keep('p-vis'); });
  $$('input[name="pick"]').forEach((x) => x.onchange = () => { const n = nodeIndex(CUR).get(i); snap(); r.pick = x.value === 'all' ? 0 : Math.max(1, Math.min(n.kids.length - 1, r.pick || n.kids.length - 1)); changed(r.pick ? `${r.title}: pick ${r.pick} of ${n.kids.length} at random.` : `${r.title}: all questions.`); keep(r.pick ? 'p-pick' : null); if (!r.pick) $('input[name="pick"][value="all"]').focus(); });
  on('p-pick', 'onchange', (e) => { const v = parseInt(e.target.value, 10); if (!(v > 0)) { say('Type how many, e.g. 3.'); return; } const n = nodeIndex(CUR).get(i); snap(); r.pick = v; changed(`${r.title}: pick ${v} of ${n.kids.length} at random.`); keep('p-pick'); });
  on('p-shuf', 'onchange', (e) => { snap(); r.shuffle = e.target.checked; changed(r.shuffle ? `${r.title}: the order is shuffled for each student${r.pick ? ', after picking' : ''}.` : `${r.title}: always in this order.`); keep('p-shuf'); });
  on('p-repl', 'onchange', (e) => { snap(); r.repl = e.target.checked; changed(r.repl ? 'A question can be picked more than once.' : 'Each question at most once.'); keep('p-repl'); });
  on('p-req', 'onchange', (e) => { snap(); r.required = e.target.checked; changed(r.required ? `${LVLNAME(r)} is always included.` : `${LVLNAME(r)} can be left out when picking.`); keep('p-req'); });
  on('p-fix', 'onchange', (e) => { snap(); r.fixed = e.target.checked; changed(r.fixed ? `${LVLNAME(r)} stays in place.` : `${LVLNAME(r)} is shuffled with the others.`); keep('p-fix'); });
  on('p-keep', 'onchange', (e) => { snap(); r.keep = e.target.checked; changed('Saved.'); keep('p-keep'); });
  // item
  on('p-w', 'onchange', (e) => { const v = e.target.value.trim().replace(',', '.'); if (v !== '' && (isNaN(+v) || +v < 0)) { say('Type a number, e.g. 2.'); return; } snap(); r.weight = v === '' || +v === 1 ? '' : String(+v); changed(`${r.ref} counts ${v || 1} times in the test score.`); keep('p-w'); });
  on('p-cat', 'onchange', (e) => { snap(); r.cat = e.target.value.split(/[,\s]+/).filter(Boolean); changed(`Tags: ${r.cat.join(', ') || 'none'}.`); keep('p-cat'); });
  on('p-map', 'onchange', (e) => { const v = e.target.value.trim(); snap(); r.map = v && v !== 'SCORE' ? [{ src: 'SCORE', tgt: v }] : []; changed(v ? `SCORE of ${r.ref} is called ${v} in the test.` : 'No renaming.'); keep('p-map'); });
  on('p-ans', 'onchange', (e) => { if (e.target.value) S.over[r.ref] = e.target.value; else delete S.over[r.ref]; rerun(); render(); keep('p-ans'); say(`${r.ref} in this run: ${e.target.selectedOptions[0].text}. ${resultLine()}.`); });
}
function newRun() { S.seed = (Math.random() * 1e6) >>> 0 || 1; rerun(); render(); say(`New run, seed ${S.seed}: ${resultLine()}. ${S.res.steps.join(' ')}`); }
function toggleRun(v) { S.run = v ?? !S.run; if (S.run) rerun(); render(); say(S.run ? `Run through, seed ${S.seed}: ${resultLine()}. Change the seed or press F9 for a new run.` : 'Run through closed.'); }
function wire() {
  $$('[data-view]').forEach((b) => b.onclick = () => { S.view = b.dataset.view; render(); b.focus(); });
  $('#qnbtn').onclick = (e) => { const on = !$('#win').classList.contains('show-qn'); $('#win').classList.toggle('show-qn', on); e.currentTarget.setAttribute('aria-pressed', String(on)); };
  $('#showset').onclick = () => { S.showSet = !S.showSet; render(); $('#showset').focus(); say(S.showSet ? 'Every question shows its settings and where they come from.' : 'Settings shown only where they are set.'); };
  $('#runbtn').onclick = () => { toggleRun(); $('#runbtn').focus(); };
  $('#newsec').onclick = newSectionCmd;
  document.addEventListener('keydown', (e) => {
    if (!$('#scrim').hidden) return;
    if (e.key === 'F9' && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (!S.run) toggleRun(true); else newRun(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); newSectionCmd(); return; }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === '*' || e.key === '8' || e.code === 'Digit8')) { e.preventDefault(); $('#showset').click(); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && !e.target.closest('input, textarea')) { e.preventDefault(); undo(); }
  });
  $('#fillone').onclick = () => FILL[$('#fillsel').value]();
  $('#fillall').onclick = () => { ['1', '2', '3', '4', '5', '6'].forEach((k) => FILL[k]()); say('All six paths filled in.'); };
  $('#big').onclick = () => { snap(); CUR = newTest(); CUR.title = 'Fractions year test'; CUR.bank = makeBank60(); CUR.rows = [CUR.rows[0]]; ['Halves', 'Quarters', 'Compare', 'Simplify', 'Add', 'Decimals'].forEach((t, s) => { const sec = newSection('ABCDEF'[s], 1); sec.title = t; sec.collapsed = true; CUR.rows.push(sec); for (let k = 1; k <= 10; k++) CUR.rows.push(newRef(CUR, `b${String(s * 10 + k).padStart(2, '0')}`)); }); CUR.rows[1].isc.tries = 2; CUR.rows[3 * 11 + 1].pick = 5; CUR.rows[3 * 11 + 1].shuffle = true; CUR.time.max = 90; S.cur = 1; S.done = {}; changed('A test with 60 questions in 6 sections, all collapsed. Press → on a section to open it.'); focusRow(); };
}
const has = (ids) => ids.every((id) => CUR.rows.some((r) => r.k === 'item' && r.item === id));
const secAt = (n) => CUR.rows.filter((r) => r.k === 'sec')[n];
const FILL = {
  1() { if (secAt(1)) return; CUR.bank = BANK; S.cur = 1; addQuestions(['q01', 'q02', 'q03', 'q04']); S.cur = CUR.rows.length - 1; newSectionCmd(); addQuestions(['q05', 'q06', 'q07', 'q08']); },
  2() { if (!secAt(1)) FILL[1](); const b = secAt(1); if (b.pick) return; S.cur = CUR.rows.length - 1; if (!has(['q09'])) addQuestions(['q09']); snap(); b.pick = 3; b.shuffle = true; changed(); },
  3() { if (!secAt(1)) FILL[1](); snap(); CUR.time.max = 30; secAt(0).isc.tries = 2; changed(); },
  4() { if (!secAt(1)) FILL[1](); const a = secAt(0); if (a.br.length) return; snap(); a.br.push({ cond: { what: 'sec', of: a.id, op: '<', n: 3 }, to: 'skip:' + secAt(1).id }); changed(); },
  5() { if (!secAt(1)) FILL[1](); snap(); CUR.score.mode = 'percent'; const q = CUR.rows.find((r) => r.k === 'item' && r.item === 'q03'); if (q) q.weight = '2'; if (!CUR.score.fb.length) CUR.score.fb.push({ what: 'pct', n: 70, text: 'Well done! You know your fractions.' }); changed(); },
  6() { if (!secAt(1)) FILL[1](); S.run = true; rerun(); S.seed = 4712; rerun(); render(); say(`Run through, seed ${S.seed}: ${resultLine()}.`); },
};
init(); wire(); render();
