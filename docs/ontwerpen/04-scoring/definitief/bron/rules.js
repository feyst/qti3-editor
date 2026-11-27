// ===== Rules sheet (layer 3): treegrid + formula bar, rule operations, layer transitions, dialogs, tester, events =====
const stripSpans = (n) => { if (!n) return n; const o = { q: n.q, a: { ...n.a }, k: (n.k || []).map(stripSpans) }; if (n.text !== undefined) o.text = n.text; if (n.raw) o.raw = n.raw; return o; };
const countDrafts = (rules) => rules.reduce((a, r) => a + (r.draft !== undefined || r.draftNew ? 1 : 0) + (r.br || []).reduce((b, x) => b + (x.draft !== undefined || x.draftNew ? 1 : 0) + countDrafts(x.rules), 0) + (r.rules ? countDrafts(r.rules) : 0), 0);
const rulesReadOnly = (it) => it.rp.mode !== 'custom' || !!it.rp.templateName;
const hasRaw = (n) => !!n && (!!n.raw || (n.k || []).some(hasRaw));

// ---- locating rules ----------------------------------------------------------------------------------------------
function locate(rules, u, parent = null) {
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i];
    if (r.u === u) return { list: rules, i, r, parent };
    if (r.br) for (let j = 0; j < r.br.length; j++) { const b = r.br[j]; if (b.u === u) return { list: rules, i, r, b, j, parent }; const f = locate(b.rules, u, { r, b, list: rules, i }); if (f) return f; }
    if (r.rules) { const f = locate(r.rules, u, { r, list: rules, i }); if (f) return f; }
  }
  return null;
}
function rowsOf(it) {
  const rows = []; let no = 0; const rules = shownRules(it);
  const flat = (list, level, vis, parentU, parentList) => list.forEach((r) => {
    if (r.t === 'cond') r.br.forEach((b) => { no++; if (vis) rows.push({ u: b.u, r, b, level, no, parentU, list, kids: true }); flat(b.rules, level + 1, vis && !S.collapsed.has(b.u), b.u, b.rules); });
    else { no++; if (vis) rows.push({ u: r.u, r, level, no, parentU, list, kids: r.t === 'frag' }); if (r.rules) flat(r.rules, level + 1, vis && !S.collapsed.has(r.u), r.u, r.rules); }
  });
  flat(rules, 1, true, null, rules);
  return { rows, rules };
}
const rowTarget = (row) => row.b || row.r;
function formulaOf(row) { const t = rowTarget(row); if (t.draft !== undefined) return t.draft; return t.x ? printFormula(t.x) : ''; }
function editableRow(it, row) { if (!row || rulesReadOnly(it)) return false; if (row.b) return row.b.t !== 'else'; return (row.r.t === 'set' || row.r.t === 'lookup') && !hasRaw(row.r.x); }
function rowLabel(row) { return msg('rule.' + (row.b ? row.b.t : row.r.t)); }
function rowProblems(it, row) {
  const t = rowTarget(row); const text = formulaOf(row);
  if (row.r.t === 'exit' || row.r.t === 'frag' || row.r.t === 'include' || (row.b && row.b.t === 'else')) return { text, errs: [] };
  if (!text.trim()) return { text, errs: [{ msg: row.b ? 'Type the condition' : 'Type the formula', rule: 'DRAFT', sev: 'error' }] };
  let node;
  try { node = hasRaw(t.x) && t.draft === undefined ? t.x : parseFormula(text); } catch (e) { return { text, errs: [{ msg: e.message, rule: 'SYNTAX', sev: 'error', s: e.s, e: e.e }] }; }
  const errs = row.b ? ruleProblems(it, row.r, { ...row.b, x: node }) : ruleProblems(it, { ...row.r, x: node });
  return { text, errs, node };
}
function formulaHtml(text, errs) {
  let toks; try { toks = tokenize(text); } catch { toks = null; }
  const marks = new Array(text.length).fill('');
  for (const e of errs) if (e.s !== undefined) for (let i = e.s; i < Math.min(e.e ?? e.s + 1, text.length); i++) marks[i] = e.sev === 'warning' ? (marks[i] || 'sqw') : 'sq';
  const cls = new Array(text.length).fill('');
  if (toks) toks.forEach((t, i) => { const c = t.t === 'name' && toks[i + 1]?.t === '(' ? 'fn' : (t.t === 'num' || t.t === 'str' || t.t === 'hash' || (t.t === 'name' && /^(TRUE|FALSE)$/.test(t.v))) ? 'lit' : ''; if (c) for (let j = t.s; j < t.e; j++) cls[j] = c; });
  let out = ''; let i = 0;
  while (i < text.length) { let j = i; while (j < text.length && cls[j] === cls[i] && marks[j] === marks[i]) j++; const c = [cls[i], marks[i]].filter(Boolean).join(' '); out += c ? `<span class="${c}">${h(text.slice(i, j))}</span>` : h(text.slice(i, j)); i = j; }
  return out || '<span class="muted">(empty)</span>';
}
function rowSentence(it, row, node) {
  const env = envOf(it); const x = node || rowTarget(row).x;
  const sx = (n) => { try { return sayExpr(n, env); } catch { return '…'; } };
  if (row.b) return row.b.t === 'else' ? msg('say.else') : msg(row.b.t === 'if' ? 'say.if' : 'say.elseif', { x: x ? sx(x) : '…' });
  const r = row.r;
  if (r.t === 'set') return msg('say.set', { id: r.id, x: x ? sx(x) : '…' });
  if (r.t === 'lookup') return msg('say.lookup', { id: r.id, x: x ? sx(x) : '…' });
  if (r.t === 'exit') return msg('say.exit');
  if (r.t === 'frag') return (r.label ? `“${r.label}”: ` : '') + msg('say.group', { n: r.rules.length });
  if (r.t === 'include') return msg('say.include', { f: r.href });
  return '';
}
/** The whole rule as one sentence, with brackets where the grouping matters (Ctrl+Shift+R, "In short"). */
function ruleText(it, r) { const d = document.createElement('div'); d.innerHTML = summaryList(it, [r]); return d.textContent.replace(/\s+/g, ' ').trim(); }
// ---- the sheet -------------------------------------------------------------------------------------------------------
let LAST_RUN = null;
/** The example students: "Now" (the answers in Try scoring) plus one column per saved answer set (ADR 0034 point 2). */
function runsOf(it) {
  const now = LAST_RUN && LAST_RUN.file === it.file ? LAST_RUN.res : runScoring(it, answersOf(it));
  return [{ name: 'Now', res: now }, ...(it.tests || []).map((tc, i) => ({ name: tc.name || `Student ${String.fromCharCode(65 + i)}`, res: runScoring(it, tc.answers), expect: tc.expect }))];
}
function cellOf(row, tr) {
  if (!tr) tr = { st: 'notreached' };
  const v = (x) => `<span class="v">${h(fmtValF(x))}</span>`;
  if (tr.st === 'taken') return row.b.t === 'else' ? { html: '<span class="tst taken">yes</span>', say: 'otherwise taken' } : { html: `<span class="tst taken">${v(tr.v)} → yes</span>`, say: `${fmtValF(tr.v)}, yes` };
  if (tr.st === 'skipped') return tr.v === null ? { html: '<span class="tst skipped">NULL, so no</span>', say: 'NULL, so no' } : { html: `<span class="tst skipped">${v(tr.v)} → no</span>`, say: `${fmtValF(tr.v)}, no` };
  if (tr.st === 'done' && tr.v !== undefined) return { html: `<span class="tst">${h(row.r.id)} = ${v(tr.v)}</span>`, say: `${row.r.id} is ${fmtVal(tr.v)}` };
  if (tr.st === 'exit') return { html: '<span class="tst taken">stops here</span>', say: 'stops here' };
  if (tr.st === 'notreached') return { html: '<span class="tst notreached" aria-hidden="true">·</span><span class="sr">not reached</span>', say: 'not reached' };
  if (tr.st === 'draft') return { html: '<span class="tst">–</span><span class="sr">draft, not run</span>', say: 'draft, not run' };
  if (tr.st === 'error') return { html: `<span class="tst err-t">${h(tr.msg)}</span>`, say: tr.msg };
  if (tr.st === 'skip') return { html: '<span class="tst">not run (other file)</span>', say: 'not run' };
  return { html: '', say: '' };
}
function rulesSheet(it) {
  const { rows } = rowsOf(it); const u = ui(it);
  if (!rows.some((r) => r.u === u.selRule)) u.selRule = rows[0]?.u ?? null;
  const multi = new Set(u.multi || []);
  const runs = runsOf(it); S.lastRuns = runs;
  const ro = rulesReadOnly(it); const auto = it.rp.mode === 'auto';
  const summary = summaryList(it, rowsOf(it).rules);
  const body = rows.map((row) => {
    const t = rowTarget(row); const pr = rowProblems(it, row);
    const isDraft = t.draft !== undefined || t.draftNew;
    const errs = pr.errs.filter((e) => e.rule !== 'DRAFT' || isDraft);
    const sentence = rowSentence(it, row, pr.node);
    const hidden = row.kids && S.collapsed.has(row.u) ? (row.b ? row.b.rules.length : row.r.rules.length) : 0;
    const target = row.r.t === 'set' || row.r.t === 'lookup' ? `<span class="tgt">${h(row.r.id || '?')}</span>` : row.r.t === 'include' ? `<span class="mono">${h(row.r.href)}</span>` : row.r.t === 'frag' && row.r.label ? `<span class="tgt">${h(row.r.label)}</span>` : '';
    const formulaCell = row.b?.t === 'else' ? '<span class="muted">(everything else)</span>' : row.r.t === 'exit' ? '<span class="muted">—</span>' : row.r.t === 'frag' && !row.b ? `<span class="muted">${row.r.rules.length} rule${row.r.rules.length === 1 ? '' : 's'}</span>` : row.r.t === 'include' && !row.b ? `<span class="muted">${h(row.r.raw)}</span>` : `<div class="fx-f">${formulaHtml(pr.text, errs)}</div>`;
    const long = row.b && row.b.t !== 'else' && !ro && row.b.x && (row.b.x.q === 'and' || row.b.x.q === 'or') && row.b.x.k.length > 1 && pr.text.length > 90;
    const cells = runs.map((rn) => cellOf(row, rn.res.trace.get(row.u)));
    const label = `Row ${row.no}, level ${row.level}: ${sentence}${hidden ? ` ${hidden} rules hidden.` : ''}${isDraft ? ' Draft, not in the file.' : ''}${errs.length ? ` ${errs.length} problem${errs.length > 1 ? 's' : ''}: ${errs.map((e) => e.msg).join('; ')}.` : ''}${cells.some((c) => c.say) ? ' ' + runs.map((rn, i) => `${rn.name}: ${cells[i].say || '—'}`).join('; ') + '.' : ''}`;
    const sel = u.selRule === row.u || multi.has(row.u);
    return `<tr role="row" aria-level="${row.level}"${row.kids ? ` aria-expanded="${!S.collapsed.has(row.u)}"` : ''} aria-selected="${sel}" tabindex="${u.selRule === row.u ? 0 : -1}" data-row="${row.u}" data-k="row-${row.u}" aria-label="${h(label)}" class="${auto ? 'generated' : ''} ${cells[0].say === 'not reached' ? 'notreached' : ''}">
      <td role="gridcell" class="stepno">${row.no}</td>
      <td role="gridcell"><div class="rk" style="padding-left:${(row.level - 1) * 18}px"><span class="tw" ${row.kids ? `data-tw="${row.u}"` : ''}>${row.kids ? I.chev : ''}</span><b>${rowLabel(row)}</b> ${target}${isDraft ? ' <span class="badge draft">draft</span>' : ''}</div></td>
      <td role="gridcell">${formulaCell}${hidden ? ` <span class="badge">${hidden} rule${hidden > 1 ? 's' : ''} hidden</span>` : ''}${S.sentences ? `<div class="say">${h(sentence)}</div>` : ''}${errs.length ? `<ul class="probs">${errs.map((e) => `<li><span class="${e.sev === 'warning' ? 'warn-t' : 'err-t'}">${e.sev === 'warning' ? 'Warning' : 'Error'}</span>${h(e.msg)} <span class="qn">${h(e.rule)}</span>${e.fix ? ` <button type="button" class="btn small" tabindex="-1" data-fixwrap="${row.u}|${e.fix}">Wrap in ${e.fix}()</button>` : ''}</li>`).join('')}</ul>` : ''}${long ? `<div class="help">Long condition. <button type="button" class="btn small" tabindex="-1" data-split="${row.u}">Make a step of the longest part</button></div>` : ''}</td>
      ${cells.map((c) => `<td role="gridcell">${c.html}</td>`).join('')}</tr>`;
  }).join('');
  const head = runs.map((rn, i) => { const sc = rn.res.outcomes.SCORE; const now = fmtVal(sc); return `<th role="columnheader" title="${h(answersText(i === 0 ? answersOf(it) : it.tests[i - 1].answers))}">${h(rn.name)}<span class="colscore">SCORE ${h(now)}${rn.expect !== undefined ? (now === rn.expect ? ' <span class="ok-t">✓</span>' : ` <span class="err-t">✗ was ${h(rn.expect)}</span>`) : ''}</span></th>`; }).join('');
  const colw = Math.max(110, Math.min(150, 420 / runs.length));
  return `<h2>Rules</h2>${modeBanner(it, 'rules')}
    ${summary ? `<details class="rulesumm" ${it.rp.mode === 'custom' ? 'open' : ''}><summary data-k="rsumm">In short (plain language)</summary><ol>${summary}</ol></details>` : ''}
    ${rows.length ? `<table class="tg" role="treegrid" aria-multiselectable="true" aria-label="Rules of ${h(it.title)}, worked through from top to bottom" aria-readonly="${ro}" aria-describedby="tgkeys"><colgroup><col style="width:46px"><col style="width:190px"><col>${runs.map(() => `<col style="width:${colw}px">`).join('')}</colgroup><thead><tr role="row"><th role="columnheader">Row</th><th role="columnheader">Rule</th><th role="columnheader">Formula</th>${head}</tr></thead><tbody>${body}</tbody></table>` : `<div class="emptyrules">No rules${it.rp.mode === 'custom' ? ': add one with Insert › If or Set, or the toolbar.' : '.'}</div>`}
    <p class="help" id="tgkeys">Arrow keys move through the rules, Right/Left open and close, Shift+Up/Down select more rules, Enter or F2 edits the formula, Insert adds, Delete removes, Alt+Shift+arrows move, Ctrl+Shift+I puts the selected rules under “Otherwise” of a new If, Ctrl+Shift+R reads the rule aloud. The columns on the right are example students: “Now” is the answers in Try scoring, the others are saved test answers.</p>`;
}
const answersText = (a) => Object.entries(a || {}).filter(([k]) => !k.startsWith('_')).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join('+') : v || '—'}`).join(', ');
function summaryList(it, rules) {
  const env = envOf(it); const sx = (n) => { try { return sayExpr(n, env); } catch { return '…'; } };
  const list = (rs) => (rs.length ? ` <ul>${rs.map((r) => `<li> ${one(r)} </li>`).join('')}</ul> ` : ` <ul><li> ${msg('say.nothingRule')} </li></ul> `);
  const one = (r) => {
    if (r.t === 'cond') return r.br.map((b) => `${msg(b.t === 'if' ? 'say.sumIf' : b.t === 'else-if' ? 'say.sumElseIf' : 'say.sumElse')}${b.t === 'else' ? '' : ' ' + (b.x ? h(sx(b.x)) : '…')}:${list(b.rules)}`).join(' ');
    if (r.t === 'set') return h(msg('say.becomes', { id: r.id, x: r.x ? sx(r.x) : '…' }));
    if (r.t === 'lookup') return h(msg('say.lookedUp', { id: r.id, x: r.x ? sx(r.x) : '…' }));
    if (r.t === 'exit') return msg('say.stop');
    if (r.t === 'frag') return `${msg('say.groupSum')}${r.label ? ` “${h(r.label)}”` : ''}:${list(r.rules)}`;
    return msg('say.include', { f: h(r.href) });
  };
  return rules.map((r) => `<li>${one(r)}</li>`).join('');
}
// ---- formula bar -------------------------------------------------------------------------------------------------------
function selectedRow(it) { const { rows } = rowsOf(it); return rows.find((r) => r.u === ui(it).selRule) || null; }
function formulaBar(it) {
  const row = selectedRow(it); const ed = editableRow(it, row);
  const outs = [...it.decls.filter((d) => d.kind === 'outcome' && !d.a['external-scored']), ...(it.adaptive ? [{ id: 'completionStatus' }] : [])];
  const name = row && row.r.t === 'frag' && !row.b ? `<input class="inp namebox" type="text" data-grouplabel="${row.u}" data-k="namebox" aria-label="Name of the group" placeholder="Group name" value="${h(row.r.label || '')}"${rulesReadOnly(it) ? ' readonly' : ''}>` : row && (row.r.t === 'set' || row.r.t === 'lookup') && !row.b ? `<select class="sel namebox" data-namebox="${row.u}" data-k="namebox" aria-label="Result this rule sets"${ed ? '' : ' disabled'}>${outs.map((d) => `<option${d.id === row.r.id ? ' selected' : ''}>${h(d.id)}</option>`).join('')}${!outs.some((d) => d.id === row.r.id) ? `<option selected>${h(row.r.id || '')}</option>` : ''}</select>` : `<input class="inp namebox" readonly aria-label="Selected row" value="${row ? h(`Row ${row.no} · ${rowLabel(row)}`) : ''}" data-k="namebox">`;
  const text = row ? formulaOf(row) : '';
  return `<div class="fbar" role="group" aria-label="Formula bar">${name}<button type="button" class="tbtn fx" data-act="fx" data-k="fxbtn" title="Insert function (Shift+F3)" aria-label="fx: Insert function (Shift+F3)"${ed ? '' : ' aria-disabled="true"'}>fx</button>
    <input class="finput" id="finput" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ac" aria-describedby="fhint" spellcheck="false" autocomplete="off" aria-label="${row ? `Formula of row ${row.no}` : 'Formula'}" value="${h(text)}" data-k="finput"${ed ? '' : ' readonly'}>
    <span class="fbtns"><button type="button" class="tbtn" data-act="fok" data-k="fok" aria-label="Enter formula (Enter)" title="Enter (Enter)"${ed ? '' : ' aria-disabled="true"'}>${I.check}</button><button type="button" class="tbtn" data-act="fcancel" data-k="fcancel" aria-label="Cancel (Esc)" title="Cancel (Esc)"${ed ? '' : ' aria-disabled="true"'}>${I.x}</button></span>
    <div class="fhint" id="fhint">${row && !ed ? (it.rp.mode !== 'custom' ? 'Standard scoring: these rules are written by the editor. Choose “Edit rules myself…” to change them.' : hasRaw(rowTarget(row).x) ? 'This formula holds a custom operator (an extension): it is kept exactly as read and cannot be edited here.' : '') : hintFor(it, text, text.length)}</div>
    <ul class="ac" id="ac" role="listbox" aria-label="Suggestions" hidden></ul></div>`;
}
/** Signature help for the function around the caret, or the first problem. */
function callAt(text, caret) {
  const stack = []; let i = 0; let inStr = false; let argStart = 0;
  while (i < caret) {
    const c = text[i];
    if (inStr) { if (c === '"') inStr = false; i++; continue; }
    if (c === '"') { inStr = true; i++; continue; }
    if (c === '(') { const m = /([A-Za-z_][\w.]*)\s*$/.exec(text.slice(0, i)); stack.push({ name: m ? m[1].toUpperCase() : null, arg: 0, start: m ? i - m[1].length : i }); }
    else if (c === ')') stack.pop();
    else if (c === ',' && stack.length) stack[stack.length - 1].arg++;
    i++;
  }
  void argStart; return stack.filter((s) => s.name && FN_BY_NAME.has(s.name)).pop() || null;
}
function signature(f, cur = -1) {
  const parts = [];
  if (f.idArg) parts.push('variable');
  const n = Math.max(f.ops[0], Math.min(f.ops[1], 2));
  for (let i = 0; i < (f.ops[1] === Infinity ? Math.max(1, f.ops[0]) : f.ops[1]); i++) parts.push((f.opn[i] || f.opn[0] || 'value').toLowerCase() + (f.ops[1] === Infinity && f.opn.length <= 1 && i >= 0 ? (i + 1 > 1 ? ' ' + (i + 1) : '') : ''));
  void n;
  if (f.ops[1] === Infinity) parts.push('…');
  const res = (() => { try { return plainType(f.sig(new Array(Math.max(1, f.ops[0])).fill(ANY), { a: { ...(f.fixed || {}) }, q: f.q, k: [] }, () => {})); } catch { return 'value'; } })();
  const attrs = f.attrs.filter(([, , x = {}]) => !x.test).map(([a, , x = {}]) => (x.req ? `${a}: …` : `[${a}: …]`));
  const all = [...parts, ...attrs].map((p, i) => (i === cur ? `<span class="cur">${h(p)}</span>` : h(p)));
  return `<span class="mono">${f.f}(${all.join(', ')})</span> → ${h(res)} · ${h(f.label)} <span class="qn">qti-${f.q}</span>`;
}
function hintFor(it, text, caret) {
  const c = callAt(text, caret);
  if (c) { const f = FN_BY_NAME.get(c.name); return `${signature(f, c.arg + (f.idArg && c.arg > 0 ? 0 : 0))}${f.item ? '' : ' <span class="err-t">Only in test scoring</span>'}`; }
  if (!text.trim()) return 'Type a formula, e.g. <span class="mono">SCORE + 1.0</span> or <span class="mono">AND(RESPONSE_1 = CORRECT(RESPONSE_1), …)</span>. Shift+F3 looks up a function by plain name or QTI name.';
  let node; try { node = parseFormula(text); } catch (e) { return `<span class="err">${h(e.message)}</span>`; }
  const row = selectedRow(it); const errs = row ? (row.b ? ruleProblems(it, row.r, { ...row.b, x: node }) : ruleProblems(it, { ...row.r, x: node })).filter((e) => e.sev === 'error') : [];
  return errs.length ? `<span class="err">${h(errs[0].msg)}</span> <span class="help">Enter keeps it as a draft.</span>` : '<span class="ok-t">Formula complete.</span> Enter keeps it; Esc cancels.';
}
function acCandidates(it, word) {
  if (!word) return [];
  const w = word.toUpperCase(); const lw = word.toLowerCase();
  const ready = lw.length >= 3 ? readyValues(it).filter((v) => v.label.toLowerCase().includes(lw)).slice(0, 4).map((v) => ({ ins: v.text, nm: v.label, d: v.text, k: 'value', whole: true })) : [];
  const fns = FN.map((f) => ({ f, r: f.f.startsWith(w) ? 90 : lw.length >= 3 ? fnRank(f, lw) : 0 })).filter((x) => x.r > 0).sort((a, b) => b.r - a.r).slice(0, 8).map(({ f }) => ({ ins: f.f + '(', nm: f.f, d: fnLabel(f) + (f.item ? '' : ' (test only)'), k: 'function' }));
  const vars = [...it.qs.map((q) => ({ id: q.rid, d: `Question ${q.n}: answer` })), ...it.decls.map((d) => ({ id: d.id, d: `${KIND_LABEL[d.kind]}: ${typeLabel(d.b, d.c)}` })), { id: 'QTI_CONTEXT', d: 'Built in: record' }, { id: 'numAttempts', d: 'Built in: whole number' }, { id: 'duration', d: 'Built in: time' }].filter((v) => v.id.toUpperCase().startsWith(w)).map((v) => ({ ins: v.id, nm: v.id, d: v.d, k: 'name' }));
  const first = fns.filter((x) => x.nm.startsWith(w)); const rest = fns.filter((x) => !x.nm.startsWith(w));
  return [...vars, ...first, ...ready, ...rest].slice(0, 10);
}
/** Ready-made values of this item (ADR 0034, from B): whole formulas a teacher recognises. */
function readyValues(it) {
  const out = [];
  for (const q of it.qs) {
    const R = q.rid; const T = { b: q.bt, c: q.card };
    if (q.correct.length && q.kind !== 'select-point') out.push({ label: `Question ${q.n} is correct`, text: `${R} = CORRECT(${R})`, type: BOOL });
    if (['integer', 'float'].includes(q.bt) && q.card === 'single' && q.correct.length) { const tol = q.score.margin?.tol || '0.5'; out.push({ label: `Question ${q.n} is correct within ±${tol}`, text: `EQUAL(CORRECT(${R}), ${R}, tolerance-mode: absolute, tolerance: ${tol})`, type: BOOL }); }
    out.push({ label: `Question ${q.n} is answered`, text: `NOT(ISNULL(${R}))`, type: BOOL });
    out.push({ label: `The answer to question ${q.n}`, text: R, type: T });
    if (q.score.how === 'map') out.push({ label: `Points for question ${q.n}`, text: `POINTS(${R})`, type: { b: 'float', c: 'single' } });
    if (q.score.how === 'area') out.push({ label: `Points for question ${q.n}`, text: `AREAPOINTS(${R})`, type: { b: 'float', c: 'single' } });
  }
  for (const d of it.decls.filter((x) => x.kind !== 'response')) out.push({ label: `${d.id} (${KIND_LABEL[d.kind].toLowerCase()})`, text: d.id, type: { b: d.c === 'record' ? 'any' : d.b, c: d.c } });
  return out;
}
const AC = { items: [], idx: 0, start: 0 };
function updateFbar(it) {
  const inp = $('#finput'); if (!inp) return;
  const caret = inp.selectionStart; const text = inp.value;
  $('#fhint').innerHTML = hintFor(it, text, caret);
  const m = /[A-Za-z_][\w.]*$/.exec(text.slice(0, caret)); const inStr = (text.slice(0, caret).match(/"/g) || []).length % 2 === 1;
  AC.items = m && !inStr && !/[#]$/.test(text.slice(0, m.index)) ? acCandidates(it, m[0]) : []; AC.start = m ? m.index : caret; AC.idx = 0;
  if (AC.items.length === 1 && AC.items[0].nm === m[0]) AC.items = [];
  renderAc();
}
function renderAc() {
  const ul = $('#ac'); const inp = $('#finput'); if (!ul) return;
  ul.hidden = !AC.items.length; inp.setAttribute('aria-expanded', String(!!AC.items.length));
  ul.innerHTML = AC.items.map((x, i) => `<li role="option" id="ac-${i}" aria-selected="${i === AC.idx}" data-ac="${i}"><span class="nm">${h(x.nm)}</span><span>${h(x.d)}</span><span class="k">${x.k}</span></li>`).join('');
  if (AC.items.length) inp.setAttribute('aria-activedescendant', 'ac-' + AC.idx); else inp.removeAttribute('aria-activedescendant');
}
function acceptAc() {
  const inp = $('#finput'); const x = AC.items[AC.idx]; if (!x) return;
  const caret = inp.selectionStart; const v = inp.value;
  const after = v.slice(caret).replace(/^[\w.]*/, '');
  inp.value = v.slice(0, AC.start) + x.ins + after;
  const pos = AC.start + x.ins.length;
  inp.setSelectionRange(pos, pos); AC.items = []; renderAc(); updateFbar(cur());
}
/** Keep the lexical form of literals the author did not change (a float 1 stays 1, ADR 0034). */
function keepLexical(n, old) {
  if (!old || !n || n.q !== old.q || (n.k || []).length !== (old.k || []).length) return n;
  if (n.q === 'base-value' && n.a['base-type'] === old.a['base-type'] && n.text !== old.text && ['float', 'integer', 'duration'].includes(n.a['base-type']) && +n.text === +old.text) n.text = old.text;
  n.k = (n.k || []).map((c, i) => keepLexical(c, old.k[i]));
  return n;
}
function commitFormula(it, opts = {}) {
  const inp = $('#finput'); const row = selectedRow(it); if (!inp || !editableRow(it, row)) return true;
  const text = inp.value; const t = rowTarget(row); const before = formulaOf(row);
  if (text === before && t.draft === undefined && !t.draftNew) { if (opts.back) { S.focusAfter = 'row-' + row.u; render(); } return true; }
  let node = null; let perr = '';
  try { node = parseFormula(text); } catch (e) { perr = e.message; }
  let errs = [];
  if (node) errs = (row.b ? ruleProblems(it, row.r, { ...row.b, x: node }) : ruleProblems(it, { ...row.r, x: node })).filter((e) => e.sev === 'error');
  const ok = node && !errs.length;
  change(() => {
    const loc = locate(it.rp.rules, row.u); const tt = loc.b || loc.r;
    if (ok) { tt.x = keepLexical(stripSpans(node), tt.x); delete tt.draft; delete tt.draftNew; }
    else tt.draft = text;
  }, ok ? `Row ${row.no} saved` : `Row ${row.no} kept as a draft: ${perr || errs[0].msg}. It is not written to the file until it is complete.`);
  if (opts.back) S.focusAfter = 'row-' + row.u;
  render();
  return ok;
}
// ---- rule operations -------------------------------------------------------------------------------------------------
function addRule(kind) {
  const it = cur();
  if (S.view !== 'scoring' || S.sheet !== 'rules') { S.view = 'scoring'; S.sheet = 'rules'; }
  if (rulesReadOnly(it)) { say('Standard scoring: choose “Edit rules myself…” first'); render(); return; }
  const sel = ui(it).selRule; let newU = null;
  change(() => {
    const loc = sel ? locate(it.rp.rules, sel) : null;
    const firstOut = it.decls.find((d) => d.kind === 'outcome' && !d.a['external-scored'])?.id || 'SCORE';
    if (kind === 'else-if' || kind === 'else') {
      const cond = loc ? (loc.b ? loc.r : loc.parent?.b ? loc.parent.r : null) : null;
      if (!cond) { say('Select an If (or a rule inside it) first'); return; }
      if (kind === 'else' && cond.br.some((b) => b.t === 'else')) { say('This If already has an Otherwise'); return; }
      const nb = { u: uid(), t: kind, x: null, rules: [] }; if (kind === 'else-if') nb.draftNew = true;
      const ei = cond.br.findIndex((b) => b.t === 'else');
      if (kind === 'else-if' && ei >= 0) cond.br.splice(ei, 0, nb); else cond.br.push(nb);
      newU = nb.u; return;
    }
    const r = kind === 'if' ? { u: uid(), t: 'cond', br: [{ u: uid(), t: 'if', x: null, rules: [], draftNew: true }] } : kind === 'set' ? { u: uid(), t: 'set', id: firstOut, x: null, draftNew: true } : kind === 'lookup' ? { u: uid(), t: 'lookup', id: it.decls.find((d) => d.table)?.id || firstOut, x: null, draftNew: true } : kind === 'exit' ? { u: uid(), t: 'exit' } : { u: uid(), t: 'frag', rules: [] };
    newU = r.t === 'cond' ? r.br[0].u : r.u;
    if (!loc) it.rp.rules.push(r);
    else if (loc.b) { loc.b.rules.push(r); S.collapsed.delete(loc.b.u); }
    else if (loc.r.t === 'frag') { loc.r.rules.push(r); S.collapsed.delete(loc.r.u); }
    else loc.list.splice(loc.i + 1, 0, r);
  }, kind === 'exit' || kind === 'frag' ? 'Rule added' : 'Rule added as a draft: type its formula');
  if (newU) { ui(it).selRule = newU; S.focusAfter = kind === 'exit' || kind === 'frag' || kind === 'else' ? 'row-' + newU : 'finput'; }
  render();
}
function moveRule(dir) {
  const it = cur(); if (rulesReadOnly(it)) return; const u = ui(it).selRule; if (!u) return;
  let msg = '';
  change(() => {
    const loc = locate(it.rp.rules, u); if (!loc) return;
    if (loc.b && loc.b.t !== 'if' && (dir === 'up' || dir === 'down')) { // reorder else-if branches
      const j = loc.j, k = dir === 'up' ? j - 1 : j + 1; const br = loc.r.br;
      if (k < 1 || k >= br.length || br[k].t === 'else' || loc.b.t === 'else') { msg = 'This part of the If cannot move further'; return; }
      [br[j], br[k]] = [br[k], br[j]]; msg = 'Moved'; return;
    }
    const { list, i, r } = loc;
    if (dir === 'up' || dir === 'down') { const k = dir === 'up' ? i - 1 : i + 1; if (k < 0 || k >= list.length) { msg = dir === 'up' ? 'Already at the top' : 'Already at the bottom'; return; } [list[i], list[k]] = [list[k], list[i]]; msg = `Moved ${dir}`; return; }
    if (dir === 'in') {
      const prev = list[i - 1];
      if (!prev || !(prev.t === 'cond' || prev.t === 'frag')) { msg = 'There is no If or group just above to move into'; return; }
      list.splice(i, 1); const target = prev.t === 'cond' ? prev.br[prev.br.length - 1] : prev; target.rules.push(r); S.collapsed.delete(target.u);
      msg = `Moved into ${prev.t === 'cond' ? rowLabel({ b: target }) : 'the group'} above`; return;
    }
    if (dir === 'out') {
      const p = loc.parent; if (!p) { msg = 'Already at the outer level'; return; }
      list.splice(i, 1); p.list.splice(p.i + 1, 0, r); msg = 'Moved out, after the rule it was in';
    }
  });
  say(msg); S.focusAfter = 'row-' + u; render();
}
function deleteRule() {
  const it = cur(); if (rulesReadOnly(it)) return; const u = ui(it).selRule; if (!u) return;
  const { rows } = rowsOf(it); const idx = rows.findIndex((r) => r.u === u);
  let gone = '';
  change(() => {
    const loc = locate(it.rp.rules, u); if (!loc) return;
    if (loc.b && loc.b.t !== 'if') { loc.r.br.splice(loc.j, 1); gone = rowLabel({ b: loc.b }); return; }
    loc.list.splice(loc.i, 1); gone = loc.b ? `If with its ${loc.r.br.length} part${loc.r.br.length > 1 ? 's' : ''}` : rowLabel({ r: loc.r });
  });
  const rest = rowsOf(it).rows; const next = rest[Math.min(idx, rest.length - 1)];
  ui(it).selRule = next?.u ?? null; S.focusAfter = next ? 'row-' + next.u : 'tb-add-if';
  say(`Deleted ${gone}. Ctrl+Z brings it back.`); render();
}

/** Ctrl+Shift+I: put the selected rules under "Otherwise" of a new If (ADR 0034, from B). */
function wrapInIf() {
  const it = cur(); if (rulesReadOnly(it)) { say('Standard scoring: choose “Edit rules myself…” first'); render(); return; }
  const sel = [...new Set([...(ui(it).multi || []), ui(it).selRule].filter(Boolean))];
  const locs = sel.map((u) => locate(it.rp.rules, u)).filter(Boolean);
  if (!locs.length) return;
  const list = locs[0].list;
  if (locs.some((l) => l.list !== list)) { say('Select rules at the same level'); render(); return; }
  const idx = [...new Set(locs.map((l) => l.i))].sort((a, b) => a - b);
  let newU = null;
  change(() => {
    const moved = idx.map((i) => list[i]);
    for (let k = idx.length - 1; k >= 0; k--) list.splice(idx[k], 1);
    const c = { u: uid(), t: 'cond', br: [{ u: uid(), t: 'if', x: null, rules: [], draftNew: true }, { u: uid(), t: 'else', x: null, rules: moved }] };
    list.splice(idx[0], 0, c); newU = c.br[0].u;
  }, `${idx.length} rule${idx.length > 1 ? 's' : ''} now under “Otherwise” of a new If: type its condition`);
  ui(it).multi = []; ui(it).selRule = newU; S.focusAfter = 'finput'; render();
}
function readAloud(u) {
  const it = cur(); const loc = locate(shownRules(it), u); if (!loc) return;
  say(ruleText(it, loc.r)); render();
}
/** A long condition: move its longest part into a step of its own (a true/false result, ADR 0034 point 5). */
function splitCondition(u) {
  const it = cur(); const loc = locate(it.rp.rules, u); if (!loc?.b?.x) return;
  const x = loc.b.x; let best = 0; x.k.forEach((c, i) => { if (printFormula(c).length > printFormula(x.k[best]).length) best = i; });
  let n = 1; while ([...it.qs.map((q) => q.rid), ...it.decls.map((d) => d.id)].includes('STEP_' + n)) n++;
  const id = 'STEP_' + n; let setU = null;
  change(() => {
    it.decls.push({ kind: 'outcome', id, b: 'boolean', c: 'single', a: { identifier: id, cardinality: 'single', 'base-type': 'boolean', view: 'author' }, def: null });
    const part = x.k[best]; x.k[best] = V(id);
    const r = { u: uid(), t: 'set', id, x: part }; loc.list.splice(loc.i, 0, r); setU = r.u;
  }, `The longest part of the condition is now the step ${id} (true/false, shown to authors), set just before the If`);
  ui(it).selRule = setU; S.focusAfter = 'row-' + setU; render();
}
/** F8 and the status bar: go to the next problem (Rules row or variable). */
function problemList(it) {
  const out = [];
  for (const row of rowsOf(it).rows) { const pr = rowProblems(it, row); const t = rowTarget(row); const isDraft = t.draft !== undefined || t.draftNew; for (const e of pr.errs) if ((e.rule !== 'DRAFT' || isDraft) && e.rule !== 'EXT') out.push({ where: 'rules', u: row.u, msg: `Row ${row.no}: ${e.msg}` }); }
  for (const d of it.decls) for (const p of declProblems(it, d)) out.push({ where: 'variables', id: d.id, msg: `${d.id}: ${p.msg}` });
  const ad = adaptProblem(it); if (ad) out.push({ where: 'rules', u: rowsOf(it).rows[0]?.u, msg: ad });
  return out;
}
function nextProblem() {
  const it = cur(); const ps = problemList(it); if (!ps.length) { say('No problems'); render(); return; }
  S.probIdx = ((S.probIdx ?? -1) + 1) % ps.length; const p = ps[S.probIdx];
  S.view = 'scoring';
  if (p.where === 'rules') { S.sheet = 'rules'; ui(it).selRule = p.u; S.collapsed.clear(); S.focusAfter = 'row-' + p.u; }
  else { S.sheet = 'variables'; ui(it).selDecl = p.id; S.focusAfter = 'decl-' + p.id; }
  say(`Problem ${S.probIdx + 1} of ${ps.length}: ${p.msg}`); render();
}
/** ADAPT-01: an adaptive item whose rules never set completionStatus never ends (ADR 0029 §1). */
function adaptProblem(it) {
  if (!it.adaptive) return '';
  const sets = JSON.stringify(effectiveRp(it).rules).includes('"id":"completionStatus"');
  return sets ? '' : 'Adaptive item: no rule sets completionStatus, so the item never ends (ADAPT-01)';
}
/** Which rule keeps the rules from being the standard scoring (ADR 0034, from C). */
function deviation(it) {
  if (it.adaptive) return 'This item is adaptive, so its scoring is always your own rules (ADR 0029 §1).';
  if (countDrafts(it.rp.rules)) return 'There are drafts; finish or delete them first.';
  const { rows } = rowsOf(it); const rowOf = (r) => rows.find((x) => x.u === (r.t === 'cond' ? r.br[0].u : r.u));
  const shape = (r, i) => {
    if (i === 0 && r.t === 'set' && r.id === 'SCORE' && r.x?.q === 'base-value' && +r.x.text === 0) return 'zero';
    if (r.t === 'lookup' && r.x?.q === 'variable' && r.x.a.identifier === 'SCORE') return 'lookup';
    if (r.t !== 'cond' || r.br.length !== 1 || r.br[0].rules.length !== 1) return null;
    const c = r.br[0].x, st = r.br[0].rules[0]; if (!c || st.t !== 'set' || st.id !== 'SCORE' || st.x?.q !== 'sum' || st.x.k[0]?.q !== 'variable' || st.x.k[0].a.identifier !== 'SCORE') return null;
    return ['not', 'match', 'equal', 'and'].includes(c.q) ? 'question' : null;
  };
  for (let i = 0; i < it.rp.rules.length; i++) { const r = it.rp.rules[i]; if (!shape(r, i)) { const row = rowOf(r); return `Row ${row?.no ?? i + 1} (${row ? rowSentence(it, row) : r.t}) is not one of the standard forms.`; } }
  return 'Every rule has a standard form, but together they differ from the Points sheet (for example the points or a question without a rule).';
}
// ---- layer transitions ---------------------------------------------------------------------------------------------
function cloneRules(rules) { return JSON.parse(JSON.stringify(rules), (k, v) => (k === 'u' ? uid() : v)); }
function standardTwin(it) {
  const t = JSON.parse(JSON.stringify({ qs: it.qs, decls: it.decls, adaptive: it.adaptive }));
  t.rp = { rules: JSON.parse(JSON.stringify(it.rp.rules)) }; t.file = it.file;
  if (countDrafts(it.rp.rules) || it.adaptive) return null;
  recognise(t);
  if (t.rp.mode === 'auto') return t;
  // equal to the template the standard scoring would write (one question, ADR 0029 §4)?
  const t2 = JSON.parse(JSON.stringify({ qs: it.qs, decls: it.decls, adaptive: it.adaptive })); t2.rp = { rules: [] }; t2.grade = [];
  for (const how of ['match', 'map', 'area']) { if (t2.qs.length !== 1) break; const q = t2.qs[0]; if (how === 'match' && !q.correct.length) continue; if (how === 'map' && !q.score.map) continue; if (how === 'area' && !q.score.area) continue; q.score.how = how; if (how === 'match') q.score.points = 1; const a = autoRp(t2); if (a.kind === 'template' && strip(templateRules(a.template)) === strip(it.rp.rules)) { t2.rp = { mode: 'auto', rules: [] }; return t2; } }
  return null;
}
const canGoBack = (it) => it.rp.mode === 'custom' && !!standardTwin(it);
function toCustom() {
  const it = cur();
  if (it.rp.mode === 'custom' && !it.rp.templateName) return;
  const rp = it.rp.templateName ? { template: it.rp.template, rules: [], kind: 'template' } : effectiveRp(it);
  openDialog({ title: 'Edit the rules yourself?', body: `<p>From now on you decide how the score is calculated, on the Rules sheet.</p><ul class="plain">
      <li>The editor writes the rules it uses now as your starting point${rp.kind === 'template' ? ` (the template ${h(rp.template.replace(/.*\//, '').replace('.xml', ''))}, written out)` : ''}. <b>The score does not change.</b></li>
      <li>New questions are <b>no longer added</b> to the score automatically.</li>
      <li><span class="mono">MAXSCORE</span> is no longer computed; you keep it up to date in Variables (the tester warns when a score goes above it).</li>
      <li>You can go back to standard scoring at any time; as long as your rules still do exactly the same, nothing is lost.</li></ul>`,
    buttons: [{ label: 'Edit rules myself', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    onAct: (act) => {
      if (act !== 'ok') return true;
      change(() => { const rules = rp.template ? cloneRules(templateRules(rp.template)) : cloneRules(rp.rules); it.rp = { mode: 'custom', rules }; it.grade = []; }, 'Scoring is now custom: new questions are not added to the score.');
      S.view = 'scoring'; S.sheet = 'rules'; ui(it).selRule = null; S.seen['custom-' + it.file] = true; S.dlgReturn = 'finput'; render(); return true;
    } });
}
function toAuto() {
  const it = cur(); const twin = standardTwin(it);
  if (twin) {
    change(() => { it.qs = twin.qs; it.grade = twin.grade || []; it.rp = { mode: 'auto', rules: [] }; }, 'Back to standard scoring. Your rules were exactly the standard ones, so nothing changed in the score.');
    S.focusAfter = 'sheettab-' + S.sheet; render(); return;
  }
  const env = envOf(it); const lost = it.rp.rules.map((r) => { const row = r.t === 'cond' ? { r, b: r.br[0] } : { r }; return rowSentence(it, row); });
  void env;
  const drafts = countDrafts(it.rp.rules);
  openDialog({ title: 'Back to standard scoring?', body: `<p>Your rules do something the standard scoring does not, so going back <b>replaces them</b>. This is what would go:</p><ol class="plain">${lost.map((s) => `<li>${h(s)}</li>`).join('')}</ol>${drafts ? `<p>Also ${drafts} draft${drafts > 1 ? 's' : ''} in recovery.</p>` : ''}<p>The standard scoring then adds up the points per question from the Points sheet. Edit › Undo (Ctrl+Z) brings your rules back.</p>`,
    buttons: [{ label: 'Replace my rules', act: 'ok', danger: true }, { label: 'Keep my rules', act: 'cancel', primary: true }],
    onAct: (act) => { if (act !== 'ok') return true; change(() => { it.rp = { mode: 'auto', rules: [] }; it.grade = []; }, 'Back to standard scoring; your rules were replaced (Ctrl+Z undoes).'); S.dlgReturn = 'sheettab-' + S.sheet; return true; } });
}

// ---- dialogs -------------------------------------------------------------------------------------------------------------
function openDialog(d) {
  S.dlg = d; S.dlgReturn = d.ret || document.activeElement?.dataset?.k || 'sheettab-' + S.sheet;
  let root = $('#dlgroot'); if (!root) { root = document.createElement('div'); root.id = 'dlgroot'; document.body.appendChild(root); }
  root.innerHTML = `<div class="scrim"><div class="dlg ${d.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="dlgtitle"${d.desc ? ' aria-describedby="dlgdesc"' : ''}><h2 id="dlgtitle">${h(d.title)}</h2><div class="dlgbody" id="dlgbody">${d.body}</div><div class="dlgbtns">${d.buttons.map((b) => `<button type="button" class="btn ${b.primary ? 'primary' : ''} ${b.danger ? 'danger' : ''}" data-dact="${b.act}">${h(b.label)}</button>`).join('')}</div></div></div>`;
  document.getElementById('app').setAttribute('aria-hidden', 'true'); document.getElementById('app').inert = true;
  d.init?.($('#dlgroot .dlg'));
  ($('#dlgroot [data-autofocus]') || $('#dlgroot .dlgbody input, #dlgroot .dlgbody select, #dlgroot .dlgbody [tabindex="0"]') || $('#dlgroot .btn.primary') || $('#dlgroot .btn')).focus();
}
function closeDialog() {
  const d = S.dlg; S.dlg = null; $('#dlgroot').innerHTML = ''; const app = document.getElementById('app'); app.removeAttribute('aria-hidden'); app.inert = false;
  S.focusAfter = S.dlgReturn; render(); void d;
}
function dlgAct(act) { const d = S.dlg; if (!d) return; const keep = d.onAct?.(act, $('#dlgroot .dlg')); if (keep !== false) closeDialog(); }

// Insert function (Shift+F3): search by plain name, formula name or QTI name; typed filter.
function expectedHere(it) {
  const row = selectedRow(it); const inp = $('#finput'); if (!row) return null;
  if (callAt(inp?.value || '', inp?.selectionStart ?? 0)) return null;
  if (row.b) return BOOL;
  const d = envOf(it).decl(row.r.id); return row.r.t === 'set' && d ? { b: d.b, c: d.c } : row.r.t === 'lookup' ? { b: 'num', c: 'single' } : null;
}
/** What the gap at the caret needs: inside a function its operand type, at the top the row's type. */
const OPND_T = { 'true/false': BOOL, number: { b: 'num', c: 'single' }, 'whole number': { b: 'integer', c: 'single' }, text: { b: 'string', c: 'single' }, 'time (seconds)': { b: 'duration', c: 'single' }, 'number or list of numbers': { b: 'num', c: 'any' } };
function slotWant(it, text, caret) {
  const c = callAt(text, caret);
  if (c) { const f = FN_BY_NAME.get(c.name); const o = OPND[f.q]; const ot = Array.isArray(o) ? o[c.arg - (f.idArg ? 1 : 0)] || o[o.length - 1] : o; return OPND_T[ot] || null; }
  return expectedHere(it);
}
function openInsertFunction() {
  const it = cur(); const row = selectedRow(it);
  if (S.view !== 'scoring' || S.sheet !== 'rules' || !editableRow(it, row)) { say(rulesReadOnly(it) ? 'Standard scoring: choose “Edit rules myself…” first' : 'Select a rule with a formula first'); render(); return; }
  const inp = $('#finput'); const text = inp.value; const caret = inp.selectionStart ?? text.length; const caretEnd = inp.selectionEnd ?? caret;
  const c = callAt(text, caret);
  if (c && document.activeElement === inp && /\(\s*\)?\s*$/.test(text.slice(0, caret)) === false && FN_BY_NAME.get(c.name)) return openArguments(text, caret);
  const want = slotWant(it, text, caret);
  const resultOf = (f) => { try { return f.sig(new Array(Math.max(1, f.ops[0])).fill(ANY), { a: { ...(f.fixed || {}) }, q: f.q, k: [] }, () => {}); } catch { return ANY; } };
  const all = [...readyValues(it).map((v) => ({ kind: 'value', label: v.label, text: v.text, type: v.type, g: 'item' })), ...FN.map((f) => ({ kind: 'fn', f, label: fnLabel(f), type: resultOf(f), g: f.g }))];
  const st = { q: '', cat: '', hide: false, sel: 0, list: [] };
  const why = (x) => (!x.f || x.f.item ? (want && !fits(x.type, want, false) ? `gives ${art(plainType(x.type))}` : '') : 'test scoring only');
  const filter = () => {
    const q = st.q.trim().toLowerCase();
    let l = all.filter((x) => (!st.cat || x.g === st.cat || (st.cat === 'item' && x.kind === 'value')) && (!st.hide || !why(x)));
    if (q) l = l.map((x) => ({ x, r: x.kind === 'value' ? (x.label.toLowerCase().includes(q) ? 50 : 0) : fnRank(x.f, q) })).filter((y) => y.r > 0).sort((a, b) => b.r - a.r).map((y) => y.x);
    st.list = l; st.sel = Math.min(st.sel, Math.max(0, l.length - 1));
    const firstOk = l.findIndex((x) => !why(x)); if (st.sel === 0 && firstOk > 0 && !q) st.sel = firstOk;
  };
  const draw = (dl) => {
    const ul = dl.querySelector('#fnlist'); const x = st.list[st.sel];
    let lastG = null;
    ul.innerHTML = st.list.map((y, i) => { const g = y.kind === 'value' ? 'From this item' : (GROUPS.find((gg) => gg[0] === y.g) || [, ''])[1]; const head = !st.q && g !== lastG ? `<li role="presentation" class="grp">${h(g)}</li>` : ''; lastG = g; const w = why(y); return `${head}<li role="option" id="fn-${i}" aria-selected="${i === st.sel}"${w ? ' aria-disabled="true"' : ''} data-fn="${i}"><span class="nm">${h(y.kind === 'value' ? '•' : y.f.f)}</span><span>${h(y.label)}${w ? ` <span class="why">— ${h(w)}</span>` : ''}</span></li>`; }).join('') || '<li role="option" aria-disabled="true" aria-selected="false">Nothing found. Try another word, or clear the filters.</li>';
    ul.setAttribute('aria-activedescendant', st.list.length ? 'fn-' + st.sel : '');
    dl.querySelector('#fninfo').innerHTML = !x ? '' : x.kind === 'value' ? `<div class="sig">${h(x.text)}</div><p style="margin:4px 0">A ready-made value from this item: ${h(x.label.toLowerCase())}. It gives ${art(plainType(x.type))}.</p>` : `<div class="sig">${signature(x.f)}</div><p style="margin:4px 0">${h(x.f.d)}</p><p style="margin:0" class="help">NULL: ${h(x.f.n)} · Group ${x.f.g}: ${h(GROUPS.find((g) => g[0] === x.f.g)[1])} · QTI: qti-${x.f.q}${x.f.fixed ? ` ${Object.entries(x.f.fixed).map(([k, v]) => `${k}="${v}"`).join(' ')}` : ''}</p>${x.f.item ? '' : '<p class="err-t" style="margin:4px 0 0">Only in test scoring (outcome processing, step 8). In an item it is an error (EXPR-02).</p>'}`;
    ul.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  };
  filter();
  openDialog({ title: 'Insert function', wide: true, body: `<p class="needed" id="needed"><b>Needed here:</b> ${want ? h(plainType(want)) + (want === BOOL ? ' (yes or no)' : '') : 'any value'}${row ? ` · row ${row.no}, ${h(rowLabel(row))}` : ''}</p>
      <div class="field"><label for="fsearch">Search</label><input class="inp" id="fsearch" type="text" data-autofocus placeholder="plain words, a function name or a QTI name, e.g. “at least”, “AND”, “qti-equal”" aria-controls="fnlist" aria-describedby="needed"></div>
      <div class="field"><label for="fcat">Category</label><span style="display:flex;gap:14px;align-items:center"><select class="sel" id="fcat"><option value="">All</option><option value="item">From this item</option>${GROUPS.map(([k, tt]) => `<option value="${k}">${k} · ${tt}</option>`).join('')}</select><label class="chk"><input type="checkbox" id="fhide">Hide what does not fit</label></span></div>
      <ul class="fnlist" id="fnlist" role="listbox" tabindex="0" aria-label="Values and functions"></ul><div class="fninfo" id="fninfo"></div>`,
    buttons: [{ label: 'OK', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    init: (dl) => {
      draw(dl);
      dl.querySelector('#fsearch').addEventListener('input', (e) => { st.q = e.target.value; st.sel = 0; filter(); draw(dl); });
      dl.querySelector('#fcat').addEventListener('change', (e) => { st.cat = e.target.value; st.sel = 0; filter(); draw(dl); });
      dl.querySelector('#fhide').addEventListener('change', (e) => { st.hide = e.target.checked; filter(); draw(dl); });
      const nav = (e) => { const n = st.list.length; if (!n) return; const k = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key]; if (k) { e.preventDefault(); st.sel = Math.max(0, Math.min(n - 1, st.sel + k)); draw(dl); } else if (e.key === 'Home' && e.target.id === 'fnlist') { st.sel = 0; draw(dl); } else if (e.key === 'End' && e.target.id === 'fnlist') { st.sel = n - 1; draw(dl); } };
      dl.querySelector('#fsearch').addEventListener('keydown', nav); dl.querySelector('#fnlist').addEventListener('keydown', nav);
      dl.querySelector('#fnlist').addEventListener('click', (e) => { const li = e.target.closest('[data-fn]'); if (li) { st.sel = +li.dataset.fn; draw(dl); } });
      dl.querySelector('#fnlist').addEventListener('dblclick', () => dlgAct('ok'));
    },
    onAct: (act) => {
      if (act !== 'ok') return true;
      const x = st.list[st.sel]; if (!x) return false;
      const w = why(x); if (w) { say(`${x.label} does not fit here: it ${w}; needed here: ${want ? plainType(want) : 'any value'}`); return false; }
      const ins = x.kind === 'value' ? x.text : `${x.f.f}()`;
      const text2 = text.slice(0, caret) + ins + text.slice(caretEnd);
      S.dlg = null; $('#dlgroot').innerHTML = ''; const app = document.getElementById('app'); app.inert = false; app.removeAttribute('aria-hidden');
      const inp2 = $('#finput'); inp2.value = text2; inp2.focus();
      const pos = x.kind === 'value' ? caret + ins.length : caret + x.f.f.length + 1; inp2.setSelectionRange(pos, pos); updateFbar(cur());
      if (x.kind === 'value') say(`Inserted: ${x.label}`); else openArguments(text2, pos);
      return false;
    } });
}
const OPND = { and: 'true/false', or: 'true/false', not: 'true/false', 'any-n': 'true/false', match: 'any value (both the same kind)', equal: 'number', 'equal-rounded': 'number', lt: 'number', lte: 'number', gt: 'number', gte: 'number', 'duration-lt': 'time (seconds)', 'duration-gte': 'time (seconds)', 'string-match': 'text', substring: 'text', 'pattern-match': 'text', 'is-null': 'any value', inside: 'point or list of points', sum: 'number or list of numbers', product: 'number or list of numbers', subtract: 'number', divide: 'number', power: 'number', 'integer-divide': 'whole number', 'integer-modulus': 'whole number', 'integer-to-float': 'whole number', round: 'number', 'round-to': 'number', truncate: 'number', min: 'number or list of numbers', max: 'number or list of numbers', gcd: 'whole number or list', lcm: 'whole number or list', 'math-operator': 'number', 'stats-operator': 'list of numbers', multiple: 'value or list (same kind)', ordered: 'value or ordered list', 'container-size': 'list', member: ['single value', 'list'], contains: ['list', 'list of the same kind'], delete: ['single value', 'list'], index: 'ordered list', random: 'list', repeat: 'value or ordered list', 'field-value': 'record', 'custom-operator': 'any value' };
/** Function arguments: one field per value and setting, with the expected type and the value with the current test answers. */
function innermostCall(n, caret) {
  let best = null;
  const walk = (x) => { if (x.s <= caret && caret <= x.e && (x.k.length || fnOf(x)?.ops[1] >= 0) && x.q !== 'base-value' && x.q !== 'variable') { best = x; } (x.k || []).forEach(walk); };
  walk(n); return best;
}
function openArguments(text, caret) {
  const it = cur(); let root;
  // An unfinished call such as AND() parses fine; anything else that does not parse cannot be shown as fields.
  try { root = parseFormula(text, true); } catch (e) { say(`Fix the formula first: ${e.message}`); render(); $('#finput')?.focus(); return; }
  const node = innermostCall(root, caret); if (!node) { say('Put the cursor inside a function first'); return; }
  const f = fnOf(node);
  const st = { args: node.k.map((c) => printFormula(c)), at: { ...node.a }, id: f.idArg ? node.a[f.idArg] : null };
  while (st.args.length < f.ops[0]) st.args.push('');
  const run = LAST_RUN?.file === it.file ? LAST_RUN.res : null; const rowU = ui(it).selRule;
  const valueOf = (src) => { if (!src.trim()) return ''; try { const n = parseFormula(src); if (!run) return ''; return '= ' + fmtValF(evaluateAt(run, rowU, n)); } catch (e) { return e instanceof FormulaError ? '⚠ ' + e.message : '= ?'; } };
  const vars = (kind) => [...it.qs.map((q) => [q.rid, `Question ${q.n}`]), ...(kind === 'any' ? it.decls.map((d) => [d.id, KIND_LABEL[d.kind]]) : [])];
  const draw = (dl) => {
    const opn = (i) => (f.opn[i] || (f.opn[0] ? `${f.opn[0]} ${f.ops[1] === Infinity ? i + 1 : ''}` : `Value ${i + 1}`)).trim();
    const otype = (i) => { const o = OPND[f.q]; return Array.isArray(o) ? o[i] || o[o.length - 1] : o || 'value'; };
    const argHtml = st.args.map((a, i) => `<div class="argrow"><label for="arg-${i}">${h(opn(i))}<span class="help" style="display:block">${h(otype(i))}</span></label><input class="inp mono" id="arg-${i}" type="text" value="${h(a)}" data-arg="${i}" spellcheck="false"><span class="val" id="argv-${i}">${h(valueOf(a))}</span>${f.ops[1] === Infinity && st.args.length > f.ops[0] ? `<button type="button" class="btn small" data-argdel="${i}" aria-label="Remove ${h(opn(i))}">${I.x}</button>` : '<span></span>'}</div>`).join('');
    const attrHtml = f.attrs.filter(([, , x = {}]) => !x.test || !f.item || true).map(([a, kind, x = {}]) => {
      const v = st.at[a] ?? '';
      const ctl = kind === 'enum' ? `<select class="sel" id="at-${a}" data-at="${a}"><option value="">${x.def ? `(default: ${x.def})` : x.req ? '(choose)' : '(none)'}</option>${x.v.map((o) => `<option${o === v ? ' selected' : ''}>${o}</option>`).join('')}</select>` : kind === 'bool' ? `<select class="sel" id="at-${a}" data-at="${a}"><option value="">${x.def ? `(default: ${x.def})` : '(choose)'}</option><option${v === 'true' ? ' selected' : ''}>true</option><option${v === 'false' ? ' selected' : ''}>false</option></select>` : `<input class="inp mono" id="at-${a}" type="text" value="${h(v)}" data-at="${a}" placeholder="${x.def ? 'default ' + x.def : x.req ? 'required' : ''}">`;
      return `<div class="argrow"><label for="at-${a}">${h(a)}${x.req ? ' *' : ''}</label>${ctl}<span class="help">${kind === 'varint' ? 'number or a variable name' : kind === 'varnum' ? 'number or a variable name' : x.help || ''}${x.deprecated ? 'deprecated' : ''}</span><span></span></div>`;
    }).join('');
    const idHtml = f.idArg ? `<div class="argrow"><label for="arg-id">Variable</label><select class="sel" id="arg-id" data-argid="1">${vars(f.q === 'variable' || f.q === 'default' ? 'any' : 'resp').map(([v, t]) => `<option value="${h(v)}"${v === st.id ? ' selected' : ''}>${h(v)} — ${h(t)}</option>`).join('')}</select><span></span><span></span></div>` : '';
    const n2 = build(); let res = '';
    if (n2) res = valueOf(printFormula(n2));
    dl.querySelector('#dlgbody').innerHTML = `<p style="margin:0 0 4px"><b class="mono">${f.f}</b> — ${h(f.label)} <span class="help">qti-${f.q}</span></p><p class="help" style="margin:0 0 10px">${h(f.d)} NULL: ${h(f.n)}</p>${idHtml}${argHtml}${f.ops[1] === Infinity ? `<p><button type="button" class="btn small" data-argadd="1">${I.plus}Add ${h((f.opn[0] || 'value').toLowerCase())}</button></p>` : ''}${attrHtml ? `<h3 style="margin:10px 0 6px;font-size:var(--qe-fs-ui)">Settings</h3>${attrHtml}` : ''}
      <p class="help" style="margin-top:10px">${run ? 'Values use the answers in Try scoring, at this rule.' : ''}</p><p style="margin:4px 0 0"><b>Formula result ${h(res || '')}</b></p><p class="err" id="argerr"></p>`;
  };
  const build = () => { try { const n = { q: node.q, a: {}, k: st.args.filter((a, i) => a.trim() || i < f.ops[0]).map((a) => parseFormula(a)) }; if (f.idArg) n.a[f.idArg] = st.id; if (f.fixed) Object.assign(n.a, f.fixed); for (const [a] of f.attrs) if ((st.at[a] ?? '') !== '') n.a[a] = st.at[a]; return n; } catch { return null; } };
  openDialog({ title: 'Function arguments', wide: true, body: '', buttons: [{ label: 'OK', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }], ret: 'finput',
    init: (dl) => {
      draw(dl);
      dl.addEventListener('input', (e) => { const t = e.target; if (t.dataset.arg !== undefined) { st.args[+t.dataset.arg] = t.value; const v = dl.querySelector('#argv-' + t.dataset.arg); if (v) v.textContent = valueOf(t.value); } if (t.dataset.at) st.at[t.dataset.at] = t.value; });
      dl.addEventListener('change', (e) => { const t = e.target; if (t.dataset.at) { st.at[t.dataset.at] = t.value; } if (t.dataset.argid) st.id = t.value; });
      dl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.argadd) { st.args.push(''); draw(dl); dl.querySelector('#arg-' + (st.args.length - 1)).focus(); } if (b.dataset.argdel !== undefined) { st.args.splice(+b.dataset.argdel, 1); draw(dl); dl.querySelector('#arg-0')?.focus(); } });
    },
    onAct: (act) => {
      if (act !== 'ok') return true;
      const n = build();
      if (!n) { const bad = st.args.findIndex((a) => { try { parseFormula(a); return false; } catch { return true; } }); $('#argerr').textContent = `Value ${bad + 1} is not a complete formula`; say(`Value ${bad + 1} is not a complete formula`); $('#arg-' + bad)?.setAttribute('aria-invalid', 'true'); $('#arg-' + bad)?.focus(); return false; }
      const printed = printFormula(n); const t2 = text.slice(0, node.s) + printed + text.slice(node.e);
      S.dlg = null; $('#dlgroot').innerHTML = ''; const app = document.getElementById('app'); app.inert = false; app.removeAttribute('aria-hidden');
      const inp = $('#finput'); inp.value = t2; inp.focus(); const p = node.s + printed.length; inp.setSelectionRange(p, p); updateFbar(cur());
      say('Arguments filled in; press Enter to keep the formula'); return false;
    } });
}
/** Evaluate formula: step through the selected formula with the test answers, like Excel's Evaluate Formula. */
function openEvaluate() {
  const it = cur(); const row = selectedRow(it);
  if (S.view !== 'scoring' || S.sheet !== 'rules' || !row || !rowTarget(row).x) { say('Select a rule with a formula on the Rules sheet first'); render(); return; }
  // The expression events of this one rule from the engine's trace (post-order); per path the last value.
  const run = runScoring(it, answersOf(it));
  const path = pathOfRow(run, row.u);
  if (path === undefined) { say('This rule is a draft: it is not run'); render(); return; }
  const x = parseFormula(printFormula(rowTarget(row).x));
  const nodes = exprPaths(x, path);
  const last = new Map(); for (const ev of run.events) if (ev.kind === 'expression' && nodes.has(ev.path)) last.set(ev.path, ev.value);
  const reached = last.size > 0;
  const order = []; const post = (n, p) => { const c = {}; (n.k || []).forEach((k) => { const e = 'qti-' + k.q; c[e] = (c[e] || 0) + 1; post(k, `${p}/${e}[${c[e]}]`); }); if (n.q !== 'base-value' && !hasRaw(n) && last.has(p)) order.push({ n, v: last.get(p) }); };
  post(x, `${path}/qti-${x.q}[1]`);
  const st = { i: 0, sub: new Map() };
  const draw = (dl) => {
    const done = st.i >= order.length; const nx = order[st.i]?.n;
    const sub = new Map(st.sub); if (nx) sub.set(nx, '\u0001' + printFormula(nx, st.sub) + '\u0002');
    const txt = done ? (st.sub.get(x) ?? printFormula(x)) : printFormula(x, sub);
    dl.querySelector('#evalbox').innerHTML = !reached ? h(printFormula(x)) : done ? `<span class="done">${h(txt)}</span>` : h(txt).replace('\u0001', '<u>').replace('\u0002', '</u>');
    const m = !reached ? 'This rule is not reached with these answers, so the engine did not work it out.' : done ? `Result: ${txt}${row.b ? (txt === 'TRUE' ? ' — the If is taken.' : ' — not TRUE, so the If is skipped (NULL counts as not true).') : '.'}` : `Step ${st.i + 1} of ${order.length}: the underlined part is worked out next.`;
    dl.querySelector('#evalmsg').textContent = m; say(m);
    dl.querySelector('[data-dact="ok"]').textContent = done ? 'Evaluate again' : 'Evaluate';
  };
  S.evalUsed = true;
  openDialog({ title: `Evaluate formula — row ${row.no}`, wide: true, body: `<p class="help" style="margin:0 0 8px">With the answers in Try scoring, at the moment this rule runs. Every value comes from the scoring engine (trace, ADR 0018).</p><div class="evalbox" id="evalbox" tabindex="0" aria-describedby="evalmsg" aria-label="Formula being evaluated"></div><p id="evalmsg"></p>`,
    buttons: [{ label: 'Evaluate', act: 'ok', primary: true }, { label: 'Close', act: 'cancel' }],
    init: (dl) => draw(dl),
    onAct: (act, dl) => { if (act !== 'ok') return true; if (st.i >= order.length) { st.i = 0; st.sub = new Map(); } else { const o = order[st.i]; st.sub.set(o.n, fmtValF(o.v)); st.i++; } draw(dl); return false; } });
}
function openNewVariable() {
  const it = cur();
  openDialog({ title: 'New variable', body: `<div class="field"><label for="nv-kind">Kind</label><select class="sel" id="nv-kind"><option value="outcome">Result (outcome): set by scoring</option><option value="template">Template value: set by template processing</option><option value="context">Context value: comes from outside</option></select></div>
      <div class="field"><label for="nv-id">Name</label><input class="inp mono" id="nv-id" type="text" value="" data-autofocus aria-describedby="nv-err"><span class="err" id="nv-err"></span></div>
      <div class="field"><label for="nv-bt">Type</label><select class="sel" id="nv-bt">${BASETYPES.map((b) => `<option value="${b}"${b === 'float' ? ' selected' : ''}>${plainType({ b, c: 'single' })}</option>`).join('')}</select></div>
      <div class="field"><label for="nv-c">How many values</label><select class="sel" id="nv-c"><option value="single">One value</option><option value="multiple">List</option><option value="ordered">Ordered list</option><option value="record">Record</option></select></div>`,
    buttons: [{ label: 'Add', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    onAct: (act) => {
      if (act !== 'ok') return true;
      const id = $('#nv-id').value.trim(); const all = [...it.qs.map((q) => q.rid), ...it.decls.map((d) => d.id), ...RESERVED];
      const err = !/^[A-Za-z_][\w.-]*$/.test(id) ? 'A name starts with a letter and has no spaces' : all.includes(id) ? `${id} already exists` : '';
      if (err) { $('#nv-err').textContent = err; $('#nv-id').setAttribute('aria-invalid', 'true'); $('#nv-id').focus(); return false; }
      const kind = $('#nv-kind').value; const c = $('#nv-c').value; const b = c === 'record' ? undefined : $('#nv-bt').value;
      change(() => it.decls.push({ kind, id, b, c, a: { identifier: id, cardinality: c, ...(b ? { 'base-type': b } : {}) }, def: null }), `Added ${id}`);
      ui(it).selDecl = id; S.dlgReturn = 'decl-' + id; return true;
    } });
}
function gradeRows(max) { const m = Math.max(1, Math.round(max)); const out = []; for (let s = m; s >= 0; s--) out.push({ src: String(s), tgt: (Math.round((1 + 9 * s / m) * 10) / 10).toFixed(1) }); return out; }
function openGrade() {
  const it = cur(); const max = it.rp.mode === 'auto' ? computedMax(it) ?? 1 : +(outcome(it, 'MAXSCORE')?.def?.[0]?.text ?? 1);
  const rows = gradeRows(max);
  openDialog({ title: 'Add a grade', body: `<p class="help" style="margin-top:0">A grade is a result looked up in a conversion table from the score: the first row whose “from” the score reaches wins. The table below starts from the Dutch rule 1 + 9 × score / maximum (maximum ${fmtNum(max)}); change it as you like afterwards in Variables.</p>
      <div class="field"><label for="g-id">Name</label><input class="inp mono" id="g-id" type="text" value="${outcome(it, 'GRADE') ? 'GRADE_2' : 'GRADE'}" data-autofocus aria-describedby="g-err"><span class="err" id="g-err"></span></div>
      <div class="field"><label for="g-from">Looked up from</label><select class="sel" id="g-from">${it.decls.filter((d) => d.kind === 'outcome' && NUM.includes(d.b)).map((d) => `<option${d.id === 'SCORE' ? ' selected' : ''}>${h(d.id)}</option>`).join('')}</select></div>
      <table class="t"><caption class="sr">Starting table</caption><thead><tr><th scope="col" class="n">Score at least</th><th scope="col" class="n">Grade</th></tr></thead><tbody>${rows.map((r) => `<tr><td class="n">${r.src}</td><td class="n">${r.tgt}</td></tr>`).join('')}</tbody></table>
      <p class="help">${it.rp.mode === 'auto' ? 'Standard scoring stays: the look-up comes after the score (proposed addition to ADR 0029: a “grade tail”).' : 'A “Look up” rule is added at the end of your rules.'}</p>`,
    buttons: [{ label: 'Add grade', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    onAct: (act) => {
      if (act !== 'ok') return true;
      const id = $('#g-id').value.trim(); const from = $('#g-from').value;
      if (!/^[A-Za-z_][\w.-]*$/.test(id) || [...it.qs.map((q) => q.rid), ...it.decls.map((d) => d.id)].includes(id)) { $('#g-err').textContent = 'Choose a new name without spaces'; $('#g-id').setAttribute('aria-invalid', 'true'); $('#g-id').focus(); return false; }
      change(() => {
        it.decls.push({ kind: 'outcome', id, b: 'float', c: 'single', a: { identifier: id, cardinality: 'single', 'base-type': 'float', view: 'candidate', interpretation: 'Grade from 1 to 10', 'normal-minimum': '1', 'normal-maximum': '10' }, def: null, table: { kind: 'interpolation', def: '1', entries: rows.map((r) => ({ src: r.src, tgt: r.tgt })) } });
        if (it.rp.mode === 'auto' && from === 'SCORE') it.grade = [...(it.grade || []), id];
        else if (it.rp.mode === 'custom') it.rp.rules.push({ u: uid(), t: 'lookup', id, x: V(from) });
        else it.rp = { mode: 'custom', rules: [...cloneRules(effectiveRp(it).rules), { u: uid(), t: 'lookup', id, x: V(from) }] };
      }, `Added ${id} with a conversion table and a look-up rule`);
      ui(it).selDecl = id; S.dlgReturn = 'decl-' + id; return true;
    } });
}
function openKeys() {
  openDialog({ title: 'Keyboard shortcuts', body: `<table class="t"><tbody>${[['Ctrl+PageDown / Ctrl+PageUp', 'Next / previous sheet'], ['F6 / Shift+F6', 'Next / previous area'], ['F10', 'Menu'], ['Arrow keys (rules)', 'Move between rules; Right/Left open and close'], ['Enter or F2', 'Edit the formula of the rule'], ['Enter / Esc (formula bar)', 'Keep / cancel the formula'], ['Tab (formula bar, suggestions open)', 'Accept the suggestion'], ['Shift+F3', 'Insert function, or the arguments of the function at the cursor'], ['Insert', 'Add a rule (menu of rule kinds)'], ['Shift+Up / Down', 'Select more rules at the same level'], ['Ctrl+Shift+I', 'Put the selected rules under “Otherwise” of a new If'], ['Ctrl+Shift+R', 'Read the rule aloud'], ['F8', 'Go to the next problem'], ['Delete', 'Delete the rule'], ['Alt+Shift+Up / Down', 'Move the rule'], ['Alt+Shift+Right / Left', 'Move into the If above / out of it'], ['F9', 'Check: say the score of the answers in Try scoring'], ['Ctrl+Z / Ctrl+Y', 'Undo / redo']].map(([k, v]) => `<tr><th scope="row" class="mono">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`, buttons: [{ label: 'Close', act: 'cancel', primary: true }] });
}

// ---- Try scoring (score tester) -------------------------------------------------------------------------------------
function answersOf(it) { return (S.answers[it.file] ||= {}); }
function tryPane(it) {
  const A = answersOf(it); const res = LAST_RUN.res;
  const seen = (S.seen['max-' + it.file] ||= 0); const sc = res.outcomes.SCORE; const scv = sc && sc.cardinality === 'single' ? sc.value : null;
  if (typeof scv === 'number' && scv > seen) S.seen['max-' + it.file] = scv;
  const mx = outcome(it, 'MAXSCORE'); const mxv = mx?.def?.[0] ? +mx.def[0].text : null;
  noteTrace(it, res);
  const qset = it.qs.map((q) => {
    const a = A[q.rid]; let inp = '';
    if (q.kind === 'choice' && q.card === 'single') inp = [...q.choices.map((c) => `<label class="opt"><input type="radio" name="t-${q.rid}" value="${h(c.id)}" data-ans="${q.rid}" data-k="t-${q.rid}-${h(c.id)}"${a === c.id ? ' checked' : ''}>${h(c.text)}</label>`), `<label class="opt"><input type="radio" name="t-${q.rid}" value="" data-ans="${q.rid}" data-k="t-${q.rid}-none"${!a ? ' checked' : ''}><span class="muted">No answer</span></label>`].join('');
    else if (q.kind === 'choice') inp = q.choices.map((c) => `<label class="opt"><input type="checkbox" value="${h(c.id)}" data-ansm="${q.rid}" data-k="t-${q.rid}-${h(c.id)}"${(a || []).includes(c.id) ? ' checked' : ''}>${h(c.text)}</label>`).join('');
    else if (q.kind === 'select-point') { const [x0, y0] = (a || '').split(' '); const x = A['_x_' + q.rid] ?? x0; const y = A['_y_' + q.rid] ?? y0; inp = `<span class="row-flex" style="margin:0"><label>x <input class="num" type="text" value="${h(x || '')}" data-ansx="${q.rid}" data-k="t-${q.rid}-x"></label><label>y <input class="num" type="text" value="${h(y || '')}" data-ansy="${q.rid}" data-k="t-${q.rid}-y"></label></span>`; }
    else inp = `<input class="inp" type="text" value="${h(a ?? '')}" data-ans="${q.rid}" data-k="t-${q.rid}" aria-label="Answer to question ${q.n}"${q.kind === 'slider' ? ` inputmode="numeric" placeholder="${q.lo}–${q.hi}"` : ''}>`;
    return `<fieldset><legend>Question ${q.n}</legend><div class="help" style="margin-bottom:4px">${h(q.prompt)}</div>${inp}${res.bad.includes(q) ? `<div class="err">Not ${art(plainType({ b: q.bt, c: 'single' }))}: a player would not accept this.</div>` : ''}</fieldset>`;
  }).join('');
  const outs = Object.entries(res.outcomes);
  const warn = [];
  if (scv !== null && mxv !== null && scv > mxv) warn.push(`<div class="warnbox" role="status">SCORE ${fmtVal(sc)} is higher than MAXSCORE ${fmtNum(mxv)}. ${it.rp.mode === 'custom' ? `<button type="button" class="btn small" data-fixmax="${scv}" data-k="fixmax">Set MAXSCORE to ${fmtNum(scv)}</button>` : ''}</div>`);
  if (res.errors.length) warn.push(`<div class="errbox">${res.errors.map((e) => h(e.msg)).join('<br>')}</div>`);
  const drafts = countDrafts(it.rp.rules);
  if (drafts) warn.push(`<div class="warnbox">${drafts} draft rule${drafts > 1 ? 's are' : ' is'} not run: drafts are not in the file.</div>`);
  const tests = it.tests || [];
  const testRows = tests.map((t, i) => { const r = runScoring(it, t.answers).outcomes.SCORE; const now = fmtVal(r); return `<tr><th scope="row">${h(t.name || `Student ${String.fromCharCode(65 + i)}`)}</th><td>${h(Object.entries(t.answers).filter(([k]) => !k.startsWith('_')).map(([k, v]) => `${k.replace('RESPONSE', 'Q').replace('Q_', 'Q')}: ${Array.isArray(v) ? v.join('+') : v || '—'}`).join(', '))}</td><td class="n mono">${h(t.expect)}</td><td class="n mono">${h(now)}</td><td>${now === t.expect ? '<span class="ok-t">✓ same</span>' : '<span class="err-t">✗ changed</span>'}</td><td><button type="button" class="btn small" data-tdel="${i}" data-k="tdel-${i}" aria-label="Remove test ${i + 1}">${I.x}</button></td></tr>`; }).join('');
  return `<div class="try"><p class="help" style="margin-top:0">Answer as a student would. The score is worked out at once by the scoring engine, rule by rule; the Rules sheet shows what each rule did.</p>
    ${qset}<div class="row-flex" style="margin:0"><button type="button" class="btn" data-act="t-correct" data-k="t-correct">Use correct answers</button><button type="button" class="btn" data-act="t-clear" data-k="t-clear">Clear</button></div>
    <div class="result" role="group" aria-label="Result"><table><tbody>${outs.map(([k, v]) => `<tr data-out="${h(k)}"${k === 'SCORE' ? ' class="big"' : ''}><th scope="row">${h(k)}</th><td>${h(fmtVal(v))}</td></tr>`).join('')}</tbody></table></div>
    ${warn.join('')}
    <div class="row-flex" style="margin:0 0 10px"><button type="button" class="btn" data-act="t-run" data-k="t-run">${I.play}Check (F9)</button><button type="button" class="btn" data-act="evaluate" data-k="t-eval">${I.step}Evaluate selected rule…</button>${S.sheet === 'rules' ? '<button type="button" class="btn" data-act="t-goto" data-k="t-goto">Go to the rule that set SCORE last</button>' : ''}</div>
    <h3 style="font-size:var(--qe-fs-ui);margin:12px 0 4px">Example students</h3><p class="help" style="margin:0 0 6px">Save answer sets as example students. On the Rules sheet each gets a column that shows what every rule does for them; after a change you see at once whether a score changed. Stored with the editor project, not in the QTI.</p>
    ${tests.length ? `<table class="t tests"><thead><tr><th scope="col">Student</th><th scope="col">Answers</th><th scope="col" class="n">Expected</th><th scope="col" class="n">Now</th><th scope="col">Check</th><th scope="col"><span class="sr">Remove</span></th></tr></thead><tbody>${testRows}</tbody></table>` : ''}
    <button type="button" class="btn small" data-act="t-save" data-k="t-save">${I.plus}Save these answers as an example student</button></div>`;
}
function noteTrace(it, res) {
  if (it.file !== 'two-questions.xml' || it.rp.mode !== 'custom') return;
  const top = it.rp.rules[0]; if (!top || top.t !== 'cond') return;
  for (const b of top.br) if (res.trace.get(b.u)?.st === 'taken') S.seen['branch-' + b.t] = true;
}

// ---- paths -----------------------------------------------------------------------------------------------------------
function checkPaths() {
  const by = (f) => S.items.find((x) => x.file === f);
  const p = {};
  const pl = by('planets.xml'); p.p1 = pl && pl.qs[0].score.how === 'map' && computedMax(pl) === 2 && pl.rp.mode === 'auto';
  const hf = by('half.xml'); p.p2 = hf && hf.qs[0].score.how === 'margin' && +hf.qs[0].score.margin.tol === 0.5;
  const tq = by('two-questions.xml');
  p.p3 = tq && S.seen['custom-two-questions.xml'];
  const top = tq?.rp.mode === 'custom' && tq.rp.rules[0];
  p.p4 = !!(top && top.t === 'cond' && top.br[0].x?.q === 'and' && top.br[0].x.k.length === 2 && top.br[0].rules[0]?.t === 'set' && top.br[0].rules[0].x?.text === '3.0' && top.br[1]?.t === 'else' && top.br[1].rules.length === 3 && outcome(tq, 'MAXSCORE')?.def?.[0]?.text === '3');
  p.p5 = !!(tq && outcome(tq, 'GRADE')?.table && JSON.stringify(tq.rp.rules).includes('"lookup"'));
  p.p6 = !!(p.p4 && S.seen['branch-if'] && S.seen['branch-else'] && S.evalUsed);
  for (const k of Object.keys(p)) $('#' + k)?.classList.toggle('done', !!p[k]);
}
function allProblems(it) {
  let err = 0, warn = 0;
  for (const d of it.decls) for (const p of declProblems(it, d)) p.sev === 'warning' ? warn++ : err++;
  { const { rows } = rowsOf(it); for (const row of rows) { const pr = rowProblems(it, row); for (const e of pr.errs) if (e.rule !== 'DRAFT' && e.rule !== 'EXT') e.sev === 'warning' ? warn++ : err++; } }
  if (adaptProblem(it)) warn++;
  return { err, warn };
}

// ---- files --------------------------------------------------------------------------------------------------------------
const SAMPLE_FILES = ['planets.xml', 'half.xml', 'two-questions.xml', 'map.xml', 'every-expression.xml'];
function openFile(f) { S.menu = null; let i = S.items.findIndex((x) => x.file === f); if (i < 0) { S.items.push(readItem(SAMPLES[f], f)); i = S.items.length - 1; } S.cur = i; S.focusAfter = 'doc-' + i; say(`Opened ${f} — scoring: ${modeText(S.items[i])}`); render(); }
function save() { const it = cur(); S.saved[it.file] = writeItem(it); const d = countDrafts(it.rp.rules); say(`Saved ${it.file}${d ? ` (${d} draft${d > 1 ? 's' : ''} kept in recovery, not in the file)` : ''}`); render(); }

// ---- events -----------------------------------------------------------------------------------------------------------
function onClick(e) {
  const t = e.target.closest('button, [data-row], [data-ac], .tw, [data-q], li[data-fn]'); if (!t) { if (S.menu !== null && !e.target.closest('#menubar')) closeMenu(false); return; }
  const it = cur(); const d = t.dataset;
  if (t.closest('#dlgroot')) { if (d.dact) dlgAct(d.dact); return; }
  if (d.menu !== undefined) { S.menu === +d.menu ? closeMenu() : openMenu(+d.menu); return; }
  if (d.mi) { const [i, j] = d.mi.split(':').map(Number); const item = MENUS()[i][1][j]; S.menu = null; renderMenubar(); item[1](); return; }
  if (S.menu !== null) closeMenu(false);
  if (d.ac !== undefined) { AC.idx = +d.ac; acceptAc(); $('#finput').focus(); return; }
  if (d.doc !== undefined) { S.cur = +d.doc; render(); return; }
  if (d.view) return setView(d.view);
  if (d.sheet) { S.sheet = d.sheet; render(); return; }
  if (d.door !== undefined) return openDoor(+d.door);
  if (d.doorItem !== undefined) { ui(it).selQ = +d.doorItem; return setView('item'); }
  if (d.gopoints) { S.sheet = 'points'; ui(it).openQ.add(d.gopoints); S.focusAfter = 'how-' + d.gopoints; render(); return; }
  if (d.q !== undefined && !e.target.closest('button')) { ui(it).selQ = +d.q; render(); return; }
  if (d.tw) { S.collapsed.has(d.tw) ? S.collapsed.delete(d.tw) : S.collapsed.add(d.tw); ui(it).selRule = d.tw; S.focusAfter = 'row-' + d.tw; render(); return; }
  if (d.row !== undefined && !e.target.closest('button')) { if (ui(it).selRule !== d.row) { const inp = $('#finput'); if (inp && document.activeElement === inp) commitFormula(it); ui(it).selRule = d.row; S.focusAfter = 'row-' + d.row; render(); } return; }
  if (d.openq) { const s = ui(it).openQ; s.has(d.openq) ? s.delete(d.openq) : s.add(d.openq); render(); return; }
  if (d.decl) { ui(it).selDecl = d.decl; render(); return; }
  if (d.split) return splitCondition(d.split);
  if (d.fixwrap) { const [u, fn] = d.fixwrap.split('|'); ui(it).selRule = u; const row = selectedRow(it); change(() => { const tt = locate(it.rp.rules, u); const x = (tt.b || tt.r).x; (tt.b || tt.r).x = { q: fn === 'TOFLOAT' ? 'integer-to-float' : 'round', a: {}, k: [x] }; }, `Wrapped in ${fn}()`); void row; return; }
  if (d.fixmax) { change(() => { const m = outcome(it, 'MAXSCORE'); m.def = [{ text: fmtNum(+d.fixmax), a: {} }]; const s = outcome(it, 'SCORE'); s.a['normal-maximum'] = fmtNum(+d.fixmax); }, `MAXSCORE and the normal maximum of SCORE set to ${fmtNum(+d.fixmax)}`); return; }
  if (d.madd) { change(() => it.qs.find((q) => q.rid === d.madd).score.map.entries.push({ key: '', val: '1' }), 'Answer row added'); S.focusAfter = `mkey-${d.madd}-${it.qs.find((q) => q.rid === d.madd).score.map.entries.length - 1}`; render(); return; }
  if (d.mdel) { const [R, i] = d.mdel.split('|'); change(() => it.qs.find((q) => q.rid === R).score.map.entries.splice(+i, 1), 'Answer removed'); S.focusAfter = `madd-${R}`; render(); return; }
  if (d.asel) { const [, i] = d.asel.split('|'); ui(it).selArea = +i; ui(it).pen && (ui(it).pen.pts = []); S.focusAfter = 'pic-' + d.asel.split('|')[0]; render(); return; }
  if (d.adel) { const [R, i] = d.adel.split('|'); change(() => it.qs.find((q) => q.rid === R).score.area.entries.splice(+i, 1), 'Area removed'); ui(it).selArea = null; S.focusAfter = 'pic-' + R; render(); return; }
  if (d.aadd_unused) { const [R, shape] = d.aadd.split('|'); const q = it.qs.find((x) => x.rid === R); change(() => q.score.area.entries.push({ shape, coords: shape === 'circle' ? `${q.w / 2},${q.h / 2},20` : `${q.w / 2 - 30},${q.h / 2 - 20},${q.w / 2 + 30},${q.h / 2 + 20}`, val: '1' }), `${shape} added in the middle; move it with the arrow keys`); ui(it).selArea = q.score.area.entries.length - 1; S.focusAfter = 'pic-' + R; render(); return; }
  if (d.addtable) { change(() => { const v = it.decls.find((x) => x.id === d.addtable); v.table = { kind: 'interpolation', def: undefined, entries: [{ src: '0', tgt: '0' }] }; }, 'Conversion table added'); S.focusAfter = 'te-src-0'; render(); return; }
  if (d.teadd) { const v = it.decls.find((x) => x.id === ui(it).selDecl); change(() => v.table.entries.push({ src: '', tgt: '' }), 'Row added'); S.focusAfter = `te-src-${v.table.entries.length - 1}`; render(); return; }
  if (d.tedel !== undefined) { const v = it.decls.find((x) => x.id === ui(it).selDecl); change(() => v.table.entries.splice(+d.tedel, 1), 'Row removed'); S.focusAfter = 'te-add'; render(); return; }
  if (d.tesort) { const v = it.decls.find((x) => x.id === ui(it).selDecl); change(() => v.table.entries.sort((a, b) => +b.src - +a.src), 'Sorted from high to low'); return; }
  if (d.tdel !== undefined) { change(() => it.tests.splice(+d.tdel, 1), 'Test removed'); S.focusAfter = 't-save'; render(); return; }
  if (d.dact) return dlgAct(d.dact);
  if (d.act) return act(d.act, t);
}
function act(a, t) {
  const it = cur();
  if (t?.getAttribute('aria-disabled') === 'true') { say(rulesReadOnly(it) ? 'Standard scoring: choose “Edit rules myself…” first' : 'Not available here'); render(); return; }
  if (a === 'door') return openDoor(ui(it).selQ ?? 0);
  if (a === 'tocustom') return toCustom();
  if (a === 'toauto') return toAuto();
  if (a === 'gorules') { S.view = 'scoring'; S.sheet = 'rules'; S.focusAfter = 'sheettab-rules'; render(); return; }
  if (a.startsWith('add-')) return addRule(a.slice(4));
  if (a.startsWith('mv-')) return moveRule(a.slice(3));
  if (a === 'del') return deleteRule();
  if (a === 'wrap') return wrapInIf();
  if (a === 'readaloud') return readAloud(ui(it).selRule);
  if (a === 'nextprob') return nextProblem();
  if (a === 't-run') { const r = LAST_RUN?.res || runScoring(it, answersOf(it)); say(Object.entries(r.outcomes).slice(0, 4).map(([k, v]) => `${k} ${fmtVal(v)}`).join(', ')); render(); return; }
  if (a === 't-goto') { const r = runScoring(it, answersOf(it)); const ev = [...r.events].reverse().find((e) => e.kind === 'rule' && e.assigned?.variable === 'SCORE'); const u = ev && r.pm.get(ev.path)?.u; if (!u) { say('No rule set SCORE with these answers'); render(); return; } S.collapsed.clear(); ui(it).selRule = u; S.focusAfter = 'row-' + u; say(`Row ${rowsOf(it).rows.find((x) => x.u === u)?.no}: the last rule that set SCORE`); render(); return; }
  if (a === 'adaptfix') { change(() => it.rp.rules.push({ u: uid(), t: 'set', id: 'completionStatus', x: BV('identifier', 'completed') }), 'Added at the end: completionStatus becomes completed'); return; }
  if (a === 'exp-all') { S.collapsed.clear(); render(); return; }
  if (a === 'col-all') { rowsOf(it).rows.filter((r) => r.kids).forEach((r) => S.collapsed.add(r.u)); const top = rowsOf(it).rows.find((r) => r.u === ui(it).selRule) ? ui(it).selRule : rowsOf(it).rows[0]?.u; ui(it).selRule = top; render(); return; }
  if (a === 'sentences') { S.sentences = !S.sentences; render(); return; }
  if (a === 'fx') return openInsertFunction();
  if (a === 'evaluate') return openEvaluate();
  if (a === 'fok') { commitFormula(it, { back: true }); return; }
  if (a === 'fcancel') { S.focusAfter = 'row-' + ui(it).selRule; render(); return; }
  if (a === 'newvar') return openNewVariable();
  if (a === 'grade') return openGrade();
  if (a === 'delvar') { const id = ui(it).selDecl; const d = it.decls.find((x) => x.id === id); if (!d || (it.rp.mode === 'auto' && (id === 'SCORE' || id === 'MAXSCORE'))) { say('This variable cannot be deleted here'); render(); return; } change(() => { it.decls = it.decls.filter((x) => x !== d); it.grade = (it.grade || []).filter((g) => g !== id); }, `Deleted ${id}; rules that use it now show an error (Ctrl+Z undoes)`); ui(it).selDecl = 'SCORE'; S.focusAfter = 'decl-SCORE'; render(); return; }
  if (a === 't-correct') { const A = answersOf(it); for (const q of it.qs) { A[q.rid] = q.card === 'single' ? q.correct[0] ?? '' : [...q.correct]; delete A['_x_' + q.rid]; delete A['_y_' + q.rid]; } say('Correct answers filled in'); render(); return; }
  if (a === 't-clear') { S.answers[it.file] = {}; say('Answers cleared'); render(); return; }
  if (a === 't-save') { const res = runScoring(it, answersOf(it)); const n = (it.tests || []).length; change(() => (it.tests ||= []).push({ name: `Student ${String.fromCharCode(65 + n)}`, answers: JSON.parse(JSON.stringify(answersOf(it))), expect: fmtVal(res.outcomes.SCORE) }), `Saved as Student ${String.fromCharCode(65 + n)}: a column on the Rules sheet`); return; }
}
function onChange(e) {
  const t = e.target; const it = cur(); const d = t.dataset;
  if (t.closest('#dlgroot')) return;
  const q = (rid) => it.qs.find((x) => x.rid === rid);
  const num = (v) => v.trim().replace(',', '.');
  if (d.how) { const qq = q(d.how); const v = t.value; ui(it).openQ.add(d.how); change(() => {
    const s = qq.score; s.how = v;
    if (v === 'map' && !s.map) s.map = qq.kind === 'choice' ? { def: '0', entries: qq.choices.filter((c) => qq.correct.includes(c.id)).map((c) => ({ key: c.id, val: '1' })), ...(qq.card !== 'single' ? { lower: '0' } : {}) } : { def: '0', entries: qq.correct.map((c) => ({ key: c, val: '1', ...(qq.bt === 'string' ? { cs: 'false' } : {}) })) };
    if (v === 'margin' && !s.margin) s.margin = { mode: 'absolute', tol: '', lo: true, hi: true };
    if (v === 'range' && !s.range) s.range = { lo: +qq.correct[0] - 5, hi: +qq.correct[0] + 5 };
    if (v === 'area' && !s.area) s.area = { def: '0', upper: '1', entries: [] };
    if (v === 'external') s.ext ||= 'human';
  }, `Question ${qq.n}: ${howOptions(qq).find((o) => o[0] === v)[1]}`); return; }
  if (d.pts) { const v = num(t.value); if (isNaN(+v) || v === '') { t.setAttribute('aria-invalid', 'true'); say('Points must be a number'); return; } change(() => { q(d.pts).score.points = +v; }, `Question ${q(d.pts).n}: ${v} points`); return later(); }
  if (d.ext) { change(() => { q(d.ext).score.ext = t.value; }); return later(); }
  if (d.mmode) { change(() => { q(d.mmode).score.margin.mode = t.value; }); return later(); }
  if (d.mtol) { change(() => { q(d.mtol).score.margin.tol = num(t.value); }, `Margin ±${num(t.value)}`); return later(); }
  if (d.medge) { change(() => { const m = q(d.medge).score.margin; m.lo = m.hi = t.checked; }); return later(); }
  if (d.rlo || d.rhi) { change(() => { const s = q(d.rlo || d.rhi).score; s.range[d.rlo ? 'lo' : 'hi'] = +num(t.value); }); return later(); }
  if (d.mval) { const [R, key] = d.mval.split('|'); const m = q(R).score.map; const v = num(t.value); change(() => {
    if (key.startsWith('#')) { m.entries[+key.slice(1)].val = v || '0'; return; }
    const e = m.entries.find((x) => x.key === key); if (v === '') m.entries = m.entries.filter((x) => x.key !== key); else if (e) e.val = v; else m.entries.push({ key, val: v });
    const order = q(R).choices.map((c) => c.id); m.entries.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  }, `Points ${v || 'other'}`); return later(); }
  if (d.mkey) { const [R, i] = d.mkey.split('|'); change(() => { q(R).score.map.entries[+i].key = t.value.trim(); }); return later(); }
  if (d.mcs) { const [R, i] = d.mcs.split('|'); change(() => { q(R).score.map.entries[+i].cs = t.checked ? 'true' : 'false'; }); return later(); }
  for (const [k, f] of [['mdef', 'def'], ['mlo', 'lower'], ['mhi', 'upper']]) if (d[k]) { const qq = q(d[k]); const m = qq.score.how === 'area' ? qq.score.area : qq.score.map; const v = num(t.value); change(() => { if (v === '' && f !== 'def') delete m[f]; else m[f] = v || '0'; }); return later(); }
  if (d.acoords) { const [R, i] = d.acoords.split('|'); change(() => { q(R).score.area.entries[+i].coords = t.value.replace(/\s+/g, ''); }); return later(); }
  if (d.ashape) { const [R, i] = d.ashape.split('|'); change(() => reshape(q(R).score.area.entries[+i], t.value), `Area ${+i + 1} is now a ${t.value}`); return later(); }
  if (d.aval) { const [R, i] = d.aval.split('|'); change(() => { q(R).score.area.entries[+i].val = num(t.value) || '0'; }); return later(); }
  // variables
  const decl = it.decls.find((x) => x.id === ui(it).selDecl);
  if (d.df && decl) { const v = t.value; change(() => {
    if (d.df === 'id') { const old = decl.id; const nv = v.trim(); decl.id = nv; decl.a.identifier = nv; renameVar(it.rp.rules, old, nv); it.grade = (it.grade || []).map((g) => (g === old ? nv : g)); ui(it).selDecl = nv; }
    if (d.df === 'b') { decl.b = v || undefined; if (v) decl.a['base-type'] = v; else delete decl.a['base-type']; }
    if (d.df === 'c') { decl.c = v; decl.a.cardinality = v; if (v === 'record') { delete decl.b; delete decl.a['base-type']; } }
    if (d.df === 'def') { decl.def = v.trim() === '' ? null : v.split(',').map((x) => ({ text: x.trim(), a: {} })); if (decl.id === 'MAXSCORE' && it.rp.mode === 'custom') { const sc = outcome(it, 'SCORE'); if (sc) { if (decl.def) sc.a['normal-maximum'] = decl.def[0].text; else delete sc.a['normal-maximum']; } } }
    if (d.df === 'defInterp') decl.defInterp = v || undefined;
  }, d.df === 'id' ? 'Renamed in the declaration and in every rule' : ''); S.focusAfter = d.df === 'id' ? 'v-id' : null; return later(); }
  if (d.dfa && decl) { change(() => { const v = t.type === 'checkbox' ? (t.checked ? 'true' : undefined) : t.value.trim(); if (v === undefined || v === '') delete decl.a[d.dfa]; else decl.a[d.dfa] = v; }); return later(); }
  if (d.viewOf && decl) { change(() => { const set = new Set((decl.a.view || '').split(/\s+/).filter(Boolean)); t.checked ? set.add(d.viewOf) : set.delete(d.viewOf); const v = VIEWS.filter((x) => set.has(x)).join(' '); if (v) decl.a.view = v; else delete decl.a.view; }); return later(); }
  if (d.qf) { const [f, R] = d.qf.split('|'); change(() => { const qq = q(R); if (f === 'prefill') qq.prefill = t.value.trim() ? t.value.split(',').map((x) => x.trim()) : null; else qq[f] = t.value || undefined; }); return later(); }
  if (d.te) { const [f, i] = d.te.split('|'); change(() => { const en = decl.table.entries[+i]; if (f === 'incl') { if (t.checked) delete en.incl; else en.incl = 'false'; } else en[f] = num(t.value); }); return later(); }
  if (d.tedef) { change(() => { decl.table.def = num(t.value) || undefined; }); return later(); }
  if (d.grouplabel) { change(() => { locate(it.rp.rules, d.grouplabel).r.label = t.value.replace(/--+/g, '-').trim() || undefined; }, 'Group named'); return later(); }
  if (d.adaptive !== undefined) { const on = t.checked; change(() => { it.adaptive = on; if (on && it.rp.mode === 'auto') { const rp = effectiveRp(it); it.rp = { mode: 'custom', rules: rp.template ? cloneRules(templateRules(rp.template)) : cloneRules(rp.rules) }; it.grade = []; } }, on ? 'This item is now adaptive: scoring becomes custom. Add a hint button instead if you only want hints. Ctrl+Z undoes.' : 'This item is no longer adaptive'); return later(); }
  if (d.namebox) { change(() => { locate(it.rp.rules, d.namebox).r.id = t.value; }, `This rule now sets ${t.value}`); return later(); }
  // tester
  const A = answersOf(it);
  if (d.ans) { A[d.ans] = t.value; return later(); }
  if (d.ansm) { const set = new Set(A[d.ansm] || []); t.checked ? set.add(t.value) : set.delete(t.value); A[d.ansm] = q(d.ansm).choices.map((c) => c.id).filter((c) => set.has(c)); return later(); }
  if (d.ansx || d.ansy) { const R = d.ansx || d.ansy; A['_x_' + R] = d.ansx ? t.value.trim() : A['_x_' + R] ?? ''; A['_y_' + R] = d.ansy ? t.value.trim() : A['_y_' + R] ?? ''; A[R] = A['_x_' + R] !== '' && A['_y_' + R] !== '' ? `${A['_x_' + R]} ${A['_y_' + R]}` : ''; return later(); }
}
function renameVar(rules, a, b) { const fix = (n) => { if (!n) return; for (const k of ['identifier']) if (n.a[k] === a) n.a[k] = b; n.k.forEach(fix); }; for (const r of rules) { if (r.id === a) r.id = b; fix(r.x); (r.br || []).forEach((x) => { fix(x.x); renameVar(x.rules, a, b); }); if (r.rules) renameVar(r.rules, a, b); } }

const REGIONS = () => ['#menubar', '#toolbar', '#doctabs', '#docbody', '#side', '#status'];
function focusRegion(dir) {
  const regs = REGIONS(); const i = regs.findIndex((s) => document.activeElement.closest(s));
  for (let k = 1; k <= regs.length; k++) { const r = $(regs[(i + dir * k + regs.length * 2) % regs.length]); const el = r && (r.querySelector('[tabindex="0"], [aria-selected="true"][role="tab"], button:not([disabled]), input:not([disabled]), select:not([disabled]), pre')); if (el) { el.focus(); return; } }
}
function onKey(e) {
  const it = cur(); const t = e.target; const k = e.key; const ctrl = e.ctrlKey || e.metaKey;
  if (S.dlg) {
    if (k === 'Escape') { e.preventDefault(); dlgAct('cancel'); return; }
    if (k === 'Tab') { const f = $$('#dlgroot button, #dlgroot input, #dlgroot select, #dlgroot [tabindex="0"]').filter((x) => !x.disabled && x.offsetParent); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } return; }
    if (k === 'Enter' && !t.closest('button') && t.tagName !== 'SELECT' && t.tagName !== 'TEXTAREA') { e.preventDefault(); dlgAct(S.dlg.buttons.find((b) => b.primary)?.act || 'ok'); }
    return;
  }
  if (k === 'F6') { e.preventDefault(); focusRegion(e.shiftKey ? -1 : 1); return; }
  if (k === 'F10' && !e.shiftKey) { e.preventDefault(); $('#menubar .mtop').focus(); return; }
  if (k === 'F1') { e.preventDefault(); openKeys(); return; }
  if (k === 'F9') { e.preventDefault(); return act('t-run'); }
  if (k === 'F8') { e.preventDefault(); return nextProblem(); }
  if (ctrl && e.shiftKey && (k === 'I' || k === 'i') && S.view === 'scoring' && S.sheet === 'rules') { e.preventDefault(); return wrapInIf(); }
  if (k === 'F3' && e.shiftKey) { e.preventDefault(); openInsertFunction(); return; }
  if (ctrl && (k === 's' || k === 'S')) { e.preventDefault(); save(); return; }
  if (ctrl && (k === 'PageDown' || k === 'PageUp') && S.view === 'scoring') { e.preventDefault(); const sh = ['points', 'variables', 'rules']; S.sheet = sh[(sh.indexOf(S.sheet) + (k === 'PageDown' ? 1 : 2)) % 3]; S.focusAfter = 'sheettab-' + S.sheet; render(); return; }
  const inText = t.tagName === 'INPUT' && t.type === 'text' || t.tagName === 'TEXTAREA';
  if (ctrl && !inText && (k === 'z' || k === 'Z')) { e.preventDefault(); undo(); return; }
  if (ctrl && !inText && (k === 'y' || k === 'Y')) { e.preventDefault(); redo(); return; }
  // menus
  if (t.closest('#menubar')) {
    const tops = $$('#menubar .mtop'); const ti = t.dataset.menu !== undefined ? +t.dataset.menu : S.menu;
    if (t.classList.contains('mtop')) { if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); const n = (ti + (k === 'ArrowRight' ? 1 : -1) + tops.length) % tops.length; if (S.menu !== null) openMenu(n); else tops[n].focus(); return; } if (k === 'ArrowDown' || k === 'Enter' || k === ' ') { e.preventDefault(); openMenu(ti); return; } if (k === 'Escape') { closeMenu(); return; } }
    if (t.classList.contains('mi')) { const mis = $$('#menubar .menu .mi'); const i = mis.indexOf(t); if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); mis[(i + (k === 'ArrowDown' ? 1 : -1) + mis.length) % mis.length].focus(); return; } if (k === 'Escape') { e.preventDefault(); closeMenu(); return; } if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); openMenu((S.menu + (k === 'ArrowRight' ? 1 : -1) + tops.length) % tops.length); return; } if (k === 'Tab') { closeMenu(false); return; } }
    return;
  }
  // tablists
  if (t.getAttribute('role') === 'tab' && (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'Home' || k === 'End')) {
    e.preventDefault(); const tabs = $$('[role="tab"]', t.parentElement); let i = tabs.indexOf(t); i = k === 'Home' ? 0 : k === 'End' ? tabs.length - 1 : (i + (k === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length; tabs[i].click(); S.focusAfter = tabs[i].dataset.k; render(); return;
  }
  if (t.closest('#toolbar') && (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'Home' || k === 'End')) {
    e.preventDefault(); const bs = [...document.querySelectorAll('#toolbar .tbtn')]; let i = bs.indexOf(t); i = k === 'Home' ? 0 : k === 'End' ? bs.length - 1 : (i + (k === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
    bs.forEach((b) => { b.tabIndex = -1; }); bs[i].tabIndex = 0; bs[i].focus(); S.tbFocus = bs[i].dataset.k; return;
  }
  // formula bar
  if (t.id === 'finput') {
    if (AC.items.length && (k === 'ArrowDown' || k === 'ArrowUp')) { e.preventDefault(); AC.idx = (AC.idx + (k === 'ArrowDown' ? 1 : -1) + AC.items.length) % AC.items.length; renderAc(); return; }
    if (AC.items.length && (k === 'Tab' || k === 'Enter')) { e.preventDefault(); acceptAc(); return; }
    if (AC.items.length && k === 'Escape') { e.preventDefault(); AC.items = []; renderAc(); return; }
    if (k === 'Enter') { e.preventDefault(); commitFormula(it, { back: true }); return; }
    if (k === 'Escape') { e.preventDefault(); S.focusAfter = 'row-' + ui(it).selRule; render(); say('Edit cancelled'); return; }
    return;
  }
  // treegrid
  const row = t.closest?.('tr[data-row]');
  if (row && t === row) {
    ui(it).selRule = row.dataset.row; const { rows } = rowsOf(it); const i = rows.findIndex((r) => r.u === row.dataset.row); const r = rows[i];
    const go = (j) => { if (j < 0 || j >= rows.length) return; ui(it).multi = []; ui(it).selRule = rows[j].u; S.focusAfter = 'row-' + rows[j].u; render(); };
    if (ctrl && e.shiftKey && (k === 'R' || k === 'r')) { e.preventDefault(); return readAloud(r.u); }
    if (e.shiftKey && !e.altKey && (k === 'ArrowDown' || k === 'ArrowUp')) {
      e.preventDefault(); const dir = k === 'ArrowDown' ? 1 : -1; let j = i + dir; while (rows[j] && rows[j].level > r.level) j += dir;
      const nx = rows[j]; if (!nx || nx.list !== r.list) { say('Only rules at the same level can be selected together'); render(); return; }
      const m = new Set(ui(it).multi || []); m.add(r.u); m.add(nx.u); ui(it).multi = [...m]; ui(it).selRule = nx.u; S.focusAfter = 'row-' + nx.u; say(`${m.size} rules selected`); render(); return;
    }
    if (e.altKey && e.shiftKey && k.startsWith('Arrow')) { e.preventDefault(); return moveRule({ ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'in', ArrowLeft: 'out' }[k]); }
    if (k === 'ArrowDown') { e.preventDefault(); return go(i + 1); }
    if (k === 'ArrowUp') { e.preventDefault(); return go(i - 1); }
    if (k === 'Home') { e.preventDefault(); return go(0); }
    if (k === 'End') { e.preventDefault(); return go(rows.length - 1); }
    if (k === 'ArrowRight') { e.preventDefault(); if (r.kids && S.collapsed.has(r.u)) { S.collapsed.delete(r.u); render(); } else if (r.kids && rows[i + 1]?.level > r.level) go(i + 1); return; }
    if (k === 'ArrowLeft') { e.preventDefault(); if (r.kids && !S.collapsed.has(r.u)) { S.collapsed.add(r.u); render(); } else { const p = rows.findIndex((x) => x.u === r.parentU); if (p >= 0) go(p); } return; }
    if (k === 'Enter' || k === 'F2') { e.preventDefault(); if (editableRow(it, r)) { $('#finput').focus(); const inp = $('#finput'); inp.setSelectionRange(inp.value.length, inp.value.length); updateFbar(it); } else { say(rulesReadOnly(it) ? 'Standard scoring: choose “Edit rules myself…” to change the rules' : 'This row has no formula to edit'); render(); } return; }
    if (k === 'Delete') { e.preventDefault(); return deleteRule(); }
    if (k === 'Insert') { e.preventDefault(); S.menuReturn = 'row-' + r.u; openMenu(3); return; }
    if (k === ' ' ) { e.preventDefault(); say(rowSentence(it, r)); render(); return; }
    return;
  }
  // the picture with a pen (ADR 0027): 1–9 choose an area, arrows move it, Shift+arrows size it, Esc lets go;
  // without an area the arrows move the pen, Space sets a point, Enter finishes the shape
  if (t.dataset.pic) {
    const q = it.qs.find((x) => x.rid === t.dataset.pic); const u = ui(it); const ents = q.score.area.entries; const pen = (u.pen ||= { x: Math.round(q.w / 2), y: Math.round(q.h / 2), pts: [] });
    const sel = u.selArea ?? null; const back = () => { S.focusAfter = 'pic-' + q.rid; render(); };
    if (/^[1-9]$/.test(k) && +k <= ents.length) { e.preventDefault(); u.selArea = +k - 1; say(`Area ${k}: ${ents[+k - 1].shape} ${ents[+k - 1].coords}`); return back(); }
    if (k === 'Escape') { e.preventDefault(); if (pen.pts.length) { pen.pts = []; say('Drawing cancelled'); } else if (sel !== null) { u.selArea = null; say(`Pen at ${pen.x}, ${pen.y}`); } return back(); }
    if (k.startsWith('Arrow')) {
      e.preventDefault(); const dx = k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0; const dy = k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0;
      if (sel === null) { const st = e.shiftKey ? 25 : 5; pen.x = Math.max(0, Math.min(q.w, pen.x + dx * st)); pen.y = Math.max(0, Math.min(q.h, pen.y + dy * st)); return back(); }
      const en = ents[sel];
      change(() => { const c = en.coords.split(',').map(Number); if (e.shiftKey) { if (en.shape === 'circle') c[2] = Math.max(2, c[2] + dx - dy); else if (en.shape === 'rect') { c[2] += dx; c[3] += dy; } else if (en.shape === 'ellipse') { c[2] = Math.max(2, c[2] + dx); c[3] = Math.max(2, c[3] + dy); } } else for (let j = 0; j < c.length; j += 2) { if ((en.shape === 'circle' || en.shape === 'ellipse') && j === 2) break; c[j] += dx; c[j + 1] += dy; } en.coords = c.join(','); }, `Area ${sel + 1}: ${en.shape} ${en.coords}`);
      S.focusAfter = 'pic-' + q.rid; return;
    }
    if (k === ' ' && sel === null) { e.preventDefault(); pen.pts.push([pen.x, pen.y]); say(`Point ${pen.pts.length} at ${pen.x}, ${pen.y}`); return back(); }
    if (k === 'Enter' && sel === null && pen.pts.length) {
      e.preventDefault(); const pts = [...pen.pts, [pen.x, pen.y]]; pen.pts = [];
      const entry = pts.length === 2 ? { shape: 'rect', coords: [Math.min(pts[0][0], pts[1][0]), Math.min(pts[0][1], pts[1][1]), Math.max(pts[0][0], pts[1][0]), Math.max(pts[0][1], pts[1][1])].join(','), val: '1' } : { shape: 'poly', coords: pts.flat().join(','), val: '1' };
      change(() => ents.push(entry), `Area ${ents.length + 1} drawn: ${entry.shape} ${entry.coords}, 1 point`); u.selArea = ents.length - 1; S.focusAfter = 'pic-' + q.rid; return;
    }
    return;
  }
  if (t.dataset.q !== undefined && (k === 'Enter' || k === ' ')) { e.preventDefault(); ui(it).selQ = +t.dataset.q; S.focusAfter = t.dataset.k; render(); return; }
}
function onFocusIn(e) {
  const tr = e.target.closest?.('tr[data-row]'); if (!tr || e.target !== tr) return;
  const it = cur(); if (ui(it).selRule !== tr.dataset.row) { ui(it).selRule = tr.dataset.row; if (!(ui(it).multi || []).includes(tr.dataset.row)) ui(it).multi = []; later(); }
}
function onInput(e) { if (e.target.id === 'finput') updateFbar(cur()); }
function onFocusOut(e) {
  if (e.target.id === 'finput' && !S.dlg) { const to = e.relatedTarget; if (to && (to.closest('#ac') || to.dataset.act === 'fx' || to.dataset.act === 'fcancel')) return; const it = cur(); const row = selectedRow(it); if (row && editableRow(it, row) && e.target.value !== formulaOf(row)) setTimeout(() => { if (!S.dlg && document.activeElement?.id !== 'finput') commitFormula(it); }, 0); }
}
// drawing with the mouse: drag on the picture draws a rectangle; a click on an area selects it
let DRAG = null;
function onPointerDown(e) {
  const pic = e.target.closest('[data-pic]'); if (!pic) return;
  const it = cur(); const q = it.qs.find((x) => x.rid === pic.dataset.pic); const rc = pic.getBoundingClientRect();
  const x = Math.round(e.clientX - rc.left), y = Math.round(e.clientY - rc.top);
  const hit = q.score.area.entries.findIndex((en) => { const c = en.coords.split(',').map(Number); return en.shape === 'circle' ? Math.hypot(x - c[0], y - c[1]) <= c[2] : en.shape === 'rect' ? x >= c[0] && x <= c[2] && y >= c[1] && y <= c[3] : false; });
  DRAG = { q, x, y, hit, rc };
}
function onPointerUp(e) {
  if (!DRAG) return; const { q, x, y, hit, rc } = DRAG; DRAG = null; const it = cur();
  const x2 = Math.round(e.clientX - rc.left), y2 = Math.round(e.clientY - rc.top);
  if (Math.abs(x2 - x) > 4 && Math.abs(y2 - y) > 4) { change(() => q.score.area.entries.push({ shape: 'rect', coords: [Math.min(x, x2), Math.min(y, y2), Math.max(x, x2), Math.max(y, y2)].join(','), val: '1' }), 'Rectangle drawn'); ui(it).selArea = q.score.area.entries.length - 1; }
  else if (hit >= 0) ui(it).selArea = hit;
  S.focusAfter = 'pic-' + q.rid; render();
}

// ---- start -------------------------------------------------------------------------------------------------------------
function start() {
  S.items = ['planets.xml', 'half.xml', 'two-questions.xml', 'map.xml'].map((f) => readItem(SAMPLES[f], f));
  const app = document.getElementById('app');
  app.addEventListener('click', onClick); document.addEventListener('click', (e) => { if (e.target.closest('#dlgroot')) onClick(e); });
  document.addEventListener('keydown', onKey); app.addEventListener('change', onChange); app.addEventListener('input', onInput); app.addEventListener('focusout', onFocusOut); app.addEventListener('focusin', onFocusIn);
  app.addEventListener('pointerdown', onPointerDown); app.addEventListener('pointerup', onPointerUp);
  app.addEventListener('keyup', (e) => { if (e.target.id === 'finput' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End')) $('#fhint').innerHTML = hintFor(cur(), e.target.value, e.target.selectionStart); });
  window.qte = { S, xml: (f) => writeItem(f ? S.items.find((x) => x.file === f) : cur()), item: (f) => (f ? S.items.find((x) => x.file === f) : cur()), open: openFile, readItem, writeItem, SAMPLES, FN, run: (f, a) => { const it = S.items.find((x) => x.file === f); const r = runScoring(it, a); return Object.fromEntries(Object.entries(r.outcomes).map(([k, v]) => [k, fmtVal(v)])); } };
  render();
}
start();
