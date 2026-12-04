// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = escX;
const ico = (id) => `<svg class="i" aria-hidden="true"><use href="#${id}"/></svg>`;
const plural = (n, w, ws) => `${n} ${n === 1 ? w : ws || w + 's'}`;
let liveT;
function say(msg) { const l = $('#live'); l.textContent = ''; clearTimeout(liveT); liveT = setTimeout(() => { l.textContent = msg; }, 30); $('#sb-msg').textContent = msg; }
const SEVW = { error: 'Error', warning: 'Warning', info: 'Note', note: 'Note', update: 'Update' };
const SEVI = { error: 'i-error', warning: 'i-warn', info: 'i-info', note: 'i-info', update: 'i-up' };
const LAYERW = { xsd: 'Structure', rule: 'Rule', tried: 'When tried', update: 'QTI 3.0.0' };
const specURL = (ref) => { const m = /^info§([\d.]+)(?:#(.+))?$/.exec(ref); if (m) return `https://www.imsglobal.org/spec/qti/v3p0/info${m[2] ? '#' + m[2] : ''}`; const n = /^impl§([\d.]+)/.exec(ref); if (n) return 'https://www.imsglobal.org/spec/qti/v3p0/impl'; return null; };
const specLabel = (ref) => ref.replace(/^info§/, 'Information Model §').replace(/^impl§/, 'Implementation Guide §').replace(/#.*$/, '');

let S = { mode: 'edit', open: [], filter: 'all', scope: 'doc', sel: null, grp: {}, ignored: new Set(), qn: false, checking: false, pkgRep: null, pkgFull: null, onlyProb: false, pfilter: '', done: {}, fixes6: 0, f8: 0 };
const UNDO = [];
const cur = () => W.cur;
function snap(d) { UNDO.push({ d, x: structuredClone(d.x) }); if (UNDO.length > 60) UNDO.shift(); }
function undo() { const u = UNDO.pop(); if (!u) { say('Nothing to undo.'); return; } u.d.x = u.x; touch(u.d); S.sel = null; render(); say('Undone.'); }
function mark(p) { if (S.done[p]) return; S.done[p] = true; const li = $(`#path [data-s="${p}"]`); if (li) li.classList.add('done'); }

// background checking, like Word's spelling check: after an edit the list is redone a moment later
let chkT;
function edited(d, msg) { touch(d); S.checking = true; render(); if (msg) say(msg); clearTimeout(chkT); chkT = setTimeout(() => { S.checking = false; problemsOf(d); renderStatus(); renderDock(); renderPage(); }, 250); }

// ---------- shell ----------
function render() {
  const d = cur();
  if (!S.open.includes(d.uid)) S.open.push(d.uid);
  $('#win').classList.toggle('show-qn', S.qn);
  $('#docname').innerHTML = `${esc(d.title)} — ${esc(W.name)}${S.mode === 'try' ? ' <span class="mode">[Try as student]</span>' : ''}`;
  $('#trylbl').textContent = S.mode === 'try' ? 'Back to editing' : 'Try as student';
  $('#trybtn').setAttribute('aria-pressed', String(S.mode === 'try'));
  $('#qnbtn').setAttribute('aria-pressed', String(S.qn));
  $('#tabs').innerHTML = `<div class="qe-doctab-wrap">${S.open.map((u) => W.docs.find((x) => x.uid === u)).filter(Boolean).map((x) => `<button type="button" class="qe-doctab" role="tab" aria-selected="${x === d}" tabindex="${x === d ? 0 : -1}" data-tab="${x.uid}">${esc(x.title)}</button>`).join('')}</div>`;
  const work = $('#work');
  work.classList.toggle('pv', S.mode === 'try');
  if (S.mode === 'try') renderTry(); else renderEdit();
  renderStatus();
}
function renderStatus() {
  const d = cur(); const c = counts(problemsOf(d).filter((r) => !S.ignored.has(r.key)));
  $('#proof').innerHTML = S.checking ? `${ico('i-check')} <span class="busy">Checking…</span>` : c.error + c.warning + c.tried === 0 ? `${ico('i-ok')} No problems` : `${ico(c.error ? 'i-error' : 'i-warn')} ${plural(c.error, 'error')}, ${plural(c.warning, 'warning')}`;
  $('#proof').setAttribute('aria-label', `Problems in this question: ${$('#proof').textContent.trim()}. Open the list (F7)`);
  $('#sb-mode').textContent = S.mode === 'try' ? 'Try as student · Esc goes back' : 'Editing';
}

// ---------- edit mode ----------
function renderEdit() {
  const work = $('#work');
  if (!$('#desk')) {
    work.innerHTML = `<aside class="side l" aria-labelledby="pk-t"><div class="qe-panelhead"><h2 class="qe-panelhead-title" id="pk-t">Package</h2></div><div id="pkgbody"></div></aside>
    <div class="desk-wrap"><main class="desk" id="desk" aria-label="Page" tabindex="0"></main><section class="dock" id="dock" aria-labelledby="dock-t"></section></div>
    <aside class="side r" aria-labelledby="sc-t"><div class="qe-panelhead"><h2 class="qe-panelhead-title" id="sc-t">Scoring</h2></div><div class="pbody" id="scbody"></div></aside>`;
  }
  renderPkg(); renderPage(); renderDock(); renderScoring();
}

// package panel (scale: 200 questions; filter and "only with problems")
function renderPkg() {
  const f = S.pfilter.toLowerCase(); const LIM = 60;
  const list = W.docs.filter((d) => (!f || (d.id + ' ' + d.title).toLowerCase().includes(f)) && (!S.onlyProb || problemsOf(d).some((r) => r.sev === 'error' || r.sev === 'warning')));
  const sum = (d) => { const c = counts(problemsOf(d)); return c.error ? `<span class="err-t">${plural(c.error, 'error')}</span>${c.warning ? `, ${plural(c.warning, 'warning')}` : ''}` : c.warning ? `<span class="warn-t">${plural(c.warning, 'warning')}</span>` : 'no problems'; };
  $('#pkgbody').innerHTML = `<div class="pkgtop"><label class="sr" for="pkgfilter">Filter</label><input class="qe-input" id="pkgfilter" placeholder="Filter" value="${esc(S.pfilter)}"></div>
  <div class="pkgsum">${esc(W.name)} · ${plural(W.docs.length, 'question')}<br><label class="chk"><input type="checkbox" id="onlyprob" ${S.onlyProb ? 'checked' : ''}> Only questions with problems</label></div>
  <div role="listbox" class="pkglist" id="pkglist" aria-label="Questions" tabindex="0" aria-activedescendant="po-${cur().uid}">${list.slice(0, LIM).map((d) => `<div role="option" id="po-${d.uid}" data-uid="${d.uid}" aria-selected="${d === cur()}">${esc(d.title)}<small>${sum(d)}</small></div>`).join('')}</div>${list.length > LIM ? `<p class="more">…and ${list.length - LIM} more. Type in Filter.</p>` : ''}
  <div class="pkgtop"><button type="button" class="qe-btn small" id="openbank">${W.bank ? 'Open Bees.zip (6 questions)' : 'Open the question bank (200)'}</button></div>`;
  const fi = $('#pkgfilter'); fi.oninput = () => { S.pfilter = fi.value; renderPkg(); const g = $('#pkgfilter'); g.focus(); g.setSelectionRange(g.value.length, g.value.length); };
  $('#onlyprob').onchange = (e) => { S.onlyProb = e.target.checked; renderPkg(); $('#onlyprob').focus(); };
  $('#openbank').onclick = () => { if (W.bank) loadDemo(); else loadBank(); S.open = []; S.sel = null; S.pkgRep = null; S.pkgFull = null; UNDO.length = 0; render(); say(W.bank ? 'Opened the question bank: 200 questions. The list shows the first 60; Filter finds the rest.' : 'Opened Bees.zip.'); };
  const lb = $('#pkglist');
  lb.onclick = (e) => { const o = e.target.closest('[role="option"]'); if (o) openDoc(Number(o.dataset.uid)); };
  lb.onkeydown = (e) => { const opts = $$('[role="option"]', lb); let i = opts.findIndex((o) => o.classList.contains('active')); if (i < 0) i = opts.findIndex((o) => o.getAttribute('aria-selected') === 'true');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); i = Math.max(0, Math.min(opts.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))); opts.forEach((o) => o.classList.remove('active')); opts[i].classList.add('active'); lb.setAttribute('aria-activedescendant', opts[i].id); opts[i].scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter' && opts[i]) { e.preventDefault(); openDoc(Number(opts[i].dataset.uid)); $('#pkglist').focus(); } };
}
function openDoc(uid) { const d = W.docs.find((x) => x.uid === uid); if (!d) return; if (S.mode === 'try') leaveTry(true); W.cur = d; S.sel = null; render(); say(`${d.title} is open.`); }

// the page, with problems underlined (squiggles) where they are
function renderedTargets(d) {
  const rows = problemsOf(d).filter((r) => !S.ignored.has(r.key));
  const byEl = new Map();
  for (const r of rows) { const k = r.ep; if (!byEl.has(k)) byEl.set(k, []); byEl.get(k).push(r); }
  return { rows, byEl };
}
const SEVRANK = { error: 3, warning: 2, info: 1, note: 1, update: 0 };
function worst(list) { return list.reduce((a, r) => (SEVRANK[r.sev] > SEVRANK[a] ? r.sev : a), 'update'); }
function renderPage() {
  const d = cur(); const desk = $('#desk'); if (!desk) return;
  const { m } = pathMap(d.x.root); const { rows, byEl } = renderedTargets(d);
  const shown = new Set();
  // a problem is drawn on the nearest element that is on the page
  const anchor = new Map();
  const P = (e) => m.get(e);
  const sqAttr = (e, box) => { const p = P(e); shown.add(p); const list = anchor.get(p); if (!list || !list.length) return `data-path="${esc(p)}"`; const sv = worst(list); return `data-path="${esc(p)}" class="${box ? 'sqb-' : 'sq sq-'}${sv}${box ? ' sq' : ''}" tabindex="-1" title="${esc(list[0].text)}"`; };
  const pagePaths = new Set(); walk(kid(d.x.root, 'qti-item-body') || d.x.root, (e) => pagePaths.add(P(e)));
  const rpRoot = kid(d.x.root, 'qti-response-processing'); const rules = rpRoot ? kids(rpRoot) : [];
  const ruleP = rules.map((r) => P(r));
  for (const [ep, list] of byEl) {
    let a = ep;
    if (!pagePaths.has(a)) { const rp = ruleP.find((p) => ep === p || ep.startsWith(p + '/')); a = rp || `/${d.x.root.name}[1]`; }
    while (a && pagePaths.has(a) === false && a !== `/${d.x.root.name}[1]` && !ruleP.includes(a)) a = a.replace(/\/[^/]+$/, '');
    if (!anchor.has(a)) anchor.set(a, []); anchor.get(a).push(...list);
  }
  const inl = (e) => e.children.map((c) => (c.kind === 'text' ? esc(c.value) : c.kind === 'element' ? node(c) : '')).join('');
  const node = (e) => {
    switch (e.name) {
      case 'p': return `<p ${sqAttr(e)}>${inl(e)}</p>`;
      case 'img': return `<span ${sqAttr(e, true).replace('class="', 'class="pic ')}${anchor.get(P(e)) ? '' : ' class="pic"'}>${esc(e.attributes.src.split('/').pop())}<br>${e.attributes['data-qte-needs-description'] ? '<i>not described</i>' : e.attributes.alt ? esc(e.attributes.alt) : '<i>decorative</i>'}</span>`;
      case 'qti-choice-interaction': { const mx = e.attributes['max-choices']; const mn = e.attributes['min-choices']; const decl = kids(d.x.root, 'qti-response-declaration').find((q) => q.attributes.identifier === e.attributes['response-identifier']); const cr = decl && kid(decl, 'qti-correct-response') ? kids(kid(decl, 'qti-correct-response'), 'qti-value').map((v) => textOf(v).trim()) : [];
        return `<div ${sqAttr(e, true).replace('class="', 'class="pobj ')}${anchor.get(P(e)) ? '' : ' class="pobj"'}><span class="otab">Question · ${mx === '1' ? 'one answer' : `choose ${mn && mn !== '0' ? mn + (mx === mn ? '' : '–' + (mx === '0' ? 'any' : mx)) : mx === '0' ? 'any' : 'up to ' + mx}`}${e.attributes.shuffle === 'true' ? ' · shuffled' : ''}</span>${kid(e, 'qti-prompt') ? `<p><b>${inl(kid(e, 'qti-prompt'))}</b></p>` : ''}<ol>${kids(e, 'qti-simple-choice').map((c) => { const list = anchor.get(P(c)); shown.add(P(c)); return `<li data-path="${esc(P(c))}"${list ? ` class="sq sq-${worst(list)}${cr.includes(c.attributes.identifier) ? ' ok' : ''}" tabindex="-1" title="${esc(list[0].text)}"` : cr.includes(c.attributes.identifier) ? ' class="ok"' : ''}><span class="ctl${mx === '1' ? ' round' : ''}" aria-hidden="true"></span><span class="lt">${inl(c).trim()}</span>${cr.includes(c.attributes.identifier) ? ' <span class="ok-t" style="font:var(--qe-fs-s) var(--qe-font-ui)">Correct</span>' : ''}${c.attributes.fixed === 'true' ? ' <span class="muted" style="font:var(--qe-fs-s) var(--qe-font-ui)">stays last</span>' : ''}</li>`; }).join('')}</ol></div>`; }
      case 'qti-text-entry-interaction': return `<span ${sqAttr(e, true).replace('class="', 'class="box ')}${anchor.get(P(e)) ? '' : ' class="box"'}>answer</span>`;
      case 'qti-inline-choice-interaction': return `<span ${sqAttr(e, true).replace('class="', 'class="box ')}${anchor.get(P(e)) ? '' : ' class="box"'}>${kids(e, 'qti-inline-choice').map((c) => esc(textOf(c))).join(' / ')} ▾</span>`;
      case 'qti-printed-variable': return `<span class="fld" data-path="${esc(P(e))}">«${esc(e.attributes.identifier)}»</span>`;
      case 'qti-end-attempt-interaction': return `<span ${sqAttr(e, true).replace('class="', 'class="endbtn ')}${anchor.get(P(e)) ? '' : ' class="endbtn"'}>${esc(e.attributes.title || 'End attempt')}</span>`;
      case 'qti-feedback-block': case 'qti-feedback-inline': { const cb = kid(e, 'qti-content-body'); return `<div ${sqAttr(e, true).replace('class="', 'class="fbox ')}${anchor.get(P(e)) ? '' : ' class="fbox"'}><span class="ftag">Feedback · ${e.attributes['show-hide'] === 'hide' ? 'hidden' : 'shown'} when ${esc(e.attributes['outcome-identifier'])} is ${esc(e.attributes.identifier)}</span>${cb ? kids(cb).map(node).join('') : kids(e).map(node).join('')}</div>`; }
      case 'qti-rubric-block': return `<div class="rubric" data-path="${esc(P(e))}"><span class="ftag">Only for: ${esc(e.attributes.view)}</span>${kids(kid(e, 'qti-content-body') || e).map(node).join('')}</div>`;
      case 'qti-prompt': return '';
      default: return e.children.some((c) => c.kind === 'element' && /^(p|div|qti-)/.test(c.name) && !/interaction|printed/.test(c.name)) ? kids(e).map(node).join('') : `<span ${sqAttr(e)}>${inl(e)}</span>`;
    }
  };
  const body = kid(d.x.root, 'qti-item-body');
  const rootList = anchor.get(`/${d.x.root.name}[1]`) || [];
  const tp = kid(d.x.root, 'qti-template-processing');
  const html = `<div class="paper" id="page">
    <div class="qhead"><span ${rootList.length ? `class="sq sq-${worst(rootList)}" tabindex="-1" data-path="/${d.x.root.name}[1]" title="${esc(rootList[0].text)}"` : `data-path="/${d.x.root.name}[1]"`}>${esc(d.id)} · ${d.x.root.attributes['xml:lang'] ? langName(d.x.root.attributes['xml:lang']) : 'no language'} · QTI ${T.asiVersionOf(d.x) || '3.0.1'}${d.x.root.attributes.adaptive === 'true' ? ' · adaptive' : ''}${d.x.root.attributes['time-dependent'] === 'true' ? ' · time-dependent' : ''}</span>${tp ? '<span>· variable values: «a», «b»</span>' : ''}</div>
    <h2>${esc(d.title)}</h2>
    ${body ? kids(body).map(node).join('') : ''}
    ${rules.length ? `<div class="scorebar"><span>Scoring:</span>${rules.map((r, i) => { const list = anchor.get(ruleP[i]); return `<span data-path="${esc(ruleP[i])}"${list ? ` class="sq sq-${worst(list)}" tabindex="-1" title="${esc(list[0].text)}"` : ''}>rule ${i + 1}</span>`; }).join(' ')}</div>` : rpRoot && rpRoot.attributes.template ? `<div class="scorebar">Scoring: standard (${esc(rpRoot.attributes.template.split('/').pop().replace('.xml', ''))})</div>` : ''}
  </div>`;
  desk.innerHTML = html;
  if (S.sel) { const r = rows.find((x) => x.key === S.sel); if (r) { const a = [...anchor.entries()].find(([, l]) => l.includes(r)); const t = a && desk.querySelector(`[data-path="${CSS.escape(a[0])}"]`); if (t) t.classList.add('is-target'); } }
  desk.onclick = (e) => { const t = e.target.closest('.sq, .sqb-error, .sqb-warning, .sqb-info'); if (!t) return; const list = anchor.get(t.dataset.path) || []; if (list[0]) { selectProblem(list[0].key, true); } };
}

// ---------- the problems list (dock) ----------
const FILTERS = [['all', 'All'], ['error', 'Errors'], ['warning', 'Warnings'], ['tried', 'When tried'], ['update', 'Updates']];
function visibleRows(d) {
  const rows = problemsOf(d);
  return rows.filter((r) => S.filter === 'all' || (S.filter === 'tried' ? r.layer === 'tried' || r.tried : S.filter === 'update' ? r.layer === 'update' : r.sev === S.filter));
}
function locName(d, r) {
  const t = at(d.x, r.ep); if (!t) return 'Question';
  const names = { 'qti-simple-choice': () => { const p = parentOf(d.x.root, t); return `Choice ${kids(p, 'qti-simple-choice').indexOf(t) + 1}`; }, img: () => `Picture ${t.attributes.src.split('/').pop()}`, 'qti-choice-interaction': () => 'Multiple choice', 'qti-text-entry-interaction': () => 'Answer box', 'qti-inline-choice-interaction': () => 'Drop-down', 'qti-feedback-block': () => `Feedback ${t.attributes.identifier}`, 'qti-assessment-item': () => 'Question', p: () => 'Paragraph' };
  if (names[t.name]) return names[t.name]();
  const rules = rpRules(d); const i = rules.findIndex((x) => x === t || find(x, (y) => y === t)); if (i >= 0) return `Scoring rule ${i + 1}`;
  const par = names[(parentOf(d.x.root, t) || {}).name]; return par ? par() : t.name.replace(/^qti-/, '');
}
function renderDock() {
  const dock = $('#dock'); if (!dock) return; const d = cur();
  dock.classList.toggle('big', S.scope === 'pkg');
  const all = problemsOf(d); const c = counts(all.filter((r) => !S.ignored.has(r.key)));
  const head = `<div class="dockbar"><h2 id="dock-t">Check</h2>
    <span class="qe-segment" role="group" aria-label="Which document"><button type="button" data-scope="doc" aria-pressed="${S.scope === 'doc'}">This question</button><button type="button" data-scope="pkg" aria-pressed="${S.scope === 'pkg'}">Whole package</button></span>
    ${S.scope === 'doc' ? `<span class="qe-segment" role="group" aria-label="Show">${FILTERS.map(([k, t]) => `<button type="button" data-filter="${k}" aria-pressed="${S.filter === k}">${t}${k === 'all' ? '' : ` (${k === 'error' ? c.error : k === 'warning' ? c.warning : k === 'tried' ? all.filter((r) => r.layer === 'tried' || r.tried).length : c.update})`}</button>`).join('')}</span>` : ''}
    <span class="grow"></span><span class="muted" style="font-size:var(--qe-fs-s)">${S.scope === 'doc' ? '<kbd>F8</kbd> next · <kbd>Shift+F8</kbd> previous' : ''}</span></div>`;
  dock.innerHTML = head + `<div class="plist" id="plist">${S.scope === 'pkg' ? pkgHTML() : listHTML(d)}</div>`;
  $$('[data-scope]', dock).forEach((b) => { b.onclick = () => { S.scope = b.dataset.scope; renderDock(); $(`[data-scope="${S.scope}"]`).focus(); }; });
  $$('[data-filter]', dock).forEach((b) => { b.onclick = () => { S.filter = b.dataset.filter; renderDock(); $(`[data-filter="${S.filter}"]`).focus(); say(`${b.textContent.trim()}. F8 goes through these.`); }; });
  bindList(d);
}
function rowHTML(d, r) {
  const sel = S.sel === r.key; const ign = S.ignored.has(r.key);
  return `<li class="prow${ign ? ' ign' : ''}${sel ? ' sel' : ''}" data-key="${esc(r.key)}">
    <span class="sev sev-${r.sev}">${ico(SEVI[r.sev])} ${SEVW[r.sev]}</span>
    <span><button type="button" class="linkbtn ptog" aria-expanded="${sel}" data-key="${esc(r.key)}" style="text-decoration:none;text-align:left">${esc(r.text)}</button> <span class="ploc">· ${esc(locName(d, r))}${ign ? ' · ignored' : ''}</span></span>
    <span class="layer">${LAYERW[r.layer]}${r.tried ? ' · when tried' : ''}</span>
    ${sel ? `<div class="pcard">${r.tried ? `<div class="muted">When tried: ${esc(r.tried.text)}</div>` : ''}${r.literal ? '<div class="lit">Valid by the specification. A validator that applies the embedded Schematron rules literally rejects this (ADR 0007).</div>' : ''}
      ${whyTried(d, r)}
      <div class="acts">${r.fixes.map((f, i) => `<button type="button" class="qe-btn small" data-fix="${i}">${esc(f.label)}</button>`).join('')}${r.sev === 'warning' || r.sev === 'info' ? `<button type="button" class="qe-btn small" data-ign="1">${ign ? 'Stop ignoring' : 'Ignore'}</button>` : ''}<button type="button" class="qe-btn small" data-go="1">Show on the page</button></div>
      <details class="det why"><summary>Why? ${r.ruleId === 'UPDATE' ? 'ADR 0006' : r.ruleId}</summary><div>${r.specRef.map((s) => { const u = specURL(s); return u ? `<a href="${u}" target="_blank" rel="noopener">${esc(specLabel(s))}</a>` : esc(s); }).join(' · ')}</div><div class="muted">For constructors: <code>${esc(r.path)}</code>${r.code ? ` · <code>${esc(r.code)}</code>` : ''}</div></details></div>` : ''}
  </li>`;
}
// FB-01 seen when tried: why it never appeared, in words, with the rule that is involved
function whyTried(d, r) {
  const s = r.signal || (r.tried && r.tried.signal); if (!s || s.kind !== 'feedback-not-shown') return '';
  const la = laterAssignment(d, s);
  const rules = rpRules(d);
  if (la) return `<div class="explain">Rule ${la.idx + 1} gives this feedback: <i>${esc(ruleText(rules[la.idx]).w)}</i>. When rule ${la.idx + 1} runs, ${esc(la.id)} has no score yet: ${esc(la.id)} gets its value in rule ${la.later + 1}. So the test is never true.</div>`;
  const nr = s.detail.notRun || []; return nr.length ? `<div class="explain">The rule that would show it never ran in these tries.</div>` : `<div class="explain">No rule gives ${esc(s.message.params.outcome)} the value ${esc(s.message.params.identifier)}.</div>`;
}
function listHTML(d) {
  const rows = visibleRows(d);
  if (!rows.length) return `<p class="empty">${problemsOf(d).length ? 'Nothing of this kind.' : 'No problems in this question.'}${S.checking ? ' Checking…' : ''}</p>`;
  // many problems: group by rule, like Word groups the same mistake
  if (rows.length <= 12) return `<ul class="rlist" style="list-style:none;margin:0;padding:0">${rows.map((r) => rowHTML(d, r)).join('')}</ul>`;
  const groups = []; for (const r of rows) { let g = groups.find((x) => x.id === r.ruleId + r.sev); if (!g) groups.push(g = { id: r.ruleId + r.sev, ruleId: r.ruleId, sev: r.sev, rows: [] }); g.rows.push(r); }
  return groups.map((g) => { const open = g.rows.length === 1 || S.grp[g.id] !== false && (S.grp[g.id] || g.rows.some((r) => r.key === S.sel)); return g.rows.length === 1 ? `<ul style="list-style:none;margin:0;padding:0">${rowHTML(d, g.rows[0])}</ul>` : `<h3 class="pgh"><button type="button" data-grp="${esc(g.id)}" aria-expanded="${!!open}"><span class="sev sev-${g.sev}">${ico(SEVI[g.sev])} ${SEVW[g.sev]}</span> ${esc(g.ruleId)} · ${esc(g.rows[0].text.split(/[.:]/)[0])} · ${g.rows.length}</button></h3>${open ? `<ul style="list-style:none;margin:0;padding:0">${g.rows.map((r) => rowHTML(d, r)).join('')}</ul>` : ''}`; }).join('');
}
function bindList(d) {
  const pl = $('#plist');
  pl.onclick = (e) => {
    const g = e.target.closest('[data-grp]'); if (g) { S.grp[g.dataset.grp] = g.getAttribute('aria-expanded') !== 'true'; renderDock(); $(`[data-grp="${CSS.escape(g.dataset.grp)}"]`).focus(); return; }
    const t = e.target.closest('.ptog'); if (t) { if (S.sel === t.dataset.key) { S.sel = null; renderDock(); renderPage(); $(`.ptog[data-key="${CSS.escape(t.dataset.key)}"]`).focus(); } else selectProblem(t.dataset.key, false); return; }
    const li = e.target.closest('.prow'); if (!li) return; const r = problemsOf(d).find((x) => x.key === li.dataset.key); if (!r) return;
    const fb = e.target.closest('[data-fix]'); if (fb) { runFix(d, r, r.fixes[Number(fb.dataset.fix)]); return; }
    if (e.target.closest('[data-ign]')) { if (S.ignored.has(r.key)) S.ignored.delete(r.key); else S.ignored.add(r.key); renderDock(); renderPage(); renderStatus(); say(S.ignored.has(r.key) ? 'Ignored until you close the package. It still counts at save.' : 'No longer ignored.'); const b = $(`.ptog[data-key="${CSS.escape(r.key)}"]`); b && b.focus(); return; }
    if (e.target.closest('[data-go]')) { const t2 = $('#desk .is-target'); if (t2) { t2.scrollIntoView({ block: 'center' }); t2.focus(); } }
  };
  pkgBind();
}
function selectProblem(key, fromPage) {
  const d = cur(); const r = problemsOf(d).find((x) => x.key === key); if (!r) return;
  if (S.scope !== 'doc') S.scope = 'doc';
  if (!visibleRows(d).includes(r)) S.filter = 'all';
  S.sel = key; renderDock(); renderPage();
  const t = $('#desk .is-target'); if (t) t.scrollIntoView({ block: 'nearest' });
  const b = $(`.ptog[data-key="${CSS.escape(key)}"]`); if (b) { b.scrollIntoView({ block: 'nearest' }); b.focus(); }
  if (fromPage) say(`${SEVW[r.sev]}: ${r.text}`);
}
// F8 / Shift+F8: next / previous problem in the list as filtered (ADR 0005)
function nextProblem(dir) {
  if (S.mode === 'try') leaveTry(true);
  const d = cur(); const rows = visibleRows(d).filter((r) => !S.ignored.has(r.key));
  if (!rows.length) { say('No more problems of this kind.'); return; }
  let i = rows.findIndex((r) => r.key === S.sel);
  i = i < 0 ? (dir > 0 ? 0 : rows.length - 1) : (i + dir + rows.length) % rows.length;
  const r = rows[i]; S.f8++;
  selectProblem(r.key, false);
  say(`${i + 1} of ${rows.length}. ${SEVW[r.sev]}: ${r.text} ${r.fixes.length ? `Fix: ${r.fixes.map((f) => f.label).join(', or ')}.` : ''}`);
}
function runFix(d, r, f) {
  if (f.ask) { askText(f.ask, (v) => { if (!v) return; snap(d); const msg = applyFix(d, f, v); afterFix(d, r, msg); }); return; }
  snap(d); const msg = applyFix(d, f); afterFix(d, r, msg);
}
function afterFix(d, r, msg) {
  if (d.id === 'bees-6') { S.fixes6++; if (S.fixes6 >= 3 && S.f8 >= 3) mark('p6'); }
  if (d.id === 'bees-2' && !problemsOf(d).some((x) => x.ruleId === 'FB-01')) mark('p2');
  const rows = visibleRows(d).filter((x) => !S.ignored.has(x.key)); const i = rows.findIndex((x) => x.order >= r.order && x.key !== r.key);
  S.sel = null; S.checking = false; render();
  const left = counts(problemsOf(d));
  say(`${msg} ${plural(left.error, 'error')} and ${plural(left.warning, 'warning')} left. F8 goes to the next one.`);
  // focus stays in the list, on the next problem (not on the body)
  const nxt = rows[i] && $(`.ptog[data-key="${CSS.escape(rows[i].key)}"]`); (nxt || $('#plist') || $('#proof')).focus();
  if (!nxt) { const pl = $('#plist'); if (pl) { pl.tabIndex = -1; pl.focus(); } }
}
function askText(label, done) {
  const sc = $('#scrim'); const back = document.activeElement;
  sc.innerHTML = `<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="ask-t"><div class="qe-dialog-inner"><h2 class="qe-dialog-title" id="ask-t">${esc(label)}</h2><div class="qe-dialog-body"><label for="ask-v">What does the picture show? A screen reader reads this.</label><input class="qe-input" id="ask-v" style="width:100%"></div><div class="qe-dialog-buttons"><span class="grow"></span><button type="button" class="qe-btn qe-btn-default" id="ask-ok">OK</button><button type="button" class="qe-btn" id="ask-no">Cancel</button></div></div></div>`;
  sc.hidden = false; $('#ask-v').focus();
  const close = (v) => { sc.hidden = true; sc.innerHTML = ''; if (back && document.contains(back)) back.focus(); done(v); };
  $('#ask-ok').onclick = () => close($('#ask-v').value.trim()); $('#ask-no').onclick = () => close('');
  sc.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(''); } if (e.key === 'Enter' && e.target.id === 'ask-v') close($('#ask-v').value.trim()); if (e.key === 'Tab') { const f = $$('input, button', sc); const i = f.indexOf(document.activeElement); if (e.shiftKey && i === 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } };
}

// the scoring rules in the right pane (read-only here; the rules editor is step 4)
function renderScoring() {
  const d = cur(); const b = $('#scbody'); if (!b) return;
  const rp = kid(d.x.root, 'qti-response-processing'); const rules = rpRules(d);
  const ex = examplesFor(d);
  b.innerHTML = `${rp && rp.attributes.template ? `<p>Standard scoring: <b>${esc(rp.attributes.template.split('/').pop().replace('.xml', '').replace(/_/g, ' '))}</b>.</p>` : rules.length ? `<ol class="rules">${rules.map((r, i) => { const t = ruleText(r); return `<li data-rule="${i}">${esc(t.w)}<span class="f">${esc(t.f)}</span></li>`; }).join('')}</ol>` : '<p class="muted">No scoring.</p>'}
  <h3>Example students</h3><p class="help">The check tries the question with these answers in the background, and reports what only shows when tried (feedback that never appears, an empty score).</p>
  <ul class="log">${ex.map((e) => `<li>${esc(e.label)}</li>`).join('')}</ul>`;
}

// ---------- whole package: layers 1–2 always, layer 3 ("when tried") at save or on request ----------
function pkgReport() {
  const key = W.docs.map((d) => d.uid + ':' + d.ver).join(',');
  if (S.pkgRep && S.pkgRep.key === key) return S.pkgRep;
  const groups = new Map(); let n = 0;
  for (const d of W.docs) for (const r of problemsLayer12(d)) { n++; const k = r.ruleId + '|' + r.sev; if (!groups.has(k)) groups.set(k, { ruleId: r.ruleId, sev: r.sev, text: r.text, layer: r.layer, count: 0, docs: [] }); const g = groups.get(k); g.count++; if (!g.docs.includes(d)) g.docs.push(d); }
  S.pkgRep = { key, n, groups: [...groups.values()].sort((a, b) => SEVRANK[b.sev] - SEVRANK[a.sev] || b.count - a.count) };
  return S.pkgRep;
}
// layers 1–2 and updates only (fast, for 200 questions); the full list per question is problemsOf
function problemsLayer12(d) {
  if (d._p && d._p.ver === d.ver) return d._p.rows.filter((r) => r.layer !== 'tried');
  if (d._q && d._q.ver === d.ver) return d._q.rows;
  const rows = [];
  for (const p of T.checkSerializable(d.x)) rows.push({ layer: 'xsd', sev: p.severity, ruleId: 'XSD', text: T.formatMessage(p) });
  for (const p of T.validate(d.x)) rows.push({ layer: 'rule', sev: p.severity, ruleId: p.ruleId, text: T.formatMessage(p) });
  if (T.asiVersionOf(d.x) === '3.0.0') rows.push({ layer: 'update', sev: 'update', ruleId: 'UPDATE', text: 'QTI 3.0.0: written as QTI 3.0.1 when you save.' });
  d._q = { ver: d.ver, rows }; return rows;
}
function pkgHTML() {
  const rep = pkgReport(); const full = S.pkgFull;
  const withP = W.docs.filter((d) => problemsLayer12(d).some((r) => r.sev === 'error' || r.sev === 'warning')).length;
  const tried = full ? full.groups : [];
  const grp = (g, i, kind) => { const k = kind + i; const open = !!S.grp[k]; return `<div class="ruleg"><span class="sev sev-${g.sev}">${ico(SEVI[g.sev])} ${SEVW[g.sev]}</span><span><b>${esc(g.ruleId === 'UPDATE' ? 'Update' : g.ruleId)}</b></span><span>${esc(g.text)}</span><span><button type="button" class="qe-btn small" data-pg="${k}" aria-expanded="${open}">${g.count} in ${plural(g.docs.length, 'question')}</button></span>${open ? `<div class="docl">${g.docs.slice(0, 24).map((d) => `<button type="button" class="qe-btn" data-open="${d.uid}">${esc(d.title)}</button>`).join('')}${g.docs.length > 24 ? `<span class="muted">…and ${g.docs.length - 24} more (Filter in the package panel)</span>` : ''}</div>` : ''}</div>`; };
  return `<p class="pkgsum" style="padding:4px 6px">${plural(W.docs.length, 'question')}; ${withP} with errors or warnings. Grouped by rule; the button opens the questions.</p>
    ${rep.groups.map((g, i) => grp(g, i, 'r')).join('') || '<p class="empty">No problems in the package.</p>'}
    <h3 class="pgh" style="margin-top:10px">When tried</h3>
    ${full ? (tried.length ? tried.map((g, i) => grp(g, i, 't')).join('') : '<p class="empty">Nothing found when tried.</p>') : `<p class="progress" id="pkgprog">Tried at save, or now: <button type="button" class="qe-btn small" id="pkgtry">Try every question now</button></p>`}`;
}
function pkgBind() {
  const pl = $('#plist'); if (!pl || S.scope !== 'pkg') return;
  pl.onclick = (e) => {
    const g = e.target.closest('[data-pg]'); if (g) { S.grp[g.dataset.pg] = !S.grp[g.dataset.pg]; renderDock(); $(`[data-pg="${g.dataset.pg}"]`).focus(); return; }
    const o = e.target.closest('[data-open]'); if (o) { S.scope = 'doc'; openDoc(Number(o.dataset.open)); return; }
    if (e.target.closest('#pkgtry')) tryAll(() => { renderDock(); const f = $('#plist h3'); say(`Tried every question with its example students: ${S.pkgFull.n} found.`); if (f) { f.tabIndex = -1; f.focus(); } });
  };
}
// layer 3 for every question, in chunks so the window stays responsive
function tryAll(done) {
  const groups = new Map(); let i = 0; let n = 0;
  const step = () => {
    const end = Math.min(W.docs.length, i + 20);
    for (; i < end; i++) { const d = W.docs[i]; for (const r of problemsOf(d).filter((x) => x.layer === 'tried' || x.tried)) { n++; const t = r.tried ? { ...r, ruleId: r.ruleId, text: r.tried.text } : r; const k = t.ruleId; if (!groups.has(k)) groups.set(k, { ruleId: t.ruleId, sev: t.sev, text: t.text.replace(/ in \d+ tries.*$/, '.'), count: 0, docs: [] }); const g = groups.get(k); g.count++; if (!g.docs.includes(d)) g.docs.push(d); } }
    const pr = $('#pkgprog'); if (pr) pr.textContent = `Trying… ${i} of ${W.docs.length}`;
    if (i < W.docs.length) setTimeout(step, 0); else { S.pkgFull = { n, groups: [...groups.values()] }; done && done(); }
  };
  step();
}

// ---------- Try as student: Word's Print Preview ----------
// Left: the settings (the scenario; not saved in the question). Middle: the page in the player.
// Right: What happened (like Reveal Formatting). The engine of packages/qti-model scores; the player
// shows. Defaults: spec defaults, with feedback, review and solution on (ADR 0015).
const VIEWS = [['candidate', 'Student'], ['scorer', 'Scorer'], ['author', 'Author'], ['tutor', 'Tutor'], ['proctor', 'Proctor'], ['testConstructor', 'Test constructor']];
const STUDENTS = [['default', 'Default student', null, []], ['read', 'Has it read aloud', 'computer-read-aloud', ['spoken']], ['gloss', 'Uses a glossary', null, ['glossary-on-screen']], ['readgloss', 'Read aloud and glossary', 'computer-read-aloud', ['spoken', 'glossary-on-screen']], ['sr', 'Uses a screen reader', 'screen-reader', []]];
const PV = new Map();
function pvOf(d) {
  if (!PV.has(d.uid)) PV.set(d.uid, { set: { maxAttempts: 1, showFeedback: true, allowReview: true, showSolution: true, validate: false, allowSkipping: true, view: 'candidate', student: 'default', lang: '', ctx: { candidateIdentifier: '', testIdentifier: '', environmentIdentifier: 'preview' }, time: 20 }, seedIdx: 0, locks: {}, shuffle: 1, draws: [], phase: 'answering', pilcrow: false });
  const pv = PV.get(d.uid);
  if (pv.ver !== d.ver) { pv.ver = d.ver; pv.session = null; }
  return pv;
}
const isAdaptive = (d) => d.x.root.attributes.adaptive === 'true';
const hasTemplate = (d) => !!kid(d.x.root, 'qti-template-processing');
const hasShuffle = (d) => !!find(d.x.root, (e) => e.attributes.shuffle === 'true');
const declOf = (d, id) => [...kids(d.x.root, 'qti-response-declaration'), ...kids(d.x.root, 'qti-outcome-declaration'), ...kids(d.x.root, 'qti-template-declaration')].find((x) => x.attributes.identifier === id);
const fmtV = (v) => (v === null || v === undefined ? 'NULL' : v.cardinality === 'record' ? '{…}' : T.scalars(v).map((s) => T.formatScalar(v.baseType, s)).join(', ') || 'NULL');
function toEngine(d, id, raw) {
  const dc = declOf(d, id); if (!dc) return null; const bt = dc.attributes['base-type']; const card = dc.attributes.cardinality;
  const list = raw === null || raw === undefined || raw === '' ? [] : Array.isArray(raw) ? raw.filter((x) => x !== '' && x !== null) : [raw];
  if (!list.length) return null;
  try { return card === 'single' ? T.single(bt, T.parseScalar(bt, String(list[0]))) : T.container(card, bt, list.map((s) => T.parseScalar(bt, String(s)))); } catch { return null; }
}
const toPlayer = (v) => (v === null || v === undefined ? null : v.cardinality === 'single' ? T.formatScalar(v.baseType, v.value) : T.scalars(v).map((s) => T.formatScalar(v.baseType, s)));

function startSession(d, why) {
  const pv = pvOf(d);
  pv.trace = []; pv.log = []; pv.resps = []; pv.phase = 'answering'; pv.differ = null; pv.vmsg = null; pv.lastResponses = null; pv.signals = [];
  pv.tpl = null; pv.fail = null;
  if (hasTemplate(d)) {
    const copy = withLocks(d.x, pv.locks); const rnd = () => mulberry(SEEDS[pv.seedIdx % SEEDS.length] + 1000 * Math.floor(pv.seedIdx / SEEDS.length));
    pv.tpl = T.runTemplateProcessing(copy.root, { random: rnd() });
    if (pv.tpl.constraintsFailed) pv.fail = T.previewSignals(copy.root, { random: rnd() }).find((s) => s.kind === 'template-constraint-unsatisfiable');
    if (why === 'draw') pv.draws.push({ n: pv.draws.length + 1, vals: Object.fromEntries(Object.entries(pv.tpl.templateValues).map(([k, v]) => [k, fmtV(v)])), failed: pv.tpl.constraintsFailed, locks: { ...pv.locks } });
  }
  const variables = { QTI_CONTEXT: null };
  pv.session = T.createItemSession(d.x.root, { ...(isAdaptive(d) ? {} : { maxAttempts: pv.set.maxAttempts }), ...(pv.tpl ? { templateValues: pv.tpl.templateValues, correctResponses: pv.tpl.correctResponses, defaults: pv.tpl.defaults } : {}), random: mulberry(SEEDS[0]), trace: (e) => pv.trace.push(e) });
  pv.xml = bakedXML(d, pv);
}
// The player gets the values the engine drew: the template values become defaults and the correct
// responses are written in, on a preview copy (the question itself is not changed).
function bakedXML(d, pv) {
  const c = structuredClone(d.x);
  if (pv.tpl) {
    for (const td of kids(c.root, 'qti-template-declaration')) { const v = pv.tpl.templateValues[td.attributes.identifier]; if (v !== undefined) { td.children = [el('qti-default-value', {}, [el('qti-value', {}, [tx(fmtV(v))])])]; } }
    c.root.children = c.root.children.filter((x) => !(x.kind === 'element' && x.name === 'qti-template-processing'));
    for (const [id, v] of Object.entries(pv.tpl.correctResponses || {})) { const rd = kids(c.root, 'qti-response-declaration').find((x) => x.attributes.identifier === id); if (rd && v !== null) { rd.children = rd.children.filter((x) => !(x.kind === 'element' && x.name === 'qti-correct-response')); rd.children.unshift(el('qti-correct-response', {}, T.scalars(v).map((s) => el('qti-value', {}, [tx(T.formatScalar(v.baseType, s))])))); } }
  }
  return T.serializeItem(c);
}
function playerItem() { const ic = $('#pvhost item-container'); return ic && ic.shadowRoot ? ic.shadowRoot.querySelector('qti-assessment-item') : null; }
function mountPlayer(d) {
  const pv = pvOf(d); const host = $('#pvhost'); if (!host) return;
  host.innerHTML = '';
  const qi = document.createElement('qti-item'); qi.setAttribute('view', pv.set.view);
  const ic = document.createElement('item-container'); qi.appendChild(ic); host.appendChild(qi);
  try { ic.itemDoc = QtiComponents.qtiTransformItem().parse(pv.xml).shuffleInteractions(pv.shuffle + 1).htmlDoc(); } catch (e) { host.innerHTML = `<p class="np">The player could not show this question: ${esc(e.message)}</p>`; }
  const sheet = new CSSStyleSheet();
  sheet.replaceSync('qti-catalog-info{display:none !important;} [data-pv-hidden]{display:block !important;opacity:.7;border-left:2px dotted currentColor;padding-left:6px;text-decoration:underline dotted;} [data-pv-hidden]::before{content:"Hidden · " attr(data-pv-hidden);display:block;font:12px/1.4 system-ui,sans-serif;text-decoration:none;} .pv-nofb qti-feedback-block, .pv-nofb qti-feedback-inline{display:none !important;}  qti-end-attempt-interaction::part(button){color:var(--qe-text);background:var(--qe-panel);border:1px solid var(--qe-text);}');
  const adopt = () => { if (ic.shadowRoot && !ic.shadowRoot.adoptedStyleSheets.includes(sheet)) ic.shadowRoot.adoptedStyleSheets = [...ic.shadowRoot.adoptedStyleSheets, sheet]; };
  let n = 0; const wait = () => { const it = playerItem(); if (it) { adopt(); afterPlayerUpdate(d); return; } if (n++ < 60) setTimeout(wait, 30); }; wait();
}
function readResponses(d) {
  const it = playerItem(); const out = {}; if (!it) return out;
  const vars = it.variables || [];
  for (const rd of kids(d.x.root, 'qti-response-declaration')) { const id = rd.attributes.identifier; const ix = interactionFor(d.x.root, id); if (ix && ix.name === 'qti-end-attempt-interaction') { out[id] = T.single('boolean', false); continue; } const v = vars.find((x) => x.identifier === id); out[id] = toEngine(d, id, v ? v.value : null); }
  return out;
}
// after the engine ran: the player shows the engine's outcomes (feedback follows them)
function afterPlayerUpdate(d) {
  const pv = pvOf(d); const it = playerItem(); if (!it) return;
  const host = it.closest('item-container') || it.parentNode;
  const outs = pv.session.outcomes;
  if (pv.log.length) for (const od of kids(d.x.root, 'qti-outcome-declaration')) { const id = od.attributes.identifier; try { it.updateOutcomeVariable(id, toPlayer(outs[id] ?? null)); } catch { /* player keeps its own */ } }
  const closed = pv.session.state === 'closed';
  const hideFb = closed && !pv.set.showFeedback;
  const root = it.getRootNode(); const box = root.host ? root : document;
  // Show ¶: hidden feedback and content for other views appear as hidden text
  setTimeout(() => {
    for (const f of [...box.querySelectorAll('qti-feedback-block, qti-feedback-inline')]) { f.removeAttribute('data-pv-hidden'); if (hideFb) continue; if (pv.pilcrow && f.showStatus !== 'on') f.setAttribute('data-pv-hidden', `feedback ${f.getAttribute('identifier')}`); }
    for (const r of [...box.querySelectorAll('qti-rubric-block')]) { r.removeAttribute('data-pv-hidden'); if (pv.pilcrow && getComputedStyle(r).display === 'none') r.setAttribute('data-pv-hidden', `only for ${r.getAttribute('view')}`); }
    it.classList.toggle('pv-nofb', hideFb);
    // the player does not pass the interaction's aria-label on to its input (finding for preview-citolab)
    for (const ix of [...it.querySelectorAll('[aria-label]')]) { const inp = ix.shadowRoot && ix.shadowRoot.querySelector('input, textarea, select'); if (inp && !inp.hasAttribute('aria-label')) inp.setAttribute('aria-label', ix.getAttribute('aria-label')); }
    it.readonly = pv.phase !== 'answering';
  }, 60);
}

function renderTry() {
  const d = cur(); const pv = pvOf(d); if (!pv.session) startSession(d, 'draw');
  const work = $('#work');
  if (!$('#pvhost') || work.dataset.doc !== String(d.uid)) {
    work.dataset.doc = String(d.uid);
    work.innerHTML = `<aside class="side l" aria-labelledby="ps-t"><div class="qe-panelhead"><h2 class="qe-panelhead-title" id="ps-t">Try as student</h2></div><div class="pbody" id="pset"></div></aside>
      <div class="desk-wrap" style="grid-template-rows:auto minmax(0,1fr)"><div class="pvbar" id="pvbar"></div><main class="desk" id="pvdesk" aria-label="The question as the student gets it" tabindex="0"><div class="pvpaper"><div id="pvhost"></div></div><div class="pvfoot" id="pvfoot"></div><div class="balloons" id="pvbal" role="group" aria-label="Notes in the margin"></div><p class="onepl">This is one player: Citolab qti-components 9.6.2. Other players can show the question differently (spacing, order on screen, the look of feedback). The score is the editor's own.</p></main></div>
      <aside class="side r" aria-labelledby="wh-t"><div class="qe-panelhead"><h2 class="qe-panelhead-title" id="wh-t">What happened</h2></div><div class="pbody wh" id="whbody"></div></aside>`;
    mountPlayer(d);
  }
  renderSettings(); renderPvBar(); renderPvFoot(); renderBalloons(); renderWhat();
}
function enterTry() { S.mode = 'try'; const d = cur(); const pv = pvOf(d); if (!pv.session) startSession(d, 'draw'); $('#work').innerHTML = ''; render(); const b = $('#pvsubmit') || $('#pset select'); b && b.focus(); say(`Try as student: ${d.title}. ${scenarioLine(d)} Ctrl+Enter submits; Esc goes back.`); }
function leaveTry(quiet) { S.mode = 'edit'; $('#work').innerHTML = ''; $('#work').dataset.doc = ''; render(); if (!quiet) { $('#trybtn').focus(); say('Back to editing.'); } }
function scenarioLine(d) { const s = pvOf(d).set; return isAdaptive(d) ? 'Adaptive: until the question says it is finished.' : `${s.maxAttempts === 0 ? 'Unlimited attempts' : plural(s.maxAttempts, 'attempt')}; feedback ${s.showFeedback ? 'on' : 'off'} after the last; review ${s.allowReview ? 'on' : 'off'}; right answer ${s.showSolution ? 'on' : 'off'}.`; }

function renderSettings() {
  const d = cur(); const pv = pvOf(d); const s = pv.set; const b = $('#pset');
  const ad = isAdaptive(d);
  const langs = [...new Set([d.x.root.attributes['xml:lang'] || '', ...(() => { const l = []; walk(d.x.root, (e) => { if (e.name === 'qti-card-entry' && e.attributes['xml:lang']) l.push(e.attributes['xml:lang']); }); return l; })()].filter(Boolean))];
  const tvals = pv.tpl ? Object.entries(pv.tpl.templateValues) : [];
  b.innerHTML = `<div class="startbtn"><button type="button" class="qe-btn" id="pvstart">${ico('i-back')} Start over</button><span class="muted" id="pvcount">${attemptLine(d)}</span></div>
    <div class="pset"><label for="st-student">Student <span class="qn">PNP</span></label><select class="qe-input" id="st-student">${STUDENTS.map(([k, t]) => `<option value="${k}" ${s.student === k ? 'selected' : ''}>${t}</option>`).join('')}</select><p class="help">Shows what this student gets: read-aloud text and alternatives from the catalog.</p></div>
    <div class="pset"><label for="st-att">Attempts <span class="qn">max-attempts</span></label>${ad ? `<p class="help" id="st-att">Adaptive question: until it says it is finished. The number of attempts does not apply.</p>` : `<select class="qe-input" id="st-att">${[[1, '1 attempt (default)'], [2, '2 attempts'], [3, '3 attempts'], [5, '5 attempts'], [0, 'Unlimited']].map(([v, t]) => `<option value="${v}" ${s.maxAttempts === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`}</div>
    <div class="pset"><label for="st-fb">After the last attempt <span class="qn">show-feedback</span></label><select class="qe-input" id="st-fb"><option value="1" ${s.showFeedback ? 'selected' : ''}>Show feedback</option><option value="0" ${s.showFeedback ? '' : 'selected'}>No feedback</option></select></div>
    <div class="pset"><span class="lbl">Afterwards</span><label class="chk"><input type="checkbox" id="st-rev" ${s.allowReview ? 'checked' : ''}> Student may look back <span class="qn">allow-review</span></label><label class="chk"><input type="checkbox" id="st-sol" ${s.showSolution ? 'checked' : ''}> Show the right answer <span class="qn">show-solution</span></label></div>
    <div class="pset"><label for="st-val">Answers <span class="qn">validate-responses</span></label><select class="qe-input" id="st-val"><option value="0" ${s.validate ? '' : 'selected'}>Accept any answer</option><option value="1" ${s.validate ? 'selected' : ''}>Only valid answers</option></select><p class="help">Valid: as many choices as the question asks for, a filled-in required gap, text that fits the pattern.</p></div>
    ${hasShuffle(d) ? `<div class="pset"><span class="lbl">Order of the answers <span class="qn">shuffle</span></span><div class="row"><span>Shuffled · order ${pv.shuffle}</span><button type="button" class="qe-btn small" id="st-shuf">Shuffle again</button></div></div>` : ''}
    ${pv.tpl ? `<div class="pset"><span class="lbl">Values <span class="qn">template variables</span></span>
      <table class="vals"><thead><tr><th scope="col">Name</th><th scope="col">Value</th><th scope="col"><span class="sr">Lock</span></th></tr></thead><tbody>${tvals.map(([k, v]) => `<tr><th scope="row">«${esc(k)}»</th><td class="v">${pv.locks[k] !== undefined ? `<input class="qe-input" style="width:64px" type="number" data-lockv="${esc(k)}" value="${esc(pv.locks[k])}" aria-label="Locked value of ${esc(k)}">` : esc(fmtV(v))}</td><td><button type="button" class="qe-btn lockbtn" data-lock="${esc(k)}" aria-pressed="${pv.locks[k] !== undefined}" aria-label="${pv.locks[k] !== undefined ? `Unlock ${esc(k)}` : `Lock ${esc(k)} at ${esc(fmtV(v))}`}">${ico(pv.locks[k] !== undefined ? 'i-lock' : 'i-unlock')}</button></td></tr>`).join('')}</tbody></table>
      <div class="row"><button type="button" class="qe-btn small" id="st-draw">${ico('i-dice')} Draw again</button><span class="muted">F9 · draw ${pv.draws.length}</span></div>
      ${pv.fail ? `<div class="drawfail" role="note">${failText(d, pv)}</div>` : ''}
      ${pv.draws.length > 1 ? `<details class="det"><summary>Draws so far (${pv.draws.length})</summary><ol>${pv.draws.slice(-8).map((x) => `<li>${x.failed ? 'no values found' : Object.entries(x.vals).map(([k, v]) => `${k} = ${v}`).join(', ')}${Object.keys(x.locks).length ? ` (locked: ${Object.entries(x.locks).map(([k, v]) => `${k} = ${v}`).join(', ')})` : ''}</li>`).join('')}</ol></details>` : ''}</div>` : ''}
    <div class="pset"><label for="st-view">Seen as <span class="qn">view</span></label><select class="qe-input" id="st-view">${VIEWS.map(([k, t]) => `<option value="${k}" ${s.view === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    ${langs.length > 1 ? `<div class="pset"><label for="st-lang">Language <span class="qn">xml:lang</span></label><select class="qe-input" id="st-lang">${langs.map((l) => `<option value="${l}" ${(s.lang || langs[0]) === l ? 'selected' : ''}>${langName(l)}</option>`).join('')}</select></div>` : ''}
    <button type="button" class="linkbtn" id="st-more" style="justify-self:start">More settings…</button>
    <p class="defnote">These settings are for trying only; they are not saved in the question. A single question has no settings of its own, so it starts from the QTI defaults, with feedback, review and the right answer switched on (ADR 0015).</p>`;
  const on = (id, f) => { const e = $('#' + id); if (e) e.onchange = f; };
  on('st-student', (e) => { s.student = e.target.value; renderBalloons(); renderWhat(); keep('st-student'); const st = STUDENTS.find((x) => x[0] === s.student); say(`${st[1]}.`); if (d.id === 'bees-4' && s.student === 'readgloss') mark('p4'); });
  on('st-att', (e) => { s.maxAttempts = Number(e.target.value); restart(d, 'st-att', `Started over with ${e.target.selectedOptions[0].text.toLowerCase()}.`); });
  on('st-fb', (e) => { s.showFeedback = e.target.value === '1'; renderAll(d, 'st-fb'); afterPlayerUpdate(d); });
  on('st-rev', (e) => { s.allowReview = e.target.checked; renderAll(d, 'st-rev'); });
  on('st-sol', (e) => { s.allowSolution = e.target.checked; s.showSolution = e.target.checked; renderAll(d, 'st-sol'); });
  on('st-val', (e) => { s.validate = e.target.value === '1'; pv.vmsg = null; renderAll(d, 'st-val'); say(s.validate ? 'Only valid answers: the player checks the answer before it is sent.' : 'Any answer is sent.'); });
  on('st-view', (e) => { s.view = e.target.value; const qi = $('#pvhost qti-item'); if (qi) qi.setAttribute('view', s.view); renderAll(d, 'st-view'); afterPlayerUpdate(d); say(`Seen as ${e.target.selectedOptions[0].text}.`); });
  on('st-lang', (e) => { s.lang = e.target.value; renderBalloons(); keep('st-lang'); });
  const c = (id, f) => { const e = $('#' + id); if (e) e.onclick = f; };
  c('pvstart', () => restart(d, 'pvstart', 'Started over.'));
  c('st-shuf', () => { pv.shuffle++; restart(d, 'st-shuf', `Shuffled again: order ${pv.shuffle}.`); });
  c('st-draw', () => drawAgain(d));
  c('st-more', () => moreSettings(d));
  $$('[data-lockv]', b).forEach((x) => { x.onchange = () => { const k = x.dataset.lockv; pv.locks[k] = String(x.value); restart(d, null); say(`${k} is locked at ${x.value}.${pv.fail ? ' ' + failText(d, pv, true) : ''}`); const nb = $(`[data-lockv="${CSS.escape(k)}"]`); nb && nb.focus(); if (d.id === 'bees-3' && pv.fail && pv.draws.length >= 6) mark('p3'); }; });
  $$('[data-lock]', b).forEach((x) => { x.onclick = () => { const k = x.dataset.lock; if (pv.locks[k] !== undefined) delete pv.locks[k]; else pv.locks[k] = fmtV(pv.tpl.templateValues[k]); restart(d, null, pv.locks[k] !== undefined ? `${k} is locked at ${pv.locks[k]}. Draw again keeps it; you can type another value.` : `${k} is unlocked.`); const nb = $(`[data-lockv="${CSS.escape(k)}"]`) || $(`[data-lock="${CSS.escape(k)}"]`); nb && nb.focus(); }; });
}
const keep = (id) => { const e = $('#' + id); e && e.focus(); };
function renderAll(d, focusId) { renderSettings(); renderPvBar(); renderPvFoot(); renderBalloons(); renderWhat(); if (focusId) keep(focusId); }
function restart(d, focusId, msg) { startSession(d, 'draw'); mountPlayer(d); renderAll(d, focusId); if (msg) say(msg); }
function drawAgain(d) {
  const pv = pvOf(d); if (!pv.tpl) return; pv.seedIdx++; startSession(d, 'draw'); mountPlayer(d); renderAll(d, 'st-draw');
  const v = Object.entries(pv.tpl.templateValues).map(([k, x]) => `${k} = ${fmtV(x)}`).join(', ');
  say(pv.fail ? `Draw ${pv.draws.length}: no values found in 100 draws. ${failText(d, pv, true)}` : `Draw ${pv.draws.length}: ${v}.`);
  if (d.id === 'bees-3' && pv.draws.length >= 6 && pv.fail && pv.draws.some((x) => Object.keys(x.locks).length)) mark('p3');
}
function failText(d, pv, plain) {
  const f = pv.fail; const tp = kid(d.x.root, 'qti-template-processing');
  const own = kids(tp, 'qti-template-constraint'); const cons = (f.detail.constraints || []);
  const lockN = cons.filter((c) => { const m = /qti-template-constraint\[(\d+)\]/.exec(c.path); return m && Number(m[1]) > own.length; }).reduce((a, c) => a + c.failures, 0);
  const ownN = cons.reduce((a, c) => a + c.failures, 0) - lockN;
  const locks = Object.entries(pv.locks).map(([k, v]) => `${k} = ${v}`).join(', ');
  const cond = own.map((c) => fx(kids(c)[0])).join(' and ');
  const defs = kids(d.x.root, 'qti-template-declaration').map((t) => `${t.attributes.identifier} = ${textOf(kid(t, 'qti-default-value') || t).trim()}`).join(', ');
  const s = `No values found in ${f.message.params.attempts} draws${locks ? `: with ${locks}, the condition ${cond} cannot be met` : ''}. The condition failed ${ownN} times${lockN ? `, the lock ${lockN} times` : ''}. The question uses its default values (${defs}).`;
  return plain ? s : `${ico('i-warn')} ${esc(s)} ${locks ? `<button type="button" class="qe-btn small" id="st-unlock">Unlock all</button>` : ''}`;
}
function attemptLine(d) {
  const pv = pvOf(d); const ses = pv.session; const s = pv.set;
  if (isAdaptive(d)) return `Attempt ${ses.numAttempts + (ses.state === 'closed' ? 0 : 1)} · ${ses.state === 'closed' ? 'finished' : 'until finished'}`;
  const max = s.maxAttempts; return ses.state === 'closed' ? `${plural(ses.numAttempts, 'attempt')} · finished` : `Attempt ${ses.numAttempts + 1}${max ? ` of ${max}` : ''}`;
}
function renderPvBar() {
  const d = cur(); const pv = pvOf(d); const ses = pv.session; const closed = ses.state === 'closed';
  const canRev = closed && pv.set.allowReview; const canSol = closed && pv.set.showSolution;
  $('#pvbar').innerHTML = `<span class="qe-segment" role="group" aria-label="What the student sees"><button type="button" data-ph="answering" aria-pressed="${pv.phase === 'answering'}" ${closed ? 'disabled' : ''}>Answering</button><button type="button" data-ph="review" aria-pressed="${pv.phase === 'review'}" ${canRev ? '' : 'disabled'}>Review</button><button type="button" data-ph="solution" aria-pressed="${pv.phase === 'solution'}" ${canSol ? '' : 'disabled'}>Right answer</button></span>
    <span class="state">${esc(attemptLine(d))}</span><span class="grow"></span>
    <button type="button" class="qe-btn" id="pvpil" aria-pressed="${pv.pilcrow}" title="Ctrl+Shift+8">${ico('i-pilcrow')} Show hidden</button>`;
  $$('[data-ph]', $('#pvbar')).forEach((b) => { b.onclick = () => setPhase(d, b.dataset.ph); });
  $('#pvpil').onclick = () => togglePil(d);
}
function togglePil(d) { const pv = pvOf(d); pv.pilcrow = !pv.pilcrow; renderPvBar(); afterPlayerUpdate(d); keep('pvpil'); say(pv.pilcrow ? 'Hidden feedback and content for other views are shown as hidden text, with a dotted line.' : 'Hidden content is hidden again.'); }
function setPhase(d, ph) {
  const pv = pvOf(d); const it = playerItem(); pv.phase = ph;
  if (it) {
    if (ph === 'solution') { pv.noCorrect = []; for (const rd of kids(d.x.root, 'qti-response-declaration')) { const id = rd.attributes.identifier; const ix = interactionFor(d.x.root, id); if (ix && ix.name === 'qti-end-attempt-interaction') continue; const v = pv.session.correctResponses[id] ?? null; if (v === null) pv.noCorrect.push(id); try { it.updateResponseVariable(id, toPlayer(v)); } catch { /* ignore */ } } }
    else if (pv.lastResponses) for (const [id, v] of Object.entries(pv.lastResponses)) { const ix = interactionFor(d.x.root, id); if (ix && ix.name === 'qti-end-attempt-interaction') continue; try { it.updateResponseVariable(id, toPlayer(v)); } catch { /* ignore */ } }
    // the player shows given values in its interactions: set them again on the elements
    syncInteractions(d, ph === 'solution' ? pv.session.correctResponses : pv.lastResponses || {});
  }
  renderPvBar(); renderPvFoot(); renderWhat(); afterPlayerUpdate(d);
  const b = $(`#pvbar [data-ph="${ph}"]`); b && b.focus();
  say(ph === 'solution' ? `The right answer${pv.noCorrect && pv.noCorrect.length ? `; no right answer for ${pv.noCorrect.join(', ')}` : ''}. Answers cannot be changed.` : ph === 'review' ? 'Review: the student\'s own answers; they cannot be changed.' : 'Answering.');
  if (d.id === 'bees-1' && ph === 'solution' && pv.log.filter((l) => l.score === '0').length >= 2 && pv.log.some((l) => l.score === '1')) mark('p1');
}
function syncInteractions(d, values) {
  const it = playerItem(); if (!it) return;
  for (const ix of [...it.querySelectorAll('[response-identifier]')]) { const id = ix.getAttribute('response-identifier'); if (!(id in values)) continue; try { ix.response = toPlayer(values[id]); } catch { /* not every interaction takes it */ } }
}
function renderPvFoot() {
  const d = cur(); const pv = pvOf(d); const closed = pv.session.state === 'closed';
  $('#pvfoot').innerHTML = `<button type="button" class="qe-btn qe-btn-default" id="pvsubmit" ${closed || pv.phase !== 'answering' ? 'disabled' : ''} title="Ctrl+Enter">Submit answer</button>
    <span class="msg" id="pvmsg">${closed ? (pv.set.showFeedback || isAdaptive(d) ? 'The attempts are over.' : 'The attempts are over. No feedback after the last attempt (setting).') : pv.log.length ? 'Change the answer and submit again.' : ''}</span>
    ${pv.vmsg ? `<div class="vmsg" role="note">${ico('i-warn')} Not sent: the answer is not valid, so the attempt does not count. ${pv.vmsg.map((v) => `The student sees <b>“${esc(v.student)}”</b>${v.own ? ` (your message; the rule: ${esc(v.rule)})` : ' (the player\'s own words; you can write your own in the question\'s properties)'}.`).join(' ')} <span class="qn">${pv.vmsg.map((v) => esc(v.kind)).join(', ')}</span></div>` : ''}
    ${pv.differ ? `<div class="differ" role="note">${ico('i-warn')} Players can differ: this player worked out SCORE = ${esc(pv.differ.player)}, the editor's engine ${esc(pv.differ.engine)}. The editor's score counts; the difference is logged for the conformance tests.</div>` : ''}`;
  $('#pvsubmit').onclick = () => submit(d);
}
function submit(d, endAttempt) {
  const pv = pvOf(d); const it = playerItem(); if (!it || pv.session.state === 'closed') return;
  const responses = readResponses(d);
  // validate-responses: the editor's own check (rp.checkResponses); the player also shows its message
  if (pv.set.validate && !endAttempt) {
    const bad = T.checkResponses(d.x.root, responses);
    if (bad.length) {
      try { it.validate(true); } catch { /* the player may not check this interaction */ }
      pv.vmsg = bad.map((v) => ({ student: v.customMessage || T.formatModelMessage(v, T.responseMessagesEn), rule: T.formatModelMessage(v, T.responseMessagesEn), own: !!v.customMessage, kind: v.kind }));
      renderPvFoot(); say(`Not sent. The student sees: ${pv.vmsg.map((v) => v.student).join(' ')}`); keep('pvsubmit'); if (d.id === 'bees-2') mark('p5'); return;
    }
  }
  pv.vmsg = null;
  if (endAttempt) responses[endAttempt.id] = T.single('boolean', true);
  // the player works out its own score too; the editor's engine is the one that counts (ADR 0015)
  let playerScore = null;
  try { if (endAttempt) it.updateResponseVariable(endAttempt.id, 'true'); it.processResponse(endAttempt ? endAttempt.count : true); const o = it.getOutcome('SCORE'); playerScore = o ? o.value : null; } catch { playerScore = null; }
  const dur = d.x.root.attributes['time-dependent'] === 'true' ? pv.set.time : undefined;
  const res = pv.session.submit(responses, dur ? { duration: dur } : {});
  pv.lastResponses = responses;
  const score = res.outcomes.SCORE ?? null;
  pv.log.push({ n: res.attempt, counted: res.counted, answer: Object.entries(responses).filter(([k, v]) => v !== null && !(v.baseType === 'boolean' && v.value === false)).map(([k, v]) => `${k}: ${fmtV(v)}`).join('; ') || 'no answer', score: fmtV(score), fb: fmtV(res.outcomes.FEEDBACK ?? null), status: fmtV(res.outcomes.completionStatus ?? null) });
  const eng = score === null ? null : Number(score.value); const ply = playerScore === null || playerScore === undefined || playerScore === '' ? null : Number(playerScore);
  pv.differ = eng !== ply && !(eng === null && ply === 0) ? { player: ply === null ? 'NULL' : String(ply), engine: eng === null ? 'NULL' : String(eng) } : null;
  pv.resps.push(responses);
  try { pv.signals = T.previewSignals(d.x.root, { attempts: pv.resps, ...(pv.tpl ? { templateValues: pv.tpl.templateValues, correctResponses: pv.tpl.correctResponses, defaults: pv.tpl.defaults } : {}) }); } catch { pv.signals = []; }
  afterPlayerUpdate(d);
  if (res.closed) pv.phase = 'answering';
  renderAll(d); if (!res.closed) keep('pvsubmit');
  if (res.closed) { const b = $('#pvbar [data-ph="solution"]:not([disabled])') || $('#pvbar [data-ph="review"]:not([disabled])') || $('#pvstart'); b && b.focus(); }
  const fbShown = shownFeedback(d).map((f) => f.id);
  say(`Attempt ${res.attempt}${res.counted ? '' : ' (does not count)'}: score ${fmtV(score)}${fbShown.length ? `, feedback ${fbShown.join(', ')}` : ''}.${res.closed ? ' The attempts are over.' : ''}`);
}
// every feedback element with what the engine says about it: not shown (a preview signal, with the
// reason) or shown (no signal)
function feedbackState(d) {
  const pv = pvOf(d); const { m } = pathMap(d.x.root); const out = [];
  walk(d.x.root, (e) => { if (!/^qti-(feedback-block|feedback-inline|modal-feedback)$/.test(e.name)) return; const p = m.get(e); const sig = (pv.signals || []).find((s) => s.kind === 'feedback-not-shown' && s.path === p); out.push({ el: e, path: p, id: e.attributes.identifier, outcome: e.attributes['outcome-identifier'], vis: !!pv.log.length && !sig, sig, text: textOf(e).trim() }); });
  return out;
}
const shownFeedback = (d) => feedbackState(d).filter((f) => f.vis);

// Simulate PNP (ADR 0014, 0043): readAs from packages/qti-model; shown as notes in the margin,
// like Word's comments in Print Preview with markup.
function renderBalloons() {
  const d = cur(); const pv = pvOf(d); const s = pv.set; const st = STUDENTS.find((x) => x[0] === s.student);
  const box = $('#pvbal'); if (!box) return;
  if (s.student === 'default') { box.innerHTML = ''; return; }
  const r = T.readAs(d.x.root, { reader: st[2] || undefined, supports: st[3], lang: s.lang || '' });
  const blockName = (b) => { const t = textOf(b.element).trim().replace(/\s+/g, ' '); return t.length > 40 ? t.slice(0, 39) + '…' : t; };
  const notes = [];
  for (const b of r.blocks) {
    if (st[2] && (b.spoken || b.quietBlock)) notes.push(`<div class="bal${b.quietBlock ? ' quiet' : ''}"><small>Block ${b.index + 1} · ${esc(blockName(b))}</small>${b.quietBlock ? 'Not read aloud.' : `The voice reads: “${esc(b.spoken)}”`}${b.quiet.length ? `<br><span class="muted">Skipped: ${b.quiet.map((q) => `“${esc(q.trim())}”`).join(', ')}</span>` : ''}</div>`);
    for (const c of b.cards) if (c.support !== 'spoken') notes.push(`<div class="bal"><small>${esc(c.support === 'glossary-on-screen' ? 'Glossary' : c.support)}${c.word ? ` · “${esc(c.word)}”` : ''}${c.lang ? ` · ${esc(langName(c.lang))}` : ''}</small>${esc(c.text || c.file)}</div>`);
  }
  for (const t of r.tools) notes.push(`<div class="bal"><small>Tool</small>${esc(t.kind)} ${esc(t.detail)}</div>`);
  box.innerHTML = `<h2 class="sr">What ${esc(st[1].toLowerCase())} gets</h2>${notes.length ? notes.join('') : `<div class="bal quiet">Nothing changes for this student in this question.</div>`}`;
}

// What happened: the engine's result in plain words, with the details for constructors
function renderWhat() {
  const d = cur(); const pv = pvOf(d); const b = $('#whbody'); if (!b) return;
  const ses = pv.session; const outs = ses.outcomes; const last = pv.log[pv.log.length - 1];
  const np = T.previewSignals(d.x.root, { attempts: [] }).filter((s) => s.kind === 'not-previewable');
  const decls = kids(d.x.root, 'qti-outcome-declaration').map((o) => o.attributes.identifier);
  const builtins = ['numAttempts', 'completionStatus', ...(d.x.root.attributes['time-dependent'] === 'true' ? ['duration'] : [])];
  const valOf = (id) => (id === 'numAttempts' ? String(ses.numAttempts) : id === 'completionStatus' ? ses.completionStatus : id === 'duration' ? String(ses.duration) : fmtV(outs[id] ?? null));
  const STATUS = { not_attempted: 'not started', unknown: 'not said', incomplete: 'not finished', completed: 'finished' };
  const rp = kid(d.x.root, 'qti-response-processing'); const rules = rpRules(d); const { m } = pathMap(d.x.root);
  const lastN = last ? last.n : 0; const ev = pv.trace.filter((e) => e.attempt === lastN);
  const ruleRes = (r) => { const p = m.get(r); if (r.name === 'qti-response-condition') { const br = ev.find((e) => e.kind === 'branch' && e.path === p); const as = ev.filter((e) => e.kind === 'rule' && e.assigned && e.path.startsWith(p + '/')); return br ? `<span class="r ${br.taken ? 'yes' : ''}">${br.taken ? `${br.taken === 'if' ? 'The test was true' : br.taken === 'else' ? 'Otherwise' : 'The second test was true'}${as.length ? `: ${as.map((a) => `${a.assigned.variable} = ${esc(fmtV(a.assigned.value))}`).join(', ')}` : ''}` : 'No test was true; nothing changed'}</span>` : '<span class="r">Did not run</span>'; }
    const a = ev.find((e) => e.kind === 'rule' && e.path === p); return a ? `<span class="r yes">${a.assigned ? `${a.assigned.variable} = ${esc(fmtV(a.assigned.value))}` : 'ran'}</span>` : '<span class="r">Did not run</span>'; };
  const fbs = feedbackState(d);
  const fbWhy = (f) => { if (!pv.log.length) return 'Not answered yet.'; if (f.vis) return `${f.outcome} is ${esc(fmtV(outs[f.outcome] ?? null))}.`; const sg = f.sig; if (!sg) return ''; return sg.detail.reason === 'outcome-null' ? `Nothing gave ${esc(f.outcome)} a value in this attempt.` : sg.detail.reason === 'hidden-by-hide' ? `Hidden: ${esc(f.outcome)} contains ${esc(f.id)} and this feedback is set to hide then.` : `${esc(f.outcome)} is ${esc(fmtV(sg.detail.value))}, not ${esc(f.id)}.`; };
  const hideAll = ses.state === 'closed' && !pv.set.showFeedback;
  b.innerHTML = `${np.length ? `<div class="np">${ico('i-info')} Not shown in this preview: ${np.map((s) => esc(T.formatModelMessage(s.message, T.previewMessagesEn))).join(' ')}</div>` : ''}
    <section aria-labelledby="wh-r"><h3 id="wh-r">Result</h3>
    ${pv.log.length ? `<p class="pvbig">Score ${esc(valOf('SCORE'))}${decls.includes('MAXSCORE') ? ` of ${esc(valOf('MAXSCORE'))}` : ''}</p>` : '<p class="muted">Answer the question and press Submit answer. The editor\'s engine works out the result; it appears here.</p>'}
    <p>${esc(attemptLine(d))} · ${esc(STATUS[ses.completionStatus] || ses.completionStatus)} <span class="qn">completionStatus = ${esc(ses.completionStatus)}</span></p>
    ${pv.tpl ? `<p class="help">Values in this draw: ${Object.entries(pv.tpl.templateValues).map(([k, v]) => `${esc(k)} = ${esc(fmtV(v))}`).join(', ')}; right answer ${esc(Object.values(pv.tpl.correctResponses).map(fmtV).join(', ') || 'none')}.</p>` : ''}
    <details class="det"${S.whOpen ? ' open' : ''} id="wh-outs"><summary>All results (${decls.length + builtins.length})</summary><table class="outs"><tbody>${[...decls, ...builtins].map((id) => `<tr><th scope="row">${esc(id)}</th><td class="v">${esc(valOf(id))}</td></tr>`).join('')}</tbody></table></details></section>
    <section aria-labelledby="wh-f"><h3 id="wh-f">Feedback</h3>${fbs.length ? `<ul class="fbl">${fbs.map((f) => `<li><span class="st ${f.vis && !hideAll ? 'on' : 'off'}">${f.vis ? (hideAll ? 'Hidden by the setting “No feedback”' : 'Shown') : 'Not shown'}</span> · <b>${esc(f.id)}</b><div class="wtxt">“${esc(f.text.length > 60 ? f.text.slice(0, 59) + '…' : f.text)}”</div><div class="help">${fbWhy(f)}</div>${f.sig && pv.log.length ? `<details class="det"><summary>Details</summary><pre>${esc(`reason: ${f.sig.detail.reason}\nset by: ${(f.sig.detail.ran || []).map((r) => `${r.path.replace('/qti-assessment-item[1]', '')} → ${fmtV(r.value)}`).join('; ') || 'nothing'}\nnot run: ${(f.sig.detail.notRun || []).map((r) => r.path.replace('/qti-assessment-item[1]', '')).join('; ') || '–'}`)}</pre></details>` : ''}</li>`).join('')}</ul>` : '<p class="muted">This question has no feedback.</p>'}</section>
    <section aria-labelledby="wh-s"><h3 id="wh-s">Scoring in the last attempt</h3>${rp && rp.attributes.template ? `<p>Standard scoring: ${esc(rp.attributes.template.split('/').pop().replace('.xml', '').replace(/_/g, ' '))}.${pv.log.length ? ` SCORE = ${esc(valOf('SCORE'))}.` : ''}</p>` : rules.length ? `<ol class="rules">${rules.map((r) => `<li>${esc(ruleText(r).w)}<span class="f">${esc(ruleText(r).f)}</span>${pv.log.length ? ruleRes(r) : ''}</li>`).join('')}</ol>` : '<p class="muted">No scoring.</p>'}</section>
    ${pv.log.length ? `<section aria-labelledby="wh-l"><h3 id="wh-l">Attempts</h3><ol class="log">${pv.log.map((l) => `<li>${esc(l.answer)} → score ${esc(l.score)}${l.fb !== 'NULL' ? `, ${esc(l.fb)}` : ''}${l.counted ? '' : ' <span class="muted">(does not count)</span>'}</li>`).join('')}</ol></section>` : ''}
    ${pv.phase === 'solution' && pv.noCorrect && pv.noCorrect.length ? `<p class="help">No right answer is given for ${esc(pv.noCorrect.join(', '))}: those stay empty.</p>` : ''}`;
  const det = $('#wh-outs'); if (det) det.ontoggle = () => { S.whOpen = det.open; };
}
function moreSettings(d) {
  const pv = pvOf(d); const s = pv.set; const sc = $('#scrim'); const back = document.activeElement;
  const td = d.x.root.attributes['time-dependent'] === 'true';
  sc.innerHTML = `<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="ms-t"><div class="qe-dialog-inner"><h2 class="qe-dialog-title" id="ms-t">More settings for trying</h2><div class="qe-dialog-body" style="display:grid;gap:10px">
    <label class="chk"><input type="checkbox" id="ms-skip" ${s.allowSkipping ? 'checked' : ''}> The student may skip the question <span class="qn">allow-skipping</span></label>
    <p class="help" style="margin-top:-8px">Only matters in a test with one question at a time; a single question shows no difference.</p>
    <fieldset class="pset" style="border:1px solid var(--qe-rule);padding:6px 8px"><legend>Context <span class="qn">QTI_CONTEXT</span></legend>
      <label for="ms-c1">Student number</label><input class="qe-input" id="ms-c1" value="${esc(s.ctx.candidateIdentifier)}">
      <label for="ms-c2">Test</label><input class="qe-input" id="ms-c2" value="${esc(s.ctx.testIdentifier)}">
      <label for="ms-c3">Environment</label><input class="qe-input" id="ms-c3" value="${esc(s.ctx.environmentIdentifier)}"></fieldset>
    ${td ? `<label for="ms-time">Time per attempt, in seconds <span class="qn">duration</span></label><input class="qe-input" id="ms-time" type="number" min="0" value="${s.time}">` : '<p class="help">Time does not count in this question (not time-dependent).</p>'}
    </div><div class="qe-dialog-buttons"><span class="grow"></span><button type="button" class="qe-btn qe-btn-default" id="ms-ok">OK</button><button type="button" class="qe-btn" id="ms-no">Cancel</button></div></div></div>`;
  sc.hidden = false; $('#ms-skip').focus();
  const close = () => { sc.hidden = true; sc.innerHTML = ''; if (back && document.contains(back)) back.focus(); };
  $('#ms-no').onclick = close;
  $('#ms-ok').onclick = () => { s.allowSkipping = $('#ms-skip').checked; s.ctx = { candidateIdentifier: $('#ms-c1').value, testIdentifier: $('#ms-c2').value, environmentIdentifier: $('#ms-c3').value }; if ($('#ms-time')) s.time = Number($('#ms-time').value) || 0; close(); say('Settings changed.'); };
  sc.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } if (e.key === 'Tab') { const f = $$('input, button', sc); const i = f.indexOf(document.activeElement); if (e.shiftKey && i === 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } };
}

// ---------- save: the full check (all three layers, every question); saving always goes on (ADR 0022) ----------
function save() {
  say('Saving: full check of every question…');
  tryAll(() => {
    const all = W.docs.flatMap((d) => problemsOf(d)); const c = counts(all);
    const docs = W.docs.filter((d) => problemsOf(d).some((r) => r.sev === 'error')).length;
    say(`Saved ${W.name}. Full check: ${plural(c.error, 'error')} in ${plural(docs, 'question')}, ${plural(c.warning, 'warning')}, ${c.tried} found when tried${c.update ? `, ${plural(c.update, 'question')} written as QTI 3.0.1` : ''}. Export waits for the errors; saving does not.`);
    if (S.mode === 'edit' && S.scope === 'pkg') renderDock();
  });
}
// for the tests: the saved XML of every question
window.__savedXML = () => W.docs.map((d) => ({ id: d.id, xml: T.serializeItem(d.x) }));

// ---------- keyboard and wiring ----------
function f6() { const regions = S.mode === 'try' ? ['#pset', '#pvdesk', '#whbody'] : ['#pkglist', '#desk', '#plist', '#scbody']; const els = regions.map((s) => $(s)).filter(Boolean); const i = els.findIndex((e) => e.contains(document.activeElement)); const n = els[(i + 1) % els.length]; if (!n.hasAttribute('tabindex')) n.tabIndex = -1; n.focus(); }
window.addEventListener('keydown', (e) => {
  if (!$('#scrim').hidden) return;
  if (e.key === 'F2' && e.ctrlKey) { e.preventDefault(); if (S.mode === 'try') leaveTry(); else enterTry(); return; }
  if (e.key === 'Escape' && S.mode === 'try') { e.preventDefault(); leaveTry(); return; }
  if (e.key === 'F8') { e.preventDefault(); nextProblem(e.shiftKey ? -1 : 1); return; }
  if (e.key === 'F7') { e.preventDefault(); if (S.mode === 'try') leaveTry(true); S.scope = 'doc'; renderDock(); const f = $('.ptog') || $('#plist'); f.tabIndex = f.tabIndex; f.focus(); say(`Check: ${$('#proof').textContent.trim()}.`); return; }
  if (e.key === 'F6') { e.preventDefault(); f6(); return; }
  if (e.key === 'F9' && S.mode === 'try') { e.preventDefault(); drawAgain(cur()); return; }
  if (e.key === 'Enter' && e.ctrlKey && S.mode === 'try') { e.preventDefault(); submit(cur()); return; }
  if ((e.key === '8' || e.key === '*') && e.ctrlKey && e.shiftKey && S.mode === 'try') { e.preventDefault(); togglePil(cur()); return; }
  if (e.key.toLowerCase() === 's' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); return; }
  if (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey) && S.mode === 'edit' && !/INPUT|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); undo(); }
}, true);
// an end-attempt button in the player ends the attempt through the editor's engine
window.addEventListener('end-attempt', (e) => { if (S.mode !== 'try') return; e.stopImmediatePropagation(); submit(cur(), { id: e.detail.responseIdentifier, count: e.detail.countAttempt }); }, true);
document.addEventListener('click', (e) => { if (e.target.closest('#st-unlock')) { const d = cur(); pvOf(d).locks = {}; restart(d, 'st-draw', 'All values unlocked.'); } });
$('#trybtn').onclick = () => (S.mode === 'try' ? leaveTry() : enterTry());
$('#checkbtn').onclick = () => { if (S.mode === 'try') leaveTry(true); S.scope = 'doc'; renderDock(); const f = $('.ptog'); if (f) f.focus(); else { const p = $('#plist'); p.tabIndex = -1; p.focus(); } };
$('#qnbtn').onclick = () => { S.qn = !S.qn; render(); $('#qnbtn').focus(); };
$('#proof').onclick = () => $('#checkbtn').click();
$('#tabs').onclick = (e) => { const t = e.target.closest('[data-tab]'); if (t) openDoc(Number(t.dataset.tab)); };

// ---------- demo: "Do it for me" ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const docOf = (id) => W.docs.find((d) => d.id === id);
async function ensure(id, mode) { if (W.bank) { loadDemo(); S.open = []; render(); } openDoc(docOf(id).uid); if (mode === 'try' && S.mode !== 'try') enterTry(); if (mode === 'edit' && S.mode === 'try') leaveTry(true); await wait(300); }
const setSel = (id, v) => { const e = $('#' + id); e.value = String(v); e.dispatchEvent(new Event('change')); };
function choose(ids) { const it = playerItem(); const vals = ids; const ix = it.querySelector('qti-choice-interaction'); const card = ix && ix.getAttribute('max-choices') === '1' ? vals[0] : vals; it.updateResponseVariable(ix.getAttribute('response-identifier'), card); try { ix.response = card; } catch { /* the player keeps its own state */ } }
const FILL = {
  async 1() { await ensure('bees-1', 'try'); setSel('st-att', 3); await wait(300); for (const a of ['A', 'B', 'C']) { choose([a]); await wait(80); submit(cur()); await wait(150); } setPhase(cur(), 'solution'); },
  async 2() { await ensure('bees-2', 'edit'); S.filter = 'tried'; renderDock(); const r = problemsOf(cur()).find((x) => x.ruleId === 'FB-01'); selectProblem(r.key); await wait(100); runFix(cur(), r, r.fixes[0]); await wait(100); enterTry(); await wait(300); choose(['A']); await wait(80); submit(cur()); },
  async 3() { await ensure('bees-3', 'try'); for (let i = 0; i < 5; i++) { drawAgain(cur()); await wait(60); } $('[data-lock="a"]').click(); await wait(80); const x = $('[data-lockv="a"]'); x.value = '2'; x.dispatchEvent(new Event('change')); },
  async 4() { await ensure('bees-4', 'try'); setSel('st-student', 'readgloss'); await wait(50); togglePil(cur()); },
  async 5() { await ensure('bees-2', 'try'); $('#pvstart').click(); await wait(300); setSel('st-val', 1); await wait(250); choose(['A']); await wait(80); submit(cur()); },
  async 6() { await ensure('bees-6', 'edit'); S.filter = 'error'; renderDock(); for (let i = 0; i < 3; i++) { nextProblem(1); await wait(60); const r = problemsOf(cur()).find((x) => x.key === S.sel); const f = r && r.fixes.find((x) => !x.ask); if (f) runFix(cur(), r, f); await wait(60); } },
};
$('#fillone').onclick = async () => { await FILL[$('#fillsel').value](); };
$('#fillall').onclick = async () => { for (const k of ['1', '2', '3', '4', '5', '6']) { await FILL[k](); await wait(200); } };

// ---------- start ----------
loadDemo(); render();
say('Bees.zip is open: 6 questions. Ctrl+F2 tries a question as a student; F8 goes to the next problem.');
