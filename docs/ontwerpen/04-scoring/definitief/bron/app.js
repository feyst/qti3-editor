// ===== App: shell, item view, Points sheet, Variables sheet (rules.js has the Rules sheet, dialogs, tester) =====
const SAMPLES = /*SAMPLES*/null;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = esc;
const ic = (d, cls = '') => `<svg class="i ${cls}" viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { chev: ic('M6 3.5l4.5 4.5-4.5 4.5'), down: ic('M3.5 6l4.5 4.5 4.5-4.5'), up: ic('M3.5 10l4.5-4.5 4.5 4.5'), right: ic('M3 8h9 M9 4.5l3.5 3.5-3.5 3.5'), left: ic('M13 8h-9 M7 4.5l-3.5 3.5 3.5 3.5'), plus: ic('M8 3v10 M3 8h10'), x: ic('M4 4l8 8 M12 4l-8 8'), check: ic('M3 8.5l3 3 7-7'), play: ic('M5 3l8 5-8 5z'), del: ic('M3 4.5h10 M6 4.5V3h4v1.5 M4.5 4.5l.7 9h5.6l.7-9'), table: ic('M2.5 3h11v10h-11z M2.5 6.5h11 M6.5 3v10'), sheet: ic('M3 2.5h10v11H3z M3 6h10 M3 9.5h10 M7 2.5v11'), say: ic('M3 6h2.5l3-2.5v9L5.5 10H3z M11 5.5c1 1.4 1 3.6 0 5'), step: ic('M3 4h6 M3 8h10 M3 12h4'), back: ic('M6 4L2.5 7.5 6 11 M2.5 7.5H10a3.5 3.5 0 010 7H8') };

const S = { items: [], cur: 0, view: 'item', sheet: 'points', collapsed: new Set(), sentences: true, showQn: false, undo: [], redo: [], answers: {}, toast: '', paths: new Set(), dlg: null, menu: null, focusAfter: null, saved: {}, evalUsed: false, seen: {} };
const cur = () => S.items[S.cur];
const ui = (it = cur()) => (it.ui ||= { selRule: null, selDecl: 'SCORE', openQ: new Set(), selArea: 0 });

// ---- undo: a snapshot of what is written to QTI (plus editor-only drafts and test cases) -------------------------
const snap = (it) => JSON.stringify({ qs: it.qs, decls: it.decls, rp: it.rp, grade: it.grade, tests: it.tests, title: it.title, adaptive: it.adaptive });
function change(fn, msg) { const it = cur(); S.undo.push({ i: S.cur, s: snap(it) }); S.redo = []; delete it.rp.readTemplate; fn(it); delete it._auto; syncAuto(it); if (msg) say(msg); later(); }
function undo() { const u = S.undo.pop(); if (!u) return say('Nothing to undo'); const it = S.items[u.i]; S.redo.push({ i: u.i, s: snap(it) }); Object.assign(it, JSON.parse(u.s)); delete it._auto; S.cur = u.i; say('Undone'); render(); }
function redo() { const u = S.redo.pop(); if (!u) return; const it = S.items[u.i]; S.undo.push({ i: u.i, s: snap(it) }); Object.assign(it, JSON.parse(u.s)); delete it._auto; say('Redone'); render(); }
function say(msg) { S.toast = msg; const l = $('#live'); if (l) { l.textContent = ''; setTimeout(() => { l.textContent = msg; }, 30); } }

// ---- render with focus kept on the same logical control (data-k) -----------------------------------------------
let renderQueued = false;
function later() { if (!renderQueued) { renderQueued = true; setTimeout(() => { renderQueued = false; render(); }, 0); } }
function render() {
  const a = document.activeElement; const k = a?.dataset?.k; let caret = null;
  try { caret = a && 'selectionStart' in a && a.type !== 'number' && a.type !== 'checkbox' && a.type !== 'radio' ? [a.selectionStart, a.selectionEnd] : null; } catch { caret = null; }
  renderAll();
  const want = S.focusAfter || k; S.focusAfter = null;
  let el = want && document.querySelector(`[data-k="${CSS.escape(want)}"]`);
  if (!el && (a === document.body || !document.contains(a))) el = $('#docbody [tabindex="0"], #docbody button, #docbody input');
  if (el && document.activeElement !== el) { el.focus(); if (caret && 'setSelectionRange' in el && el.type === 'text') try { el.setSelectionRange(...caret); } catch { /* no caret */ } }
  checkPaths();
}
function renderAll() {
  const it = cur(); ui(it);
  document.querySelector('#app').classList.toggle('show-qn', S.showQn);
  $('#wtitle').textContent = `${it.file} — QTI Editor`;
  if (S.view === 'scoring') LAST_RUN = { file: it.file, res: runScoring(it, answersOf(it)) };
  renderMenubar(); renderToolbar(); renderTabs(); renderBody(); renderSide(); renderStatus();
}

// ---- menubar (APG menubar, small) ---------------------------------------------------------------------------------
const MENUS = () => [
  ['File', [...SAMPLE_FILES.map((f) => [`Open ${f}`, () => openFile(f)]), '-', ['Save', save, 'Ctrl+S']]],
  ['Edit', [['Undo', undo, 'Ctrl+Z'], ['Redo', redo, 'Ctrl+Y']]],
  ['View', [['Item', () => setView('item'), ''], ['Scoring', () => setView('scoring'), ''], ['QTI', () => setView('xml'), ''], '-', [`${S.sentences ? '✓ ' : ''}Rules as sentences`, () => { S.sentences = !S.sentences; render(); }], [`${S.showQn ? '✓ ' : ''}Show QTI names`, () => { S.showQn = !S.showQn; render(); }], '-', [LANG.cur === 'en' ? 'Language of the sentences: Nederlands' : 'Language of the sentences: English', () => { LANG.cur = LANG.cur === 'en' ? 'nl' : 'en'; say(LANG.cur === 'nl' ? 'Zinnen en namen in het Nederlands; formules blijven gelijk' : 'Sentences and names in English'); render(); }]]],
  ['Insert', [['If', () => addRule('if')], ['Otherwise if', () => addRule('else-if')], ['Otherwise', () => addRule('else')], ['Set a result', () => addRule('set')], ['Look up in a table', () => addRule('lookup')], ['Stop scoring', () => addRule('exit')], ['Group of rules', () => addRule('frag')], '-', ['Put in If … otherwise', () => wrapInIf(), 'Ctrl+Shift+I']]],
  ['Tools', [['Insert function…', () => openInsertFunction(), 'Shift+F3'], ['Evaluate formula…', () => openEvaluate(), ''], ['Run test', () => { say('Test run again'); render(); }, 'F9']]],
  ['Help', [['Keyboard shortcuts', openKeys, 'F1']]],
];
function renderMenubar() {
  const mb = $('#menubar');
  mb.innerHTML = MENUS().map(([t, items], i) => `<li role="none"><button class="mtop" role="menuitem" aria-haspopup="menu" aria-expanded="${S.menu === i}" data-k="menu-${i}" data-menu="${i}" tabindex="${i === 0 ? 0 : -1}">${t}</button>${S.menu === i ? `<ul class="menu" role="menu" aria-label="${t}">${items.map((x, j) => (x === '-' ? '<li role="separator" class="msep"></li>' : `<li role="none"><button class="mi" role="menuitem" tabindex="-1" data-mi="${i}:${j}" data-k="mi-${i}-${j}">${h(x[0])}${x[2] ? `<span class="k">${x[2]}</span>` : ''}</button></li>`)).join('')}</ul>` : ''}</li>`).join('');
}
function openMenu(i, focusFirst = true) { S.menu = i; renderMenubar(); if (focusFirst) $('#menubar .menu .mi')?.focus(); }
function closeMenu(refocus = true) { const i = S.menu; S.menu = null; renderMenubar(); const back = S.menuReturn && $(`[data-k="${S.menuReturn}"]`); S.menuReturn = null; if (refocus && back) back.focus(); else if (refocus && i !== null) $(`[data-k="menu-${i}"]`)?.focus(); }

// ---- toolbar ----------------------------------------------------------------------------------------------------
function tb(label, act, o = {}) { return `<button class="tbtn" type="button" data-act="${act}" data-k="tb-${act}"${o.pressed !== undefined ? ` aria-pressed="${o.pressed}"` : ''}${o.dis ? ' aria-disabled="true"' : ''}${o.title ? ` title="${h(o.title)}"` : ''}${o.lbl ? ` aria-label="${h(o.lbl)}"` : ''}>${o.icon || ''}${o.icon && o.lbl ? '' : h(label)}</button>`; }
function renderToolbar() {
  const it = cur(); let html = '';
  if (S.view === 'item') {
    const q = it.qs[ui(it).selQ ?? 0];
    html = `<span class="tb-lbl">Question</span>${tb('Scoring…', 'door', { title: 'Open the Points sheet for this question' })}`;
    html += `<span class="tb-sep"></span><span class="tb-lbl muted">${q ? h(`Question ${q.n} selected`) : ''}</span>`;
  } else if (S.view === 'scoring' && S.sheet === 'rules') {
    const ro = rulesReadOnly(it);
    html = `<span class="tb-lbl">Add</span>${['if', 'else-if', 'else', 'set', 'lookup', 'exit', 'frag'].map((k) => tb({ if: 'If', 'else-if': 'Otherwise if', else: 'Otherwise', set: 'Set', lookup: 'Look up', exit: 'Stop', frag: 'Group' }[k], 'add-' + k, { dis: ro })).join('')}
      <span class="tb-sep"></span>${tb('', 'mv-up', { icon: I.up, lbl: 'Move up (Alt+Shift+Up)', dis: ro, title: 'Move up (Alt+Shift+Up)' })}${tb('', 'mv-down', { icon: I.down, lbl: 'Move down (Alt+Shift+Down)', dis: ro, title: 'Move down (Alt+Shift+Down)' })}${tb('', 'mv-in', { icon: I.right, lbl: 'Move into the rule above (Alt+Shift+Right)', dis: ro, title: 'Move into the rule above (Alt+Shift+Right)' })}${tb('', 'mv-out', { icon: I.left, lbl: 'Move out (Alt+Shift+Left)', dis: ro, title: 'Move out (Alt+Shift+Left)' })}${tb('', 'del', { icon: I.del, lbl: 'Delete rule (Delete)', dis: ro, title: 'Delete rule (Delete)' })}${tb('Put in If…', 'wrap', { dis: ro, title: 'Put the selected rules under “Otherwise” of a new If (Ctrl+Shift+I)' })}
      <span class="tb-sep"></span>${tb('Expand all', 'exp-all')}${tb('Collapse all', 'col-all')}${tb('Sentences', 'sentences', { pressed: S.sentences })}
      <span class="tb-sep"></span>${tb('fx Insert function', 'fx', { dis: ro, title: 'Shift+F3' })}${tb('Evaluate…', 'evaluate', { title: 'Step through the selected formula' })}${tb('Read aloud', 'readaloud', { title: 'Ctrl+Shift+R' })}`;
  } else if (S.view === 'scoring' && S.sheet === 'variables') {
    html = `${tb('New variable…', 'newvar')}${tb('Add a grade…', 'grade')}${tb('Delete variable', 'delvar')}`;
  } else if (S.view === 'scoring') {
    html = `<span class="tb-lbl">${it.rp.mode === 'auto' ? 'Standard scoring' : 'Custom rules'}</span>${it.rp.mode === 'auto' ? tb('Edit rules myself…', 'tocustom') : tb('Show rules', 'gorules')}`;
  } else html = `<span class="tb-lbl">QTI as it would be saved (read-only)</span>`;
  $('#toolbar').innerHTML = html;
  const btns = [...document.querySelectorAll('#toolbar .tbtn')]; const keep = btns.find((b) => b.dataset.k === S.tbFocus) || btns[0];
  btns.forEach((b) => { b.tabIndex = b === keep ? 0 : -1; });
}

// ---- document tabs, body, side ------------------------------------------------------------------------------------
function renderTabs() {
  $('#doctabs').innerHTML = S.items.map((x, i) => `<button class="doctab" role="tab" aria-selected="${i === S.cur}" tabindex="${i === S.cur ? 0 : -1}" data-doc="${i}" data-k="doc-${i}">${h(x.file)}</button>`).join('');
}
function setView(v) { S.view = v; S.menu = null; S.focusAfter = v === 'scoring' ? 'sheettab-' + S.sheet : v === 'item' ? 'obj-0' : 'xmlview'; render(); }
function renderBody() {
  const it = cur(); const b = $('#docbody');
  if (S.view === 'item') { b.innerHTML = `<div class="desk" role="region" aria-label="Item">${itemPaper(it)}</div>`; return; }
  if (S.view === 'xml') { b.innerHTML = `<div class="sheetwrap"><pre class="xml" tabindex="0" data-k="xmlview" aria-label="QTI of ${h(it.file)}">${h(writeItem(it))}</pre></div>`; return; }
  const sheets = [['points', 'Points'], ['variables', 'Variables'], ['rules', 'Rules']];
  const body = S.sheet === 'points' ? pointsSheet(it) : S.sheet === 'variables' ? variablesSheet(it) : rulesSheet(it);
  b.innerHTML = `${S.sheet === 'rules' ? formulaBar(it) : ''}<div class="sheetwrap" id="sheetwrap"><section class="sheet" role="tabpanel" id="sheet-${S.sheet}" aria-labelledby="sheettab-${S.sheet}">${body}</section></div>
    <div class="sheettabs" role="tablist" aria-label="Sheets">${sheets.map(([k, t]) => `<button class="sheettab" role="tab" id="sheettab-${k}" aria-controls="sheet-${k}" aria-selected="${S.sheet === k}" tabindex="${S.sheet === k ? 0 : -1}" data-sheet="${k}" data-k="sheettab-${k}">${ic(k === 'points' ? 'M3 13V8 M8 13V3 M13 13V6' : k === 'variables' ? 'M3 3h10v10H3z M3 7h10 M7 3v10' : 'M3 4h10 M5 8h8 M5 12h8')}${t}${k === 'rules' ? `<span class="badge ${it.rp.mode === 'custom' ? 'draft' : 'acc'}">${it.rp.mode === 'custom' ? 'custom' : 'standard'}</span>` : ''}</button>`).join('')}<span class="grow"></span><span class="hint">Ctrl+PageDown / PageUp: next / previous sheet</span></div>`;
}
function renderSide() {
  const it = cur(); const s = $('#side');
  if (S.view === 'scoring') s.innerHTML = `<div class="sidehead" id="sidehead">Try scoring</div><div class="sidebody">${tryPane(it)}</div>`;
  else if (S.view === 'item') s.innerHTML = `<div class="sidehead" id="sidehead">Properties</div><div class="sidebody">${itemProps(it)}</div>`;
  else s.innerHTML = `<div class="sidehead" id="sidehead">About this view</div><div class="sidebody"><div class="try"><p class="lead">This is the QTI the editor writes. Drafts are not in it; they stay in recovery until they are complete (ADR 0013, ADR 0014 point 4).</p></div></div>`;
}
function modeText(it) {
  const rp = effectiveRp(it);
  if (it.rp.mode === 'custom') return it.rp.templateName ? `Template ${it.rp.templateName} (read from file)` : 'Custom rules';
  if (rp.kind === 'template') return `Standard · template ${rp.template.replace(/.*\//, '').replace('.xml', '')}`;
  if (rp.kind === 'standard') return 'Standard · written out';
  return 'Not scored';
}
function renderStatus() {
  const it = cur(); const drafts = countDrafts(it.rp.rules); const probs = allProblems(it);
  $('#status').innerHTML = `<span class="grow" aria-hidden="true">${h(S.toast || 'Ready')}</span>
    <button type="button" data-act="gorules" data-k="st-mode" title="Which layer decides the score">Scoring: <span class="modepill">${h(modeText(it))}</span></button>
    ${drafts ? `<span><span class="badge draft">${drafts} draft${drafts > 1 ? 's' : ''}</span> in recovery, not in the file</span>` : ''}
    <button type="button" data-act="nextprob" data-k="st-probs" title="Go to the next problem (F8)">${probs.err ? `<span class="err-t">${probs.err} error${probs.err > 1 ? 's' : ''}</span>` : 'No errors'}${probs.warn ? ` · <span class="warn-t">${probs.warn} warning${probs.warn > 1 ? 's' : ''}</span>` : ''}</button>
    <span class="views" role="group" aria-label="View">${[['item', 'Item'], ['scoring', 'Scoring'], ['xml', 'QTI']].map(([k, t]) => `<button type="button" aria-pressed="${S.view === k}" data-view="${k}" data-k="view-${k}">${t}</button>`).join('')}</span>`;
}

// ---- item view (page + Properties): only what scoring needs; the door "Scoring…" ---------------------------------
function answerKind(q) {
  if (q.kind === 'choice') return q.card === 'single' ? `Choose 1 of ${q.choices.length}` : q.maxChoices > 0 ? `Choose up to ${q.maxChoices} of ${q.choices.length}` : `Choose any of ${q.choices.length}`;
  if (q.kind === 'text-entry') return { string: 'Typed text', integer: 'Typed whole number', float: 'Typed number' }[q.bt] || 'Typed answer';
  if (q.kind === 'select-point') return 'Click on the picture';
  if (q.kind === 'slider') return `Slider ${q.lo}–${q.hi}`;
  return q.kind;
}
function scoreSentence(it, q) {
  const s = q.score; const mx = maxOf(q);
  const custom = it.rp.mode === 'custom';
  const base = { match: `${fmtNum(+s.points)} point${+s.points === 1 ? '' : 's'} if right`, map: `points per answer, at most ${mx === null ? 'unlimited' : fmtNum(mx)}`, area: `points per area, at most ${mx === null ? 'unlimited' : fmtNum(mx)}`, margin: `${fmtNum(+s.points)} point${+s.points === 1 ? '' : 's'} within ±${s.margin?.tol || '?'}`, range: `${fmtNum(+s.points)} point${+s.points === 1 ? '' : 's'} from ${s.range?.lo} to ${s.range?.hi}`, external: `${fmtNum(+s.points)} points, scored by ${s.ext === 'externalMachine' ? 'another system' : 'a person'}`, none: 'not scored' }[s.how];
  return custom && ['match', 'margin', 'range'].includes(s.how) ? 'scored by your own rules' : base;
}
function itemPaper(it) {
  const sel = ui(it).selQ ?? 0;
  const objs = it.qs.map((q, i) => {
    let inner = '';
    if (q.kind === 'choice') inner = `<p class="prompt">${h(q.prompt)}</p>${q.choices.map((c) => `<div class="crow ${q.correct.includes(c.id) ? 'correct' : ''}"><span class="ctl ${q.card === 'single' ? 'radio' : 'box'}" aria-hidden="true"></span><span>${h(c.text)}</span>${q.correct.includes(c.id) ? '<span class="okmark">✓ correct</span>' : '<span></span>'}</div>`).join('')}`;
    else if (q.kind === 'text-entry') inner = `<p class="prompt">${h(q.prompt).replace('…', `<span class="blank">${h(q.correct[0] ?? '')}</span>`)}</p>`;
    else if (q.kind === 'select-point') inner = `<p class="prompt">${h(q.prompt)}</p><img src="${h(q.img)}" alt="${h(q.alt)}" width="${q.w / 1.25}" height="${q.h / 1.25}">`;
    else if (q.kind === 'slider') inner = `<p class="prompt">${h(q.prompt)}</p><div class="sliderbar" aria-hidden="true"><div class="track"></div>${q.score.how === 'range' ? `<div class="band" style="left:${(q.score.range.lo - q.lo) / (q.hi - q.lo) * 100}%;width:${(q.score.range.hi - q.score.range.lo) / (q.hi - q.lo) * 100}%"></div>` : ''}</div>`;
    return `<div class="obj ${i === sel ? 'is-sel' : ''}" tabindex="0" role="group" aria-label="Question ${q.n}, ${h(answerKind(q))}. Scoring: ${h(scoreSentence(it, q))}" data-q="${i}" data-k="obj-${i}"><div class="otab" aria-hidden="true">Question ${q.n} · ${h({ choice: 'Choice', 'text-entry': 'Answer box', 'select-point': 'Select point', slider: 'Slider' }[q.kind])}</div>${inner}
      <div class="ofoot"><span class="sum">${h(answerKind(q))} · <b>${h(scoreSentence(it, q))}</b></span><button type="button" class="pbtn" data-door="${i}" data-k="door-${i}">Scoring…</button></div></div>`;
  }).join('');
  return `<article class="paper" aria-label="${h(it.title)}"><h2>${h(it.title)}</h2>${objs}</article>`;
}
function itemProps(it) {
  const i = ui(it).selQ ?? 0; const q = it.qs[i]; if (!q) return '';
  return `<div class="ptitle"><b>Question ${q.n}</b><span class="muted">${h(answerKind(q))}</span></div>
    <details class="sec"><summary data-k="sec-how">${I.chev}How students answer</summary><div class="secbody muted">As in step 3 (not part of this prototype).</div></details>
    <details class="sec" open><summary data-k="sec-key">${I.chev}Correct answer</summary><div class="secbody">
      <p style="margin:0 0 6px">Correct: <b>${h(q.correct.map((c) => q.choices.find((x) => x.id === c)?.text || c).join(', ') || 'not marked yet')}</b></p>
      <p style="margin:0 0 8px">Scoring: <b>${h(scoreSentence(it, q))}</b></p>
      <button type="button" class="btn" data-door="${i}" data-k="pdoor">${I.sheet}Scoring…</button>
      <p class="help" style="margin-top:6px">Opens the Points sheet of the scoring workbook for this question.</p></div></details>
    <details class="sec"><summary data-k="sec-look">${I.chev}Look</summary><div class="secbody muted">As in step 3.</div></details>
    <details class="sec"><summary data-k="sec-var">${I.chev}Answer variable and more</summary><div class="secbody"><span class="mono">${h(q.rid)}</span> · ${h(q.card)} ${h(q.bt)}</div></details>`;
}
function openDoor(i) { const it = cur(); ui(it).selQ = i; ui(it).openQ.add(it.qs[i].rid); S.view = 'scoring'; S.sheet = 'points'; S.focusAfter = 'how-' + it.qs[i].rid; render(); }

// ---- Points sheet (layer 1) ---------------------------------------------------------------------------------------
function howOptions(q) {
  const o = [];
  if (q.kind === 'select-point') o.push(['area', 'Points per area']);
  else {
    o.push(['match', q.kind === 'choice' ? 'Right or wrong' : 'Exactly right']);
    if (q.kind === 'slider') o.push(['range', 'A range']);
    if (['integer', 'float'].includes(q.bt)) o.push(['margin', 'Number with a margin']);
    if (q.kind !== 'slider') o.push(['map', q.kind === 'choice' ? 'Points per answer' : 'Points per accepted answer']);
  }
  o.push(['external', 'Scored by a person'], ['none', 'Not scored']);
  return o;
}
function usedBy(it, rid) {
  const out = []; let n = 0;
  const walk = (rs) => rs.forEach((r) => { n++; const no = n; const xs = r.t === 'cond' ? r.br.map((b) => b.x) : [r.x]; if (xs.some((x) => x && JSON.stringify(x).includes(`"${rid}"`))) out.push(no); (r.br || []).forEach((b) => walk(b.rules)); if (r.rules) walk(r.rules); });
  walk(effectiveRp(it).rules); return out;
}
function modeBanner(it, where) {
  const rp = effectiveRp(it); const custom = it.rp.mode === 'custom';
  if (custom && it.rp.templateName) return `<div class="mode custom" role="note"><div class="txt"><b>The 1EdTech template ${h(it.rp.templateName)} decides the score</b> (read from the file and kept exactly, also its address). It is not one the standard scoring writes, so the editor leaves it alone. Its rules are shown on the Rules sheet.</div><div class="acts"><button type="button" class="btn" data-act="tocustom" data-k="b-tocustom-${where}">Edit rules myself…</button><button type="button" class="btn" data-act="toauto" data-k="b-toauto-${where}">Back to standard…</button></div></div>`;
  if (custom) {
    const back = canGoBack(it); const dev = back ? '' : deviation(it); const ad = adaptProblem(it);
    return `<div class="mode custom" role="note"><div class="txt"><b>Your own rules decide the score</b>${it.adaptive ? ' (adaptive item)' : ''} (Rules sheet). ${where === 'points' ? 'The tables below still say how many points each answer is worth wherever a rule uses them, but new questions are not added to the score automatically.' : 'The editor no longer rewrites these rules when questions change.'} ${back ? '<br><span class="ok-t">These rules give exactly the standard scoring, so you can go back without losing anything.</span>' : `<br><span class="muted">Not the standard scoring: ${h(dev)}</span>`}${ad ? `<br><span class="warn-t">${h(ad)}.</span> <button type="button" class="btn small" data-act="adaptfix" data-k="b-adaptfix-${where}">Add “completionStatus becomes #completed” at the end</button>` : ''}${it.rp.template ? `<br><span class="warn-t">The file also names the template ${h(it.rp.template.replace(/.*\//, ''))}; your rules take precedence (RPT-02). Both are kept until you change the scoring.</span>` : ''}</div><div class="acts">${where !== 'rules' ? '<button type="button" class="btn" data-act="gorules" data-k="b-gorules">Show rules</button>' : ''}<button type="button" class="btn" data-act="toauto" data-k="b-toauto-${where}">Back to standard${back ? '' : '…'}</button></div></div>`;
  }
  const what = rp.kind === 'template' ? `the 1EdTech template <b>${h(rp.template.replace(/.*\//, '').replace('.xml', ''))}</b> (every player knows it by name)` : rp.kind === 'standard' ? 'rules the editor writes out from this sheet (standard form, ADR 0029)' : 'nothing yet: no question has a correct answer or points';
  return `<div class="mode" role="note"><div class="txt"><b>Standard scoring.</b> The item score <span class="mono">SCORE</span> is the sum of the points per question; the editor keeps it up to date. Written as ${what}.</div><div class="acts"><button type="button" class="btn" data-act="tocustom" data-k="b-tocustom-${where}">Edit rules myself…</button></div></div>`;
}
function pointsSheet(it) {
  const custom = it.rp.mode === 'custom'; const mx = computedMax(it);
  const rows = it.qs.map((q, i) => {
    const s = q.score; const open = ui(it).openQ.has(q.rid); const m = maxOf(q);
    const ptsEditable = ['match', 'margin', 'range', 'external'].includes(s.how);
    const used = custom ? usedBy(it, q.rid) : [];
    return `<tr class="q"><th scope="row"><button type="button" class="disc" aria-expanded="${open}" aria-controls="det-${q.rid}" data-openq="${q.rid}" data-k="disc-${q.rid}" aria-label="Details of question ${q.n}">${I.chev}</button> Question ${q.n}<span class="pr">${h(q.prompt)}</span><span class="qn">${h(q.rid)}</span></th>
      <td>${h(answerKind(q))}</td>
      <td><select class="sel" data-how="${q.rid}" data-k="how-${q.rid}" aria-label="How points are given for question ${q.n}">${howOptions(q).map(([v, t]) => `<option value="${v}"${s.how === v ? ' selected' : ''}>${t}</option>`).join('')}</select>${used.length ? `<div class="used">Used in rule row ${used.join(', ')}</div>` : ''}</td>
      <td class="n">${ptsEditable ? (custom && s.how !== 'external' ? '<span class="muted">by your rules</span>' : `<input class="num" type="text" inputmode="decimal" value="${h(fmtNum(+s.points))}" data-pts="${q.rid}" data-k="pts-${q.rid}" aria-label="Points for question ${q.n}">`) : s.how === 'none' ? '—' : '<span class="muted">see table</span>'}</td>
      <td class="n">${s.how === 'none' ? '—' : s.how === 'external' ? `${fmtNum(+s.points)}<span class="muted"> (person)</span>` : m === null ? 'no limit' : fmtNum(m)}</td></tr>
      <tr class="det" id="det-${q.rid}"${open ? '' : ' hidden'}><td colspan="5">${howDetail(it, q)}</td></tr>`;
  }).join('');
  const mxv = outcome(it, 'MAXSCORE')?.def?.[0]?.text;
  const maxCell = custom ? (mxv !== undefined ? `${h(mxv)} <span class="badge">set by you</span> <span class="muted">(change it in Variables)</span>` : '<span class="warn-t">empty</span> <span class="muted">— a test cannot scale this item (normalisation gives NULL, ADR 0021)</span>') : mx === null ? 'unknown (a question has no upper limit), not written' : `${fmtNum(mx)} <span class="muted">(computed)</span>`;
  return `<h2>Points per question</h2>${modeBanner(it, 'points')}
    <p class="row-flex" style="margin:-4px 0 10px"><label class="chk"><input type="checkbox" data-adaptive="1" data-k="adaptive"${it.adaptive ? ' checked' : ''}>Students can try again within the item (adaptive)</label><span class="help">Without hint buttons this makes the scoring your own rules (ADR 0029 §1).</span></p>
    <p class="lead">How many points each question is worth. Open a question for its table: points per answer, a margin for numbers, or areas on a picture.</p>
    <table class="t pts"><thead><tr><th scope="col">Question</th><th scope="col">Answer</th><th scope="col">How points are given</th><th scope="col" class="n">Points</th><th scope="col" class="n">Highest</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr><th scope="row" colspan="3">Item score <span class="mono">SCORE</span> ${custom ? '= what your rules calculate' : '= sum of the questions'}</th><td></td><td class="n"></td></tr>
    <tr><th scope="row" colspan="3">Highest possible <span class="mono">MAXSCORE</span></th><td colspan="2" class="n">${maxCell}</td></tr></tfoot></table>`;
}
function howDetail(it, q) {
  const s = q.score; const R = q.rid;
  const corr = q.correct.length ? h(q.correct.map((c) => q.choices.find((x) => x.id === c)?.text || c).join(', ')) : '<span class="err-t">not marked yet</span>';
  if (s.how === 'match') return `<p style="margin:0">The answer must be exactly the correct answer: <b>${corr}</b>.${q.card !== 'single' ? ' All correct options and nothing else.' : ''}${q.bt === 'float' ? ' <span class="warn-t">Exact comparison of decimal numbers is unreliable (EXPR-03); choose “Number with a margin”.</span>' : ''}</p>`;
  if (s.how === 'none') return '<p style="margin:0" class="muted">This question does not count for the score.</p>';
  if (s.how === 'external') return `<div class="row-flex"><label>Scored by <select class="sel" data-ext="${R}" data-k="ext-${R}"><option value="human"${s.ext !== 'externalMachine' ? ' selected' : ''}>a person</option><option value="externalMachine"${s.ext === 'externalMachine' ? ' selected' : ''}>another system</option></select></label></div><p class="help">The editor makes a result <span class="mono">SCORE_${h(R)}</span> marked “scored externally” with this maximum (ADR 0029 §5). It is not part of SCORE.</p>`;
  if (s.how === 'margin') {
    const mg = s.margin; const tolBad = !/^\s*\d+(\.\d+)?(\s+\d+(\.\d+)?)?\s*$/.test(mg.tol || ''); const [t0, t1 = t0] = (mg.tol || '').trim().split(/\s+/).map(Number); const c0 = +q.correct[0];
    return `<div class="row-flex"><span>Correct number <b class="mono">${h(q.correct[0] ?? '?')}</b></span>
      <label>Margin <select class="sel" data-mmode="${R}" data-k="mmode-${R}"><option value="absolute"${mg.mode === 'absolute' ? ' selected' : ''}>± (plus or minus)</option><option value="relative"${mg.mode === 'relative' ? ' selected' : ''}>± percent</option></select></label>
      <label><span class="sr">Margin size</span><input class="num" type="text" inputmode="decimal" value="${h(mg.tol)}" data-mtol="${R}" data-k="mtol-${R}" aria-invalid="${tolBad}" aria-describedby="mtolh-${R}">${mg.mode === 'relative' ? '%' : ''}</label>
      <label class="chk"><input type="checkbox" data-medge="${R}" data-k="medge-${R}"${mg.lo !== false && mg.hi !== false ? ' checked' : ''}>The edges count</label></div>
      <p class="help" id="mtolh-${R}">${tolBad ? '<span class="err-t">Give the margin, for example 0.5 (or two numbers, below and above: 0.2 0.5).</span> ' : ''}Accepted: ${tolBad ? '…' : mg.mode === 'absolute' ? `from ${fmtNum(c0 - t0)} to ${fmtNum(c0 + t1)}` : `from ${fmtNum(Math.min(c0 * (1 - t0 / 100), c0 * (1 + t1 / 100)))} to ${fmtNum(Math.max(c0 * (1 - t0 / 100), c0 * (1 + t1 / 100)))} (${t0 === t1 ? t0 + '%' : `−${t0}% / +${t1}%`})`}${mg.lo !== false ? ', edges included' : ', edges excluded'}. Written as EQUAL with a margin around the correct answer (qti-equal, tolerance-mode ${mg.mode}).</p>`;
  }
  if (s.how === 'range') return `<div class="row-flex"><label>From <input class="num" type="text" value="${h(s.range.lo)}" data-rlo="${R}" data-k="rlo-${R}"></label><label>to <input class="num" type="text" value="${h(s.range.hi)}" data-rhi="${R}" data-k="rhi-${R}"></label><span class="help">Both ends count. Shown as a band on the slider (ADR 0032 point 2).</span></div>`;
  if (s.how === 'map') return mapEditor(it, q);
  if (s.how === 'area') return areaEditor(it, q);
  return '';
}
function boundsRow(q, m, kind) {
  const R = q.rid; const t = kind === 'area' ? 'area' : 'answer';
  return `<div class="row-flex"><label>Any other ${t} <input class="num" type="text" value="${h(m.def ?? '0')}" data-mdef="${R}" data-k="mdef-${R}" aria-describedby="mdefh-${R}"></label>
    ${q.card !== 'single' || kind === 'area' ? `<label>Total at least <input class="num" type="text" value="${h(m.lower ?? '')}" placeholder="none" data-mlo="${R}" data-k="mlo-${R}"></label><label>Total at most <input class="num" type="text" value="${h(m.upper ?? '')}" placeholder="none" data-mhi="${R}" data-k="mhi-${R}"></label>` : ''}</div>
    <p class="help" id="mdefh-${R}">${kind === 'area' ? 'A click outside every area gets the “any other area” points. Overlapping areas: the first in the list wins. Every area counts once.' : `Every different answer counts once${q.card !== 'single' ? '; the total is kept between the limits' : ''}.`}${q.card === 'single' && kind !== 'area' ? ' Limits only apply to answers with more than one value (ADR 0018 no. 34).' : ''}</p>`;
}
function mapEditor(it, q) {
  const m = q.score.map; const R = q.rid;
  const isChoice = q.kind === 'choice';
  const rows = isChoice
    ? q.choices.map((c) => { const e = m.entries.find((x) => x.key === c.id); return `<tr><th scope="row">${h(c.text)} ${q.correct.includes(c.id) ? '<span class="ok-t">✓</span>' : ''}<span class="qn"> ${h(c.id)}</span></th><td class="n"><input class="num" type="text" inputmode="decimal" value="${e ? h(e.val) : ''}" placeholder="other" data-mval="${R}|${h(c.id)}" data-k="mval-${R}-${h(c.id)}" aria-label="Points for ${h(c.text)}"></td></tr>`; }).join('')
    : m.entries.map((e, i) => `<tr><td><input class="inp" type="text" value="${h(e.key)}" data-mkey="${R}|${i}" data-k="mkey-${R}-${i}" aria-label="Accepted answer ${i + 1}"></td><td class="n"><input class="num" type="text" inputmode="decimal" value="${h(e.val)}" data-mval="${R}|#${i}" data-k="mvali-${R}-${i}" aria-label="Points for answer ${i + 1}"></td>${q.bt === 'string' ? `<td><label class="chk"><input type="checkbox" data-mcs="${R}|${i}" data-k="mcs-${R}-${i}"${e.cs === 'true' ? ' checked' : ''}>Upper/lowercase must match</label></td>` : ''}<td><button type="button" class="btn small" data-mdel="${R}|${i}" data-k="mdel-${R}-${i}" aria-label="Remove answer ${i + 1}">${I.x}</button></td></tr>`).join('');
  return `<table class="t mapgrid"><caption class="sr">Points per answer for question ${q.n}</caption><thead><tr><th scope="col">${isChoice ? 'Answer option' : 'Accepted answer'}</th><th scope="col" class="n">Points</th>${!isChoice && q.bt === 'string' ? '<th scope="col">Case</th>' : ''}${isChoice ? '' : '<th scope="col"><span class="sr">Remove</span></th>'}</tr></thead><tbody>${rows}</tbody></table>
    ${isChoice ? '<p class="help">An empty field means “any other answer”. Use negative points to subtract for a wrong option.</p>' : `<button type="button" class="btn small" data-madd="${R}" data-k="madd-${R}">${I.plus}Add accepted answer</button>${q.bt === 'string' ? ' <span class="help">Upper/lowercase does not matter unless you tick it (case-sensitive is off by default).</span>' : ''}`}
    ${boundsRow(q, m, 'map')}`;
}
/** Areas with points: the drawing component of ADR 0027 (3b definitief, grafisch.md §2), reduced to what scoring
 * needs. The pen: Esc lets go of an area, arrows move the pen, Space sets a point, Enter finishes (one point: a
 * rectangle to the pen, more: a polygon). 1–9 choose an area; arrows move it, Shift+arrows change its size. No area
 * ever appears in the middle by itself (ADR 0027 point 3). */
function areaEditor(it, q) {
  const a = q.score.area; const R = q.rid; const u = ui(it); if (u.selArea != null && u.selArea >= a.entries.length) u.selArea = null; const sel = u.selArea ?? null;
  const pen = (u.pen ||= { x: Math.round(q.w / 2), y: Math.round(q.h / 2), pts: [] });
  const shape = (e, i) => { const c = e.coords.split(',').map(Number); const cls = `area ${i === sel ? 'sel' : ''} ${+e.val < 1 ? 'half' : ''}`; if (e.shape === 'circle') return `<circle class="${cls}" cx="${c[0]}" cy="${c[1]}" r="${c[2]}"/>`; if (e.shape === 'rect') return `<rect class="${cls}" x="${c[0]}" y="${c[1]}" width="${c[2] - c[0]}" height="${c[3] - c[1]}"/>`; if (e.shape === 'ellipse') return `<ellipse class="${cls}" cx="${c[0]}" cy="${c[1]}" rx="${c[2]}" ry="${c[3]}"/>`; if (e.shape === 'poly') return `<polygon class="${cls}" points="${c.join(' ')}"/>`; return ''; };
  const key = q.correct[0] ? q.correct[0].split(/\s+/).map(Number) : null;
  const penSvg = sel === null ? `<g class="pen">${pen.pts.length ? `<polyline class="elastic" points="${[...pen.pts, [pen.x, pen.y]].map((p) => p.join(',')).join(' ')}"/>` : ''}${pen.pts.map((p) => `<circle class="penpt" cx="${p[0]}" cy="${p[1]}" r="3"/>`).join('')}<path class="cross" d="M${pen.x - 8} ${pen.y}h16M${pen.x} ${pen.y - 8}v16"/></g>` : '';
  const state = sel !== null ? `Area ${sel + 1} of ${a.entries.length} chosen: ${a.entries[sel]?.shape} ${a.entries[sel]?.coords}. Arrows move it, Shift+arrows change its size, Esc lets go.` : `Pen at ${pen.x}, ${pen.y}${pen.pts.length ? `, ${pen.pts.length} point${pen.pts.length > 1 ? 's' : ''} set` : ''}. Arrows move the pen, Space sets a point, Enter finishes the shape, 1–9 choose an area.`;
  return `<div class="areabox"><div><div class="pic" tabindex="0" data-pic="${R}" data-k="pic-${R}" role="application" aria-roledescription="picture with a pen" aria-label="Picture of question ${q.n}: ${h(q.alt)}. Pen." aria-describedby="penline-${R}" style="width:${q.w}px;height:${q.h}px"><img src="${h(q.img)}" alt="" width="${q.w}" height="${q.h}"><svg class="ov" width="${q.w}" height="${q.h}" viewBox="0 0 ${q.w} ${q.h}" aria-hidden="true">${a.entries.map(shape).join('')}${key ? `<circle class="key" cx="${key[0]}" cy="${key[1]}" r="4"/>` : ''}${penSvg}</svg></div>
    <p class="help" id="penline-${R}" style="max-width:${q.w}px">${h(state)}</p></div>
    <div><table class="t"><caption class="sr">Areas with points for question ${q.n}</caption><thead><tr><th scope="col">#</th><th scope="col">Shape</th><th scope="col">Coordinates (pixels)</th><th scope="col" class="n">Points</th><th scope="col"><span class="sr">Actions</span></th></tr></thead><tbody>
    ${a.entries.map((e, i) => `<tr${i === sel ? ' aria-current="true"' : ''}><th scope="row"><button type="button" class="btn small" data-asel="${R}|${i}" data-k="asel-${R}-${i}" aria-pressed="${i === sel}" aria-label="Choose area ${i + 1} on the picture">${i + 1}</button></th><td><select class="sel" data-ashape="${R}|${i}" data-k="ashape-${R}-${i}" aria-label="Shape of area ${i + 1}">${['rect', 'circle', 'ellipse', 'poly', 'default'].map((s) => `<option${s === e.shape ? ' selected' : ''}>${s}</option>`).join('')}</select>${e.shape === 'default' ? '<div class="help">whole picture</div>' : /%/.test(e.coords) ? '<div class="warn-t">percent: written as pixels only (ADR 0030, COORDS-01)</div>' : ''}</td><td><input class="inp mono" style="width:170px" type="text" value="${h(e.coords)}" data-acoords="${R}|${i}" data-k="acoords-${R}-${i}" aria-label="Coordinates of area ${i + 1}"></td><td class="n"><input class="num" type="text" value="${h(e.val)}" data-aval="${R}|${i}" data-k="aval-${R}-${i}" aria-label="Points for area ${i + 1}"></td><td><button type="button" class="btn small" data-adel="${R}|${i}" data-k="adel-${R}-${i}" aria-label="Remove area ${i + 1}">${I.x}</button></td></tr>`).join('')}</tbody></table>
    <p class="help">Draw on the picture: drag for a rectangle, or with the keys (pen). The shape list turns a rectangle into a circle or ellipse in the same box. Same component as hotspots (ADR 0027).</p>
    ${boundsRow(q, a, 'area')}</div></div>`;
}
/** Change the shape of an area within the same box (ADR 0027: the shape button). */
function reshape(e, to) {
  const c = e.coords.split(',').map(Number);
  let x1, y1, x2, y2;
  if (e.shape === 'circle') [x1, y1, x2, y2] = [c[0] - c[2], c[1] - c[2], c[0] + c[2], c[1] + c[2]];
  else if (e.shape === 'ellipse') [x1, y1, x2, y2] = [c[0] - c[2], c[1] - c[3], c[0] + c[2], c[1] + c[3]];
  else if (e.shape === 'poly') { const xs = c.filter((_, i) => i % 2 === 0), ys = c.filter((_, i) => i % 2 === 1); [x1, y1, x2, y2] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
  else if (e.shape === 'rect') [x1, y1, x2, y2] = c;
  else [x1, y1, x2, y2] = [0, 0, 40, 40];
  const cx = Math.round((x1 + x2) / 2), cy = Math.round((y1 + y2) / 2), rx = Math.round((x2 - x1) / 2), ry = Math.round((y2 - y1) / 2);
  e.coords = to === 'rect' ? [x1, y1, x2, y2].join(',') : to === 'circle' ? [cx, cy, Math.min(rx, ry)].join(',') : to === 'ellipse' ? [cx, cy, rx, ry].join(',') : to === 'poly' ? [x1, y1, x2, y1, x2, y2, x1, y2].join(',') : '0,0,100%,100%';
  e.shape = to;
}
// ---- Variables sheet (layer 2): the name manager --------------------------------------------------------------------
const KIND_LABEL = { response: 'Answer', outcome: 'Result', template: 'Template', context: 'Context', builtin: 'Built in' };
function typeLabel(b, c) { return plainType({ b: c === 'record' ? 'record' : b, c }); }
function variablesSheet(it) {
  const u = ui(it); const env = envOf(it);
  const builtins = [['numAttempts', 'whole number', 'Number of attempts'], ['duration', 'time (seconds)', 'Time spent'], ['completionStatus', 'answer option', 'completed / incomplete …'], ['QTI_CONTEXT', 'record', 'candidateIdentifier, testIdentifier, environmentIdentifier']];
  const rows = [
    ...it.qs.map((q) => ({ id: q.rid, kind: 'response', type: typeLabel(q.bt, q.card), start: q.prefill ? q.prefill.join(', ') : '', note: `Question ${q.n}` })),
    ...it.decls.map((d) => ({ id: d.id, kind: d.kind, type: typeLabel(d.b, d.c), start: d.def ? d.def.map((v) => v.text).join(', ') : '', note: [d.a['external-scored'] ? `scored externally (${d.a['external-scored']})` : '', d.table ? (d.table.kind === 'match' ? 'match table' : 'conversion table') : '', d.a.interpretation || ''].filter(Boolean).join(' · '), probs: declProblems(it, d) })),
  ];
  const tr = (r) => `<tr aria-selected="${u.selDecl === r.id}"><th scope="row"><button type="button" class="vname" data-decl="${h(r.id)}" data-k="decl-${h(r.id)}">${h(r.id)}</button></th><td>${KIND_LABEL[r.kind]}</td><td>${h(r.type)}</td><td class="mono">${h(r.start) || '<span class="muted">—</span>'}</td><td>${h(r.note)}${(r.probs || []).filter((p) => p.sev !== 'warning').length ? ` <span class="badge err">${r.probs.filter((p) => p.sev !== 'warning').length} error</span>` : ''}${(r.probs || []).some((p) => p.sev === 'warning') ? ' <span class="badge draft">warning</span>' : ''}</td></tr>`;
  return `<h2>Variables</h2><p class="lead">Every name the item uses, as in a name manager: answers (one per question), results that scoring sets (outcomes), template values and values that come from outside (context). Select a name to see and change its details.</p>
    <table class="t vt"><thead><tr><th scope="col">Name</th><th scope="col">Kind</th><th scope="col">Type</th><th scope="col">Starts at</th><th scope="col">Notes</th></tr></thead>
    <tbody>${rows.map(tr).join('')}${builtins.map(([id, t, n]) => `<tr class="builtin"><th scope="row"><span class="mono" style="padding:2px 4px">${id}</span></th><td>Built in</td><td>${t}</td><td></td><td>${n}</td></tr>`).join('')}</tbody></table>
    <div class="detail" role="region" aria-label="Details of ${h(u.selDecl || '')}">${declDetail(it, u.selDecl, env)}</div>`;
}
function vfield(label, ctl, help = '', id = '') { return `<div class="field"><label${id ? ` for="${id}"` : ''}>${label}</label>${ctl}${help ? `<span class="help">${help}</span>` : ''}</div>`; }
function declDetail(it, id) {
  const q = it.qs.find((x) => x.rid === id);
  if (q) return `<h3>${h(id)} — answer to question ${q.n}</h3><div class="cols2"><div>
      ${vfield('Type', `<span>${h(typeLabel(q.bt, q.card))} <span class="qn">${q.card} ${q.bt}</span></span>`, 'Follows from the question (step 3).')}
      ${vfield('Correct answer', `<span><b>${h(q.correct.join(', ') || '—')}</b> <button type="button" class="link" data-door-item="${it.qs.indexOf(q)}" data-k="vdoor">Change in the item</button></span>`)}
      ${vfield('Meaning of the correct answer', `<input class="inp" id="v-ci" type="text" value="${h(q.corrInterp ?? '')}" data-qf="corrInterp|${h(id)}" data-k="v-ci">`, 'interpretation on qti-correct-response', 'v-ci')}</div><div>
      ${vfield('Pre-filled answer', `<input class="inp" id="v-pf" type="text" value="${h(q.prefill ? q.prefill.join(', ') : '')}" data-qf="prefill|${h(id)}" data-k="v-pf" placeholder="none">`, 'What the student sees filled in at the start. It is not a score: answers start empty for scoring until the first attempt (qti-default-value on the answer).', 'v-pf')}
      ${vfield('Meaning of the pre-filled answer', `<input class="inp" id="v-pfi" type="text" value="${h(q.prefillInterp ?? '')}" data-qf="prefillInterp|${h(id)}" data-k="v-pfi">`, '', 'v-pfi')}
      ${vfield('Points', `<button type="button" class="link" data-gopoints="${h(id)}" data-k="v-gopoints">See the Points sheet</button>`)}</div></div>`;
  const d = it.decls.find((x) => x.id === id);
  if (!d) return '<p class="muted">Select a name in the table.</p>';
  const auto = it.rp.mode === 'auto' && (d.id === 'SCORE' || d.id === 'MAXSCORE' || d.managed);
  const probs = declProblems(it, d);
  const ro = (k) => (auto && ((d.id === 'MAXSCORE' && k === 'def') || (k === 'normal-maximum') || (d.managed && (k === 'external-scored')) || k === 'id' || k === 'type') ? ' readonly aria-readonly="true"' : '');
  const bt = `<select class="sel" id="v-bt" data-df="b" data-k="v-bt"${auto ? ' disabled' : ''}>${['', ...BASETYPES].map((b) => `<option value="${b}"${(d.b || '') === b ? ' selected' : ''}>${b ? plainType({ b, c: 'single' }) : '(record: none)'} </option>`).join('')}</select>`;
  const card = `<select class="sel" id="v-card" aria-label="How many values" data-df="c" data-k="v-card"${auto ? ' disabled' : ''}>${[['single', 'One value'], ['multiple', 'List'], ['ordered', 'Ordered list'], ['record', 'Record']].map(([v, t]) => `<option value="${v}"${d.c === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  let html = `<h3>${h(d.id)} — ${KIND_LABEL[d.kind].toLowerCase()}${auto ? ' <span class="badge acc">kept up to date by standard scoring</span>' : ''}</h3>
    ${probs.length ? `<ul class="probs">${probs.map((p) => `<li><span class="${p.sev === 'warning' ? 'warn-t' : 'err-t'}">${p.sev === 'warning' ? 'Warning' : 'Error'}</span> ${h(p.msg)} <span class="qn">${p.rule}</span></li>`).join('')}</ul>` : ''}
    <div class="cols2"><div>
    ${vfield('Name', `<input class="inp mono" id="v-id" type="text" value="${h(d.id)}" data-df="id" data-k="v-id"${ro('id')}>`, d.kind === 'outcome' ? 'Renaming also renames it in every rule.' : '', 'v-id')}
    ${vfield('Type', `<span style="display:flex;gap:6px">${bt}${card}</span>`, '', 'v-bt')}
    ${vfield(d.kind === 'context' ? 'Value when not given' : 'Starts at', `<input class="inp mono" id="v-def" type="text" value="${h(d.def ? d.def.map((v) => v.text).join(', ') : '')}" data-df="def" data-k="v-def" placeholder="${d.kind === 'outcome' && NUM.includes(d.b) ? '0 (numbers start at 0)' : 'NULL (no value)'}"${ro('def')}>`, d.kind === 'outcome' ? 'Results are set back to this before every scoring run (not in adaptive items).' : d.kind === 'template' ? 'Template processing (step 6) usually sets this.' : 'Filled in by the player or delivery system; this is the fallback.', 'v-def')}
    ${vfield('Meaning of the start value', `<input class="inp" id="v-defi" type="text" value="${h(d.defInterp ?? '')}" data-df="defInterp" data-k="v-defi">`, '', 'v-defi')}`;
  if (d.kind === 'template') html += `${vfield('Settings', `<span style="display:grid;gap:4px"><label class="chk"><input type="checkbox" data-dfa="param-variable" data-k="v-param"${d.a['param-variable'] === 'true' ? ' checked' : ''}>Parameter for the player (param-variable)</label><label class="chk"><input type="checkbox" data-dfa="math-variable" data-k="v-math"${d.a['math-variable'] === 'true' ? ' checked' : ''}>Used in maths (math-variable)</label></span>`, 'Set in template processing (step 6).')}</div><div></div></div>`;
  if (d.kind === 'context') html += `</div><div><p class="help">Context values come from outside the item, for example from the test platform. The built-in <span class="mono">QTI_CONTEXT</span> record (candidateIdentifier, testIdentifier, environmentIdentifier) does not need declaring. Read one field with FIELD(QTI_CONTEXT, field-identifier: testIdentifier).</p></div></div>`;
  if (d.kind === 'outcome') {
    const views = (d.a.view || '').split(/\s+/).filter(Boolean);
    html += `${vfield('Meaning', `<input class="inp" id="v-int" type="text" value="${h(d.a.interpretation ?? '')}" data-dfa="interpretation" data-k="v-int">`, 'Shown in reports (interpretation).', 'v-int')}
      ${vfield('More information (link)', `<input class="inp" id="v-long" type="text" value="${h(d.a['long-interpretation'] ?? '')}" data-dfa="long-interpretation" data-k="v-long" placeholder="https://…">`, 'long-interpretation', 'v-long')}
      </div><div>
      ${vfield('Normal range', `<span style="display:flex;gap:6px;align-items:center"><input class="num" type="text" value="${h(d.a['normal-minimum'] ?? '')}" placeholder="0" data-dfa="normal-minimum" data-k="v-nmin" aria-label="Normal minimum"> to <input class="num" type="text" value="${h(d.a['normal-maximum'] ?? '')}" placeholder="none" data-dfa="normal-maximum" data-k="v-nmax" aria-label="Normal maximum"${ro('normal-maximum')}></span>`, 'The lowest and highest normal value; a test uses them to scale scores (normal-minimum default 0).')}
      ${vfield('Pass mark', `<input class="num" id="v-mast" type="text" value="${h(d.a['mastery-value'] ?? '')}" data-dfa="mastery-value" data-k="v-mast">`, 'mastery-value: between the normal minimum and maximum.', 'v-mast')}
      ${vfield('Shown to', `<span class="views-chk">${VIEWS.map((v) => `<label class="chk"><input type="checkbox" data-view-of="${v}" data-k="v-view-${v}"${views.includes(v) ? ' checked' : ''}>${v === 'testConstructor' ? 'test constructor' : v}</label>`).join('')}</span>`, 'Nothing ticked: everyone. Intermediate results belong to “author”.')}
      ${vfield('Scored outside the editor', `<select class="sel" id="v-ext" data-dfa="external-scored" data-k="v-ext"${ro('external-scored') ? ' disabled' : ''}><option value="">No — rules or nothing set it</option><option value="human"${d.a['external-scored'] === 'human' ? ' selected' : ''}>By a person (human)</option><option value="externalMachine"${d.a['external-scored'] === 'externalMachine' ? ' selected' : ''}>By another system (externalMachine)</option></select>`, 'external-scored. Rules must never set such a result.', 'v-ext')}
      ${vfield('Linked variable', `<input class="inp mono" id="v-ref" type="text" value="${h(d.a['variable-identifier-ref'] ?? '')}" data-dfa="variable-identifier-ref" data-k="v-ref">`, 'variable-identifier-ref: kept and editable; QTI does not say what it must point to (ADR 0014).', 'v-ref')}
      </div></div>
      <h3>Conversion table</h3>${tableEditor(it, d)}`;
  }
  return html;
}
function tableEditor(it, d) {
  const t = d.table;
  if (!t) return `<p class="help" style="margin:0 0 6px">A conversion table turns a number into another value, for example a score into a grade. A “Look up” rule uses it.</p><button type="button" class="btn" data-addtable="${h(d.id)}" data-k="v-addtable">${I.table}Add a conversion table</button>`;
  if (t.kind === 'match') return `<div class="readonly-box"><p style="margin:0 0 6px"><b>Match table (read from the file, kept as is).</b> The editor does not offer match tables: in QTI 3 the “to” column holds a type name instead of a value, so a useful match table cannot be written validly (ADR 0014, on the list for 1EdTech). A conversion table or an If rule does the same.</p>
    <table class="t"><thead><tr><th scope="col" class="n">From (exact)</th><th scope="col">To</th></tr></thead><tbody>${t.entries.map((e) => `<tr><td class="n">${h(e.src)}</td><td class="mono">${h(e.tgt)}</td></tr>`).join('')}</tbody></table><p class="help">No match: ${h(t.def ?? 'NULL')}.</p></div>`;
  return `<table class="t"><caption class="sr">Conversion table of ${h(d.id)}</caption><thead><tr><th scope="col">Row</th><th scope="col" class="n">From (at least)</th><th scope="col">Include “from”</th><th scope="col" class="n">${h(d.id)} becomes</th><th scope="col"><span class="sr">Remove</span></th></tr></thead><tbody>
    ${t.entries.map((e, i) => `<tr><td>${i + 1}</td><td class="n"><input class="num" type="text" value="${h(e.src)}" data-te="src|${i}" data-k="te-src-${i}" aria-label="Row ${i + 1}: from"></td><td><label class="chk"><input type="checkbox" data-te="incl|${i}" data-k="te-incl-${i}"${e.incl !== 'false' ? ' checked' : ''}><span class="sr">Row ${i + 1}: </span>yes</label></td><td class="n"><input class="num" type="text" value="${h(e.tgt)}" data-te="tgt|${i}" data-k="te-tgt-${i}" aria-label="Row ${i + 1}: ${h(d.id)} becomes"></td><td><button type="button" class="btn small" data-tedel="${i}" data-k="te-del-${i}" aria-label="Remove row ${i + 1}">${I.x}</button></td></tr>`).join('')}</tbody></table>
    <div class="row-flex"><button type="button" class="btn small" data-teadd="1" data-k="te-add">${I.plus}Add row</button><button type="button" class="btn small" data-tesort="1" data-k="te-sort">Sort high to low</button><label>No row fits: <input class="num" type="text" value="${h(t.def ?? '')}" placeholder="NULL" data-tedef="1" data-k="te-def"></label></div>
    <p class="help">Rows are checked from the top; the first row whose “from” is at most the number wins (qti-interpolation-table). Put the highest “from” first.</p>`;
}
