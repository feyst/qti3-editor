// ===== Step 9, variant D "The sharing sheet" =====
// What several items share is kept in one sheet: items are rows, shared texts and companion materials are columns.
// A tick links a text to an item, Ctrl+D makes a cell the same as the one above. In an item a shared text is a linked
// object (as a linked object in Word): you see it where the student sees it, and you change it in its source.
// Shell ADR 0012 (document tabs, package pane with filter), page ADR 0019, places ADR 0015 / 0040.
const SAMPLES = /*SAMPLES*/null;
const $ = (s, r = document) => r.querySelector(s);
const h = esc;
const IC = {
  undo: 'M5 4 2 7l3 3 M2.5 7H10a3.5 3.5 0 0 1 0 7H7', redo: 'm11 4 3 3-3 3 M13.5 7H6a3.5 3.5 0 0 0 0 7h3', chev: 'm6 4 4 4-4 4',
  link: 'M6.5 9.5l3-3 M7 5l1.2-1.2a2.5 2.5 0 0 1 3.5 3.5L10.5 8.5 M9 11l-1.2 1.2a2.5 2.5 0 0 1-3.5-3.5L5.5 7.5', grid: 'M2 3h12v10H2z M2 6h12 M6 3v10 M10 3v10 M2 9.5h12',
  doc: 'M3.5 1.5h6l3 3v10h-9z M9.5 1.5v3h3', text: 'M3 4h10 M3 7h10 M3 10h6', eye: 'M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z M8 6.3a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z',
  warn: 'M8 2 1.5 13.5h13z M8 6.5v3.5 M8 11.8v.2', err: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z M5.5 5.5l5 5 M10.5 5.5l-5 5', ok: 'm3 8.5 3 3 7-7',
};
const ico = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 16 16" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
const isMac = /Mac/.test(navigator.platform);
const KEY = (k) => (isMac ? k.replace('Ctrl+', '⌘').replace('Shift+', '⇧').replace('Alt+', '⌥') : k);
const PLACE = { player: 'the player decides', here: 'in the text', left: 'left of the question', right: 'right of the question' };

const S = { P: readPackage(SAMPLES), tabs: ['sheet', 'items/wadden-1.xml'], cur: 'items/wadden-1.xml', sel: {}, selEnd: null, student: false, xml: false, paneOpen: false, g: { r: 0, c: 0, r2: 0 }, filter: '', uses: '', pkgf: '', undo: [], redo: [], menu: null, confirmed: {}, info: null, secOpen: {} };
const P = () => S.P;
const docOf = (path) => P().items.find((d) => d.path === path) || P().stims.find((d) => d.path === path) || null;
const cur = () => (S.cur === 'sheet' ? null : docOf(S.cur));
let liveT;
function say(msg) { const el = $('#live'); clearTimeout(liveT); el.textContent = ''; liveT = setTimeout(() => { el.textContent = msg; }, 30); if ($('#smsg')) $('#smsg').textContent = msg; }
let probMemo = null;
const problems = () => (probMemo = probMemo || packageProblems(P()));
function change(fn) { S.typing = null; S.undo.push(JSON.stringify(S.P)); S.redo = []; fn(); probMemo = null; }
function restore(stack, other) { const u = stack.pop(); if (!u) { say('Nothing to undo.'); return; } other.push(JSON.stringify(S.P)); S.P = JSON.parse(u); probMemo = null; S.tabs = S.tabs.filter((t) => t === 'sheet' || docOf(t)); if (!S.tabs.includes(S.cur)) S.cur = 'sheet'; render(); say(stack === S.undo ? 'Undone.' : 'Redone.'); }
function openTab(path, focusK) { if (!S.tabs.includes(path)) S.tabs.push(path); S.cur = path; S.xml = false; S.selEnd = null; render(focusK); if (!focusK) focusMain(); }

// ---------------------------------------------------------------------------------------------------------------
// the page of an item: the shared texts shown where the student sees them, as linked objects
const textBlocksHtml = (blocks) => blocks.map((b) => (b.t === 'table' ? `<table class="stbl"><thead><tr>${b.head.map((c) => `<th scope="col">${h(c)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${h(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : `<${b.t}>${h(b.s)}</${b.t}>`)).join('');
function itemStops(it) {
  const out = [];
  for (const r of it.refs) if (r.place !== 'here') out.push('r-' + r.id);
  it.blocks.forEach((b, i) => { if (b.t !== 'dock') out.push('b' + i); else if (it.refs.some((r) => r.id === b.id && r.place === 'here')) out.push('r-' + b.id); });
  out.push('q'); return out;
}
function selOf(d) { const stops = d.kind === 'item' ? itemStops(d) : d.blocks.map((_, i) => 'b' + i); if (!stops.includes(S.sel[d.path])) S.sel[d.path] = stops[0]; return S.sel[d.path]; }
function selRange(d) { const k = selOf(d); if (!k.startsWith('b')) return null; const a = +k.slice(1); const b = S.selEnd === null ? a : S.selEnd; return [Math.min(a, b), Math.max(a, b)]; }
function frameHtml(it, r, sel) {
  const st = stimOfRef(P(), it, r); const k = 'r-' + r.id; const n = st ? usedBy(P(), st).length : 0;
  const lab = st ? `Shared text “${st.title}”, ${PLACE[r.place]}, used by ${n} item${n === 1 ? '' : 's'}` : `Shared text not found: ${r.href}`;
  return `<div class="obj lnk${st ? '' : ' broken'}${sel === k ? ' is-sel' : ''}" role="group" aria-roledescription="shared text" aria-label="${h(lab)}" data-k="${h(k)}" tabindex="${sel === k ? 0 : -1}"><div class="otab" aria-hidden="true">${ico(st ? 'link' : 'err')}${st ? `Shared text · ${h(st.title)} · used by ${n} item${n === 1 ? '' : 's'}${r.place === 'player' ? ' · the player decides where it goes' : ''}` : 'Shared text not found'}</div>${st ? `<div class="lnkbody">${textBlocksHtml(st.blocks)}</div>` : `<p class="errbox">${h(r.href)} is not in the package. Open Problems to repair the link.</p>`}</div>`;
}
function itemPageHtml(it) {
  const sel = selOf(it); const rng = selRange(it);
  const st = (k) => `data-k="${k}" tabindex="${sel === k ? 0 : -1}"`;
  const top = it.refs.filter((r) => r.place === 'player').map((r) => frameHtml(it, r, sel)).join('');
  const side = it.refs.filter((r) => r.place === 'left' || r.place === 'right');
  const main = it.blocks.map((b, i) => {
    if (b.t === 'dock') { const r = it.refs.find((r) => r.id === b.id && r.place === 'here'); return r ? frameHtml(it, r, sel) : ''; }
    const insel = rng && i >= rng[0] && i <= rng[1];
    return `<div class="pblock stop${insel ? ' is-sel' : ''}" role="group" aria-roledescription="${b.t === 'h2' ? 'heading' : 'paragraph'}" aria-label="${h(b.s.slice(0, 80))}${insel && rng[1] > rng[0] ? ', selected' : ''}" ${st('b' + i)}><${b.t} class="pt" contenteditable="true" role="textbox" aria-label="${b.t === 'h2' ? 'Heading' : 'Paragraph'} text" data-k="bt-${i}" data-bi="${i}" tabindex="-1">${h(b.s)}</${b.t}></div>`;
  }).join('');
  const q = `<div class="obj q${sel === 'q' ? ' is-sel' : ''}" role="group" aria-roledescription="multiple choice question" aria-label="Question: ${h(it.q.prompt)}" ${st('q')}><div class="otab" aria-hidden="true">Multiple choice</div><p class="prompt">${h(it.q.prompt)}</p>${it.q.opts.map((o) => `<div class="crow${o.id === it.q.correct ? ' correct' : ''}"><span class="ctl radio" aria-hidden="true"></span><span class="ctext">${h(o.s)}</span>${o.id === it.q.correct ? '<span class="okmark">Correct</span>' : ''}</div>`).join('')}</div>`;
  const sideCol = side.length ? `<div class="scol" style="flex:${it.w}">${side.map((r) => frameHtml(it, r, sel)).join('')}</div>` : '';
  const qCol = `<div class="qcol" style="flex:${side.length ? 12 - it.w : 12}">${main}${q}</div>`;
  const info = S.info && S.info.path === it.path ? `<div class="infobar" role="region" aria-label="Notice">${ico('ok')}<span>${h(S.info.msg)}</span><button class="btn small" data-act="sheet-at" data-v="${h(S.info.stim)}" data-k="info-sheet">Use it in other items…</button><button class="btn small" data-act="dismiss" data-k="info-x">Dismiss</button></div>` : '';
  return `<div class="desk" id="desk"><div class="paper${side.length ? ' wide' : ''}${S.student ? ' student' : ''}" id="paper" role="document" aria-label="Item ${h(it.title)}" aria-describedby="keyhelp">${info}${top}<div class="lrow">${side.length && side[0].place === 'left' ? sideCol + qCol : qCol + sideCol}</div></div><p id="keyhelp" class="sr">Arrow keys go from block to block; Shift and an arrow selects more paragraphs. Enter edits a paragraph, or opens a shared text. ${KEY('Ctrl+Shift+M')} makes a shared text of the selected paragraphs.</p></div>`;
}
// the page of a shared text
function stimPageHtml(st) {
  const sel = selOf(st); const us = usedBy(P(), st);
  const bar = `<div class="usedbar" role="region" aria-label="Used by">${ico('link')}<b>${us.length ? `Used by ${us.length} item${us.length === 1 ? '' : 's'}` : 'Not used by any item yet'}</b>${us.map((it, i) => `<button class="link" data-act="open" data-v="${h(it.path)}" data-k="ub-${i}">${h(it.id)}</button>`).join('')}<span class="muted">${us.length > 1 ? 'A change here shows in all of them.' : ''}</span><button class="btn small" data-act="sheet-at" data-v="${h(st.path)}" data-k="ub-sheet">${us.length ? 'Change where it is used…' : 'Use it in items…'}</button></div>`;
  const blocks = st.blocks.map((b, i) => {
    const s = `data-k="b${i}" tabindex="${sel === 'b' + i ? 0 : -1}"`; const cls = sel === 'b' + i ? ' is-sel' : '';
    if (b.t === 'table') return `<div class="pblock stop${cls}" role="group" aria-roledescription="table" aria-label="Table, ${b.rows.length} rows" ${s}><table class="stbl"><thead><tr>${b.head.map((c, j) => `<th scope="col" contenteditable="true" role="textbox" aria-label="Column heading ${j + 1}" data-k="tc-${i}-h-${j}" data-bi="${i}" data-r="h" data-c="${j}" tabindex="-1">${h(c)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r, ri) => `<tr>${r.map((c, j) => `<td contenteditable="true" role="textbox" aria-label="Row ${ri + 1}, ${h(b.head[j] || 'column ' + (j + 1))}" data-k="tc-${i}-${ri}-${j}" data-bi="${i}" data-r="${ri}" data-c="${j}" tabindex="-1">${h(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    return `<div class="pblock stop${cls}" role="group" aria-roledescription="${b.t === 'h2' ? 'heading' : 'paragraph'}" aria-label="${h(b.s.slice(0, 80))}" ${s}><${b.t} class="pt" contenteditable="true" role="textbox" aria-label="${b.t === 'h2' ? 'Heading' : 'Paragraph'} text" data-k="bt-${i}" data-bi="${i}" tabindex="-1">${h(b.s)}</${b.t}></div>`;
  }).join('');
  return `<div class="desk" id="desk"><div class="paper stim" id="paper" role="document" aria-label="Shared text ${h(st.title)}" aria-describedby="keyhelp">${bar}${blocks}<p class="noq" aria-hidden="true">A shared text has no questions and no scoring. Those go in the items.</p></div><p id="keyhelp" class="sr">Arrow keys go from block to block. Enter edits the text, Escape goes back. A shared text has no questions and no scoring.</p></div>`;
}

// ---------------------------------------------------------------------------------------------------------------
// the sharing sheet: items × what they share
function sheetModel() {
  const p = P(); const f = S.filter.trim().toLowerCase();
  const usesSt = S.uses && p.stims.find((s) => s.path === S.uses);
  const rows = p.items.filter((it) => (!f || (it.id + ' ' + it.title).toLowerCase().includes(f)) && (!usesSt || usedBy(p, usesSt).includes(it)));
  const cols = p.stims.map((st) => ({ t: 'stim', st, label: st.title }));
  const missing = [...new Set(p.items.flatMap((it) => it.refs.filter((r) => !stimOfRef(p, it, r)).map((r) => resolveHref(it.path, r.href))))];
  for (const m of missing) cols.push({ t: 'missing', path: m, label: fileOf(m) });
  for (const [k, label] of COMP_COLS) { const count = new Map(); for (const it of p.items) { const v = compKey(it.comp, k); if (v) count.set(v, (count.get(v) || 0) + 1); } let usual = ''; let best = 0; let tie = false; for (const [v, n] of count) { if (n > best) { usual = v; best = n; tie = false; } else if (n === best) tie = true; } cols.push({ t: 'comp', k, label, usual: tie ? '' : usual, count }); }
  return { rows, cols };
}
function cellInfo(it, col) {
  if (col.t === 'stim') { const r = it.refs.find((r) => stimOfRef(P(), it, r) === col.st); return r ? { on: true, text: PLACE[r.place], say: `linked, ${PLACE[r.place]}` } : { on: false, text: '', say: 'not linked' }; }
  if (col.t === 'missing') { const r = it.refs.find((r) => resolveHref(it.path, r.href) === col.path); return r ? { on: true, bad: true, text: 'file not found', say: 'linked, but the file is not in the package' } : { on: false, text: '', say: 'not linked' }; }
  const s = compSays(it.comp, col.k); const differs = !!s && !!col.usual && compKey(it.comp, col.k) !== col.usual;
  return { text: s, differs, say: s ? s + (differs ? ', differs from most items' : '') : 'none' };
}
function sheetHtml() {
  const { rows, cols } = sheetModel(); const g = S.g; g.r = Math.min(g.r, Math.max(0, rows.length - 1)); g.r2 = Math.min(g.r2, Math.max(0, rows.length - 1)); g.c = Math.min(g.c, cols.length - 1);
  const lo = Math.min(g.r, g.r2); const hi = Math.max(g.r, g.r2);
  const head = cols.map((c, j) => `<th scope="col" role="columnheader" class="${c.t}">${c.t === 'stim' ? `<button class="colbtn" data-act="open" data-v="${h(c.st.path)}" data-k="ch-${j}" tabindex="-1" title="Open this shared text">${ico('text')}${h(c.label)}</button><span class="ans">shared text · used by ${usedBy(P(), c.st).length}</span>` : c.t === 'missing' ? `<span class="badhead">${ico('err')}${h(c.label)}</span><span class="ans">file not found</span>` : `<span class="comphead">${h(c.label)}</span><span class="ans">companion material</span>`}</th>`).join('');
  const body = rows.map((it, i) => `<tr role="row"><th scope="row" role="rowheader"><button class="rowbtn" data-act="open" data-v="${h(it.path)}" data-k="rh-${i}" tabindex="-1" title="Open this item">${h(it.id)}</button><span class="ans">${h(it.title)}</span></th>${cols.map((c, j) => { const ci = cellInfo(it, c); const insel = j === g.c && i >= lo && i <= hi; return `<td role="gridcell" class="${c.t}${ci.on ? ' on' : ''}${ci.bad ? ' bad' : ''}${ci.differs ? ' differs' : ''}${insel ? ' insel' : ''}" data-k="c-${i}-${j}" data-r="${i}" data-c="${j}" tabindex="${i === g.r && j === g.c ? 0 : -1}" aria-selected="${insel}">${ci.on ? ico(ci.bad ? 'err' : 'ok') : ''}${c.t !== 'comp' ? `<span class="sr">${ci.on ? 'linked, ' : 'not linked'}</span>` : ''}${c.t === 'comp' && !ci.text ? '<span class="muted" aria-hidden="true">—</span><span class="sr">none</span>' : h(ci.text)}${ci.differs ? '<span class="difftag">differs</span>' : ''}</td>`; }).join('')}</tr>`).join('');
  const foot = cols.map((c) => `<td>${c.t === 'comp' ? [...c.count].sort((a, b) => b[1] - a[1]).map(([v, n]) => `${n} × ${h(compSays({ [c.k]: JSON.parse(v) }, c.k))}`).join(', ') || '<span class="muted">none</span>' : c.t === 'stim' ? `${usedBy(P(), c.st).length} of ${P().items.length}` : ''}</td>`).join('');
  const c = cols[g.c];
  const hint = !c ? '' : c.t === 'stim' ? `Space links or unlinks “${c.label}”. Enter opens the item to choose the place.` : c.t === 'missing' ? 'Enter repairs the link.' : `Enter sets the ${c.label.toLowerCase()}${hi > lo ? ` for ${hi - lo + 1} items` : ''}. ${KEY('Ctrl+D')} makes it the same as the cell above. Delete clears it.`;
  return `<div class="sheetview" id="sheetview"><div class="sheetbar"><label for="sf">Filter items</label><input class="inp" id="sf" data-k="sf" value="${h(S.filter)}" placeholder="name or title"><label for="su">Show</label><select class="sel" id="su" data-k="su"><option value="">All items</option>${P().stims.map((s) => `<option value="${h(s.path)}" ${S.uses === s.path ? 'selected' : ''}>Items that use “${h(s.title)}”</option>`).join('')}<option disabled>Items of a test (step 8)</option></select><span class="muted" id="ghint">${h(hint)} Shift and an arrow selects more rows.</span></div>
  <div class="gridwrap"><table class="share" role="grid" aria-label="Shared materials: items in rows, shared texts and companion materials in columns" aria-multiselectable="true" id="grid"><thead><tr role="row"><th scope="col" role="columnheader" class="corner">Item</th>${head}</tr></thead><tbody>${body || `<tr><td colspan="${cols.length + 1}" class="muted">No items match the filter.</td></tr>`}</tbody><tfoot><tr><th scope="row">In ${P().items.length} items</th>${foot}</tr></tfoot></table></div></div>`;
}
function gridSet(r, c, extend) { const { rows, cols } = sheetModel(); const g = S.g; g.r = Math.max(0, Math.min(rows.length - 1, r)); g.c = Math.max(0, Math.min(cols.length - 1, c)); if (!extend) g.r2 = g.r; render(`c-${g.r}-${g.c}`); }
function gridCells() { const { rows, cols } = sheetModel(); const g = S.g; const lo = Math.min(g.r, g.r2); const hi = Math.max(g.r, g.r2); return { rows, col: cols[g.c], its: rows.slice(lo, hi + 1), lo, hi }; }
function gridToggle() {
  const { col, its, rows } = gridCells(); const g = S.g; const anchor = rows[g.r2];
  if (!col || col.t === 'comp') { say('Enter sets this material. Space is for linking a shared text.'); return; }
  if (col.t === 'missing') { say('This file is not in the package. Enter repairs the link.'); return; }
  const on = !usedBy(P(), col.st).includes(anchor); let n = 0;
  change(() => { for (const it of its) { const r = it.refs.find((r) => stimOfRef(P(), it, r) === col.st); if (on && !r) { link(P(), it, col.st); n++; } else if (!on && r) { unlink(P(), it, r); n++; } } });
  render(`c-${g.r}-${g.c}`);
  const us = usedBy(P(), col.st).length;
  say(`${on ? 'Linked' : 'Unlinked'}: “${col.label}” ${on ? 'to' : 'from'} ${its.length === 1 ? its[0].id : n + ' items'}. Used by ${us} item${us === 1 ? '' : 's'} now.${on ? ' Place: the player decides.' : ''}`);
}
function gridFill() {
  const { col, its, rows, lo, hi } = gridCells();
  if (!col || col.t !== 'comp') { say(`${KEY('Ctrl+D')} works in the companion material columns.`); return; }
  const src = hi > lo ? rows[lo] : rows[lo - 1]; if (!src) { say('There is no cell above to copy.'); return; }
  const targets = hi > lo ? its.slice(1) : its;
  change(() => { for (const it of targets) it.comp[col.k] = clone(src.comp[col.k]); });
  render(`c-${S.g.r}-${S.g.c}`); say(`${col.label} of ${targets.map((t) => t.id).join(', ')} is now the same as ${src.id}: ${compSays(src.comp, col.k) || 'none'}.`);
}
function gridClear() {
  const { col, its } = gridCells(); if (!col || col.t !== 'comp') { say('Space unlinks a shared text.'); return; }
  change(() => { for (const it of its) it.comp[col.k] = col.k === 'phys' ? '' : null; });
  render(`c-${S.g.r}-${S.g.c}`); say(`${col.label} removed from ${its.map((t) => t.id).join(', ')}.`);
}
function gridEnter() {
  const { col, its } = gridCells(); if (!col) return;
  if (col.t === 'comp') return compDialog(col.k, its, `c-${S.g.r}-${S.g.c}`);
  const it = its[0];
  if (col.t === 'missing') return repairDialog(it, it.refs.find((r) => resolveHref(it.path, r.href) === col.path), `c-${S.g.r}-${S.g.c}`);
  const r = it.refs.find((r) => stimOfRef(P(), it, r) === col.st);
  if (!r) { say('Not linked. Space links it.'); return; }
  S.sel[it.path] = 'r-' + r.id; openTab(it.path, 'r-' + r.id); say(`${it.id}: shared text “${col.label}” selected. Choose its place in Properties.`);
}

// ---------------------------------------------------------------------------------------------------------------
// dialogs
let dlgBack = null;
function showDialog(html, back, focusK) { dlgBack = back; const s = document.createElement('div'); s.className = 'scrim'; s.id = 'scrim'; s.innerHTML = html; document.body.appendChild(s); s.addEventListener('keydown', radioArrows); $('#app').setAttribute('inert', ''); (focusK ? $(`[data-k="${focusK}"]`, s) : s.querySelector('input:checked') || s.querySelector('input, button')).focus(); const f = document.activeElement; if (f.select && f.type === 'text') f.select(); }
/** Arrow keys in a radio group, the same in every engine: they wrap (WebKit stops at the ends). */
function radioArrows(e) { const t = e.target; if (t.tagName !== 'INPUT' || t.type !== 'radio' || !/^Arrow/.test(e.key)) return; e.preventDefault(); const g = [...document.querySelectorAll(`#scrim input[type="radio"][name="${t.name}"]:not(:disabled)`)]; const n = g[(g.indexOf(t) + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1) + g.length) % g.length]; n.focus(); if (!n.checked) { n.checked = true; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); } }
function closeDialog(focus) { const s = $('#scrim'); if (s) s.remove(); $('#app').removeAttribute('inert'); const el = (focus || dlgBack) && $(`[data-k="${CSS.escape(focus || dlgBack)}"]`); if (el) el.focus(); else focusMain(); }
const dlg = (id, title, body, ok, wide) => `<div class="dlg${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="${id}-t" aria-describedby="${id}-note"><h2 id="${id}-t">${h(title)}</h2><div class="dlgbody">${body}<p class="help" id="${id}-note" role="status"></p></div><div class="dlgbtns"><button class="btn primary" data-act="${id}-ok" data-k="${id}-ok">${ok}</button><button class="btn" data-act="dlgclose" data-k="${id}-cancel">Cancel</button></div></div>`;
const enterOk = (id) => $('#scrim').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); $(`[data-k="${id}-ok"]`).click(); } });

/** Path 1: the selected paragraphs of an item become a shared text. */
function shareDialog() {
  const it = cur(); if (!it || it.kind !== 'item') { say('Open an item and select the paragraphs to share.'); return; }
  const rng = selRange(it); if (!rng) { say('Select the paragraphs to share first (arrow keys, Shift and an arrow for more).'); return; }
  const bl = it.blocks.slice(rng[0], rng[1] + 1).filter((b) => b.t !== 'dock'); const title = (bl.find((b) => b.t === 'h2') || bl[0]).s.split(/[.!?]/)[0].slice(0, 60);
  S.shCtx = { it: it.path, rng };
  showDialog(dlg('sh', 'Make a shared text', `<p>${bl.length} paragraph${bl.length === 1 ? '' : 's'} of <b>${h(it.id)}</b> move to a file of their own. In this item the text stays where it is, as a link. After that you can use it in other items.</p><div class="field"><label for="sh-title">Title</label><input class="inp" type="text" id="sh-title" data-k="sh-title" value="${h(title)}"><span class="help">For you and for the package; a student does not see it.</span></div>`, 'Make shared text'), 'b' + rng[0], 'sh-title');
  enterOk('sh');
}
function shOk() {
  const title = $('#sh-title').value.trim(); if (!title) { $('#sh-note').textContent = 'Give the text a title.'; $('#sh-title').focus(); return; }
  const it = docOf(S.shCtx.it); const [a, b] = S.shCtx.rng; let st;
  closeDialog('xx');
  change(() => { st = shareBlocks(P(), it, a, b, title); });
  S.selEnd = null; S.sel[it.path] = 'r-' + it.refs[it.refs.length - 1].id; S.info = { path: it.path, stim: st.path, msg: `“${st.title}” is now a shared text (${st.path}), used by 1 item.` };
  render('info-sheet'); say(`Shared text made: ${st.title}. It is used by 1 item. Use it in other items with the button, or in the sheet (${KEY('Ctrl+Shift+K')}).`);
}
/** Before the first change to a text that several items use. */
function guardDialog(st, back) {
  const us = usedBy(P(), st); S.gdCtx = { st: st.path, back };
  showDialog(dlg('gd', `This text is used by ${us.length} items`, `<p>A change shows in all of them:</p><ul class="plain">${us.map((it) => `<li><b>${h(it.id)}</b> — ${h(it.title)}</li>`).join('')}</ul><fieldset class="dfs"><legend>What do you want to change?</legend><label class="chk"><input type="radio" name="gd" value="all" data-k="gd-all" checked>The text in all ${us.length} items</label>${us.map((it, i) => `<label class="chk"><input type="radio" name="gd" value="${h(it.path)}" data-k="gd-${i}">Only in ${h(it.id)}: make a copy for that item</label>`).join('')}</fieldset>`, 'Go on'), back, 'gd-all'); enterOk('gd');
}
function gdOk() {
  const v = $('input[name="gd"]:checked').value; const st = docOf(S.gdCtx.st); const back = S.gdCtx.back;
  closeDialog('xx');
  if (v === 'all') { S.confirmed[st.path] = true; render(back); const el = $(`[data-k="${CSS.escape(back)}"]`); if (el && el.isContentEditable) caretEnd(el); say(`You are changing the text in all ${usedBy(P(), st).length} items. Type on.`); return; }
  const it = docOf(v); let cp; change(() => { cp = copyFor(P(), st, it); });
  S.confirmed[cp.path] = true; openTab(cp.path, back); const el = $(`[data-k="${CSS.escape(back)}"]`); if (el && el.isContentEditable) caretEnd(el);
  say(`Copy made for ${it.id}: ${cp.path}. The other ${usedBy(P(), st).length} items keep the text as it was.`);
}
/** Companion materials for one item or for the selected rows of the sheet. */
const COMP_DLG = {
  calc: { title: 'Calculator', make: () => ({ type: $('input[name="cm-type"]:checked').value, desc: $('#cm-desc').value.trim() }),
    body: (v) => `<fieldset class="dfs"><legend>Kind of calculator</legend>${Object.entries(CALC).map(([k, l]) => `<label class="chk"><input type="radio" name="cm-type" value="${k}" data-k="cm-t-${k}" ${(v ? v.type : 'scientific') === k ? 'checked' : ''}>${l}</label>`).join('')}</fieldset><div class="field"><label for="cm-desc">Description</label><input class="inp" type="text" id="cm-desc" data-k="cm-desc" value="${h(v ? v.desc : CALC_DESC.scientific)}"><span class="help">What the calculator can do; a test player shows or reads it. It is required.</span><span class="qn">qti-calculator-type · qti-description</span></div><p class="help">A file for a calculator of your own (qti-calculator-info) is set in the item: Properties › Companion materials.</p>` },
  rule: { title: 'Ruler', make: () => { const sys = $('input[name="cm-sys"]:checked').value; const u = (k) => ({ v: $('#cm-' + k).value.trim(), unit: $('#cm-' + k + 'u').value }); return { desc: $('#cm-desc').value.trim(), sys, min: $('#cm-min').value.trim(), minor: $('#cm-minor').value.trim() ? u('minor') : null, major: u('major') }; },
    body: (v) => { const sys = v ? v.sys : 'si'; const un = (id, cur) => `<select class="sel" id="${id}" data-k="${id}" aria-label="Unit">${UNITS[sys].map((u) => `<option ${u === cur ? 'selected' : ''}>${u}</option>`).join('')}</select>`; return `<fieldset class="dfs"><legend>Units</legend><label class="chk"><input type="radio" name="cm-sys" value="si" data-k="cm-s-si" ${sys === 'si' ? 'checked' : ''}>Metric (mm, cm, m, km)</label><label class="chk"><input type="radio" name="cm-sys" value="us" data-k="cm-s-us" ${sys === 'us' ? 'checked' : ''}>US (inch, foot, yard, mile)</label></fieldset><div class="field"><label for="cm-min">At least this long</label><span><input class="num" type="number" min="1" id="cm-min" data-k="cm-min" value="${h(v ? v.min : '30')}"> <span class="muted">in the unit of the large marks</span></span></div><div class="field"><label for="cm-major">Large marks every</label><span><input class="num" type="number" min="0" step="any" id="cm-major" data-k="cm-major" value="${h(v && v.major ? v.major.v : '1')}"> ${un('cm-majoru', v && v.major ? v.major.unit : UNITS[sys][1])}</span></div><div class="field"><label for="cm-minor">Small marks every</label><span><input class="num" type="number" min="0" step="any" id="cm-minor" data-k="cm-minor" value="${h(v && v.minor ? v.minor.v : '1')}"> ${un('cm-minoru', v && v.minor ? v.minor.unit : UNITS[sys][0])}</span><span class="help">Empty: no small marks.</span></div><div class="field"><label for="cm-desc">Description</label><input class="inp" type="text" id="cm-desc" data-k="cm-desc" value="${h(v ? v.desc : 'A ruler of 30 centimetres.')}"><span class="qn">qti-rule · qti-rule-system-si/-us</span></div>`; } },
  prot: { title: 'Protractor', make: () => { const sys = $('input[name="cm-sys"]:checked').value; const unit = sys === 'si' ? 'Radian' : 'Degree'; return { desc: $('#cm-desc').value.trim(), sys, minor: $('#cm-minor').value.trim() ? { v: $('#cm-minor').value.trim(), unit } : null, major: { v: $('#cm-major').value.trim(), unit } }; },
    body: (v) => `<fieldset class="dfs"><legend>Angles in</legend><label class="chk"><input type="radio" name="cm-sys" value="us" data-k="cm-s-us" ${!v || v.sys === 'us' ? 'checked' : ''}>Degrees</label><label class="chk"><input type="radio" name="cm-sys" value="si" data-k="cm-s-si" ${v && v.sys === 'si' ? 'checked' : ''}>Radians</label></fieldset><div class="field"><label for="cm-major">Large marks every</label><input class="num" type="number" min="0" step="any" id="cm-major" data-k="cm-major" value="${h(v && v.major ? v.major.v : '10')}"></div><div class="field"><label for="cm-minor">Small marks every</label><input class="num" type="number" min="0" step="any" id="cm-minor" data-k="cm-minor" value="${h(v && v.minor ? v.minor.v : '1')}"></div><div class="field"><label for="cm-desc">Description</label><input class="inp" type="text" id="cm-desc" data-k="cm-desc" value="${h(v ? v.desc : 'A protractor of 180 degrees.')}"><span class="help">Minutes and seconds as a unit: in the item, Properties › Companion materials.</span><span class="qn">qti-protractor · qti-increment-us/-si</span></div>` },
  phys: { title: 'Other material', make: () => $('#cm-desc').value.trim(),
    body: (v) => `<div class="field"><label for="cm-desc">What the student needs</label><input class="inp" type="text" id="cm-desc" data-k="cm-desc" value="${h(v || 'Scratch paper')}"><span class="help">Something on the table: scratch paper, an atlas, a formula sheet on paper.</span><span class="qn">qti-physical-material</span></div><p class="help">A file the student can open (qti-digital-material, with an icon) is added in the item: Properties › Companion materials › Add a file… It must be in the package (CAT-03).</p>` },
};
function compDialog(k, its, back) {
  const D = COMP_DLG[k]; const v = its[0].comp[k]; S.cmCtx = { k, its: its.map((i) => i.path), back };
  showDialog(dlg('cm', `${D.title} for ${its.length === 1 ? its[0].id : its.length + ' items'}`, `${its.length > 1 ? `<p>Every one of these items gets the same ${D.title.toLowerCase()}: ${its.map((i) => `<b>${h(i.id)}</b>`).join(', ')}. QTI keeps it per item; the editor writes it in each.</p>` : ''}${D.body(v)}`, its.length > 1 ? `Set for ${its.length} items` : 'Set'), back);
  if (k === 'calc') $('#scrim').addEventListener('change', (e) => { if (e.target.name === 'cm-type' && Object.values(CALC_DESC).includes($('#cm-desc').value)) $('#cm-desc').value = CALC_DESC[e.target.value]; });
  if (k === 'rule') $('#scrim').addEventListener('change', (e) => { if (e.target.name === 'cm-sys') for (const id of ['cm-majoru', 'cm-minoru']) $('#' + id).innerHTML = UNITS[e.target.value].map((u, i) => `<option ${i === (id === 'cm-majoru' ? 1 : 0) ? 'selected' : ''}>${u}</option>`).join(''); });
  enterOk('cm');
}
function cmOk() {
  const { k, its, back } = S.cmCtx; const D = COMP_DLG[k]; const v = D.make(); const note = $('#cm-note');
  if (k !== 'phys' && !v.desc) { note.textContent = 'A description is required.'; $('#cm-desc').focus(); return; }
  if (k === 'phys' && !v) { note.textContent = 'Say what the student needs.'; $('#cm-desc').focus(); return; }
  if (k === 'rule' && !/^[1-9]\d*$/.test(v.min)) { note.textContent = 'The length is a whole number, 1 or more.'; $('#cm-min').focus(); return; }
  if ((k === 'rule' || k === 'prot') && !(+v.major.v > 0)) { note.textContent = 'Large marks need a number above 0.'; $('#cm-major').focus(); return; }
  closeDialog('xx');
  change(() => { for (const p of its) docOf(p).comp[k] = clone(v); });
  render(back); say(`${D.title} set for ${its.length === 1 ? docOf(its[0]).id : its.length + ' items'}: ${compSays({ [k]: v }, k)}.`);
}
/** Path 6: a link to a shared text that is not in the package. */
function repairDialog(it, ref, back) {
  S.rpCtx = { it: it.path, ref: ref.id, back };
  const free = P().stims.filter((s) => !it.refs.some((r) => stimOfRef(P(), it, r) === s));
  showDialog(dlg('rp', `Repair the link in ${it.id}`, `<p><b>${h(ref.href)}</b> is not in the package${ref.title ? ` (it was called “${h(ref.title)}”)` : ''}.</p><fieldset class="dfs"><legend>Link ${h(it.id)} to</legend>${free.map((s, i) => `<label class="chk"><input type="radio" name="rp" value="${h(s.path)}" data-k="rp-${i}" ${i === 0 ? 'checked' : ''}>${h(s.title)} <span class="muted">&nbsp;${h(s.path)} · used by ${usedBy(P(), s).length}</span></label>`).join('')}<label class="chk"><input type="radio" name="rp" value="" data-k="rp-none" ${free.length ? '' : 'checked'}>Nothing: remove the link</label></fieldset><p class="help">The place of the text in the item stays as it was.</p>`, 'Repair'), back); enterOk('rp');
}
function rpOk() {
  const it = docOf(S.rpCtx.it); const ref = it.refs.find((r) => r.id === S.rpCtx.ref); const v = $('input[name="rp"]:checked').value; const st = v && docOf(v); const back = S.rpCtx.back;
  closeDialog('xx');
  change(() => { const place = ref.place; const at = it.blocks.findIndex((b) => b.t === 'dock' && b.id === ref.id); unlink(P(), it, ref); if (st) { link(P(), it, st, place === 'here' ? 'player' : place); if (place === 'here') setPlace(it, it.refs[it.refs.length - 1], 'here', at < 0 ? 0 : at); } });
  S.g.c = Math.min(S.g.c, sheetModel().cols.length - 1); render(back);
  say(st ? `${it.id} is now linked to “${st.title}”. It is used by ${usedBy(P(), st).length} items.` : `The link is removed from ${it.id}.`);
}
/** Insert › Existing shared text…: link from the item itself. */
function linkDialog() {
  const it = cur(); if (!it || it.kind !== 'item') { say('Open an item first.'); return; }
  const free = P().stims.filter((s) => !it.refs.some((r) => stimOfRef(P(), it, r) === s)); if (!free.length) { say('This item already uses every shared text of the package.'); return; }
  S.lkCtx = { it: it.path };
  showDialog(dlg('lk', `Use a shared text in ${it.id}`, `<fieldset class="dfs"><legend>Shared text</legend>${free.map((s, i) => `<label class="chk"><input type="radio" name="lk" value="${h(s.path)}" data-k="lk-${i}" ${i === 0 ? 'checked' : ''}>${h(s.title)} <span class="muted">&nbsp;used by ${usedBy(P(), s).length}</span></label>`).join('')}</fieldset><p class="help">For several items at once: the Shared materials sheet (${KEY('Ctrl+Shift+K')}).</p>`, 'Use it'), selOf(it)); enterOk('lk');
}
function lkOk() { const it = docOf(S.lkCtx.it); const st = docOf($('input[name="lk"]:checked').value); closeDialog('xx'); change(() => link(P(), it, st)); const r = it.refs[it.refs.length - 1]; S.sel[it.path] = 'r-' + r.id; render('r-' + r.id); say(`“${st.title}” is now in ${it.id}, ${PLACE[r.place]}. Choose its place in Properties.`); }

// ---------------------------------------------------------------------------------------------------------------
// properties, problems, package pane
const sec = (id, title, body, open = true) => `<details class="sec" ${(S.secOpen[id] ?? open) ? 'open' : ''} data-sec="${id}"><summary data-k="sum-${id}">${ico('chev', 'i chev')}${h(title)}</summary><div class="secbody">${body}</div></details>`;
function compSec(it) { return sec('comp', 'Companion materials', `<table class="t cmt"><tbody>${COMP_COLS.map(([k, l]) => `<tr><th scope="row">${l}</th><td>${h(compSays(it.comp, k)) || '<span class="muted">none</span>'}</td><td><button class="btn small" data-act="comp" data-v="${k}" data-k="pc-${k}" aria-label="${l}: ${it.comp[k] ? 'change' : 'add'}">${it.comp[k] ? 'Change…' : 'Add…'}</button></td></tr>`).join('')}</tbody></table>${it.comp.rest.length ? `<p class="help">Also kept as they are: ${it.comp.rest.map((r) => h(r.n)).join(', ')}.</p>` : ''}<p class="help">Companion materials belong to one item. To give several items the same: <button class="link" data-act="sheet" data-k="pc-sheet">Shared materials sheet</button>. Whether a student gets a calculator at all is in the student profile (step 7).</p><span class="qn">qti-companion-materials-info</span>`); }
function propsHtml() {
  const d = cur(); const p = P();
  if (!d) {
    const { rows, cols } = sheetModel(); const it = rows[S.g.r]; const c = cols[S.g.c]; if (!it || !c) return '<div class="ptitle"><b>Shared materials</b></div>';
    const ci = cellInfo(it, c);
    if (c.t === 'stim') { const us = usedBy(p, c.st); return `<div class="ptitle"><b>${h(c.label)}</b><span class="muted">Shared text · ${h(c.st.path)}</span></div>${sec('used', `Used by ${us.length} of ${p.items.length} items`, us.length ? `<ul class="fblist">${us.map((u) => `<li>${h(u.id)} — ${PLACE[u.refs.find((r) => stimOfRef(p, u, r) === c.st).place]}</li>`).join('')}</ul>` : '<p class="muted">Not used yet. Space on a cell links it.</p>')}${sec('cell', `${it.id}`, `<p>${ci.on ? `Linked, ${h(ci.text)}.` : 'Not linked.'}</p><p class="help">Space links or unlinks. The editor writes the reference in the item and the dependency in the manifest. <span class="qn">qti-assessment-stimulus-ref · dependency</span></p>`)}`; }
    if (c.t === 'missing') return `<div class="ptitle"><b>${h(c.label)}</b><span class="muted">${h(c.path)} · not in the package</span></div>${sec('cell', 'Broken link', `<p>${ci.on ? `${h(it.id)} links to this file, but it is not there.` : `${h(it.id)} does not use it.`}</p><p><button class="btn" data-act="grid-enter" data-k="pm-repair">Repair the link…</button></p>`)}`;
    return `<div class="ptitle"><b>${h(c.label)}</b><span class="muted">Companion material · ${h(it.id)}</span></div>${sec('cell', 'This item', `<p>${h(ci.text) || 'None.'}${ci.differs ? ' <b>Differs from most items.</b>' : ''}</p><p><button class="btn" data-act="grid-enter" data-k="pm-set">${ci.text ? 'Change…' : 'Add…'}</button> ${ci.differs ? `<button class="btn" data-act="grid-usual" data-k="pm-usual">Make it the same as most</button>` : ''}</p>`)}${sec('all', 'In the package', `<ul class="fblist">${[...c.count].sort((a, b) => b[1] - a[1]).map(([v, n]) => `<li>${n} × ${h(compSays({ [c.k]: JSON.parse(v) }, c.k))}</li>`).join('') || '<li class="muted">No item has one.</li>'}</ul><p class="help">QTI has no companion materials for a whole test: the editor writes the same in each item (ADR 0015).</p>`)}`;
  }
  if (d.kind === 'stim') {
    const us = usedBy(p, d);
    return `<div class="ptitle"><b>Shared text</b><span class="muted">${h(d.path)}</span></div>${sec('doc', 'This text', `<div class="field"><label for="st-title">Title</label><input class="inp" id="st-title" data-k="st-title" value="${h(d.title)}"><span class="qn">title</span></div><div class="field"><label for="st-lang">Language</label><input class="inp" id="st-lang" data-k="st-lang" value="${h(d.lang ?? '')}"><span class="qn">xml:lang</span></div><p><span class="lbl">Name in the package</span> <span class="mono">${h(d.id)}</span><span class="qn"> identifier</span></p>`)}
    ${sec('used', `Used by ${us.length} item${us.length === 1 ? '' : 's'}`, `${us.length ? `<ul class="fblist">${us.map((u, i) => `<li><button class="link" data-act="open" data-v="${h(u.path)}" data-k="pu-${i}">${h(u.id)}</button> — ${PLACE[u.refs.find((r) => stimOfRef(p, u, r) === d).place]}</li>`).join('')}</ul>` : '<p class="muted">No item uses it.</p>'}<p class="help">Keeping these items together in a test is a section in the test (Test › Section › Keep together, step 8).</p>`)}
    ${sec('css', 'Stylesheets of this text', `${d.sheets.length ? `<ul class="fblist">${d.sheets.map((s, i) => `<li><span class="mono">${h(s)}</span> <button class="btn small" data-act="css-del" data-v="${i}" data-k="css-del-${i}" aria-label="Remove ${h(s)}">Remove</button></li>`).join('')}</ul>` : '<p class="muted">None.</p>'}<div class="field"><label for="css-new">Add a stylesheet</label><input class="inp mono" id="css-new" data-k="css-new" placeholder="styles/reading.css"></div><p class="help">A stylesheet here styles this text only, not the questions of the items that use it; and the stylesheet of an item does not reach this text.</p><span class="qn">qti-stylesheet</span>`, false)}
    ${sec('cat', 'Alternatives for students', `<p class="help">Alternatives for this text (a simpler wording, sign language, a description of a picture) are made as in an item (Accessibility, step 7) and are stored with this text, so every item that uses it has them.</p>${d.catalog ? '<p>This text has alternatives; they are kept.</p>' : ''}<span class="qn">qti-catalog-info · data-catalog-idref (CAT-01)</span>`, false)}`;
  }
  const k = selOf(d);
  if (k.startsWith('r-')) {
    const r = d.refs.find((r) => 'r-' + r.id === k); const st = stimOfRef(p, d, r);
    if (!st) return `<div class="ptitle"><b>Shared text not found</b><span class="muted">${h(r.href)}</span></div>${sec('fix', 'Repair', `<p>The file is not in the package (STIM-01).</p><p><button class="btn" data-act="repair" data-v="${h(r.id)}" data-k="pr-repair">Repair the link…</button></p>`)}`;
    const us = usedBy(p, st); const sideOn = r.place === 'left' || r.place === 'right';
    return `<div class="ptitle"><b>Shared text “${h(st.title)}”</b><span class="muted">${h(st.path)} · used by ${us.length} item${us.length === 1 ? '' : 's'}</span></div>
    ${sec('place', 'Where does it go in this item?', `<div role="radiogroup" aria-label="Place of the shared text">${[['player', 'The player decides'], ['here', 'In the text, at a fixed spot'], ['left', 'Left of the question'], ['right', 'Right of the question']].map(([v, l]) => `<label class="chk"><input type="radio" name="pl" value="${v}" data-k="pl-${v}" ${r.place === v ? 'checked' : ''}>${l}</label>`).join('')}</div>
      ${sideOn ? `<div class="field"><label for="pl-w">Width of the text</label><select class="sel" id="pl-w" data-k="pl-w">${[[4, 'A third'], [5, 'A little under half'], [6, 'Half'], [7, 'A little over half'], [8, 'Two thirds']].map(([w, l]) => `<option value="${w}" ${d.w === w ? 'selected' : ''}>${l} (${w} of 12)</option>`).join('')}</select><span class="qn">qti-layout-row · qti-layout-col${d.w}</span></div><p class="help">A player without the layout stylesheet shows the text ${r.place === 'left' ? 'above' : 'under'} the question.</p>${d.refs.filter((x) => x.place === 'left' || x.place === 'right').length > 1 ? '<p class="help">All shared texts beside the question are in one column: choosing the other side moves them together.</p>' : ''}` : ''}
      ${r.place === 'here' ? `<p class="help">${KEY('Alt+↑')} and ${KEY('Alt+↓')} move it between the paragraphs.</p>` : ''}${r.place === 'player' ? '<p class="help">Nothing is written about the place: each test player puts the text where it wants. It is shown above the question here.</p>' : ''}<span class="qn">data-stimulus-idref · class="qti-shared-stimulus"</span>`)}
    ${sec('src', 'The text itself', `<p>You change the text in its own file; the change shows in ${us.length === 1 ? 'this item' : `all ${us.length} items`}.</p><p><button class="btn" data-act="open" data-v="${h(st.path)}" data-k="pr-open">Open the shared text</button> <button class="btn" data-act="unlink" data-v="${h(r.id)}" data-k="pr-unlink">Remove from this item</button></p><ul class="fblist">${us.map((u) => `<li>${h(u.id)}${u === d ? ' (this item)' : ''}</li>`).join('')}</ul>`)}
    ${sec('qti', 'Names in the QTI', `<p><span class="lbl">Link name</span> <span class="mono">${h(r.id)}</span><span class="qn"> identifier</span></p><p><span class="lbl">File</span> <span class="mono">${h(r.href)}</span><span class="qn"> href</span></p><div class="field"><label for="rf-title">Title</label><input class="inp" id="rf-title" data-k="rf-title" data-ref="${h(r.id)}" value="${h(r.title)}"><span class="qn">title</span></div>`, false)}`;
  }
  return `<div class="ptitle"><b>Item ${h(d.id)}</b><span class="muted">${h(d.title)}</span></div>${sec('texts', 'Shared texts in this item', `${d.refs.length ? `<ul class="fblist">${d.refs.map((r) => { const st = stimOfRef(p, d, r); return `<li>${st ? h(st.title) : `<span class="err">${h(r.href)} (not found)</span>`} — ${PLACE[r.place]}</li>`; }).join('')}</ul>` : '<p class="muted">None.</p>'}<p><button class="btn" data-act="share" data-k="pi-share">Make a shared text of the selection…</button></p><p><button class="btn" data-act="linkdlg" data-k="pi-link">Use an existing shared text…</button></p>`)}${compSec(d)}`;
}
const FIX = { 'STIM-01': 'Repair the link…', 'PKG-03': 'Add it to the manifest' };
function problemsHtml() {
  const ps = problems(); if (!ps.length) return `<p class="empty">${ico('ok')} No problems in the package.</p>`;
  return `<ul class="plist">${ps.map((p, i) => `<li class="${p.sev}"><span class="sev">${ico(p.sev === 'error' ? 'err' : 'warn')}${p.sev === 'error' ? 'Error' : p.sev === 'warning' ? 'Warning' : 'Note'}</span><span class="pm"><b>${h(fileOf(p.path))}</b> — ${h(p.msg)} <span class="qn">${h(p.id)} · ${h(p.spec)}</span></span><button class="btn small" data-act="goto" data-v="${i}" data-k="pg-${i}">Go to</button>${FIX[p.id] ? `<button class="btn small" data-act="fix" data-v="${i}" data-k="pf-${i}">${FIX[p.id]}</button>` : ''}</li>`).join('')}</ul>`;
}
function fixProblem(i) {
  const p = problems()[i]; if (!p) return;
  if (p.id === 'STIM-01') { const it = docOf(p.path); const ref = it.refs.find((r) => !stimOfRef(P(), it, r)) || it.refs[0]; return repairDialog(it, ref, 'tab-problems'); }
  if (p.id === 'PKG-03') {
    let n = 0; change(() => { for (const it of P().items) for (const r of it.refs) { const st = stimOfRef(P(), it, r); const ri = resOf(P(), it.path); const rs = st && resOf(P(), st.path); if (ri && rs && !ri.deps.includes(rs.id)) { ri.deps.push(rs.id); n++; } } });
    render('tab-problems'); say(`${n} missing dependenc${n === 1 ? 'y' : 'ies'} added to the manifest. ${problems().length} problem${problems().length === 1 ? '' : 's'} left.`);
  }
}
function gotoProblem(i) { const p = problems()[i]; if (!p) return; if (p.path === 'imsmanifest.xml') { S.cur = 'sheet'; S.xml = true; render('xmlpre'); say('The manifest of the package, read-only. The editor keeps it up to date.'); return; } const d = docOf(p.path); if (d.kind === 'item') { const r = d.refs.find((r) => !stimOfRef(P(), d, r)); if (r) S.sel[d.path] = 'r-' + r.id; } openTab(p.path); }
function pkgHtml() {
  const f = S.pkgf.trim().toLowerCase(); const m = (d) => !f || (d.path + ' ' + d.title).toLowerCase().includes(f);
  const li = (d, extra) => `<li><button class="pkgf" data-act="open" data-v="${h(d.path)}" data-k="pk-${h(d.path)}" aria-current="${S.cur === d.path}">${ico(d.kind === 'stim' ? 'text' : 'doc')}<span class="pn">${h(fileOf(d.path))}</span><span class="pe">${extra}</span></button></li>`;
  const bad = new Set(problems().filter((p) => p.sev === 'error').map((p) => p.path));
  return `<div class="pkghead" id="pkghead">Package</div><div class="pkgfilter"><label class="sr" for="pkgf">Filter files</label><input class="inp" id="pkgf" data-k="pkgf" value="${h(S.pkgf)}" placeholder="Filter files"></div><div class="pkglist"><h3 id="pk-i">Items</h3><ul aria-labelledby="pk-i">${P().items.filter(m).map((d) => li(d, `${bad.has(d.path) ? '<span class="err">problem</span> ' : ''}${d.refs.length ? d.refs.length + ' text' + (d.refs.length > 1 ? 's' : '') : ''}`)).join('')}</ul><h3 id="pk-s">Shared texts</h3><ul aria-labelledby="pk-s">${P().stims.filter(m).map((d) => li(d, `used by ${usedBy(P(), d).length}`)).join('') || '<li class="muted">None yet.</li>'}</ul></div>`;
}

// ---------------------------------------------------------------------------------------------------------------
// menus, render
const MENUS = () => [
  ['File', [['Save all (shows the QTI of this file)', 'xml', 'Ctrl+S']]],
  ['Edit', [['Undo', 'undo', 'Ctrl+Z'], ['Redo', 'redo', 'Ctrl+Y'], ['Make the same as the cell above', 'grid-fill', 'Ctrl+D', S.cur === 'sheet' ? '' : 'Works in the Shared materials sheet.']]],
  ['View', [['Shared materials sheet', 'sheet', 'Ctrl+Shift+K'], [S.student ? 'Show the editor labels' : 'As the student sees it', 'student'], ['QTI of this file (read-only)', 'xml'], ['Problems', 'pane']]],
  ['Insert', [['Shared text from the selected paragraphs…', 'share', 'Ctrl+Shift+M', cur() && cur().kind === 'item' ? '' : 'Open an item and select paragraphs first.'], ['Existing shared text…', 'linkdlg', '', cur() && cur().kind === 'item' ? '' : 'Open an item first.'], ['New empty shared text…', 'none', '', 'File › New › Shared text (step 1). Not in this prototype.'], ['Question…', 'none', '', cur() && cur().kind === 'stim' ? 'A shared text has no questions and no scoring. Put the question in an item.' : 'Step 3; not in this prototype.']]],
];
function menubarHtml() { return MENUS().map(([t], i) => `<li role="none"><button class="mtop" role="menuitem" aria-haspopup="menu" aria-expanded="${S.menu === i}" data-act="menu" data-v="${i}" data-k="menu-${i}" tabindex="${i === 0 ? 0 : -1}">${t}</button>${S.menu === i ? `<ul class="menu" role="menu" aria-label="${t}">${MENUS()[i][1].map(([l, a, k, off], j) => `<li role="none"><button class="mi" role="menuitem" data-act="mi" data-v="${a}" data-k="mi-${i}-${j}" tabindex="-1" ${off ? `aria-disabled="true" title="${h(off)}"` : ''}>${h(l)}${off ? `<span class="sr">. ${h(off)}</span>` : ''}${k ? `<span class="k">${h(KEY(k))}</span>` : ''}</button></li>`).join('')}</ul>` : ''}</li>`).join(''); }
function toolbarHtml() {
  const d = cur();
  return `<button class="tbtn" data-act="undo" data-k="tb-undo" aria-label="Undo" title="Undo (${KEY('Ctrl+Z')})">${ico('undo')}</button><button class="tbtn" data-act="redo" data-k="tb-redo" aria-label="Redo" title="Redo (${KEY('Ctrl+Y')})">${ico('redo')}</button><span class="tb-sep"></span>
  <button class="tbtn" data-act="share" data-k="tb-share" ${d && d.kind === 'item' ? '' : 'aria-disabled="true" title="Open an item and select paragraphs first."'} ${d && d.kind === 'item' ? `title="Make a shared text of the selected paragraphs (${KEY('Ctrl+Shift+M')})"` : ''}>${ico('link')}Share text</button>
  <button class="tbtn" data-act="sheet" data-k="tb-sheet" aria-pressed="${S.cur === 'sheet' && !S.xml}" title="Shared materials sheet (${KEY('Ctrl+Shift+K')})">${ico('grid')}Shared materials</button>
  <span class="grow"></span><button class="tbtn" data-act="student" data-k="tb-student" aria-pressed="${S.student}" ${d && d.kind === 'item' ? '' : 'aria-disabled="true" title="For an item."'}>${ico('eye')}As the student sees it</button>`;
}
function render(focusK) {
  const ae = document.activeElement; const keep = focusK || (ae && ae.dataset && ae.dataset.k);
  const d = cur(); const ps = problems();
  $('#wtitle').textContent = `${d ? fileOf(d.path) : 'Shared materials'} — wadden-package — QTI Editor`;
  $('#menubar').innerHTML = menubarHtml(); $('#toolbar').innerHTML = toolbarHtml(); $('#pkg').innerHTML = pkgHtml();
  $('#doctabs').innerHTML = S.tabs.map((t, i) => `<button role="tab" class="doctab" aria-selected="${t === S.cur}" tabindex="${t === S.cur ? 0 : -1}" data-act="tab" data-v="${h(t)}" data-k="doc-${i}">${t === 'sheet' ? ico('grid') + 'Shared materials' : h(fileOf(t))}</button>`).join('');
  const files = packageFiles(P());
  const main = S.xml ? `<div class="desk xmlv"><pre class="xml" tabindex="0" data-k="xmlpre" aria-label="QTI of ${d ? h(d.path) : 'imsmanifest.xml'}, read-only">${h(files[d ? d.path : 'imsmanifest.xml'])}</pre></div>` : !d ? sheetHtml() : d.kind === 'item' ? itemPageHtml(d) : stimPageHtml(d);
  const pane = S.paneOpen ? `<section class="pane" aria-label="Problems"><div class="panetabs"><div class="tabl" role="tablist" aria-label="Overview"><button role="tab" class="sheettab" id="tab-problems" data-k="tab-problems" aria-selected="true" aria-controls="panebody" tabindex="0">Problems (${ps.length})</button></div><span class="grow"></span><button class="tbtn" data-act="closepane" data-k="pane-x" aria-label="Close Problems">×</button></div><div class="panebody" id="panebody" role="tabpanel" aria-labelledby="tab-problems">${problemsHtml()}</div></section>` : '';
  $('#docbody').innerHTML = `<div class="mainarea">${main}</div>${pane}`;
  $('#side').innerHTML = `<div class="sidehead" id="sidehead">Properties</div><div class="sidebody">${propsHtml()}</div>`;
  const errs = ps.filter((p) => p.sev === 'error').length;
  $('#status').innerHTML = `<button data-act="pane" data-k="st-prob">${ico(ps.length ? (errs ? 'err' : 'warn') : 'ok')}${ps.length ? `${ps.length} problem${ps.length > 1 ? 's' : ''}` : 'No problems'}</button><span>${P().items.length} items · ${P().stims.length} shared text${P().stims.length === 1 ? '' : 's'}</span><span class="grow" id="smsg"></span><span class="views"><button data-act="xml" data-k="view-xml" aria-pressed="${S.xml}">QTI</button></span>`;
  const el = keep && $(`[data-k="${CSS.escape(keep)}"]`);
  if (el) { el.focus(); if (el.isContentEditable) caretEnd(el); else if (el.tagName === 'INPUT' && (el.type === 'text' || !el.getAttribute('type'))) el.setSelectionRange(el.value.length, el.value.length); }
  if (!$('#scrim') && (!el || document.activeElement !== el)) focusMain();
}
function caretEnd(el) { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
function focusMain() { const d = cur(); const k = S.xml ? 'xmlpre' : !d ? `c-${S.g.r}-${S.g.c}` : selOf(d); const el = $(`[data-k="${CSS.escape(k)}"]`) || $('[data-k="tb-sheet"]'); el.focus(); }

// ---------------------------------------------------------------------------------------------------------------
// events
function act(a, v, el) {
  if (el && el.getAttribute('aria-disabled') === 'true') { say(el.title || 'Not available here.'); return; }
  const d = cur();
  switch (a) {
    case 'tab': S.cur = v; S.xml = false; S.selEnd = null; render(el.dataset.k); break;
    case 'open': openTab(v); say(`${fileOf(v)} opened.`); break;
    case 'menu': S.menu = S.menu === +v ? null : +v; render(S.menu === null ? 'menu-' + v : `mi-${v}-0`); break;
    case 'mi': S.menu = null; render(); act(v); break;
    case 'undo': restore(S.undo, S.redo); break;
    case 'redo': restore(S.redo, S.undo); break;
    case 'sheet': S.cur = 'sheet'; S.xml = false; render(); focusMain(); say('Shared materials: items in rows, shared texts and companion materials in columns.'); break;
    case 'sheet-at': { const { cols } = sheetModel(); const st = docOf(v); S.cur = 'sheet'; S.xml = false; S.uses = ''; S.filter = ''; const m = sheetModel(); S.g.c = Math.max(0, m.cols.findIndex((c) => c.st === st)); const from = d && d.kind === 'item' ? m.rows.indexOf(d) : m.rows.findIndex((r) => usedBy(P(), st).includes(r)); S.g.r = S.g.r2 = Math.max(0, from); render(); focusMain(); say(`Shared materials, column “${st.title}”. Space links it to the item of a row.`); break; }
    case 'student': S.student = !S.student; render('tb-student'); say(S.student ? 'The page as the student sees it; editor labels hidden.' : 'Editor labels shown.'); break;
    case 'xml': S.xml = !S.xml; render(S.xml ? 'xmlpre' : undefined); if (!S.xml) focusMain(); break;
    case 'pane': S.paneOpen = true; render('tab-problems'); break;
    case 'closepane': S.paneOpen = false; render(); focusMain(); break;
    case 'dismiss': S.info = null; render(); focusMain(); break;
    case 'share': shareDialog(); break;
    case 'sh-ok': shOk(); break;
    case 'gd-ok': gdOk(); break;
    case 'cm-ok': cmOk(); break;
    case 'rp-ok': rpOk(); break;
    case 'lk-ok': lkOk(); break;
    case 'linkdlg': linkDialog(); break;
    case 'dlgclose': closeDialog(); break;
    case 'comp': compDialog(v, [d], 'pc-' + v); break;
    case 'grid-enter': gridEnter(); break;
    case 'grid-fill': gridFill(); break;
    case 'grid-usual': { const { rows, cols } = sheetModel(); const c = cols[S.g.c]; const it = rows[S.g.r]; change(() => { it.comp[c.k] = JSON.parse(c.usual); }); render(`c-${S.g.r}-${S.g.c}`); say(`${c.label} of ${it.id} is now the same as most items: ${compSays(it.comp, c.k)}.`); break; }
    case 'repair': repairDialog(d, d.refs.find((r) => r.id === v), 'r-' + v); break;
    case 'unlink': { const r = d.refs.find((r) => r.id === v); const st = stimOfRef(P(), d, r); change(() => unlink(P(), d, r)); render(); focusMain(); say(`“${st ? st.title : r.href}” removed from ${d.id}. The text itself is still in the package${st ? `, used by ${usedBy(P(), st).length}` : ''}. Undo brings the link back.`); break; }
    case 'css-del': change(() => d.sheets.splice(+v, 1)); render('css-new'); break;
    case 'fix': fixProblem(+v); break;
    case 'goto': gotoProblem(+v); break;
    case 'none': break;
  }
}
function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (S.menu !== null && !e.target.closest('.menubar')) { S.menu = null; render(); }
  if (b) { e.preventDefault(); act(b.dataset.act, b.dataset.v, b); return; }
  const cell = e.target.closest('td[data-r]'); if (cell && cell.closest('#grid')) { gridSet(+cell.dataset.r, +cell.dataset.c, e.shiftKey); return; }
  const st = e.target.closest('#paper [data-k]'); const d = cur();
  if (st && d && !st.isContentEditable && !st.closest('[contenteditable="true"]') && /^(b\d+|q|r-.+)$/.test(st.dataset.k)) { S.sel[d.path] = st.dataset.k; S.selEnd = null; render(st.dataset.k); }
}
function syncText(t) {
  const d = cur(); const b = d.blocks[+t.dataset.bi]; const v = t.textContent.replace(/ /g, ' ');
  if (S.typing !== d.path + t.dataset.k) { S.undo.push(JSON.stringify(S.P)); S.redo = []; S.typing = d.path + t.dataset.k; }
  if (b.t === 'table') { if (t.dataset.r === 'h') b.head[+t.dataset.c] = v; else b.rows[+t.dataset.r][+t.dataset.c] = v; } else b.s = v;
  probMemo = null;
}
function onBeforeInput(e) {
  const t = e.target; const d = cur();
  if (!t.isContentEditable || !d || d.kind !== 'stim' || S.confirmed[d.path] || usedBy(P(), d).length < 2) return;
  e.preventDefault(); guardDialog(d, t.dataset.k);
}
function onInput(e) { const t = e.target; if (t.isContentEditable && t.dataset.bi !== undefined) { syncText(t); return; } if (t.dataset.k === 'sf') { S.filter = t.value; S.g.r = S.g.r2 = 0; render('sf'); } if (t.dataset.k === 'pkgf') { S.pkgf = t.value; render('pkgf'); } }
function onChange(e) {
  const t = e.target; const k = t.dataset.k || ''; const d = cur(); let msg = '';
  if (t.closest('#scrim')) return;
  if (k === 'su') { S.uses = t.value; S.g.r = S.g.r2 = 0; render('su'); say(`${sheetModel().rows.length} items shown.`); return; }
  if (k.startsWith('pl-') && k !== 'pl-w') {
    const r = d.refs.find((r) => 'r-' + r.id === selOf(d)); const st = stimOfRef(P(), d, r);
    change(() => setPlace(d, r, t.value, d.blocks.filter((b) => b.t !== 'dock').length ? 0 : 0));
    msg = `“${st.title}” in ${d.id}: ${PLACE[t.value]}.${t.value === 'here' ? ` It stands first; ${KEY('Alt+↓')} moves it down.` : ''}`;
  } else if (k === 'pl-w') { change(() => { d.w = +t.value; }); msg = `The text takes ${t.value} of 12 columns, the question ${12 - t.value}.`; }
  else if (k === 'st-title') { change(() => { d.title = t.value.trim() || d.title; for (const it of usedBy(P(), d)) for (const r of it.refs) if (stimOfRef(P(), it, r) === d) r.title = d.title; }); msg = `Title: ${d.title}. The links in ${usedBy(P(), d).length} items follow.`; }
  else if (k === 'st-lang') { change(() => { d.lang = t.value.trim() || null; }); msg = d.lang ? `Language: ${d.lang}.` : 'No language: xml:lang is left out, and Problems reports it.'; }
  else if (k === 'rf-title') { change(() => { d.refs.find((r) => r.id === t.dataset.ref).title = t.value.trim(); }); msg = 'Title of the link changed.'; }
  else if (k === 'css-new') { const v = t.value.trim(); if (!v || d.sheets.includes(v)) return; change(() => d.sheets.push(v)); msg = `Stylesheet ${v} added. It styles this text only.`; }
  else return;
  setTimeout(() => { const a = document.activeElement; render(a && a.dataset && a.dataset.k ? a.dataset.k : k); if (msg) say(msg); }, 0);
}
const REGIONS = ['#menubar', '#toolbar', '#pkg', '#doctabs', '#paper, #sheetview, .xmlv', '.pane', '#side', '#status'];
function f6(back) { const ae = document.activeElement; const i = REGIONS.findIndex((r) => ae.closest(r)); const n = REGIONS.length; for (let s = 1; s <= n; s++) { const r = $(REGIONS[(i + (back ? -s : s) + n * 2) % n]); if (!r) continue; const f = r.matches('#paper') ? $(`[data-k="${CSS.escape(selOf(cur()))}"]`) : r.matches('#sheetview') ? $(`[data-k="c-${S.g.r}-${S.g.c}"]`) : r.querySelector('[tabindex="0"], button:not([tabindex="-1"]), select, input, summary'); if (f) { f.focus(); return; } } }
function onKey(e) {
  const t = e.target; const k = e.key; const mod = e.ctrlKey || e.metaKey; const d = cur();
  if ($('#scrim')) {
    if (k === 'Escape') { e.preventDefault(); closeDialog(); return; }
    if (k === 'Tab') { const f = [...$('#scrim').querySelectorAll('input:not([disabled]), select, button')].filter((el) => el.type !== 'radio' || el.checked || !$('#scrim').querySelector(`input[name="${el.name}"]:checked`)); const i = f.indexOf(t); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    return;
  }
  if (mod && e.shiftKey && (k === 'M' || k === 'm')) { e.preventDefault(); shareDialog(); return; }
  if (mod && e.shiftKey && (k === 'K' || k === 'k')) { e.preventDefault(); if (d && d.kind === 'item' && selOf(d).startsWith('r-')) { const r = d.refs.find((r) => 'r-' + r.id === selOf(d)); const st = stimOfRef(P(), d, r); if (st) { act('sheet-at', st.path); return; } } if (d && d.kind === 'stim') { act('sheet-at', d.path); return; } act('sheet'); return; }
  if (mod && !e.shiftKey && (k === 'z' || k === 'Z') && !t.isContentEditable && t.tagName !== 'INPUT') { e.preventDefault(); act('undo'); return; }
  if (mod && (k === 'y' || k === 'Y') && !t.isContentEditable && t.tagName !== 'INPUT') { e.preventDefault(); act('redo'); return; }
  if (mod && (k === 's' || k === 'S')) { e.preventDefault(); act('xml'); return; }
  if (k === 'F6') { e.preventDefault(); f6(e.shiftKey); return; }
  if (e.altKey && !mod && !e.shiftKey && /^[fevi]$/i.test(k)) { e.preventDefault(); const i = 'fevi'.indexOf(k.toLowerCase()); S.menu = i; render(`mi-${i}-0`); return; }
  if (t.closest('.menubar')) {
    if (k === 'Escape') { e.preventDefault(); const m = S.menu; S.menu = null; render(m !== null ? 'menu-' + m : undefined); return; }
    if (t.classList.contains('mi') && (k === 'ArrowDown' || k === 'ArrowUp')) { e.preventDefault(); const items = [...t.closest('.menu').querySelectorAll('.mi')]; items[(items.indexOf(t) + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); return; }
    if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); const n = MENUS().length; const c = S.menu ?? +t.dataset.k.split('-')[1]; const j = (c + (k === 'ArrowRight' ? 1 : -1) + n) % n; if (S.menu !== null) { S.menu = j; render(`mi-${j}-0`); } else $(`[data-k="menu-${j}"]`).focus(); return; }
    if (t.classList.contains('mtop') && (k === 'ArrowDown' || k === 'Enter' || k === ' ')) { e.preventDefault(); S.menu = +t.dataset.v; render(`mi-${S.menu}-0`); return; }
    return;
  }
  if (t.closest('#grid') && t.dataset.r !== undefined) {
    const r = +t.dataset.r; const c = +t.dataset.c;
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); gridSet(r + (k === 'ArrowDown' ? 1 : -1), c, e.shiftKey); return; }
    if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); gridSet(r, c + (k === 'ArrowRight' ? 1 : -1)); return; }
    if (k === 'Home' || k === 'End') { e.preventDefault(); const m = sheetModel(); if (mod) gridSet(k === 'Home' ? 0 : m.rows.length - 1, c, e.shiftKey); else gridSet(r, k === 'Home' ? 0 : m.cols.length - 1); return; }
    if (k === ' ') { e.preventDefault(); gridToggle(); return; }
    if (k === 'Enter' || k === 'F2') { e.preventDefault(); gridEnter(); return; }
    if (k === 'Delete') { e.preventDefault(); gridClear(); return; }
    if (mod && (k === 'd' || k === 'D')) { e.preventDefault(); gridFill(); return; }
    return;
  }
  if (d && t.closest('#paper')) {
    if (t.isContentEditable) {
      if (k === 'Escape') { e.preventDefault(); S.sel[d.path] = 'b' + t.dataset.bi; render('b' + t.dataset.bi); } else if (k === 'Enter') e.preventDefault();
      else if (k === 'Tab' && t.dataset.r !== undefined) { const cells = [...t.closest('table').querySelectorAll('[contenteditable]')]; const n = cells[cells.indexOf(t) + (e.shiftKey ? -1 : 1)]; if (n) { e.preventDefault(); n.focus(); caretEnd(n); } }
      return;
    }
    const stops = d.kind === 'item' ? itemStops(d) : d.blocks.map((_, i) => 'b' + i); const i = stops.indexOf(t.dataset.k);
    if (i < 0) return;
    if (e.altKey && (k === 'ArrowDown' || k === 'ArrowUp') && d.kind === 'item' && t.dataset.k.startsWith('r-')) {
      const r = d.refs.find((r) => 'r-' + r.id === t.dataset.k); if (r.place !== 'here') { say('Choose “In the text, at a fixed spot” in Properties first.'); return; }
      e.preventDefault(); const at = d.blocks.findIndex((b) => b.t === 'dock' && b.id === r.id); const to = at + (k === 'ArrowDown' ? 1 : -1); if (to < 0 || to >= d.blocks.length) { say(k === 'ArrowDown' ? 'It is the last block before the question.' : 'It is the first block.'); return; }
      change(() => { const [b] = d.blocks.splice(at, 1); d.blocks.splice(to, 0, b); }); render(t.dataset.k); say(`Moved ${k === 'ArrowDown' ? 'down' : 'up'}: now block ${to + 1} of ${d.blocks.length}.`); return;
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      e.preventDefault(); const cur = e.shiftKey && S.selEnd !== null ? 'b' + S.selEnd : t.dataset.k; const j = Math.max(0, Math.min(stops.length - 1, stops.indexOf(cur) + (k === 'ArrowDown' ? 1 : -1))); const nk = stops[j];
      if (e.shiftKey && t.dataset.k.startsWith('b') && d.kind === 'item') { if (nk.startsWith('b')) { S.selEnd = +nk.slice(1); render(t.dataset.k); const [a, b] = selRange(d); say(`${b - a + 1} paragraphs selected.`); } return; }
      S.selEnd = null; S.sel[d.path] = nk; render(nk); return;
    }
    if (k === 'Home' || k === 'End') { e.preventDefault(); S.selEnd = null; S.sel[d.path] = stops[k === 'Home' ? 0 : stops.length - 1]; render(S.sel[d.path]); return; }
    if (k === 'Enter') {
      e.preventDefault();
      if (t.dataset.k.startsWith('r-')) { const r = d.refs.find((r) => 'r-' + r.id === t.dataset.k); const st = stimOfRef(P(), d, r); if (st) { openTab(st.path); say(`${fileOf(st.path)} opened: the text itself. It is used by ${usedBy(P(), st).length} items.`); } else repairDialog(d, r, t.dataset.k); return; }
      const ed = $(`[data-k="bt-${t.dataset.k.slice(1)}"]`) || t.querySelector('[contenteditable]'); if (ed) { ed.focus(); caretEnd(ed); } return;
    }
    if (k === 'Delete' && t.dataset.k.startsWith('r-')) { e.preventDefault(); act('unlink', t.dataset.k.slice(2)); return; }
    return;
  }
  if (t.dataset.k === 'css-new' && k === 'Enter') { e.preventDefault(); t.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (t.closest('#doctabs') && (k === 'ArrowRight' || k === 'ArrowLeft')) { e.preventDefault(); const tabs = [...t.parentElement.querySelectorAll('[role="tab"]')]; tabs[(tabs.indexOf(t) + (k === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].click(); }
  if (t.closest('#pkg') && t.classList.contains('pkgf') && (k === 'ArrowDown' || k === 'ArrowUp')) { e.preventDefault(); const fs = [...document.querySelectorAll('#pkg .pkgf')]; const n = fs[fs.indexOf(t) + (k === 'ArrowDown' ? 1 : -1)]; if (n) n.focus(); }
}

document.addEventListener('click', onClick);
document.addEventListener('keydown', onKey);
document.addEventListener('beforeinput', onBeforeInput);
document.addEventListener('input', onInput);
document.addEventListener('change', onChange);
document.addEventListener('toggle', (e) => { const d = e.target; if (d.dataset && d.dataset.sec) S.secOpen[d.dataset.sec] = d.open; }, true);
document.addEventListener('focusin', (e) => { const el = e.target; const d = cur(); if (!d || !el.closest || !el.closest('#paper') || el.isContentEditable) return; const k = el.dataset.k; if (k && /^(b\d+|q|r-.+)$/.test(k) && S.sel[d.path] !== k && S.selEnd === null) { S.sel[d.path] = k; render(k); } });
render(); focusMain();
window.qte = {
  S, files: () => packageFiles(P()), xml: (path) => packageFiles(P())[path],
  problems: () => problems().map((p) => `${p.id} ${p.sev} ${p.variant} ${fileOf(p.path)}`),
  usedBy: (path) => usedBy(P(), docOf(path)).map((i) => i.id),
  stims: () => P().stims.map((s) => s.path), cols: () => sheetModel().cols.map((c) => c.label), rows: () => sheetModel().rows.map((r) => r.id),
  item: (id) => { const it = P().items.find((i) => i.id === id); return { refs: it.refs.map((r) => `${r.id}:${r.place}`), comp: Object.fromEntries(COMP_COLS.map(([k]) => [k, compSays(it.comp, k)])), w: it.w }; },
  probe: (xml) => { const it = readItem(xml, 'items/probe.xml'); return { lang: it.lang, refs: it.refs.map((r) => r.id + ':' + r.place).join(), w: it.w, out: writeItem(it) }; }, reread: () => { const f = packageFiles(P()); const again = packageFiles(readPackage(f)); return Object.keys(f).filter((k) => f[k] !== again[k]); },
};
