// ---------- UI ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = escX;
const ico = (id) => `<svg class="i" aria-hidden="true"><use href="#${id}"/></svg>`;
let liveT;
function say(msg) { const l = $('#live'); l.textContent = ''; clearTimeout(liveT); liveT = setTimeout(() => { l.textContent = msg; }, 30); $('#sb-msg').textContent = msg; }

let S, UNDO = [];
function init() { NID = 0; S = { item: initItem(), ownScoring: null, view: 'page', sel: null, side: 'props', show: 'author', showRes: null, tryA: { RESPONSE_1: '', RESPONSE_2: '' }, trySteps: [], done: {} }; UNDO = []; }
function snap() { UNDO.push(JSON.stringify({ item: S.item, ownScoring: S.ownScoring })); if (UNDO.length > 100) UNDO.shift(); }
function undo() { const u = UNDO.pop(); if (!u) { say('Nothing to undo.'); return; } Object.assign(S, JSON.parse(u)); S.show = 'author'; S.showRes = null; render(); say('Undone.'); }
let FID = 0;
function addFeedback(kind, when, at, text = '') {
  snap();
  const f = { id: 'fb' + (++FID), kind, when, at: at || {}, text, title: '', showHide: 'show' };
  S.item.fbs.push(f); S.sel = f.id; S.show = 'author'; S.showRes = null;
  render(); const t = $(`#fbt-${f.id}`); t && t.focus();
  say(`Feedback added: ${kindSay[kind].toLowerCase()}, shown when ${whenSay(when)}. Type the feedback. The editor added the rule that shows it.`);
  return f;
}

// ---------- the page ----------
function fbHTML(f, inline) {
  const hidden = S.show !== 'author' && S.showRes && !visibleIn(S.showRes.outcomes, f);
  const label = `Feedback, ${kindSay[f.kind].toLowerCase()}, ${f.showHide === 'show' ? 'shown' : 'hidden'} when ${whenSay(f.when)}`;
  if (hidden) return `<${inline ? 'span' : 'div'} class="fb-hidden"><button type="button" class="linkish" data-showall="1">Not shown in this situation: ${esc(label.replace(/^Feedback, /, 'feedback '))}. Show everything</button></${inline ? 'span' : 'div'}>`;
  const sel = S.sel === f.id; const author = S.show === 'author';
  const prob = fbProblems(f)[0];
  const tab = author ? `<span class="fbtab"><button type="button" class="whenbtn" id="when-${f.id}" data-when="${f.id}" aria-haspopup="menu" aria-expanded="false">${f.kind === 'modal' ? 'After submitting · ' : ''}${f.showHide === 'show' ? 'shown' : 'hidden'} when <b>${esc(whenSay(f.when))}</b> ▾</button></span>` : '';
  const flag = author && prob ? `<span class="fbflag ${prob.sev === 'e' ? 'err' : ''}">${ico(prob.sev === 'e' ? 'i-error' : 'i-warn')} ${esc(prob.short)}</span>` : '';
  const txt = `<span class="fbtext" contenteditable="true" role="textbox" aria-label="Feedback text" id="fbt-${f.id}" data-fbt="${f.id}" data-ph="Type the feedback">${esc(f.text)}</span>`;
  if (inline) return `<span class="fbinl${sel ? ' sel' : ''}${!author ? ' live' : ''}" role="group" aria-label="${esc(label)}" tabindex="${author ? 0 : -1}" data-fb="${f.id}">${author ? `<button type="button" class="whenbtn small" id="when-${f.id}" data-when="${f.id}" aria-haspopup="menu" aria-expanded="false" aria-label="Change when this feedback is shown: ${esc(whenSay(f.when))}">${ico('i-msg')}</button>` : ico('i-msg')}${txt}${flag}</span>`;
  return `<div class="fbobj ${f.kind}${sel ? ' sel' : ''}${!author ? ' live' : ''}" role="group" aria-roledescription="feedback" aria-label="${esc(label)}" tabindex="${author ? 0 : -1}" data-fb="${f.id}">${tab}${flag}${f.kind === 'modal' && f.title ? `<b class="fbtitle">${esc(f.title)}</b>` : ''}<p class="fbp">${txt}</p></div>`;
}
function pageHTML() {
  const [q1, q2] = S.item.qs; const author = S.show === 'author';
  const blocks = (q) => S.item.fbs.filter((f) => f.kind === 'block' && f.at.q === q.rid).map((f) => fbHTML(f)).join('');
  const inl = (q, c) => S.item.fbs.filter((f) => f.kind === 'inline' && f.at.q === q.rid && f.at.choice === c).map((f) => fbHTML(f, true)).join(' ');
  const pick = S.show !== 'author' && S.showRes ? S.showRes.answers : null;
  const addBtn = (rid) => author ? `<button class="qe-btn" type="button" id="addfb-${rid}" data-addfb="${rid}" aria-haspopup="menu" aria-expanded="false">${ico('i-plus')} Add feedback</button>` : '';
  const modals = S.item.fbs.filter((f) => f.kind === 'modal');
  const banner = S.show !== 'author' && S.showRes ? `<div class="showbanner" role="region" aria-label="Situation"><span>Showing as: <b>${esc(situations().find((s) => s.id === S.show)?.label || 'my own answers')}</b>. Worked out by the scoring engine: ${esc(outSummary(S.showRes.outcomes))}.</span><button class="qe-btn" type="button" data-showall="1">Show everything</button></div>` : '';
  return `${banner}<article class="paper" aria-label="Item text"><h2>${esc(S.item.title)}</h2>
    <div class="pobj" role="group" aria-label="Multiple choice question 1"><span class="otab">Question 1 · multiple choice</span><p style="font-weight:600;margin:0 0 4px">${esc(q1.prompt)}</p>
      <ol class="choices">${q1.choices.map(([id, t]) => `<li class="${author && q1.correct === id ? 'ok' : ''}${pick && pick.RESPONSE_1 === id ? ' picked' : ''}"><span class="ctl${pick && pick.RESPONSE_1 === id ? ' on' : ''}" aria-hidden="true"></span><span>${esc(t)}${author && q1.correct === id ? ' <span class="ok-t" style="font:600 12px var(--qe-font-ui)">✓ Correct</span>' : ''}</span>${inl(q1, id)}${author && !S.item.fbs.some((f) => f.kind === 'inline' && f.at.q === q1.rid && f.at.choice === id) ? `<button class="qe-btn chbtn" type="button" data-fbanswer="${id}" aria-label="Feedback for this answer: ${esc(t)}">${ico('i-plus')} Feedback for this answer</button>` : ''}</li>`).join('')}</ol>
      <div class="pfoot"><span class="grow">${author ? 'Scored: 1 point when right' : ''}</span>${addBtn(q1.rid)}</div></div>
    ${blocks(q1)}
    <div class="pobj" role="group" aria-label="Answer box question 2"><span class="otab">Question 2 · answer box (a number)</span><p style="margin:0">${esc(q2.prompt)} <span class="box">${pick ? esc(pick.RESPONSE_2 || '') || '&nbsp;' : author ? esc(q2.correct) + ' ± ' + q2.tol : '&nbsp;'}</span> °C ${q2.hint ? `<span class="hintbtn">${ico('i-btn')} ${esc(q2.hint.title)}</span>` : ''}</p>
      <div class="pfoot"><span class="grow">${author ? `Scored: 1 point within ± ${q2.tol}${S.item.adaptive ? ' · <b>adaptive item</b> (hint button)' : ''}` : ''}</span>${author && !q2.hint ? '<button class="qe-btn" type="button" id="addhint">Add a hint button</button>' : ''}${addBtn(q2.rid)}</div></div>
    ${blocks(q2)}
    <section class="aftersub" aria-labelledby="as-h"><h3 id="as-h">After submitting <span class="muted">· pop-up feedback the student sees after Check (modal)</span></h3>
      ${modals.map((f) => fbHTML(f)).join('') || (author ? '<p class="muted" style="margin:0">None yet.</p>' : '<p class="muted" style="margin:0">No pop-up feedback in this situation.</p>')}
      ${author ? `<div class="row"><button class="qe-btn" type="button" id="addfb-item" data-addfb="item" aria-haspopup="menu" aria-expanded="false">${ico('i-plus')} Add feedback after submitting</button></div>` : ''}</section>
  </article>`;
}
const outSummary = (o) => ['SCORE', 'FEEDBACK', ...S.item.qs.filter((q) => o['FB_' + q.rid] !== undefined).map((q) => 'FB_' + q.rid), 'completionStatus'].filter((k) => o[k] !== undefined).map((k) => { const v = o[k]; return `${k} ${v == null ? 'NULL' : v.cardinality === 'single' ? v.value : '{' + v.value.join(', ') + '}'}`; }).join(' · ');

// ---------- situations (Show as) — worked out by the engine ----------
function situations() {
  const [q1, q2] = S.item.qs; const right1 = q1.correct; const wrong1 = q1.choices.find((c) => c[0] !== q1.correct)[0];
  const out = [{ id: 'author', label: 'Author (everything)' }, { id: 'before', label: 'Student · before answering', a: { RESPONSE_1: null, RESPONSE_2: null }, steps: [] }];
  const whens = new Set(S.item.fbs.map((f) => f.when.t));
  out.push({ id: 'q1right', label: 'Student · question 1 right, question 2 wrong', a: { RESPONSE_1: right1, RESPONSE_2: '30' } });
  out.push({ id: 'q1wrong', label: 'Student · question 1 wrong, question 2 right', a: { RESPONSE_1: wrong1, RESPONSE_2: '21.7' } });
  out.push({ id: 'both', label: 'Student · both right (score 2)', a: { RESPONSE_1: right1, RESPONSE_2: '21.5' } });
  out.push({ id: 'empty', label: 'Student · submitted without answers', a: { RESPONSE_1: null, RESPONSE_2: null } });
  if (whens.has('answer')) q1.choices.forEach(([id, t]) => out.push({ id: 'pick' + id, label: `Student · picks “${t}”`, a: { RESPONSE_1: id, RESPONSE_2: '' } }));
  if (q2.hint) out.push({ id: 'hint', label: `Student · asked for the hint “${q2.hint.title}”`, a: { RESPONSE_1: null, RESPONSE_2: null }, steps: ['hint'] });
  if (q2.hint) out.push({ id: 'hintthen', label: 'Student · asked for the hint, then answered both right', a: { RESPONSE_1: right1, RESPONSE_2: '21.5' }, steps: ['hint', 'submit'] });
  out.push({ id: 'try', label: 'Student · my own answers (Try it)…' });
  return out;
}
function setShow(id) {
  S.show = id;
  if (id === 'author') S.showRes = null;
  else if (id === 'try') { S.showRes = S.trySteps.length ? { ...runScenario(S.tryA, S.trySteps), answers: { ...S.tryA } } : { outcomes: {}, answers: { ...S.tryA }, log: [] }; }
  else { const s = situations().find((x) => x.id === id); const steps = s.steps ?? ['submit']; S.showRes = steps.length ? { ...runScenario(s.a, steps), answers: s.a } : { outcomes: {}, answers: s.a, log: [] }; }
  S.done.p6 = S.done.p6 || (id !== 'author' && S.item.fbs.length >= 3);
  render();
  if (id !== 'author') { const shown = S.item.fbs.filter((f) => visibleIn(S.showRes.outcomes, f)); say(`Page now shows: ${situations().find((s) => s.id === id)?.label}. ${shown.length ? 'Feedback shown: ' + shown.map((f) => `“${f.text || '(empty)'}”`).join(', ') : 'No feedback shown'}.`); }
  else say('Page shows everything again, with editor labels.');
}
function showBar() {
  const sits = situations(); const t = S.show === 'try';
  return `<div class="showbar" role="group" aria-label="Show as"><label for="showsel">Show as</label><select class="qe-input" id="showsel" style="width:auto">${sits.map((s) => `<option value="${s.id}" ${s.id === S.show ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}</select>
    ${t ? `<span class="tryrow"><label>Q1 <select class="qe-input" id="try1" style="width:auto"><option value="">no answer</option>${S.item.qs[0].choices.map(([id, x]) => `<option value="${id}" ${S.tryA.RESPONSE_1 === id ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label><label>Q2 <input class="qe-input num" id="try2" value="${esc(S.tryA.RESPONSE_2)}" placeholder="—"></label><button class="qe-btn qe-btn-default" type="button" id="trycheck">Check</button>${S.item.qs[1].hint ? `<button class="qe-btn" type="button" id="tryhint">${esc(S.item.qs[1].hint.title)}</button>` : ''}<button class="qe-btn" type="button" id="tryreset">Start again</button><span class="muted" id="trylog">${S.trySteps.length ? `Attempt ${S.trySteps.length}: ${S.trySteps.map((s) => s === 'hint' ? 'hint' : 'check').join(' → ')}${S.showRes && S.showRes.completion === 'completed' ? ' · finished' : S.item.adaptive ? ' · still open' : ''}` : 'Answer, then Check'}</span></span>` : ''}</div>`;
}

// ---------- rules sheet ----------
function rulesHTML() {
  const rows = []; let n = 0;
  const add = (r, lvl, g) => { n++; rows.push(`<tr class="g-${g}"><td class="n">${n}</td><td style="padding-left:${10 + lvl * 18}px"><code>${r.k === 'set' ? `SET ${esc(r.out)} = ${esc(formula(r.e))}` : `IF ${esc(formula(r.test))}`}</code><div class="sent">${esc(ruleSay(r))}</div></td></tr>`); if (r.k === 'cond') r.body.forEach((x) => add(x, lvl + 1, g)); };
  const group = (title, help, list, g, extra = '') => { rows.push(`<tr class="grp"><th colspan="2" scope="rowgroup"><span>${esc(title)}</span> <span class="muted" style="font-weight:400">${help}</span>${extra}</th></tr>`); if (!list.length) rows.push('<tr><td></td><td class="muted">none</td></tr>'); list.forEach((r) => add(r, 0, g)); };
  const sc = S.item.own ? S.ownScoring : scoringRules();
  group(S.item.own ? 'Scoring · own rules' : 'Scoring · standard', S.item.own ? 'yours; the editor does not rewrite them' : 'written for you from Points (ADR 0029)', sc, 'score', S.item.own ? '' : ' <button class="qe-btn" type="button" id="toown">Use own rules for scoring…</button>');
  group('Feedback', 'made by the feedback objects on the page; recognised and kept up to date', feedbackRules(), 'fb', ' <button class="qe-btn" type="button" id="addfbrule" aria-haspopup="menu" aria-expanded="false">' + ico('i-plus') + ' Add a feedback rule…</button>');
  if (S.item.adaptive) group('Hints and finishing', 'from the hint button (ADR 0029 §2a)', hintRules(), 'hint');
  return `<div class="sv"><div class="mode"><span class="sum"><b>Rules</b> sheet of the scoring workbook (ADR 0034). Order: scoring, lookups, feedback, hints, finishing.</span></div>
    <div class="card" style="margin-top:12px"><table class="grid rulesgrid" aria-label="Rules"><thead><tr><th scope="col" style="width:40px">#</th><th scope="col">Rule · in words</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div>`;
}

// ---------- side panel: Properties | All feedback ----------
function fbProblems(f) {
  const out = [];
  if (!f.text.trim()) out.push({ sev: 'w', rule: 'AUTH-08', short: 'Empty', text: `Feedback shown when ${whenSay(f.when)} is empty.` });
  if (f.when.t === 'own') { const b = binding(f.when); const gives = (e) => e && ((e.op === 'qti-base-value' && e.v === b.id) || (e.a || []).some(gives)); const set = allRules().some(function hit(r) { return (r.k === 'set' && r.out === b.out && gives(r.e)) || (r.body && r.body.some(hit)); }); if (!b.out || !b.id) out.push({ sev: 'e', rule: 'SHOW-01', short: 'No outcome', text: 'Choose the result and the value this feedback listens to.' }); else if (!set) out.push({ sev: 'w', rule: 'FB-01', short: f.showHide === 'show' ? 'Never shown' : 'Always shown', text: `No rule gives ${b.out} the value ${b.id}: this feedback is ${f.showHide === 'show' ? 'never' : 'always'} shown.` }); }
  return out;
}
function allProblems() { return S.item.fbs.flatMap((f) => fbProblems(f).map((p) => ({ ...p, f: f.id }))); }
function sideHTML() {
  const tabs = `<div class="qe-tablist" role="tablist" aria-label="Side panel"><button class="qe-tab" role="tab" id="st-props" aria-selected="${S.side === 'props'}" ${S.side === 'props' ? 'data-selected=""' : 'tabindex="-1"'} aria-controls="sp-body">Properties</button><button class="qe-tab" role="tab" id="st-all" aria-selected="${S.side === 'all'}" ${S.side === 'all' ? 'data-selected=""' : 'tabindex="-1"'} aria-controls="sp-body">All feedback (${S.item.fbs.length})</button></div>`;
  return tabs + `<div class="pbody" id="sp-body" role="tabpanel" aria-labelledby="${S.side === 'props' ? 'st-props' : 'st-all'}">${S.side === 'all' ? allHTML() : propsHTML()}</div>`;
}
function allHTML() {
  if (!S.item.fbs.length) return '<p class="muted" style="margin:0">No feedback in this item yet. Use “Add feedback” under a question.</p>';
  const groups = [['modal', 'After submitting (pop-up)'], ['block', 'In the text'], ['inline', 'Next to an answer']];
  return groups.map(([k, t]) => { const fs = S.item.fbs.filter((f) => f.kind === k); if (!fs.length) return ''; return `<h3>${t}</h3><ul class="alllist">${fs.map((f) => { const p = fbProblems(f)[0]; return `<li><button type="button" class="allitem" data-goto="${f.id}"><span>${f.showHide === 'show' ? 'Shown' : 'Hidden'} when ${esc(whenSay(f.when))}</span><small>“${esc(f.text || '(empty)')}”${p ? ` · <span class="${p.sev === 'e' ? 'err-t' : 'warn-t'}">${esc(p.short)}</span>` : ''}</small></button></li>`; }).join('')}</ul>`; }).join('') + '<p class="help" style="margin:8px 0 0">Enter jumps to the feedback on the page.</p>';
}
function propsHTML() {
  const f = S.sel && F(S.sel);
  if (!f) return `<p class="muted" style="margin:0">Select feedback on the page, or open “All feedback”.</p><div class="explain"><b>How feedback works.</b> Feedback appears when a result (FEEDBACK) contains its name. The rules set that result. When you pick “when” in plain words, the editor writes both.</div>`;
  const b = binding(f.when); const sets = rulesSetting(b);
  return `<h3>Feedback</h3>
    <div class="pfield"><label for="pp-kind">Where</label><select class="qe-input" id="pp-kind">${[['modal', 'After submitting (pop-up)'], ['block', 'In the text, under the question'], ['inline', 'Next to an answer']].map(([v, t]) => `<option value="${v}" ${f.kind === v ? 'selected' : ''} ${v === 'inline' && !f.at.choice ? 'disabled' : ''}>${t}</option>`).join('')}</select><span class="qn">${f.kind === 'modal' ? 'qti-modal-feedback' : f.kind === 'block' ? 'qti-feedback-block' : 'qti-feedback-inline'}</span></div>
    <div class="pfield"><span>When</span><span><button class="qe-btn" type="button" id="pp-when" data-when="${f.id}" aria-haspopup="menu" aria-expanded="false" style="text-align:left">${esc(whenSay(f.when))} ▾</button></span></div>
    <div class="pfield"><span id="pp-sh-l">Show or hide</span><span class="qe-segment" role="group" aria-labelledby="pp-sh-l"><button type="button" id="pp-show" aria-pressed="${f.showHide === 'show'}">Show when this happens</button><button type="button" id="pp-hide" aria-pressed="${f.showHide === 'hide'}">Hide when this happens</button></span><span class="qn">show-hide${f.kind === 'modal' ? ' (always written: no default on modal feedback)' : ''}</span></div>
    ${f.kind === 'modal' ? `<div class="pfield"><label for="pp-title">Title</label><input class="qe-input" id="pp-title" value="${esc(f.title)}" placeholder="optional"><span class="help">Players may ignore it.</span><span class="qn">title</span></div>` : ''}
    <div class="explain"><b>The rule behind it.</b> ${sets.length ? sets.map((r) => esc(ruleSay(r))).join('<br>') : '<span class="warn-t">No rule sets it.</span>'} <button class="qe-btn" type="button" id="pp-rules" style="margin-top:4px">Show in Rules</button></div>
    <details class="adv"${f.when.t === 'own' ? ' open' : ''}><summary>Advanced: result and value</summary>
      <div class="pfield"><label for="pp-out">Result</label><select class="qe-input" id="pp-out">${[...new Set(['FEEDBACK', ...S.item.qs.map((q) => 'FB_' + q.rid), ...(f.when.t === 'own' && f.when.out ? [f.when.out] : [])])].map((o) => `<option ${o === b.out ? 'selected' : ''}>${o}</option>`).join('')}</select><span class="help">Only results that hold choices (identifier) can drive feedback (SHOW-01).</span><span class="qn">outcome-identifier</span></div>
      <div class="pfield"><label for="pp-id">Value</label><input class="qe-input" id="pp-id" value="${esc(b.id || '')}"><span class="help">Changing these makes it an “own rule” feedback: you then set the result yourself in Rules.</span><span class="qn">identifier</span></div></details>`;
}
function rulesSetting(b) { const out = []; const walk = (rs) => rs.forEach((r) => { if (r.k === 'set' && r.out === b.out && !r.forget && (r.out.startsWith('FB_') || (r.e.a && r.e.a[1] && r.e.a[1].v === b.id))) out.push(r); if (r.k === 'cond') { if (r.body.some((x) => x.k === 'set' && x.out === b.out && x.e.a && x.e.a[1] && x.e.a[1].v === b.id)) out.push(r); else walk(r.body); } }); walk(allRules()); return out; }

// ---------- menus ----------
function whenOptions(f, ctx) {
  const opts = []; const qs = S.item.qs;
  if (ctx && ctx.choice) opts.push({ label: `The student picks this answer`, w: { t: 'answer', q: ctx.q, choice: ctx.choice } });
  qs.forEach((q) => { opts.push({ label: `The answer to question ${q.n} is right`, w: { t: 'right', q: q.rid } }); opts.push({ label: `The answer to question ${q.n} is wrong (or empty)`, w: { t: 'wrong', q: q.rid } }); });
  opts.push({ label: 'Every question is right', w: { t: 'allright' } });
  opts.push({ label: 'The score is at least…', ask: true });
  qs.filter((q) => q.hint).forEach((q) => opts.push({ label: `The student asks for the hint “${q.hint.title}”`, w: { t: 'hint', q: q.rid } }));
  opts.push({ label: 'Something else (own rule)…', w: { t: 'own', out: 'FEEDBACK', val: '' } });
  return opts;
}
function menuAt(anchor, items, onPick) {
  closeMenus();
  const host = $('#win'); const r = anchor.getBoundingClientRect(), w = host.getBoundingClientRect();
  const m = document.createElement('ul'); m.className = 'qe-menu ctxmenu'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', anchor.textContent.trim().replace(/▾/, '') || 'Choose');
  m.style.left = Math.min(r.left - w.left, w.width - 360) + 'px'; m.style.top = (r.bottom - w.top + 2) + 'px';
  m.innerHTML = items.map((it, i) => `<li class="qe-menuitem" role="menuitem" tabindex="-1" data-i="${i}">${esc(it.label)}</li>`).join('');
  host.appendChild(m); anchor.setAttribute('aria-expanded', 'true');
  const its = $$('[role="menuitem"]', m); its[0].focus();
  const close = (back) => { m.remove(); anchor.setAttribute('aria-expanded', 'false'); if (back && document.body.contains(anchor)) anchor.focus(); };
  m.onkeydown = (e) => { const j = its.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); its[(j + (e.key === 'ArrowDown' ? 1 : -1) + its.length) % its.length].focus(); } if (e.key === 'Home') { e.preventDefault(); its[0].focus(); } if (e.key === 'End') { e.preventDefault(); its[its.length - 1].focus(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); } if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const it = items[j]; close(false); onPick(it); } if (e.key === 'Tab') close(false); };
  its.forEach((x, j) => x.onclick = () => { const it = items[j]; close(false); onPick(it); });
}
const closeMenus = () => $$('.ctxmenu').forEach((m) => m.remove());
function askScore(done) {
  openDialog(`<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:380px"><div class="qe-dialog-title" id="dlg-t">Feedback when the score is at least</div><div class="qe-dialog-body"><label class="qe-field"><span>Score</span><input class="qe-input num" id="dlg-n" type="number" min="0" step="0.5" value="2"></label><p class="help" style="margin:0">This item scores from 0 to 2 (MAXSCORE). The rule runs after the scoring, so it sees the final score.</p></div><div class="qe-dialog-buttons"><button class="qe-btn qe-btn-default" type="button" id="dlg-ok">OK</button><button class="qe-btn" type="button" id="dlg-cancel">Cancel</button></div></div>`);
  $('#dlg-cancel').onclick = () => closeDialog(); $('#dlg-ok').onclick = () => { const n = +$('#dlg-n').value; closeDialog(document.body); done(n); }; $('#dlg-n').select();
}
function pickWhen(anchor, ctx, done) { menuAt(anchor, whenOptions(null, ctx), (it) => { if (it.ask) askScore((n) => done({ t: 'score', n })); else done(it.w); }); }
function changeWhen(f, w) {
  snap(); f.when = w;
  if (w.t === 'hint') f.kind = f.kind === 'modal' ? 'block' : f.kind;
  if (f.kind === 'inline' && w.t !== 'answer' && !f.at.choice) f.kind = 'block';
  render(); const el = $(`#when-${f.id}`) || $('#pp-when'); el && el.focus();
  say(`Now shown when ${whenSay(w)}. The rule was updated.`);
}

// ---------- dialogs ----------
let dlgBack = null;
function openDialog(html) { dlgBack = document.activeElement; const sc = $('#scrim'); sc.innerHTML = html; sc.hidden = false; const d = $('[role="dialog"]', sc); d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialog(); } if (e.key === 'Tab') { const f = $$('button, input, select', d).filter((x) => !x.disabled); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } }); return d; }
function closeDialog(target) { const sc = $('#scrim'); sc.hidden = true; sc.innerHTML = ''; const t = target || dlgBack; if (t && t !== document.body && document.body.contains(t)) t.focus(); }
function toOwnRules() {
  openDialog(`<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:560px"><div class="qe-dialog-title" id="dlg-t">Use own rules for scoring</div><div class="qe-dialog-body"><table class="carry"><thead><tr><th>What</th><th>After the change</th><th>Why</th></tr></thead><tbody>
    <tr><td>Scoring rules</td><td>yours, starting as an exact copy</td><td>Nothing changes in the score (ADR 0034).</td></tr>
    <tr><td>Feedback rules</td><td><b>still made by the feedback objects</b>, as their own group after your rules</td><td>They stay in the recognised form, so adding feedback keeps working.</td></tr>
    <tr><td>A feedback rule you change by hand</td><td>becomes one of your rules; its feedback says “own rule”</td><td>The editor never rewrites a rule you changed.</td></tr></tbody></table></div>
    <div class="qe-dialog-buttons"><button class="qe-btn qe-btn-default" type="button" id="dlg-ok">Use own rules</button><button class="qe-btn" type="button" id="dlg-cancel">Cancel</button></div></div>`);
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { snap(); const before = itemXML(); S.ownScoring = clone(scoringRules()); S.item.own = true; S.sameAfterOwn = before === itemXML(); closeDialog(document.body); render(); $('#addfbrule').focus(); say(`Own rules for scoring. The XML is ${S.sameAfterOwn ? 'unchanged' : 'changed'}; the feedback group is still made by the feedback objects.`); };
  $('#dlg-ok').focus();
}
function addHint() {
  snap(); const q2 = S.item.qs[1]; q2.hint = { rid: 'HINTREQUEST', title: 'Show hint' }; S.item.adaptive = true;
  const f = { id: 'fb' + (++FID), kind: 'block', when: { t: 'hint', q: q2.rid }, at: { q: q2.rid }, text: '', title: '', showHide: 'show' };
  S.item.fbs.push(f); S.sel = f.id; render(); $(`#fbt-${f.id}`).focus();
  say('Hint button added after question 2. The item is now adaptive (students can answer again after the hint). Type the hint: it is feedback, shown after the button is pressed.');
}

// ---------- render & bind ----------
function renderPath() {
  const d = S.done; const fs = S.item.fbs;
  d.p1 = d.p1 || (fs.some((f) => f.kind === 'modal' && f.when.t === 'right' && f.text) && fs.some((f) => f.kind === 'modal' && f.when.t === 'wrong' && f.text));
  d.p2 = d.p2 || fs.filter((f) => f.kind === 'inline' && f.when.t === 'answer' && f.text).length >= 3;
  d.p3 = d.p3 || fs.some((f) => f.when.t === 'score' && f.when.n === 2 && f.text);
  d.p4 = d.p4 || (S.item.adaptive && fs.some((f) => f.when.t === 'hint' && f.text));
  d.p5 = d.p5 || (S.item.own && S.addedInRules);
  $$('#path li').forEach((li) => li.classList.toggle('done', !!d[li.dataset.s]));
}
function render() {
  const a = document.activeElement; const fid = a && a.id;
  $('#showhost').innerHTML = S.view === 'page' ? showBar() : '';
  $('#desk').innerHTML = S.view === 'page' ? pageHTML() : S.view === 'rules' ? rulesHTML() : `<pre class="xmlv" tabindex="0" aria-label="XML of the item">${esc(itemXML())}</pre>`;
  $('#side').innerHTML = sideHTML();
  $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === S.view)));
  const ps = allProblems(); const e = ps.filter((p) => p.sev === 'e').length, w = ps.filter((p) => p.sev === 'w').length;
  $('#sb-probs').innerHTML = !e && !w ? `<span class="ok-t">${ico('i-ok')} No problems</span>` : `${e ? `<span class="err-t">${ico('i-error')} ${e} error${e === 1 ? '' : 's'}</span>` : ''} ${w ? `<span class="warn-t">${ico('i-warn')} ${w} warning${w === 1 ? '' : 's'}</span>` : ''}`;
  $('#problems').innerHTML = ps.map((p, k) => `<li><button type="button" class="qe-problem qe-sev-${p.sev === 'e' ? 'error' : 'warning'}" data-prob="${k}"><span class="qe-problem-sev">${p.sev === 'e' ? ico('i-error') + ' Error' : ico('i-warn') + ' Warning'}</span><span class="qe-problem-msg">${esc(p.text)}</span><span class="qe-problem-place">${esc(p.rule)}</span></button></li>`).join('') || '<li class="muted" style="padding:6px 12px">No problems in this item.</li>';
  renderPath(); bind();
  if (fid && document.activeElement === document.body) { const n = document.getElementById(fid); n && n.focus(); }
}
function renderLight() { const ps = allProblems(); const e = ps.filter((p) => p.sev === 'e').length, w = ps.filter((p) => p.sev === 'w').length; $('#sb-probs').innerHTML = !e && !w ? `<span class="ok-t">${ico('i-ok')} No problems</span>` : `${e ? `<span class="err-t">${ico('i-error')} ${e} error${e === 1 ? '' : 's'}</span>` : ''} ${w ? `<span class="warn-t">${ico('i-warn')} ${w} warning${w === 1 ? '' : 's'}</span>` : ''}`; renderPath(); if (S.side === 'all') { $('#side').innerHTML = sideHTML(); bindSide(); } }
function gotoFb(id) { S.view = 'page'; if (S.show !== 'author') { S.show = 'author'; S.showRes = null; } S.sel = id; S.side = S.side; render(); const el = $(`[data-fb="${id}"]`); el && el.focus(); const f = F(id); say(`Feedback, ${kindSay[f.kind].toLowerCase()}, shown when ${whenSay(f.when)}.`); }
function bind() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  on('showsel', 'onchange', (e) => { setShow(e.target.value); $('#showsel').focus(); });
  $$('[data-showall]').forEach((b) => b.onclick = () => { setShow('author'); $('#showsel').focus(); });
  on('trycheck', 'onclick', () => { S.trySteps.push('submit'); setShow('try'); $('#trycheck').focus(); });
  on('tryhint', 'onclick', () => { S.trySteps.push('hint'); setShow('try'); $('#tryhint').focus(); });
  on('tryreset', 'onclick', () => { S.trySteps = []; setShow('try'); $('#tryreset').focus(); });
  on('try1', 'onchange', (e) => { S.tryA.RESPONSE_1 = e.target.value || null; });
  on('try2', 'oninput', (e) => { S.tryA.RESPONSE_2 = e.target.value; });
  $$('[data-addfb]').forEach((b) => b.onclick = () => { const rid = b.dataset.addfb; pickWhen(b, rid === 'item' ? null : { q: rid }, (w) => { if (w.t === 'own') { addFeedback('modal', w); return; } addFeedback(rid === 'item' || w.t === 'score' || w.t === 'allright' ? 'modal' : w.t === 'hint' ? 'block' : 'modal', w, { q: rid === 'item' ? null : rid }); }); });
  $$('[data-fbanswer]').forEach((b) => b.onclick = () => { const c = b.dataset.fbanswer; addFeedback('inline', { t: 'answer', q: 'RESPONSE_1', choice: c }, { q: 'RESPONSE_1', choice: c }); });
  on('addhint', 'onclick', addHint);
  $$('[data-when]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const f = F(b.dataset.when); pickWhen(b, f.at.choice ? { q: f.at.q, choice: f.at.choice } : null, (w) => changeWhen(f, w)); });
  $$('[data-fb]').forEach((el) => {
    el.onclick = (e) => { if (S.show !== 'author') return; if (S.sel !== el.dataset.fb) { S.sel = el.dataset.fb; $('#side').innerHTML = sideHTML(); bindSide(); $$('[data-fb]').forEach((x) => x.classList.toggle('sel', x === el)); } };
    el.onkeydown = (e) => { if (e.target !== el) return; if (e.key === 'Enter') { e.preventDefault(); $(`#fbt-${el.dataset.fb}`).focus(); } if (e.key === 'Delete') { e.preventDefault(); snap(); const f = F(el.dataset.fb); S.item.fbs = S.item.fbs.filter((x) => x !== f); S.sel = null; render(); $('#showsel').focus(); say('Feedback deleted, and its rule too if nothing else used it. Ctrl+Z brings it back.'); } };
    el.onfocus = (e) => { if (e.target === el && S.sel !== el.dataset.fb && S.show === 'author') { S.sel = el.dataset.fb; $('#side').innerHTML = sideHTML(); bindSide(); } };
  });
  $$('[data-fbt]').forEach((t) => { t.oninput = () => { const f = F(t.dataset.fbt); if (!t._s) { snap(); t._s = 1; } f.text = t.textContent; const fl = t.closest('[data-fb]')?.querySelector('.fbflag'); if (fl && f.text.trim() && !fbProblems(f).length) fl.remove(); renderPath(); }; t.onblur = () => { renderLight(); }; t.onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); t.closest('[data-fb]').focus(); } }; t.onfocus = () => { if (S.sel !== t.dataset.fbt) { S.sel = t.dataset.fbt; $('#side').innerHTML = sideHTML(); bindSide(); } }; });
  on('toown', 'onclick', toOwnRules);
  on('addfbrule', 'onclick', (e) => pickWhen(e.currentTarget, null, (w) => { S.addedInRules = S.item.own; snap(); const f = { id: 'fb' + (++FID), kind: w.t === 'hint' ? 'block' : 'modal', when: w, at: { q: w.q || null }, text: '', title: '', showHide: 'show' }; S.item.fbs.push(f); S.sel = f.id; render(); const r = $('.rulesgrid'); say(`Feedback rule added in the group Feedback: ${feedbackRules().map(ruleSay).find((s) => s.includes(binding(w).id)) || ruleSay(feedbackRules().slice(-1)[0] || { k: 'set', out: '', e: E.b('float', 0) })}. Its feedback is waiting for text under “After submitting” on the page.`); $('#addfbrule').focus(); }));
  $$('[data-prob]').forEach((b) => b.onclick = () => { const p = allProblems()[+b.dataset.prob]; gotoFb(p.f); });
  bindSide();
}
function bindSide() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  on('st-props', 'onclick', () => { S.side = 'props'; $('#side').innerHTML = sideHTML(); bindSide(); $('#st-props').focus(); });
  on('st-all', 'onclick', () => { S.side = 'all'; $('#side').innerHTML = sideHTML(); bindSide(); $('#st-all').focus(); });
  const tl = $('#side .qe-tablist'); if (tl) tl.onkeydown = (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); (S.side === 'props' ? $('#st-all') : $('#st-props')).click(); } };
  $$('[data-goto]').forEach((b) => b.onclick = () => gotoFb(b.dataset.goto));
  const f = S.sel && F(S.sel); if (!f) return;
  on('pp-kind', 'onchange', (e) => { snap(); f.kind = e.target.value; if (f.kind !== 'inline' && !f.at.q) f.at.q = f.when.q || 'RESPONSE_1'; render(); $('#pp-kind').focus(); });
  on('pp-when', 'onclick', (e) => pickWhen(e.currentTarget, f.at.choice ? { q: f.at.q, choice: f.at.choice } : null, (w) => changeWhen(f, w)));
  on('pp-show', 'onclick', () => { snap(); f.showHide = 'show'; render(); $('#pp-show').focus(); });
  on('pp-hide', 'onclick', () => { snap(); f.showHide = 'hide'; render(); $('#pp-hide').focus(); say('Now hidden when this happens, and shown otherwise.'); });
  on('pp-title', 'onchange', (e) => { snap(); f.title = e.target.value; render(); $('#pp-title').focus(); });
  on('pp-rules', 'onclick', () => { S.view = 'rules'; render(); $('.rulesgrid').focus && $('[data-view="rules"]').focus(); });
  const custom = () => { const out = $('#pp-out').value, val = $('#pp-id').value.trim(); snap(); f.when = { t: 'own', out, val }; render(); $('#pp-id').focus(); say(`Own rule: shown when ${out} contains ${val}. Set it yourself in Rules.`); };
  on('pp-out', 'onchange', custom); on('pp-id', 'onchange', custom);
}
function wire() {
  $$('[data-view]').forEach((b) => b.onclick = () => { S.view = b.dataset.view; closeMenus(); render(); b.focus(); });
  $('#qnbtn').onclick = (e) => { const on = !$('#win').classList.contains('show-qn'); $('#win').classList.toggle('show-qn', on); e.currentTarget.setAttribute('aria-pressed', String(on)); };
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && $('#scrim').hidden && !e.target.isContentEditable && !e.target.closest('input')) { e.preventDefault(); undo(); } });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.ctxmenu')) closeMenus(); });
  $('#fillone').onclick = () => FILL[$('#fillsel').value]();
  $('#fillall').onclick = () => { ['1', '2', '3', '4', '5', '6'].forEach((k) => FILL[k]()); say('All six paths filled in.'); };
}
const mk = (kind, when, at, text) => { const f = { id: 'fb' + (++FID), kind, when, at, text, title: '', showHide: 'show' }; S.item.fbs.push(f); return f; };
const FILL = {
  1() { if (S.item.fbs.some((f) => f.when.t === 'right')) return; snap(); mk('modal', { t: 'right', q: 'RESPONSE_1' }, { q: 'RESPONSE_1' }, 'Well done: leaves take in carbon dioxide.'); mk('modal', { t: 'wrong', q: 'RESPONSE_1' }, { q: 'RESPONSE_1' }, 'Not quite. Think about what the leaf turns into sugar.'); S.view = 'page'; render(); },
  2() { if (S.item.fbs.some((f) => f.kind === 'inline')) return; snap(); [['A', 'Nitrogen is in the air, but the leaf does not use it for sugar.'], ['B', 'Oxygen is what the leaf gives off.'], ['C', 'Yes: carbon dioxide and water become sugar.']].forEach(([c, t]) => mk('inline', { t: 'answer', q: 'RESPONSE_1', choice: c }, { q: 'RESPONSE_1', choice: c }, t)); render(); },
  3() { if (S.item.fbs.some((f) => f.when.t === 'score')) return; snap(); mk('modal', { t: 'score', n: 2 }, { q: null }, 'Full marks: you know how leaves work.'); render(); },
  4() { if (!S.item.qs[1].hint) { snap(); const q2 = S.item.qs[1]; q2.hint = { rid: 'HINTREQUEST', title: 'Show hint' }; S.item.adaptive = true; mk('block', { t: 'hint', q: q2.rid }, { q: q2.rid }, 'Look at the graph: where is the curve highest?'); } render(); },
  5() { if (!S.item.own) { snap(); S.ownScoring = clone(scoringRules()); S.item.own = true; } if (!S.addedInRules) { snap(); mk('modal', { t: 'wrong', q: 'RESPONSE_2' }, { q: 'RESPONSE_2' }, 'Check the temperature again: read it from the top of the curve.'); S.addedInRules = true; } S.view = 'rules'; render(); },
  6() { S.view = 'page'; setShow('pickB'); },
};
init(); wire(); render();
