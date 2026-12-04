// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = escX;
const ico = (id) => `<svg class="i" aria-hidden="true"><use href="#${id}"/></svg>`;
let liveT;
function say(msg) { const l = $('#live'); l.textContent = ''; clearTimeout(liveT); liveT = setTimeout(() => { l.textContent = msg; }, 30); $('#sb-msg').textContent = msg; }
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const base = (p) => p.split('/').pop();
const kb = (n) => (n < 1024 ? `${n} B` : `${Math.round(n / 1024)} KB`);

let S = { view: 'page', open: [], cur: null, sel: null, bs: null, coll: {}, ffilter: '', fshow: 'all', ver: 0, cache: {}, done: {}, saved: null };
let UNDO = [];
const memo = (k, f) => { const c = S.cache[k]; if (c && c.ver === S.ver) return c.v; const v = f(); S.cache[k] = { ver: S.ver, v }; return v; };
const U = () => memo('u', usage);
const PROBS = () => memo('p', checkAll);
const DOCS = () => U().D;
const docAt = (path) => DOCS().find((d) => d.path === path);
function snap() { UNDO.push({ manifest: structuredClone(W.pkg.manifest), files: new Map(W.pkg.files), kept: new Set(W.kept), manual: structuredClone(W.manual) }); if (UNDO.length > 60) UNDO.shift(); }
function undo() { const u = UNDO.pop(); if (!u) { say('Nothing to undo.'); return; } W.pkg.manifest = u.manifest; W.pkg.files = u.files; W.kept = u.kept; W.manual = u.manual; S.ver++; S.open = S.open.filter((p) => W.pkg.files.has(p)); if (S.cur && !W.pkg.files.has(S.cur)) S.cur = null; render(); say('Undone.'); }
// every edit: the editor keeps the package complete (dependencies, media files; ADR 0015)
function changed(msg) { T.finalizePackage(W.pkg); S.ver++; render(); if (msg) say(msg); }
function load(name, kind, bytes) {
  openBytes(name, kind, bytes); UNDO = []; S.ver++; S.open = []; S.cur = null; S.sel = null; S.view = 'page'; S.saved = null;
  const first = DOCS().find((d) => d.kind === 'question'); if (first) { S.open = [first.path]; S.cur = first.path; }
  S.coll = DOCS().length > 50 ? { q: true, s: true, m: true } : {};
}

// ---------- package panel ----------
function statusOf(p, u) {
  if (u.missing.includes(p)) return { k: 'missing', t: 'not found' };
  const n = (u.used.get(p) || []).length;
  if (n) return { k: 'ok', t: `used by ${plural(n, 'question')}` };
  if (W.kept.has(p)) return { k: 'kept', t: 'not used · kept' };
  return { k: 'unused', t: W.added && W.added.has(p) ? 'not used yet' : 'not used' };
}
function pkgHTML() {
  const u = U(); const f = S.ffilter.toLowerCase(); const m = (s) => !f || s.toLowerCase().includes(f);
  const qs = u.D.filter((d) => d.kind === 'question' && m(d.id + ' ' + d.title)); const ss = u.D.filter((d) => d.kind === 'shared text' && m(d.title));
  const media = [...u.files, ...u.missing].filter((p) => m(p)).sort();
  const grp = (k, title, n, inner) => `<h3 class="pkgh"><button type="button" class="grpbtn" data-grp="${k}" aria-expanded="${!S.coll[k]}">${esc(title)} <span class="muted">(${n})</span></button></h3>${S.coll[k] ? '' : `<div role="listbox" class="pkglist" id="pl-${k}" aria-label="${esc(title)}" tabindex="0">${inner}</div>`}`;
  const probFor = (p) => PROBS().filter((x) => x.path === p);
  const dopt = (d) => { const pr = probFor(d.path); const e = pr.some((x) => x.sev === 'error'); return `<div role="option" id="po-${d.path.replace(/\W/g, '_')}" data-p="${esc(d.path)}" aria-selected="${S.cur === d.path}" tabindex="-1"><span>${ico(d.kind === 'question' ? 'i-q' : 'i-shared')} ${d.kind === 'question' ? `<span class="qid">${esc(d.id)}</span> ` : ''}${esc(d.title.replace(/^Bees \d · /, ''))}</span><small>${d.lang ? esc(langName(d.lang)) : '<span class="warn-t">no language</span>'}${pr.length ? ` · <span class="${e ? 'err-t' : 'warn-t'}">${plural(pr.length, 'problem')}</span>` : ''}</small></div>`; };
  const mopt = (p) => { const st = statusOf(p, u); return `<div role="option" id="po-${p.replace(/\W/g, '_')}" data-p="${esc(p)}" data-media="1" aria-selected="${S.sel === p && !S.cur}" tabindex="-1"><span>${ico('i-pic')} ${esc(base(p))}</span><small class="st-${st.k}">${esc(p.split('/').slice(0, -1).join('/'))}/ · ${esc(st.t)}</small></div>`; };
  const LIM = 60; const cut = (list, fn) => list.slice(0, LIM).map(fn).join('') + (list.length > LIM ? `<p class="help more">…and ${list.length - LIM} more. Type in Filter, or use View › Files.</p>` : '');
  return `<div class="pkgtop"><label class="sr" for="pkgfilter">Filter</label><input class="qe-input" id="pkgfilter" placeholder="Filter" value="${esc(S.ffilter)}"></div>
  <div class="pkgsum"><button type="button" class="linkbtn" id="pkginfo">${esc(W.name)}</button><small>${plural(u.D.filter((d) => d.kind === 'question').length, 'question')}, ${plural(u.D.filter((d) => d.kind === 'shared text').length, 'shared text')}, ${plural(u.files.length, 'file')}</small></div>
  ${grp('q', 'Questions', qs.length, cut(qs, dopt))}${ss.length || !W.loose ? grp('s', 'Shared texts', ss.length, cut(ss, dopt)) : ''}${grp('m', 'Pictures and media', media.length, cut(media, mopt))}`;
}

// ---------- the page ----------
function bodyHTML(d) {
  const out = [];
  const body = kid(d.x.root, 'qti-item-body') || kid(d.x.root, 'qti-stimulus-body');
  const inl = (e) => e.children.map((c) => (c.kind === 'text' ? esc(c.value) : c.kind === 'element' ? (c.name === 'img' ? picHTML(d, c) : inl(c)) : '')).join('');
  kids(d.x.root, 'qti-assessment-stimulus-ref').forEach((r) => { const sp = T.resolvePackagePath(d.path, r.attributes.href); const s = docAt(sp); out.push(`<div class="stimbox"><div class="stab">${ico('i-shared')} Shared text · <b>${esc(s ? s.title : r.attributes.title || sp)}</b></div>${s ? `<p>${esc(textOf(kid(s.x.root, 'qti-stimulus-body')).trim())}</p>` : '<p class="err-t">Not found.</p>'}</div>`); });
  (body ? kids(body) : []).forEach((e) => {
    if (e.name === 'qti-choice-interaction') out.push(`<div class="pobj"><span class="otab">Question · multiple choice</span><p><b>${esc(textOf(kid(e, 'qti-prompt')))}</b></p><ol class="choices">${kids(e, 'qti-simple-choice').map((c, i) => `<li><span class="ctl" aria-hidden="true"></span>${esc(textOf(c)) || '<i class="warn-t">(empty)</i>'}${i === 0 ? ' <span class="ok-t">Correct</span>' : ''}</li>`).join('')}</ol></div>`);
    else out.push(`<p>${inl(e)}</p>`);
  });
  return out.join('');
}
function picHTML(d, img) {
  const p = T.resolvePackagePath(d.path, img.attributes.src);
  if (!W.pkg.files.has(p)) return `<span class="pic missing"><span>${ico('i-error')} Picture not found: <code>${esc(p)}</code></span><button type="button" class="qe-btn small" data-links="${esc(p)}">Links to files…</button></span>`;
  return `<span class="pic"><svg viewBox="0 0 160 110" aria-hidden="true"><ellipse cx="80" cy="60" rx="34" ry="20"/><path d="M50 60h60M58 48v24M70 44v32M82 44v32M94 48v24"/></svg><small>${esc(img.attributes.alt || '')} · ${esc(base(p))}</small></span>`;
}
function pageHTML() {
  if (!S.cur) return `<div class="paper empty"><p class="help">Open a question from the package on the left, or choose <b>File</b> for the package's properties.</p></div>`;
  const d = docAt(S.cur); if (!d || !d.x) return '<div class="paper"><p class="err-t">This file cannot be read.</p></div>';
  return `<div class="paper"><h2>${esc(d.title)}</h2>${bodyHTML(d)}</div>`;
}
function filesHTML() {
  const u = U(); const f = S.ffilter.toLowerCase();
  let rows = [...u.D.map((d) => ({ p: d.path, kind: d.kind, name: d.kind === 'question' ? `${d.id} · ${d.title}` : d.title, st: { k: 'ok', t: '' }, n: (u.used.get(d.path) || []).length })), ...[...u.files, ...u.missing].map((p) => ({ p, kind: kindOfPath(p), name: base(p), st: statusOf(p, u), n: (u.used.get(p) || []).length }))];
  if (f) rows = rows.filter((r) => (r.p + ' ' + r.name).toLowerCase().includes(f));
  if (S.fshow === 'attention') rows = rows.filter((r) => r.st.k === 'missing' || r.st.k === 'unused' || PROBS().some((x) => x.path === r.p));
  const total = rows.length; rows = rows.slice(0, 120);
  return `<div class="sv"><div class="row"><h2 class="fh">Files in the package</h2><span class="grow"></span><label>Show <select class="qe-input" id="fshow" style="width:auto"><option value="all" ${S.fshow === 'all' ? 'selected' : ''}>All</option><option value="attention" ${S.fshow === 'attention' ? 'selected' : ''}>Needs attention</option></select></label></div>
  <table class="grid files"><caption class="sr">Files</caption><thead><tr><th scope="col">Name</th><th scope="col">Kind</th><th scope="col">Folder</th><th scope="col">Used by</th><th scope="col">Status</th></tr></thead><tbody>${rows.map((r) => `<tr><th scope="row"><button type="button" class="linkbtn" data-fopen="${esc(r.p)}">${esc(r.name)}</button></th><td>${esc(r.kind)}</td><td>${esc(r.p.split('/').slice(0, -1).join('/'))}</td><td>${r.n || '—'}</td><td class="st-${r.st.k}">${esc(r.st.k === 'ok' ? (PROBS().some((x) => x.path === r.p) ? 'problems' : 'OK') : r.st.t)}</td></tr>`).join('')}</tbody></table>${total > rows.length ? `<p class="help">Showing ${rows.length} of ${total}. Use Filter in the package panel.</p>` : ''}</div>`;
}

// ---------- metadata form (package and question) ----------
function goalsHTML(goals) { return `<ul class="rlist" id="goals">${goals.map((g, i) => `<li><span>${esc(g.label || g.guid)}<small><a href="${esc(g.uri)}" class="uri">${esc(g.uri)}</a></small></span><button type="button" class="qe-btn plain" data-delgoal="${i}" aria-label="Remove learning goal ${esc(g.label || g.guid)}">Remove</button></li>`).join('') || '<li class="muted">None.</li>'}</ul><button class="qe-btn" type="button" id="addgoal">${ico('i-plus')} Add learning goal…</button>`; }
function moreHTML(m, lang, title) {
  const others = Object.keys(m.title).filter((l) => l !== lang);
  return `<details class="adv" id="more"${S.more ? ' open' : ''}><summary>Show all properties</summary>
    <div class="pfield"><label for="m-desc">Description</label><textarea class="qe-input" id="m-desc" rows="2">${esc(m.description[lang] || '')}</textarea><span class="qn">lom general/description</span></div>
    <div class="pfield"><label for="m-author">Author</label><input class="qe-input" id="m-author" value="${esc(m.author)}"><span class="qn">lom lifeCycle/contribute (author)</span></div>
    <div class="pfield"><label for="m-copy">Copyright</label><select class="qe-input" id="m-copy"><option value="" ${!m.copyright ? 'selected' : ''}>Not said</option><option value="yes" ${m.copyright === 'yes' ? 'selected' : ''}>Yes, there are restrictions</option><option value="no" ${m.copyright === 'no' ? 'selected' : ''}>No restrictions</option></select><span class="qn">lom rights</span></div>
    <div class="pfield"><label for="m-rights">Rights</label><input class="qe-input" id="m-rights" value="${esc(m.rights[lang] || '')}" placeholder="e.g. CC BY 4.0"></div>
    <h4>In other languages</h4><p class="help">One description, with the title in each language (ADR 0041).</p>
    <ul class="rlist">${others.map((l) => `<li><span><label for="tr-${l}">${esc(langName(l))}</label></span><input class="qe-input" id="tr-${l}" data-tr="${l}" value="${esc(m.title[l])}"></li>`).join('')}</ul>
    <div class="row"><label class="sr" for="tr-new">Add a language</label><select class="qe-input" id="tr-new" style="width:auto"><option value="">Add a language…</option>${LANGS.filter(([v]) => v && v !== lang && !others.includes(v)).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>
  </details>`;
}
function keptHTML(m) { return m.other.length ? `<h3>Kept from the original</h3><p class="help">Not shown in the editor, saved as it is: ${esc(m.other.join(', '))}.</p>` : ''; }
function itemPropsHTML(d) {
  const m = readMeta(d.res.element); const lang = d.lang; const a = automatic(d); const man = W.manual[d.res.identifier] || {};
  const content = contentLang();
  const media = [...d.refs.media, ...d.refs.documents];
  return `<p class="kindl">${ico('i-q')} Question <b>${esc(d.id)}</b></p>
  <div class="pfield"><label for="i-title">Title</label><input class="qe-input" id="i-title" value="${esc(d.title)}"><span class="qn">title · lom general/title</span></div>
  <div class="pfield"><label for="i-lang">Language</label><select class="qe-input" id="i-lang">${lang === undefined ? '<option value="*" selected>Not set</option>' : ''}${LANGS.map(([v, t]) => `<option value="${v}" ${lang === v ? 'selected' : ''}>${t}</option>`).join('')}</select><span class="qn">xml:lang · lom general/language</span>
  ${lang === undefined ? `<p class="help warn-t">Read-aloud and screen readers do not know the language. ${content ? `<button type="button" class="qe-btn small" id="setlang" data-lang="${content}">Set to ${esc(langName(content))}</button> (the package's content language)` : ''}</p>` : ''}</div>
  <div class="pfield"><label for="i-kw">Keywords</label><input class="qe-input" id="i-kw" value="${esc((m.keywords[lang || ''] || []).join(', '))}" placeholder="Separate with commas"><span class="qn">lom general/keyword</span></div>
  <h3>Learning goals</h3><span class="qn">csm:labelledGUID · caseItemURI</span>${goalsHTML(m.goals)}
  ${moreHTML(m, lang || '', d.title)}
  <h3>${ico('i-lock')} Automatic</h3><p class="help">Written by the editor from the question itself; you cannot change it here.</p>
  <dl class="auto">
    <dt>Identifier</dt><dd>${esc(d.id)}</dd><dt>Format</dt><dd>QTI question (text/x-imsqti-item-xml)</dd>
    <dt>Kind of question</dt><dd>${esc((a.interactionType || []).map((t) => t.replace(/Interaction$/, '').replace(/([A-Z])/g, ' $1').toLowerCase()).join(', ') || '—')}</dd>
    <dt>Depends on time</dt><dd>${a.timeDependent ? 'Yes' : 'No'}</dd><dt>Feedback</dt><dd>${esc(a.feedbackType || 'none')}</dd>
    <dt>Has a correct answer</dt><dd>${a.solutionAvailable ? 'Yes' : 'No'}</dd><dt>Scored by</dt><dd>${a.scoringMode && a.scoringMode.includes('responseprocessing') ? 'the question’s own rules' : '—'}</dd>
  </dl><span class="qn">qtim:qtiMetadata</span>
  <details class="adv"><summary>Who made it, and other scoring</summary>
    <div class="pfield"><label for="i-vendor">Made by (organisation)</label><input class="qe-input" id="i-vendor" value="${esc(man.toolVendor || '')}"><span class="qn">qtim:toolVendor</span></div>
    <fieldset class="pset"><legend>Also scored by</legend><label><input type="checkbox" class="qe-checkbox" data-sm="human" ${(man.scoringMode || []).includes('human') ? 'checked' : ''}> A person</label><label><input type="checkbox" class="qe-checkbox" data-sm="externalmachine" ${(man.scoringMode || []).includes('externalmachine') ? 'checked' : ''}> Another program</label></fieldset>
  </details>
  <h3>Uses</h3><ul class="rlist">${media.map((p) => `<li><span>${esc(p)}<small class="st-${W.pkg.files.has(p) ? 'ok' : 'missing'}">${W.pkg.files.has(p) ? 'in the package' : 'not found'}</small></span></li>`).join('') || '<li class="muted">No files.</li>'}</ul>
  ${keptHTML(m)}`;
}
function fileProps(p) {
  const u = U(); const st = statusOf(p, u); const by = u.used.get(p) || []; const b = W.pkg.files.get(p);
  return `<p class="kindl">${ico('i-pic')} ${esc(kindOfPath(p))}</p>
  <div class="pfield"><span>Name</span><b>${esc(base(p))}</b></div><div class="pfield"><span>Folder</span><span>${esc(p.split('/').slice(0, -1).join('/'))}</span></div>
  <div class="pfield"><span>Size</span><span>${b ? kb(b.length) : '—'}</span></div><div class="pfield"><span>Status</span><span class="st-${st.k}">${esc(st.t)}</span></div>
  <h3>Used by</h3><ul class="rlist">${by.map((d) => `<li><button type="button" class="linkbtn" data-go="${esc(d.path)}">${esc(d.id)} · ${esc(d.title)}</button></li>`).join('') || '<li class="muted">Nothing.</li>'}</ul>
  <div class="row">${b ? `<button class="qe-btn" type="button" id="f-ren">Rename or move… (F2)</button>` : ''}<button class="qe-btn" type="button" id="f-links">Links to files…</button></div>`;
}
function propsHTML() {
  const od = $('#more'); if (od) S.more = od.open;
  if (S.cur) { const d = docAt(S.cur); return d && d.kind === 'question' ? itemPropsHTML(d) : d ? `<p class="kindl">${ico('i-shared')} Shared text</p><p>${esc(d.title)}</p><p class="help">Shared texts: step 9.</p>` : ''; }
  if (S.sel) return fileProps(S.sel);
  return '<p class="help">Choose a question or a file. The package itself: <b>File › Info</b>.</p>';
}

// ---------- File (backstage) ----------
const contentLang = () => (readMeta(W.pkg.manifest.root).languages[0] || '');
function bsHTML() {
  const nav = [['info', 'Info'], ['open', 'Open'], ['save', 'Save as'], ['check', 'Check package']];
  return `<div class="bsw" role="dialog" aria-modal="true" aria-labelledby="bs-h"><nav class="bsnav" aria-label="File"><button type="button" class="bsback" id="bsback">${ico('i-back')} Back</button>${nav.map(([k, t]) => `<button type="button" data-bs="${k}" ${S.bs === k ? 'aria-current="page"' : ''}>${t}</button>`).join('')}</nav><section class="bsmain">${S.bs === 'open' ? bsOpen() : S.bs === 'save' ? bsSave() : S.bs === 'check' ? bsCheck() : bsInfo()}</section></div>`;
}
function bsInfo() {
  const u = U(); const pr = PROBS(); const e = pr.filter((p) => p.sev === 'error').length; const w = pr.length - e; const m = readMeta(W.pkg.manifest.root); const lang = m.languages[0] || '';
  const unused = u.unused.filter((p) => !W.kept.has(p));
  const tiles = [];
  if (W.loose) tiles.push(`<div class="tile"><h3>A single question</h3><p>This file is one question, not a package. Save it as a package to keep pictures, shared texts and properties together.</p><button class="qe-btn" type="button" data-bs="save">Save as package…</button></div>`);
  if (W.from === '3.0.0') tiles.push(`<div class="tile"><h3>Compatibility mode</h3><p>This package was made for QTI 3.0.0. It opens as it is; when you save, it is written as QTI 3.0.1.</p><button class="qe-btn" type="button" id="showreport">Show what changes</button></div>`);
  tiles.push(`<div class="tile"><h3>Check package</h3><p>${!pr.length ? `${ico('i-ok')} No problems.` : `${e ? `<span class="err-t">${plural(e, 'error')}</span>` : ''}${e && w ? ', ' : ''}${w ? `<span class="warn-t">${plural(w, 'warning')}</span>` : ''}.`} Saving checks every file first.</p><button class="qe-btn" type="button" data-bs="check">Check package</button></div>`);
  tiles.push(`<div class="tile"><h3>Links to files</h3><p>${u.missing.length ? `<span class="err-t">${plural(u.missing.length, 'file')} not found</span>` : 'Every picture is found'}${unused.length ? `, <span class="warn-t">${plural(unused.length, 'file')} not used</span>` : ''}.</p><button class="qe-btn" type="button" id="bslinks">Edit links to files…</button></div>`);
  return `<h2 id="bs-h">Info</h2><p class="bsname">${esc(W.name)}</p><div class="bsinfo"><div class="tiles">${tiles.join('')}</div>
  <div class="bsprops"><h3>Properties</h3>
    <div class="pfield"><label for="pk-title">Title</label><input class="qe-input" id="pk-title" value="${esc(m.title[lang] || Object.values(m.title)[0] || '')}"><span class="qn">lom general/title</span></div>
    <div class="pfield"><label for="pk-lang">Content language</label><select class="qe-input" id="pk-lang">${lang ? '' : '<option value="" selected>Not set</option>'}${LANGS.filter(([v]) => v).map(([v, t]) => `<option value="${v}" ${lang === v ? 'selected' : ''}>${t}</option>`).join('')}</select><span class="qn">lom general/language (manifest)</span><span class="help">New questions get this language (ADR 0038).</span></div>
    <div class="pfield"><label for="pk-kw">Keywords</label><input class="qe-input" id="pk-kw" value="${esc((m.keywords[lang] || []).join(', '))}" placeholder="Separate with commas"></div>
    <div class="pfield"><label for="pk-author">Author</label><input class="qe-input" id="pk-author" value="${esc(m.author)}"></div>
    <h4>Learning goals</h4>${goalsHTML(m.goals)}
    <h4>${ico('i-lock')} Automatic</h4><dl class="auto"><dt>Identifier</dt><dd>${esc(W.pkg.manifest.root.attributes.identifier)}</dd><dt>Kind</dt><dd>QTI package</dd><dt>Saved as</dt><dd>QTI 3.0.1${W.from === '3.0.0' ? ' (now 3.0.0)' : ''}</dd><dt>Contents</dt><dd>${plural(u.D.length, 'document')}, ${plural(u.files.length, 'file')}</dd></dl>
    ${keptHTML(m)}</div></div>`;
}
function bsOpen() { return `<h2 id="bs-h">Open</h2><p class="help">A package (.zip, QTI 3.0.0 or 3.0.1) or a single question (.xml). In the prototype: example files.</p><ul class="openlist">${DEMO_FILES.map((f, i) => `<li><button type="button" class="qe-btn" data-openf="${i}">${esc(f.name)}</button> <span class="muted">${esc(f.note)}</span></li>`).join('')}</ul>`; }
function bsSave() {
  const nm = W.name.replace(/\.(zip|xml)$/, '');
  return `<h2 id="bs-h">Save as</h2><div class="pfield"><label for="sv-name">File name</label><input class="qe-input" id="sv-name" value="${esc(nm)}"></div>
  <div class="pfield"><label for="sv-type">Save as type</label><select class="qe-input" id="sv-type"><option value="zip">QTI package (.zip)</option>${W.loose ? '<option value="xml">Single question (.xml)</option>' : ''}</select></div>
  <p class="help">Before saving, every file is checked: the XML against the QTI schema and the editor's rules.${W.from === '3.0.0' ? ' The package is written as QTI 3.0.1.' : ''}</p>
  <button class="qe-btn qe-btn-default" type="button" id="sv-go">Save</button>${S.saved ? `<p class="saved" id="saved">${ico('i-ok')} Saved <b>${esc(S.saved.name)}</b> (${plural(S.saved.count, 'file')}${S.saved.errors ? `, <span class="err-t">with ${plural(S.saved.errors, 'error')}</span>` : ''}). <a href="${S.saved.url}" download="${esc(S.saved.name)}">Download ${esc(S.saved.name)}</a></p>` : ''}`;
}
function probLine(p) {
  const d = docAt(p.path); const who = d ? (d.kind === 'question' ? d.id : d.title) : p.path;
  return `<li class="chk-i sev-${p.sev === 'error' ? 'e' : 'w'}"><button type="button" class="chk-go" data-goprob="${esc(p.path)}"><span class="sevl">${ico(p.sev === 'error' ? 'i-error' : 'i-warn')} ${p.sev === 'error' ? 'Error' : 'Warning'}</span> <span><b>${esc(who)}</b> ${esc(p.text)}</span> <span class="qn-always">${esc(p.rule)}</span></button>${fixFor(p)}</li>`;
}
function bsCheck() {
  const pr = PROBS(); const unused = U().unused.filter((p) => !W.kept.has(p));
  return `<h2 id="bs-h">Check package</h2><p class="help">Every file, with the package as context (the app's rule catalog). On saving, the XML is also checked against the QTI schema.</p>
  <ul class="qe-problems bslist">${pr.map(probLine).join('') || `<li class="muted">${ico('i-ok')} No problems.</li>`}</ul>
  ${unused.length ? `<h3>Not used</h3><p class="help">Not a problem for QTI, but nobody needs them: ${esc(unused.join(', '))}. <button type="button" class="linkbtn" id="bslinks">Links to files…</button></p>` : ''}`;
}
function fixFor(p) {
  const d = docAt(p.path);
  if (p.rule === 'PKG-04' && p.key && p.key.endsWith('title-mismatch') && d) return `<div class="row"><button class="qe-btn small" type="button" data-fix="title|${esc(d.path)}">Use the question's title “${esc(d.title)}”</button></div>`;
  if (p.rule === 'AUTH-16' && d && contentLang()) return `<div class="row"><button class="qe-btn small" type="button" data-fix="lang|${esc(d.path)}">Set language: ${esc(langName(contentLang()))}</button></div>`;
  if (p.rule === 'PKG-01' && /refers to|not in the package/.test(p.text)) return `<div class="row"><button class="qe-btn small" type="button" data-fix="links|">Links to files…</button></div>`;
  return '';
}

// ---------- dialogs ----------
let dlgBack = null;
function openDialog(html) { dlgBack = document.activeElement; const sc = $('#scrim'); sc.innerHTML = html; sc.hidden = false; const d = $('[role="dialog"]', sc); d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialog(); } if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type === 'text') { e.preventDefault(); $('#dlg-ok') && $('#dlg-ok').click(); } if (e.key === 'Tab') { const f = $$('button, input, select, textarea, a[href]', d).filter((x) => !x.disabled && x.offsetParent); const k = f.indexOf(document.activeElement); if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && k === f.length - 1) { e.preventDefault(); f[0].focus(); } } }); return d; }
function closeDialog(target) { const sc = $('#scrim'); sc.hidden = true; sc.innerHTML = ''; const t = target || dlgBack; if (t && t !== document.body && document.body.contains(t)) t.focus(); else { const f = $('#bs:not([hidden]) [aria-current]') || $('#pkgfilter'); f && f.focus(); } }
const dlg = (title, body, w = 520, ok = 'OK', cancel = 'Cancel') => `<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:${w}px"><div class="qe-dialog-title" id="dlg-t">${title}</div><div class="qe-dialog-body">${body}</div><div class="qe-dialog-buttons">${ok ? `<button class="qe-btn qe-btn-default" type="button" id="dlg-ok">${ok}</button>` : ''}<button class="qe-btn" type="button" id="dlg-cancel">${cancel}</button></div></div>`;
function qtimDiff(d) {
  const meta = kid(d.res.element, 'metadata', CP); const q = meta && kid(meta, 'qtiMetadata', QTIM); if (!q) return [];
  const old = T.readQtiMetadata(q); const now = automatic(d); const out = [];
  if (old.timeDependent !== undefined && old.timeDependent !== now.timeDependent) out.push('depends on time');
  if (old.interactionType && old.interactionType.length && JSON.stringify(old.interactionType) !== JSON.stringify(now.interactionType)) out.push('kind of question');
  if (old.toolName && old.toolName !== now.toolName) out.push(`made with “${old.toolName}”`);
  return out;
}
function reportDialog() {
  const r = W.report; const u = U(); const D = u.D;
  const upd = r.upgrade.filter((m) => m.code !== 'cp.variant-dropped').map(cpText);
  const drop = r.upgrade.filter((m) => m.code === 'cp.variant-dropped').map(cpText);
  const kept = D.map((d) => { const o = readMeta(d.res.element).other; return o.length ? `${d.id}: ${o.join(', ')}` : ''; }).filter(Boolean);
  const regen = D.filter((d) => d.kind === 'question').map((d) => { const x = qtimDiff(d); return x.length ? `${d.id}: the stored description says otherwise (${x.join(', ')}). It is written again from the question when you save.` : ''; }).filter(Boolean);
  const pr = PROBS(); const e = pr.filter((p) => p.sev === 'error').length;
  const li = (l) => l.map((x) => `<li>${esc(x)}</li>`).join('');
  openDialog(dlg(`Opened “${esc(W.name)}”`, `<p class="help" style="margin:0">${plural(D.filter((d) => d.kind === 'question').length, 'question')}, ${plural(D.filter((d) => d.kind === 'shared text').length, 'shared text')} and ${plural(u.files.length, 'other file')}. Made for QTI ${esc(W.from)}: the editor shows it in compatibility mode and changes nothing until you save.</p>
    <h3>Updated when you save</h3><ul class="rep" id="rep-upd">${li(upd)}${li(regen)}</ul>
    ${drop.length ? `<h3>Left out when you save</h3><ul class="rep" id="rep-drop">${li(drop)}</ul>` : ''}
    <h3>Kept as it is, not shown in the editor</h3><ul class="rep" id="rep-kept">${li(kept) || '<li>Nothing.</li>'}</ul>
    <h3>Problems</h3><p id="rep-probs">${pr.length ? `${e ? `<span class="err-t">${plural(e, 'error')}</span>, ` : ''}${plural(pr.length - e, 'warning')} — in the Problems list below the page. Nothing was refused: the package opened.` : 'None.'}</p>`, 640, null, 'Close'));
  $('#dlg-cancel').onclick = () => closeDialog(); $('#dlg-cancel').focus();
}
function linksDialog(focusPath) {
  const u = U();
  const rows = [...u.files.filter((p) => kindOfPath(p) !== 'file' || true), ...u.missing].sort();
  const rowHTML = (p) => { const st = statusOf(p, u); const by = (u.used.get(p) || []).map((d) => d.id).join(', ');
    const act = st.k === 'missing' ? `<button class="qe-btn small" type="button" data-pt="${esc(p)}">Point to another file…</button><button class="qe-btn small" type="button" data-addf="${esc(p)}">Add the file…</button>`
      : st.k === 'unused' ? `<button class="qe-btn small" type="button" data-rm="${esc(p)}">Remove from package</button><button class="qe-btn small" type="button" data-keep="${esc(p)}">Keep</button>`
      : `<button class="qe-btn small" type="button" data-ren="${esc(p)}">Rename or move…</button>`;
    const why = st.k === 'unused' && afaOf(p) ? `<small>Was an alternative version of ${esc(afaOf(p))} (AfA), which QTI 3.0.1 cannot hold.</small>` : '';
    return `<tr data-row="${esc(p)}" class="st-row-${st.k}"><th scope="row">${esc(p)}${why}</th><td>${esc(by || '—')}</td><td class="st-${st.k}">${esc(st.k === 'ok' ? 'OK' : st.k === 'missing' ? 'Not found' : st.k === 'kept' ? 'Not used · kept' : 'Not used')}</td><td class="acts">${act}</td></tr>`; };
  openDialog(dlg('Links to files', `<p class="help" style="margin:0">Every picture, sound and other file the questions point to, as Word's <i>Edit Links to Files</i>. Renaming or moving a file changes the links in every question that uses it.</p>
    <table class="grid links"><thead><tr><th scope="col">File</th><th scope="col">Used by</th><th scope="col">Status</th><th scope="col"><span class="sr">Actions</span></th></tr></thead><tbody>${rows.map(rowHTML).join('')}</tbody></table>`, 820, null, 'Close'));
  const sc = $('#scrim');
  $('#dlg-cancel').onclick = () => closeDialog();
  $$('[data-ren]', sc).forEach((b) => b.onclick = () => renameDialog(b.dataset.ren, true));
  $$('[data-pt]', sc).forEach((b) => b.onclick = () => pointDialog(b.dataset.pt));
  $$('[data-addf]', sc).forEach((b) => b.onclick = () => { const p = b.dataset.addf; snap(); addMedia(p, PNG(p)); closeDialog(); changed(`${p} is added to the package (in the prototype: as if you picked it on your computer).`); linksDialog(p); });
  $$('[data-rm]', sc).forEach((b) => b.onclick = () => { const p = b.dataset.rm; snap(); removeFile(p); closeDialog(); changed(`${p} is removed from the package.`); linksDialog(); });
  $$('[data-keep]', sc).forEach((b) => b.onclick = () => { const p = b.dataset.keep; snap(); W.kept.add(p); closeDialog(); changed(`${p} stays in the package, though no question uses it.`); linksDialog(p); });
  const f = (focusPath && $(`[data-row="${CSS.escape(focusPath)}"] button`, sc)) || $('.acts button', sc) || $('#dlg-cancel'); f.focus();
}
function afaOf(p) { const r = resources().find((x) => kids(x.element, 'file').some((f) => f.attributes.href === p)); if (!r) return null; const v = resources().find((x) => x.variants.some((vv) => vv.attributes.identifierref === r.identifier)); return v ? (docAt(v.href) || {}).id || v.identifier : (W.report && W.report.upgrade.some((m) => m.code === 'cp.variant-dropped') && /q2-spoken/.test(p) ? 'q2' : null); }
function renameDialog(p, back) {
  const by = U().used.get(p) || []; const dir = p.split('/').slice(0, -1).join('/'); const dirs = [...new Set(['images', 'media', 'files', dir])];
  openDialog(dlg(`Rename or move ${esc(base(p))}`, `<label class="qe-field"><span>Name</span><input class="qe-input" id="rn-name" type="text" value="${esc(base(p))}"></label>
    <label class="qe-field"><span>Folder</span><select class="qe-input" id="rn-dir">${dirs.map((x) => `<option ${x === dir ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
    <p class="help" id="rn-note">${by.length ? `${plural(by.length, 'question')} use it: ${esc(by.map((d) => d.id).join(', '))}. Their links change with it.` : 'No question uses it.'}</p><p class="err" id="rn-err" aria-live="polite"></p>`, 480, 'Rename'));
  const nm = $('#rn-name'); nm.focus(); const dot = nm.value.lastIndexOf('.'); nm.setSelectionRange(0, dot > 0 ? dot : nm.value.length);
  $('#dlg-cancel').onclick = () => { closeDialog(); if (back) linksDialog(p); };
  $('#dlg-ok').onclick = () => {
    const name = $('#rn-name').value.trim(); const to = `${$('#rn-dir').value}/${name}`;
    if (!name || /[\\/:*?"<>|]/.test(name)) { $('#rn-err').textContent = 'Use a name without / \\ : * ? " < > |.'; nm.focus(); return; }
    if (to !== p && [...W.pkg.files.keys()].some((x) => x !== p && x.toLowerCase() === to.toLowerCase())) { $('#rn-err').textContent = `There is already a file ${to} (names differ only in capitals inside a zip).`; nm.focus(); return; }
    snap(); renameFile(p, to); if (S.sel === p) S.sel = to; closeDialog(); changed(`${p} is now ${to}; ${plural(by.length, 'question')} follow${by.length === 1 ? 's' : ''}: ${by.map((d) => d.id).join(', ') || 'none'}.`);
    if (back) linksDialog(to); else { const o = $(`[data-p="${CSS.escape(to)}"]`); o && o.focus(); }
  };
}
function pointDialog(p) {
  const files = U().files.filter((x) => kindOfPath(x) === kindOfPath(p)); const same = files.filter((x) => x.toLowerCase() === p.toLowerCase());
  const list = [...same, ...files.filter((x) => !same.includes(x))];
  openDialog(dlg(`Point ${esc(base(p))} to another file`, `<p class="help" style="margin:0">${esc(plural((U().used.get(p) || []).length, 'question'))} look for <code>${esc(p)}</code>, which is not in the package.</p><fieldset class="pset"><legend>Files in the package</legend>${list.map((x, i) => `<label><input type="radio" name="pt" value="${esc(x)}" ${i === 0 ? 'checked' : ''}> ${esc(x)}${same.includes(x) ? ' <span class="muted">· same name, other capitals</span>' : ''}</label>`).join('')}</fieldset>`, 520, 'Point to it'));
  $('#dlg-cancel').onclick = () => { closeDialog(); linksDialog(p); };
  $('#dlg-ok').onclick = () => { const to = $('input[name="pt"]:checked').value; snap(); repoint(p, to); closeDialog(); changed(`The questions that looked for ${p} now use ${to}.`); linksDialog(to); };
  const r = $('input[name="pt"]:checked'); r && r.focus();
}
function addFilesDialog() {
  const pick = [['hive.jpg', 'images'], ['waggle-dance.mp4', 'media'], ['formula-sheet.pdf', 'files']];
  openDialog(dlg('Add files to the package', `<p class="help" style="margin:0">In the prototype: files “on your computer”. They are in the package straight away and marked <i>not used yet</i> until a question uses them.</p><fieldset class="pset"><legend>Files</legend>${pick.map(([n, d], i) => `<label><input type="checkbox" class="qe-checkbox" data-pick="${d}/${n}" ${i === 0 ? 'checked' : ''}> ${n} <span class="muted">→ ${d}/</span></label>`).join('')}</fieldset>`, 480, 'Add'));
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { const ps = $$('[data-pick]').filter((c) => c.checked).map((c) => c.dataset.pick).filter((p) => !W.pkg.files.has(p)); if (!ps.length) { closeDialog(); return; } snap(); ps.forEach((p) => { addMedia(p, PNG(p)); (W.added = W.added || new Set()).add(p); }); S.sel = ps[0]; S.cur = null; closeDialog(); changed(`${plural(ps.length, 'file')} added: ${ps.join(', ')}. Not used yet.`); const o = $(`[data-p="${CSS.escape(ps[0])}"]`); o && o.focus(); };
  $('[data-pick]').focus();
}
function insertPicDialog() {
  const d = S.cur && docAt(S.cur); if (!d || d.kind !== 'question') { say('Open a question first.'); return; }
  const pics = U().files.filter((p) => kindOfPath(p) === 'picture');
  openDialog(dlg(`Insert a picture in ${esc(d.id)}`, `<fieldset class="pset"><legend>Pictures in the package</legend>${pics.map((p, i) => `<label><input type="radio" name="ip" value="${esc(p)}" ${i === 0 ? 'checked' : ''}> ${esc(p)} <span class="muted">· ${esc(statusOf(p, U()).t)}</span></label>`).join('')}</fieldset><label class="qe-field"><span>Description for students who cannot see it</span><input class="qe-input" id="ip-alt" type="text"></label>`, 520, 'Insert'));
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { const p = $('input[name="ip"]:checked').value; const alt = $('#ip-alt').value.trim(); if (!alt) { $('#ip-alt').focus(); say('Write a description first.'); return; } snap(); const body = kid(d.x.root, 'qti-item-body'); const i = body.children.findIndex((c) => c.kind === 'element' && c.name === 'qti-choice-interaction'); body.children.splice(i < 0 ? body.children.length : i, 0, el('p', ASI, null, {}, [el('img', ASI, null, { src: relPath(d.path, p), alt, width: '160', height: '110' })]), tx('\n    ')); writeDoc(d.path, d.x); closeDialog(); changed(`${base(p)} is in ${d.id} now; it is used.`); };
  $('input[name="ip"]:checked') ? $('input[name="ip"]:checked').focus() : $('#ip-alt').focus();
}
function goalDialog(target) {
  openDialog(dlg('Add a learning goal', `<p class="help" style="margin:0">A goal from a curriculum framework (CASE). Paste its address; the identifier is taken from it.</p>
    <label class="qe-field"><span>Goal</span><input class="qe-input" id="g-label" type="text" placeholder="e.g. Explains how bees pollinate flowers"></label>
    <label class="qe-field"><span>CASE address (URI)</span><input class="qe-input" id="g-uri" type="text" placeholder="https://…/uri/…"></label>
    <label class="qe-field"><span>Identifier (GUID)</span><input class="qe-input" id="g-guid" type="text"></label><p class="err" id="g-err" aria-live="polite"></p>`, 520, 'Add'));
  $('#g-uri').oninput = () => { const m = $('#g-uri').value.trim().match(/([0-9a-fA-F-]{8,})\/?$/); if (m && !$('#g-guid').dataset.touched) $('#g-guid').value = m[1]; };
  $('#g-guid').oninput = () => { $('#g-guid').dataset.touched = '1'; };
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { const g = { label: $('#g-label').value.trim(), uri: $('#g-uri').value.trim(), guid: $('#g-guid').value.trim() }; if (!g.guid) { $('#g-err').textContent = 'The goal needs an identifier (GUID).'; $('#g-guid').focus(); return; } if (g.uri && !/^https?:\/\//.test(g.uri)) { $('#g-err').textContent = 'The CASE address starts with https://.'; $('#g-uri').focus(); return; } snap(); setGoals(target, [...readMeta(target).goals, g]); closeDialog($('#addgoal')); changed(`Learning goal added: ${g.label || g.guid}.`); const b = $('#addgoal'); b && b.focus(); };
  $('#g-label').focus();
}
// Save as: the check first, like Word's Compatibility Checker
function saveFlow() {
  const name = ($('#sv-name') ? $('#sv-name').value.trim() : '') || W.name.replace(/\.(zip|xml)$/, ''); const type = $('#sv-type') ? $('#sv-type').value : 'zip';
  if (type === 'xml') { say('Saved as a single question (.xml).'); return; }
  const pr = PROBS(); const e = pr.filter((p) => p.sev === 'error'); const w = pr.filter((p) => p.sev !== 'error');
  if (!pr.length) { doSave(name, 0); return; }
  openDialog(dlg(e.length ? `${plural(e.length, 'error')} in the package` : 'Before you save', `<p class="help" style="margin:0">${e.length ? 'Other programs may refuse a package with errors. Fix them first, or save anyway and fix them later.' : 'Only warnings: the package works, but is not finished.'}</p><ul class="qe-problems bslist">${[...e, ...w].map(probLine).join('')}</ul>`, 640, e.length ? 'Fix it first' : 'Save', e.length ? 'Save anyway' : 'Cancel'));
  if (e.length) {
    $('#dlg-ok').onclick = () => { S.p5choice = 'fix'; closeDialog(); closeBs(); S.view = 'page'; S.cur = e[0].path; if (!S.open.includes(S.cur)) S.open.push(S.cur); render(); const b = $('#problems [data-fix]') || $('#problems button'); b && b.focus(); say(`Fix ${plural(e.length, 'error')} first; the Problems list shows ${e.length === 1 ? 'it' : 'them'}, with a button where there is a fix.`); };
    $('#dlg-cancel').onclick = () => { S.p5choice = 'anyway'; closeDialog(); doSave(name, e.length); };
  } else { $('#dlg-ok').onclick = () => { closeDialog(); doSave(name, 0); }; $('#dlg-cancel').onclick = () => closeDialog(); }
  $$('#scrim [data-fix]').forEach((b) => b.onclick = () => { closeDialog(); runFix(b.dataset.fix); });
  $('#dlg-ok').focus();
}
function doSave(name, errors) {
  const r = exportZip(); const file = `${name}.zip`;
  if (S.saved && S.saved.url) URL.revokeObjectURL(S.saved.url);
  S.saved = { name: file, count: r.files.size, errors, url: URL.createObjectURL(new Blob([r.zip], { type: 'application/zip' })) };
  S.lastZip = r.zip; S.lastFiles = r.files;
  W.pkg.manifest = T.upgradeManifest(W.pkg.manifest).document; W.from = null; W.loose = false; W.name = file; S.ver++;
  S.bs = 'save'; render(); const s = $('#saved'); s && s.setAttribute('tabindex', '-1'); s && s.focus();
  say(`Saved ${file}: ${plural(r.files.size, 'file')}, QTI 3.0.1${errors ? `, with ${plural(errors, 'error')}` : ''}.`);
}
function runFix(spec) {
  const [a, path] = spec.split('|'); const d = path && docAt(path);
  if (a === 'links') { linksDialog(); return; }
  snap();
  if (a === 'title') { setTitleStrings(d.res.element, { ...readMeta(d.res.element).title, [d.lang || '']: d.title }); changed(`The description of ${d.id} now has the question's title.`); }
  if (a === 'lang') { const l = contentLang(); setItemAttr(d, 'xml:lang', l); setLanguages(d.res.element, [l]); changed(`${d.id}: language ${langName(l)}.`); }
  const n = $('#problems [data-fix]') || $('#problems button') || $('#pbody input'); n && n.focus();
}

// ---------- render & bind ----------
function renderPath() {
  const d = S.done;
  d.p1 = d.p1 || S.readReport;
  d.p2 = d.p2 || (W && W.pkg.files.has('images/honeybee.png') && (U().used.get('images/honeybee.png') || []).length === 3);
  d.p3 = d.p3 || (W && W.name.startsWith('Bees') && !U().missing.length && !U().unused.filter((p) => !W.kept.has(p)).length && S.p3seen);
  d.p4 = d.p4 || (W && (() => { const q = docAt('items/q8.xml'); if (!q) return false; const m = readMeta(q.res.element); return q.lang && m.goals.some((g) => g.uri) && q.title !== 'Bees 8 · Stings'; })());
  d.p5 = d.p5 || (S.saved && S.saved.name.startsWith('Bees') && S.p5choice);
  d.p6 = d.p6 || (S.saved && S.saved.name.startsWith('Photosynthesis') && S.lastFiles && S.lastFiles.has('imsmanifest.xml'));
  $$('#path li').forEach((li) => li.classList.toggle('done', !!d[li.dataset.s]));
}
function render() {
  const a = document.activeElement; const fid = a && a.id; const fp = a && a.dataset && a.dataset.p;
  $('#docname').textContent = W.name; $('#compat').textContent = W.from === '3.0.0' ? '[Compatibility Mode]' : W.loose ? '[Single question]' : '';
  $('#tabs').innerHTML = `<div class="qe-doctab-wrap">${S.open.map((p) => { const d = docAt(p); return d ? `<button type="button" class="qe-doctab" role="tab" aria-selected="${p === S.cur}" tabindex="${p === S.cur ? 0 : -1}" data-tab="${esc(p)}">${esc(d.kind === 'question' ? `${d.id} · ${d.title.replace(/^Bees \d · /, '')}` : d.title)}</button>` : ''; }).join('')}</div>`;
  $('#desk').innerHTML = S.view === 'files' ? filesHTML() : S.view === 'manifest' ? `<div class="sv"><p class="help">The package structure (imsmanifest.xml), as it is saved: QTI 3.0.1, with the generated descriptions. You do not need it to work with the package.</p><pre class="xmlv" tabindex="0" aria-label="imsmanifest.xml">${esc(T.writeManifest(W.pkg.manifest, { pretty: true }).xml)}</pre></div>` : pageHTML();
  $('#pkgbody').innerHTML = pkgHTML();
  $('#pbody').innerHTML = propsHTML();
  const pr = PROBS();
  $('#problems').innerHTML = pr.map(probLine).join('') || `<li class="muted" style="padding:6px 12px">${ico('i-ok')} No problems in the package.</li>`;
  $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === S.view)));
  const e = pr.filter((p) => p.sev === 'error').length, w = pr.length - e;
  $('#sb-probs').innerHTML = !pr.length ? `<span class="ok-t">${ico('i-ok')} Package OK</span>` : `${e ? `<span class="err-t">${ico('i-error')} ${plural(e, 'error')}</span>` : ''} ${w ? `<span class="warn-t">${ico('i-warn')} ${plural(w, 'warning')}</span>` : ''}`;
  const bs = $('#bs'); bs.hidden = !S.bs; bs.innerHTML = S.bs ? bsHTML() : '';
  renderPath(); bind();
  if (document.activeElement === document.body) { const n = (fid && document.getElementById(fid)) || (fp && $(`[data-p="${CSS.escape(fp)}"]`)); n && n.focus(); }
}
function openBs(k = 'info') { S.bsBack = document.activeElement; S.bs = k; render(); const f = $('#bs [aria-current]'); f && f.focus(); }
function closeBs() { S.bs = null; render(); const t = S.bsBack; (t && document.body.contains(t) ? t : $('#filebtn')).focus(); }
function bind() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  $$('[data-tab]').forEach((t) => { t.onclick = () => { S.cur = t.dataset.tab; S.view = 'page'; render(); }; });
  // package panel
  bindPkg(); bindDesk(); bindProps(); bindBs();
  $$('#problems [data-fix]').forEach((b) => b.onclick = () => runFix(b.dataset.fix));
  $$('#problems [data-goprob]').forEach((b) => b.onclick = () => openPath(b.dataset.goprob));
}
function openPath(p) { const d = docAt(p); if (d) { if (!S.open.includes(p)) S.open.push(p); S.cur = p; S.sel = null; } else { S.cur = null; S.sel = p; } S.view = 'page'; render(); }
function bindPkg() {
  $$('[data-grp]').forEach((b) => b.onclick = () => { S.coll[b.dataset.grp] = !S.coll[b.dataset.grp]; render(); $(`[data-grp="${b.dataset.grp}"]`).focus(); });
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  on('pkginfo', 'onclick', () => openBs('info'));
  on('pkgfilter', 'oninput', (e) => { S.ffilter = e.target.value; $('#pkgbody').innerHTML = pkgHTML(); bindPkg(); if (S.view === 'files') { $('#desk').innerHTML = filesHTML(); bindDesk(); } const f = $('#pkgfilter'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); });
  $$('#pkgbody [role="listbox"]').forEach((lb) => {
    const opts = $$('[role="option"]', lb); let k = Math.max(0, opts.findIndex((o) => o.getAttribute('aria-selected') === 'true'));
    const setActive = (j) => { k = j; opts.forEach((o, i) => o.classList.toggle('active', i === j)); if (opts[j]) { lb.setAttribute('aria-activedescendant', opts[j].id); opts[j].scrollIntoView({ block: 'nearest' }); } };
    lb.onfocus = () => setActive(k);
    lb.onkeydown = (e) => {
      const o = opts[k]; if (!o) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(0, Math.min(opts.length - 1, k + (e.key === 'ArrowDown' ? 1 : -1)))); }
      else if (e.key === 'Enter') { e.preventDefault(); const id = lb.id; openPath(o.dataset.p); $('#' + id) && $('#' + id).focus(); }
      else if (e.key === 'F2' && o.dataset.media && W.pkg.files.has(o.dataset.p)) { e.preventDefault(); renameDialog(o.dataset.p); }
      else if (e.key === 'Delete' && o.dataset.media) { e.preventDefault(); const p = o.dataset.p; const n = (U().used.get(p) || []).length; if (n) { say(`${base(p)} is used by ${plural(n, 'question')}; remove it from ${n === 1 ? 'that question' : 'those questions'} first.`); return; } snap(); removeFile(p); S.sel = null; changed(`${p} is removed from the package.`); }
    };
    opts.forEach((o, i) => { o.onclick = () => { setActive(i); openPath(o.dataset.p); }; });
  });
}
function bindDesk() {
  $$('[data-links]').forEach((b) => b.onclick = () => linksDialog(b.dataset.links));
  $$('[data-fopen]').forEach((b) => b.onclick = () => openPath(b.dataset.fopen));
  const fs = $('#fshow'); if (fs) fs.onchange = (e) => { S.fshow = e.target.value; render(); $('#fshow').focus(); };
}
function metaBind(target, lang, apply) {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  on('m-desc', 'onchange', (e) => { snap(); setDescription(target, { ...readMeta(target).description, [lang]: e.target.value.trim() }); changed('Description saved.'); $('#m-desc').focus(); });
  on('m-author', 'onchange', (e) => { snap(); setAuthor(target, e.target.value.trim()); changed('Author saved.'); $('#m-author').focus(); });
  on('m-copy', 'onchange', (e) => { snap(); setRights(target, e.target.value, readMeta(target).rights); changed('Copyright saved.'); $('#m-copy').focus(); });
  on('m-rights', 'onchange', (e) => { snap(); const m = readMeta(target); setRights(target, m.copyright, { ...m.rights, [lang]: e.target.value.trim() }); changed('Rights saved.'); $('#m-rights').focus(); });
  $$('[data-tr]').forEach((i) => i.onchange = () => { snap(); setTitleStrings(target, { ...readMeta(target).title, [i.dataset.tr]: i.value.trim() }); changed(`Title in ${langName(i.dataset.tr)} saved.`); $('#tr-' + i.dataset.tr) && $('#tr-' + i.dataset.tr).focus(); });
  on('tr-new', 'onchange', (e) => { const l = e.target.value; if (!l) return; S.more = true; snap(); const m = readMeta(target); setTitleStrings(target, { ...m.title, [l]: m.title[lang] || '' }); changed(`Add the title in ${langName(l)}.`); const f = $('#tr-' + l); f && (f.value = '', f.focus()); });
  on('addgoal', 'onclick', () => goalDialog(target));
  $$('[data-delgoal]').forEach((b) => b.onclick = () => { snap(); const g = readMeta(target).goals; g.splice(+b.dataset.delgoal, 1); setGoals(target, g); changed('Learning goal removed.'); $('#addgoal').focus(); });
  const det = $('#more'); if (det) det.ontoggle = () => { S.more = det.open; };
}
function bindProps() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  on('f-ren', 'onclick', () => renameDialog(S.sel)); on('f-links', 'onclick', () => linksDialog(S.sel));
  $$('#pbody [data-go]').forEach((b) => b.onclick = () => openPath(b.dataset.go));
  const d = S.cur && docAt(S.cur); if (!d || d.kind !== 'question') return;
  const t = d.res.element;
  on('i-title', 'onchange', (e) => { const v = e.target.value.trim(); if (!v) { e.target.value = d.title; return; } snap(); const m = readMeta(t); setItemAttr(d, 'title', v); setTitleStrings(t, { ...m.title, [d.lang || '']: v }); changed(`Title: ${v} (also in the description, PKG-04).`); $('#i-title').focus(); });
  const setL = (l) => { snap(); const m = readMeta(t); const old = d.lang || ''; setItemAttr(d, 'xml:lang', l); const ti = { ...m.title }; if (old !== l && ti[old] !== undefined) { ti[l] = ti[old]; delete ti[old]; } if (!Object.keys(ti).length) ti[l] = d.title; setTitleStrings(t, ti); setLanguages(t, l ? [l, ...m.languages.filter((x) => x !== old && x !== l)] : []); changed(`${d.id}: language ${langName(l)}.`); $('#i-lang').focus(); };
  on('i-lang', 'onchange', (e) => { if (e.target.value !== '*') setL(e.target.value); });
  on('setlang', 'onclick', (e) => setL(e.currentTarget.dataset.lang));
  on('i-kw', 'onchange', (e) => { snap(); setKeywords(t, d.lang || '', e.target.value.split(',').map((s) => s.trim())); changed('Keywords saved.'); $('#i-kw').focus(); });
  on('i-vendor', 'onchange', (e) => { snap(); W.manual[d.res.identifier] = { ...(W.manual[d.res.identifier] || {}), toolVendor: e.target.value.trim() || undefined }; changed('Saved; written into the description when you save.'); $('#i-vendor').focus(); });
  $$('[data-sm]').forEach((c) => c.onchange = () => { snap(); W.manual[d.res.identifier] = { ...(W.manual[d.res.identifier] || {}), scoringMode: $$('[data-sm]').filter((x) => x.checked).map((x) => x.dataset.sm) }; changed('Saved.'); $(`[data-sm="${c.dataset.sm}"]`).focus(); });
  metaBind(t, d.lang || '');
}
function bindBs() {
  if (!S.bs) return; const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  const bs = $('#bs .bsw');
  bs.onkeydown = (e) => { if (e.key === 'Escape' && $('#scrim').hidden) { e.preventDefault(); closeBs(); } if (e.key === 'Tab') { const f = $$('button, input, select, textarea, a[href], summary', bs).filter((x) => !x.disabled && x.offsetParent); const k = f.indexOf(document.activeElement); if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && k === f.length - 1) { e.preventDefault(); f[0].focus(); } } };
  on('bsback', 'onclick', closeBs);
  $$('#bs [data-bs]').forEach((b) => b.onclick = () => { S.bs = b.dataset.bs; render(); const f = $('#bs [aria-current]'); f && f.focus(); });
  on('showreport', 'onclick', () => { S.readReport = true; reportDialog(); });
  on('bslinks', 'onclick', () => { S.p3seen = true; linksDialog(); });
  $$('#bs [data-openf]').forEach((b) => b.onclick = () => { const f = DEMO_FILES[+b.dataset.openf]; load(f.name, f.kind, f.make()); S.bs = null; render(); $('#pkgfilter').focus(); say(`Opened ${f.name}.`); if (W.from === '3.0.0') { S.readReport = true; reportDialog(); } });
  on('sv-go', 'onclick', saveFlow);
  $$('#bs [data-fix]').forEach((b) => b.onclick = () => runFix(b.dataset.fix));
  $$('#bs [data-goprob]').forEach((b) => b.onclick = () => { closeBs(); openPath(b.dataset.goprob); });
  const m = W.pkg.manifest.root; const lang = contentLang();
  on('pk-title', 'onchange', (e) => { snap(); setTitleStrings(m, { ...readMeta(m).title, [lang]: e.target.value.trim() }); changed('Package title saved.'); $('#pk-title').focus(); });
  on('pk-lang', 'onchange', (e) => { snap(); const mm = readMeta(m); setLanguages(m, [e.target.value]); if (mm.title[lang] !== undefined && !mm.title[e.target.value]) { const t = { ...mm.title }; t[e.target.value] = t[lang]; delete t[lang]; setTitleStrings(m, t); } changed(`Content language: ${langName(e.target.value)}. New questions get it.`); $('#pk-lang').focus(); });
  on('pk-kw', 'onchange', (e) => { snap(); setKeywords(m, lang, e.target.value.split(',').map((s) => s.trim())); changed('Keywords saved.'); $('#pk-kw').focus(); });
  on('pk-author', 'onchange', (e) => { snap(); setAuthor(m, e.target.value.trim()); changed('Author saved.'); $('#pk-author').focus(); });
  on('addgoal', 'onclick', () => goalDialog(m));
  $$('#bs [data-delgoal]').forEach((b) => b.onclick = () => { snap(); const g = readMeta(m).goals; g.splice(+b.dataset.delgoal, 1); setGoals(m, g); changed('Learning goal removed.'); $('#addgoal').focus(); });
}
function wire() {
  $$('[data-view]').forEach((b) => b.onclick = () => { S.view = b.dataset.view; render(); b.focus(); });
  $('#qnbtn').onclick = (e) => { const v = !$('#win').classList.contains('show-qn'); $('#win').classList.toggle('show-qn', v); e.currentTarget.setAttribute('aria-pressed', String(v)); };
  $('#filebtn').onclick = () => openBs('info');
  $('#addfiles').onclick = addFilesDialog; $('#inspic').onclick = insertPicDialog; $('#linksbtn').onclick = () => { S.p3seen = true; linksDialog(); }; $('#checkbtn').onclick = () => openBs('check');
  document.addEventListener('keydown', (e) => {
    if (!$('#scrim').hidden) return;
    if (e.altKey && !e.ctrlKey && e.code === 'KeyF') { e.preventDefault(); if (S.bs) closeBs(); else openBs('info'); return; }
    if (S.bs) return;
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyA') { e.preventDefault(); addFilesDialog(); return; }
    if (e.key === 'F6') { e.preventDefault(); const regs = [$('#pkgbody [role="listbox"]') || $('#pkgfilter'), $('#desk .paper, #desk .sv, #desk') , $('#problems button') || $('#problems'), $('#pbody input, #pbody button, #pbody select')]; regs[1] && !regs[1].hasAttribute('tabindex') && regs[1].setAttribute('tabindex', '-1'); const k = regs.findIndex((r) => r && (r === document.activeElement || r.contains(document.activeElement))); const n = regs[(k + (e.shiftKey ? regs.length - 1 : 1) + regs.length) % regs.length]; n && n.focus(); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && !e.target.closest('input, textarea, select')) { e.preventDefault(); undo(); }
  });
  $('#fillone').onclick = () => FILL[$('#fillsel').value]();
  $('#fillall').onclick = () => { ['1', '2', '3', '4', '5', '6'].forEach((k) => FILL[k]()); say('All six paths filled in.'); };
}
const cpVersionOfNow = () => T.cpVersionOf(W.pkg.manifest);
const isBees = () => W && W.name.startsWith('Bees') && !W.loose;
const FILL = {
  1() { if (!isBees()) load(DEMO_FILES[0].name, 'zip', DEMO_FILES[0].make()); S.readReport = true; render(); },
  2() { if (!isBees()) FILL[1](); if (W.pkg.files.has('images/bee.png')) { snap(); renameFile('images/bee.png', 'images/honeybee.png'); changed(); } },
  3() { if (!isBees()) FILL[1](); snap(); if (U().missing.includes('images/graph.png')) repoint('images/graph.png', 'images/Graph.png'); if (W.pkg.files.has('images/old-logo.png')) removeFile('images/old-logo.png'); W.kept.add('media/q2-spoken.mp3'); S.p3seen = true; changed(); },
  4() { if (!isBees()) FILL[1](); const d = docAt('items/q8.xml'); snap(); setItemAttr(d, 'title', 'Bees 8 · Can a bee sting twice?'); setItemAttr(d, 'xml:lang', 'en'); const t = d.res.element; setTitleStrings(t, { en: 'Bees 8 · Can a bee sting twice?' }); setLanguages(t, ['en']); setGoals(t, [{ label: 'Describes how bees defend the hive', uri: 'https://case.example.org/uri/7d1e5c2a-0b4f-4c55-9a51-2f0e6b8c1d23', guid: '7d1e5c2a-0b4f-4c55-9a51-2f0e6b8c1d23' }]); changed(); },
  5() { if (!isBees()) FILL[1](); S.p5choice = 'anyway'; doSave('Bees', PROBS().filter((p) => p.sev === 'error').length); S.bs = null; render(); },
  6() { const f = DEMO_FILES[1]; load(f.name, f.kind, f.make()); doSave('Photosynthesis 1', 0); S.bs = null; render(); },
};
// start as the app does: an empty package (ADR 0012)
W = { pkg: T.createPackage({ identifier: 'MAN-untitled' }), name: 'Untitled package · Not saved yet', kind: 'zip', from: null, loose: false, kept: new Set(), manual: {}, report: null };
wire(); render();
