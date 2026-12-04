// ===== Step 10, variant D "The register" =====
// The package is one register: a row for the package itself and for every file, columns for what a teacher wants
// to know (title, language, keywords, learning goals, who uses it, state). You work in it as in a spreadsheet:
// arrows, Enter or F2 changes a cell, Shift+arrow takes more rows, Ctrl+D makes a cell the same as the one above.
// The pane on the left holds views (kinds, not used, missing, problems), the tab "Report" says what opening and
// saving did. Shell ADR 0012, style ADR 0031, packages ADR 0006 / 0009 / 0015, labels ADR 0038 / 0041.
const SAMPLES = /*SAMPLES*/null;
const $ = (s, r = document) => r.querySelector(s);
const h = esc;
const IC = {
  undo: 'M5 4 2 7l3 3 M2.5 7H10a3.5 3.5 0 0 1 0 7H7', redo: 'm11 4 3 3-3 3 M13.5 7H6a3.5 3.5 0 0 0 0 7h3', chev: 'm6 4 4 4-4 4',
  grid: 'M2 3h12v10H2z M2 6h12 M6 3v10 M10 3v10 M2 9.5h12', doc: 'M3.5 1.5h6l3 3v10h-9z M9.5 1.5v3h3', text: 'M3 4h10 M3 7h10 M3 10h6',
  pic: 'M2 3h12v10H2z M2 11l3.5-3.5 2.5 2.5 2-2 4 4 M10.5 6.2v.1', box: 'M2 5l6-3 6 3v6l-6 3-6-3z M2 5l6 3 6-3 M8 8v6', file: 'M4 1.5h5l3 3v10H4z',
  open: 'M2 12V4h4l1.5 1.5H14V12z', save: 'M3 2h8l2 2v10H3z M5 2v4h5V2 M5 14v-4h6v4', plus: 'M8 3v10 M3 8h10', list: 'M5 4h9 M5 8h9 M5 12h9 M2 4h.5 M2 8h.5 M2 12h.5',
  warn: 'M8 2 1.5 13.5h13z M8 6.5v3.5 M8 11.8v.2', err: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z M5.5 5.5l5 5 M10.5 5.5l-5 5', ok: 'm3 8.5 3 3 7-7', info: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z M8 7.2v4 M8 4.8v.2',
};
const ico = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 16 16" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
const KICON = { item: 'doc', test: 'list', stim: 'text', pic: 'pic', sound: 'file', video: 'file', style: 'file', data: 'file', other: 'file', pkg: 'box' };
const isMac = /Mac/.test(navigator.platform);
const KEY = (k) => (isMac ? k.replace('Ctrl+', '⌘').replace('Shift+', '⇧').replace('Alt+', '⌥') : k);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const LANGS = [['en', 'English'], ['nl', 'Dutch'], ['de', 'German'], ['fr', 'French'], ['es', 'Spanish'], ['fy', 'Frisian']];
const langName = (c) => (LANGS.find((l) => l[0] === c) || [c, c])[1];

// --- the files the prototype offers instead of a file dialog ------------------------------------------------------
function sampleFiles(prefix, media) { const m = new Map(); for (const [k, v] of Object.entries(SAMPLES)) if (k.startsWith(prefix + '/')) m.set(k.slice(prefix.length + 1), E.textToBytes(v)); for (const p of media) m.set(p, PNG.slice()); return m; }
const OPENABLE = [
  ['biology', 'biology-plants.zip', 'A package made with QTI 3.0.0 · 8 items, 2 shared texts, 3 pictures'],
  ['loose', 'moss-item.xml', 'A single item, not in a package'],
  ['big', 'school-bank.zip', 'A large package · 200 items, 10 shared texts, 150 pictures'],
];
const LOCAL = [['media/stem.png', 'stem.png', 'Picture'], ['media/fern.png', 'fern.png', 'Picture'], ['styles/print.css', 'print.css', 'Stylesheet']];
function bigPackage() {
  const pkg = E.createPackage({ identifier: 'school-bank' }); const topics = ['Cells', 'Leaves', 'Roots', 'Seeds', 'Light', 'Water', 'Soil', 'Flowers', 'Trees', 'Moss'];
  for (let i = 1; i <= 150; i++) E.addFile(pkg, `media/fig-${String(i).padStart(3, '0')}.png`, PNG.slice());
  const src = SAMPLES['biology/texts/photosynthesis.xml'].replace('imsqti_asiv3p0_v1p0.xsd', 'imsqti_asiv3p0p1_v1p0.xsd');
  topics.forEach((t, i) => E.addStimulus(pkg, E.parseStimulus(src.replace('identifier="photosynthesis"', `identifier="text-${i + 1}"`).replace('title="Photosynthesis"', `title="About ${t.toLowerCase()}"`)), { path: `texts/text-${i + 1}.xml` }));
  const base = SAMPLES['loose/moss-item.xml'];
  for (let i = 1; i <= 200; i++) {
    const id = `q-${String(i).padStart(3, '0')}`; const t = topics[i % 10];
    let x = base.replace('identifier="moss-item"', `identifier="${id}"`).replace('title="Moss"', `title="${t} ${Math.ceil(i / 10)}"`).replace('<qti-item-body>', `<qti-item-body>\n    <p><img src="../media/fig-${String(((i * 7) % 150) + 1).padStart(3, '0')}.png" alt="Figure for question ${i}"/></p>`);
    if (i % 4 === 0) { const n = (i / 4) % 10; x = x.replace('  <qti-item-body>', `  <qti-assessment-stimulus-ref identifier="text-${n + 1}" href="../texts/text-${n + 1}.xml" title="About ${topics[n].toLowerCase()}"/>\n  <qti-item-body>`); }
    E.addItem(pkg, E.parseItem(x), { path: `items/${id}.xml` });
  }
  E.finalizePackage(pkg);
  const W = newWorkspace(pkg, 'school-bank.zip'); W.saved = true; W.report = { kind: 'open', name: 'school-bank.zip', from: '3.0.1', updated: [], kept: [], lost: [], differs: [], read: [] };
  return W;
}

// --- state --------------------------------------------------------------------------------------------------------
const S = { W: newWorkspace(E.createPackage({ identifier: 'package' }), 'Untitled package'), tab: 'reg', xmlOf: null, view: 'all', filter: '', sort: { k: '', dir: 1 }, g: { r: 0, c: 0, r2: 0 }, paneOpen: false, undo: [], redo: [], menu: null, secOpen: {}, mdLang: '', ver: 0, did: {}, dlg: null };
const W = () => S.W;
let liveT;
function say(msg) { const el = $('#live'); clearTimeout(liveT); el.textContent = ''; liveT = setTimeout(() => { el.textContent = msg; }, 30); if ($('#smsg')) $('#smsg').textContent = msg; }
const memo = { ver: -1 };
function fresh() { if (memo.ver !== S.ver) { memo.ver = S.ver; memo.rows = null; memo.probs = null; } return memo; }
const allRows = () => (fresh().rows = fresh().rows || rowsOf(W()));
const snap = () => ({ pkg: clonePkg(W().pkg), name: W().name, saved: W().saved, isNew: new Set(W().isNew), lost: W().lost, report: W().report, loose: W().loose, savedFiles: W().savedFiles });
function change(fn) { S.undo.push(snap()); S.redo = []; fn(); W().saved = false; S.ver++; }
function restore(stack, other) { const u = stack.pop(); if (!u) { say(stack === S.undo ? 'Nothing to undo.' : 'Nothing to redo.'); return; } other.push(snap()); S.W = u; S.ver++; clampGrid(); render(); focusMain(); say(stack === S.undo ? 'Undone.' : 'Redone.'); }
function mark(n) { S.did[n] = true; const li = $('#p' + n); if (li) li.classList.add('done'); }

// --- problems: the rule catalog on the whole package, plus what only this session knows ---------------------------
const SOLVE = { missing: 'Solve…', unused: ['Keep it', 'Remove it'], dep: 'Complete the package list', differs: 'Use what the item says' };
function problems() {
  const m = fresh(); if (m.probs) return m.probs;
  const out = []; const rows = allRows();
  for (const p of packageProblems(W())) {
    const q = { ...p, file: p.path === E.MANIFEST_PATH ? '' : p.path };
    if (p.id === 'PKG-01' && p.variant === 'referenced-file-missing') continue; // shown once per missing file, below
    if (p.id === 'PKG-01' && /unreferenced|unlisted|not-in-resource/.test(p.variant)) { q.kind = 'unused'; q.file = String(p.params.path ?? p.params.href ?? ''); q.msg = `${q.file} is in the package, but nothing uses it and the package list does not name it.`; }
    if (p.id === 'PKG-03' && p.variant === 'undeclared-dependency') { q.kind = 'dep'; }
    if (p.id === 'PKG-06' && p.variant === 'lom-language-incomplete') { q.kind = 'pkglang'; }
    if (p.id === 'AUTH-16' && rows[0].lang) { q.kind = 'nolang'; q.fixLabel = `Set language: ${langName(rows[0].lang.split(', ')[0])}`; }
    out.push(q);
  }
  for (const r of rows) if (r.state === 'missing') out.push({ id: 'PKG-01', sev: 'error', kind: 'missing', file: r.path, path: r.usedBy[0], msg: `${r.path} is not in the package. ${plural(r.usedBy.length, 'file needs', 'files need')} it: ${r.usedBy.map(fileOf).join(', ')}.`, spec: 'impl§6' });
  for (const r of rows) if (r.kind === 'item' && r.res) { const found = qtiMetaOf(W(), r); const d = derivedOf(W(), r); if (found && d) for (const m2 of E.checkQtiMetadata(found, d, r.res.identifier)) out.push({ id: 'Label', sev: 'warning', kind: 'differs', file: r.path, path: r.path, msg: `The label of ${r.name} says ${FIELD[m2.params.field] || m2.params.field}: ${sayVal(m2.params.found)}; the item itself says ${sayVal(m2.params.item)}. The editor writes what the item says when you save.`, spec: 'ADR 0015' }); }
  for (const l of W().lost) out.push({ id: 'Upgrade', sev: 'note', kind: 'lost', file: l.path, path: l.path, msg: `This package has a language/accessibility variant (AfA DRD) of ${fileOf(l.path)}. QTI 3.0.1 cannot store it; it is lost when you save.`, spec: 'ADR 0009, ADR 0015' });
  return (m.probs = out);
}
const FIELD = { itemTemplate: 'template item', timeDependent: 'time dependent', composite: 'more than one question', interactionType: 'kind of question', feedbackType: 'feedback', solutionAvailable: 'solution available', scoringMode: 'scoring', toolName: 'made with', toolVersion: 'version of the tool' };
const sayVal = (v) => String(v).replace(/[[\]"]/g, '').replace(/Interaction\b/g, '').replace(/,/g, ', ') || 'nothing';
const probsOf = (path) => problems().filter((p) => p.file === path);

// --- the register -------------------------------------------------------------------------------------------------
const COLS = [['name', 'Name', 22], ['kind', 'Kind', 10], ['title', 'Title', 16], ['lang', 'Language', 8], ['kw', 'Keywords', 12], ['goals', 'Learning goals', 12], ['used', 'Used by', 10], ['state', 'State', 10]];
const VIEWS = [['all', 'Everything', 'box', () => true], ['item', 'Items', 'doc', (r) => r.kind === 'item'], ['test', 'Tests', 'list', (r) => r.kind === 'test'], ['stim', 'Shared texts', 'text', (r) => r.kind === 'stim' && r.state !== 'missing'], ['media', 'Pictures and media', 'pic', (r) => ['pic', 'sound', 'video', 'style'].includes(r.kind) && r.state !== 'missing'], ['other', 'Other files', 'file', (r) => r.kind === 'data' || r.kind === 'other'], null,
  ['unused', 'Not used', 'info', (r) => r.state === 'unused'], ['missing', 'Missing', 'err', (r) => r.state === 'missing'], ['probs', 'With problems', 'warn', (r) => probsOf(r.path).some((p) => p.sev !== 'note')], ['new', 'Added today', 'plus', (r) => r.isNew]];
const firstLom = (r) => (r.owner ? lomOf(W(), r.owner)[0]?.fields : null);
function cellText(r, k) {
  if (k === 'name') return r.name;
  if (k === 'kind') return KINDS[r.kind];
  if (r.state === 'missing' && k !== 'used' && k !== 'state') return null;
  if (k === 'title') return r.kind === 'pkg' || r.title !== undefined ? r.title || '' : (firstLom(r) ? pick(firstLom(r).title, firstLom(r).languages[0]) : r.owner ? '' : null);
  if (k === 'lang') return r.kind === 'pkg' || r.lang !== undefined ? (r.lang || '') : null;
  if (k === 'kw') { if (!r.owner) return null; const f = firstLom(r); return f ? Object.values(f.keywords).flat().join(', ') : ''; }
  if (k === 'goals') { if (!r.owner) return null; const g = goalsOf(W(), r.owner); return g.length ? `${g.length} · ${g[0].label || g[0].uri || g[0].guid}` : ''; }
  if (k === 'used') { if (r.kind === 'pkg' || r.kind === 'item' || r.kind === 'test' || r.kind === 'data' || r.kind === 'other') return r.usedBy.length ? plural(r.usedBy.length, 'file') : null; return r.state === 'missing' ? `${plural(r.usedBy.length, 'item needs', 'items need')} it` : r.usedBy.length ? plural(r.usedBy.length, 'item') : r.isNew ? 'Not used yet' : 'Not used'; }
  if (k === 'state') { if (r.state === 'missing') return 'Missing'; const ps = probsOf(r.path).filter((p) => p.sev !== 'note'); const e = ps.filter((p) => p.sev === 'error').length; return e ? plural(e, 'error') : ps.length ? plural(ps.length, 'warning') : 'OK'; }
  return '';
}
function regModel() {
  const f = S.filter.trim().toLowerCase(); const v = VIEWS.find((x) => x && x[0] === S.view);
  let rows = allRows().filter((r) => (r.kind === 'pkg' ? S.view === 'all' && !f : v[3](r) && (!f || `${r.path} ${r.title || ''}`.toLowerCase().includes(f))));
  if (S.sort.k) { const head = rows.filter((r) => r.kind === 'pkg'); const rest = rows.filter((r) => r.kind !== 'pkg'); rest.sort((a, b) => String(cellText(a, S.sort.k) ?? '').localeCompare(String(cellText(b, S.sort.k) ?? ''), 'en', { numeric: true }) * S.sort.dir); rows = [...head, ...rest]; }
  return { rows, cols: COLS };
}
function clampGrid() { const n = regModel().rows.length; S.g.r = Math.max(0, Math.min(n - 1, S.g.r)); S.g.r2 = Math.max(0, Math.min(n - 1, S.g.r2)); }
const selRows = () => { const { rows } = regModel(); const [a, b] = [Math.min(S.g.r, S.g.r2), Math.max(S.g.r, S.g.r2)]; return rows.slice(a, b + 1); };
const curRow = () => regModel().rows[S.g.r] || null;
function regHtml() {
  const { rows, cols } = regModel(); const [a, b] = [Math.min(S.g.r, S.g.r2), Math.max(S.g.r, S.g.r2)]; const total = allRows().length - 1;
  const head = cols.map(([k, l, w], c) => `<th scope="col" style="width:${w}%" aria-sort="${S.sort.k === k ? (S.sort.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button data-act="sort" data-v="${k}" data-k="sort-${k}" tabindex="-1" title="Sort by ${l.toLowerCase()}">${l}${S.sort.k === k ? `<span aria-hidden="true">${S.sort.dir > 0 ? ' ▲' : ' ▼'}</span>` : ''}</button></th>`).join('');
  const body = rows.map((r, i) => {
    const sel = i >= a && i <= b; const cells = cols.map(([k], c) => {
      const t = cellText(r, k); const on = sel && c === S.g.c; const foc = i === S.g.r && c === S.g.c; const cls = [on ? 'insel' : '', t === null ? 'na' : '', k === 'state' && t !== 'OK' ? (t === 'Missing' || /error/.test(t) ? 'bad' : 'differs') : ''].filter(Boolean).join(' ');
      const inner = k === 'name' ? `${ico(r.state === 'missing' ? 'err' : KICON[r.kind])} ${r.folder ? `<span class="fold">${h(r.folder)}</span>` : ''}${h(r.name)}${r.isNew ? '<span class="tag new">new</span>' : ''}` : t === null ? '<span aria-hidden="true">—</span><span class="sr">does not apply</span>' : k === 'used' && /^Not used/.test(t) ? `<span class="muted">${t}</span>` : h(t);
      return k === 'name' ? `<th scope="row" class="${cls}" tabindex="${foc ? 0 : -1}" data-k="c-${i}-${c}" data-r="${i}" data-c="${c}">${inner}</th>` : `<td class="${cls}" tabindex="${foc ? 0 : -1}" data-k="c-${i}-${c}" data-r="${i}" data-c="${c}">${inner}</td>`;
    }).join('');
    return `<tr class="${r.kind === 'pkg' ? 'pkgrow' : r.state === 'missing' ? 'missing' : ''}">${cells}</tr>`;
  }).join('');
  const hint = b > a ? `${b - a + 1} rows selected: Enter changes “${cols[S.g.c][1]}” for all of them.` : 'Enter or F2 changes a cell · Shift+arrow takes more rows · Ctrl+D makes it the same as the row above.';
  const empty = total === 0 ? `<div class="emptyrules" id="emptyreg">${ico('open')} This package is empty. <button class="btn" data-act="open" data-k="empty-open">Open a package or an item…</button> <button class="btn" data-act="add" data-k="empty-add">Add files…</button></div>` : '';
  return `<div class="sheetview" id="sheetview"><div class="sheetbar"><span><b>${h(VIEWS.find((x) => x && x[0] === S.view)[1])}</b> · ${rows.filter((r) => r.kind !== 'pkg').length} of ${total}</span><span class="muted" id="reghint">${hint}</span></div><div class="gridwrap">${empty}<table class="share reg" id="grid" role="grid" aria-label="Register of the package" aria-describedby="reghint" aria-rowcount="${rows.length + 1}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div></div>`;
}
function gridSet(r, c, extend) { const m = regModel(); r = Math.max(0, Math.min(m.rows.length - 1, r)); c = Math.max(0, Math.min(m.cols.length - 1, c));
  // a plain move touches two cells and Properties, not the whole register (200 items stay quick)
  if (!extend && S.g.r === S.g.r2) { const old = $(`[data-k="c-${S.g.r}-${S.g.c}"]`); const nw = $(`[data-k="c-${r}-${c}"]`); if (old && nw) { old.classList.remove('insel'); old.tabIndex = -1; nw.classList.add('insel'); nw.tabIndex = 0; S.g = { r, c, r2: r }; nw.focus(); $('#side .sidebody').innerHTML = propsHtml(); return; } }
  if (extend) { S.g.r2 = r; } else { S.g.r = S.g.r2 = r; S.g.c = c; } render(`c-${extend ? S.g.r : r}-${S.g.c}`); if (extend) say(`${Math.abs(S.g.r2 - S.g.r) + 1} rows selected.`); }

// --- dialogs ------------------------------------------------------------------------------------------------------
let dlgBack = null;
function showDialog(html, back, onOk, focusK) { dlgBack = back; S.dlg = onOk; const s = document.createElement('div'); s.className = 'scrim'; s.id = 'scrim'; s.innerHTML = html; document.body.appendChild(s); s.addEventListener('keydown', radioArrows); s.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT')) { e.preventDefault(); $('[data-k="dlg-ok"]').click(); } }); $('#app').setAttribute('inert', ''); const f = (focusK && $(`[data-k="${focusK}"]`, s)) || s.querySelector('input:checked') || s.querySelector('input, select, button'); f.focus(); if (f.select && f.type === 'text') f.select(); }
/** Arrow keys in a radio group, the same in every engine: they wrap (WebKit stops at the ends). */
function radioArrows(e) { const t = e.target; if (t.tagName !== 'INPUT' || t.type !== 'radio' || !/^Arrow/.test(e.key)) return; e.preventDefault(); const g = [...document.querySelectorAll(`#scrim input[type="radio"][name="${t.name}"]:not(:disabled)`)]; const n = g[(g.indexOf(t) + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1) + g.length) % g.length]; n.focus(); if (!n.checked) { n.checked = true; n.dispatchEvent(new Event('change', { bubbles: true })); } }
function closeDialog(focus) { const s = $('#scrim'); if (s) s.remove(); S.dlg = null; $('#app').removeAttribute('inert'); const el = (focus || dlgBack) && $(`[data-k="${CSS.escape(focus || dlgBack)}"]`); if (el) el.focus(); else focusMain(); }
const dlg = (title, body, ok, extra = '') => `<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-note"><h2 id="dlg-t">${h(title)}</h2><div class="dlgbody">${body}<p class="help" id="dlg-note" role="status"></p></div><div class="dlgbtns"><button class="btn primary" data-act="dlgok" data-k="dlg-ok">${ok}</button>${extra}<button class="btn" data-act="dlgclose" data-k="dlg-cancel">Cancel</button></div></div>`;
const dlgErr = (msg, k) => { $('#dlg-note').textContent = msg; const el = k && $(`#scrim [data-k="${k}"]`); if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } say(msg); };
const backK = () => `c-${S.g.r}-${S.g.c}`;
const done = (msg, k) => { closeDialog('xx'); clampGrid(); render(k || backK()); say(msg); };

function openDialog() {
  showDialog(dlg('Open', `<fieldset class="dfs openlist"><legend>Files on this computer (prepared for the prototype)</legend>${OPENABLE.map(([id, n, note], i) => `<label><input type="radio" name="op" value="${id}" data-k="op-${id}" ${i === 0 ? 'checked' : ''}><span><b>${n}</b></span><span class="muted">${note}</span></label>`).join('')}</fieldset>${W().saved || allRows().length === 1 ? '' : '<p class="help">The package that is open now has changes that are not saved. Opening another one leaves them behind.</p>'}`, 'Open'), 'tb-open', () => {
    const id = $('input[name="op"]:checked').value; closeDialog('xx'); S.undo = []; S.redo = []; S.view = 'all'; S.filter = ''; S.sort = { k: '', dir: 1 }; S.g = { r: 0, c: 0, r2: 0 }; S.paneOpen = false;
    if (id === 'biology') { S.W = openPackage(sampleFiles('biology', ['media/cell.png', 'media/leaf.png', 'media/old-diagram.png']), 'biology-plants.zip').W; S.tab = 'report'; mark(1); }
    else if (id === 'loose') { S.W = openLooseItem(SAMPLES['loose/moss-item.xml'], 'moss-item.xml'); S.tab = 'report'; }
    else { S.W = bigPackage(); S.tab = 'reg'; }
    S.ver++; render(S.tab === 'report' ? 'report' : backK()); const n = allRows().length - 1;
    say(id === 'loose' ? 'moss-item.xml opened as a new package that is not saved yet.' : `${W().name} opened: ${plural(n, 'file')}. ${S.tab === 'report' ? 'The report says what was done on opening.' : ''}`);
  });
}
function addDialog() {
  showDialog(dlg('Add files', `<fieldset class="dfs"><legend>Files on this computer (prepared for the prototype)</legend>${LOCAL.map(([p, n, k], i) => `<label class="chk"><input type="checkbox" value="${i}" data-k="af-${i}" ${W().pkg.files.has(p) ? 'disabled' : i === 0 ? 'checked' : ''}>${n} <span class="muted">&nbsp;${k}${W().pkg.files.has(p) ? ' · already in the package' : ''}</span></label><br>`).join('')}</fieldset><p class="help">A picture goes into the folder media, a stylesheet into styles. You can put it in a question later: until then the register says “Not used yet”.</p>`, 'Add'), 'tb-add', () => {
    const pick2 = [...document.querySelectorAll('#scrim input:checked')].map((c) => LOCAL[+c.value]); if (!pick2.length) { dlgErr('Tick at least one file.'); return; }
    change(() => { for (const [p] of pick2) addLocalFile(W(), p, p.endsWith('.css') ? E.textToBytes('p { line-height: 1.5; }\n') : PNG.slice()); });
    S.view = 'all'; S.filter = ''; const i = regModel().rows.findIndex((r) => r.path === pick2[0][0]); S.g = { r: i, c: 0, r2: i };
    done(`${pick2.map((p) => p[1]).join(', ')} added. ${pick2.length === 1 ? 'It is' : 'They are'} not used yet.`);
  });
}
/** A name inside a zip: `/` is the only separator, capitals matter (spec brief §1). */
function nameProblem(name, old) {
  if (!name) return 'Give a name.';
  if (/[\\/:*?"<>|]/.test(name)) return 'A name cannot hold \\ / : * ? " < > or |.';
  if (/^\s|\s$/.test(name) || /\s/.test(name)) return 'Use a name without spaces: some test players cannot read it otherwise. Try a hyphen.';
  const to = dirOf(old) + name; if (to !== old && W().pkg.files.has(to)) return `There is already a file ${name} in this folder.`;
  const clash = [...W().pkg.files.keys()].find((p) => p !== old && p.toLowerCase() === to.toLowerCase()); if (clash) return `${fileOf(clash)} differs only in capitals. In a package those are two files; on Windows they are one. Choose another name.`;
  return '';
}
function renameDialog() {
  const r = curRow(); if (!r) return;
  if (r.kind === 'pkg') { showDialog(dlg('Name of the package file', `<div class="field"><label for="rn">File name</label><input class="inp" id="rn" data-k="rn" value="${h(W().name.replace(/\.zip$/, ''))}"><span class="help">The editor adds .zip. The title of the package is the column Title.</span></div>`, 'Rename'), backK(), () => { const v = $('#rn').value.trim().replace(/\.zip$/i, ''); if (!v || /[\\/:*?"<>|]/.test(v)) { dlgErr('Give a file name without \\ / : * ? " < > |.', 'rn'); return; } change(() => { W().name = v + '.zip'; }); done(`The package file is now ${v}.zip.`); }); return; }
  if (r.state === 'missing') { missingDialog(r.path); return; }
  const ext = extOf(r.path); const stem = r.name.slice(0, r.name.length - (ext ? ext.length + 1 : 0));
  showDialog(dlg(`Rename ${r.name}`, `<div class="field"><label for="rn">New name</label><span style="display:flex;gap:4px;align-items:center"><input class="inp" id="rn" data-k="rn" value="${h(stem)}" aria-describedby="rn-h"><span class="muted">.${h(ext)}</span></span><span class="help" id="rn-h">${r.usedBy.length ? `${plural(r.usedBy.length, 'file uses', 'files use')} this ${KINDS[r.kind].toLowerCase()}: ${r.usedBy.map(fileOf).join(', ')}. They will point at the new name.` : 'Nothing points at this file yet.'}</span></div><div class="field"><label for="rf">Folder</label><input class="inp" id="rf" data-k="rf" value="${h(r.folder.replace(/\/$/, ''))}"><span class="help">Leave it as it is to rename only. Another folder moves the file; the links move with it.</span></div>`, 'Rename'), backK(), () => {
    const name = $('#rn').value.trim() + (ext ? '.' + ext : ''); const folder = $('#rf').value.trim().replace(/^\/+|\/+$/g, ''); const to = (folder ? folder + '/' : '') + name;
    if (/[\\:*?"<>|\s]/.test(folder) || folder.split('/').includes('..')) { dlgErr('A folder is a name, or names with / between them, without spaces.', 'rf'); return; }
    const bad = nameProblem(name, (folder ? folder + '/' : '') + r.name); if (bad) { dlgErr(bad, 'rn'); return; }
    if (to === r.path) { closeDialog(); return; }
    let res; const users = r.usedBy.length;
    try { change(() => { res = E.renameFile(W().pkg, r.path, to); if (W().isNew.delete(r.path)) W().isNew.add(to); }); } catch (er) { S.W = S.undo.pop(); S.ver++; dlgErr('That name cannot be used in a package.', 'rn'); return; }
    if (users >= 3 && r.kind === 'pic') mark(2);
    const i = regModel().rows.findIndex((x) => x.path === to); if (i >= 0) S.g.r = S.g.r2 = i;
    done(`${r.name} is now ${to}. ${res.documents.length ? `${plural(res.documents.length, 'file')} changed with it: ${res.documents.map(fileOf).join(', ')}.` : 'No other file had to change.'}`);
  }, 'rn');
}
function removeFiles() {
  const rs = selRows().filter((r) => r.kind !== 'pkg' && r.state !== 'missing'); if (!rs.length) { say(curRow() && curRow().state === 'missing' ? 'This file is not in the package. Enter solves it.' : 'Select a file to remove.'); return; }
  const used = rs.filter((r) => r.usedBy.length);
  showDialog(dlg(rs.length === 1 ? `Remove ${rs[0].name}?` : `Remove ${rs.length} files?`, `${used.length ? `<p>${ico('warn')} ${used.map((r) => `<b>${h(r.name)}</b> is used by ${r.usedBy.map(fileOf).join(', ')}`).join('; ')}.</p><fieldset class="dfs"><legend>What happens in those files?</legend><label class="chk"><input type="radio" name="rm" value="drop" data-k="rm-drop" checked>Take it out of them too</label><br><label class="chk"><input type="radio" name="rm" value="keep" data-k="rm-keep">Leave them as they are: they get a “missing file” problem</label></fieldset>` : `<p>Nothing uses ${rs.length === 1 ? 'this file' : 'these files'}.</p>`}<p class="help">Undo (${KEY('Ctrl+Z')}) brings ${rs.length === 1 ? 'it' : 'them'} back.</p>`, 'Remove'), backK(), () => {
    const drop = used.length && $('input[name="rm"]:checked').value === 'drop';
    change(() => { for (const r of rs) { if (drop && r.usedBy.length) dropReferences(W(), r.usedBy, r.path); E.removeFile(W().pkg, r.path); W().isNew.delete(r.path); } });
    S.g.r2 = S.g.r = Math.min(S.g.r, S.g.r2);
    done(`${rs.map((r) => r.name).join(', ')} removed${used.length ? (drop ? ', also from the files that used it' : '; the files that used it now have a problem') : ''}.`);
  });
}
function missingDialog(path) {
  const r = allRows().find((x) => x.path === path && x.state === 'missing'); if (!r) return;
  const same = allRows().filter((x) => x.kind === r.kind && x.state !== 'missing' && x.kind !== 'pkg');
  showDialog(dlg(`${r.name} is missing`, `<p><b>${h(r.path)}</b> is not in the package. ${r.usedBy.map(fileOf).join(', ')} ${r.usedBy.length === 1 ? 'needs' : 'need'} it.</p><fieldset class="dfs"><legend>What do you want to do?</legend>
    <label class="chk"><input type="radio" name="ms" value="add" data-k="ms-add" checked>Add the file from this computer</label><br>
    <label class="chk"><input type="radio" name="ms" value="other" data-k="ms-other" ${same.length ? '' : 'disabled'}>Use a ${KINDS[r.kind].toLowerCase()} that is in the package:</label> <label class="sr" for="ms-pick">Which file</label><select class="sel" id="ms-pick" data-k="ms-pick">${same.map((x) => `<option value="${h(x.path)}">${h(x.path)}</option>`).join('')}</select><br>
    <label class="chk"><input type="radio" name="ms" value="drop" data-k="ms-drop">Take it out of ${r.usedBy.map(fileOf).join(', ')}</label></fieldset><p class="help">The prototype has no file dialog: “Add the file” puts a placeholder picture with this name in the package.</p>`, 'Do it'), 'c-' + S.g.r + '-' + S.g.c, () => {
    const v = $('input[name="ms"]:checked').value; const to = $('#ms-pick').value; let msg;
    change(() => {
      if (v === 'add') { E.addFile(W().pkg, r.path, PNG.slice()); msg = `${r.name} added. ${r.usedBy.map(fileOf).join(', ')} ${r.usedBy.length === 1 ? 'finds' : 'find'} it again.`; }
      else if (v === 'other') { repoint(W(), r.usedBy, r.path, to); msg = `${r.usedBy.map(fileOf).join(', ')} now ${r.usedBy.length === 1 ? 'uses' : 'use'} ${fileOf(to)}.`; }
      else { dropReferences(W(), r.usedBy, r.path); msg = `The ${KINDS[r.kind].toLowerCase()} is taken out of ${r.usedBy.map(fileOf).join(', ')}.`; }
      if (v !== 'drop') E.finalizePackage(W().pkg, { prune: false }); // the package list names the file with the items that use it
    });
    S.did.missing = true; if (S.did.unused) mark(3); done(msg);
  });
}
const applicable = (k) => selRows().filter((r) => cellText(r, k) !== null);
function titleDialog() {
  const r = curRow(); if (cellText(r, 'title') === null) { say('This row has no title.'); return; }
  showDialog(dlg(`Title of ${r.name}`, `<div class="field"><label for="ti">Title</label><input class="inp" id="ti" data-k="ti" value="${h(cellText(r, 'title'))}"><span class="help">${r.kind === 'item' || r.kind === 'stim' || r.kind === 'test' ? 'The title is kept in the file itself. The label in the package list follows it.' : 'Kept in the label of the package.'}</span></div>`, 'Set'), backK(), () => {
    const v = $('#ti').value.trim(); if (!v && r.kind !== 'pkg' && r.title !== undefined) { dlgErr('An item needs a title.', 'ti'); return; }
    change(() => setTitle(r, v)); if (r.kind === 'item') { S.did['t:' + r.path] = true; checkPath4(r); } done(`Title: ${v || 'none'}.`);
  });
}
function setTitle(r, v) { if (r.kind === 'pkg') { const f = firstLom(r); const lang = f?.languages[0] || ''; E.setLom(W().pkg, 'manifest', { title: v ? { ...(f?.title || {}), [lang]: v } : {} }); } else if (r.title !== undefined) setDocAttr(W(), r.path, 'title', v); else { const f = firstLom(r); E.setLom(W().pkg, r.owner, { title: v ? { [f?.languages[0] || '']: v } : {} }); } }
function langDialog() {
  const rs = applicable('lang'); if (!rs.length) { say('A language belongs to an item, a test, a shared text or the package.'); return; }
  const cur = cellText(rs[0], 'lang').split(', ')[0];
  showDialog(dlg(rs.length > 1 ? `Language of ${rs.length} rows` : `Language of ${rs[0].name}`, `<div class="field"><label for="lg">Language</label><select class="sel" id="lg" data-k="lg"><option value="">(not set)</option>${LANGS.map(([c, n]) => `<option value="${c}" ${c === cur ? 'selected' : ''}>${n} (${c})</option>`).join('')}${cur && !LANGS.some((l) => l[0] === cur) ? `<option value="${h(cur)}" selected>${h(cur)}</option>` : ''}</select><span class="help">The language the text is written in. Screen readers and spelling use it. The label in the package list follows.</span></div>`, rs.length > 1 ? `Set for ${rs.length} rows` : 'Set'), backK(), () => {
    const v = $('#lg').value; change(() => { for (const r of rs) setLang(r, v); }); for (const r of rs) if (r.kind === 'item' && v) { S.did['l:' + r.path] = true; checkPath4(r); }
    done(v ? `Language: ${langName(v)}${rs.length > 1 ? ` for ${rs.length} rows` : ''}.` : 'No language. Problems reports an item without a language.');
  }, 'lg');
}
function setLang(r, v) { if (r.kind === 'pkg') { const f = firstLom(r); const old = f?.languages[0] || ''; const mv = (loc) => { const o = { ...(loc || {}) }; if (old in o && v) { o[v] = o[old]; if (old !== v) delete o[old]; } return o; }; E.setLom(W().pkg, 'manifest', { languages: v ? [v, ...(f?.languages || []).slice(1).filter((x) => x !== v)] : [], ...(f && v ? { title: mv(f.title), description: mv(f.description), rights: mv(f.rights), keywords: mv(f.keywords) } : {}) }); } else setDocAttr(W(), r.path, 'xml:lang', v); }
function kwDialog() {
  const rs = applicable('kw'); if (!rs.length) { say('Keywords belong to a file that is in the package.'); return; }
  showDialog(dlg(rs.length > 1 ? `Keywords of ${rs.length} rows` : `Keywords of ${rs[0].name}`, `<div class="field"><label for="kw">Keywords</label><input class="inp" id="kw" data-k="kw" value="${h(cellText(rs[0], 'kw'))}"><span class="help">Words people search for, with a comma between them. For example: plants, cell, microscope.</span></div>`, rs.length > 1 ? `Set for ${rs.length} rows` : 'Set'), backK(), () => {
    const v = $('#kw').value.split(',').map((x) => x.trim()).filter(Boolean); change(() => { for (const r of rs) setKeywords(r, v); }); done(v.length ? `${plural(v.length, 'keyword')}${rs.length > 1 ? ` for ${rs.length} rows` : ''}.` : 'No keywords.');
  });
}
const labelLang = (r) => (r.kind === 'pkg' ? firstLom(r)?.languages[0] : r.lang) || firstLom(r)?.languages[0] || '';
function setKeywords(r, list, lang = labelLang(r)) { const f = firstLom(r); const kw = { ...(f?.keywords || {}) }; if (list.length) kw[lang] = list; else delete kw[lang]; E.setLom(W().pkg, r.owner, { keywords: kw }); }
function goalDialog() {
  const rs = applicable('goals'); if (!rs.length) { say('Learning goals belong to a file that is in the package.'); return; }
  showDialog(dlg(rs.length > 1 ? `Add a learning goal to ${rs.length} rows` : `Add a learning goal to ${rs[0].name}`, `<div class="field"><label for="gl">What it says</label><input class="inp" id="gl" data-k="gl" placeholder="The student explains what photosynthesis is"><span class="help">The sentence of the goal, as your curriculum words it.</span></div><div class="field"><label for="gu">Web address of the goal</label><input class="inp" id="gu" data-k="gu" placeholder="https://…/CFItems/…" aria-describedby="gu-h"><span class="help" id="gu-h">The address of the goal in a curriculum framework (CASE). Copy it from the framework; the code of the goal is the last part.</span><span class="qn">csm:caseItemURI · csm:GUID</span></div><div class="field"><label for="gp">Whose curriculum</label><input class="inp" id="gp" data-k="gp" placeholder="for example SLO"><span class="help">Optional: who publishes the framework.</span><span class="qn">@providerId</span></div>`, rs.length > 1 ? `Add to ${rs.length} rows` : 'Add'), backK(), () => {
    const uri = $('#gu').value.trim(); const label = $('#gl').value.trim(); const provider = $('#gp').value.trim();
    if (!/^https?:\/\/[^\s/]+\/\S+$/.test(uri)) { dlgErr('Give the web address of the goal: it starts with https:// and ends in the code of the goal.', 'gu'); return; }
    const guid = decodeURIComponent(uri.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop());
    change(() => { for (const r of rs) { const cs = E.readCurriculumStandards(W().pkg, r.owner) || { goals: [] }; if (!cs.goals.some((g) => g.guid === guid)) E.setCurriculumStandards(W().pkg, r.owner, { ...cs, goals: [...cs.goals, { guid, uri, ...(label ? { label } : {}), ...(provider ? { provider } : {}) }] }); } });
    for (const r of rs) if (r.kind === 'item') { S.did['g:' + r.path] = true; checkPath4(r); }
    done(`Learning goal added${rs.length > 1 ? ` to ${rs.length} rows` : ''}: ${label || guid}.`);
  }, 'gl');
}
function checkPath4(r) { if (S.did['t:' + r.path] && S.did['l:' + r.path] && S.did['g:' + r.path]) mark(4); }
function gridEnter() {
  const r = curRow(); if (!r) return; const k = COLS[S.g.c][0];
  if (r.state === 'missing') { missingDialog(r.path); return; }
  if (k === 'name') renameDialog(); else if (k === 'title') titleDialog(); else if (k === 'lang') langDialog(); else if (k === 'kw') kwDialog(); else if (k === 'goals') goalDialog();
  else if (k === 'kind') say(`${KINDS[r.kind]}: the kind follows from the file itself.`);
  else if (k === 'used') say(r.usedBy.length ? `${r.name} is used by ${r.usedBy.map(fileOf).join(', ')}. Properties lists them.` : r.kind === 'pkg' ? 'The package itself.' : `Nothing uses ${r.name}.`);
  else if (k === 'state') { if (probsOf(r.path).length) act('pane'); else say(`${r.name}: no problems.`); }
}
/** Ctrl+D: the cell(s) below get what the cell above has (language, keywords, learning goals). */
function gridFill() {
  const { rows } = regModel(); const k = COLS[S.g.c][0]; const [a, b] = [Math.min(S.g.r, S.g.r2), Math.max(S.g.r, S.g.r2)];
  if (!['lang', 'kw', 'goals'].includes(k)) { say(`“Same as above” works for Language, Keywords and Learning goals. ${k === 'title' || k === 'name' ? 'A name and a title are different for every file.' : ''}`); return; }
  const src = rows[a === b ? a - 1 : a]; const targets = (a === b ? [rows[a]] : rows.slice(a + 1, b + 1)).filter((r) => cellText(r, k) !== null);
  if (!src || cellText(src, k) === null || !targets.length) { say('There is no cell above to copy from.'); return; }
  change(() => { for (const r of targets) { if (k === 'lang') setLang(r, cellText(src, 'lang').split(', ')[0]); else if (k === 'kw') setKeywords(r, (firstLom(src)?.keywords[labelLang(src)] || Object.values(firstLom(src)?.keywords || {})[0] || []).slice()); else E.setCurriculumStandards(W().pkg, r.owner, { ...(E.readCurriculumStandards(W().pkg, r.owner) || {}), goals: goalsOf(W(), src.owner).map((g) => ({ ...g })) }); } });
  render(backK()); say(`${COLS[S.g.c][1]} of ${targets.length === 1 ? targets[0].name : targets.length + ' rows'} is now the same as ${src.name}: ${cellText(src, k) || 'empty'}.`);
}
function gridClear() {
  const k = COLS[S.g.c][0]; if (k === 'name') { removeFiles(); return; }
  if (!['lang', 'kw', 'goals'].includes(k)) { say('Delete empties Language, Keywords or Learning goals; in the column Name it removes the file.'); return; }
  const rs = applicable(k).filter((r) => cellText(r, k)); if (!rs.length) return;
  change(() => { for (const r of rs) { if (k === 'lang') setLang(r, ''); else if (k === 'kw') E.setLom(W().pkg, r.owner, { keywords: {} }); else E.setCurriculumStandards(W().pkg, r.owner, { ...(E.readCurriculumStandards(W().pkg, r.owner) || {}), goals: [] }); } });
  render(backK()); say(`${COLS[S.g.c][1]} emptied for ${rs.length === 1 ? rs[0].name : rs.length + ' rows'}.`);
}

// --- saving -------------------------------------------------------------------------------------------------------
const DONE = { 'cp.dependency-added': (p) => `${p.resource} needs ${p.on}: written in the package list.`, 'cp.file-added': (p) => `${fileOf(p.path)} is listed with ${p.resource}, the only file that uses it.`, 'cp.shared-media-resource': (p) => `${fileOf(p.path)} is used by more than one file: it has its own entry in the package list now.`, 'cp.file-removed': (p) => `${p.resource} no longer lists ${fileOf(p.path)} (${p.reason === 'missing' ? 'the file is not there' : 'it does not use it any more'}).`, 'cp.dependency-removed': (p) => `${p.resource} no longer needs ${p.on}.`, 'cp.resource-removed': (p) => `The entry ${p.resource} is taken off the package list: nothing uses it.` };
function saveFlow() {
  if (allRows().length === 1) { say('This package is empty: there is nothing to save yet.'); return; }
  if (!/\.zip$/.test(W().name)) { showDialog(dlg('Save as a package', `<div class="field"><label for="sv">File name</label><span style="display:flex;gap:4px;align-items:center"><input class="inp" id="sv" data-k="sv" value="${h(W().loose ? W().loose.replace(/\.xml$/, '') : 'package')}"><span class="muted">.zip</span></span><span class="help">${W().loose ? `${h(W().loose)} goes into a package. The editor makes the package list (the manifest) and the label of the item.` : 'The editor makes the package list (the manifest).'}</span></div>`, 'Save'), 'tb-save', () => { const v = $('#sv').value.trim().replace(/\.zip$/i, ''); if (!v || /[\\/:*?"<>|\s]/.test(v)) { dlgErr('Give a file name without spaces or \\ / : * ? " < > |.', 'sv'); return; } const loose = W().loose; closeDialog('xx'); W().name = v + '.zip'; if (!/^[A-Za-z_]/.test(v)) W().pkg.manifest.root.attributes.identifier = 'p-' + v; else W().pkg.manifest.root.attributes.identifier = v; S.ver++; saveCheck(loose); }, 'sv'); return; }
  saveCheck();
}
function saveCheck(loose) {
  const res = prepareSave(W()); const errs = res.problems.filter((p) => p.sev === 'error'); const warns = res.problems.filter((p) => p.sev === 'warning');
  if (!errs.length) { commitSave(res, false, loose); return; }
  const li = (p) => `<li class="${p.sev}"><span class="sev">${p.sev === 'error' ? 'Error' : 'Warning'}</span>${h(p.path === E.MANIFEST_PATH ? 'Package list' : fileOf(p.path))}: ${h(p.msg)} <span class="qn">${h(p.id)}</span></li>`;
  S.did.sawErrors = true;
  showDialog(dlg('Check before saving', `<p>${ico('err')} <b>${plural(res.files.size, 'file')} checked: ${plural(errs.length, 'error')}${warns.length ? `, ${plural(warns.length, 'warning')}` : ''}.</b></p><ul class="chklist" tabindex="0" aria-label="What the check found" data-k="chklist">${[...errs, ...warns].map(li).join('')}</ul><p class="help">With an error a test player may refuse the package, or show the question wrongly. A warning does not stop a player. Saving keeps your work either way; you can solve it later.</p>`, 'Solve it first', '<button class="btn" data-act="saveanyway" data-k="dlg-anyway">Save anyway</button>'), 'tb-save', () => {
    closeDialog('xx'); S.paneOpen = true; S.tab = 'reg'; mark(5); const fi = Math.max(0, problems().findIndex((p) => p.sev === 'error')); render('pg-' + fi); say(`Not saved. Problems lists the ${plural(errs.length, 'error')}; “Go to” shows where.`);
  });
  S.pending = { res, loose };
}
function commitSave(res, withErrors, loose) {
  const before = W(); const lost = before.lost;
  S.W = { ...before, pkg: res.pkg, saved: true, isNew: new Set(), lost: [], loose: undefined, savedFiles: res.files, report: { kind: 'save', name: before.name, done: res.done.map((m) => (DONE[m.code] ? DONE[m.code](m.params) : null)).filter(Boolean), lost, errors: res.problems.filter((p) => p.sev === 'error'), warnings: res.problems.filter((p) => p.sev === 'warning').length, count: res.files.size } };
  S.undo = []; S.redo = []; S.ver++; S.tab = 'report'; if (withErrors) mark(5); if (loose) mark(6);
  clampGrid(); render('report'); say(`${before.name} saved: ${plural(res.files.size, 'file')}, QTI 3.0.1${withErrors ? `, with ${plural(S.W.report.errors.length, 'error')}` : ''}.`);
}

// --- the report -----------------------------------------------------------------------------------------------------
function reportHtml() {
  const r = W().report; const ul = (a) => (a.length ? `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>` : '');
  if (!r) return `<div class="report" id="report" tabindex="0" data-k="report" role="region" aria-label="Report"><article><h2>Report</h2><p class="lead">Nothing was opened or saved yet. When you open a package, this page says what the editor changed, what it keeps untouched and what it cannot store.</p></article></div>`;
  const ps = problems().filter((p) => p.sev !== 'note'); const errs = ps.filter((p) => p.sev === 'error').length;
  let body;
  if (r.kind === 'save') {
    body = `<h2>${h(r.name)} saved</h2><p class="lead">${plural(r.count, 'file')} written as QTI 3.0.1 (content package 3.0.1). Every file was checked against the rules before writing.</p>
    <h3>${ico(r.errors.length ? 'err' : 'ok')} Check</h3>${r.errors.length ? `<p>Saved with ${plural(r.errors.length, 'error')}: a test player may refuse the package.</p>${ul(r.errors.map((p) => `${h(fileOf(p.path))}: ${h(p.msg)}`))}` : `<p class="none">No errors${r.warnings ? `, ${plural(r.warnings, 'warning')} (see Problems)` : ''}.</p>`}
    <h3>${ico('list')} What the editor wrote for you</h3>${r.done.length ? ul(r.done.map(h)) : '<p class="none">The package list was already complete.</p>'}<p class="help">The label of every item (kind of question, scoring, feedback, title, language) is written again from the item itself.</p>
    ${r.lost.length ? `<h3>${ico('warn')} Not in the saved package</h3><p>QTI 3.0.1 has no place for this. The files themselves are saved; what linked them is not. Note it somewhere else if you need it.</p>${lostHtml(r.lost)}` : ''}`;
  } else if (r.kind === 'loose') {
    body = `<h2>${h(r.name)} opened</h2><p class="lead">This is a single item, not a package. It is opened in a new package that is not saved yet.</p><h3>${ico('info')} What that means</h3><ul><li>The item is unchanged.</li><li>When you save, the editor makes the package: a zip with the item, the package list (the manifest) and the label of the item.</li><li>Pictures and shared texts you add go into the same package.</li></ul><p><button class="btn" data-act="save" data-k="rep-save">Save as a package…</button> <button class="btn" data-act="regtab" data-k="rep-reg">Show the register</button></p>`;
  } else {
    body = `<h2>${h(r.name)} opened</h2><p class="lead">${r.from === '3.0.1' ? 'A QTI 3.0.1 package. Nothing had to be brought up to date.' : `Made with QTI ${h(r.from)}. The editor works in 3.0.1 and saves in 3.0.1; your zip file is not touched until you save.`} ${plural(allRows().length - 1, 'file')}.</p>
    <h3>${ico('ok')} Brought up to date (${r.updated.length})</h3>${r.updated.length ? ul(r.updated.map(h)) : '<p class="none">Nothing.</p>'}
    <h3>${ico('info')} Kept as it is, without a screen for it (${r.kept.length})</h3>${r.kept.length ? `<p>The editor does not show these, and saves them back unchanged.</p>${ul(r.kept.map(h))}` : '<p class="none">Nothing.</p>'}
    <h3>${ico(r.lost.length ? 'warn' : 'ok')} Cannot be stored in QTI 3.0.1 (${r.lost.length})</h3>${r.lost.length ? `<p>It stays in memory while the package is open, and is not written when you save. The files themselves stay.</p>${lostHtml(r.lost)}` : '<p class="none">Nothing.</p>'}
    <h3>${ico(r.differs.length ? 'warn' : 'ok')} Labels that say something else than the item (${r.differs.length})</h3>${r.differs.length ? `<p>The label of an item (kind of question, scoring) is made from the item. These labels were filled in by hand or by another tool and do not match. The editor writes what the item says when you save.</p><table><thead><tr><th scope="col">Item</th><th scope="col">What</th><th scope="col">Label said</th><th scope="col">Item says</th></tr></thead><tbody>${r.differs.map((d) => `<tr><td>${h(fileOf(d.path))}</td><td>${h(FIELD[d.field] || d.field)}</td><td>${h(sayVal(d.found))}</td><td>${h(sayVal(d.item))}</td></tr>`).join('')}</tbody></table>` : '<p class="none">None.</p>'}
    <h3>${ico(errs ? 'err' : ps.length ? 'warn' : 'ok')} Problems (${ps.length})</h3>${ps.length ? `<p>${plural(errs, 'error')}, ${plural(ps.length - errs, 'warning')}. The package is open all the same; nothing is refused as long as it can be read.</p><p><button class="btn" data-act="pane" data-k="rep-probs">Show the problems</button> <button class="btn" data-act="regtab" data-k="rep-reg">Show the register</button></p>` : '<p class="none">None.</p><p><button class="btn" data-act="regtab" data-k="rep-reg">Show the register</button></p>'}`;
  }
  return `<div class="report" id="report" tabindex="0" data-k="report" role="region" aria-label="Report">${`<article>${body}</article>`}</div>`;
}
const DRD = { accessMode: 'How you take it in', accessModeAdapted: 'Adapted from', adaptationType: 'Kind of adaptation', isAdaptationOf: 'Is an adaptation of', languageOfAdaptation: 'Language of the adaptation', hazard: 'Hazard', displayTransformability: 'Display can change' };
const lostHtml = (lost) => `<ul>${lost.map((l) => `<li><b>${h(fileOf(l.path))}</b> had ${h(l.variantOf)} as its variant${l.fields.length ? `: ${l.fields.map(([k, v]) => `${h(DRD[k] || k)}: ${h(v)}`).join('; ')}` : ''}.</li>`).join('')}</ul>`;

// --- properties -----------------------------------------------------------------------------------------------------
const sec = (id, title, body, open = true) => `<details class="sec" ${(S.secOpen[id] ?? open) ? 'open' : ''} data-sec="${id}"><summary data-k="sum-${id}">${ico('chev', 'i chev')}${h(title)}</summary><div class="secbody">${body}</div></details>`;
const AUTO = '<span class="tag autot">automatic</span>';
function propsHtml() {
  if (S.tab !== 'reg') return `<p class="help" style="padding:10px">${S.tab === 'report' ? 'The report says what opening and saving did. It changes nothing.' : 'Read-only. The editor writes this file.'}</p>`;
  const rs = selRows(); const r = curRow(); if (!r) return '<p class="help" style="padding:10px">No row selected.</p>';
  if (rs.length > 1) return `<div class="ptitle"><b>${rs.length} rows</b></div><p class="help" style="padding:0 10px">Enter in the register changes “${COLS[S.g.c][1]}” for all of them. ${KEY('Ctrl+D')} gives the rows below what the first one has.</p>`;
  const usedSec = r.usedBy.length ? sec('used', r.state === 'missing' ? 'Needed by' : 'Used by', `<ul class="plain">${r.usedBy.map((p, i) => `<li><button class="link" data-act="gorow" data-v="${h(p)}" data-k="ub-${i}">${h(fileOf(p))}</button></li>`).join('')}</ul>`) : '';
  if (r.state === 'missing') return `<div class="ptitle"><b>${h(r.name)}</b><span class="muted">Missing</span></div><p class="errbox" style="margin:0 10px 8px">${ico('err')} ${h(r.path)} is not in the package.</p>${usedSec}<p style="padding:0 10px"><button class="btn" data-act="missing" data-v="${h(r.path)}" data-k="pr-solve">Solve…</button></p>`;
  const f = firstLom(r); const langs = f?.languages || []; const lang = S.mdLang && langs.includes(S.mdLang) ? S.mdLang : labelLang(r); const isDoc = ['item', 'stim', 'test'].includes(r.kind); const own = labelLang(r); const docLang = r.kind === 'pkg' ? langs[0] || '' : r.lang || '';
  const ro = (id, label, val, q) => `<div class="field"><span class="lbl" id="${id}-l">${label}</span><span aria-labelledby="${id}-l">${val}</span>${q ? `<span class="qn">${q}</span>` : ''}</div>`;
  const inp = (id, label, val, q, help = '') => `<div class="field"><label for="${id}">${label}</label><input class="inp" id="${id}" data-k="${id}" value="${h(val)}">${help ? `<span class="help">${help}</span>` : ''}<span class="qn">${q}</span></div>`;
  let about = '';
  if (r.owner) {
    const other = lang !== own;
    about = sec('about', 'About', `${langs.length > 1 || S.mdLang ? `<div class="field"><label for="md-lang">Label in</label><select class="sel" id="md-lang" data-k="md-lang">${[...new Set([own, ...langs])].map((c) => `<option value="${h(c)}" ${c === lang ? 'selected' : ''}>${h(langName(c) || 'no language')}</option>`).join('')}</select><span class="help">One label, with a text per language (ADR 0041).</span></div>` : ''}
      ${inp('md-title', other ? `Title in ${langName(lang)}` : 'Title', other ? f?.title[lang] || '' : cellText(r, 'title') || '', isDoc && !other ? 'title · lom:general/title' : 'lom:general/title', isDoc && !other ? 'Kept in the file; the label follows.' : '')}
      ${!other && (isDoc || r.kind === 'pkg') ? `<div class="field"><label for="md-lg">${r.kind === 'pkg' ? 'Content language' : 'Language'}</label><select class="sel" id="md-lg" data-k="md-lg"><option value="">(not set)</option>${LANGS.map(([c, n]) => `<option value="${c}" ${c === docLang ? 'selected' : ''}>${n} (${c})</option>`).join('')}${docLang && !LANGS.some((l) => l[0] === docLang) ? `<option selected>${h(docLang)}</option>` : ''}</select>${r.kind === 'pkg' ? `<span class="help">New items and shared texts get this language. ${langs.length > 1 ? `Also used in this package: ${langs.slice(1).map(langName).join(', ')} ${AUTO}` : 'Other languages the files use are added by themselves.'}</span>` : ''}<span class="qn">${r.kind === 'pkg' ? 'lom:general/language (first value, ADR 0038)' : 'xml:lang · lom:general/language'}</span></div>` : ''}
      ${inp('md-desc', 'Description', f?.description[lang] || '', 'lom:general/description')}${inp('md-kw', 'Keywords', (f?.keywords[lang] || []).join(', '), 'lom:general/keyword', 'With a comma between them.')}
      <p><button class="btn small" data-act="addlang" data-k="md-addlang">Add a label in another language…</button></p>`);
  }
  const rights = r.owner ? sec('rights', 'Made by and rights', `${inp('md-auth', 'Authors', (f?.authors || []).join(', '), 'lom:lifeCycle/contribute (author)', 'Names, with a comma between them.')}
      <div class="field"><span class="lbl">Copyright</span><label class="chk"><input type="checkbox" data-k="md-copy" ${f?.copyright ? 'checked' : ''}>Copyright or other restrictions apply</label><span class="qn">lom:rights/copyrightAndOtherRestrictions</span></div>
      ${inp('md-rights', 'Licence or terms', f?.rights[lang] || '', 'lom:rights/description', 'For example CC BY-SA 4.0.')}
      <div class="field"><label for="md-status">Status</label><select class="sel" id="md-status" data-k="md-status">${[['', '(not set)'], ['draft', 'Draft'], ['final', 'Final'], ['revised', 'Revised'], ['unavailable', 'Not available']].map(([v, l]) => `<option value="${v}" ${(f?.status || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="qn">lom:lifeCycle/status</span></div>
      ${inp('md-ver', 'Version', f ? pick(f.version, lang) : '', 'lom:lifeCycle/version')}
      ${r.kind === 'item' || r.kind === 'test' ? `<div class="field"><label for="md-lrt">Kind of material</label><select class="sel" id="md-lrt" data-k="md-lrt">${[['', '(not set)'], ['exercise', 'Exercise'], ['questionnaire', 'Questionnaire']].map(([v, l]) => `<option value="${v}" ${(f?.learningResourceType || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="help">QTI allows these two here.</span><span class="qn">lom:educational/learningResourceType</span></div>` : ''}`, false) : '';
  const goals = r.owner ? goalsOf(W(), r.owner) : [];
  const goalSec = r.owner ? sec('goals', `Learning goals (${goals.length})`, `${goals.length ? `<ul class="goals">${goals.map((g, i) => `<li><span>${h(g.label || g.guid)}</span><button class="btn small" data-act="goaldel" data-v="${i}" data-k="gd-${i}" aria-label="Remove the goal ${h(g.label || g.guid)}">Remove</button><span class="uri">${h(g.uri || g.guid)}${g.provider ? ` · ${h(g.provider)}` : ''}</span></li>`).join('')}</ul>` : '<p class="help">None yet.</p>'}<p><button class="btn small" data-act="goal" data-k="pr-goal">Add a learning goal…</button></p><span class="qn">csm:curriculumStandardsMetadataSet</span>`) : '';
  let auto = '';
  if (r.kind === 'item' && r.res) {
    const d = derivedOf(W(), r); const found = qtiMetaOf(W(), r); const yes = (b) => (b ? 'Yes' : 'No');
    const rows2 = [['Identifier', r.id], ['Title', r.title], ['Language', r.lang ? langName(r.lang) : 'not set'], ['Format', FORMAT.item], ['Kind of question', d.interactionType.map((t) => t.replace(/Interaction$/, '')).join(', ') || 'none'], ['Feedback', { none: 'None', adaptive: 'Adaptive', nonadaptive: 'Yes' }[d.feedbackType] || '—'], ['Solution available', yes(d.solutionAvailable)], ['Time dependent', yes(d.timeDependent)], ['Template item', yes(d.itemTemplate)], ['More than one question', yes(d.composite)], ['Scored by', d.scoringMode.includes('responseprocessing') ? 'The rules in the item' : 'Not by the item']];
    if (d.toolName) rows2.push(['Made with', `${d.toolName} ${d.toolVersion || ''}`]);
    const manual = found?.scoringMode || [];
    auto = sec('auto', 'Automatic', `<div class="autobox" role="group" aria-label="Automatic label">${AUTO}<dl>${rows2.map(([a, b]) => `<dt>${a}</dt><dd>${h(b)}</dd>`).join('')}</dl></div><p class="help">The editor reads these from the item every time you save. You cannot change them here: change the item, and the label follows.</p>
      <div class="field"><span class="lbl">Also scored by</span><span><label class="chk"><input type="checkbox" data-k="md-human" ${manual.includes('human') ? 'checked' : ''}>A person</label><br><label class="chk"><input type="checkbox" data-k="md-ext" ${manual.includes('externalmachine') ? 'checked' : ''}>Another program</label></span><span class="help">The item cannot say this itself.</span><span class="qn">qtim:scoringMode human · externalmachine</span></div>
      ${inp('md-vendor', 'Maker of the tool', found?.toolVendor || '', 'qtim:toolVendor', 'Optional.')}<span class="qn">qtim:qtiMetadata · lom:general/identifier, title, language · lom:technical/format</span>`);
  } else if (isDoc && r.res) auto = sec('auto', 'Automatic', `<div class="autobox" role="group" aria-label="Automatic label">${AUTO}<dl><dt>Identifier</dt><dd>${h(r.id)}</dd><dt>Title</dt><dd>${h(r.title)}</dd><dt>Language</dt><dd>${r.lang ? langName(r.lang) : 'not set'}</dd><dt>Format</dt><dd>${FORMAT[r.kind]}</dd></dl></div><p class="help">These follow the file itself.</p>`);
  else if (r.kind === 'pkg') auto = sec('auto', 'Automatic', `<div class="autobox" role="group" aria-label="Automatic">${AUTO}<dl><dt>Kind of package</dt><dd>QTI Package</dd><dt>Version</dt><dd>3.0.1</dd><dt>Package list</dt><dd>${E.getResources(W().pkg.manifest.root).length} entries, kept by the editor</dd></dl></div><p class="help">The editor writes the package list (the manifest) itself: which files there are and which file needs which.</p><p><button class="btn small" data-act="manifest" data-k="pr-manifest">Show the manifest</button></p>`);
  const kept = r.owner ? keptOf(W(), r.owner) : []; const lost = W().lost.filter((l) => l.path === r.path);
  const keptSec = kept.length || lost.length ? sec('kept', 'Kept as it is', `${kept.length ? `<p class="help">In the file you opened, without a screen in this editor. Saved back unchanged.</p><ul class="plain">${kept.map((k) => `<li>${h(k)}</li>`).join('')}</ul>` : ''}${lost.length ? `<p class="help">${ico('warn')} Cannot be stored in QTI 3.0.1; not written when you save:</p>${lostHtml(lost)}` : ''}`, false) : '';
  const res = r.kind === 'pkg' ? null : resListing(W(), r.path);
  const listSec = res ? sec('list', 'In the package list', res.length ? res.map((x) => `<dl class="autobox" style="display:grid;grid-template-columns:auto 1fr;gap:2px 10px"><dt>Entry</dt><dd class="mono">${h(x.identifier)}</dd><dt>Type</dt><dd class="mono">${h(x.type)}</dd><dt>Files</dt><dd class="mono">${x.files.map(h).join('<br>')}</dd>${x.dependencies.length ? `<dt>Needs</dt><dd class="mono">${x.dependencies.map(h).join(', ')}</dd>` : ''}</dl>`).join('') + '<p class="help">Written by the editor. “Show the manifest” in the View menu shows the whole list.</p>' : '<p class="help">No entry names this file.</p>', false) : '';
  const unusedBox = r.state === 'unused' ? `<p class="help" style="padding:0 10px">${ico('info')} ${r.isNew ? 'Added, not used yet. It is saved with the package.' : 'Nothing uses this file.'}${probsOf(r.path).some((p) => p.kind === 'unused') ? ` <button class="btn small" data-act="keep" data-v="${h(r.path)}" data-k="pr-keep">Keep it</button> <button class="btn small" data-act="rmrow" data-k="pr-remove">Remove it</button>` : ''}</p>` : '';
  return `<div class="ptitle"><b>${h(r.name)}</b><span class="muted">${KINDS[r.kind]}${r.folder ? ` · ${h(r.folder)}` : ''}</span></div>${unusedBox}${about}${goalSec}${auto}${rights}${usedSec}${keptSec}${listSec}`;
}

// --- problems pane, views, menus, render ------------------------------------------------------------------------------
function problemsHtml() {
  const ps = problems(); if (!ps.length) return `<p class="empty">${ico('ok')} No problems.</p>`;
  return `<ul class="plist">${ps.map((p, i) => `<li class="${p.sev}"><span class="sev">${ico(p.sev === 'error' ? 'err' : p.sev === 'warning' ? 'warn' : 'info')}${p.sev === 'error' ? 'Error' : p.sev === 'warning' ? 'Warning' : 'Note'}</span><span class="pm"><b>${h(p.file ? fileOf(p.file) : 'Package list')}</b> · ${h(p.msg)} <span class="qn">${h(p.id)} · ${h(p.spec || '')}</span></span><button class="btn small" data-act="goto" data-v="${i}" data-k="pg-${i}">Go to</button>${p.kind === 'missing' ? `<button class="btn small" data-act="fix" data-v="${i}" data-k="pf-${i}">Solve…</button>` : p.kind === 'unused' ? `<button class="btn small" data-act="fix" data-v="${i}" data-k="pf-${i}">Keep it</button><button class="btn small" data-act="fix2" data-v="${i}" data-k="pr-${i}">Remove it</button>` : p.kind === 'dep' ? `<button class="btn small" data-act="fix" data-v="${i}" data-k="pf-${i}">Complete the package list</button>` : p.kind === 'differs' ? `<button class="btn small" data-act="fix" data-v="${i}" data-k="pf-${i}">Use what the item says</button>` : p.kind === 'nolang' ? `<button class="btn small" data-act="fix" data-v="${i}" data-k="pf-${i}">${h(p.fixLabel)}</button>` : p.kind === 'pkglang' ? `<button class="btn small" data-act="fix" data-v="${i}" data-k="pf-${i}">Add to the label of the package</button>` : p.kind === 'lost' ? `<button class="btn small" data-act="reporttab" data-k="pf-${i}">Read the report</button>` : ''}</li>`).join('')}</ul>`;
}
function gotoRow(path, col = 0) { S.tab = 'reg'; S.view = 'all'; S.filter = ''; const i = regModel().rows.findIndex((r) => r.path === path); if (i < 0) { say('That file is not in the register.'); return false; } S.g = { r: i, c: col, r2: i }; render(backK()); return true; }
function fixProblem(i, second) {
  const p = problems()[i]; if (!p) return;
  if (p.kind === 'missing') { gotoRow(p.file); missingDialog(p.file); return; }
  if (p.kind === 'unused' && second) { change(() => E.removeFile(W().pkg, p.file)); S.did.unused = true; if (S.did.missing) mark(3); clampGrid(); render('tab-problems'); say(`${fileOf(p.file)} removed from the package.`); return; }
  if (p.kind === 'unused') { change(() => listFile(W(), p.file)); S.did.unused = true; if (S.did.missing) mark(3); render('tab-problems'); say(`${fileOf(p.file)} stays in the package. The register says “Not used”.`); return; }
  if (p.kind === 'dep') { let msgs; change(() => { msgs = E.finalizePackage(W().pkg, { prune: false }); }); render('tab-problems'); say(`The package list is complete again: ${plural(msgs.length, 'addition')}.`); return; }
  if (p.kind === 'nolang') { const r = allRows().find((x) => x.path === p.file); const l = allRows()[0].lang.split(', ')[0]; change(() => setLang(r, l)); render('tab-problems'); say(`${r.name} is now in ${langName(l)}, the content language of the package.`); return; }
  if (p.kind === 'pkglang') { change(() => syncPackageLanguages(W())); render('tab-problems'); say(`The label of the package now names every language its files use: ${allRows()[0].lang}.`); return; }
  if (p.kind === 'differs') { change(() => syncAutomatic(W(), p.file)); render('tab-problems'); say(`The label of ${fileOf(p.file)} now says what the item says.`); }
}
function pkgHtml() {
  const rows = allRows();
  return `<div class="pkghead" id="pkghead">Package</div><div class="pkgfilter"><label class="sr" for="pkgf">Filter the register</label><input class="inp" id="pkgf" data-k="pkgf" value="${h(S.filter)}" placeholder="Filter on name or title"></div><div class="pkglist"><h3 id="pk-v">Show</h3><ul class="viewlist" aria-labelledby="pk-v">${VIEWS.map((v) => (v ? `<li><button class="pkgf" data-act="view" data-v="${v[0]}" data-k="vw-${v[0]}" aria-current="${S.view === v[0]}">${ico(v[2])}<span class="pn">${v[1]}</span><span class="cnt">${rows.filter((r) => r.kind !== 'pkg' && v[3](r)).length}</span></button></li>` : '<li class="sep" aria-hidden="true"></li>')).join('')}</ul></div>`;
}
const MENUS = () => [
  ['File', [['Open…', 'open', 'Ctrl+O'], ['Save the package', 'save', 'Ctrl+S'], ['Report of opening and saving', 'reporttab', 'Ctrl+Shift+R']]],
  ['Edit', [['Undo', 'undo', 'Ctrl+Z'], ['Redo', 'redo', 'Ctrl+Y'], ['Rename or move…', 'rename', 'F2'], ['Same as the row above', 'grid-fill', 'Ctrl+D'], ['Remove from the package…', 'rmrow', 'Delete']]],
  ['View', [['The register', 'regtab'], ['Problems', 'pane'], ['Show the manifest (read-only)', 'manifest'], ['Show the QTI of the selected file (read-only)', 'xmlrow'], [document.body.classList.contains('show-qn') ? 'Hide the QTI names' : 'Show the QTI names', 'qn']]],
  ['Package', [['Add files…', 'add'], ['New item', 'none', '', 'File › New › Item (step 1 and 2). Not in this prototype.'], ['New test', 'none', '', 'Step 8. Not in this prototype.'], ['Add a learning goal…', 'goal'], ['Complete the package list', 'complete']]],
];
function menubarHtml() { return MENUS().map(([t], i) => `<li role="none"><button class="mtop" role="menuitem" aria-haspopup="menu" aria-expanded="${S.menu === i}" data-act="menu" data-v="${i}" data-k="menu-${i}" tabindex="${i === 0 ? 0 : -1}">${t}</button>${S.menu === i ? `<ul class="menu" role="menu" aria-label="${t}">${MENUS()[i][1].map(([l, a, k, off], j) => `<li role="none"><button class="mi" role="menuitem" data-act="mi" data-v="${a}" data-k="mi-${i}-${j}" tabindex="-1" ${off ? `aria-disabled="true" title="${h(off)}"` : ''}><span>${l}</span>${k ? `<kbd>${KEY(k)}</kbd>` : ''}</button></li>`).join('')}</ul>` : ''}</li>`).join(''); }
function toolbarHtml() {
  return `<button class="tbtn" data-act="open" data-k="tb-open" title="Open (${KEY('Ctrl+O')})">${ico('open')}Open…</button><button class="tbtn" data-act="save" data-k="tb-save" title="Save the package (${KEY('Ctrl+S')})">${ico('save')}Save</button><span class="tb-sep"></span><button class="tbtn" data-act="undo" data-k="tb-undo" aria-label="Undo" title="Undo (${KEY('Ctrl+Z')})">${ico('undo')}</button><button class="tbtn" data-act="redo" data-k="tb-redo" aria-label="Redo" title="Redo (${KEY('Ctrl+Y')})">${ico('redo')}</button><span class="tb-sep"></span><button class="tbtn" data-act="add" data-k="tb-add">${ico('plus')}Add files…</button><button class="tbtn" data-act="rename" data-k="tb-rename" title="Rename or move (F2)">Rename…</button>`;
}
function render(focusK) {
  const ae = document.activeElement; const keep = focusK || (ae && ae.dataset && ae.dataset.k); const ps = problems().filter((p) => p.sev !== 'note'); const notes = problems().length - ps.length;
  $('#wtitle').textContent = `${W().name}${/\.zip$/.test(W().name) ? (W().saved ? '' : ' · Changed') : ' · Not saved yet'} — QTI Editor`;
  $('#menubar').innerHTML = menubarHtml(); $('#toolbar').innerHTML = toolbarHtml(); $('#pkg').innerHTML = pkgHtml();
  const tabs = [['reg', ico('grid') + 'Register'], ['report', ico('list') + 'Report'], ...(S.xmlOf !== null ? [['xml', h(S.xmlOf ? fileOf(S.xmlOf) : 'imsmanifest.xml')]] : [])];
  $('#doctabs').innerHTML = tabs.map(([t, l]) => `<button role="tab" class="doctab" aria-selected="${t === S.tab}" tabindex="${t === S.tab ? 0 : -1}" data-act="tab" data-v="${t}" data-k="doc-${t}">${l}</button>`).join('');
  const xmlText = () => (S.xmlOf ? E.bytesToText(W().pkg.files.get(S.xmlOf) || new Uint8Array()) : E.writeManifest(W().pkg.manifest, { pretty: true }).xml);
  const main = S.tab === 'xml' ? `<div class="desk xmlv"><pre class="xml" tabindex="0" data-k="xmlpre" aria-label="${S.xmlOf ? 'QTI of ' + h(S.xmlOf) : 'The manifest of the package'}, read-only">${h(xmlText())}</pre></div>` : S.tab === 'report' ? reportHtml() : regHtml();
  const pane = S.paneOpen ? `<section class="pane" aria-label="Problems"><div class="panetabs"><div class="tabl" role="tablist" aria-label="Overview"><button role="tab" class="sheettab" id="tab-problems" data-k="tab-problems" aria-selected="true" aria-controls="panebody" tabindex="0">Problems (${ps.length})${notes ? ` · ${plural(notes, 'note')}` : ''}</button></div><span class="grow"></span><button class="tbtn" data-act="closepane" data-k="pane-x" aria-label="Close Problems">×</button></div><div class="panebody" id="panebody" role="tabpanel" aria-labelledby="tab-problems">${problemsHtml()}</div></section>` : '';
  $('#docbody').innerHTML = `<div class="mainarea">${main}</div>${pane}`;
  $('#side').innerHTML = `<div class="sidehead" id="sidehead">Properties</div><div class="sidebody">${propsHtml()}</div>`;
  const errs = ps.filter((p) => p.sev === 'error').length; const rows = allRows(); const cnt = (k) => rows.filter((r) => r.kind === k && r.state !== 'missing').length;
  $('#status').innerHTML = `<button data-act="pane" data-k="st-prob">${ico(ps.length ? (errs ? 'err' : 'warn') : 'ok')}${ps.length ? plural(ps.length, 'problem') : 'No problems'}</button><span>${plural(cnt('item'), 'item')} · ${plural(cnt('stim'), 'shared text')} · ${plural(rows.filter((r) => ['pic', 'sound', 'video', 'style'].includes(r.kind) && r.state !== 'missing').length, 'media file')}</span><span class="grow" id="smsg"></span><span>QTI 3.0.1</span>`;
  for (const n of Object.keys(S.did)) if (/^\d$/.test(n)) $('#p' + n).classList.add('done');
  const el = keep && $(`[data-k="${CSS.escape(keep)}"]`);
  if (el) { el.focus(); if (el.tagName === 'INPUT' && (el.type === 'text' || !el.getAttribute('type'))) el.setSelectionRange(el.value.length, el.value.length); }
  if (!$('#scrim') && (!el || document.activeElement !== el)) focusMain();
}
function focusMain() { const k = S.tab === 'xml' ? 'xmlpre' : S.tab === 'report' ? 'report' : allRows().length === 1 ? 'empty-open' : backK(); const el = $(`[data-k="${CSS.escape(k)}"]`) || $('[data-k="empty-open"]') || $('[data-k="tb-open"]'); el.focus(); }

// --- events ---------------------------------------------------------------------------------------------------------
function act(a, v, el) {
  if (el && el.getAttribute('aria-disabled') === 'true') { say(el.title || 'Not available here.'); return; }
  switch (a) {
    case 'tab': S.tab = v; render('doc-' + v); break;
    case 'regtab': S.tab = 'reg'; render(); focusMain(); break;
    case 'reporttab': S.tab = 'report'; render('report'); say('Report: what opening and saving did.'); break;
    case 'menu': S.menu = S.menu === +v ? null : +v; render(S.menu === null ? 'menu-' + v : `mi-${v}-0`); break;
    case 'mi': S.menu = null; render(); focusMain(); act(v); break;
    case 'undo': restore(S.undo, S.redo); break;
    case 'redo': restore(S.redo, S.undo); break;
    case 'open': openDialog(); break;
    case 'add': addDialog(); break;
    case 'save': saveFlow(); break;
    case 'saveanyway': { const p = S.pending; closeDialog('xx'); commitSave(p.res, true, p.loose); break; }
    case 'dlgok': if (S.dlg) S.dlg(); break;
    case 'dlgclose': closeDialog(); break;
    case 'rename': if (S.tab !== 'reg') { S.tab = 'reg'; render(); } S.g.c = 0; render(backK()); renameDialog(); break;
    case 'rmrow': if (S.tab !== 'reg') { S.tab = 'reg'; render(); focusMain(); } removeFiles(); break;
    case 'grid-fill': gridFill(); break;
    case 'goal': if (S.tab !== 'reg') { S.tab = 'reg'; render(); focusMain(); } goalDialog(); break;
    case 'goaldel': { const r = curRow(); const cs = E.readCurriculumStandards(W().pkg, r.owner); const g = cs.goals[+v]; change(() => E.setCurriculumStandards(W().pkg, r.owner, { ...cs, goals: cs.goals.filter((_, i) => i !== +v) })); render('pr-goal'); say(`Learning goal removed: ${g.label || g.guid}.`); break; }
    case 'addlang': addLangDialog(); break;
    case 'missing': missingDialog(v); break;
    case 'keep': { const i = problems().findIndex((p) => p.kind === 'unused' && p.file === v); if (i >= 0) { fixProblem(i); focusMain(); } break; }
    case 'view': S.view = v; S.g = { r: 0, c: 0, r2: 0 }; S.tab = 'reg'; render('vw-' + v); say(`${VIEWS.find((x) => x && x[0] === v)[1]}: ${plural(regModel().rows.filter((r) => r.kind !== 'pkg').length, 'row')}.`); break;
    case 'sort': S.sort = { k: v, dir: S.sort.k === v ? -S.sort.dir : 1 }; render(backK()); say(`Sorted by ${COLS.find((c) => c[0] === v)[1].toLowerCase()}, ${S.sort.dir > 0 ? 'A to Z' : 'Z to A'}.`); break;
    case 'gorow': if (gotoRow(v)) say(`${fileOf(v)} in the register.`); break;
    case 'pane': S.paneOpen = true; render('tab-problems'); break;
    case 'closepane': S.paneOpen = false; render(); focusMain(); break;
    case 'manifest': S.xmlOf = ''; S.tab = 'xml'; render('xmlpre'); say('The manifest of the package, read-only. The editor writes it.'); break;
    case 'xmlrow': { const r = curRow(); if (!r || r.kind === 'pkg' || !/\.xml$/.test(r.path) || r.state === 'missing') { act('manifest'); break; } S.xmlOf = r.path; S.tab = 'xml'; render('xmlpre'); say(`The QTI of ${r.name}, read-only.`); break; }
    case 'qn': document.body.classList.toggle('show-qn'); render(); say(document.body.classList.contains('show-qn') ? 'QTI names shown in Properties and Problems.' : 'QTI names hidden.'); break;
    case 'complete': { let msgs; change(() => { msgs = E.finalizePackage(W().pkg); }); render(); focusMain(); say(msgs.length ? `The package list is brought up to date: ${plural(msgs.length, 'change')}.` : 'The package list was already complete.'); break; }
    case 'fix': fixProblem(+v); break;
    case 'fix2': fixProblem(+v, true); break;
    case 'goto': { const p = problems()[+v]; if (p && p.file) gotoRow(p.file, 7); else act('manifest'); break; }
    case 'none': break;
  }
}
function addLangDialog() {
  const r = curRow(); const f = firstLom(r); const have = new Set([labelLang(r), ...(f?.languages || [])]);
  showDialog(dlg(`Label of ${r.name} in another language`, `<div class="field"><label for="al">Language</label><select class="sel" id="al" data-k="al">${LANGS.filter(([c]) => !have.has(c)).map(([c, n]) => `<option value="${c}">${n} (${c})</option>`).join('')}</select><span class="help">Title, description, keywords and licence get a text in this language too. It stays one label: a search in either language finds the same file.</span></div><div class="field"><label for="alt">Title in that language</label><input class="inp" id="alt" data-k="alt"></div>`, 'Add'), 'md-addlang', () => {
    const c = $('#al').value; const t = $('#alt').value.trim(); if (!t) { dlgErr('Give the title in that language.', 'alt'); return; }
    change(() => { const g = firstLom(r); E.setLom(W().pkg, r.owner, { languages: [...new Set([...(g?.languages || []), labelLang(r), c].filter(Boolean))], title: { ...(g?.title || {}), ...(r.title !== undefined && !(g?.title || {})[labelLang(r)] ? { [labelLang(r)]: r.title } : {}), [c]: t } }); });
    S.mdLang = c; done(`The label has a ${langName(c)} text now. “Label in” chooses which language you see.`, 'md-title');
  }, 'al');
}
function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (S.menu !== null && !e.target.closest('.menubar')) { S.menu = null; render(); }
  if (b) { e.preventDefault(); act(b.dataset.act, b.dataset.v, b); return; }
  const cell = e.target.closest('[data-r]'); if (cell && cell.closest('#grid')) gridSet(+cell.dataset.r, +cell.dataset.c, e.shiftKey);
}
function onInput(e) { const t = e.target; if (t.dataset.k === 'pkgf') { S.filter = t.value; S.g = { r: 0, c: 0, r2: 0 }; S.tab = 'reg'; render('pkgf'); } }
function onChange(e) {
  const t = e.target; const k = t.dataset.k || ''; if (t.closest('#scrim') || !k.startsWith('md-')) return;
  const r = curRow(); const f = firstLom(r); const lang = S.mdLang && (f?.languages || []).includes(S.mdLang) ? S.mdLang : labelLang(r); const own = labelLang(r); let msg = '';
  const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean); const loc = (old, v) => { const o = { ...(old || {}) }; if (v) o[lang] = v; else delete o[lang]; return o; };
  if (k === 'md-lang') { S.mdLang = t.value; render('md-lang'); say(`The label in ${langName(t.value)}.`); return; }
  if (k === 'md-title') { const v = t.value.trim(); if (lang === own) { if (!v && r.title !== undefined) { t.setAttribute('aria-invalid', 'true'); say('An item needs a title.'); return; } change(() => setTitle(r, v)); if (r.kind === 'item') { S.did['t:' + r.path] = true; checkPath4(r); } } else change(() => E.setLom(W().pkg, r.owner, { title: loc(f?.title, v) })); msg = `Title: ${v}.`; }
  else if (k === 'md-lg') { change(() => setLang(r, t.value)); if (r.kind === 'item' && t.value) { S.did['l:' + r.path] = true; checkPath4(r); } msg = t.value ? `Language: ${langName(t.value)}.` : 'No language.'; }
  else if (k === 'md-desc') { change(() => E.setLom(W().pkg, r.owner, { description: loc(f?.description, t.value.trim()) })); msg = 'Description changed.'; }
  else if (k === 'md-kw') { change(() => setKeywords(r, list(t.value), lang)); msg = `${plural(list(t.value).length, 'keyword')}.`; }
  else if (k === 'md-auth') { change(() => E.setLom(W().pkg, r.owner, { authors: list(t.value) })); msg = `${plural(list(t.value).length, 'author')}.`; }
  else if (k === 'md-copy') { change(() => E.setLom(W().pkg, r.owner, { copyright: t.checked })); msg = t.checked ? 'Copyright applies.' : 'No copyright or other restrictions.'; }
  else if (k === 'md-rights') { change(() => E.setLom(W().pkg, r.owner, { rights: loc(f?.rights, t.value.trim()) })); msg = 'Licence changed.'; }
  else if (k === 'md-status') { change(() => E.setLom(W().pkg, r.owner, { status: t.value || undefined })); msg = `Status: ${t.value || 'not set'}.`; }
  else if (k === 'md-ver') { change(() => E.setLom(W().pkg, r.owner, { version: loc(f?.version, t.value.trim()) })); msg = `Version: ${t.value.trim() || 'not set'}.`; }
  else if (k === 'md-lrt') { change(() => E.setLom(W().pkg, r.owner, { learningResourceType: t.value || undefined })); msg = `Kind of material: ${t.value || 'not set'}.`; }
  else if (k === 'md-human' || k === 'md-ext' || k === 'md-vendor') { const modes = [$('[data-k="md-human"]').checked && 'human', $('[data-k="md-ext"]').checked && 'externalmachine'].filter(Boolean); change(() => E.refreshItemMetadata(W().pkg, r.res.identifier, docOf(W(), r.path).root, { scoringMode: modes, toolVendor: $('#md-vendor').value.trim() })); msg = k === 'md-vendor' ? 'Maker of the tool changed.' : `Also scored by: ${modes.map((m) => (m === 'human' ? 'a person' : 'another program')).join(' and ') || 'nobody else'}.`; }
  else return;
  setTimeout(() => { const a = document.activeElement; render(a && a.dataset && a.dataset.k ? a.dataset.k : k); if (msg) say(msg); }, 0);
}
const REGIONS = ['#menubar', '#toolbar', '#pkg', '#doctabs', '#sheetview, #report, .xmlv', '.pane', '#side', '#status'];
function f6(back) { const ae = document.activeElement; const i = REGIONS.findIndex((r) => ae.closest(r)); const n = REGIONS.length; for (let s = 1; s <= n; s++) { const r = $(REGIONS[(i + (back ? -s : s) + n * 2) % n]); if (!r) continue; const f = r.matches('#sheetview') ? ($(`[data-k="${backK()}"]`) || r.querySelector('button')) : r.matches('#report') ? r : r.querySelector('[tabindex="0"], button:not([tabindex="-1"]), select, input, summary'); if (f) { f.focus(); return; } } }
function onKey(e) {
  const t = e.target; const k = e.key; const mod = e.ctrlKey || e.metaKey;
  if ($('#scrim')) {
    if (k === 'Escape') { e.preventDefault(); closeDialog(); return; }
    if (k === 'Tab') { const f = [...$('#scrim').querySelectorAll('input:not([disabled]), select, button, [tabindex="0"]')].filter((el) => el.type !== 'radio' || el.checked || !$('#scrim').querySelector(`input[name="${el.name}"]:checked`)); const i = f.indexOf(t); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    return;
  }
  const typing = t.tagName === 'INPUT' || t.tagName === 'SELECT';
  if (mod && !e.shiftKey && (k === 'o' || k === 'O')) { e.preventDefault(); act('open'); return; }
  if (mod && !e.shiftKey && (k === 's' || k === 'S')) { e.preventDefault(); act('save'); return; }
  if (mod && e.shiftKey && (k === 'r' || k === 'R')) { e.preventDefault(); act('reporttab'); return; }
  if (mod && !e.shiftKey && (k === 'z' || k === 'Z') && !typing) { e.preventDefault(); act('undo'); return; }
  if (mod && (k === 'y' || k === 'Y') && !typing) { e.preventDefault(); act('redo'); return; }
  if (k === 'F6') { e.preventDefault(); f6(e.shiftKey); return; }
  if (e.altKey && !mod && !e.shiftKey && /^[fevp]$/i.test(k)) { e.preventDefault(); const i = 'fevp'.indexOf(k.toLowerCase()); S.menu = i; render(`mi-${i}-0`); return; }
  if (t.closest('.menubar')) {
    if (k === 'Escape') { e.preventDefault(); const m = S.menu; S.menu = null; render(m !== null ? 'menu-' + m : undefined); return; }
    if (t.classList.contains('mi') && (k === 'ArrowDown' || k === 'ArrowUp')) { e.preventDefault(); const items = [...t.closest('.menu').querySelectorAll('.mi')]; items[(items.indexOf(t) + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); return; }
    if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); const n = MENUS().length; const c = S.menu ?? +t.dataset.k.split('-')[1]; const j = (c + (k === 'ArrowRight' ? 1 : -1) + n) % n; if (S.menu !== null) { S.menu = j; render(`mi-${j}-0`); } else $(`[data-k="menu-${j}"]`).focus(); return; }
    if (t.classList.contains('mtop') && (k === 'ArrowDown' || k === 'Enter' || k === ' ')) { e.preventDefault(); S.menu = +t.dataset.v; render(`mi-${S.menu}-0`); return; }
    return;
  }
  if (t.closest('#grid') && t.dataset.r !== undefined) {
    const r = +t.dataset.r; const c = +t.dataset.c; const m = regModel();
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); gridSet((e.shiftKey ? S.g.r2 : r) + (k === 'ArrowDown' ? 1 : -1), c, e.shiftKey); return; }
    if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); gridSet(r, c + (k === 'ArrowRight' ? 1 : -1)); return; }
    if (k === 'PageDown' || k === 'PageUp') { e.preventDefault(); gridSet(r + (k === 'PageDown' ? 15 : -15), c, e.shiftKey); return; }
    if (k === 'Home' || k === 'End') { e.preventDefault(); if (mod) gridSet(k === 'Home' ? 0 : m.rows.length - 1, c, e.shiftKey); else gridSet(r, k === 'Home' ? 0 : m.cols.length - 1); return; }
    if (k === 'Enter' || k === 'F2') { e.preventDefault(); if (k === 'F2') { S.g.c = 0; render(backK()); renameDialog(); } else gridEnter(); return; }
    if (k === 'Delete') { e.preventDefault(); gridClear(); return; }
    if (mod && (k === 'd' || k === 'D')) { e.preventDefault(); gridFill(); return; }
    return;
  }
  if (t.dataset.k && t.dataset.k.startsWith('md-') && t.tagName === 'INPUT' && t.type !== 'checkbox' && k === 'Enter') { e.preventDefault(); t.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (t.closest('#doctabs') && (k === 'ArrowRight' || k === 'ArrowLeft')) { e.preventDefault(); const tabs = [...t.parentElement.querySelectorAll('[role="tab"]')]; tabs[(tabs.indexOf(t) + (k === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].click(); }
  if (t.closest('#pkg') && t.classList.contains('pkgf') && (k === 'ArrowDown' || k === 'ArrowUp')) { e.preventDefault(); const fs = [...document.querySelectorAll('#pkg .pkgf')]; const n = fs[fs.indexOf(t) + (k === 'ArrowDown' ? 1 : -1)]; if (n) n.focus(); }
}
document.addEventListener('click', onClick);
document.addEventListener('keydown', onKey);
document.addEventListener('input', onInput);
document.addEventListener('change', onChange);
document.addEventListener('toggle', (e) => { const d = e.target; if (d.dataset && d.dataset.sec) S.secOpen[d.dataset.sec] = d.open; }, true);
document.addEventListener('focusin', (e) => { const el = e.target; if (el.closest && el.closest('#grid') && el.dataset.r !== undefined && (+el.dataset.r !== S.g.r || +el.dataset.c !== S.g.c) && S.g.r === S.g.r2) { S.g = { r: +el.dataset.r, c: +el.dataset.c, r2: +el.dataset.r }; render(el.dataset.k); } });
render(); focusMain();
window.qte = {
  S, rows: () => regModel().rows.map((r) => r.path || '(package)'), row: (path) => { const r = allRows().find((x) => x.path === path); return r ? Object.fromEntries(COLS.map(([k]) => [k, cellText(r, k)])) : null; },
  problems: () => problems().map((p) => `${p.id} ${p.sev} ${p.kind || p.variant || ''} ${fileOf(p.file || '') || 'manifest'}`), files: () => [...W().pkg.files.keys()], text: (path) => E.bytesToText(W().pkg.files.get(path)),
  manifest: () => E.writeManifest(W().pkg.manifest, { pretty: true }).xml, saved: () => (W().savedFiles ? Object.fromEntries([...W().savedFiles].filter(([p]) => /\.xml$/.test(p)).map(([p, b]) => [p, E.bytesToText(b)])) : null), savedPaths: () => (W().savedFiles ? [...W().savedFiles.keys()] : null),
  report: () => W().report, usedBy: (path) => (allRows().find((r) => r.path === path) || { usedBy: [] }).usedBy, lom: (path) => { const r = allRows().find((x) => x.path === path); return r && r.owner ? lomOf(W(), r.owner) : null; }, goals: (path) => { const r = allRows().find((x) => x.path === path); return r && r.owner ? goalsOf(W(), r.owner) : null; },
  check: () => prepareSave(W()).problems.map((p) => `${p.id} ${p.sev} ${p.variant} ${fileOf(p.path)}`),
};
