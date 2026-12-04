// ===== Step 6, variant D "Draws": variable values as merge fields, checked per draw =====
// Shell ADR 0012, page ADR 0019, scoring workbook ADR 0034 (template processing in the same Rules sheet), draws and
// "Lock" as ADR 0014. Same frame as step 5 variant D: the bottom pane is a table that the real engine fills.
const SAMPLES = /*SAMPLES*/null;
const $ = (s, r = document) => r.querySelector(s);
const h = (s) => esc(s);
const IC = {
  undo: 'M5 4 2 7l3 3 M2.5 7H10a3.5 3.5 0 0 1 0 7H7', redo: 'm11 4 3 3-3 3 M13.5 7H6a3.5 3.5 0 0 0 0 7h3',
  field: 'M2 4.5h12v7H2z M5 7h1 M5 9h6', cond: 'M3 3h10l-4 5v5l-2-1V8z', dice: 'M2.5 2.5h11v11h-11z M5.5 5.5h.1 M10.5 5.5h.1 M8 8h.1 M5.5 10.5h.1 M10.5 10.5h.1',
  lock: 'M4 7.5h8v6H4z M5.5 7.5V5a2.5 2.5 0 0 1 5 0v2.5', play: 'M5 3l8 5-8 5z', prev: 'M10 3 5 8l5 5', next: 'm6 3 5 5-5 5', chev: 'm6 4 4 4-4 4',
  warn: 'M8 2 1.5 13.5h13z M8 6.5v3.5 M8 11.8v.2', err: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z M5.5 5.5l5 5 M10.5 5.5l-5 5', ok: 'm3 8.5 3 3 7-7', grid: 'M2 3h12v10H2z M2 6h12 M6 3v10', text: 'M3 4h10 M3 7h10 M3 10h6',
};
const ico = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 16 16" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
const isMac = /Mac/.test(navigator.platform);
const KEY = (k) => (isMac ? k.replace('Alt+Shift+F', '⇧⌘F9').replace('Ctrl+', '⌘').replace('Shift+', '⇧').replace('Alt+', '⌥') : k);

const S = { docs: [], cur: 0, view: 'page', sel: null, showAs: null, pane: 'draws', paneOpen: true, sheet: 'rules', row: 0, qn: false, undo: [], redo: [], info: {}, tri: null, menu: null, draws: {}, seedNext: 101, secOpen: {}, last: { kind: 'int', lo: 2, hi: 9, step: 1, dec: 2 } };
const it = () => S.docs[S.cur];
const draws = () => (S.draws[S.cur] = S.draws[S.cur] || [1, 2, 3, 4, 5].map((seed) => ({ seed, locked: false })));
const curDraw = () => (S.showAs === null ? null : draw(it(), draws()[S.showAs].seed));

let liveT;
function say(msg) { const el = $('#live'); clearTimeout(liveT); el.textContent = ''; liveT = setTimeout(() => { el.textContent = msg; }, 30); if ($('#smsg')) $('#smsg').textContent = msg; }
const snap = () => JSON.stringify(it());
function change(fn) { S.typing = null; S.undo.push({ cur: S.cur, s: snap() }); S.redo = []; fn(); tidy(it()); memo.clear(); }
function restore(stack, other) { const u = stack.pop(); if (!u) { say('Nothing to undo.'); return false; } other.push({ cur: u.cur, s: JSON.stringify(S.docs[u.cur]) }); S.cur = u.cur; S.docs[u.cur] = JSON.parse(u.s); memo.clear(); if (!stops().includes(S.sel)) S.sel = stops()[0]; render(); return true; }
/** Switches nobody uses any more are removed (no unused declarations left behind). */
function tidy(x) {
  const used = new Set([...x.body.filter((b) => b.t === 'tb' && b.tid === x.showVar).map((b) => b.v), ...x.qs.flatMap((q) => (q.opts || []).filter((o) => o.tid && o.tid === x.showVar).map((o) => o.id))]);
  if (x.tmode === 'custom') { if (x.showVar) x.trules = x.trules.filter((r) => !isSwitch(r, x.showVar) || used.has(r.br[0].rules[0].x.k[1].text)); derive(x); }
  else x.switches = x.switches.filter((s) => used.has(s.id));
  if (!x.switches.length && !used.size) x.showVar = null;
}

// ---------------------------------------------------------------------------------------------------------------
// page
function stops(x = it()) {
  const out = [];
  x.body.forEach((b, i) => { out.push('b' + i); if (b.t === 'q') { const q = x.qs.find((q) => q.rid === b.rid); for (const o of q.opts) out.push(`o-${q.rid}-${o.id}`); } });
  return out;
}
function ctxOf(k = S.sel) {
  const x = it(); if (!k) return {};
  if (k.startsWith('o-')) { const q = x.qs.find((q) => k.startsWith(`o-${q.rid}-`)); return { q, o: q.opts.find((o) => k === `o-${q.rid}-${o.id}`), i: x.body.findIndex((b) => b.rid === q.rid) }; }
  const i = +k.slice(1); const b = x.body[i]; if (!b) return {};
  const te = b.t === 'p' && b.parts.find((p) => p.te);
  return { i, b, q: b.t === 'q' ? x.qs.find((q) => q.rid === b.rid) : te ? x.qs.find((q) => q.rid === te.te) : null };
}
const varOf = (id) => it().vars.find((v) => v.id === id);
function partsHtml(parts, d, where) {
  const x = it();
  return parts.map((p, j) => {
    if (p.s !== undefined) return h(p.s);
    if (p.mark) return '<span data-mark="1"></span>';
    if (p.pv) {
      const v = d ? printValue(p.pv, d) : null;
      const desc = p.pv.format ? ` (${p.pv.format})` : '';
      return `<span class="pv${d ? ' filled' : ''}" contenteditable="false" data-pvi="${j}" role="img" aria-label="${d ? h(v ?? '') : `Value of ${h(p.pv.identifier)}${h(desc)}`}">${d ? printHtml(p.pv, d) : `«${h(p.pv.identifier)}»`}</span>`;
    }
    const q = x.qs.find((q) => q.rid === p.te);
    const key = x.keys[q.rid]; const shown = d ? fmtVal(d.correct[q.rid] ?? null) : key ? '= ' + printFormula(key) : q.correct[0] ?? '';
    return `<span class="blank" contenteditable="false" data-pvi="${j}" role="img" aria-label="Answer box, correct answer ${h(shown || 'not set')}">${h(shown) || '&nbsp;'}</span>`;
  }).join('');
}
function pageHtml() {
  const x = it(); const d = curDraw();
  const st = (k) => `data-k="${k}" tabindex="${S.sel === k ? 0 : -1}"`;
  const parts = [];
  if (S.info[S.cur] && !d) parts.push(`<div class="infobar" role="region" aria-label="Notice">${ico('ok')}<span>${h(S.info[S.cur])}</span><button class="btn small" data-act="dismiss" data-k="info-x">Dismiss</button></div>`);
  if (d) parts.push(`<div class="banner" role="region" aria-label="Showing a draw"><b>Showing draw ${S.showAs + 1}</b> <span>${h(drawLine(d))}</span><span class="muted">Editor labels are hidden; you can keep typing.</span><button class="btn small" data-act="showall" data-k="banner-all">Show the names</button></div>`);
  x.body.forEach((b, i) => {
    const k = 'b' + i; const sel = S.sel === k ? ' is-sel' : '';
    if (b.t === 'p') { parts.push(`<div class="pblock stop${sel}" role="group" aria-roledescription="paragraph" aria-label="${h(plainText(b.parts))}" ${st(k)}><p class="pt" contenteditable="true" role="textbox" aria-label="Paragraph text" data-k="bt-${i}" data-bi="${i}" tabindex="-1">${partsHtml(b.parts, d)}</p></div>`); return; }
    if (b.t === 'tb') {
      if (d && !shownIn(d, b.tid, b.v, b.sh)) { parts.push(`<p class="hidrow"><button class="link" data-act="showall" data-k="hid-${i}" tabindex="-1">Not in this draw: text shown only when ${h(condText(b.tid, b.v, b.sh))}. Show the names</button></p>`); return; }
      parts.push(`<div class="obj tb${sel}" role="group" aria-roledescription="conditional text" aria-label="Text shown only when ${h(condText(b.tid, b.v, b.sh))}" ${st(k)}><div class="otab" aria-hidden="true">${ico('cond')}Shown only when ${h(condText(b.tid, b.v, b.sh))}</div><p class="pt" contenteditable="true" role="textbox" aria-label="Conditional text" data-k="bt-${i}" data-bi="${i}" tabindex="-1">${partsHtml(b.parts, d)}</p></div>`);
      return;
    }
    const q = x.qs.find((q) => q.rid === b.rid);
    const rows = q.opts.map((o, j) => {
      const ok = `o-${q.rid}-${o.id}`; const c = q.correct.includes(o.id);
      if (d && o.tid && !shownIn(d, o.tid, o.id, o.sh)) return `<p class="hidrow"><button class="link" data-act="showall" data-k="hid-${ok}" tabindex="-1">Not in this draw: answer “${h(plainText(o.parts))}”, shown only when ${h(condText(o.tid, o.id, o.sh))}. Show the names</button></p>`;
      return `<div class="crow${c && !d ? ' correct' : ''}${S.sel === ok ? ' is-sel' : ''}" role="group" aria-label="Answer ${String.fromCharCode(65 + j)}: ${h(plainText(o.parts))}${c ? ', correct' : ''}${o.tid ? ', shown only when ' + h(condText(o.tid, o.id, o.sh)) : ''}" ${st(ok)}><span class="ctl radio" aria-hidden="true"></span><span class="ctext">${partsHtml(o.parts, d)}${o.tid && !d ? ` <span class="condtag" aria-hidden="true">${ico('cond')}only when ${h(condText(o.tid, o.id, o.sh))}</span>` : ''}</span>${c && !d ? '<span class="okmark">Correct</span>' : ''}</div>`;
    }).join('');
    parts.push(`<div class="obj q${sel}" role="group" aria-roledescription="multiple choice question" aria-label="Question ${qNum(x, q.rid)}, multiple choice, ${q.opts.length} answers" ${st(k)}><div class="otab" aria-hidden="true">Multiple choice · Question ${qNum(x, q.rid)}</div><p class="prompt">${partsHtml(q.prompt, d)}</p>${rows}<div class="ofoot" aria-hidden="true"><span class="sum">Correct: <b>${h(q.correct.map((v) => plainText(q.opts.find((o) => o.id === v).parts)).join(', '))}</b>${q.opts.some((o) => o.tid) ? ` · ${q.opts.filter((o) => o.tid).length} answer(s) depend on the values` : ''}</span></div></div>`);
  });
  return `<div class="desk" id="desk"><div class="paper${d ? ' student' : ''}" id="paper" role="document" aria-label="Item text" aria-describedby="keyhelp">${parts.join('\n')}</div><p id="keyhelp" class="sr">Arrow keys go from block to block. Enter edits the text, Escape goes back to the block. ${KEY('Alt+Shift+F')} inserts the value of a variable at the cursor.</p></div>`;
}
const plainText = (parts) => parts.map((p) => (p.s !== undefined ? p.s : p.pv ? `«${p.pv.identifier}»` : p.te ? '[answer box]' : '')).join('').trim();
function condText(tid, id, sh) {
  const x = it(); const s = tid === x.showVar && x.switches.find((w) => w.id === id);
  if (!s) return `${tid} ${sh === 'hide' ? 'does not contain' : 'contains'} ${id}`;
  const m = /^MOD\(([\w.]+), 2\) = ([01])$/.exec(printFormula(s.x));
  if (m) return `${m[1]} is ${(m[2] === '0') !== (sh === 'hide') ? 'even' : 'odd'}`;
  return (sh === 'hide' ? 'not: ' : '') + sayExpr(s.x, sayEnv(x));
}
const drawLine = (d) => { const x = it(); const v = x.vars.map((v) => `${v.id} = ${fmtVal(d.values[v.id])}`).join(', '); return `seed ${d.seed}: ${v || 'no variables'}${d.failed ? ' · conditions not met in 100 tries: defaults used' : ''}`; };

// ---------------------------------------------------------------------------------------------------------------
// the Draws table (bottom pane): one column per draw, the real template processing with that seed
function drawsHtml() {
  const x = it(); const ds = draws();
  if (!x.vars.length && !x.showVar) return `<p class="empty">This item has no variables yet. Put the cursor in the text and press ${KEY('Alt+Shift+F')} (Insert › Value of a variable…) to make one.</p>`;
  const rs = ds.map((dd) => draw(x, dd.seed));
  const head = ds.map((dd, i) => `<th scope="col"><button class="colbtn" data-act="showas" data-v="${i}" data-k="col-${i}" aria-pressed="${S.showAs === i}" title="Show the page with these values">Draw ${i + 1}</button><span class="ans">seed ${dd.seed}</span><button class="lockbtn" data-act="lock" data-v="${i}" data-k="lock-${i}" aria-pressed="${dd.locked}" aria-label="Lock draw ${i + 1}">${ico('lock')}Lock</button></th>`).join('');
  const row = (head, cells, cls = '') => `<tr class="${cls}"><th scope="row">${head}</th>${cells}</tr>`;
  const rows = [];
  for (const v of x.vars) rows.push(row(`<button class="rowbtn mono" data-act="gorule" data-v="${h(v.id)}" data-k="row-${h(v.id)}">${h(v.id)}</button><span class="cond">${h(varSays(x, v))}</span>`, rs.map((r) => `<td class="n">${h(fmtVal(r.values[v.id]))}</td>`).join('')));
  if (x.showVar) rows.push(row(`<span class="mono">${h(x.showVar)}</span><span class="cond">the list of what is shown only sometimes</span>`, rs.map((r) => `<td>${r.values[x.showVar] ? h(fmtVal(r.values[x.showVar])) : '<span class="muted">empty</span>'}</td>`).join('')));
  x.body.forEach((b) => { if (b.t === 'tb') rows.push(row(`<span>Text “${h(plainText(b.parts).slice(0, 40))}”</span><span class="cond">only when ${h(condText(b.tid, b.v, b.sh))}</span>`, rs.map((r) => `<td>${shownIn(r, b.tid, b.v, b.sh) ? 'shown' : '<span class="muted">not shown</span>'}</td>`).join(''))); });
  for (const q of x.qs) if (x.keys[q.rid]) rows.push(row(`<span>Correct answer, ${h(qName(x, q.rid))}</span><span class="cond">= ${h(printFormula(x.keys[q.rid]))}</span>`, rs.map((r) => `<td class="n${r.tails.includes(q.rid) ? ' bad' : ''}">${r.tails.includes(q.rid) ? ico('warn') : ''}${h(fmtVal(r.correct[q.rid] ?? null))}</td>`).join(''), 'key'));
  for (const q of x.qs.filter((q) => q.kind === 'choice' && q.opts.some((o) => o.tid))) rows.push(row(`<span>Answers shown, ${h(qName(x, q.rid))}</span>`, rs.map((r) => `<td>${h(q.opts.filter((o) => !o.tid || shownIn(r, o.tid, o.id, o.sh)).map((o) => String.fromCharCode(65 + q.opts.indexOf(o))).join(', '))}</td>`).join('')));
  if (x.cons.length || x.tmode === 'custom') rows.push(row(`<span>Tries needed</span><span class="cond">${x.cons.length} condition${x.cons.length === 1 ? '' : 's'} on the values</span>`, rs.map((r) => `<td class="n${r.failed ? ' bad' : ''}">${r.failed ? `${ico('warn')}100, not met: defaults used` : r.tries}</td>`).join('')));
  rows.push(row('<span>A right answer scores</span><span class="cond">response processing with the correct answer of the draw</span>', rs.map((r) => `<td class="n${r.rightScore && r.rightScore.value > 0 ? '' : ' bad'}">${h(fmtVal(r.rightScore))}</td>`).join(''), 'foot'));
  const failed = rs.map((r, i) => (r.failed ? i + 1 : 0)).filter(Boolean);
  return `<div class="drawbar"><button class="btn" data-act="redraw" data-k="d-again">${ico('dice')}Draw again</button><button class="btn" data-act="addcons" data-k="d-cons">${ico('cond')}Add a condition…</button><span class="muted">${ds.filter((d) => d.locked).length ? `${ds.filter((d) => d.locked).length} locked: Draw again keeps ${ds.filter((d) => d.locked).length === 1 ? 'it' : 'them'}.` : 'Lock a draw to keep its values while you change the item.'} Draws and locks are not saved in the QTI.</span></div>
  ${failed.length ? `<p class="warnbox" role="note">${ico('warn')} The conditions were not met in 100 tries for draw ${failed.join(', ')}: the default values are used there (ADR 0014). Check the conditions.</p>` : ''}
  <div class="whowrap"><table class="who draws"><caption class="sr">Draws: the values of every variable per draw, worked out by template processing with that seed</caption><thead><tr><th scope="col" class="corner">Value</th>${head}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function problems(x = it()) {
  const xml = writeItem(x);
  const ps = QtiRp.validate(QtiRp.parseXml(xml)).map((p) => ({ id: p.ruleId, sev: p.severity, msg: QtiRp.formatMessage(p), spec: p.specRef.join(', ') }));
  const fails = draws().map((dd, i) => (draw(x, dd.seed, xml).failed ? i + 1 : 0)).filter(Boolean);
  if (fails.length) ps.push({ id: 'Preview', sev: 'warning', msg: `The conditions on the values were not met in 100 tries (draw ${fails.join(', ')}); then the defaults are used.`, spec: 'info§5.150' });
  const tails = draws().map((dd, i) => (draw(x, dd.seed, xml).tails.length ? i + 1 : 0)).filter(Boolean);
  if (tails.length) ps.push({ id: 'Preview', sev: 'warning', msg: `The correct answer has a rounding tail in draw ${tails.join(', ')}: a student cannot type it, so a right answer scores 0. Round the formula, for example =ROUNDTO(…, rounding-mode: decimalPlaces, figures: 2).`, spec: 'info§5.127' });
  return ps;
}
function problemsHtml() { const ps = problems(); if (!ps.length) return `<p class="empty">${ico('ok')} No problems.</p>`; return `<ul class="plist">${ps.map((p) => `<li class="${p.sev}"><span class="sev">${ico(p.sev === 'error' ? 'err' : 'warn')}${p.sev === 'error' ? 'Error' : p.sev === 'warning' ? 'Warning' : 'Note'}</span><span class="pm">${h(p.msg)} <span class="qn">${h(p.id)} · ${h(p.spec)}</span></span></li>`).join('')}</ul>`; }

// ---------------------------------------------------------------------------------------------------------------
// properties
const conditionChoices = (x) => {
  const out = [];
  const ints = x.vars.filter((v) => v.bt === 'integer');
  for (const v of ints) { out.push({ label: `${v.id} is even`, x: F(`MOD(${v.id}, 2) = 0`), sh: 'show' }); out.push({ label: `${v.id} is odd`, x: F(`MOD(${v.id}, 2) = 1`), sh: 'show' }); }
  for (const v of x.vars.filter((v) => v.bt === 'integer' || v.bt === 'float')) out.push({ label: `${v.id} is more than 5`, x: F(`${v.id} > 5`), sh: 'show', n: true });
  return out;
};
function propsHtml() {
  const x = it(); const c = ctxOf();
  const sec = (id, title, body, open = true) => `<details class="sec" ${(S.secOpen[id] ?? open) ? 'open' : ''} data-sec="${id}"><summary data-k="sum-${id}">${ico('chev', 'i chev')}${h(title)}</summary><div class="secbody">${body}</div></details>`;
  const pvFields = (b, bi) => { const pvs = b.parts.map((p, j) => [p, j]).filter(([p]) => p.pv); if (!pvs.length) return '<p class="muted">No values in this text. ' + KEY('Alt+Shift+F') + ' inserts one at the cursor.</p>'; return pvs.map(([p, j]) => { const pv = p.pv; const v = varOf(pv.identifier); const num = v && (v.bt === 'integer' || v.bt === 'float'); const dm = /^%\.(\d+)f$/.exec(pv.format || ''); const f = (key, label, val, qn, help = '') => `<div class="field"><label for="pv-${bi}-${j}-${key}">${label}</label><input class="inp${key === 'format' ? ' mono' : ''}" id="pv-${bi}-${j}-${key}" data-k="pv-${bi}-${j}-${key}" data-bi="${bi}" data-pj="${j}" data-attr="${qn}" value="${h(val ?? '')}">${help ? `<span class="help">${help}</span>` : ''}<span class="qn">${qn}</span></div>`; const cd = curDraw(); const pr = cd ? printed(pv, cd) : null; return `<fieldset class="pvset"><legend>Value of <span class="mono">${h(pv.identifier)}</span></legend>
    ${pr ? `<p class="help">Draw ${S.showAs + 1} shows: “${h(pr.text ?? '')}”.${pr.messages.length ? ` <span class="err">${h(pr.messages.map((m) => m.code.replace(/^rp\./, '').replace(/-/g, ' ')).join('; '))}</span>` : ''}</p>` : ''}
    ${num ? `<div class="field"><label for="pv-${bi}-${j}-dec">Decimals</label><input class="num" type="number" min="0" max="10" id="pv-${bi}-${j}-dec" data-k="pv-${bi}-${j}-dec" data-bi="${bi}" data-pj="${j}" data-attr="dec" value="${dm ? dm[1] : ''}" placeholder="as is"><span class="help">Shown as ${h(pv.format || 'the value itself')}.</span></div>` : ''}
    ${f('format', 'Format', pv.format, 'format', 'printf style, for example %.2f or %e')}
    <details class="sub" data-sec="pvmore" ${S.secOpen.pvmore ? 'open' : ''}><summary data-k="pv-${bi}-${j}-more">More: base, index, delimiter, field, mapping, power form</summary>
    ${f('base', 'Number base', pv.base, 'base', '2–36, for whole numbers; a variable name also works (TPL-02)')}${f('index', 'Item number', pv.index, 'index', 'for a list: which one, from 1')}${f('delimiter', 'Separator', pv.delimiter, 'delimiter', 'for a list; default ;')}${f('field', 'Field', pv.field, 'field', 'for a record')}${f('mapping-indicator', 'Mapping sign', pv['mapping-indicator'], 'mapping-indicator', 'for a record of pairs; default =')}
    <label class="chk"><input type="checkbox" data-k="pv-${bi}-${j}-power" data-bi="${bi}" data-pj="${j}" data-attr="power-form" ${pv['power-form'] === 'true' ? 'checked' : ''}>Show powers as 10 to the power (with %e)</label><span class="qn">power-form</span></details></fieldset>`; }).join(''); };
  const showSec = (tid, id, sh, what) => {
    const ch = conditionChoices(x); const s = tid && tid === x.showVar && x.switches.find((w) => w.id === id);
    const cur = !tid ? -2 : s ? ch.findIndex((w) => !w.n && printFormula(s.x) === printFormula(w.x)) : -1;
    return `<div role="radiogroup" aria-label="Show this ${what}">
      ${what === 'answer' ? `<label class="chk"><input type="radio" name="p-show" value="-2" data-k="p-show-always" ${cur === -2 ? 'checked' : ''}>Always</label>` : ''}
      ${ch.filter((w) => !w.n).map((w, i) => `<label class="chk"><input type="radio" name="p-show" value="${i}" data-k="p-show-${i}" ${cur === i ? 'checked' : ''}>Only when ${h(w.label)}</label>`).join('')}
      ${tid && cur < 0 ? `<label class="chk"><input type="radio" name="p-show" value="-1" checked data-k="p-show-own">Only when ${h(condText(tid, id, 'show'))}</label>` : ''}</div>
      ${ch.length ? '' : '<p class="help">Make a whole-number variable first.</p>'}
      <p><button class="btn" data-act="showwhen" data-k="p-showother">Only when another condition…</button></p>
      ${tid ? `<label class="chk"><input type="checkbox" data-k="p-sh" ${sh === 'hide' ? 'checked' : ''}>Turn it round: hide it when the condition holds</label><span class="qn">show-hide="hide"</span>` : ''}
      <p class="help">Only a list of names can show or hide something (SHOW-01). The editor keeps one such list, <span class="mono">${h(x.showVar || SHOW_VAR)}</span>, and puts the name of this ${what} in it when the condition holds. You see it per draw in the Draws table.</p>`;
  };
  if (c.o) {
    return `<div class="ptitle"><b>Answer “${h(plainText(c.o.parts))}”</b><span class="muted">Question ${qNum(x, c.q.rid)}${c.q.correct.includes(c.o.id) ? ' · correct answer' : ''}</span></div>
    ${sec('show', 'When is this answer shown?', showSec(c.o.tid, c.o.id, c.o.sh, 'answer'))}
    ${sec('qti', 'Names in the QTI', `<p><span class="lbl">Name of this answer</span> <span class="mono">${h(c.o.id)}</span><span class="qn"> identifier</span></p><p><span class="lbl">List that shows it</span> <span class="mono">${h(c.o.tid || '—')}</span><span class="qn"> template-identifier</span></p><p><span class="lbl">Then it is</span> ${c.o.tid ? (c.o.sh === 'hide' ? 'hidden' : 'shown') : '—'}<span class="qn"> show-hide</span></p>`, false)}`;
  }
  if (c.b && c.b.t === 'tb') return `<div class="ptitle"><b>Conditional text</b><span class="muted">Shown only when ${h(condText(c.b.tid, c.b.v, c.b.sh))}</span> <span class="qn">qti-template-block</span></div>${sec('show', 'When is this text shown?', showSec(c.b.tid, c.b.v, c.b.sh, 'text'))}${sec('vals', 'Values in this text', pvFields(c.b, c.i))}${sec('qti', 'Names in the QTI', `<p><span class="lbl">Name of this text</span> <span class="mono">${h(c.b.v)}</span><span class="qn"> identifier</span></p><p><span class="lbl">List that shows it</span> <span class="mono">${h(c.b.tid)}</span><span class="qn"> template-identifier</span></p><p class="help">A conditional text cannot hold a question (SHOW-02). Inside a sentence the same thing is “Insert › Words shown only when…” (qti-template-inline).</p>`, false)}`;
  if (c.b && c.b.t === 'p') {
    const keyBox = c.q ? (() => { const key = x.keys[c.q.rid]; const val = key ? '=' + printFormula(key) : c.q.correct[0] ?? ''; return `<div class="field"><label for="p-key">Correct answer</label><input class="inp mono" id="p-key" data-k="p-key" value="${h(val)}" aria-describedby="p-key-h"><span class="help" id="p-key-h">A value, or a formula that starts with =, for example =a*b. The answer box takes ${c.q.bt === 'integer' ? 'whole numbers' : c.q.bt === 'float' ? 'numbers' : 'text'}.${key ? ` In words: ${h(sayExpr(key, sayEnv(x)))}.` : ''}</span><span class="qn">${key ? 'qti-set-correct-response' : 'qti-correct-response'}</span></div>${c.q.bt === 'float' && c.q.card === 'single' && x.rpmode === 'template' ? (x.rpLegacy ? `<p class="help">This item still compares the answer exactly (match). The editor changes that to “rounded” as soon as you change the correct answer.</p>` : `<div class="field"><label for="p-dec">Decimals in the answer</label><input class="inp num" id="p-dec" data-k="p-dec" inputmode="numeric" value="${decOf(x, c.q)}" aria-describedby="p-dec-h"><span class="help" id="p-dec-h">An answer counts as right when it rounds to the same ${decOf(x, c.q)} decimal${decOf(x, c.q) === 1 ? '' : 's'} as the correct answer${key ? '; the worked-out answer is rounded the same way' : ''}.</span><span class="qn">qti-equal-rounded · figures${key ? ' · qti-round-to' : ''}</span></div>`) : ''}`; })() : '';
    return `<div class="ptitle"><b>${c.q ? `Question ${qNum(x, c.q.rid)}, answer box` : 'Paragraph'}</b><span class="muted">${h(plainText(c.b.parts)).slice(0, 80)}</span></div>${c.q ? sec('key', 'Correct answer', keyBox) : ''}${sec('vals', 'Values in this text', pvFields(c.b, c.i))}`;
  }
  if (c.q) return `<div class="ptitle"><b>Question ${qNum(x, c.q.rid)}</b><span class="muted">Multiple choice</span></div>${sec('show', 'Answers that depend on the values', `<p>${c.q.opts.filter((o) => o.tid).length || 'None'} of ${c.q.opts.length}. Select an answer to choose when it is shown.</p>`)}`;
  return `<div class="ptitle"><b>Item</b><span class="muted">${h(x.title)}</span></div>${sec('vars', 'Variables', x.vars.length ? `<ul class="fblist">${x.vars.map((v) => `<li><span class="mono">${h(v.id)}</span>: ${h(varSays(x, v))}</li>`).join('')}</ul>` : '<p class="muted">None yet.</p>')}`;
}

// ---------------------------------------------------------------------------------------------------------------
// scoring workbook: template processing in the same Rules sheet as response processing (ADR 0034)
function ruleRows(x) {
  const rows = []; let no = 0;
  const walk = (rules, depth, path) => rules.forEach((r, i) => { const p = path.concat(i); if (r.t === 'tcond') r.br.forEach((b, j) => { rows.push({ kind: b.t, depth, x: b.x, node: b, path: p.concat(j), no: b.t === 'if' ? ++no : null }); walk(b.rules, depth + 1, p.concat(j, 'r')); }); else rows.push({ kind: r.t, depth, node: r, x: r.x, path: p, no: ++no }); });
  rows.push({ kind: 'group', g: 'Before the student starts — template processing' });
  walk(tRulesOf(x), 0, []);
  rows.push({ kind: 'group', g: 'After the student answers — response processing' });
  rows.push({ kind: 'rp', no: ++no });
  return rows;
}
function rowFormula(r) {
  const x = it();
  if (r.kind === 'tset') return `${r.node.id} := ${printFormula(r.x)}`;
  if (r.kind === 'corr') return `CORRECT(${r.node.id}) := ${printFormula(r.x)}`;
  if (r.kind === 'tdef') return `DEFAULT(${r.node.id}) := ${printFormula(r.x)}`;
  if (r.kind === 'cons') return `ONLY IF ${printFormula(r.x)}`;
  if (r.kind === 'texit') return 'EXIT';
  if (r.kind === 'if' || r.kind === 'else-if') return `${r.kind === 'if' ? 'IF' : 'ELSE IF'} ${printFormula(r.x)}`;
  if (r.kind === 'else') return 'OTHERWISE';
  if (r.kind === 'rp') return x.rpmode === 'template' ? 'Standard: match_correct' : x.rpmode === 'kept' ? 'Rules of the item (see step 4)' : 'None';
  return '';
}
function rowWords(r) {
  const x = it(); const env = sayEnv(x);
  if (r.kind === 'tset' && r.node.id === x.showVar && r.x.q === 'multiple') return `show ${r.x.k[1] ? r.x.k[1].text : ''}`;
  if (r.kind === 'tset') { const v = varOf(r.node.id); return v && v.x === r.x ? `${r.node.id} is ${varSays(x, v)}` : `${r.node.id} becomes ${sayExpr(r.x, env)}`; }
  if (r.kind === 'corr') return `the correct answer of ${qName(x, r.node.id)} is ${sayExpr(r.x, env)}`;
  if (r.kind === 'tdef') return `${r.node.id} starts as ${sayExpr(r.x, env)}`;
  if (r.kind === 'cons') return `only draws where ${sayExpr(r.x, env)}; otherwise draw again (at most 100 times)`;
  if (r.kind === 'if' || r.kind === 'else-if') return `if ${sayExpr(r.x, env)}`;
  if (r.kind === 'rp') return x.rpmode === 'template' ? '1 point when the answer equals the correct answer of this draw' : '';
  return '';
}
function scoringHtml() {
  const x = it(); const tabs = [['points', 'Points'], ['variables', 'Variables'], ['rules', 'Rules']];
  const mode = x.tmode === 'custom' ? `<div class="mode custom"><div class="txt"><b>The template processing is your own.</b> The editor shows and keeps it as it is; change it here in the formula bar.</div></div>` : `<div class="mode"><div class="txt"><b>Template processing made from the variables.</b> Each variable, condition, “shown only when” and correct-answer formula is one rule here; you can change the formulas in the formula bar.</div></div>`;
  let body;
  if (S.sheet === 'rules') {
    const rows = ruleRows(x); const sel = Math.min(S.row, rows.length - 1); const r = rows[sel];
    const editable = r && r.x;
    body = `${mode}<div class="fbar"><label class="namebox sel" for="finput">${r && r.no ? 'Rule ' + r.no : 'Rule'}</label><span class="fx" aria-hidden="true">fx</span><input class="finput" id="finput" data-k="finput" aria-label="Formula of the selected rule" aria-describedby="fhint" value="${h(r && r.kind !== 'group' ? rowFormula(r) : '')}" ${editable ? '' : 'readonly'}><span></span><div class="fhint" id="fhint">${editable ? 'Enter applies the formula. Esc goes back to the rules.' : 'Select a rule with a formula.'}</div></div>
    <div class="rulebar"><button class="btn" data-act="addrule" data-k="r-add">Add a rule…</button><button class="btn" data-act="delrule" data-k="r-del">Remove the rule</button><span class="muted">Delete removes the selected rule. Variables, conditions and “shown only when” are easier to make on the page.</span></div>
    <div class="sheet"><table class="tg" role="treegrid" aria-label="Rules" id="tg"><colgroup><col style="width:70px"><col><col style="width:40%"></colgroup><thead><tr role="row"><th role="columnheader">Rule</th><th role="columnheader">Formula</th><th role="columnheader">In words</th></tr></thead><tbody>${rows.map((r, i) => r.kind === 'group'
      ? `<tr role="row" class="grp" data-row="${i}" data-k="row${i}" tabindex="${i === sel ? 0 : -1}" aria-level="1" aria-selected="${i === sel}"><td role="gridcell" colspan="3"><b>${h(r.g)}</b></td></tr>`
      : `<tr role="row" data-row="${i}" data-k="row${i}" tabindex="${i === sel ? 0 : -1}" aria-level="${(r.depth || 0) + 2}" aria-selected="${i === sel}"><td role="gridcell" class="stepno">${r.no ?? ''}</td><td role="gridcell"><span class="fx-f" style="padding-left:${(r.depth || 0) * 18}px">${h(rowFormula(r))}</span></td><td role="gridcell" class="say">${h(rowWords(r))}</td></tr>`).join('')}</tbody></table></div>`;
  } else if (S.sheet === 'variables') {
    body = `${mode}<div class="sheet"><table class="t vt"><thead><tr><th scope="col">Variable</th><th scope="col">Kind</th><th scope="col">Its value</th><th scope="col">Default</th><th scope="col">In formulas (MathML)</th><th scope="col">In object parameters</th></tr></thead><tbody>${x.vars.map((v) => `<tr><th scope="row" class="mono">${h(v.id)}</th><td>${h(v.card || 'single')} ${h(v.bt)}</td><td>${h(varSays(x, v))}</td><td><input class="inp mono" aria-label="Default of ${h(v.id)}" data-k="vd-${h(v.id)}" data-var="${h(v.id)}" value="${h(v.def || '')}" placeholder="none (NULL)"></td><td><input type="checkbox" aria-label="${h(v.id)} in formulas (math-variable)" data-k="vm-${h(v.id)}" data-var="${h(v.id)}" ${v.math ? 'checked' : ''}></td><td><input type="checkbox" aria-label="${h(v.id)} in object parameters (param-variable)" data-k="vp-${h(v.id)}" data-var="${h(v.id)}" ${v.param ? 'checked' : ''}></td></tr>`).join('')}${x.showVar ? `<tr class="builtin"><th scope="row" class="mono">${h(x.showVar)}</th><td>multiple identifier</td><td>The list of what is shown in this draw (made by the editor): ${x.switches.map((s) => `${h(s.id)} when ${h(sayExpr(s.x, sayEnv(x)))}`).join('; ')}</td><td>—</td><td></td><td></td></tr>` : ''}</tbody></table>
    <p class="help">Default: the value when template processing does not set one, or when the conditions are not met in 100 tries. Without a default the value is NULL (ADR 0021). A test can change the default per item (Test › Item › Values, step 8).</p></div>`;
  } else {
    body = `${mode}<div class="sheet"><table class="t pts"><thead><tr><th scope="col">Question</th><th scope="col">Correct answer</th><th scope="col">How points are given</th></tr></thead><tbody>${x.qs.map((q) => `<tr><th scope="row">Question ${qNum(x, q.rid)}</th><td class="mono">${x.keys[q.rid] ? '= ' + h(printFormula(x.keys[q.rid])) : h(q.correct.join(', ') || '—')}</td><td>${x.rpmode === 'template' ? '1 point when right (standard)' : 'own rules'}</td></tr>`).join('')}</tbody></table></div>`;
  }
  return `<div class="book"><div class="sheetwrap" id="sheetwrap">${body}</div><div class="sheettabs" role="tablist" aria-label="Sheets">${tabs.map(([k, l]) => `<button role="tab" class="sheettab" data-act="sheet" data-v="${k}" data-k="sheettab-${k}" aria-selected="${S.sheet === k}" tabindex="${S.sheet === k ? 0 : -1}">${l}</button>`).join('')}<span class="grow"></span><span class="hint">${KEY('Ctrl+PageDown')} next sheet</span></div></div>`;
}
function applyFormula(src) {
  const x = it(); const rows = ruleRows(x); const r = rows[S.row];
  const body = src.replace(/^\s*(ELSE IF|IF|ONLY IF)\s+/i, '').replace(/^\s*(CORRECT\([\w.]+\)|DEFAULT\([\w.]+\)|[\w.]+)\s*:=\s*/, '');
  let n; try { n = strip(parseFormula(body)); } catch (e) { $('#fhint').innerHTML = `<span class="err">${h(e.message)}</span>`; $('#finput').setAttribute('aria-invalid', 'true'); say(e.message); return; }
  const { t, errs } = typeOf(x, n);
  if (errs.length) { $('#fhint').innerHTML = `<span class="err">${h(errs[0].msg)}</span>`; $('#finput').setAttribute('aria-invalid', 'true'); say(errs[0].msg); return; }
  change(() => {
    if (x.tmode === 'custom') { r.node.x = n; return; }
    if (r.kind === 'tset') { const v = varOf(r.node.id); v.x = n; if (t && t.b && t.b !== 'any' && t.b !== 'num') v.bt = t.b; }
    else if (r.kind === 'cons') x.cons[x.cons.findIndex((c) => printFormula(c.x) === printFormula(r.x))].x = n;
    else if (r.kind === 'corr') x.keys[r.node.id] = n;
    else if (r.kind === 'tdef') x.defs[r.node.id] = n;
    else if (r.kind === 'if') { const s = x.switches.find((s) => s.id === r.node.rules[0].x.k[1].text); if (s) s.x = n; }
  });
  render('row' + S.row); say(`Rule ${r.no} changed: ${rowWords(ruleRows(it())[S.row])}.`);
}

// ---------------------------------------------------------------------------------------------------------------
// Try it on a draw
function startTry() { const x = it(); const di = S.showAs ?? 0; const d = draw(x, draws()[di].seed); S.tri = { di, resp: {}, out: null, session: QtiRp.createItemSession(QtiRp.parseXml(writeItem(x)).root, { templateValues: d.values, correctResponses: d.correct, defaults: d.defaults, maxAttempts: 1 }) }; }
function tryHtml() {
  const x = it(); const T = S.tri; const d = draw(x, draws()[T.di].seed); const closed = T.session.state === 'closed';
  const parts = x.body.map((b) => {
    if (b.t === 'tb') return shownIn(d, b.tid, b.v, b.sh) ? `<p>${candParts(b.parts, d, closed)}</p>` : '';
    if (b.t === 'p') return `<p>${candParts(b.parts, d, closed)}</p>`;
    const q = x.qs.find((q) => q.rid === b.rid);
    return `<fieldset class="cq"><legend>${candParts(q.prompt, d)}</legend>${q.opts.filter((o) => !o.tid || shownIn(d, o.tid, o.id, o.sh)).map((o) => `<label class="copt"><input type="radio" name="t-${q.rid}" value="${h(o.id)}" data-k="t-${q.rid}-${o.id}" ${T.resp[q.rid] === o.id ? 'checked' : ''} ${closed ? 'disabled' : ''}>${candParts(o.parts, d)}</label>`).join('')}</fieldset>`;
  });
  return `<div class="desk"><div class="paper cand" role="region" aria-label="Try it: draw ${T.di + 1} as a student sees it">${parts.join('\n')}<p class="cbtns"><button class="btn primary" data-act="trysubmit" data-k="t-submit" ${closed ? 'aria-disabled="true" title="Already submitted. Start again or take the next draw."' : ''}>Submit answer</button>${closed ? ' <span class="muted">Submitted. Start again or take the next draw.</span>' : ''}</p></div></div>`;
}
function candParts(parts, d, closed) { return parts.map((p) => (p.s !== undefined ? h(p.s) : p.pv ? printHtml(p.pv, d) : `<input class="inp cin" data-k="t-${p.te}" data-rid="${p.te}" aria-label="Answer" value="${h(S.tri.resp[p.te] ?? '')}" ${closed ? 'disabled' : ''}>`)).join(''); }
function resultHtml() {
  const x = it(); const T = S.tri; const d = draw(x, draws()[T.di].seed);
  return `<div class="ptitle"><b>Result</b><span class="muted">Draw ${T.di + 1}, ${h(drawLine(d))}</span></div><div class="try"><div class="result"><table>${x.qs.map((q) => `<tr><th scope="row">Correct answer${x.qs.length > 1 ? ' ' + qNum(x, q.rid) : ''}</th><td>${h(fmtVal(d.correct[q.rid] ?? (q.correct.length ? QtiRp.single(q.bt, q.correct[0]) : null)))}</td></tr>`).join('')}<tr class="big"><th scope="row">SCORE</th><td>${T.out ? h(fmtVal(T.out.SCORE)) : '—'}</td></tr></table></div>
  <p><button class="btn" data-act="trynext" data-k="t-next">${ico('next')}Next draw</button> <button class="btn" data-act="tryagain" data-k="t-again">Start again</button></p><p class="help">The values stay the same for every attempt of this student (ADR 0033); a new draw is a new student.</p></div>`;
}
function trySubmit() {
  const x = it(); const T = S.tri; if (T.session.state === 'closed') { say('Already submitted. Start again or take the next draw.'); return; }
  const vals = {};
  for (const q of x.qs) { const v = T.resp[q.rid]; vals[q.rid] = v === undefined || v === '' ? null : QtiRp.single(q.bt, q.bt === 'integer' || q.bt === 'float' ? +v : v); }
  const r = T.session.submit(vals); T.out = r.outcomes; render('t-submit'); say(`Submitted. Score ${fmtVal(r.outcomes.SCORE)}.`);
}

// ---------------------------------------------------------------------------------------------------------------
// dialogs
let dlgBack = null;
function showDialog(html, back, focusK) { dlgBack = back; const s = document.createElement('div'); s.className = 'scrim'; s.id = 'scrim'; s.innerHTML = html; document.body.appendChild(s); s.addEventListener('keydown', radioArrows); $('#app').setAttribute('inert', ''); (focusK ? $(`[data-k="${focusK}"]`, s) : s.querySelector('input:checked, input, button')).focus(); }
/** Arrow keys in a radio group, the same in every engine: they wrap (WebKit stops at the ends). */
function radioArrows(e) { const t = e.target; if (t.tagName !== 'INPUT' || t.type !== 'radio' || !/^Arrow/.test(e.key)) return; e.preventDefault(); const g = [...document.querySelectorAll(`#scrim input[type="radio"][name="${t.name}"]:not(:disabled)`)]; const n = g[(g.indexOf(t) + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1) + g.length) % g.length]; n.focus(); if (!n.checked) { n.checked = true; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); } }
function closeDialog(focus) { const s = $('#scrim'); if (s) s.remove(); $('#app').removeAttribute('inert'); const k = focus || dlgBack; const el = k && $(`[data-k="${k}"]`); if (el) { el.focus(); if (el.isContentEditable) restoreCaret(el); } else focusSel(); }
const nextName = (x) => { for (const c of 'abcdefghkmnpqrstuvwxyz') if (!allIds(x).includes(c)) return c; return 'v' + (x.vars.length + 1); };

/** Insert › Value of a variable (Alt+Shift+F, Word's Insert Merge Field): pick a variable or make one, in plain terms. */
function insertValueDialog() {
  const x = it(); const ae = document.activeElement;
  if (!ae || !ae.isContentEditable || !ae.dataset.bi) { const c = ctxOf(); if (c.b && (c.b.t === 'p' || c.b.t === 'tb')) { const ed = $(`[data-k="bt-${c.i}"]`); ed.focus(); caretEnd(ed); return insertValueDialog(); } say('Put the cursor in the text first (Enter on a paragraph).'); return; }
  // mark the caret in the model, so the value lands exactly there
  const sel = getSelection(); const m = document.createElement('span'); m.dataset.mark = '1';
  if (sel.rangeCount && ae.contains(sel.anchorNode)) { const r = sel.getRangeAt(0); r.collapse(false); r.insertNode(m); } else ae.appendChild(m);
  const bi = +ae.dataset.bi; syncParts(ae);
  S.ivCtx = { bi };
  const L = S.last;
  showDialog(`<div class="dlg wide" role="dialog" aria-modal="true" aria-labelledby="iv-t" aria-describedby="iv-note"><h2 id="iv-t">Insert the value of a variable</h2><div class="dlgbody">
    <fieldset class="dfs"><legend>Which value?</legend><label class="chk"><input type="radio" name="iv-which" value="" data-k="iv-new" checked>A new variable</label>${x.vars.map((v) => `<label class="chk"><input type="radio" name="iv-which" value="${h(v.id)}" data-k="iv-v-${h(v.id)}"><span class="mono">${h(v.id)}</span>&nbsp;— ${h(varSays(x, v))}</label>`).join('')}</fieldset>
    <fieldset class="dfs" id="iv-newf"><legend>The new variable</legend>
      <div class="field"><label for="iv-name">Name</label><input class="inp mono" id="iv-name" data-k="iv-name" value="${nextName(x)}" aria-describedby="iv-name-h"><span class="help" id="iv-name-h">A short name, used in formulas: a, b, price.</span></div>
      <div role="radiogroup" aria-label="Its value is">
        <label class="sit"><input type="radio" name="iv-kind" value="int" data-k="iv-k-int" ${L.kind === 'int' ? 'checked' : ''}>A whole number from <input class="num" type="number" data-k="iv-int-lo" aria-label="From" value="${L.lo}"> to <input class="num" type="number" data-k="iv-int-hi" aria-label="To" value="${L.hi}"> in steps of <input class="num" type="number" min="1" data-k="iv-int-step" aria-label="Steps of" value="${L.step}"></label>
        <label class="sit"><input type="radio" name="iv-kind" value="dec" data-k="iv-k-dec" ${L.kind === 'dec' ? 'checked' : ''}>A number from <input class="num" type="number" data-k="iv-dec-lo" aria-label="From" value="${L.lo}"> to <input class="num" type="number" data-k="iv-dec-hi" aria-label="To" value="${L.hi}">, rounded to <input class="num" type="number" min="0" max="10" data-k="iv-dec-n" aria-label="Decimals" value="${L.dec}"> decimals</label>
        <label class="sit"><input type="radio" name="iv-kind" value="pick" data-k="iv-k-pick" ${L.kind === 'pick' ? 'checked' : ''}>One of these words: <input class="inp wide" data-k="iv-pick" aria-label="Words, separated by commas" value="${h(L.words || 'red, green, blue')}"></label>
        <label class="sit"><input type="radio" name="iv-kind" value="calc" data-k="iv-k-calc" ${L.kind === 'calc' ? 'checked' : ''}>Worked out: <input class="inp wide mono" data-k="iv-calc" aria-label="Formula" value="${h(L.f || '')}" placeholder="for example a * b"></label>
      </div></fieldset>
    <div class="field"><label for="iv-show">Show it with</label><input class="num" type="number" min="0" max="10" id="iv-show" data-k="iv-show" placeholder="as is" value="${L.kind === 'dec' ? L.dec : ''}"> <span>decimals</span></div>
    <p class="help" id="iv-note" role="status"></p></div>
    <div class="dlgbtns"><button class="btn primary" data-act="iv-ok" data-k="iv-ok">Insert</button><button class="btn" data-act="iv-cancel" data-k="iv-cancel">Cancel</button></div></div>`, null, 'iv-new');
  const upd = (e) => { const isNew = !$('input[name="iv-which"]:checked').value; document.querySelectorAll('#iv-newf input').forEach((el) => { el.disabled = !isNew; }); if (e && e.target.name === 'iv-kind') $('#iv-show').value = e.target.value === 'dec' ? $('[data-k="iv-dec-n"]').value : ''; };
  $('#scrim').addEventListener('change', upd);
  $('#scrim').addEventListener('input', (e) => { const m = /^iv-(int|dec|pick|calc)/.exec(e.target.dataset.k || ''); if (m) { $(`[data-k="iv-k-${m[1]}"]`).checked = true; if (m[1] === 'dec' && e.target.dataset.k === 'iv-dec-n') $('#iv-show').value = e.target.value; } });
  $('#scrim').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); $('[data-k="iv-ok"]').click(); } });
  upd();
}
function syncParts(ed) {
  const x = it(); const bi = +ed.dataset.bi; const b = x.body[bi]; const old = b.parts; const parts = [];
  const walk = (node) => { for (const n of node.childNodes) { if (n.nodeType === 3) { if (n.textContent) { const last = parts[parts.length - 1]; if (last && last.s !== undefined) last.s += n.textContent; else parts.push({ s: n.textContent }); } } else if (n.dataset && n.dataset.mark) parts.push({ mark: true }); else if (n.dataset && n.dataset.pvi !== undefined) parts.push(clone(old[+n.dataset.pvi])); else if (n.nodeType === 1) walk(n); } };
  walk(ed);
  b.parts = parts.map((p) => (p.s !== undefined ? { s: p.s.replace(/ /g, ' ') } : p));
}
function ivCancel() { const x = it(); const b = x.body[S.ivCtx.bi]; const i = b.parts.findIndex((p) => p.mark); if (i >= 0) b.parts.splice(i, 1); closeDialog('xx'); render('bt-' + S.ivCtx.bi); placeCaretAt(S.ivCtx.bi, i); }
function ivOk() {
  const x = it(); const which = $('input[name="iv-which"]:checked').value; const note = $('#iv-note');
  let v = null; let made = null;
  if (!which) {
    const id = $('#iv-name').value.trim();
    if (!/^[A-Za-z_][\w.-]*$/.test(id) || /[.-]$/.test(id)) { note.textContent = 'A name starts with a letter and has only letters, digits and _.'; $('#iv-name').setAttribute('aria-invalid', 'true'); $('#iv-name').focus(); return; }
    if (allIds(x).includes(id)) { note.textContent = `The name ${id} is already used in this item (DECL-01). Choose another.`; $('#iv-name').setAttribute('aria-invalid', 'true'); $('#iv-name').focus(); return; }
    const kind = $('input[name="iv-kind"]:checked').value; const g = (k) => $(`[data-k="iv-${k}"]`).value.trim();
    const o = kind === 'int' ? { lo: g('int-lo'), hi: g('int-hi'), step: g('int-step') || 1 } : kind === 'dec' ? { lo: g('dec-lo'), hi: g('dec-hi'), dec: g('dec-n') } : kind === 'pick' ? { words: g('pick') } : { f: g('calc') };
    if ((kind === 'int' || kind === 'dec') && !(+o.lo <= +o.hi)) { note.textContent = '“From” must be at most “to”.'; return; }
    let n; try { n = F(KINDS.find((k) => k.k === kind).make(o)); } catch (e) { note.textContent = e.message; $(`[data-k="iv-calc"]`).setAttribute('aria-invalid', 'true'); $(`[data-k="iv-calc"]`).focus(); return; }
    const { t, errs } = typeOf(x, n);
    if (errs.length) { note.textContent = errs[0].msg; return; }
    made = { id, bt: kind === 'int' ? 'integer' : kind === 'dec' ? 'float' : kind === 'pick' ? 'string' : t && t.b && !['any', 'num'].includes(t.b) ? t.b : 'float', card: 'single', x: n, math: false, param: false, def: '' };
    S.last = { ...S.last, kind, ...o };
  }
  const dec = $('#iv-show').value.trim();
  const bi = S.ivCtx.bi;
  closeDialog('xx');
  change(() => {
    if (made) addVar(x, made);
    v = made || varOf(which);
    const b = x.body[bi]; const i = b.parts.findIndex((p) => p.mark);
    const pv = { identifier: v.id }; if (dec !== '' && (v.bt === 'integer' || v.bt === 'float')) pv.format = `%.${+dec}f`;
    b.parts.splice(i, 1, { pv });
    S.caretAfter = { bi, i };
  });
  S.sel = 'b' + bi; render('bt-' + bi); placeCaretAt(bi, S.caretAfter.i + 1);
  say(`${made ? `New variable ${v.id}: ${varSays(x, v)}. ` : ''}Value of ${v.id} inserted. Keep typing; the Draws table shows five values.`);
}
function placeCaretAt(bi, partIndex) {
  const ed = $(`[data-k="bt-${bi}"]`); if (!ed) return; ed.focus();
  const nodes = [...ed.childNodes]; const r = document.createRange();
  // after the node that renders part partIndex - 1
  let count = 0; let after = null;
  for (const n of nodes) { if (count === partIndex) break; after = n; count++; }
  if (after) r.setStartAfter(after); else r.setStart(ed, 0);
  r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
}
function restoreCaret(el) { caretEnd(el); }

/** Add a condition on the values (qti-template-constraint), or a "shown only when" condition. */
function condDialog(mode) {
  const x = it(); const ints = x.vars.filter((v) => v.bt === 'integer' || v.bt === 'float');
  const ae = document.activeElement; const back = ae && ae.dataset && ae.dataset.k && !ae.closest('.menubar') ? ae.dataset.k : mode === 'cons' ? 'tb-cons' : 'p-showother';
  const sugg = [];
  for (let i = 0; i < ints.length; i++) for (let j = i + 1; j < ints.length; j++) sugg.push([`${ints[i].id} and ${ints[j].id} are different`, `NOT(${ints[i].id} = ${ints[j].id})`]);
  for (let i = 0; i < ints.length; i++) for (let j = i + 1; j < ints.length; j++) sugg.push([`${ints[i].id} + ${ints[j].id} is less than 20`, `${ints[i].id} + ${ints[j].id} < 20`]);
  for (const v of ints.filter((v) => v.bt === 'integer')) sugg.push([`${v.id} is even`, `MOD(${v.id}, 2) = 0`]);
  showDialog(`<div class="dlg wide" role="dialog" aria-modal="true" aria-labelledby="cd-t" aria-describedby="cd-note"><h2 id="cd-t">${mode === 'cons' ? 'Add a condition on the values' : 'Show this answer only when…'}</h2><div class="dlgbody">
    <fieldset class="dfs"><legend>${mode === 'cons' ? 'Only use draws where' : 'Only when'}</legend>${sugg.map(([l, f], i) => `<label class="chk"><input type="radio" name="cd" value="${i}" data-k="cd-${i}" ${i === 0 ? 'checked' : ''}>${h(l)}</label>`).join('')}
    <label class="sit"><input type="radio" name="cd" value="own" data-k="cd-own" ${sugg.length ? '' : 'checked'}>Another condition: <input class="inp wide mono" data-k="cd-f" aria-label="Condition as a formula" placeholder="for example a * b > 10"></label></fieldset>
    <p class="help" id="cd-note" role="status">${mode === 'cons' ? 'A draw that does not meet it is drawn again, at most 100 times; after that the default values are used (ADR 0014).' : ''}</p></div>
    <div class="dlgbtns"><button class="btn primary" data-act="cd-ok" data-k="cd-ok">Add</button><button class="btn" data-act="dlgclose" data-k="cd-cancel">Cancel</button></div></div>`, back, sugg.length ? 'cd-0' : 'cd-f');
  $('#scrim').addEventListener('input', (e) => { if (e.target.dataset.k === 'cd-f') $('[data-k="cd-own"]').checked = true; });
  $('#scrim').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); $('[data-k="cd-ok"]').click(); } });
  S.cdCtx = { mode, sugg, sel: S.sel, back };
}
function cdOk() {
  const x = it(); const { mode, sugg } = S.cdCtx; const v = $('input[name="cd"]:checked').value;
  const src = v === 'own' ? $('[data-k="cd-f"]').value : sugg[+v][1];
  let n; try { n = F(src); } catch (e) { $('#cd-note').textContent = e.message; $('[data-k="cd-f"]').setAttribute('aria-invalid', 'true'); $('[data-k="cd-f"]').focus(); return; }
  const { t, errs } = typeOf(x, n);
  if (errs.length || (t && t.b !== 'boolean' && t.b !== 'any')) { $('#cd-note').textContent = (errs[0] && errs[0].msg) || 'A condition must be true or false, for example a < b.'; $('[data-k="cd-f"]').focus(); return; }
  closeDialog(null);
  if (mode === 'cons') {
    change(() => addCons(x, n));
    render(S.cdCtx.back); const fails = draws().filter((d) => draw(it(), d.seed).failed).length;
    say(`Condition added: only draws where ${sayExpr(n, sayEnv(x))}.${fails ? ` ${fails} draw(s) did not meet it in 100 tries: defaults used.` : ' All five draws meet it.'}`);
  } else {
    const c = ctxOf(S.cdCtx.sel);
    change(() => { const g = c.o || c.b; g.tid = showWhen(x, c.o ? c.o.id : c.b.v, n); g.sh = 'show'; });
    render(S.cdCtx.back); say(`${c.o ? `Answer “${plainText(c.o.parts)}”` : 'This text'} is now shown only when ${sayExpr(n, sayEnv(x))}.`);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// menus
const MENUS = () => { const c = ctxOf(); return [
  ['File', [['Save (shows the QTI)', 'xml', 'Ctrl+S']]],
  ['Edit', [['Undo', 'undo', 'Ctrl+Z'], ['Redo', 'redo', 'Ctrl+Y']]],
  ['View', [['Page', 'v-page'], ['Scoring', 'v-scoring'], ['QTI (read-only)', 'xml'], ['Try it', 'v-try', 'Ctrl+F2'], ['Draws', 'pane-draws'], ['Problems', 'pane-problems'], [S.qn ? 'Hide QTI names' : 'Show QTI names', 'qn']]],
  ['Insert', [['Value of a variable…', 'insval', 'Alt+Shift+F'], ['Condition on the values…', 'addcons'], ['Text shown only when…', 'instb', '', it().vars.some((v) => v.bt === 'integer') ? '' : 'Make a whole-number variable first.'], ['Words shown only when… (inside a sentence)', 'none', '', 'Works as “Text shown only when…”, on selected words (qti-template-inline). Not in this prototype.'], ['Value in a formula (MathML)…', 'none', '', 'Variables › In formulas (math-variable) puts values in a formula; the formula editor is step 2.'], ['Template value in a PCI…', 'none', '', 'Set in the properties of the PCI (step 3c).']]],
]; };
function menubarHtml() { return MENUS().map(([t], i) => `<li role="none"><button class="mtop" role="menuitem" aria-haspopup="menu" aria-expanded="${S.menu === i}" data-act="menu" data-v="${i}" data-k="menu-${i}" tabindex="${i === 0 ? 0 : -1}">${t}</button>${S.menu === i ? `<ul class="menu" role="menu" aria-label="${t}">${MENUS()[i][1].map(([l, a, k, off], j) => `<li role="none"><button class="mi" role="menuitem" data-act="mi" data-v="${a}" data-k="mi-${i}-${j}" tabindex="-1" ${off ? `aria-disabled="true" title="${h(off)}"` : ''}>${h(l)}${off ? `<span class="sr">. ${h(off)}</span>` : ''}${k ? `<span class="k">${h(KEY(k))}</span>` : ''}</button></li>`).join('')}</ul>` : ''}</li>`).join(''); }

/** Rules › Add a rule…: every template rule (info§6.50). A rule the standard form does not have makes the rules the author's own. */
const RKINDS = [['tset', 'Give a variable a value', 'qti-set-template-value'], ['corr', 'Set the correct answer of a question', 'qti-set-correct-response'], ['tdef', 'Set the starting value of an answer or an outcome', 'qti-set-default-value'], ['cons', 'Only use draws where…', 'qti-template-constraint'], ['tcond', 'If … then give a variable a value', 'qti-template-condition'], ['texit', 'Stop here', 'qti-exit-template']];
function ruleDialog() {
  const x = it();
  const targets = { tset: x.vars.map((v) => v.id), tcond: x.vars.map((v) => v.id), corr: x.qs.map((q) => q.rid), tdef: [...x.qs.map((q) => q.rid), ...x.outs.map((o) => o.a.identifier)], cons: [], texit: [] };
  showDialog(`<div class="dlg wide" role="dialog" aria-modal="true" aria-labelledby="rd-t" aria-describedby="rd-note"><h2 id="rd-t">Add a rule</h2><div class="dlgbody">
    <fieldset class="dfs"><legend>What should the rule do?</legend>${RKINDS.map(([k, l, q], i) => `<label class="chk"><input type="radio" name="rd-kind" value="${k}" data-k="rd-k-${k}" ${i === 0 ? 'checked' : ''}>${l}<span class="qn">&nbsp;${q}</span></label>`).join('')}</fieldset>
    <div class="field"><label for="rd-target">Which one</label><select class="sel" id="rd-target" data-k="rd-target"></select></div>
    <div class="field"><label for="rd-cond">If</label><input class="inp mono" id="rd-cond" data-k="rd-cond" placeholder="for example a > b"></div>
    <div class="field"><label for="rd-f" id="rd-fl">Formula</label><input class="inp mono" id="rd-f" data-k="rd-f" placeholder="for example a * b"></div>
    <p class="help" id="rd-note" role="status"></p></div>
    <div class="dlgbtns"><button class="btn primary" data-act="rd-ok" data-k="rd-ok">Add</button><button class="btn" data-act="dlgclose" data-k="rd-cancel">Cancel</button></div></div>`, 'r-add', 'rd-k-tset');
  const upd = (e) => { if (e && e.target.name !== 'rd-kind') return; const k = $('input[name="rd-kind"]:checked').value; const ts = targets[k]; $('#rd-target').innerHTML = ts.map((t) => `<option>${h(t)}</option>`).join(''); $('#rd-target').disabled = !ts.length; $('#rd-cond').disabled = k !== 'tcond'; $('#rd-f').disabled = k === 'texit'; $('#rd-fl').textContent = k === 'cons' ? 'Condition' : 'Formula';
    $('#rd-note').textContent = k === 'tcond' || k === 'texit' ? (x.tmode === 'custom' ? '' : 'The editor does not make this rule from the page. After adding it the rules are your own: the editor keeps them exactly as written.') : k !== 'cons' && !ts.length ? 'There is nothing to set yet.' : ''; };
  $('#scrim').addEventListener('change', upd); upd();
  $('#scrim').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'radio') { e.preventDefault(); $('[data-k="rd-ok"]').click(); } });
}
function rdOk() {
  const x = it(); const k = $('input[name="rd-kind"]:checked').value; const id = $('#rd-target').value; const note = $('#rd-note');
  const parse = (sel, bool) => { const el = $(sel); let n; try { n = F(el.value); } catch (e) { note.textContent = e.message; el.setAttribute('aria-invalid', 'true'); el.focus(); return null; } const { t, errs } = typeOf(x, n); if (errs.length || (bool && t && t.b !== 'boolean' && t.b !== 'any')) { note.textContent = errs.length ? errs[0].msg : 'A condition must be true or false, for example a < b.'; el.setAttribute('aria-invalid', 'true'); el.focus(); return null; } return n; };
  if (k !== 'cons' && k !== 'texit' && !id) { note.textContent = 'There is nothing to set yet.'; return; }
  const cond = k === 'tcond' ? parse('#rd-cond', true) : null; if (k === 'tcond' && !cond) return;
  const f0 = k === 'texit' ? null : parse('#rd-f', k === 'cons'); if (k !== 'texit' && !f0) return;
  let f = f0; if (id && f && k !== 'cons') { const ft = fitTarget(x, id, f); if (ft.err) { note.textContent = ft.err; $('#rd-f').setAttribute('aria-invalid', 'true'); $('#rd-f').focus(); return; } f = ft.n; }
  const sel = ruleRows(x)[S.row]; const was = x.tmode; let made = null;
  closeDialog('xx');
  change(() => {
    if (x.tmode !== 'custom' && k === 'tset') { varOf(id).x = f; return; }
    if (x.tmode !== 'custom' && k === 'corr') { setKey(x, id, f); x.qs.find((q) => q.rid === id).correct = []; return; }
    if (x.tmode !== 'custom' && k === 'tdef') { x.defs[id] = f; return; }
    if (x.tmode !== 'custom' && k === 'cons') { addCons(x, f); return; }
    toCustom(x);
    const rule = k === 'tcond' ? { t: 'tcond', br: [{ t: 'if', x: cond, rules: [{ t: 'tset', id, x: f }] }] } : k === 'texit' ? { t: 'texit' } : k === 'cons' ? { t: 'cons', x: f } : { t: k, id, x: f };
    made = rule; if (was === 'custom' && sel && sel.path) x.trules.splice(sel.path[0] + 1, 0, rule); else pushRule(x, rule);
    if (k === 'corr') x.qs.find((q) => q.rid === id).correct = [];
  });
  const rows = ruleRows(it()); const last = (a, fn) => { for (let i = a.length - 1; i >= 0; i--) if (fn(a[i])) return i; return -1; };
  const at = made ? rows.findIndex((r) => r.node === made || (made.br && r.node === made.br[0])) : last(rows, (r) => r.kind === k && (k === 'cons' || r.node.id === id));
  S.row = at >= 0 ? at : rows.length - 2; render('row' + S.row);
  say(`Rule ${rows[S.row].no ?? ''} added: ${rowWords(rows[S.row]) || rowFormula(rows[S.row])}.${was !== 'custom' && it().tmode === 'custom' ? ' The rules are now your own.' : ''}`);
}
function delRule() {
  const x = it(); const r = ruleRows(x)[S.row];
  if (!r || !r.path) { say('Select a rule first.'); return; }
  if (x.tmode !== 'custom' && (r.kind === 'if' || (r.kind === 'tset' && r.path.length > 1))) { say('This rule belongs to something that is shown only sometimes. Change it on the page: Properties › When is it shown?'); return; }
  if (x.tmode !== 'custom' && r.kind === 'tset' && x.body.some((b) => (b.parts || []).some((p) => p.pv && p.pv.identifier === r.node.id))) { say(`The value of ${r.node.id} is used in the text. Remove it from the text first.`); return; }
  if (x.tmode === 'custom' && !(r.path.length === 1 || (r.kind === 'if' && r.path.length === 2))) { say('Remove the whole “If” (select its first line), or change the formula.'); return; }
  const words = rowWords(r) || rowFormula(r);
  change(() => {
    if (x.tmode === 'custom') { x.trules.splice(r.path[0], 1); return; }
    if (r.kind === 'tset') { x.vars = x.vars.filter((v) => v.id !== r.node.id); }
    else if (r.kind === 'cons') x.cons.splice(x.cons.findIndex((c) => c.x === r.x), 1);
    else if (r.kind === 'corr') setKey(x, r.node.id, null);
    else if (r.kind === 'tdef') delete x.defs[r.node.id];
  });
  S.row = Math.min(S.row, ruleRows(it()).length - 1); render('row' + S.row); say(`Removed: ${words}. Undo brings it back.`);
}

/** Insert › Text shown only when… (qti-template-block) after the selected block. */
function insertTb() {
  const x = it(); const ch = conditionChoices(x).filter((w) => !w.n); if (!ch.length) { say('Make a whole-number variable first.'); return; }
  const c = ctxOf(); let at;
  change(() => { let n = 1; const taken = [...allIds(x), ...x.body.map((b) => b.v), ...x.qs.flatMap((q) => (q.opts || []).map((o) => o.id))]; while (taken.includes('TEXT_' + n)) n++; at = (c.i ?? x.body.length - 1) + 1; x.body.splice(at, 0, { t: 'tb', tid: showWhen(x, 'TEXT_' + n, ch[0].x), v: 'TEXT_' + n, sh: 'show', parts: [] }); });
  S.sel = 'b' + at; render('bt-' + at); say(`Text shown only when ${ch[0].label} inserted. Type the text; Properties changes the condition.`);
}

// ---------------------------------------------------------------------------------------------------------------
// render
function toolbarHtml() {
  const ds = draws();
  return `<button class="tbtn" data-act="undo" data-k="tb-undo" aria-label="Undo" title="Undo (${KEY('Ctrl+Z')})">${ico('undo')}</button><button class="tbtn" data-act="redo" data-k="tb-redo" aria-label="Redo" title="Redo (${KEY('Ctrl+Y')})">${ico('redo')}</button><span class="tb-sep"></span>
  <button class="tbtn" data-act="insval" data-k="tb-insval" title="Insert the value of a variable (${KEY('Alt+Shift+F')})">${ico('field')}Insert value</button><button class="tbtn" data-act="addcons" data-k="tb-cons">${ico('cond')}Condition</button><span class="tb-sep"></span>
  <label class="tb-lbl" for="showas">Show</label><select class="sel" id="showas" data-k="showas" ${S.view !== 'page' ? 'disabled' : ''}><option value="">Names (author)</option>${ds.map((d, i) => `<option value="${i}" ${S.showAs === i ? 'selected' : ''}>Draw ${i + 1} (seed ${d.seed})</option>`).join('')}</select>
  <button class="tbtn" data-act="prevd" data-k="tb-prev" aria-label="Previous draw" title="Previous draw">${ico('prev')}</button><button class="tbtn" data-act="nextd" data-k="tb-next" aria-label="Next draw" title="Next draw">${ico('next')}</button><button class="tbtn" data-act="redraw" data-k="tb-redraw">${ico('dice')}Draw again</button>
  <span class="grow"></span><button class="tbtn" data-act="v-try" data-k="tb-try" aria-pressed="${S.view === 'try'}" title="Try it (${KEY('Ctrl+F2')})">${ico('play')}Try it</button>`;
}
function render(focusK) {
  const ae = document.activeElement; const keep = focusK || (ae && ae.dataset && ae.dataset.k);
  const x = it();
  $('#wtitle').textContent = `${x.file} — QTI Editor`;
  $('#menubar').innerHTML = menubarHtml(); $('#toolbar').innerHTML = toolbarHtml();
  $('#doctabs').innerHTML = S.docs.map((d, i) => `<button role="tab" class="doctab" aria-selected="${i === S.cur}" tabindex="${i === S.cur ? 0 : -1}" data-act="doc" data-v="${i}" data-k="doc-${i}">${h(d.file)}</button>`).join('');
  const ps = problems();
  const main = S.view === 'page' ? pageHtml() : S.view === 'scoring' ? scoringHtml() : S.view === 'xml' ? `<div class="desk xmlv"><pre class="xml" tabindex="0" data-k="xmlpre" aria-label="QTI of this item, read-only">${h(writeItem(x))}</pre></div>` : tryHtml();
  const pane = S.view === 'page' && S.paneOpen ? `<section class="pane" aria-label="Values overview"><div class="panetabs"><div class="tabl" role="tablist" aria-label="Overview">${[['draws', 'Draws'], ['problems', `Problems (${ps.length})`]].map(([k, l]) => `<button role="tab" class="sheettab" id="tab-${k}" data-act="pane" data-v="${k}" data-k="tab-${k}" aria-selected="${S.pane === k}" aria-controls="panebody" tabindex="${S.pane === k ? 0 : -1}">${l}</button>`).join('')}</div><span class="grow"></span><button class="tbtn" data-act="closepane" data-k="pane-x" aria-label="Close the overview">×</button></div><div class="panebody" id="panebody" role="tabpanel" aria-labelledby="tab-${S.pane}">${S.pane === 'draws' ? drawsHtml() : problemsHtml()}</div></section>` : '';
  $('#docbody').innerHTML = `<div class="mainarea">${main}</div>${pane}`;
  $('#side').innerHTML = `<div class="sidehead" id="sidehead">${S.view === 'try' ? 'Result' : 'Properties'}</div><div class="sidebody${S.qn ? ' show-qn' : ''}">${S.view === 'try' ? resultHtml() : propsHtml()}</div>`;
  $('#status').innerHTML = `<button data-act="pane-draws" data-k="st-draws">${ico('grid')}Variables: ${x.vars.length}</button><button data-act="pane-problems" data-k="st-prob">${ico(ps.length ? 'warn' : 'ok')}${ps.length ? `${ps.length} problem${ps.length > 1 ? 's' : ''}` : 'No problems'}</button><span class="modepill">${x.tmode === 'custom' ? 'Template processing: own rules' : x.vars.length ? 'Template processing: from the variables' : 'No variables'}</span><span class="grow" id="smsg"></span><span class="views">${[['page', 'Page'], ['scoring', 'Scoring'], ['xml', 'QTI'], ['try', 'Try it']].map(([k, l]) => `<button data-act="v-${k}" data-k="view-${k}" aria-pressed="${S.view === k}">${l}</button>`).join('')}</span>`;
  const el = keep && $(`[data-k="${CSS.escape(keep)}"]`);
  if (el) { el.focus(); if (el.isContentEditable) caretEnd(el); }
  if (!$('#scrim') && (!el || document.activeElement !== el)) focusSel();
}
function caretEnd(el) { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
function focusSel() { const k = S.view === 'page' ? S.sel : S.view === 'scoring' ? ($('#tg') ? 'row' + S.row : 'sheettab-' + S.sheet) : S.view === 'xml' ? 'xmlpre' : 't-submit'; const el = k && $(`[data-k="${CSS.escape(k)}"]`); if (el) el.focus(); else ($('#paper [tabindex="0"]') || $('[data-k="tb-insval"]')).focus(); }
function select(k) { S.sel = k; render(k); }
function setView(v) { if (v === 'try') startTry(); S.view = v; render(); focusSel(); if (v === 'try') say(`Try it with draw ${S.tri.di + 1}: ${drawLine(draw(it(), draws()[S.tri.di].seed))}. Escape goes back.`); }
function announceShow() { if (S.showAs === null) { say('Page shows the variable names again.'); return; } const d = curDraw(); say(`Page now shows draw ${S.showAs + 1}: ${drawLine(d)}.`); }

// ---------------------------------------------------------------------------------------------------------------
// events
function act(a, v, el) {
  const x = it();
  if (el && el.getAttribute('aria-disabled') === 'true') { say(el.title || 'Not available here.'); return; }
  switch (a) {
    case 'doc': S.cur = +v; S.sel = stops()[0]; S.showAs = null; S.row = 0; if (S.view === 'try') startTry(); render('doc-' + v); break;
    case 'menu': S.menu = S.menu === +v ? null : +v; render(S.menu === null ? 'menu-' + v : `mi-${v}-0`); break;
    case 'mi': S.menu = null; render(); act(v); break;
    case 'insval': insertValueDialog(); break;
    case 'iv-ok': ivOk(); break;
    case 'iv-cancel': ivCancel(); break;
    case 'addcons': condDialog('cons'); break;
    case 'showwhen': condDialog('show'); break;
    case 'cd-ok': cdOk(); break;
    case 'instb': insertTb(); break;
    case 'addrule': ruleDialog(); break;
    case 'rd-ok': rdOk(); break;
    case 'delrule': delRule(); break;
    case 'dlgclose': closeDialog(); break;
    case 'undo': if (restore(S.undo, S.redo)) say('Undone.'); break;
    case 'redo': if (restore(S.redo, S.undo)) say('Redone.'); break;
    case 'showas': S.showAs = S.showAs === +v ? null : +v; render('col-' + v); announceShow(); break;
    case 'showall': S.showAs = null; render(S.sel); announceShow(); break;
    case 'prevd': case 'nextd': { const n = draws().length; S.showAs = S.showAs === null ? (a === 'nextd' ? 0 : n - 1) : (S.showAs + (a === 'nextd' ? 1 : n - 1)) % n; render(a === 'nextd' ? 'tb-next' : 'tb-prev'); announceShow(); break; }
    case 'lock': { const d = draws()[+v]; d.locked = !d.locked; render('lock-' + v); say(d.locked ? `Draw ${+v + 1} locked: Draw again keeps seed ${d.seed}.` : `Draw ${+v + 1} unlocked.`); break; }
    case 'redraw': { const ds = draws(); let n = 0; for (const d of ds) if (!d.locked) { d.seed = S.seedNext++; n++; } render(el && el.dataset.k); say(`${n} draw${n === 1 ? '' : 's'} drawn again${n < ds.length ? `; ${ds.length - n} locked kept` : ''}.${S.showAs !== null ? ' Page shows draw ' + (S.showAs + 1) + ': ' + drawLine(curDraw()) : ''}`); break; }
    case 'pane': S.pane = v; render('tab-' + v); break;
    case 'pane-draws': case 'pane-problems': S.view = 'page'; S.paneOpen = true; S.pane = a.slice(5); render('tab-' + S.pane); break;
    case 'closepane': S.paneOpen = false; render(S.sel); break;
    case 'dismiss': S.info[S.cur] = null; render(S.sel); break;
    case 'gorule': S.view = 'scoring'; S.sheet = 'rules'; S.row = ruleRows(x).findIndex((r) => r.kind === 'tset' && r.node.id === v); render('row' + S.row); break;
    case 'sheet': S.sheet = v; render('sheettab-' + v); break;
    case 'v-page': case 'v-scoring': case 'v-try': case 'v-xml': setView(a.slice(2)); break;
    case 'xml': setView('xml'); break;
    case 'qn': S.qn = !S.qn; render(); break;
    case 'trysubmit': trySubmit(); break;
    case 'tryagain': startTry(); render('t-submit'); say('Started again with the same draw.'); break;
    case 'trynext': S.showAs = ((S.tri.di + 1) % draws().length); startTry(); render('t-next'); say(`Draw ${S.tri.di + 1}: ${drawLine(draw(x, draws()[S.tri.di].seed))}.`); break;
    case 'none': break;
  }
}
function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (S.menu !== null && !e.target.closest('.menubar')) { S.menu = null; render(); }
  if (b) { e.preventDefault(); act(b.dataset.act, b.dataset.v, b); return; }
  const st = e.target.closest('#paper [data-k]'); if (st && S.view === 'page' && !st.isContentEditable && !st.closest('[contenteditable="true"]')) select(st.dataset.k);
  const row = e.target.closest('tr[data-row]'); if (row) { S.row = +row.dataset.row; render('row' + S.row); }
}
function onInput(e) {
  const t = e.target; const x = it();
  if (t.isContentEditable && t.dataset.bi !== undefined) { if (S.typing !== t.dataset.bi) { S.undo.push({ cur: S.cur, s: snap() }); S.redo = []; S.typing = t.dataset.bi; } syncParts(t); memo.clear(); return; }
  if (t.closest('.cand')) { if (t.dataset.rid) S.tri.resp[t.dataset.rid] = t.value; else { const q = x.qs.find((q) => t.name === 't-' + q.rid); if (q) S.tri.resp[q.rid] = t.value; } }
}
function onChange(e) {
  const t = e.target; const x = it(); const k = t.dataset.k || '';
  if (k === 'showas') { S.showAs = t.value === '' ? null : +t.value; render('showas'); announceShow(); return; }
  if (t.closest('#scrim') || t.closest('.cand')) return;
  let msg = '';
  if (k === 'p-key') {
    const c = ctxOf(); const q = c.q; const val = t.value.trim();
    if (val.startsWith('=')) {
      let n; try { n = F(val.slice(1)); } catch (er) { t.setAttribute('aria-invalid', 'true'); say(er.message); $('#p-key-h').textContent = er.message; return; }
      const ft = fitTarget(x, q.rid, n);
      if (ft.err) { t.setAttribute('aria-invalid', 'true'); $('#p-key-h').textContent = ft.err; say(ft.err); return; }
      n = ft.n;
      change(() => { setKey(x, q.rid, n); q.correct = []; });
      msg = `Correct answer is now worked out per draw: ${sayExpr(n, sayEnv(x))}.`;
    } else change(() => { setKey(x, q.rid, null); q.correct = val ? [val] : []; });
  } else if (k === 'p-dec') {
    const q = ctxOf().q; const d = /^\d$/.test(t.value.trim()) ? +t.value.trim() : null;
    if (d === null) { t.setAttribute('aria-invalid', 'true'); say('Decimals in the answer is a whole number from 0 to 9.'); return; }
    change(() => { q.dec = d; }); msg = `An answer counts as right when it rounds to the same ${d} decimal${d === 1 ? '' : 's'}.`;
  } else if (k.startsWith('p-show-')) {
    const c = ctxOf(); const ch = conditionChoices(x).filter((w) => !w.n); const i = +t.value;
    const g = c.o || c.b; const gid = c.o ? c.o.id : c.b.v;
    change(() => { if (i === -2) { g.tid = ''; g.sh = 'show'; } else if (i >= 0) { g.tid = showWhen(x, gid, ch[i].x); g.sh = 'show'; } });
    msg = i === -2 ? 'This answer is always shown.' : `This ${c.o ? 'answer' : 'text'} is shown only when ${condText(g.tid, gid, g.sh)}.`;
  } else if (k === 'p-sh') {
    const c = ctxOf(); const g = c.o || c.b; change(() => { g.sh = t.checked ? 'hide' : 'show'; });
    msg = `Turned round: now ${t.checked ? 'hidden' : 'shown'} only when the condition holds.`;
  } else if (k.startsWith('pv-')) {
    const b = x.body[+t.dataset.bi]; const pv = b.parts[+t.dataset.pj].pv; const at = t.dataset.attr;
    change(() => { const p = x.body[+t.dataset.bi].parts[+t.dataset.pj].pv; if (at === 'dec') { if (t.value === '') delete p.format; else p.format = `%.${+t.value}f`; } else if (at === 'power-form') { if (t.checked) p['power-form'] = 'true'; else delete p['power-form']; } else if (t.value.trim()) p[at] = at === 'delimiter' ? t.value : t.value.trim(); else delete p[at]; });
    msg = `Value of ${pv.identifier}: ${at === 'dec' ? (t.value === '' ? 'shown as it is' : `${t.value} decimals`) : at + ' changed'}.`;
  } else if (/^v[dmp]-/.test(k)) {
    const v = varOf(t.dataset.var); change(() => { const w = varOf(t.dataset.var); if (k.startsWith('vd-')) w.def = t.value.trim(); if (k.startsWith('vm-')) w.math = t.checked; if (k.startsWith('vp-')) w.param = t.checked; });
    msg = `${v.id}: ${k.startsWith('vd-') ? 'default ' + (t.value.trim() || 'removed') : k.startsWith('vm-') ? (t.checked ? 'replaced in formulas' : 'not in formulas') : t.checked ? 'replaced in object parameters' : 'not in object parameters'}.`;
  } else return;
  setTimeout(() => { const a = document.activeElement; render(a && a.dataset && a.dataset.k ? a.dataset.k : k); if (msg) say(msg); }, 0);
}
const REGIONS = ['#menubar', '#toolbar', '#doctabs', '#paper, .sheetwrap, .cand, .xmlv', '.pane', '#side', '#status'];
function f6(back) { const ae = document.activeElement; const i = REGIONS.findIndex((r) => ae.closest(r)); const n = REGIONS.length; for (let s = 1; s <= n; s++) { const r = $(REGIONS[(i + (back ? -s : s) + n * 2) % n]); if (!r) continue; const f = r.matches('#paper') ? $(`[data-k="${S.sel}"]`) : r.querySelector('[tabindex="0"], button:not([tabindex="-1"]), select, input, summary'); if (f) { f.focus(); return; } } }
function onKey(e) {
  const t = e.target; const k = e.key; const mod = e.ctrlKey || e.metaKey; const x = it();
  if ($('#scrim')) {
    if (k === 'Escape') { e.preventDefault(); if ($('[data-k="iv-ok"]')) ivCancel(); else closeDialog(); return; }
    if (k === 'Tab') { const f = [...$('#scrim').querySelectorAll('input:not([disabled]), select, button')].filter((el) => el.type !== 'radio' || el.checked || !$('#scrim').querySelector(`input[name="${el.name}"]:checked`)); const i = f.indexOf(t); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    return;
  }
  if ((e.altKey && e.shiftKey && (k === 'F' || k === 'f')) || (e.metaKey && e.shiftKey && k === 'F9')) { e.preventDefault(); insertValueDialog(); return; }
  if (mod && k === 'F2') { e.preventDefault(); setView(S.view === 'try' ? 'page' : 'try'); return; }
  if (mod && !e.shiftKey && (k === 'z' || k === 'Z') && !t.isContentEditable && t.tagName !== 'INPUT') { e.preventDefault(); act('undo'); return; }
  if (mod && (k === 'y' || k === 'Y') && !t.isContentEditable && t.tagName !== 'INPUT') { e.preventDefault(); act('redo'); return; }
  if (k === 'F6') { e.preventDefault(); f6(e.shiftKey); return; }
  if (mod && (k === 'PageDown' || k === 'PageUp') && S.view === 'scoring') { e.preventDefault(); const o = ['points', 'variables', 'rules']; S.sheet = o[(o.indexOf(S.sheet) + (k === 'PageDown' ? 1 : 2)) % 3]; render('sheettab-' + S.sheet); return; }
  if (e.altKey && !mod && !e.shiftKey && /^[fevi]$/i.test(k)) { e.preventDefault(); const i = 'fevi'.indexOf(k.toLowerCase()); S.menu = i; render(`mi-${i}-0`); return; }
  if (t.closest('.menubar')) {
    if (k === 'Escape') { e.preventDefault(); const m = S.menu; S.menu = null; render(m !== null ? 'menu-' + m : undefined); return; }
    if (t.classList.contains('mi') && (k === 'ArrowDown' || k === 'ArrowUp')) { e.preventDefault(); const items = [...t.closest('.menu').querySelectorAll('.mi')]; items[(items.indexOf(t) + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); return; }
    if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); const n = MENUS().length; const cur = S.menu ?? +t.dataset.k.split('-')[1]; const j = (cur + (k === 'ArrowRight' ? 1 : -1) + n) % n; if (S.menu !== null) { S.menu = j; render(`mi-${j}-0`); } else $(`[data-k="menu-${j}"]`).focus(); return; }
    if (t.classList.contains('mtop') && (k === 'ArrowDown' || k === 'Enter' || k === ' ')) { e.preventDefault(); S.menu = +t.dataset.v; render(`mi-${S.menu}-0`); return; }
    return;
  }
  if (S.view === 'page' && t.closest('#paper')) {
    if (t.isContentEditable) { if (k === 'Escape') { e.preventDefault(); syncParts(t); select('b' + t.dataset.bi); } else if (k === 'Enter') e.preventDefault(); return; }
    const all = stops(); const i = all.indexOf(t.dataset.k);
    if (i >= 0) {
      if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); select(all[Math.max(0, Math.min(all.length - 1, i + (k === 'ArrowDown' ? 1 : -1)))]); return; }
      if (k === 'Home' || k === 'End') { e.preventDefault(); select(all[k === 'Home' ? 0 : all.length - 1]); return; }
      if (k === 'Enter') { const ed = $(`[data-k="bt-${t.dataset.k.slice(1)}"]`); if (ed) { e.preventDefault(); ed.focus(); caretEnd(ed); } return; }
      if (mod && k === 'Enter' && t.dataset.k.startsWith('o-')) { e.preventDefault(); const c = ctxOf(); change(() => { c.q.correct = [c.o.id]; }); render(S.sel); return; }
    }
    return;
  }
  if (S.view === 'try' && k === 'Escape') { e.preventDefault(); setView('page'); return; }
  if (t.closest('#tg') && t.dataset.row !== undefined) { const n = ruleRows(x).length; if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Home' || k === 'End') { e.preventDefault(); S.row = k === 'Home' ? 0 : k === 'End' ? n - 1 : Math.max(0, Math.min(n - 1, S.row + (k === 'ArrowDown' ? 1 : -1))); render('row' + S.row); return; } if (k === 'Enter' || k === 'F2') { e.preventDefault(); $('#finput').focus(); return; } if (k === 'Delete') { e.preventDefault(); delRule(); return; } }
  if (t.id === 'finput') { if (k === 'Escape') { e.preventDefault(); render('row' + S.row); return; } if (k === 'Enter' && !t.readOnly) { e.preventDefault(); applyFormula(t.value); return; } }
  if (t.dataset.k === 'p-key' && k === 'Enter') { e.preventDefault(); t.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (t.closest('.sheettabs') && (k === 'ArrowRight' || k === 'ArrowLeft')) { e.preventDefault(); const o = ['points', 'variables', 'rules']; S.sheet = o[(o.indexOf(S.sheet) + (k === 'ArrowRight' ? 1 : 2)) % 3]; render('sheettab-' + S.sheet); return; }
  if ((t.closest('.panetabs') || t.closest('#doctabs')) && (k === 'ArrowRight' || k === 'ArrowLeft') && t.getAttribute('role') === 'tab') { e.preventDefault(); const tabs = [...t.parentElement.querySelectorAll('[role="tab"]')]; tabs[(tabs.indexOf(t) + (k === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].click(); }
}

// ---------------------------------------------------------------------------------------------------------------
for (const [f, xml] of Object.entries(SAMPLES)) S.docs.push(readItem(xml, f.replace(/^\d-/, '')));
S.sel = stops()[0];
document.addEventListener('click', onClick);
document.addEventListener('keydown', onKey);
document.addEventListener('input', onInput);
document.addEventListener('change', onChange);
document.addEventListener('toggle', (e) => { const d = e.target; if (d.dataset && d.dataset.sec) S.secOpen[d.dataset.sec] = d.open; }, true);
document.addEventListener('focusin', (e) => { const el = e.target; if (S.view !== 'page' || !el.closest || !el.closest('#paper') || el.isContentEditable) return; const k = el.dataset.k; if (k && stops().includes(k) && S.sel !== k) { S.sel = k; render(k); } });
render(); $('#paper [tabindex="0"]').focus();
window.qte = {
  S, it, xml: () => writeItem(it()),
  draws: () => draws().map((d) => { const r = draw(it(), d.seed); return { seed: d.seed, locked: d.locked, values: Object.fromEntries(Object.entries(r.values).map(([k, v]) => [k, fmtVal(v)])), correct: Object.fromEntries(Object.entries(r.correct).map(([k, v]) => [k, fmtVal(v)])), tries: r.tries, failed: r.failed, right: fmtVal(r.rightScore), tails: r.tails }; }),
  drawSeed: (seed) => { const r = draw(it(), seed); return { values: Object.fromEntries(Object.entries(r.values).map(([k, v]) => [k, fmtVal(v)])), failed: r.failed, tails: r.tails.length, right: fmtVal(r.rightScore) }; },
  problems: () => problems().map((p) => p.id + ' ' + p.sev),
  probe: (xml) => { const y = readItem(xml, 'probe.xml'); const out = writeItem(y); const k = y.keys.RESPONSE; setKey(y, 'RESPONSE', k); return { same: normXml(out) === normXml(xml), problems: QtiRp.validate(QtiRp.parseXml(out)).map((p) => p.ruleId), afterKey: writeItem(y) }; },
  reread: () => { const y = readItem(writeItem(it()), 'reread.xml'); return { tmode: y.tmode, vars: y.vars.map((v) => v.id + ':' + v.bt), switches: y.switches.map((s) => s.id), showVar: y.showVar, cons: y.cons.length, keys: Object.keys(y.keys), same: writeItem(y) === writeItem(it()) }; },
};
