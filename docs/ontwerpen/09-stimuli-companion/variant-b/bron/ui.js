// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = escX;
const ico = (id) => `<svg class="i" aria-hidden="true"><use href="#${id}"/></svg>`;
let liveT;
function say(msg) { const l = $('#live'); l.textContent = ''; clearTimeout(liveT); liveT = setTimeout(() => { l.textContent = msg; }, 30); $('#sb-msg').textContent = msg; }
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const short = (it) => it.id;

let S, P, UNDO = [];
function init() { P = initPkg(); S = { view: 'page', open: ['q1'], cur: 'q1', bsel: [], bfocus: 0, edit: null, okChange: {}, warn: null, qsel: new Set(), filter: '', changed: {}, done: {} }; UNDO = []; }
function snap() { UNDO.push(JSON.stringify(P)); if (UNDO.length > 100) UNDO.shift(); }
function undo() { const u = UNDO.pop(); if (!u) { say('Nothing to undo.'); return; } P = JSON.parse(u); if (!docById(S.cur)) S.cur = P.items[0].id; S.open = S.open.filter(docById); render(); say('Undone.'); }
const docById = (id) => ALLDOCS(P).find((d) => d.id === id);
const curDoc = () => docById(S.cur);
function changed(msg) { render(); if (msg) say(msg); }
function openDoc(id, focus = true) { if (!S.open.includes(id)) S.open.push(id); S.cur = id; S.bsel = []; S.bfocus = 0; S.edit = null; S.warn = null; render(); if (focus) { const f = $('#page [role="option"]'); f ? f.focus() : $('#desk').focus(); } }

// ---------- package panel ----------
function pkgHTML() {
  const f = S.filter.toLowerCase(); const m = (d) => !f || (d.id + ' ' + d.title).toLowerCase().includes(f);
  const items = P.items.filter(m), stims = P.stims.filter(m);
  const qopt = (it) => { const sts = it.refs.map((r) => stimByRef(P, it, r.id) || { title: 'missing', broken: true }); return `<div role="option" id="po-${it.id}" data-pq="${it.id}" aria-selected="${S.qsel.has(it.id)}" tabindex="-1" class="${S.cur === it.id ? 'open' : ''}"><span class="qid">${it.id}</span> ${esc(it.title.replace(/^Bees \d · /, ''))}<small>${it.mat.calc ? `${ico('i-tools')} ${it.mat.calc}` : 'no calculator'}${sts.length ? ` · ${sts.map((s) => (s.broken ? '<span class="err-t">shared text missing</span>' : esc(s.title))).join(', ')}` : ''}</small></div>`; };
  const sopt = (s) => `<div role="option" id="po-${s.id}" data-ps="${s.id}" aria-selected="${S.cur === s.id}" tabindex="-1" class="${S.cur === s.id ? 'open' : ''}">${ico('i-shared')} ${esc(s.title)}<small>used by ${plural(usedBy(P, s).length, 'question')}</small></div>`;
  return `<div class="pkgtop"><label class="sr" for="pkgfilter">Filter</label><input class="qe-input" id="pkgfilter" placeholder="Filter" value="${esc(S.filter)}"></div>
  <h3 class="pkgh" id="pq-h">Questions</h3><div role="listbox" id="pq" aria-labelledby="pq-h" aria-multiselectable="true" class="pkglist" tabindex="0">${items.map(qopt).join('')}</div>
  <h3 class="pkgh" id="ps-h">Shared texts</h3><div role="listbox" id="ps" aria-labelledby="ps-h" class="pkglist" tabindex="0">${stims.map(sopt).join('')}</div>
  <div class="pkgfoot"><button class="qe-btn" type="button" id="selmat" ${S.qsel.size ? '' : 'disabled'}>${ico('i-tools')} Materials for ${S.qsel.size ? plural(S.qsel.size, 'question') : 'selected questions'}…</button><p class="help"><kbd>Space</kbd> selects, <kbd>Shift+↓</kbd> selects more, <kbd>Enter</kbd> opens.</p></div>`;
}

// ---------- the page ----------
function blockView(b, doc, bi, opts = {}) {
  if (b.k === 'h') return `<h3>${esc(b.t)}</h3>`;
  if (b.k === 'p') { let t = esc(b.t); if (b.gloss) t = t.replace(new RegExp(`\\b${b.gloss}\\b`), `<span class="m-cat" title="Glossary">${b.gloss}</span>`); return opts.edit ? `<p class="ed" contenteditable="true" spellcheck="false" data-sb="${bi}" aria-label="Paragraph ${bi + 1} of the shared text">${t}</p>` : `<p>${t}</p>`; }
  if (b.k === 'img') return `<figure class="pic"><svg viewBox="0 0 160 110" aria-hidden="true"><ellipse cx="80" cy="60" rx="34" ry="20"/><path d="M50 60h60M58 48v24M70 44v32M82 44v32M94 48v24"/><ellipse cx="66" cy="32" rx="16" ry="10"/><ellipse cx="96" cy="32" rx="16" ry="10"/></svg><figcaption>${esc(b.alt)}</figcaption></figure>`;
  if (b.k === 'table') return `<table class="facts"><caption>${esc(b.caption)}</caption>${b.rows.map((r, i) => `<tr>${r.map((c, j) => (i === 0 || j === 0 ? `<th scope="${i === 0 ? 'col' : 'row'}">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('')}</table>`;
  if (b.k === 'choice') return `<div class="pobj"><span class="otab">Question · multiple choice</span><p><b>${esc(b.prompt)}</b></p><ol class="choices">${b.choices.map((c, i) => `<li><span class="ctl" aria-hidden="true"></span>${esc(c)}${i === 0 ? ' <span class="ok-t">Correct</span>' : ''}</li>`).join('')}</ol></div>`;
  return '';
}
function stimBox(it, ref, where) {
  const s = stimByRef(P, it, ref.id); const editing = S.edit && s && S.edit.stim === s.id && S.edit.from === it.id;
  if (!s) return `<div class="stimbox broken" role="option" aria-selected="false" tabindex="-1" data-ref="${ref.id}" aria-label="Missing shared text ${esc(ref.href)}"><div class="stab">${ico('i-error')} Missing shared text · ${esc(ref.title || ref.id)}</div><p class="muted">The question points to <code>${esc(ref.href)}</code>, which is not in the package.</p>${fixButtons(it, ref)}</div>`;
  const n = usedBy(P, s).length;
  const whereTxt = where === 'player' ? 'Where the player decides (usually above or beside the question)' : where === 'left' ? 'Left of the question' : where === 'right' ? 'Right of the question' : 'Placed here';
  return `<div class="stimbox${editing ? ' editing' : ''}" role="option" aria-selected="false" tabindex="-1" data-ref="${ref.id}"><div class="stab">${ico('i-shared')} Shared text · <b>${esc(s.title)}</b> · used by ${plural(n, 'question')} <span class="where">${esc(whereTxt)}</span><span class="sr">${editing ? ' Editing.' : ' Press Enter to edit.'}</span></div>${s.blocks.map((b, bi) => blockView(b, s, bi, { edit: editing })).join('')}</div>`;
}
function fixButtons(it, ref) {
  const cand = P.stims.find((s) => s.id === ref.id || s.title === ref.title) || P.stims.find((s) => s.title.toLowerCase() === (ref.title || '').toLowerCase());
  return `<div class="row">${cand ? `<button class="qe-btn small" type="button" data-fix="point|${it.id}|${ref.id}|${cand.id}">Point to “${esc(cand.title)}”</button>` : ''}<button class="qe-btn small" type="button" data-fix="drop|${it.id}|${ref.id}">Remove the reference</button></div>`;
}
function itemPage(it) {
  const placed = new Set(it.blocks.filter((b) => b.k === 'place').map((b) => b.ref));
  const free = it.refs.filter((r) => !placed.has(r.id));
  const opts = []; // listbox options in order
  free.forEach((r) => opts.push({ html: stimBox(it, r, 'player'), stim: true }));
  const blocks = it.blocks.map((b, bi) => (b.k === 'place' ? { html: stimBox(it, it.refs.find((r) => r.id === b.ref) || { id: b.ref, href: '?' }, it.side === b.ref ? it.sideAt : 'here'), stim: true, bi } : { html: blockView(b, it, bi), bi, k: b.k }));
  const opt = (o, k) => (o.stim ? o.html.replace('tabindex="-1"', `tabindex="${k === S.bfocus ? 0 : -1}" data-oi="${k}"`) : `<div role="option" class="blk${S.bsel.includes(o.bi) ? ' sel' : ''}" aria-selected="${S.bsel.includes(o.bi)}" tabindex="${k === S.bfocus ? 0 : -1}" data-oi="${k}" data-bi="${o.bi}" ><span class="sr">${esc(o.k === 'choice' ? 'Question' : o.k === 'img' ? 'Picture' : o.k === 'h' ? 'Heading' : 'Paragraph')} ${o.bi + 1}: </span>${o.html}</div>`);
  const all = [...opts, ...blocks]; S.optCount = all.length;
  let inner;
  if (it.side) {
    const sideIdx = all.findIndex((o) => o.stim && o.html.includes(`data-ref="${it.side}"`));
    const rest = all.map((o, k) => [o, k]).filter(([, k]) => k !== sideIdx);
    const L = it.sideAt === 'right' ? rest.map(([o, k]) => opt(o, k)).join('') : opt(all[sideIdx], sideIdx), R = it.sideAt === 'right' ? opt(all[sideIdx], sideIdx) : rest.map(([o, k]) => opt(o, k)).join('');
    const w = it.sideW || 6; const wl = it.sideAt === 'right' ? 12 - w : w;
    inner = `<div class="cols" style="grid-template-columns:${wl}fr ${12 - wl}fr"><div>${L}</div><div>${R}</div></div>`;
  } else inner = all.map(opt).join('');
  return `<div class="paper${S.edit ? ' dimmed' : ''} ${it.side ? 'wide' : ''}"><h2>${esc(it.title)}</h2><div role="listbox" id="page" aria-label="Content of ${esc(it.id)}" aria-multiselectable="true">${inner}</div></div>`;
}
function stimPage(s) {
  const n = usedBy(P, s).length;
  return `<div class="paper stimdoc"><p class="kind">${ico('i-shared')} Shared text (stimulus) · no questions, no scoring · used by ${plural(n, 'question')}</p><h2>${esc(s.title)}</h2><div class="stimbody" id="page">${s.blocks.map((b, bi) => blockView(b, s, bi, { edit: true })).join('')}</div><p class="help">A shared text cannot hold questions (ADR 0015): Insert › Question is switched off here.</p></div>`;
}
function barHTML() {
  if (S.warn) { const s = docById(S.warn); const u = usedBy(P, s); return `<div class="warnbar" role="alertdialog" aria-labelledby="w-t" aria-describedby="w-d"><b id="w-t">${ico('i-warn')} You are changing “${esc(s.title)}”</b><span id="w-d">It is used by ${plural(u.length, 'question')}: ${u.map((x) => x.id).join(', ')}. The change appears in all of them.</span><span class="grow"></span><button class="qe-btn qe-btn-default" type="button" id="w-all">Change it in all ${u.length}</button><button class="qe-btn" type="button" id="w-no">Cancel</button></div>`; }
  if (S.edit) { const s = docById(S.edit.stim); const u = usedBy(P, s); return `<div class="editbar" role="region" aria-label="Editing a shared text"><b>${ico('i-shared')} Shared text · ${esc(s.title)}</b><span>used by ${u.map((x) => `<button type="button" class="linkbtn" data-goq="${x.id}">${x.id}</button>`).join(' ')}</span><span class="grow"></span><button class="qe-btn" type="button" id="e-close">Close shared text (Esc)</button></div>`; }
  return '';
}

// ---------- properties ----------
function propsHTML() {
  const d = curDoc();
  const od = $('#pbody details.adv'); if (od) S.more = od.open; // keep "More" open across a re-render
  if (d.kind === 'stim') {
    const u = usedBy(P, d);
    return `<div class="pfield"><label for="s-title">Title</label><input class="qe-input" id="s-title" value="${esc(d.title)}"><span class="qn">qti-assessment-stimulus title</span></div>
    <h3>Used by ${plural(u.length, 'question')}</h3><ul class="rlist">${u.map((x) => `<li><button type="button" class="linkbtn" data-goq="${x.id}">${x.id} · ${esc(x.title.replace(/^Bees \d · /, ''))}</button><button type="button" class="qe-btn plain" data-unuse="${x.id}" aria-label="Remove ${x.id} from the questions that use it">Remove</button></li>`).join('') || '<li class="muted">No question uses it yet.</li>'}</ul>
    <button class="qe-btn" type="button" id="useinq">${ico('i-plus')} Use in other questions…</button>
    <p class="help">In a test, these questions stay together when you put them in one section with <i>Keep together</i> (step 8).</p>
    <h3>Look</h3><p class="help">${d.css.length ? `Styled with ${esc(d.css.join(', '))}. It applies only to this shared text, not to the questions around it.` : 'No stylesheet of its own.'}</p><span class="qn">qti-stylesheet</span>
    <h3>Alternatives</h3><p class="help">${d.catalogs.length ? d.catalogs.map((c) => `Glossary “${esc(c.id.replace('glossary-', ''))}”: ${esc(c.def)}`).join('<br>') : 'None.'} They live in the shared text itself (CAT-01).</p><span class="qn">qti-catalog-info</span>
    <details class="adv"${S.more ? ' open' : ''}><summary>More</summary><div class="pfield"><label for="s-lang">Language</label><select class="qe-input" id="s-lang">${[['en', 'English'], ['nl', 'Dutch'], ['de', 'German'], ['fr', 'French']].map(([v, t]) => `<option value="${v}" ${(d.lang || 'en') === v ? 'selected' : ''}>${t}</option>`).join('')}</select><span class="qn">xml:lang</span></div>
    <div class="pfield"><label for="s-label">Label</label><input class="qe-input" id="s-label" value="${esc(d.label || '')}"><span class="qn">label</span></div>
    <div class="pfield"><label for="s-id">Name</label><input class="qe-input" id="s-id" value="${esc(d.id)}" disabled><span class="qn">identifier · ${esc(d.path)}</span></div></details>`;
  }
  const placed = (r) => (d.side === r.id ? `${d.sideAt === 'right' ? 'right of the question' : 'left of the question'}, ${WIDTHS.find((x) => x[0] === (d.sideW || 6))[1].toLowerCase()}. Without layout styles a player puts it ${d.sideAt === 'right' ? 'below' : 'above'} the question` : d.blocks.some((b) => b.k === 'place' && b.ref === r.id) ? 'placed in the question' : 'where the player decides');
  return `<div class="pfield"><label for="i-title">Title</label><input class="qe-input" id="i-title" value="${esc(d.title)}"></div>
    <h3>Shared texts</h3><ul class="rlist">${d.refs.map((r) => { const s = stimByRef(P, d, r.id); return `<li><span>${s ? esc(s.title) : `<span class="err-t">Missing: ${esc(r.href)}</span>`}<small>${s ? esc(placed(r)) : ''}</small></span><span class="row">${s ? `<button class="qe-btn small" type="button" data-place="${r.id}">Place…</button>` : ''}<button class="qe-btn plain" type="button" data-unref="${r.id}" aria-label="Remove ${esc(s ? s.title : r.href)} from this question">Remove</button></span></li>`; }).join('') || '<li class="muted">None.</li>'}</ul>
    <div class="row"><button class="qe-btn" type="button" id="p-addstim">${ico('i-plus')} Insert shared text…</button><button class="qe-btn" type="button" id="p-mkstim" ${S.bsel.length ? '' : 'disabled'}>Make shared text of ${S.bsel.length ? plural(S.bsel.length, 'block') : 'the selection'}…</button></div>
    <span class="qn">qti-assessment-stimulus-ref · data-stimulus-idref</span>
    <h3>Materials</h3><p class="help">${esc(matText(d.mat))}.</p><span class="qn">qti-companion-materials-info</span><button class="qe-btn" type="button" id="p-mat">${ico('i-tools')} Materials…</button>`;
}

// ---------- dialogs ----------
let dlgBack = null;
function openDialog(html) { dlgBack = document.activeElement; const sc = $('#scrim'); sc.innerHTML = html; sc.hidden = false; const d = $('[role="dialog"]', sc); d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialog(); } if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type === 'text') { e.preventDefault(); $('#dlg-ok').click(); } if (e.key === 'Tab') { const f = $$('button, input, select, textarea', d).filter((x) => !x.disabled && x.offsetParent); const k = f.indexOf(document.activeElement); if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && k === f.length - 1) { e.preventDefault(); f[0].focus(); } } }); return d; }
function closeDialog(target) { const sc = $('#scrim'); sc.hidden = true; sc.innerHTML = ''; const t = target || dlgBack; if (t && t !== document.body && document.body.contains(t)) t.focus(); else { const f = $('#page [tabindex="0"]') || $('#desk'); f && f.focus(); } }
const dlg = (title, body, w = 520, ok = 'OK') => `<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:${w}px"><div class="qe-dialog-title" id="dlg-t">${title}</div><div class="qe-dialog-body">${body}</div><div class="qe-dialog-buttons"><button class="qe-btn qe-btn-default" type="button" id="dlg-ok">${ok}</button><button class="qe-btn" type="button" id="dlg-cancel">Cancel</button></div></div>`;
function addRef(it, s, place) {
  const id = s.id === 'the-life-of-a-bee' ? 'STIM-BEES' : `STIM-${s.id.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}`;
  let rid = id, n = 2; while (it.refs.some((r) => r.id === rid)) rid = `${id}-${n++}`;
  it.refs.push({ id: rid, href: rel(it.path, s.path), title: s.title });
  if (place === 'top') it.blocks.unshift({ k: 'place', ref: rid });
  return rid;
}
function makeStimDialog() {
  const it = curDoc(); if (it.kind !== 'item') { say('Open a question first.'); return; }
  const sel = S.bsel.slice().sort((a, b) => a - b);
  if (!sel.length) { say('Select the blocks of the text first: ↑↓ and Shift+↓ in the page.'); return; }
  if (sel.some((i) => it.blocks[i].k === 'choice')) { say('A question cannot go into a shared text (ADR 0015). Select only text, pictures and tables.'); return; }
  const blocks = sel.map((i) => it.blocks[i]); const h = blocks.find((b) => b.k === 'h');
  const gl = blocks.filter((b) => b.gloss).map((b) => b.gloss);
  openDialog(dlg('Make a shared text', `<p class="help" style="margin:0">${plural(sel.length, 'block')} become a document of their own that other questions can use (a stimulus). Like Quick Parts in Word, but linked: one change shows everywhere.</p>
    <label class="qe-field"><span>Title</span><input class="qe-input" id="m-title" type="text" value="${esc(h ? h.t : 'Reading text')}"></label>
    <label class="chk"><input type="checkbox" class="qe-checkbox" id="m-here" checked> Show it here, where the text was</label>
    <ul class="help">${gl.length ? `<li>The glossary for “${esc(gl.join('”, “'))}” moves along: it only works inside the shared text.</li>` : ''}${it.css.length ? `<li>The look (${esc(it.css.join(', '))}) is copied; it applies only to the shared text.</li>` : ''}<li>Questions and scoring stay in ${esc(it.id)}.</li></ul>`, 540, 'Make shared text'));
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    const title = $('#m-title').value.trim() || 'Reading text'; snap();
    const id = slug(title); const s = { kind: 'stim', id, title, path: `stimuli/${id}.xml`, css: it.css.map((c) => rel(`stimuli/${id}.xml`, resolve(it.path, c))), catalogs: [], blocks: blocks.map((b) => ({ ...b, src: b.src ? rel(`stimuli/${id}.xml`, resolve(it.path, b.src)) : undefined })) };
    gl.forEach((g) => { const c = it.catalogs.find((x) => x.id === `glossary-${g}`); if (c) { s.catalogs.push(c); it.catalogs = it.catalogs.filter((x) => x !== c); } });
    P.stims.push(s);
    const rid = addRef(it, s); const at = sel[0];
    it.blocks = it.blocks.filter((_, i) => !sel.includes(i)); if ($('#m-here').checked) it.blocks.splice(at, 0, { k: 'place', ref: rid });
    if (!it.blocks.some((b) => b.k === 'h' || b.k === 'p' || b.k === 'img')) it.css = [];
    S.bsel = []; S.bfocus = 0; S.made = s.id; closeDialog();
    changed(`“${title}” is now a shared text (${s.path}). ${it.id} uses it${$('#m-here') ? '' : ''}, placed where the text was. Use it in more questions from Properties.`);
    const b = $('#useinq') || $('[data-oi="0"]'); b && b.focus();
  };
  $('#m-title').focus(); $('#m-title').select();
}
function useInDialog(s) {
  const u = usedBy(P, s).map((x) => x.id);
  openDialog(dlg(`Use “${esc(s.title)}” in other questions`, `<fieldset class="pset"><legend>Questions</legend>${P.items.filter((x) => !u.includes(x.id)).map((x) => `<label><input type="checkbox" class="qe-checkbox" data-useq="${x.id}"> ${x.id} · ${esc(x.title.replace(/^Bees \d · /, ''))}</label>`).join('')}</fieldset>
    <fieldset class="pset"><legend>Where</legend><label><input type="radio" name="u-where" value="player" checked> Where the player decides</label><label><input type="radio" name="u-where" value="top"> At the top of each question</label></fieldset>
    <p class="help">Each question gets a reference and a dependency in the package; the text stays in one place.</p>`, 520, 'Use it'));
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { const ids = $$('[data-useq]').filter((c) => c.checked).map((c) => c.dataset.useq); if (!ids.length) { closeDialog(); return; } snap(); const where = $('input[name="u-where"]:checked').value; ids.forEach((id) => addRef(docById(id), s, where)); closeDialog($('#useinq')); changed(`“${s.title}” is now used by ${plural(usedBy(P, s).length, 'question')}: ${usedBy(P, s).map((x) => x.id).join(', ')}.`); };
  const f = $('[data-useq]'); f && f.focus();
}
const WIDTHS = [[4, 'Narrow (4 of 12)'], [5, 'A bit narrower (5 of 12)'], [6, 'Half (6 of 12)'], [7, 'A bit wider (7 of 12)'], [8, 'Wide (8 of 12)']];
function placeDialog(it, refId) {
  const r = it.refs.find((x) => x.id === refId); const s = stimByRef(P, it, refId);
  const cur = it.side === refId ? it.sideAt || 'left' : it.blocks.some((b) => b.k === 'place' && b.ref === refId) ? 'top' : 'player';
  openDialog(dlg(`Where does “${esc(s.title)}” go in ${esc(it.id)}?`, `<fieldset class="pset"><legend>Place it</legend>
    <label><input type="radio" name="pl" value="left" ${cur === 'left' ? 'checked' : ''}> Left of the question</label>
    <label><input type="radio" name="pl" value="right" ${cur === 'right' ? 'checked' : ''}> Right of the question</label>
    <label><input type="radio" name="pl" value="top" ${cur === 'top' ? 'checked' : ''}> Above the question</label>
    <label><input type="radio" name="pl" value="player" ${cur === 'player' ? 'checked' : ''}> Where the player decides</label></fieldset>
    <div class="pfield"><label for="pl-w">Width of the shared text</label><select class="qe-input" id="pl-w">${WIDTHS.map(([v, t]) => `<option value="${v}" ${(it.sideW || 6) === v ? 'selected' : ''}>${t}</option>`).join('')}</select><span class="qn">qti-layout-colN</span></div>
    <p class="help" id="pl-note">Left and right: a player without layout styles puts the two columns below each other, so left becomes <i>above</i> the question and right becomes <i>below</i> it.</p>
    <p class="help">Placing writes a <code>div class="qti-shared-stimulus" data-stimulus-idref="${esc(r.id)}"</code> (Implementation Guide §3.7.7); side by side puts it in a column of a qti-layout-row.</p>`, 540, 'Place'));
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    const v = $('input[name="pl"]:checked').value; snap();
    it.blocks = it.blocks.filter((b) => !(b.k === 'place' && b.ref === refId)); if (it.side === refId) { it.side = ''; it.sideAt = ''; }
    if (v !== 'player') it.blocks.unshift({ k: 'place', ref: refId });
    if (v === 'left' || v === 'right') { it.side = refId; it.sideAt = v; it.sideW = +$('#pl-w').value; }
    closeDialog(); changed(`“${s.title}” in ${it.id}: ${v === 'player' ? 'where the player decides' : v === 'top' ? 'above the question' : `${v} of the question, as students see it`}.`);
    const b = $(`[data-place="${refId}"]`); b && b.focus();
  };
  const side = () => { const v = $('input[name="pl"]:checked').value; $('#pl-w').disabled = !(v === 'left' || v === 'right'); };
  $$('input[name="pl"]').forEach((x) => { x.onchange = side; }); side();
  $('input[name="pl"]:checked').focus();
}
function addStimDialog() {
  const it = curDoc(); if (it.kind !== 'item') { say('Open a question first.'); return; }
  const have = new Set(it.refs.map((r) => resolve(it.path, r.href)));
  const list = P.stims.filter((s) => !have.has(s.path));
  if (!list.length) { say('This question already uses every shared text in the package.'); return; }
  openDialog(dlg(`Insert a shared text in ${esc(it.id)}`, `<fieldset class="pset"><legend>Shared texts in the package</legend>${list.map((s, i) => `<label><input type="radio" name="as" value="${s.id}" ${i === 0 ? 'checked' : ''}> ${esc(s.title)} <small class="muted">· used by ${plural(usedBy(P, s).length, 'question')}</small></label>`).join('')}</fieldset><p class="help">${it.refs.length ? `${it.id} already uses ${plural(it.refs.length, 'shared text')}; a question can use several.` : ''}</p>`, 500, 'Insert'));
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { const s = docById($('input[name="as"]:checked').value); snap(); const rid = addRef(it, s); const at = it.blocks.findIndex((b) => b.k === 'choice'); it.blocks.splice(at < 0 ? it.blocks.length : at, 0, { k: 'place', ref: rid }); closeDialog(); changed(`“${s.title}” inserted in ${it.id}, above the question. ${it.id} now uses ${plural(it.refs.length, 'shared text')}.`); };
  $('input[name="as"]:checked').focus();
}
function majority(vals) { const c = {}; vals.forEach((v) => { c[v] = (c[v] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; }
const FIELDS = [['calc', 'Calculator', CALCS, 'qti-calculator-type'], ['ruler', 'Ruler', RULERS, 'qti-rule'], ['prot', 'Protractor', PROTS, 'qti-protractor']];
const optName = (list, v) => (list.find((x) => x[0] === v) || ['', v])[1];
const matShort = (x) => [x.calc ? `${x.calc} calculator` : 'no calculator', x.ruler && (x.ruler === 'si' ? 'ruler (cm)' : 'ruler (inches)'), x.prot && `protractor (${x.prot === 'deg' ? 'degrees' : 'radians'})`, x.physical].filter(Boolean).join(', ');
function matDialog(ids) {
  const items = ids.map(docById);
  const draft = items.map((x) => ({ id: x.id, calc: x.mat.calc, ruler: x.mat.ruler, prot: x.mat.prot, physical: x.mat.physical, digital: x.mat.digital }));
  const mixed = (k) => new Set(draft.map((x) => x[k])).size > 1;
  const majX = () => { const m = majority(draft.map(matSig)); return draft.find((x) => matSig(x) === m); };
  const rowsHTML = () => { const mj = majX(); return draft.map((x) => { const same = matSig(x) === matSig(mj); return `<tr class="${same ? '' : 'diff'}"><th scope="row">${x.id}</th><td>${esc(optName(CALCS, x.calc))}</td><td>${esc(optName(RULERS, x.ruler))}</td><td>${esc(optName(PROTS, x.prot))}</td><td>${esc([x.physical, ...x.digital.map((d) => d.label)].filter(Boolean).join(', ') || '—')}</td><td>${same ? '<span class="muted">same</span>' : `<button class="qe-btn small" type="button" data-same="${x.id}" aria-label="Make the same for ${x.id}: ${esc(matShort(mj))}">Make the same</button>`}</td></tr>`; }).join(''); };
  const fieldHTML = ([k, label, list, qn]) => `<div class="pfield"><label for="mm-${k}">${label}</label><select class="qe-input" id="mm-${k}">${mixed(k) ? '<option value="*" selected>Different — keep each</option>' : ''}${list.map(([v, t]) => `<option value="${v}" ${!mixed(k) && v === draft[0][k] ? 'selected' : ''}>${t}</option>`).join('')}</select><span class="qn">${qn}</span></div>`;
  const fieldsHTML = () => `${FIELDS.map(fieldHTML).join('')}<div class="pfield"><label for="mm-physical">On the table</label><input class="qe-input" type="text" id="mm-physical" value="${mixed('physical') ? '' : esc(draft[0].physical)}" placeholder="${mixed('physical') ? 'Different — keep each' : 'e.g. a pair of compasses'}"><span class="qn">qti-physical-material</span></div>`;
  openDialog(dlg(`Materials for ${plural(items.length, 'question')}`, `<p class="help" style="margin:0">QTI sets materials per question; this writes them into each question. Where the questions differ, the box says “Different”, as Word does for a selection with mixed fonts.</p>
    <div id="mm-fields">${fieldsHTML()}</div>
    <table class="grid mats"><caption>Per question</caption><thead><tr><th scope="col">Question</th><th scope="col">Calculator</th><th scope="col">Ruler</th><th scope="col">Protractor</th><th scope="col">Other</th><th scope="col"><span class="sr">Action</span></th></tr></thead><tbody id="mm-rows">${rowsHTML()}</tbody></table>
    <p class="help">Files for students (such as a formula sheet) stay with each question: Properties › Materials of that question.</p>`, 680, `Apply to ${plural(items.length, 'question')}`));
  const refresh = (keep) => { $('#mm-rows').innerHTML = rowsHTML(); if (!keep) { $('#mm-fields').innerHTML = fieldsHTML(); bindFields(); } bindRows(); };
  const bindRows = () => $$('[data-same]').forEach((b) => b.onclick = () => { const mj = majX(); const x = draft.find((y) => y.id === b.dataset.same); ['calc', 'ruler', 'prot', 'physical'].forEach((k) => { x[k] = mj[k]; }); refresh(); say(`${x.id} now has the same materials as the others: ${matShort(mj)}.`); const nb = $('[data-same]') || $('#mm-calc'); nb.focus(); });
  const bindFields = () => { FIELDS.forEach(([k]) => { $(`#mm-${k}`).onchange = (e) => { if (e.target.value !== '*') draft.forEach((x) => { x[k] = e.target.value; }); refresh(true); }; }); $('#mm-physical').onchange = (e) => { if (e.target.value.trim() || !mixed('physical')) draft.forEach((x) => { x.physical = e.target.value.trim(); }); refresh(true); }; };
  bindFields(); bindRows();
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { snap(); draft.forEach((x) => { const it = docById(x.id); ['calc', 'ruler', 'prot', 'physical'].forEach((k) => { it.mat[k] = x[k]; }); }); closeDialog($('#selmat')); const cs = new Set(draft.map(matSig)); changed(cs.size === 1 ? `${plural(draft.length, 'question')} now have the same materials: ${matShort(draft[0])}.` : 'Materials saved; the questions still differ.'); };
  $('#mm-calc').focus();
}
function glossDialog(doc, word) {
  openDialog(dlg(`Explain “${esc(word)}”`, `<p class="help" style="margin:0">“${esc(word)}” is marked as a glossary word in ${esc(doc.kind === 'stim' ? `the shared text “${doc.title}”` : doc.id)}, but the explanation is missing. It is stored in ${doc.kind === 'stim' ? 'the shared text itself' : 'the question'}.</p><label class="qe-field"><span>Explanation</span><textarea class="qe-input" id="g-def" rows="3"></textarea></label>`, 480, 'Save'));
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { const v = $('#g-def').value.trim(); if (!v) { $('#g-def').focus(); return; } snap(); doc.catalogs.push({ id: `glossary-${word}`, def: v }); closeDialog(); changed(`Glossary “${word}” explained in ${doc.kind === 'stim' ? `“${doc.title}”` : doc.id}.`); focusAfterFix(); };
  $('#g-def').focus();
}

// after a fix: the next problem, else the page, else the package list
function focusAfterFix() { const n = $('#problems button') || $('#page [tabindex="0"]') || $('#page .ed') || $('#pq'); n && n.focus(); }
// ---------- problems ----------
function probsHTML() {
  // One cause, one line: IDREF-01 on a data-catalog-idref says the same as CAT-01; the line shows both rule ids.
  const all = checkPackage(P);
  const ps = all.filter((p) => !(p.rule === 'IDREF-01' && all.some((q) => q.rule === 'CAT-01' && q.path === p.path && q.params && p.params && q.params.id === p.params.id)));
  ps.forEach((p) => { if (p.rule === 'CAT-01' && all.some((q) => q.rule === 'IDREF-01' && q.path === p.path && q.params && q.params.id === p.params.id)) p.rule = 'CAT-01 · IDREF-01'; });
  S.probs = ps;
  return ps.map((p, k) => {
    const it = p.doc; let fixes = '';
    if (it && it.kind === 'item' && (p.rule === 'STIM-01' || p.rule === 'TEST-07')) { const ref = it.refs.find((r) => p.text.includes(r.href)); if (ref) fixes = fixButtons(it, ref); }
    if (p.rule.startsWith('CAT-01') && it) { const b = it.blocks.find((x) => x.gloss && !it.catalogs.some((c) => c.id === `glossary-${x.gloss}`)); if (b) fixes = `<div class="row"><button class="qe-btn small" type="button" data-fix="gloss|${it.id}|${b.gloss}">Explain “${esc(b.gloss)}”…</button><button class="qe-btn small" type="button" data-fix="ungloss|${it.id}|${b.gloss}">Remove the glossary mark</button></div>`; }
    if (p.rule === 'CAT-03' && it && it.mat) { const x = it.mat.digital.find((y) => p.text.includes(y.href)); if (x) fixes = `<div class="row"><button class="qe-btn small" type="button" data-fix="file|${it.id}|${x.href}">Add ${esc(x.href.split('/').pop())} to the package…</button></div>`; }
    if (p.rule === 'PKG-03' && it && it.imported) fixes = `<div class="row"><button class="qe-btn small" type="button" data-fix="dep|${it.id}">Add the dependency</button></div>`;
    return `<li class="chk-i sev-${p.sev === 'error' ? 'e' : 'w'}"><button type="button" class="chk-go" data-gotodoc="${it ? it.id : ''}"><span class="sevl">${ico(p.sev === 'error' ? 'i-error' : 'i-warn')} ${p.sev === 'error' ? 'Error' : 'Warning'}</span> <span><b>${esc(it ? it.id : p.path)}</b> ${esc(p.text)}</span> <span class="qn-always">${esc(p.rule)}</span></button>${fixes}</li>`;
  }).join('') || `<li class="muted" style="padding:6px 12px">${ico('i-ok')} No problems in the package (checked with the rule catalog: STIM-01, TEST-07, PKG-03, CAT-01, CAT-03, …).</li>`;
}
function runFix(spec) {
  const [a, id, ref, to] = spec.split('|'); const it = docById(id); snap();
  if (a === 'point') { const s = docById(to); const r = it.refs.find((x) => x.id === ref); r.href = rel(it.path, s.path); r.title = s.title; changed(`${it.id} now points to “${s.title}” (${s.path}).${it.imported ? ' The package still lacks a dependency from this question to the shared text.' : ''}`); }
  if (a === 'drop') { it.refs = it.refs.filter((x) => x.id !== ref); it.blocks = it.blocks.filter((b) => !(b.k === 'place' && b.ref === ref)); if (it.side === ref) it.side = ''; changed(`The reference is removed from ${it.id}.`); }
  if (a === 'gloss') { UNDO.pop(); glossDialog(it, ref); return; }
  if (a === 'ungloss') { it.blocks.forEach((b) => { if (b.gloss === ref) delete b.gloss; }); changed(`“${ref}” is no longer a glossary word.`); }
  if (a === 'file') { const f = resolve(it.path, ref); P.files.push(f); changed(`${f} is added to the package (in the prototype: as if you picked it from your computer).`); }
  if (a === 'dep') { delete it.imported; changed(`Dependency added: ${it.id} now depends on what it uses. The editor keeps it complete from now on (ADR 0015).`); }
  focusAfterFix();
}

// ---------- render & bind ----------
function renderPath() {
  const d = S.done; const st = P.stims.find((s) => s.id === S.made);
  d.p1 = d.p1 || (st && usedBy(P, st).length >= 4 && usedBy(P, st).some((x) => x.id === 'q1'));
  d.p2 = d.p2 || P.items.some((it) => it.side && it.sideAt === 'left' && stimByRef(P, it, it.side));
  d.p3 = d.p3 || (st && S.changed[st.id] && usedBy(P, st).length >= 4);
  d.p4 = d.p4 || P.items.some((it) => it.refs.length >= 2 && it.refs.every((r) => stimByRef(P, it, r.id)) && it.refs.some((r) => (stimByRef(P, it, r.id) || {}).id === 'bee-facts'));
  d.p5 = d.p5 || ['q1', 'q2', 'q3', 'q4', 'q5'].every((id) => docById(id).mat.calc === 'scientific');
  d.p6 = d.p6 || (docById('q6').refs.length && docById('q6').refs.every((r) => stimByRef(P, docById('q6'), r.id)) && !S.probs.some((p) => p.doc && p.doc.id === 'q6'));
  $$('#path li').forEach((li) => li.classList.toggle('done', !!d[li.dataset.s]));
}
function render() {
  const a = document.activeElement; const fid = a && a.id; const fo = a && a.dataset && a.dataset.oi; const fsb = a && a.dataset && a.dataset.sb;
  const d = curDoc();
  $('#tabs').innerHTML = `<div class="qe-doctab-wrap">${S.open.map((id) => { const x = docById(id); return x ? `<button type="button" class="qe-doctab" role="tab" aria-selected="${id === S.cur}" tabindex="${id === S.cur ? 0 : -1}" data-tab="${id}">${x.kind === 'stim' ? ico('i-shared') + ' ' : ''}${esc(x.kind === 'stim' ? x.title : x.id + ' · ' + x.title.replace(/^Bees \d · /, ''))}</button>` : ''; }).join('')}</div>`;
  $('#barhost').innerHTML = S.view === 'page' ? barHTML() : '';
  $('#desk').innerHTML = S.view === 'page' ? (d.kind === 'item' ? itemPage(d) : stimPage(d)) : `<pre class="xmlv" tabindex="0" aria-label="${S.view === 'xml' ? 'XML of ' + esc(d.id) : 'The package manifest'}">${esc(S.view === 'xml' ? docXML(d) : manifestXML(P))}</pre>`;
  $('#pkgbody').innerHTML = pkgHTML();
  $('#pbody').innerHTML = propsHTML();
  $('#problems').innerHTML = probsHTML();
  $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === S.view)));
  const e = S.probs.filter((p) => p.sev === 'error').length, w = S.probs.length - e;
  $('#sb-probs').innerHTML = !S.probs.length ? `<span class="ok-t">${ico('i-ok')} Package OK</span>` : `${e ? `<span class="err-t">${ico('i-error')} ${plural(e, 'error')}</span>` : ''} ${w ? `<span class="warn-t">${ico('i-warn')} ${plural(w, 'warning')}</span>` : ''}`;
  // while a shared text is edited the question is inactive, as the body in Word while you edit a header
  if (S.edit && S.view === 'page') $$('#page [role="option"]:not(.editing)').forEach((o) => { o.inert = true; });
  renderPath(); bind();
  if (document.activeElement === document.body) { const n = (fid && document.getElementById(fid)) || (fo !== undefined && $(`[data-oi="${fo}"]`)) || (fsb !== undefined && $(`[data-sb="${fsb}"]`)); n && n.focus(); }
}
function startEdit(stimId, fromItem) { S.edit = { stim: stimId, from: fromItem }; render(); const p = $('[data-sb="0"]') || $('.stimbox.editing .ed'); p && p.focus(); const s = docById(stimId); say(`Editing the shared text “${s.title}”, used by ${plural(usedBy(P, s).length, 'question')}. Esc closes it.`); }
function stopEdit() { const st = S.edit; S.edit = null; S.warn = null; render(); const b = st && $(`.stimbox[data-ref]`); const f = $('#page [tabindex="0"]') || b; f && f.focus(); say('Back in the question.'); }
function bind() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  $$('[data-tab]').forEach((t) => { t.onclick = () => openDoc(t.dataset.tab, false); t.onkeydown = (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const ts = $$('[data-tab]'); const k = ts.indexOf(t); const n = ts[(k + (e.key === 'ArrowRight' ? 1 : ts.length - 1)) % ts.length]; openDoc(n.dataset.tab, false); $(`[data-tab="${n.dataset.tab}"]`).focus(); } }; });
  // page listbox: blocks and shared texts
  const opts = $$('#page [data-oi]');
  const foc = (k) => { S.bfocus = k; opts.forEach((o) => { o.tabIndex = +o.dataset.oi === k ? 0 : -1; }); const o = opts.find((x) => +x.dataset.oi === k); o && o.focus(); };
  const markSel = () => opts.forEach((o) => { if (o.dataset.bi !== undefined) { const on = S.bsel.includes(+o.dataset.bi); o.classList.toggle('sel', on); o.setAttribute('aria-selected', String(on)); } });
  opts.forEach((o) => {
    o.onclick = (e) => { const k = +o.dataset.oi; if (o.dataset.bi !== undefined) { const bi = +o.dataset.bi; if (e.shiftKey && S.bsel.length) { const a = Math.min(S.bsel[0], bi), z = Math.max(S.bsel[0], bi); S.bsel = []; for (let i = a; i <= z; i++) S.bsel.push(i); } else S.bsel = [bi]; markSel(); $('#pbody').innerHTML = propsHTML(); bindProps(); } foc(k); };
    o.ondblclick = () => { if (o.classList.contains('stimbox') && !o.classList.contains('broken')) { const it = curDoc(); const s = stimByRef(P, it, o.dataset.ref); startEdit(s.id, it.id); } };
    o.onkeydown = (e) => {
      if (e.target !== o) return;
      const k = +o.dataset.oi; const n = S.optCount;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const j = Math.max(0, Math.min(n - 1, k + (e.key === 'ArrowDown' ? 1 : -1))); const next = opts.find((x) => +x.dataset.oi === j); if (e.shiftKey && o.dataset.bi !== undefined && next && next.dataset.bi !== undefined) { [o, next].forEach((x) => { const bi = +x.dataset.bi; if (!S.bsel.includes(bi)) S.bsel.push(bi); }); markSel(); $('#pbody').innerHTML = propsHTML(); bindProps(); say(`${plural(S.bsel.length, 'block')} selected. Ctrl+Alt+S makes a shared text of them.`); } else if (!e.shiftKey) { /* plain move keeps selection */ } foc(j); }
      else if (e.key === ' ' && o.dataset.bi !== undefined) { e.preventDefault(); const bi = +o.dataset.bi; S.bsel = S.bsel.includes(bi) ? S.bsel.filter((x) => x !== bi) : [...S.bsel, bi]; markSel(); $('#pbody').innerHTML = propsHTML(); bindProps(); }
      else if (e.key === 'Enter' && o.classList.contains('stimbox') && !o.classList.contains('broken')) { e.preventDefault(); const it = curDoc(); const s = stimByRef(P, it, o.dataset.ref); startEdit(s.id, it.id); }
      else if (e.key === 'Escape' && S.bsel.length) { S.bsel = []; markSel(); }
    };
  });
  // editable shared-text paragraphs (in place or in its own tab)
  $$('.ed[data-sb]').forEach((p) => {
    const s = S.edit ? docById(S.edit.stim) : curDoc();
    p.addEventListener('beforeinput', (e) => { const n = usedBy(P, s).length; if (n > 1 && !S.okChange[s.id]) { e.preventDefault(); S.warn = s.id; S.warnBack = +p.dataset.sb; $('#barhost').innerHTML = barHTML(); bindBar(); $('#w-all').focus(); say(`This shared text is used by ${plural(n, 'question')}. Confirm before changing it.`); } });
    p.oninput = () => { const b = s.blocks[+p.dataset.sb]; if (!p._snap) { snap(); p._snap = 1; } b.t = p.textContent; S.changed[s.id] = true; renderPath(); };
    p.onblur = () => { if (S.changed[s.id]) { $('#pkgbody').innerHTML = pkgHTML(); bindPkg(); } };
    p.onkeydown = (e) => { if (e.key === 'Escape' && S.edit) { e.preventDefault(); stopEdit(); } };
  });
  bindBar();
  const paper = $('.paper.dimmed'); if (paper) paper.onclick = (e) => { if (!e.target.closest('.stimbox.editing')) stopEdit(); };
  $$('[data-fix]').forEach((b) => b.onclick = () => runFix(b.dataset.fix));
  $$('.chk-go').forEach((b) => b.onclick = () => { if (b.dataset.gotodoc) { S.view = 'page'; openDoc(b.dataset.gotodoc); } });
  bindPkg(); bindProps();
}
function bindBar() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  on('w-all', 'onclick', () => { S.okChange[S.warn] = true; const s = docById(S.warn); S.warn = null; $('#barhost').innerHTML = barHTML(); bindBar(); const p = $(`[data-sb="${S.warnBack || 0}"]`); p && p.focus(); say(`Go ahead: changes to “${s.title}” appear in ${plural(usedBy(P, s).length, 'question')}.`); });
  on('w-no', 'onclick', () => { S.warn = null; $('#barhost').innerHTML = barHTML(); bindBar(); const p = $(`[data-sb="${S.warnBack || 0}"]`); p && p.focus(); say('Nothing changed.'); });
  on('e-close', 'onclick', stopEdit);
  $$('[data-goq]').forEach((b) => b.onclick = () => openDoc(b.dataset.goq));
}
function bindPkg() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  on('pkgfilter', 'oninput', (e) => { S.filter = e.target.value; $('#pkgbody').innerHTML = pkgHTML(); bindPkg(); const f = $('#pkgfilter'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); });
  [['pq', 'pq'], ['ps', 'ps']].forEach(([lid, kind]) => {
    const lb = $('#' + lid); if (!lb) return; const opts = $$('[role="option"]', lb); let k = Math.max(0, opts.findIndex((o) => o.classList.contains('open')));
    const setActive = (j) => { k = j; opts.forEach((o, i) => o.classList.toggle('active', i === j)); if (opts[j]) { lb.setAttribute('aria-activedescendant', opts[j].id); opts[j].scrollIntoView({ block: 'nearest' }); } };
    lb.onfocus = () => setActive(k);
    const toggle = (o) => { const id = o.dataset.pq; if (!id) return; S.qsel.has(id) ? S.qsel.delete(id) : S.qsel.add(id); o.setAttribute('aria-selected', String(S.qsel.has(id))); const b = $('#selmat'); b.disabled = !S.qsel.size; b.innerHTML = `${ico('i-tools')} Materials for ${S.qsel.size ? plural(S.qsel.size, 'question') : 'selected questions'}…`; };
    lb.onkeydown = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const j = Math.max(0, Math.min(opts.length - 1, k + (e.key === 'ArrowDown' ? 1 : -1))); if (e.shiftKey && kind === 'pq') { if (!S.qsel.has(opts[k].dataset.pq)) toggle(opts[k]); if (!S.qsel.has(opts[j].dataset.pq)) toggle(opts[j]); say(`${plural(S.qsel.size, 'question')} selected.`); } setActive(j); }
      else if (e.key === ' ' && kind === 'pq') { e.preventDefault(); toggle(opts[k]); say(`${opts[k].dataset.pq} ${S.qsel.has(opts[k].dataset.pq) ? 'selected' : 'not selected'}; ${plural(S.qsel.size, 'question')} selected.`); }
      else if (e.key === 'Enter') { e.preventDefault(); const o = opts[k]; openDoc(o.dataset.pq || o.dataset.ps, false); $(`#${lid}`).focus(); }
    };
    opts.forEach((o, i) => { o.onclick = (e) => { setActive(i); if (kind === 'pq' && (e.ctrlKey || e.metaKey || e.shiftKey)) toggle(o); else openDoc(o.dataset.pq || o.dataset.ps, false); }; });
  });
  on('selmat', 'onclick', () => matDialog(P.items.filter((x) => S.qsel.has(x.id)).map((x) => x.id)));
}
function bindProps() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  const d = curDoc();
  on('s-title', 'onchange', (e) => { snap(); d.title = e.target.value.trim() || d.title; P.items.forEach((it) => it.refs.forEach((r) => { if (resolve(it.path, r.href) === d.path) r.title = d.title; })); changed(`Title: ${d.title} (also in the references of ${plural(usedBy(P, d).length, 'question')}).`); $('#s-title').focus(); });
  on('i-title', 'onchange', (e) => { snap(); d.title = e.target.value.trim() || d.title; changed(`Title: ${d.title}.`); $('#i-title').focus(); });
  on('useinq', 'onclick', () => useInDialog(d));
  const det = $('#pbody details.adv'); if (det) det.ontoggle = () => { S.more = det.open; };
  on('s-lang', 'onchange', (e) => { snap(); d.lang = e.target.value; changed(`Language of “${d.title}”: ${e.target.selectedOptions[0].textContent}.`); $('#s-lang').focus(); });
  on('s-label', 'onchange', (e) => { snap(); d.label = e.target.value.trim(); changed(d.label ? `Label: ${d.label}.` : 'Label removed.'); $('#s-label').focus(); });
  $$('[data-unuse]').forEach((b) => b.onclick = () => { const it = docById(b.dataset.unuse); snap(); const ids = it.refs.filter((r) => resolve(it.path, r.href) === d.path).map((r) => r.id); it.refs = it.refs.filter((r) => !ids.includes(r.id)); it.blocks = it.blocks.filter((x) => !(x.k === 'place' && ids.includes(x.ref))); if (ids.includes(it.side)) it.side = ''; changed(`${it.id} no longer uses “${d.title}”.`); $('#useinq').focus(); });
  $$('[data-goq]').forEach((b) => b.onclick = () => openDoc(b.dataset.goq));
  $$('[data-place]').forEach((b) => b.onclick = () => placeDialog(d, b.dataset.place));
  $$('[data-unref]').forEach((b) => b.onclick = () => { snap(); const ref = b.dataset.unref; d.refs = d.refs.filter((r) => r.id !== ref); d.blocks = d.blocks.filter((x) => !(x.k === 'place' && x.ref === ref)); if (d.side === ref) d.side = ''; changed(`Shared text removed from ${d.id}. It stays in the package.`); $('#p-addstim').focus(); });
  on('p-addstim', 'onclick', addStimDialog); on('p-mkstim', 'onclick', makeStimDialog);
  on('p-mat', 'onclick', () => matDialog([d.id]));
}
function wire() {
  $$('[data-view]').forEach((b) => b.onclick = () => { S.view = b.dataset.view; render(); b.focus(); });
  $('#qnbtn').onclick = (e) => { const v = !$('#win').classList.contains('show-qn'); $('#win').classList.toggle('show-qn', v); e.currentTarget.setAttribute('aria-pressed', String(v)); };
  $('#mkstim').onclick = makeStimDialog; $('#addstim').onclick = addStimDialog;
  $('#matbtn').onclick = () => { const ids = S.qsel.size ? P.items.filter((x) => S.qsel.has(x.id)).map((x) => x.id) : curDoc().kind === 'item' ? [curDoc().id] : []; if (ids.length) matDialog(ids); else say('Select questions in the package first.'); };
  document.addEventListener('keydown', (e) => {
    if (!$('#scrim').hidden) return;
    if (e.ctrlKey && e.altKey && e.code === 'KeyS') { e.preventDefault(); makeStimDialog(); return; }
    if (e.ctrlKey && e.altKey && e.code === 'KeyT') { e.preventDefault(); addStimDialog(); return; }
    if (e.key === 'Escape' && S.edit && !e.defaultPrevented) { e.preventDefault(); stopEdit(); return; }
    if (e.key === 'F6') { e.preventDefault(); const regs = [$('#pq'), $('#page [tabindex="0"]') || $('#desk'), $('#problems button') || $('#problems'), $('#pbody input, #pbody button')]; const k = regs.findIndex((r) => r && (r === document.activeElement || r.contains(document.activeElement))); const n = regs[(k + (e.shiftKey ? regs.length - 1 : 1) + regs.length) % regs.length]; n && n.focus(); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && !e.target.closest('input, textarea, [contenteditable="true"]')) { e.preventDefault(); undo(); }
  });
  $('#fillone').onclick = () => FILL[$('#fillsel').value]();
  $('#fillall').onclick = () => { ['1', '2', '3', '4', '5', '6'].forEach((k) => FILL[k]()); say('All six paths filled in.'); };
}
const FILL = {
  1() { if (S.made) return; openDoc('q1', false); const it = docById('q1'); snap(); const sel = [0, 1, 2, 3]; const blocks = sel.map((i) => it.blocks[i]); const s = { kind: 'stim', id: 'the-life-of-a-bee', title: 'The life of a bee', path: 'stimuli/the-life-of-a-bee.xml', css: ['../styles/reading.css'], catalogs: it.catalogs.slice(), blocks: blocks.map((b) => ({ ...b })) }; it.catalogs = []; P.stims.push(s); const rid = addRef(it, s); it.blocks = it.blocks.filter((_, i) => !sel.includes(i)); it.blocks.unshift({ k: 'place', ref: rid }); it.css = []; ['q2', 'q3', 'q4'].forEach((id) => addRef(docById(id), s, 'player')); S.made = s.id; changed(); },
  2() { if (!S.made) FILL[1](); const it = docById('q2'); if (it.side) return; snap(); const r = it.refs[0]; it.blocks.unshift({ k: 'place', ref: r.id }); it.side = r.id; it.sideAt = 'left'; openDoc('q2', false); },
  3() { if (!S.made) FILL[1](); const s = docById(S.made); snap(); s.blocks[1].t = s.blocks[1].t.replace('thousands of', 'tens of thousands of'); S.changed[s.id] = true; S.okChange[s.id] = true; changed(); },
  4() { if (!S.made) FILL[1](); const it = docById('q3'); if (it.refs.length > 1) return; snap(); const rid = addRef(it, docById('bee-facts')); it.blocks.splice(it.blocks.length - 1, 0, { k: 'place', ref: rid }); openDoc('q3', false); },
  5() { snap(); ['q1', 'q2', 'q3', 'q4', 'q5'].forEach((id) => { docById(id).mat.calc = 'scientific'; }); changed(); },
  6() { if (!S.made) FILL[1](); const it = docById('q6'); snap(); const s = docById(S.made); it.refs[0].href = rel(it.path, s.path); it.refs[0].title = s.title; delete it.imported; changed(); },
};
init(); wire(); render();
