// ===== Step 8, variant A: "The test as an outline" ===================================================================
// Model: the test's XML DOM (lossless); items come from the package. Every number is the engine's: item scores
// (createItemSession), conditions (evaluateRuleCondition), maxima and the test score (runOutcomeProcessing), the
// random draw and the walk through the test (createTestSession, via flow.js), the problems (validate).
const SAMPLES = /*SAMPLES*/null; // path → XML
const QTI_NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ic = (d) => `<svg class="i" viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { chev: ic('M6 3.5l4.5 4.5-4.5 4.5'), plus: ic('M8 3v10 M3 8h10'), x: ic('M4 4l8 8 M12 4l-8 8'), play: ic('M5 3l8 5-8 5z'), up: ic('M3.5 10l4.5-4.5 4.5 4.5'), down: ic('M3.5 6l4.5 4.5 4.5-4.5'), right: ic('M3 8h9 M9 4.5l3.5 3.5-3.5 3.5'), left: ic('M13 8h-9 M7 4.5l-3.5 3.5 3.5 3.5'), del: ic('M3 4.5h10 M6 4.5V3h4v1.5 M4.5 4.5l.7 9h5.6l.7-9'), jump: ic('M3 12c0-5 3-8 8-8 M8 1.5L11 4 8 6.5') };
const ITEMS = Object.fromEntries(Object.entries(SAMPLES).filter(([k]) => k.startsWith('items/')));
const itemDom = new Map(); const itemEng = new Map();
const itemDoc = (href) => { if (!itemDom.has(href) && ITEMS[href]) itemDom.set(href, new DOMParser().parseFromString(ITEMS[href], 'application/xml').documentElement); return itemDom.get(href); };
const itemRoot = (href) => { if (!itemEng.has(href) && ITEMS[href]) itemEng.set(href, QtiE.parseXml(ITEMS[href]).root); return itemEng.get(href); };

const S = { file: 'new-test.xml', doc: null, sel: null, sheet: 'outline', side: 'props', level: 'all', collapsed: new Set(), pkgSel: new Set(), pkgActive: 0, filter: '', undo: [], toast: '', menu: null, dlg: null, seed: 42, preset: 'right', answers: {}, run: null, seen: {}, probIdx: -1, focusAfter: null };
const root = () => S.doc.documentElement;
const kids = (el) => [...el.children].filter((c) => c.namespaceURI === QTI_NS);
const kid = (el, n) => kids(el).find((c) => c.localName === n);
const STRUCT = ['qti-test-part', 'qti-assessment-section', 'qti-assessment-section-ref', 'qti-assessment-item-ref'];
const xmlString = () => new XMLSerializer().serializeToString(S.doc);
function load(x, file) { S.doc = new DOMParser().parseFromString(x, 'application/xml'); S.file = file; S.sel = root(); S.run = null; S.collapsed.clear(); }

// ---- undo, messages, render (focus kept by data-k) --------------------------------------------------------------------
function change(fn, msg) { S.undo.push(xmlString()); fn(); pruneSecScores(); S.run = null; if (msg) say(msg); later(); }
function undo() { const x = S.undo.pop(); if (!x) return say('Nothing to undo'); const p = pathOfEl(S.sel); S.doc = new DOMParser().parseFromString(x, 'application/xml'); S.sel = elOfPath(p) || root(); say('Undone'); render(); }
function say(m) { S.toast = m; const l = $('#live'); if (l) { l.textContent = ''; setTimeout(() => { l.textContent = m; }, 30); } }
let queued = false;
function later() { if (!queued) { queued = true; setTimeout(() => { queued = false; render(); }, 0); } }
function render() {
  const a = document.activeElement; const k = a?.dataset?.k;
  renderAll();
  const want = S.focusAfter || k; S.focusAfter = null;
  let el = want && document.querySelector(`[data-k="${CSS.escape(want)}"]`);
  if (!el && (a === document.body || !document.contains(a))) el = $('#docbody [tabindex="0"], #docbody button, #side button');
  if (el && document.activeElement !== el) el.focus();
  checkPaths();
}

// ---- paths of elements (validation-layer form) --------------------------------------------------------------------------
function pathOfEl(el) { if (!el) return ''; const steps = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const same = e.parentElement ? [...e.parentElement.children].filter((c) => c.localName === e.localName) : [e]; steps.unshift(`/${e.localName}[${same.indexOf(e) + 1}]`); } return steps.join(''); }
function elOfPath(p) { if (!p) return null; let cur = null; for (const m of p.replace(/@.*$/, '').matchAll(/\/([\w:.-]+)\[(\d+)\]/g)) { const [, n, i] = m; const pool = cur ? [...cur.children].filter((c) => c.localName === n.replace(/^.*:/, '')) : [root()]; cur = pool[+i - 1]; if (!cur) return null; } return cur; }

// ---- XML helpers ----------------------------------------------------------------------------------------------------------
const mk = (name, attrs = {}, kids2 = []) => { const e = S.doc.createElementNS(QTI_NS, name); for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== '') e.setAttribute(k, v); for (const c of kids2) e.appendChild(typeof c === 'string' ? S.doc.createTextNode(c) : c); return e; };
// the XSD order of children per parent (spec-brief "Opbouw")
const ORDER = {
  'qti-assessment-test': ['qti-context-declaration', 'qti-outcome-declaration', 'qti-time-limits', 'qti-stylesheet', 'qti-rubric-block', 'qti-test-part', 'qti-outcome-processing', 'qti-test-feedback'],
  'qti-test-part': ['qti-pre-condition', 'qti-branch-rule', 'qti-item-session-control', 'qti-time-limits', 'qti-rubric-block', '*', 'qti-test-feedback'],
  'qti-assessment-section': ['qti-pre-condition', 'qti-branch-rule', 'qti-item-session-control', 'qti-time-limits', 'qti-adaptive-selection', 'qti-selection', 'qti-ordering', 'qti-rubric-block', '*'],
  'qti-assessment-item-ref': ['qti-pre-condition', 'qti-branch-rule', 'qti-item-session-control', 'qti-time-limits', 'qti-variable-mapping', 'qti-weight', 'qti-template-default'],
};
const rank = (parent, name) => { const o = ORDER[parent.localName] || []; const i = o.indexOf(name); return i >= 0 ? i : o.indexOf('*'); };
function insertOrdered(parent, el) { const r = rank(parent, el.localName); const next = [...parent.children].find((c) => rank(parent, c.localName) > r); parent.insertBefore(el, next || null); return el; }
const title = (el) => (el.localName === 'qti-assessment-item-ref' ? itemDoc(el.getAttribute('href'))?.getAttribute('title') || el.getAttribute('identifier') : el.getAttribute('title') || el.getAttribute('identifier'));
const KIND = { 'qti-assessment-test': 'Test', 'qti-test-part': 'Part', 'qti-assessment-section': 'Section', 'qti-assessment-item-ref': 'Item', 'qti-assessment-section-ref': 'Section file' };
const ids = () => new Set([...S.doc.querySelectorAll('[identifier]')].map((e) => e.getAttribute('identifier')));
function newId(base) { let i = 1; let id = base; while (ids().has(id)) id = `${base}-${++i}`; return id; }
const sectionsIn = (el) => [...el.getElementsByTagNameNS(QTI_NS, 'qti-assessment-section')];
const refsIn = (el) => [...el.getElementsByTagNameNS(QTI_NS, 'qti-assessment-item-ref')];

// ---- effective settings with their source (inheritance made visible) ----------------------------------------------------
const SC = [['max-attempts', 'Attempts', '1'], ['show-feedback', 'Show feedback', 'false'], ['allow-review', 'Review', 'true'], ['show-solution', 'Show solution', 'false'], ['allow-comment', 'Comment', 'false'], ['allow-skipping', 'Skipping', 'true'], ['validate-responses', 'Validate answers', 'false']];
const chainOf = (el) => { const c = []; for (let e = el; e && e.nodeType === 1 && e.localName !== 'qti-assessment-test'; e = e.parentElement) c.push(e); return c; };
function effective(el, attr, dflt) {
  for (const e of chainOf(el)) { const c = kid(e, 'qti-item-session-control'); if (c && c.hasAttribute(attr)) return { v: c.getAttribute(attr), from: e }; }
  return { v: dflt, from: null };
}
const fmtAttempts = (v) => (v === '0' ? 'unlimited' : v);
const minutes = (s) => (s === undefined || s === null || s === '' ? '' : `${+(+s / 60).toFixed(1)} min`);

// ---- outline (APG treegrid) -----------------------------------------------------------------------------------------------
function ruleRows(el, level) {
  const out = [];
  for (const r of kids(el).filter((c) => c.localName === 'qti-pre-condition' || c.localName === 'qti-branch-rule')) out.push({ el: r, level, rule: true });
  return out;
}
function rowsOf() {
  const rows = [];
  const visit = (el, level) => {
    const isStruct = el.localName === 'qti-assessment-test' || STRUCT.includes(el.localName);
    if (!isStruct) return;
    const sub = kids(el).filter((c) => STRUCT.includes(c.localName));
    const rules = S.level === 'all' ? ruleRows(el, level + 1) : [];
    const showKids = el.localName === 'qti-assessment-item-ref' ? [] : sub.filter((c) => S.level !== 'sections' || c.localName !== 'qti-assessment-item-ref');
    rows.push({ el, level, kids: !!(showKids.length || rules.length) });
    if (S.collapsed.has(el)) return;
    rules.filter((r) => r.el.localName === 'qti-pre-condition').forEach((r) => rows.push(r));
    showKids.forEach((c) => visit(c, level + 1));
    rules.filter((r) => r.el.localName === 'qti-branch-rule').forEach((r) => rows.push(r));
  };
  visit(root(), 1);
  return rows;
}
function ruleSentence(r) {
  const x = readExprDom(kids(r)[0]); let cond = '…';
  try { cond = x ? sayTest(x) : '…'; } catch { /* keep … */ }
  if (r.localName === 'qti-pre-condition') return `Only if ${cond}`;
  return `If ${cond}, go to ${targetName(r.getAttribute('target'), r.parentElement)}`;
}
function targetName(t, from) {
  if (t === 'EXIT_SECTION') return 'the end of this section'; if (t === 'EXIT_TESTPART') return 'the end of the test part'; if (t === 'EXIT_TEST') return 'the end of the test';
  const el = [...S.doc.querySelectorAll('[identifier]')].find((e) => e.getAttribute('identifier') === t); return el ? `${KIND[el.localName]?.toLowerCase() || ''} ${title(el)}` : `“${t}” (does not exist)`;
}
/** What a jump skips, in this part, in document order. */
function skips(r) {
  const from = r.parentElement; const part = from.closest ? closestPart(from) : null; if (!part) return [];
  const seqEls = [...part.querySelectorAll('*')].filter((e) => e.namespaceURI === QTI_NS && (e.localName === 'qti-assessment-item-ref' || e.localName === 'qti-assessment-section'));
  const startAfter = from.localName === 'qti-test-part' ? null : lastDesc(from);
  const t = r.getAttribute('target'); const i0 = startAfter ? seqEls.indexOf(startAfter) + 1 : 0;
  let i1;
  if (t === 'EXIT_TESTPART' || t === 'EXIT_TEST') i1 = seqEls.length;
  else if (t === 'EXIT_SECTION') { const sec = from.localName === 'qti-assessment-section' ? from.parentElement : from.parentElement; i1 = sec.localName === 'qti-assessment-section' ? seqEls.indexOf(lastDesc(sec)) + 1 : i0; }
  else { const tgt = seqEls.findIndex((e) => e.getAttribute('identifier') === t); i1 = tgt >= 0 ? tgt : i0; }
  const out = seqEls.slice(i0, Math.max(i0, i1));
  const secs = out.filter((e) => e.localName === 'qti-assessment-section' && out.includes(lastDesc(e)));
  return [...secs.map((s) => `${secName(title(s))} (${refsIn(s).length} items)`), ...out.filter((e) => e.localName === 'qti-assessment-item-ref' && !secs.some((s) => s.contains(e))).map((e) => e.getAttribute('identifier'))];
}
const closestPart = (el) => { for (let e = el; e; e = e.parentElement) if (e.localName === 'qti-test-part') return e; return null; };
const lastDesc = (el) => { const d = [...el.querySelectorAll('*')].filter((e) => e.namespaceURI === QTI_NS && (e.localName === 'qti-assessment-item-ref' || e.localName === 'qti-assessment-section')); return d.length ? d[d.length - 1] : el; };
function summaryCells(el) {
  const t = el.localName;
  if (t === 'qti-assessment-test') { const tl = kid(el, 'qti-time-limits'); return { sel: `${refsIn(el).length} items`, att: '', time: tl?.getAttribute('max-time') ? [minutes(tl.getAttribute('max-time')), 'own'] : ['', ''] }; }
  let sel = '';
  if (t === 'qti-test-part') sel = `${el.getAttribute('navigation-mode')}, ${el.getAttribute('submission-mode') === 'simultaneous' ? 'all at the end' : 'per item'}`;
  if (t === 'qti-assessment-section') { const s = kid(el, 'qti-selection'); const o = kid(el, 'qti-ordering'); const n = kids(el).filter((c) => STRUCT.includes(c.localName)).length; sel = `${s ? `choose ${s.getAttribute('select')} of ${n}` : `${n} ${n === 1 ? 'child' : 'children'}`}${o?.getAttribute('shuffle') === 'true' ? ', shuffled' : ''}${el.getAttribute('visible') === 'false' ? ', invisible' : ''}`; }
  if (t === 'qti-assessment-item-ref') sel = [el.getAttribute('required') === 'true' && 'always', el.getAttribute('fixed') === 'true' && 'fixed', el.getAttribute('category')].filter(Boolean).join(', ');
  const ma = effective(el, 'max-attempts', '1'); const own = ma.from === el;
  const tl = kid(el, 'qti-time-limits');
  return { sel, att: [fmtAttempts(ma.v) + (ma.from ? '' : ''), own ? 'own' : 'inh', ma.from ? (ma.from === el ? '' : `from ${KIND[ma.from.localName].toLowerCase()} ${title(ma.from)}`) : 'default'], time: tl?.getAttribute('max-time') ? [minutes(tl.getAttribute('max-time')), 'own'] : ['', ''] };
}
function outlineSheet() {
  const rows = rowsOf();
  if (!rows.some((r) => r.el === S.sel)) S.sel = rows[0].el;
  const body = rows.map((row, i) => {
    const el = row.el; const sel = el === S.sel;
    if (row.rule) {
      const sk = el.localName === 'qti-branch-rule' ? skips(el) : [];
      const txt = ruleSentence(el); const f = formulaOfRule(el);
      return `<tr role="row" class="rule" aria-level="${row.level}" aria-selected="${sel}" tabindex="${sel ? 0 : -1}" data-row="${i}" data-k="row-${h(pathOfEl(el))}" aria-label="${h(`${el.localName === 'qti-branch-rule' ? 'Jump' : 'Condition'}: ${txt}${sk.length ? '. Skips ' + sk.join(', ') : ''}`)}"><td role="gridcell" colspan="5"><div class="rk" style="padding-left:${(row.level - 1) * 18}px"><span class="tw">${ic('M3 12c0-5 3-8 8-8 M8 1.5L11 4 8 6.5')}</span><span><b class="${el.localName === 'qti-branch-rule' ? 'jump' : ''}">${h(txt)}</b><span class="skips mono">${h(f)}</span>${sk.length ? `<span class="skips">Skips: ${h(sk.join(', '))}</span>` : ''}</span></div></td></tr>`;
    }
    const c = summaryCells(el); const k = KIND[el.localName];
    const lbl = `${k} ${title(el)}${el.localName === 'qti-assessment-item-ref' ? ` (${el.getAttribute('identifier')})` : ''}. ${c.sel}${c.att && c.att[0] ? `. Attempts ${c.att[0]}${c.att[2] ? ' ' + c.att[2] : ''}` : ''}${c.time[0] ? `. Time ${c.time[0]}` : ''}.`;
    const ex = row.kids ? ` aria-expanded="${!S.collapsed.has(el)}"` : '';
    return `<tr role="row" class="lv-${el.localName === 'qti-assessment-test' ? 'test' : 'x'}" aria-level="${row.level}"${ex}${el.localName === 'qti-assessment-item-ref' || el.localName === 'qti-assessment-section' ? ' draggable="true"' : ''} aria-selected="${sel}" tabindex="${sel ? 0 : -1}" data-row="${i}" data-k="row-${h(pathOfEl(el))}" aria-label="${h(lbl)}">
      <td role="gridcell"><div class="rk" style="padding-left:${(row.level - 1) * 18}px"><span class="tw" ${row.kids ? `data-tw="${i}"` : ''}>${row.kids ? I.chev : ''}</span><span class="kind">${k}</span><b>${h(title(el))}</b>${el.localName === 'qti-assessment-item-ref' ? ` <span class="qn" style="display:inline">${h(el.getAttribute('identifier'))}</span>` : ''}</div></td>
      <td role="gridcell">${h(c.sel)}</td>
      <td role="gridcell" class="${c.att && c.att[1] === 'own' ? 'own' : 'inh'}">${c.att && c.att[0] ? `${h(c.att[0])}${c.att[2] ? `<span class="sr"> (${h(c.att[2])})</span><span class="inhnote" aria-hidden="true">${h(c.att[2])}</span>` : ''}` : ''}</td>
      <td role="gridcell" class="${c.time[1]}">${h(c.time[0])}</td>
      <td role="gridcell" class="n">${el.localName === 'qti-assessment-item-ref' ? h(maxOfRef(el)) : ''}</td></tr>`;
  }).join('');
  const probs = problems();
  return `<h2>Outline</h2><p class="lead">The test as an outline: parts, sections and items in their order. Attempts in grey come from a level above (the source is shown under it); bold ones are set here. Rules (only if, jumps) sit in the outline where they apply.</p>
    <table class="tg" role="treegrid" aria-label="Test outline" aria-describedby="okeys"><colgroup><col><col style="width:230px"><col style="width:150px"><col style="width:80px"><col style="width:70px"></colgroup>
    <thead><tr role="row"><th role="columnheader">Part, section, item</th><th role="columnheader">Selection and order</th><th role="columnheader">Attempts</th><th role="columnheader">Time</th><th role="columnheader" class="n">Points</th></tr></thead><tbody>${body}</tbody></table>
    <p class="help" id="okeys">Arrow keys move through the outline; Right/Left open and close; Alt+Shift+Up/Down move; Alt+Shift+Right puts an item in the section above, Alt+Shift+Left takes it out; Insert adds; Delete removes.</p>
    <details class="problems" open><summary data-k="probs">Problems (${probs.length})</summary><ul>${probs.map((p, i) => `<li><span class="${p.severity === 'error' ? 'err-t' : 'warn-t'}">${p.severity === 'error' ? 'Error' : 'Warning'}</span><span>${h(p.text)} <span class="qn" style="display:inline">${h(p.ruleId)}</span></span><button type="button" class="btn small" data-prob="${i}" data-k="prob-${i}">Go to</button></li>`).join('') || '<li class="muted">No problems.</li>'}</ul></details>`;
}
const maxOfRef = (ref) => { const it = itemDoc(ref.getAttribute('href')); const sc = it && [...it.children].find((c) => c.localName === 'qti-outcome-declaration' && c.getAttribute('identifier') === 'SCORE'); const w = [...ref.children].find((c) => c.localName === 'qti-weight' && c.getAttribute('identifier') === 'WEIGHT'); const m = sc?.getAttribute('normal-maximum'); return m ? (w ? `${m} × ${w.getAttribute('value')}` : m) : '?'; };

// ---- problems: the validation layer of the engine ------------------------------------------------------------------------
let PROB = { key: '', list: [] };
function problems() {
  const x = xmlString(); if (PROB.key === x) return PROB.list;
  const docs = new Map([[S.file, QtiE.parseXml(x)], ...Object.entries(ITEMS).map(([k, v]) => [k, QtiE.parseXml(v)])]);
  let list = [];
  try { list = QtiE.validate(docs.get(S.file), { package: { entries: [S.file, ...Object.keys(ITEMS)], documents: docs }, documentPath: S.file }).map((p) => ({ ...p, text: QtiE.formatMessage(p) })); } catch (e) { list = [{ ruleId: 'ENGINE', severity: 'error', text: e.message, path: '' }]; }
  PROB = { key: x, list }; return list;
}
function nextProblem() { const ps = problems(); if (!ps.length) { say('No problems'); render(); return; } S.probIdx = (S.probIdx + 1) % ps.length; goProblem(S.probIdx); }
function goProblem(i) { const p = problems()[i]; let el = elOfPath(p.path); while (el && !STRUCT.includes(el.localName) && el.localName !== 'qti-assessment-test' && el.localName !== 'qti-pre-condition' && el.localName !== 'qti-branch-rule') el = el.parentElement; if (el) { S.sel = el; S.sheet = 'outline'; S.level = 'all'; for (let e = el.parentElement; e; e = e.parentElement) S.collapsed.delete(e); S.focusAfter = 'row-' + pathOfEl(el); } say(`Problem ${i + 1} of ${problems().length}: ${p.text}`); render(); }

// ---- formulas (step-4 notation, fn.js) --------------------------------------------------------------------------------------
function readExprDom(el) { if (!el) return null; const n = { q: el.localName.replace(/^qti-/, ''), a: {}, k: [] }; for (const a of el.attributes) n.a[a.name] = a.value; if (n.q === 'base-value') n.text = el.textContent; else n.k = kids(el).map(readExprDom); return n; }
function exprDom(n) { const e = mk('qti-' + n.q, n.a); if (n.q === 'base-value') e.textContent = n.text ?? ''; else for (const c of n.k) e.appendChild(exprDom(c)); return e; }
const formulaOfRule = (r) => { const x = readExprDom(kids(r)[0]); try { return x ? printFormula(x) : ''; } catch { return ''; } };
function condEnv() { return { ...testEnv(), testLevel: false }; }
function testEnv() {
  const outs = new Map(kids(root()).filter((d) => d.localName === 'qti-outcome-declaration').map((d) => [d.getAttribute('identifier'), d]));
  return { testLevel: true, decl: (id) => { if (!outs.has(id) && secOfOut(id)) return { kind: 'outcome', b: 'float', c: 'single' }; if (outs.has(id)) { const d = outs.get(id); return { kind: 'outcome', b: d.getAttribute('base-type'), c: d.getAttribute('cardinality') }; } if (/^[\w-]+(\.\d+)?\.(SCORE|MAXSCORE)$/.test(id)) return { kind: 'outcome', b: 'float', c: 'single' }; if (/\.(duration)$/.test(id) || id === 'duration') return { kind: 'builtin', b: 'duration', c: 'single' }; if (/\.\w+$/.test(id)) return { kind: 'outcome', b: 'any', c: 'any' }; return undefined; }, label: (id) => id };
}
/** Plain language for test conditions (the step-4 sentences, plus the shapes of the test). */
function sayTest(x) {
  const sec = (n) => (n.q === 'sum' && n.k.length === 1 && n.k[0].q === 'test-variables' ? n.k[0] : null);
  const what = (n) => { const tv = sec(n); if (tv) return tv.a['section-identifier'] ? `the score of ${secName(titleOf(tv.a['section-identifier']))}` : 'the score of all items so far'; if (n.q === 'number-correct') return n.a['section-identifier'] ? `the number correct in ${secName(titleOf(n.a['section-identifier']))}` : 'the number correct'; if (n.q === 'variable') { const id = n.a.identifier; const sid = secOfOut(id); if (sid) return `the score of ${secName(titleOf(sid))}`; if (id === 'SCORE') return 'the test score so far'; if (id === 'PERCENT') return 'the percentage so far'; return /\./.test(id) ? `${id.replace(/\.SCORE$/, '')}'s score` : id; } return null; };
  const ops = { lt: 'is less than', lte: 'is at most', gt: 'is more than', gte: 'is at least', match: 'is' };
  if (ops[x.q] && x.k.length === 2 && what(x.k[0])) return `${what(x.k[0])} ${ops[x.q]} ${x.k[1].q === 'base-value' ? +x.k[1].text : sayExpr(x.k[1], testEnv())}`;
  return sayExpr(x, testEnv());
}
/** “section Fractions”, but “Section A” rather than “section Section A”. */
const secName = (t) => (/^section\b/i.test(t) ? t : `section ${t}`);
const titleOf = (id) => { const e = [...S.doc.querySelectorAll('[identifier]')].find((x) => x.getAttribute('identifier') === id); return e ? title(e) : id; };

// ---- the standard test score (Score sheet) — generated outcome processing, recognised when read ----------------------------
function scoreModel() {
  const op = kid(root(), 'qti-outcome-processing');
  const fb = kids(root()).filter((c) => c.localName === 'qti-test-feedback');
  const weighted = refsIn(root()).some((r) => [...r.children].some((c) => c.localName === 'qti-weight'));
  const outs = kids(root()).filter((d) => d.localName === 'qti-outcome-declaration').map((d) => d.getAttribute('identifier'));
  const m = { mode: outs.includes('PERCENT') ? 'percent' : 'sum', weighted, secs: secScoresIn(op), cats: outs.filter((o) => o.startsWith('CATEGORY_')).map((o) => o.slice(9)), feedback: fb.map((f) => ({ min: +f.getAttribute('identifier').replace(/^FB_/, '').replace('_', '.'), text: f.textContent.trim(), title: f.getAttribute('title') || '' })).sort((a, b) => b.min - a.min) };
  m.std = !op || stdXml(m) === normOp(op);
  m.none = !op;
  return m;
}
const normOp = (op) => new XMLSerializer().serializeToString(op).replace(/\s+xmlns="[^"]+"/g, '').replace(/>\s+</g, '><');
function stdRules(m) {
  const w = m.weighted ? ', weight-identifier: WEIGHT' : '';
  const rules = [['SCORE', `SUM(TESTVARIABLES(variable-identifier: SCORE${w}))`], ['MAXSCORE', `SUM(OUTCOMEMAX(outcome-identifier: SCORE${w}))`]];
  if (m.mode === 'percent') rules.push(['PERCENT', '100.0 * SCORE / MAXSCORE']);
  for (const c of m.cats) rules.push([`CATEGORY_${c}`, `SUM(TESTVARIABLES(variable-identifier: SCORE, include-category: ${c}${w}))`]);
  return rules;
}
function stdOp(m) {
  const op = mk('qti-outcome-processing');
  for (const s of m.secs) op.appendChild(secScoreDom(s, m.weighted));
  for (const [id, f] of stdRules(m)) { const s = mk('qti-set-outcome-value', { identifier: id }); s.appendChild(exprDom(parseFormula(f))); op.appendChild(s); }
  if (m.feedback.length) {
    const cond = mk('qti-outcome-condition'); const v = m.mode === 'percent' ? 'PERCENT' : 'SCORE';
    m.feedback.forEach((f, i) => { const br = mk(i === 0 ? 'qti-outcome-if' : 'qti-outcome-else-if'); br.appendChild(exprDom(parseFormula(`${v} >= ${(+f.min).toFixed(1)}`))); const s = mk('qti-set-outcome-value', { identifier: 'FEEDBACK' }); s.appendChild(exprDom(parseFormula(`#${fbId(f.min)}`))); br.appendChild(s); cond.appendChild(br); });
    op.appendChild(cond);
  }
  return op;
}
const fbId = (min) => 'FB_' + String(min).replace('.', '_');
const stdXml = (m) => normOp(stdOp(m));
function writeScore(m) {
  const r = root();
  for (const c of kids(r).filter((c) => c.localName === 'qti-outcome-declaration' || c.localName === 'qti-outcome-processing' || c.localName === 'qti-test-feedback')) r.removeChild(c);
  const decl = (id, b) => insertOrdered(r, mk('qti-outcome-declaration', { identifier: id, cardinality: 'single', 'base-type': b }));
  decl('SCORE', 'float'); decl('MAXSCORE', 'float'); if (m.mode === 'percent') decl('PERCENT', 'float'); for (const c of m.cats) decl(`CATEGORY_${c}`, 'float'); for (const s of m.secs) insertOrdered(r, secScoreDecl(s)); if (m.feedback.length) decl('FEEDBACK', 'identifier');
  insertOrdered(r, stdOp(m));
  for (const f of m.feedback) { const tf = mk('qti-test-feedback', { access: 'atEnd', 'outcome-identifier': 'FEEDBACK', identifier: fbId(f.min), 'show-hide': 'show', title: f.title || undefined }); tf.appendChild(mk('qti-content-body', {}, [mk('p', {}, [f.text])])); insertOrdered(r, tf); }
}
/** The maximum and the score as the engine computes them, with every selected item, for the Score sheet. */
function engineMax() {
  try {
    const test = QtiE.parseXml(xmlString()).root; const sessions = {};
    const chosen = new Set(QtiFlow.selected(test, Object.fromEntries(Object.keys(ITEMS).map((k) => [k, itemRoot(k)])), S.seed));
    for (const ref of refsIn(root())) { const id = ref.getAttribute('identifier'); const it = itemRoot(ref.getAttribute('href')); if (it && chosen.has(id)) sessions[id] = { item: it, responses: {}, outcomes: {}, attempted: false, selected: true }; }
    const r = QtiE.runOutcomeProcessing(test, { environment: QtiE.createTestEnvironment(test, sessions) });
    return r.outcomes.MAXSCORE ? r.outcomes.MAXSCORE.value : null;
  } catch { return null; }
}
function scoreSheet() {
  const m = scoreModel(); const refs = refsIn(root()); const mx = engineMax();
  const sels = sectionsIn(root()).filter((s) => kid(s, 'qti-selection'));
  return `<h2>Test score</h2>
    <div class="mode ${m.std ? '' : 'custom'}" role="note"><div class="txt">${m.none ? '<b>No test score yet.</b> Choose how the test is scored.' : m.std ? '<b>Standard test score.</b> The editor writes the outcome processing from this sheet (Rules sheet shows it).' : '<b>Own rules decide the test score</b> (Rules sheet). This sheet still sets weights and categories on the items.'}</div></div>
    <fieldset class="sec" style="border:0;padding:0;margin:0 0 10px"><legend class="help">Test score</legend><div class="row-flex" style="margin:0">
      <label class="chk"><input type="radio" name="smode" value="sum" data-smode="1" data-k="sm-sum"${m.mode === 'sum' && !m.none ? ' checked' : ''}>Sum of the item scores</label>
      <label class="chk"><input type="radio" name="smode" value="percent" data-smode="1" data-k="sm-pct"${m.mode === 'percent' ? ' checked' : ''}>Percentage of the maximum</label></div></fieldset>
    <table class="t" style="width:100%"><caption class="sr">Items and weights</caption><thead><tr><th scope="col">Item</th><th scope="col">Section</th><th scope="col">Category</th><th scope="col" class="n">Points</th><th scope="col" class="n">Weight</th></tr></thead><tbody>
    ${refs.map((r) => { const w = [...r.children].find((c) => c.localName === 'qti-weight' && c.getAttribute('identifier') === 'WEIGHT'); const sec = r.parentElement; return `<tr><th scope="row">${h(title(r))} <span class="qn" style="display:inline">${h(r.getAttribute('identifier'))}</span></th><td>${h(sec.localName === 'qti-assessment-section' ? title(sec) : '')}</td><td><input class="inp" style="width:120px" type="text" value="${h(r.getAttribute('category') || '')}" data-cat="${h(pathOfEl(r))}" data-k="cat-${h(r.getAttribute('identifier'))}" aria-label="Category of ${h(r.getAttribute('identifier'))}"></td><td class="n">${h(maxOfRef(r).split(' ')[0])}</td><td class="n"><input class="num" type="text" value="${h(w?.getAttribute('value') || '1')}" data-weight="${h(pathOfEl(r))}" data-k="w-${h(r.getAttribute('identifier'))}" aria-label="Weight of ${h(r.getAttribute('identifier'))}"></td></tr>`; }).join('')}</tbody>
    <tfoot><tr><th scope="row" colspan="3">Maximum <span class="mono">MAXSCORE</span> (engine, the selected items${sels.length ? ` of the draw with seed ${S.seed}; with “choose” sections it can differ per student` : ''})</th><td class="n" colspan="2">${mx === null ? '—' : h(mx)}</td></tr></tfoot></table>
    <p class="help">Weights multiply an item's score (qti-weight WEIGHT). Items skipped by a jump still count in the maximum (ADR 0036): only what was selected matters.</p>
    <h3>Score per category</h3><div class="row-flex" style="margin:0">${[...new Set(refs.map((r) => (r.getAttribute('category') || '').split(/\s+/)).flat().filter(Boolean))].map((c) => `<label class="chk"><input type="checkbox" data-scat="${h(c)}" data-k="scat-${h(c)}"${m.cats.includes(c) ? ' checked' : ''}>${h(c)}</label>`).join('') || '<span class="muted">No categories on the items.</span>'}</div>
    <h3>Feedback at the end</h3><p class="help" style="margin-top:0">Shown after the test (qti-test-feedback, access atEnd); the highest threshold that is reached wins.</p>
    <table class="t" style="width:100%"><thead><tr><th scope="col">When the ${m.mode === 'percent' ? 'percentage' : 'score'} is at least</th><th scope="col">Title</th><th scope="col">Text</th><th scope="col"><span class="sr">Remove</span></th></tr></thead><tbody>${m.feedback.map((f, i) => `<tr><td>${h(f.min)}</td><td>${h(f.title)}</td><td>${h(f.text)}</td><td><button type="button" class="btn small" data-fbdel="${i}" data-k="fbdel-${i}" aria-label="Remove feedback ${i + 1}">${I.x}</button></td></tr>`).join('')}</tbody></table>
    <div class="row-flex"><label>At least <input class="num" type="text" id="fb-min" data-k="fb-min" value="${m.mode === 'percent' ? 70 : ''}" aria-label="Threshold"></label><label>Title <input class="inp" style="width:140px" type="text" id="fb-title" data-k="fb-title" value=""></label><label>Text <input class="inp" style="width:260px" type="text" id="fb-text" data-k="fb-text" value=""></label><button type="button" class="btn" data-act="fbadd" data-k="fb-add">${I.plus}Add feedback</button></div>`;
}
function rulesSheet() {
  const op = kid(root(), 'qti-outcome-processing'); const m = scoreModel();
  const rows = []; const walk = (els, lv) => els.forEach((e) => { const n = e.localName; if (n === 'qti-set-outcome-value' || n === 'qti-lookup-outcome-value') rows.push({ e, lv, label: `${n === 'qti-set-outcome-value' ? 'Set' : 'Look up'} ${e.getAttribute('identifier')}`, f: printFormula(readExprDom(kids(e)[0])) }); else if (n === 'qti-outcome-condition') kids(e).forEach((b) => { const x = b.localName === 'qti-outcome-else' ? null : kids(b)[0]; rows.push({ e: b, lv, label: { 'qti-outcome-if': 'If', 'qti-outcome-else-if': 'Otherwise if', 'qti-outcome-else': 'Otherwise' }[b.localName], f: x ? printFormula(readExprDom(x)) : '' }); walk(kids(b).filter((c) => c !== x), lv + 1); }); else if (n === 'qti-exit-test') rows.push({ e, lv, label: 'Stop', f: '' }); else rows.push({ e, lv, label: n, f: '' }); });
  if (op) walk(kids(op), 1);
  const env = testEnv(); const errsOf = (f) => { if (!f) return []; try { const es = []; checkExpr(parseFormula(f), env, es); return es.filter((x) => x.sev === 'error'); } catch (e) { return [{ msg: e.message }]; } };
  return `<h2>Rules (outcome processing)</h2><div class="mode ${m.std ? '' : 'custom'}" role="note"><div class="txt">${m.std ? '<b>Standard test score</b>: written by the editor from the Score sheet. The test functions of group F work here (TESTVARIABLES, OUTCOMEMAX, NUMBERCORRECT …).' : '<b>Own rules.</b> Edit a formula and press Enter; it is kept only when it is complete and typed (ADR 0014).'}</div><div class="acts">${m.std ? `<button type="button" class="btn" data-act="ownrules" data-k="b-own"${m.none ? ' aria-disabled="true"' : ''}>Edit rules myself…</button>` : '<button type="button" class="btn" data-act="stdrules" data-k="b-std">Back to standard…</button>'}</div></div>
    <table class="tg" role="treegrid" aria-label="Outcome processing" aria-readonly="${m.std}"><colgroup><col style="width:200px"><col></colgroup><thead><tr role="row"><th role="columnheader">Rule</th><th role="columnheader">Formula</th></tr></thead><tbody>${rows.map((r, i) => { const es = errsOf(r.f); let say = ''; try { say = r.f ? sayExpr(parseFormula(r.f), env) : ''; } catch { /* none */ } return `<tr role="row" aria-level="${r.lv}" aria-selected="false" tabindex="${i === 0 ? 0 : -1}" data-k="op-${i}" aria-label="${h(`${r.label}: ${say || r.f}`)}"><td role="gridcell"><div class="rk" style="padding-left:${(r.lv - 1) * 18}px"><b>${h(r.label)}</b></div></td><td role="gridcell">${m.std ? `<div class="fx-f">${h(r.f)}</div>` : `<input class="finput" type="text" value="${h(r.f)}" data-opf="${h(pathOfEl(r.e))}" data-k="opf-${i}" aria-label="Formula of ${h(r.label)}" spellcheck="false">`}${say ? `<div class="say">${h(say)}</div>` : ''}${es.length ? `<ul class="probs">${es.map((e) => `<li><span class="err-t">Error</span>${h(e.msg)}</li>`).join('')}</ul>` : ''}</td></tr>`; }).join('')}</tbody></table>`;
}

// ---- package pane (filter, choose, add) ----------------------------------------------------------------------------------
function pkgItems() { const f = S.filter.toLowerCase(); return Object.keys(ITEMS).filter((k) => !f || k.includes(f) || (itemDoc(k).getAttribute('title') || '').toLowerCase().includes(f)); }
function renderPkg() {
  const list = pkgItems(); const used = new Set(refsIn(root()).map((r) => r.getAttribute('href')));
  if (S.pkgActive >= list.length) S.pkgActive = Math.max(0, list.length - 1);
  const target = targetSection();
  $('#pkg').innerHTML = `<div class="sidehead">Package (${Object.keys(ITEMS).length} items)</div><input class="inp" type="search" placeholder="Filter: title or file" aria-label="Filter the package" value="${h(S.filter)}" data-pkgfilter="1" data-k="pkg-filter">
    <ul class="pkglist" role="listbox" aria-multiselectable="true" aria-label="Items in the package" tabindex="0" data-k="pkg-list" aria-activedescendant="${list.length ? 'pk-' + S.pkgActive : ''}" aria-describedby="pkghelp">${list.map((k, i) => `<li role="option" draggable="true" id="pk-${i}" aria-selected="${S.pkgSel.has(k)}" class="${i === S.pkgActive ? 'active' : ''}" data-pk="${h(k)}"><span aria-hidden="true">${S.pkgSel.has(k) ? '☑' : '☐'}</span><span>${h(itemDoc(k).getAttribute('title'))}${used.has(k) ? ' <span class="in">in test</span>' : ''}</span><span class="id">${h(k.replace('items/', '').replace('.xml', ''))}</span></li>`).join('')}</ul>
    <div class="pkgfoot"><span id="pkghelp">Space chooses, Enter adds the chosen items (or the one in focus) to: <b>${target ? h(title(target)) : '—'}</b>.</span><button type="button" class="btn" data-act="addpkg" data-k="pkg-add"${target ? '' : ' aria-disabled="true"'}>${I.plus}Add ${S.pkgSel.size || 1} to ${target ? h(title(target)) : '…'}</button></div>`;
}
function targetSection() { let e = S.sel; if (!e) return null; if (e.localName === 'qti-pre-condition' || e.localName === 'qti-branch-rule') e = e.parentElement; if (e.localName === 'qti-assessment-item-ref') return e.parentElement.localName === 'qti-assessment-section' ? e.parentElement : null; if (e.localName === 'qti-assessment-section') return e; if (e.localName === 'qti-test-part') return kids(e).filter((c) => c.localName === 'qti-assessment-section').pop() || null; return sectionsIn(root()).pop() || null; }
function addFromPackage() {
  const list = pkgItems(); const chosen = S.pkgSel.size ? [...S.pkgSel] : [list[S.pkgActive]].filter(Boolean); const sec = targetSection();
  if (!sec || !chosen.length) { say('Choose a section in the outline first'); render(); return; }
  const after = S.sel?.localName === 'qti-assessment-item-ref' && S.sel.parentElement === sec ? S.sel : null;
  let last = null; let warn = 0;
  change(() => { let ref = after; for (const href of chosen) { const itemId = itemDoc(href).getAttribute('identifier'); const id = ids().has(itemId) ? newId(itemId) : itemId; if (id !== itemId) warn++; const el = mk('qti-assessment-item-ref', { identifier: id, href, category: undefined }); if (ref) sec.insertBefore(el, ref.nextSibling); else insertOrdered(sec, el); ref = el; last = el; } S.pkgSel.clear(); }, `${chosen.length} item${chosen.length > 1 ? 's' : ''} added to ${title(sec)}${warn ? `; ${warn} already in the test got an own identifier (ADR 0015)` : ''}`);
  setTimeout(() => { if (last) { S.sel = last; } }, 0);
}

// ---- properties (with inheritance) -----------------------------------------------------------------------------------------
const fld = (label, ctl, help = '', id = '') => `<div class="field"><label${id ? ` for="${id}"` : ''}>${label}</label>${ctl}${help ? `<span class="help">${help}</span>` : ''}</div>`;
function scField(el, attr, label, dflt) {
  const own = kid(el, 'qti-item-session-control')?.getAttribute(attr); const inh = effective(el.parentElement && el.localName !== 'qti-test-part' ? el.parentElement : el, attr, dflt);
  const from = el.localName === 'qti-test-part' ? 'default' : inh.from ? `${KIND[inh.from.localName].toLowerCase()} ${title(inh.from)}` : 'default';
  const show = (v) => (attr === 'max-attempts' ? fmtAttempts(v) : v === 'true' ? 'yes' : 'no');
  const opts = attr === 'max-attempts' ? ['1', '2', '3', '5', '0'] : ['true', 'false'];
  return fld(label, `<select class="sel" id="sc-${attr}" data-sc="${attr}" data-k="sc-${attr}"><option value="">Same as above: ${h(show(el.localName === 'qti-test-part' ? dflt : inh.v))} (${h(from)})</option>${opts.map((o) => `<option value="${o}"${own === o ? ' selected' : ''}>${h(show(o))}</option>`).join('')}</select>`, '', 'sc-' + attr);
}
function rulesBlock(el) {
  const rs = kids(el).filter((c) => c.localName === 'qti-pre-condition' || c.localName === 'qti-branch-rule');
  const part = closestPart(el); const linear = !part || part.getAttribute('navigation-mode') === 'linear';
  return `<div class="sec"><h3>Only if, and jumps</h3>${!linear && el.localName !== 'qti-test-part' ? '<p class="warn-t" style="margin:0 0 6px">This part is nonlinear: players ignore these rules (TEST-01).</p>' : ''}${rs.map((r, i) => `<p style="margin:0 0 4px">${h(ruleSentence(r))} <button type="button" class="btn small" data-editrule="${h(pathOfEl(r))}" data-k="er-${i}">Edit…</button></p>`).join('') || '<p class="muted" style="margin:0 0 6px">None.</p>'}
    <div class="row-flex" style="margin:0"><button type="button" class="btn small" data-act="addjump" data-k="p-addjump">${I.jump}Jump after this…</button><button type="button" class="btn small" data-act="addpre" data-k="p-addpre">Only show this if…</button></div></div>`;
}
function propsPane() {
  const el = S.sel; if (!el) return '';
  if (el.localName === 'qti-pre-condition' || el.localName === 'qti-branch-rule') return `<div class="pane"><h3>${h(ruleSentence(el))}</h3><p class="mono">${h(formulaOfRule(el))}</p><button type="button" class="btn" data-editrule="${h(pathOfEl(el))}" data-k="p-editrule">Edit…</button> <button type="button" class="btn danger" data-act="delete" data-k="p-delrule">Delete</button></div>`;
  const t = el.localName; let html = `<div class="pane"><div class="crumbs">${h(chainOf(el).reverse().map((e) => title(e)).join(' › ') || 'Test')}</div>`;
  const tl = kid(el, 'qti-time-limits');
  html += fld('Title', `<input class="inp" id="p-title" type="text" value="${h(t === 'qti-assessment-item-ref' ? title(el) : el.getAttribute('title') || '')}" data-attr="title" data-k="p-title"${t === 'qti-assessment-item-ref' ? ' readonly' : ''}>`, t === 'qti-assessment-item-ref' ? 'The title of the item itself.' : '', 'p-title');
  html += fld('Identifier', `<input class="inp mono" id="p-id" type="text" value="${h(el.getAttribute('identifier'))}" data-attr="identifier" data-k="p-id">`, t === 'qti-assessment-item-ref' && el.getAttribute('identifier') !== itemDoc(el.getAttribute('href'))?.getAttribute('identifier') ? '<span class="warn-t">Differs from the item’s own identifier (ADR 0015).</span>' : 'No dots: they are reserved for ITEM.VAR (TEST-04).', 'p-id');
  if (t === 'qti-test-part') html += fld('Navigation', `<select class="sel" id="p-nav" data-attr="navigation-mode" data-k="p-nav"><option value="linear"${el.getAttribute('navigation-mode') === 'linear' ? ' selected' : ''}>Linear: one way, no going back</option><option value="nonlinear"${el.getAttribute('navigation-mode') === 'nonlinear' ? ' selected' : ''}>Nonlinear: free to go back</option></select>`, '', 'p-nav') + fld('Submitting', `<select class="sel" id="p-sub" data-attr="submission-mode" data-k="p-sub"><option value="individual"${el.getAttribute('submission-mode') === 'individual' ? ' selected' : ''}>Per item</option><option value="simultaneous"${el.getAttribute('submission-mode') === 'simultaneous' ? ' selected' : ''}>All at the end of the part</option></select>`, 'All at the end: one attempt per item and no feedback during the test; jumps on points inside the part see no points yet (TEST-09).', 'p-sub');
  if (t === 'qti-assessment-section') {
    const s = kid(el, 'qti-selection'); const o = kid(el, 'qti-ordering'); const n = kids(el).filter((c) => STRUCT.includes(c.localName)).length;
    html += `<div class="sec"><h3>Selection and order</h3>${fld('Choose', `<span style="display:flex;gap:6px;align-items:center"><input class="num" id="p-select" type="text" value="${h(s?.getAttribute('select') || '')}" placeholder="all" data-select="1" data-k="p-select"> of ${n}</span>`, 'Empty: all of them. Required children are always chosen.', 'p-select')}
      ${fld('', `<label class="chk"><input type="checkbox" data-repl="1" data-k="p-repl"${s?.getAttribute('with-replacement') === 'true' ? ' checked' : ''}${s ? '' : ' disabled'}>May choose the same one more than once</label>`)}
      ${fld('', `<label class="chk"><input type="checkbox" data-shuffle="1" data-k="p-shuffle"${o?.getAttribute('shuffle') === 'true' ? ' checked' : ''}>Shuffle</label>`, 'Fixed children keep their place.')}
      ${fld('', `<label class="chk"><input type="checkbox" data-battr="visible" data-k="p-visible"${el.getAttribute('visible') !== 'false' ? ' checked' : ''}>Students see this as a section</label>`)}
      ${el.getAttribute('visible') === 'false' ? fld('', `<label class="chk"><input type="checkbox" data-battr="keep-together" data-k="p-keep"${el.getAttribute('keep-together') !== 'false' ? ' checked' : ''}>Keep together when the section above shuffles</label>`) : ''}</div>`;
  }
  if (t === 'qti-assessment-section' || t === 'qti-assessment-item-ref') html += `<div class="sec"><h3>In the section above</h3>${fld('', `<label class="chk"><input type="checkbox" data-battr="required" data-k="p-req"${el.getAttribute('required') === 'true' ? ' checked' : ''}>Always chosen (required)</label>`)}${fld('', `<label class="chk"><input type="checkbox" data-battr="fixed" data-k="p-fixed"${el.getAttribute('fixed') === 'true' ? ' checked' : ''}>Keeps its place when shuffling (fixed)</label>`)}</div>`;
  if (t === 'qti-assessment-item-ref') html += `<div class="sec"><h3>Item</h3>${fld('File', `<span class="mono">${h(el.getAttribute('href'))}</span>`)}${fld('Category', `<input class="inp" id="p-cat" type="text" value="${h(el.getAttribute('category') || '')}" data-attr="category" data-k="p-cat">`, 'Words separated by spaces; used by scores per category.', 'p-cat')}${fld('Variable names', `<button type="button" class="btn small" data-act="mappings" data-k="p-map">${[...el.children].filter((c) => c.localName === 'qti-variable-mapping').length} mapping(s)…</button>`, 'qti-variable-mapping')}${fld('Template values', `<button type="button" class="btn small" data-act="tdefaults" data-k="p-tdef">${[...el.children].filter((c) => c.localName === 'qti-template-default').length} default(s)…</button>`, 'qti-template-default')}</div>`;
  html += `<div class="sec"><h3>Time</h3>${fld('At most', `<span style="display:flex;gap:6px;align-items:center"><input class="num" id="p-max" type="text" value="${h(tl?.getAttribute('max-time') ? +(+tl.getAttribute('max-time') / 60).toFixed(2) : '')}" placeholder="none" data-time="max-time" data-k="p-max"> minutes</span>`, '', 'p-max')}${fld('At least', `<span style="display:flex;gap:6px;align-items:center"><input class="num" id="p-min" type="text" value="${h(tl?.getAttribute('min-time') ? +(+tl.getAttribute('min-time') / 60).toFixed(2) : '')}" placeholder="none" data-time="min-time" data-k="p-min"> minutes</span>`, t === 'qti-assessment-section' || t === 'qti-assessment-item-ref' ? 'Only in linear parts (TEST-06).' : '', 'p-min')}${fld('', `<label class="chk"><input type="checkbox" data-late="1" data-k="p-late"${tl?.getAttribute('allow-late-submission') === 'true' ? ' checked' : ''}${tl ? '' : ' disabled'}>Accept answers after the time</label>`)}</div>`;
  if (t !== 'qti-assessment-test') html += `<div class="sec"><h3>Per item (session control)</h3><p class="help" style="margin:0 0 6px">“Same as above” shows what this level gets from above, and where from.</p>${SC.map(([a, l, d]) => scField(el, a, l, d)).join('')}</div>` + rulesBlock(el);
  html += moreOptions(t);
  return html + '</div>';
}
/** Where the rest of each level lives (sketch; kaart.md has the full list). Not clickable in this prototype. */
const MORE = {
  'qti-assessment-test': [['Instructions for the student', 'Insert › Instructions: a text block above the test, per audience (qti-rubric-block, view; use optional)'], ['Feedback during the test', 'Test score sheet › Feedback: “show right after each answer” (qti-test-feedback access during)'], ['Variables from outside', 'Rules sheet › Variables: context values (qti-context-declaration)'], ['Own outcome variables and lookup tables', 'Rules sheet › Variables (qti-outcome-declaration, interpolation/match table)'], ['Style sheet', 'Test › Style sheet… (qti-stylesheet)'], ['Made with', 'File › Properties: tool name and version (tool-name, tool-version)']],
  'qti-test-part': [['Instructions for the student', 'Insert › Instructions (qti-rubric-block on the part)'], ['Feedback for this part', 'Test score sheet › Feedback, “for part …” (qti-test-feedback in the part)'], ['Section from another file', 'Test › Insert section from file… (qti-assessment-section-ref)']],
  'qti-assessment-section': [['Instructions for the student', 'Insert › Instructions (qti-rubric-block, with a printed variable)'], ['Adaptive selection (CAT)', 'Selection and order › “Chosen by an adaptive engine…”: four references (qti-adaptive-selection); replaces choose/shuffle; not simulated (ADR 0015)'], ['Section from another file', 'Test › Insert section from file… (qti-assessment-section-ref)'], ['Included XML', 'shown as a locked row “included from …” (xi:include), kept as is'], ['Extensions in selection/order', 'kept as is, shown as “extra settings from another tool” (ADR 0015)']],
  'qti-assessment-item-ref': [],
};
function moreOptions(t) {
  const m = MORE[t]; if (!m || !m.length) return '';
  return `<details class="sec more"><summary data-k="p-more"><span class="chev">${I.chev}</span>More at this level</summary><ul class="plain">${m.map(([a, b]) => `<li><b>${h(a)}</b>: ${h(b)}</li>`).join('')}</ul></details>`;
}

// ---- try the test (createTestSession of the engine) ----------------------------------------------------------------------
function tryPane() {
  const r = S.run; const refs = refsIn(root());
  const outs = r ? Object.entries(r.outcomes).filter(([k]) => k !== 'completionStatus') : [];
  const fbs = r ? kids(root()).filter((c) => c.localName === 'qti-test-feedback' && r.outcomes[c.getAttribute('outcome-identifier')]?.value === c.getAttribute('identifier')) : [];
  const skipped = r ? r.steps.filter((s) => s.k === 'jump').flatMap((s) => s.skipped || []) : [];
  return `<div class="pane"><p class="help" style="margin-top:0">A run through the test as one student: which items are chosen (seed), what the jumps do, and the test score. Every number comes from the engine.</p>
    ${fld('Seed', `<span style="display:flex;gap:6px"><input class="num" id="t-seed" type="text" value="${S.seed}" data-seed="1" data-k="t-seed"><button type="button" class="btn small" data-act="newseed" data-k="t-newseed">Another</button></span>`, 'The same seed gives the same draw.', 't-seed')}
    ${fld('Answers', `<select class="sel" id="t-preset" data-preset="1" data-k="t-preset">${[['right', 'All right'], ['wrong', 'All wrong'], ['firstwrong', 'First section wrong, rest right'], ['retry', 'Wrong, then right (second attempt)'], ['custom', 'Per item (below)']].map(([v, t]) => `<option value="${v}"${S.preset === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`, '', 't-preset')}
    ${S.preset === 'custom' ? `<details open><summary data-k="t-items">Per item</summary>${refs.map((x) => { const id = x.getAttribute('identifier'); return fld(h(id), `<select class="sel" data-ans="${h(id)}" data-k="ans-${h(id)}" aria-label="Answer to ${h(id)}">${['right', 'wrong', 'empty', 'wrong-right'].map((v) => `<option${(S.answers[id] || 'right') === v ? ' selected' : ''}>${v}</option>`).join('')}</select>`); }).join('')}</details>` : ''}
    <div class="row-flex" style="margin:0 0 8px"><button type="button" class="btn primary" data-act="run" data-k="t-run">${I.play}Run the test (F9)</button></div>
    ${r ? `<div class="result" role="group" aria-label="Test result"><table><tbody>${outs.map(([k, v]) => `<tr data-out="${h(k)}"${k === 'SCORE' || k === 'PERCENT' ? ' class="big"' : ''}><th scope="row">${h(k)}</th><td>${h(fmtV(v))}</td></tr>`).join('')}</tbody></table></div>
    ${fbs.map((f) => `<div class="fbshow"><b>${h(f.getAttribute('title') || 'Feedback')}</b><div>${h(f.textContent.trim())}</div></div>`).join('')}
    ${skipped.length ? `<p class="warn-t">${skipped.length} item${skipped.length > 1 ? 's were' : ' was'} skipped by a jump but still count${skipped.length > 1 ? '' : 's'} in MAXSCORE: they were selected (ADR 0036).</p>` : ''}
    <h3 style="font-size:var(--qe-fs-m);margin:8px 0 4px">Selection (seed ${S.seed})</h3><ul class="plain" style="margin:0 0 6px;padding-left:18px">${r.notes.map((n) => `<li>${h(n.text)}</li>`).join('') || '<li class="muted">No choosing or shuffling in this test.</li>'}</ul>
    <h3 style="font-size:var(--qe-fs-m);margin:8px 0 4px">Route</h3><ol class="route" aria-label="Route through the test">${r.steps.map((s) => `<li class="${s.k === 'item' ? 'item' : s.k === 'jump' ? 'jump' : s.k === 'skip' ? 'skip' : ''}">${h(s.text)}${s.k === 'item' ? `<span class="sc">${h(fmtV(s.score))}</span>` : ''}${s.skipped?.length ? `<br><span class="muted">skipped: ${h(s.skipped.join(', '))}</span>` : ''}</li>`).join('')}</ol>` : ''}</div>`;
}
const fmtV = (v) => (v === null || v === undefined ? 'NULL' : v.cardinality === 'single' ? (typeof v.value === 'number' ? (Number.isInteger(v.value) ? v.value.toFixed(1) : String(+v.value.toFixed(2))) : String(v.value)) : JSON.stringify(v.value));
function runTest() {
  const test = QtiE.parseXml(xmlString()).root; const items = Object.fromEntries(Object.keys(ITEMS).map((k) => [k, itemRoot(k)]));
  const answers = {}; const firstSec = sectionsIn(root())[0];
  for (const r of refsIn(root())) { const id = r.getAttribute('identifier'); answers[id] = S.preset === 'custom' ? S.answers[id] || 'right' : S.preset === 'firstwrong' ? (firstSec?.contains(r) ? 'wrong' : 'right') : S.preset === 'retry' ? 'wrong-right' : S.preset; }
  S.run = QtiFlow.run(test, items, answers, S.seed); S.seen.run = true;
  const sc = S.run.outcomes.PERCENT ?? S.run.outcomes.SCORE;
  say(`Run with seed ${S.seed}: ${S.run.steps.filter((s) => s.k === 'item').length} items answered${S.run.outcomes.PERCENT ? `, ${fmtV(S.run.outcomes.PERCENT)}%` : `, score ${fmtV(sc)}`}`);
  render();
}

// ---- rule dialog: "jump after this" / "only show this if", in plain words with the formula under it -------------------------
function openRule(kind, existing) {
  const el = existing ? existing.parentElement : S.sel?.localName === 'qti-pre-condition' || S.sel?.localName === 'qti-branch-rule' ? S.sel.parentElement : S.sel;
  if (!el || el.localName === 'qti-assessment-test') { say('Choose a part, section or item first'); render(); return; }
  const part = closestPart(el); const secs = sectionsIn(part || root());
  const laterEls = part ? [...part.querySelectorAll('*')].filter((e) => e.namespaceURI === QTI_NS && (e.localName === 'qti-assessment-section' || e.localName === 'qti-assessment-item-ref') && (e.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) && !el.contains(e)) : [];
  const f0 = existing ? formulaOfRule(existing) : `${secOut((el.localName === 'qti-assessment-section' ? el : secs[0])?.getAttribute('identifier') || 'A')} < 3.0`;
  const st = { kind: existing ? (existing.localName === 'qti-branch-rule' ? 'jump' : 'pre') : kind };
  const build = (dl) => { const w = dl.querySelector('#r-what').value; const op = dl.querySelector('#r-op').value; const n = dl.querySelector('#r-n').value.trim(); if (w === 'custom') return dl.querySelector('#r-f').value; const [k, id] = w.split(':'); const lhs = k === 'sec' ? secOut(id) : k === 'item' ? `${id}.SCORE` : 'SCORE'; const num = /\./.test(n) ? n : `${n || '0'}.0`; return `${lhs} ${op} ${num}`; };
  const refresh = (dl) => { const f = build(dl); if (dl.querySelector('#r-what').value !== 'custom') dl.querySelector('#r-f').value = f; let msg = ''; try { const n = parseFormula(f); const es = []; const t = checkExpr(n, condEnv(), es); const e = es.find((x) => x.sev === 'error'); msg = e ? `<span class="err-t">${h(e.msg)}</span>` : t.b !== 'boolean' && t.b !== 'any' ? '<span class="err-t">A condition must be true or false (RP-03)</span>' : `<span class="ok-t">${h(sayTest(n))}</span>`; } catch (e) { msg = `<span class="err-t">${h(e.message)}</span>`; } const tg = dl.querySelector('#r-target'); const fake = { getAttribute: () => tg?.value, parentElement: el }; dl.querySelector('#r-say').innerHTML = `${msg}${st.kind === 'jump' && tg ? `<br>Skips: ${h(skips({ ...fake, getAttribute: (a) => (a === 'target' ? tg.value : null) }).join(', ') || 'nothing')}` : ''}`; };
  const whats = [...secs.map((s) => [`sec:${s.getAttribute('identifier')}`, `the score of ${secName(title(s))}`]), ['test', 'the test score so far'], ...refsIn(part || root()).filter((r) => r === el || (r.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)).map((r) => [`item:${r.getAttribute('identifier')}`, `the score of item ${r.getAttribute('identifier')}`]), ['custom', 'my own formula']];
  const targets = [...laterEls.map((e) => [e.getAttribute('identifier'), `${KIND[e.localName].toLowerCase()} ${title(e)}`]), ...(el.localName === 'qti-assessment-item-ref' || el.parentElement.localName === 'qti-assessment-section' ? [['EXIT_SECTION', el.localName === 'qti-assessment-section' ? `the end of ${secName(title(el.parentElement))}` : 'the end of this section']] : []), ...(el.localName !== 'qti-test-part' ? [['EXIT_TESTPART', 'the end of the test part']] : []), ['EXIT_TEST', 'the end of the test'], ...(el.localName === 'qti-test-part' ? kids(root()).filter((p) => p.localName === 'qti-test-part' && (p.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)).map((p) => [p.getAttribute('identifier'), `part ${title(p)}`]) : [])];
  const tsel = existing?.getAttribute('target') || 'EXIT_TESTPART';
  openDialog({ title: st.kind === 'jump' ? `Jump after ${title(el)}` : `Only show ${title(el)} if…`, wide: true, body: `<p class="help" style="margin-top:0">${st.kind === 'jump' ? 'Checked when the student is done with it; then the test goes on further ahead (qti-branch-rule). Only forward, only in linear parts.' : 'Checked before it starts; if not true, it is skipped (qti-pre-condition).'}</p>
      <div class="row-flex" style="margin:0 0 8px">If <select class="sel" id="r-what" aria-label="What" data-autofocus>${whats.map(([v, t]) => `<option value="${h(v)}">${h(t)}</option>`).join('')}</select><select class="sel" id="r-op" aria-label="Comparison">${[['<', 'is less than'], ['<=', 'is at most'], ['>=', 'is at least'], ['>', 'is more than'], ['=', 'is']].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select><input class="num" id="r-n" type="text" value="3" aria-label="Number"></div>
      ${st.kind === 'jump' ? fld('then go to', `<select class="sel" id="r-target">${targets.map(([v, t]) => `<option value="${h(v)}"${v === tsel ? ' selected' : ''}>${h(t)}</option>`).join('')}</select>`, '', 'r-target') : ''}
      ${fld('Formula', `<input class="finput" id="r-f" type="text" value="${h(f0)}" spellcheck="false">`, 'The step-4 notation with the test functions (group F). Choose “my own formula” to type it yourself.', 'r-f')}
      <p id="r-say" class="needed" style="margin:8px 0 0"></p>`,
    buttons: [{ label: 'OK', act: 'ok', primary: true }, ...(existing ? [{ label: 'Delete', act: 'del', danger: true }] : []), { label: 'Cancel', act: 'cancel' }],
    init: (dl) => { if (existing) { dl.querySelector('#r-what').value = 'custom'; } refresh(dl); dl.addEventListener('input', () => refresh(dl)); dl.addEventListener('change', (e) => { if (e.target.id === 'r-what' && e.target.value === 'custom') dl.querySelector('#r-f').focus(); refresh(dl); }); },
    onAct: (a, dl) => {
      if (a === 'del') { change(() => existing.parentElement.removeChild(existing), 'Rule deleted (Ctrl+Z brings it back)'); S.sel = el; return true; }
      if (a !== 'ok') return true;
      const f = dl.querySelector('#r-f').value; let n;
      try { n = parseFormula(f); const es = []; checkExpr(n, condEnv(), es); const e = es.find((x) => x.sev === 'error'); if (e) throw new Error(e.msg); } catch (e) { say(`Not saved: ${e.message}`); dl.querySelector('#r-f').focus(); return false; }
      const tgt = st.kind === 'jump' ? dl.querySelector('#r-target').value : null;
      let made = null;
      change(() => { ensureOutcomes(n); const r = mk(st.kind === 'jump' ? 'qti-branch-rule' : 'qti-pre-condition', tgt ? { target: tgt } : {}); r.appendChild(exprDom(n)); if (existing) existing.replaceWith(r); else insertOrdered(el, r); made = r; }, `${st.kind === 'jump' ? 'Jump' : 'Condition'} saved: ${sayTest(n)}`);
      setTimeout(() => { if (made) { S.sel = made; S.focusAfter = 'row-' + pathOfEl(made); render(); } }, 0);
      return true;
    } });
}

/** A condition may only read outcomes (EXPR-02). "The score of section S" is the standard form of ADR 0037 §2: an author-only
 * outcome SCORE_<S> (float, default 0) that the outcome processing keeps, first, behind a NULL guard. The editor makes it
 * when a jump needs it and removes it when the last jump that reads it is gone (pruneSecScores). */
const secScoresIn = (op) => {
  if (!op) return [];
  const out = [];
  for (const c of kids(op)) {
    if (c.localName !== 'qti-outcome-condition' || kids(c).length !== 1) continue;
    const x = readExprDom(kids(kids(c)[0])[0]); const set = kids(kids(c)[0])[1];
    const sid = x?.q === 'not' && x.k[0]?.q === 'is-null' && x.k[0].k[0]?.q === 'test-variables' ? x.k[0].k[0].a['section-identifier'] : null;
    if (sid && set?.localName === 'qti-set-outcome-value' && kids(kids(c)[0]).length === 2) out.push({ sid, id: set.getAttribute('identifier') });
  }
  return out;
};
function secScoreDom(s, weighted) {
  const tv = `TESTVARIABLES(variable-identifier: SCORE, section-identifier: ${s.sid}${weighted ? ', weight-identifier: WEIGHT' : ''})`;
  const set = mk('qti-set-outcome-value', { identifier: s.id }); set.appendChild(exprDom(parseFormula(`SUM(${tv})`)));
  const br = mk('qti-outcome-if'); br.appendChild(exprDom(parseFormula(`NOT(ISNULL(${tv}))`))); br.appendChild(set);
  return mk('qti-outcome-condition', {}, [br]);
}
const secScoreDecl = (s) => mk('qti-outcome-declaration', { identifier: s.id, cardinality: 'single', 'base-type': 'float', view: 'author' }, [mk('qti-default-value', {}, [mk('qti-value', {}, ['0'])])]);
const isSectionId = (sid) => sectionsIn(root()).some((e) => e.getAttribute('identifier') === sid);
/** The outcome that holds the score of section sid: the one there is, or SCORE_<sid> (with _2, _3 … when taken). */
function secOut(sid) {
  const have = scoreModel().secs.find((s) => s.sid === sid); if (have) return have.id;
  let id = `SCORE_${sid}`; let i = 1; while (ids().has(id)) id = `SCORE_${sid}_${++i}`; return id;
}
/** Which section an outcome name is the score of, or null. */
function secOfOut(id) {
  const have = scoreModel().secs.find((s) => s.id === id); if (have) return have.sid;
  const m = /^SCORE_(.+)$/.exec(id); if (!m || ids().has(id)) return null;
  if (isSectionId(m[1])) return m[1];
  const m2 = /^(.+)_\d+$/.exec(m[1]); return m2 && isSectionId(m2[1]) && secOut(m2[1]) === id ? m2[1] : null;
}
const ruleVars = () => { const names = new Set(); const walk = (x) => { if (!x) return; if (x.q === 'variable') names.add(x.a.identifier); (x.k || []).forEach(walk); }; for (const r of [...S.doc.getElementsByTagNameNS(QTI_NS, 'qti-branch-rule'), ...S.doc.getElementsByTagNameNS(QTI_NS, 'qti-pre-condition')]) walk(readExprDom(kids(r)[0])); return names; };
function ensureOutcomes(n) {
  const names = new Set(); const walk = (x) => { if (x.q === 'variable') names.add(x.a.identifier); (x.k || []).forEach(walk); }; walk(n);
  const m = scoreModel(); const add = [];
  for (const v of names) { const sid = m.secs.some((s) => s.id === v) ? null : secOfOut(v); if (sid) add.push({ sid, id: v }); }
  const needScore = names.has('SCORE') && m.none;
  if (!add.length && !needScore) return;
  if (m.std || m.none) { m.secs.push(...add); writeScore(m); return; }
  const op = kid(root(), 'qti-outcome-processing');
  for (const s of add.reverse()) { insertOrdered(root(), secScoreDecl(s)); op.insertBefore(secScoreDom(s, m.weighted), op.firstChild); }
}
/** ADR 0037: when no jump or condition reads a section score any more, its declaration and its condition go. */
function pruneSecScores() {
  const op = kid(root(), 'qti-outcome-processing'); if (!op) return;
  const m = scoreModel(); const used = ruleVars(); const gone = m.secs.filter((s) => !used.has(s.id)); if (!gone.length) return;
  if (m.std) { m.secs = m.secs.filter((s) => used.has(s.id)); writeScore(m); return; }
  for (const s of gone) {
    kids(op).filter((c) => secScoresIn(wrap(c))[0]?.id === s.id).forEach((c) => op.removeChild(c));
    kids(root()).filter((d) => d.localName === 'qti-outcome-declaration' && d.getAttribute('identifier') === s.id).forEach((d) => root().removeChild(d));
  }
}
const wrap = (c) => ({ children: [c] });
// ---- dialogs (shared) --------------------------------------------------------------------------------------------------------
function openDialog(d) {
  S.dlg = d; S.dlgReturn = d.ret || document.activeElement?.dataset?.k;
  let rt = $('#dlgroot'); if (!rt) { rt = document.createElement('div'); rt.id = 'dlgroot'; document.body.appendChild(rt); }
  rt.innerHTML = `<div class="scrim"><div class="dlg ${d.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="dlgtitle"><h2 id="dlgtitle">${h(d.title)}</h2><div class="dlgbody" id="dlgbody">${d.body}</div><div class="dlgbtns">${d.buttons.map((b) => `<button type="button" class="btn ${b.primary ? 'primary' : ''} ${b.danger ? 'danger' : ''}" data-dact="${b.act}">${h(b.label)}</button>`).join('')}</div></div></div>`;
  const app = $('#app'); app.inert = true; app.setAttribute('aria-hidden', 'true');
  d.init?.($('#dlgroot .dlg'));
  ($('#dlgroot [data-autofocus]') || $('#dlgroot .dlgbody input, #dlgroot .dlgbody select') || $('#dlgroot .btn.primary')).focus();
}
function closeDialog() { S.dlg = null; $('#dlgroot').innerHTML = ''; const app = $('#app'); app.inert = false; app.removeAttribute('aria-hidden'); S.focusAfter = S.focusAfter || S.dlgReturn; render(); }
function dlgAct(a) { const d = S.dlg; if (!d) return; const keep = d.onAct?.(a, $('#dlgroot .dlg')); if (keep !== false) closeDialog(); }
function openPairs(kind) {
  const el = S.sel; const isMap = kind === 'mappings'; const name = isMap ? 'qti-variable-mapping' : 'qti-template-default';
  const rows = [...el.children].filter((c) => c.localName === name).map((c) => (isMap ? [c.getAttribute('source-identifier'), c.getAttribute('target-identifier')] : [c.getAttribute('template-identifier'), formulaOfRule(c)]));
  rows.push(['', '']);
  openDialog({ title: isMap ? `Variable names of ${el.getAttribute('identifier')}` : `Template values of ${el.getAttribute('identifier')}`, wide: true, body: `<p class="help" style="margin-top:0">${isMap ? 'Give an outcome of this item another name in the test, so TESTVARIABLES can add up outcomes with different names (qti-variable-mapping).' : 'Overrule the starting value of a template variable of the item (qti-template-default), as a formula.'}</p><table class="t" style="width:100%"><thead><tr><th scope="col">${isMap ? 'Name in the item' : 'Template variable'}</th><th scope="col">${isMap ? 'Name in the test' : 'Value (formula)'}</th></tr></thead><tbody>${rows.map(([a, b], i) => `<tr><td><input class="inp mono" type="text" data-pa="${i}" value="${h(a)}" aria-label="Row ${i + 1}, first"${i === 0 ? ' data-autofocus' : ''}></td><td><input class="inp mono" type="text" data-pb="${i}" value="${h(b)}" aria-label="Row ${i + 1}, second"></td></tr>`).join('')}</tbody></table>`,
    buttons: [{ label: 'OK', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    onAct: (a, dl) => {
      if (a !== 'ok') return true;
      const vals = rows.map((_, i) => [dl.querySelector(`[data-pa="${i}"]`).value.trim(), dl.querySelector(`[data-pb="${i}"]`).value.trim()]).filter(([x, y]) => x && y);
      try { if (!isMap) vals.forEach(([, f]) => parseFormula(f)); } catch (e) { say(`Not saved: ${e.message}`); return false; }
      change(() => { for (const c of [...el.children].filter((c) => c.localName === name)) el.removeChild(c); for (const [x, y] of vals) insertOrdered(el, isMap ? mk(name, { 'source-identifier': x, 'target-identifier': y }) : (() => { const t = mk(name, { 'template-identifier': x }); t.appendChild(exprDom(parseFormula(y))); return t; })()); }, `${vals.length} saved`);
      return true;
    } });
}

// ---- drag and drop (the mouse route; every move also has a key: Alt+Shift+arrows, Enter in the package) ----------------------
let DRAG = null; // { el } from the outline, or { hrefs } from the package
const DROP_CLS = ['drop-into', 'drop-before', 'drop-after'];
const clearDrop = () => $$('tr.drop-into, tr.drop-before, tr.drop-after').forEach((x) => DROP_CLS.forEach((c) => x.classList.toggle(c, false)));
const rowEl = (tr) => rowsOf()[+tr.dataset.row]?.el;
/** Where a drop on this row would go: into a section or part, or before/after an item or section. */
function dropPlace(tr, y) {
  const el = rowEl(tr); if (!el || !STRUCT.includes(el.localName)) return null;
  const r = tr.getBoundingClientRect(); const top = y < r.top + r.height / 3; const bottom = y > r.bottom - r.height / 3;
  const isSec = el.localName === 'qti-assessment-section'; const isPart = el.localName === 'qti-test-part';
  const moving = DRAG?.el; const item = !!DRAG?.hrefs || moving?.localName === 'qti-assessment-item-ref';
  if (moving && (moving === el || moving.contains(el))) return null;
  if (isPart) return item ? null : { el, how: 'into' };
  if (isSec && !top && !bottom) return { el, how: 'into' };
  if (el.parentElement.localName === 'qti-test-part' && item) return isSec ? { el, how: 'into' } : null; // items only in sections
  return { el, how: top ? 'before' : 'after' };
}
const DND = {
  dragstart(e) {
    const li = e.target.closest?.('[data-pk]'); const tr = e.target.closest?.('tr[data-row]');
    if (li) { const href = li.dataset.pk; DRAG = { hrefs: S.pkgSel.has(href) ? [...S.pkgSel] : [href] }; }
    else if (tr) { const el = rowEl(tr); if (!el) return; DRAG = { el }; }
    else return;
    e.dataTransfer.effectAllowed = DRAG.el ? 'move' : 'copy'; e.dataTransfer.setData('text/plain', DRAG.el ? pathOfEl(DRAG.el) : DRAG.hrefs.join(' '));
  },
  dragover(e) {
    const tr = e.target.closest?.('tr[data-row]'); if (!DRAG || !tr) return;
    const p = dropPlace(tr, e.clientY); clearDrop();
    if (!p) return; e.preventDefault(); tr.classList.add('drop-' + p.how);
  },
  dragend() { DRAG = null; clearDrop(); },
  drop(e) {
    const tr = e.target.closest?.('tr[data-row]'); const d = DRAG; if (!d || !tr) { DND.dragend(); return; }
    const p = dropPlace(tr, e.clientY); DND.dragend(); if (!p) return; e.preventDefault();
    if (d.hrefs) { // from the package: the same as Enter in the package, with the drop row as the place
      S.pkgSel = new Set(d.hrefs);
      if (p.how === 'into') S.sel = p.el;
      else if (p.el.localName === 'qti-assessment-item-ref') S.sel = p.how === 'after' ? p.el : p.el.previousElementSibling?.localName === 'qti-assessment-item-ref' ? p.el.previousElementSibling : p.el.parentElement;
      else S.sel = p.el.localName === 'qti-assessment-section' ? p.el : p.el.parentElement;
      addFromPackage(); return;
    }
    const el = d.el; const tgt = p.el;
    change(() => {
      if (p.how === 'into') { if (tgt.localName === 'qti-test-part') tgt.insertBefore(el, kids(tgt).find((c) => c.localName === 'qti-test-feedback') || null); else tgt.appendChild(el); }
      else tgt.parentElement.insertBefore(el, p.how === 'before' ? tgt : tgt.nextSibling);
      S.sel = el;
    }, `${KIND[el.localName]} moved ${p.how === 'into' ? 'into' : p.how} ${KIND[tgt.localName].toLowerCase()} ${title(tgt)}`);
    setTimeout(() => { S.focusAfter = 'row-' + pathOfEl(el); render(); }, 0);
  },
};

// ---- shell --------------------------------------------------------------------------------------------------------------------
const MENUS = () => [
  ['File', [['New test', () => { change(() => load(SAMPLES['new-test.xml'], 'new-test.xml')); }], ['Open year-test.xml (60 items)', () => { load(SAMPLES['big-test.xml'], 'big-test.xml'); S.undo = []; say('Opened the year test: 60 items in 6 sections'); render(); }], ['Show QTI', () => openDialog({ title: `QTI of ${S.file}`, wide: true, body: `<pre class="xml" tabindex="0" style="max-height:440px;overflow:auto;white-space:pre-wrap;font:12px/1.4 var(--qe-font-mono)">${h(xmlString())}</pre>`, buttons: [{ label: 'Close', act: 'cancel', primary: true }] })]]],
  ['Edit', [['Undo', undo, 'Ctrl+Z'], ['Delete', () => del(), 'Delete']]],
  ['View', [['Outline', () => sheet('outline')], ['Test score', () => sheet('score')], ['Rules', () => sheet('rules')], '-', ...[['sections', 'Show: parts and sections'], ['items', 'Show: items too'], ['all', 'Show: everything, with rules']].map(([k, t]) => [`${S.level === k ? '✓ ' : ''}${t}`, () => { S.level = k; render(); }])]],
  ['Test', [['Add a section', () => addSection(), 'Insert'], ['Add a test part', () => addPart()], ['Jump after this…', () => openRule('jump')], ['Only show this if…', () => openRule('pre')], '-', ['Run the test', () => { S.side = 'try'; runTest(); }, 'F9'], ['Next problem', () => nextProblem(), 'F8']]],
  ['Help', [['Keyboard shortcuts', () => openDialog({ title: 'Keyboard shortcuts', body: `<table class="t"><tbody>${[['F6', 'Next area (package, outline, properties)'], ['Arrow keys', 'Move through the outline; Right/Left open and close'], ['Alt+Shift+Up/Down', 'Move'], ['Alt+Shift+Right/Left', 'Into the section above / out'], ['Insert', 'Add a section'], ['Delete', 'Remove'], ['Space / Enter (package)', 'Choose / add to the section'], ['Ctrl+PageDown/Up', 'Next / previous sheet'], ['F8', 'Next problem'], ['F9', 'Run the test']].map(([k, v]) => `<tr><th scope="row" class="mono">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`, buttons: [{ label: 'Close', act: 'cancel', primary: true }] }), 'F1']]],
];
function renderMenubar() { $('#menubar').innerHTML = MENUS().map(([t, items], i) => `<li role="none"><button class="mtop" role="menuitem" aria-haspopup="menu" aria-expanded="${S.menu === i}" data-k="menu-${i}" data-menu="${i}" tabindex="${i === 0 ? 0 : -1}">${t}</button>${S.menu === i ? `<ul class="menu" role="menu" aria-label="${t}">${items.map((x, j) => (x === '-' ? '<li role="separator" class="msep"></li>' : `<li role="none"><button class="mi" role="menuitem" tabindex="-1" data-mi="${i}:${j}" data-k="mi-${i}-${j}">${h(x[0])}${x[2] ? `<span class="k">${x[2]}</span>` : ''}</button></li>`)).join('')}</ul>` : ''}</li>`).join(''); }
function openMenu(i) { S.menu = i; renderMenubar(); $('#menubar .menu .mi')?.focus(); }
function closeMenu(refocus = true) { const i = S.menu; S.menu = null; renderMenubar(); if (refocus) $(`[data-k="menu-${i}"]`)?.focus(); }
const tb = (label, act, o = {}) => `<button class="tbtn" type="button" data-act="${act}" data-k="tb-${act}"${o.title ? ` title="${h(o.title)}"` : ''}>${o.icon || ''}${h(label)}</button>`;
function renderToolbar() {
  $('#toolbar').innerHTML = `<span class="tb-lbl">Test</span>${tb('Section', 'addsec', { icon: I.plus, title: 'Add a section (Insert)' })}${tb('Test part', 'addpart', { icon: I.plus })}${tb('Jump…', 'addjump', { icon: I.jump })}${tb('Only if…', 'addpre')}<span class="tb-sep"></span>${tb('Up', 'mvup', { icon: I.up, title: 'Alt+Shift+Up' })}${tb('Down', 'mvdown', { icon: I.down, title: 'Alt+Shift+Down' })}${tb('Into section above', 'mvin', { icon: I.right, title: 'Alt+Shift+Right' })}${tb('Out', 'mvout', { icon: I.left, title: 'Alt+Shift+Left' })}${tb('Delete', 'delete', { icon: I.del })}<span class="tb-sep"></span>${tb('Run the test', 'run', { icon: I.play, title: 'F9' })}
    <span class="showlevel"><label for="lvl">Show</label><select class="sel" id="lvl" data-level="1" data-k="tb-level"><option value="sections"${S.level === 'sections' ? ' selected' : ''}>parts and sections</option><option value="items"${S.level === 'items' ? ' selected' : ''}>items too</option><option value="all"${S.level === 'all' ? ' selected' : ''}>everything, with rules</option></select></span>`;
  const bs = $$('#toolbar .tbtn'); const keep = bs.find((b) => b.dataset.k === S.tbFocus) || bs[0]; bs.forEach((b) => { b.tabIndex = b === keep ? 0 : -1; });
}
function renderAll() {
  $('#wtitle').textContent = `${S.file} — QTI Editor`;
  renderMenubar(); renderToolbar(); renderPkg();
  $('#doctabs').innerHTML = `<button class="doctab" role="tab" aria-selected="true" tabindex="0" data-k="doc-0">${h(S.file)}</button>`;
  const sheets = [['outline', 'Outline'], ['score', 'Test score'], ['rules', 'Rules']];
  $('#docbody').innerHTML = `<div class="sheetwrap"><section class="sheet" role="tabpanel" id="sheet-${S.sheet}" aria-labelledby="sheettab-${S.sheet}">${S.sheet === 'outline' ? outlineSheet() : S.sheet === 'score' ? scoreSheet() : rulesSheet()}</section></div>
    <div class="sheettabs" role="tablist" aria-label="Sheets">${sheets.map(([k, t]) => `<button class="sheettab" role="tab" id="sheettab-${k}" aria-controls="sheet-${k}" aria-selected="${S.sheet === k}" tabindex="${S.sheet === k ? 0 : -1}" data-sheet="${k}" data-k="sheettab-${k}">${t}</button>`).join('')}<span class="grow"></span><span class="hint">Ctrl+PageDown / PageUp: next / previous sheet</span></div>`;
  $('#side').innerHTML = `<div class="ptabs" role="tablist" aria-label="Side panel"><button class="ptab" role="tab" id="st-props" aria-selected="${S.side === 'props'}" tabindex="${S.side === 'props' ? 0 : -1}" data-side="props" data-k="side-props" aria-controls="sidepanel">Properties</button><button class="ptab" role="tab" id="st-try" aria-selected="${S.side === 'try'}" tabindex="${S.side === 'try' ? 0 : -1}" data-side="try" data-k="side-try" aria-controls="sidepanel">Try the test</button></div><div class="sidebody" role="tabpanel" id="sidepanel" aria-labelledby="st-${S.side}">${S.side === 'try' ? tryPane() : propsPane()}</div>`;
  const ps = problems(); const er = ps.filter((p) => p.severity === 'error').length;
  $('#status').innerHTML = `<span class="grow" aria-hidden="true">${h(S.toast || 'Ready')}</span><span>${refsIn(root()).length} items · ${sectionsIn(root()).length} sections · ${kids(root()).filter((c) => c.localName === 'qti-test-part').length} part(s)</span><button type="button" data-act="nextprob" data-k="st-probs" title="F8">${ps.length ? `<span class="${er ? 'err-t' : 'warn-t'}">${ps.length} problem${ps.length > 1 ? 's' : ''}</span>` : 'No problems'}</button>`;
}
function sheet(k) { S.sheet = k; S.focusAfter = 'sheettab-' + k; render(); }

// ---- structure operations --------------------------------------------------------------------------------------------------
function addSection() {
  let parent; let after = null; const e = S.sel;
  if (!e || e.localName === 'qti-assessment-test') parent = kids(root()).filter((c) => c.localName === 'qti-test-part').pop();
  else if (e.localName === 'qti-test-part') parent = e;
  else { const s = e.localName === 'qti-assessment-section' ? e : e.closest ? targetSection() : null; after = s || null; parent = s ? s.parentElement : closestPart(e); }
  let made;
  change(() => { const letter = String.fromCharCode(65 + sectionsIn(root()).length); const id = newId(letter); made = mk('qti-assessment-section', { identifier: id, title: `Section ${id}`, visible: 'true' }); if (after) parent.insertBefore(made, after.nextSibling); else insertOrdered(parent, made); }, 'Section added: choose items in the package and press Enter');
  setTimeout(() => { S.sel = made; S.focusAfter = 'row-' + pathOfEl(made); render(); }, 0);
}
function addPart() { let made; change(() => { const id = newId('part-' + (kids(root()).filter((c) => c.localName === 'qti-test-part').length + 1)); made = insertOrdered(root(), mk('qti-test-part', { identifier: id, 'navigation-mode': 'linear', 'submission-mode': 'individual' })); made.appendChild(mk('qti-assessment-section', { identifier: newId(String.fromCharCode(65 + sectionsIn(root()).length)), title: 'New section', visible: 'true' })); }, 'Test part added'); setTimeout(() => { S.sel = made; S.focusAfter = 'row-' + pathOfEl(made); render(); }, 0); }
function del() { const e = S.sel; if (!e || e === root()) return; const p = e.parentElement; const prevRow = rowsOf(); const i = prevRow.findIndex((r) => r.el === e); change(() => { p.removeChild(e); S.sel = p; }, `${KIND[e.localName] || 'Rule'} ${e.localName.startsWith('qti-assessment') || e.localName === 'qti-test-part' ? title(e) : ''} removed (Ctrl+Z brings it back)`); setTimeout(() => { const rows = rowsOf(); S.sel = (rows[Math.min(i, rows.length - 1)] || rows[0]).el; S.focusAfter = 'row-' + pathOfEl(S.sel); render(); }, 0); }
function move(dir) {
  const e = S.sel; if (!e || e === root()) return; const p = e.parentElement; let msg = '';
  change(() => {
    const sib = (d) => { let s = d < 0 ? e.previousElementSibling : e.nextElementSibling; while (s && s.localName !== e.localName && !(STRUCT.includes(s.localName) && STRUCT.includes(e.localName))) s = d < 0 ? s.previousElementSibling : s.nextElementSibling; return s; };
    if (dir === 'up') { const s = sib(-1); if (s) { p.insertBefore(e, s); msg = 'Moved up'; } else msg = 'Already first'; }
    if (dir === 'down') { const s = sib(1); if (s) { p.insertBefore(e, s.nextSibling); msg = 'Moved down'; } else msg = 'Already last'; }
    if (dir === 'in') { const s = sib(-1); if (s && s.localName === 'qti-assessment-section') { s.appendChild(e); msg = `Moved into section ${title(s)}`; } else msg = 'There is no section just above to move into'; }
    if (dir === 'out') { if (p.localName === 'qti-assessment-section' && (e.localName !== 'qti-assessment-item-ref' || p.parentElement.localName === 'qti-assessment-section')) { p.parentElement.insertBefore(e, p.nextSibling); msg = 'Moved out, after its section'; } else msg = p.localName === 'qti-assessment-section' ? 'An item must stay in a section' : 'Already at the outer level'; }
  });
  say(msg); S.focusAfter = 'row-' + pathOfEl(e);
}

// ---- paths ---------------------------------------------------------------------------------------------------------------------
function checkPaths() {
  const parts = kids(root()).filter((c) => c.localName === 'qti-test-part'); const secs = sectionsIn(root());
  const A = secs.find((s) => s.getAttribute('identifier') === 'A'); const B = secs.find((s) => s.getAttribute('identifier') === 'B');
  const p = {
    p1: parts.length === 1 && parts[0].getAttribute('navigation-mode') === 'linear' && secs.length === 2 && refsIn(root()).length === 8,
    p2: !!(B && kid(B, 'qti-selection')?.getAttribute('select') === '3' && kids(B).filter((c) => c.localName === 'qti-assessment-item-ref').length === 5 && kid(B, 'qti-ordering')?.getAttribute('shuffle') === 'true'),
    p3: kid(root(), 'qti-time-limits')?.getAttribute('max-time') === '1800' && !!(A && kid(A, 'qti-item-session-control')?.getAttribute('max-attempts') === '2'),
    p4: !!(A && kids(A).some((c) => c.localName === 'qti-branch-rule' && (() => { const x = readExprDom(kids(c)[0]); return x?.q === 'lt' && x.k[0]?.q === 'variable' && secOfOut(x.k[0].a.identifier) === 'A' && +x.k[1]?.text === 3; })() && skips(c).some((s) => s.startsWith('Section B')))),
    p5: scoreModel().mode === 'percent' && refsIn(root()).some((r) => [...r.children].some((c) => c.localName === 'qti-weight' && c.getAttribute('value') === '2')) && scoreModel().feedback.some((f) => f.min === 70),
    p6: !!(S.run && S.seen.run && S.run.outcomes.PERCENT),
  };
  if (S.file !== 'new-test.xml') return;
  for (const k of Object.keys(p)) $('#' + k)?.classList.toggle('done', !!p[k]);
}

// ---- events --------------------------------------------------------------------------------------------------------------------
function act(a) {
  if (a === 'addsec') return addSection(); if (a === 'addpart') return addPart();
  if (a === 'addjump') return openRule('jump'); if (a === 'addpre') return openRule('pre');
  if (a.startsWith('mv')) return move({ mvup: 'up', mvdown: 'down', mvin: 'in', mvout: 'out' }[a]);
  if (a === 'delete') return del();
  if (a === 'run') { S.side = 'try'; S.focusAfter = 't-run'; return runTest(); }
  if (a === 'newseed') { S.seed = Math.floor(Math.random() * 1000); S.run = null; render(); return; }
  if (a === 'addpkg') return addFromPackage();
  if (a === 'nextprob') return nextProblem();
  if (a === 'mappings' || a === 'tdefaults') return openPairs(a);
  if (a === 'fbadd') { const min = +$('#fb-min').value; const text = $('#fb-text').value.trim(); if (!text || isNaN(min)) { say('Give a threshold and a text'); return; } const m = scoreModel(); if (m.feedback.some((f) => f.min === min)) { say('There is already feedback for this threshold'); return; } m.feedback.push({ min, text, title: $('#fb-title').value.trim() }); m.feedback.sort((x, y) => y.min - x.min); if (m.none) m.mode = 'sum'; change(() => writeScore(m), `Feedback at ${min}${m.mode === 'percent' ? '%' : ''} added`); S.focusAfter = 'fb-add'; return; }
  if (a === 'ownrules') { change(() => { const op = kid(root(), 'qti-outcome-processing'); op.appendChild(S.doc.createComment(' own rules ')); }, 'The test score is now your own rules: the editor no longer rewrites them'); return; }
  if (a === 'stdrules') { const m = scoreModel(); openDialog({ title: 'Back to the standard test score?', body: '<p>Your rules are replaced by the standard test score from the Score sheet. Ctrl+Z brings them back.</p>', buttons: [{ label: 'Replace my rules', act: 'ok', danger: true }, { label: 'Keep my rules', act: 'cancel', primary: true }], onAct: (x) => { if (x === 'ok') change(() => writeScore(m), 'Standard test score'); return true; } }); return; }
}
function onClick(e) {
  const t = e.target.closest('button, tr[data-row], li[data-pk]'); if (!t) { if (S.menu !== null && !e.target.closest('#menubar')) { S.menu = null; renderMenubar(); } return; }
  const d = t.dataset;
  if (t.closest('#dlgroot')) { if (d.dact) dlgAct(d.dact); return; }
  if (d.menu !== undefined) { S.menu === +d.menu ? closeMenu() : openMenu(+d.menu); return; }
  if (d.mi) { const [i, j] = d.mi.split(':').map(Number); const item = MENUS()[i][1][j]; S.menu = null; renderMenubar(); item[1](); return; }
  if (S.menu !== null) { S.menu = null; renderMenubar(); }
  if (d.sheet) return sheet(d.sheet);
  if (d.side) { S.side = d.side; S.focusAfter = 'side-' + d.side; render(); return; }
  if (d.pk) { S.pkgActive = pkgItems().indexOf(d.pk); S.pkgSel.has(d.pk) ? S.pkgSel.delete(d.pk) : S.pkgSel.add(d.pk); S.focusAfter = 'pkg-list'; render(); return; }
  if (d.row !== undefined && !e.target.closest('[data-tw]')) { const r = rowsOf()[+d.row]; if (r) { S.sel = r.el; S.focusAfter = 'row-' + pathOfEl(r.el); render(); } return; }
  if (e.target.closest('[data-tw]')) { const r = rowsOf()[+e.target.closest('[data-tw]').dataset.tw]; S.collapsed.has(r.el) ? S.collapsed.delete(r.el) : S.collapsed.add(r.el); S.sel = r.el; S.focusAfter = 'row-' + pathOfEl(r.el); render(); return; }
  if (d.editrule) return openRule(null, elOfPath(d.editrule));
  if (d.prob !== undefined) return goProblem(+d.prob);
  if (d.fbdel !== undefined) { const m = scoreModel(); m.feedback.splice(+d.fbdel, 1); change(() => writeScore(m), 'Feedback removed'); return; }
  if (d.act) { if (t.getAttribute('aria-disabled') === 'true') { say('Not available here'); return; } return act(d.act); }
}
function onChange(e) {
  const t = e.target; const d = t.dataset; if (t.closest('#dlgroot')) return; const el = S.sel;
  if (d.level) { S.level = t.value; later(); return; }
  if (d.pkgfilter !== undefined) return;
  if (d.seed) { S.seed = parseInt(t.value, 10) || 0; S.run = null; later(); return; }
  if (d.preset) { S.preset = t.value; S.run = null; later(); return; }
  if (d.ans) { S.answers[d.ans] = t.value; S.run = null; later(); return; }
  if (d.smode) { const m = scoreModel(); m.mode = t.value; change(() => writeScore(m), t.value === 'percent' ? 'The test score is a percentage of the maximum' : 'The test score is the sum of the item scores'); return; }
  if (d.scat) { const m = scoreModel(); m.cats = t.checked ? [...m.cats, d.scat] : m.cats.filter((c) => c !== d.scat); change(() => writeScore(m), t.checked ? `Score for category ${d.scat}` : ''); return; }
  if (d.weight) { const r = elOfPath(d.weight); const v = t.value.trim(); const m = scoreModel(); change(() => { for (const c of [...r.children].filter((c) => c.localName === 'qti-weight' && c.getAttribute('identifier') === 'WEIGHT')) r.removeChild(c); if (v && +v !== 1) insertOrdered(r, mk('qti-weight', { identifier: 'WEIGHT', value: v })); m.weighted = refsIn(root()).some((x) => [...x.children].some((c) => c.localName === 'qti-weight')); if (m.std && !m.none) writeScore(m); }, `Weight of ${r.getAttribute('identifier')}: ${v || 1}`); return; }
  if (d.cat) { const r = elOfPath(d.cat); change(() => (t.value.trim() ? r.setAttribute('category', t.value.trim()) : r.removeAttribute('category'))); return; }
  if (d.opf) { const b = elOfPath(d.opf); let n; try { n = parseFormula(t.value); const es = []; checkExpr(n, testEnv(), es); const er = es.find((x) => x.sev === 'error'); if (er) throw new Error(er.msg); } catch (er) { t.setAttribute('aria-invalid', 'true'); say(`Not saved: ${er.message}`); return; } change(() => { const x = kids(b)[0]; x.replaceWith(exprDom(n)); }, 'Rule saved'); return; }
  if (!el) return;
  if (d.attr) { const v = t.value.trim(); if (d.attr === 'identifier' && (!/^[A-Za-z_][\w-]*$/.test(v) || (ids().has(v) && v !== el.getAttribute('identifier')))) { t.setAttribute('aria-invalid', 'true'); say(!/^[A-Za-z_][\w-]*$/.test(v) ? 'An identifier starts with a letter and has no dots or spaces (TEST-04)' : `${v} is already used (TEST-04)`); return; } change(() => (v ? el.setAttribute(d.attr, v) : el.removeAttribute(d.attr))); return; }
  if (d.battr) { change(() => { const v = t.checked ? 'true' : 'false'; const dflt = { visible: null, required: 'false', fixed: 'false', 'keep-together': 'true' }[d.battr]; if (d.battr === 'visible' || v !== dflt) el.setAttribute(d.battr, v); else el.removeAttribute(d.battr); }); return; }
  if (d.select !== undefined) { const v = t.value.trim(); const n = kids(el).filter((c) => STRUCT.includes(c.localName)).length; if (v && (!/^\d+$/.test(v) || +v < 1)) { t.setAttribute('aria-invalid', 'true'); say('Give a whole number'); return; } change(() => { let s = kid(el, 'qti-selection'); if (!v) { if (s) el.removeChild(s); return; } if (!s) s = insertOrdered(el, mk('qti-selection')); s.setAttribute('select', v); }, v ? `Choose ${v} of ${n}${+v > n ? ' — more than there are (TEST-03)' : ''}` : 'All of them'); return; }
  if (d.repl) { change(() => { const s = kid(el, 'qti-selection'); if (t.checked) s.setAttribute('with-replacement', 'true'); else s.removeAttribute('with-replacement'); }); return; }
  if (d.shuffle) { change(() => { let o = kid(el, 'qti-ordering'); if (!t.checked) { if (o) el.removeChild(o); return; } if (!o) o = insertOrdered(el, mk('qti-ordering')); o.setAttribute('shuffle', 'true'); }, t.checked ? 'Shuffled' : 'In this order'); return; }
  if (d.time) { const v = t.value.trim().replace(',', '.'); if (v && isNaN(+v)) { t.setAttribute('aria-invalid', 'true'); return; } change(() => { let tl = kid(el, 'qti-time-limits'); if (!tl && v) tl = insertOrdered(el, mk('qti-time-limits')); if (!tl) return; if (v) tl.setAttribute(d.time, String(Math.round(+v * 60))); else tl.removeAttribute(d.time); if (!tl.attributes.length) el.removeChild(tl); }, v ? `${d.time === 'max-time' ? 'At most' : 'At least'} ${v} minutes` : ''); return; }
  if (d.late) { change(() => { const tl = kid(el, 'qti-time-limits'); if (t.checked) tl.setAttribute('allow-late-submission', 'true'); else tl.removeAttribute('allow-late-submission'); }); return; }
  if (d.sc) { change(() => { let c = kid(el, 'qti-item-session-control'); if (!t.value) { if (c) { c.removeAttribute(d.sc); if (!c.attributes.length) el.removeChild(c); } return; } if (!c) c = insertOrdered(el, mk('qti-item-session-control')); c.setAttribute(d.sc, t.value); }, t.value ? `${SC.find((x) => x[0] === d.sc)[1]}: ${d.sc === 'max-attempts' ? fmtAttempts(t.value) : t.value === 'true' ? 'yes' : 'no'} here (and below, unless set lower)` : 'Same as above'); return; }
}
function onInput(e) { if (e.target.dataset.pkgfilter !== undefined) { S.filter = e.target.value; S.pkgActive = 0; renderPkg(); $('[data-k="pkg-filter"]').focus(); const i = $('[data-k="pkg-filter"]'); i.setSelectionRange(i.value.length, i.value.length); } }
const REGIONS = ['#menubar', '#toolbar', '#pkg', '#docbody', '#side', '#status'];
function onKey(e) {
  const t = e.target; const k = e.key; const ctrl = e.ctrlKey || e.metaKey;
  if (S.dlg) {
    if (k === 'Escape') { e.preventDefault(); dlgAct('cancel'); return; }
    if (k === 'Tab') { const f = $$('#dlgroot button, #dlgroot input, #dlgroot select, #dlgroot [tabindex="0"]').filter((x) => !x.disabled && x.offsetParent); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } return; }
    if (k === 'Enter' && !t.closest('button') && t.type !== 'checkbox') { e.preventDefault(); dlgAct(S.dlg.buttons.find((b) => b.primary)?.act || 'ok'); }
    return;
  }
  if (k === 'F6') { e.preventDefault(); const i = REGIONS.findIndex((s) => t.closest(s)); for (let j = 1; j <= REGIONS.length; j++) { const r = $(REGIONS[(i + (e.shiftKey ? -j : j) + REGIONS.length * 2) % REGIONS.length]); const f = r?.querySelector('[tabindex="0"], button, input, select'); if (f) { f.focus(); return; } } return; }
  if (k === 'F10') { e.preventDefault(); $('#menubar .mtop').focus(); return; }
  if (k === 'F8') { e.preventDefault(); return nextProblem(); }
  if (k === 'F9') { e.preventDefault(); return act('run'); }
  if (ctrl && (k === 'PageDown' || k === 'PageUp')) { e.preventDefault(); const sh = ['outline', 'score', 'rules']; return sheet(sh[(sh.indexOf(S.sheet) + (k === 'PageDown' ? 1 : 2)) % 3]); }
  const inField = t.matches?.('input, textarea, select');
  if (ctrl && !inField && (k === 'z' || k === 'Z')) { e.preventDefault(); return undo(); }
  if (t.closest('#menubar')) {
    const tops = $$('#menubar .mtop'); const ti = t.dataset.menu !== undefined ? +t.dataset.menu : S.menu;
    if (t.classList.contains('mtop')) { if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); const n = (ti + (k === 'ArrowRight' ? 1 : -1) + tops.length) % tops.length; if (S.menu !== null) openMenu(n); else tops[n].focus(); } else if (k === 'ArrowDown' || k === 'Enter' || k === ' ') { e.preventDefault(); openMenu(ti); } else if (k === 'Escape') closeMenu(); return; }
    if (t.classList.contains('mi')) { const mis = $$('#menubar .menu .mi'); const i = mis.indexOf(t); if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); mis[(i + (k === 'ArrowDown' ? 1 : -1) + mis.length) % mis.length].focus(); } else if (k === 'Escape') { e.preventDefault(); closeMenu(); } else if (k === 'Tab') closeMenu(false); return; }
    return;
  }
  if (t.closest('#toolbar') && t.classList.contains('tbtn') && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(k)) { e.preventDefault(); const bs = $$('#toolbar .tbtn'); let i = bs.indexOf(t); i = k === 'Home' ? 0 : k === 'End' ? bs.length - 1 : (i + (k === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length; bs.forEach((b) => { b.tabIndex = -1; }); bs[i].tabIndex = 0; bs[i].focus(); S.tbFocus = bs[i].dataset.k; return; }
  if (t.getAttribute('role') === 'tab' && ['ArrowRight', 'ArrowLeft'].includes(k)) { e.preventDefault(); const tabs = $$('[role="tab"]', t.parentElement); const i = (tabs.indexOf(t) + (k === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length; tabs[i].click(); return; }
  // the package listbox: arrows, Space chooses, Enter adds
  if (t.dataset.k === 'pkg-list') {
    const list = pkgItems();
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); S.pkgActive = Math.max(0, Math.min(list.length - 1, S.pkgActive + (k === 'ArrowDown' ? 1 : -1))); renderPkg(); $('[data-k="pkg-list"]').focus(); $('#pkg .active')?.scrollIntoView({ block: 'nearest' }); return; }
    if (k === ' ') { e.preventDefault(); const it = list[S.pkgActive]; S.pkgSel.has(it) ? S.pkgSel.delete(it) : S.pkgSel.add(it); renderPkg(); $('[data-k="pkg-list"]').focus(); say(`${S.pkgSel.size} chosen`); return; }
    if (k === 'Enter') { e.preventDefault(); S.focusAfter = 'pkg-list'; return addFromPackage(); }
    return;
  }
  // the outline (APG treegrid, row focus)
  const row = t.closest?.('tr[data-row]');
  if (row && t === row) {
    const rows = rowsOf(); const i = +row.dataset.row; const r = rows[i]; S.sel = r.el;
    const go = (j) => { if (j < 0 || j >= rows.length) return; S.sel = rows[j].el; S.focusAfter = 'row-' + pathOfEl(rows[j].el); render(); };
    if (e.altKey && e.shiftKey && k.startsWith('Arrow')) { e.preventDefault(); return move({ ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'in', ArrowLeft: 'out' }[k]); }
    if (k === 'ArrowDown') { e.preventDefault(); return go(i + 1); }
    if (k === 'ArrowUp') { e.preventDefault(); return go(i - 1); }
    if (k === 'Home') { e.preventDefault(); return go(0); }
    if (k === 'End') { e.preventDefault(); return go(rows.length - 1); }
    if (k === 'ArrowRight') { e.preventDefault(); if (rows[i].kids && S.collapsed.has(r.el)) { S.collapsed.delete(r.el); render(); } else if (rows[i + 1]?.level > r.level) go(i + 1); return; }
    if (k === 'ArrowLeft') { e.preventDefault(); if (rows[i].kids && !S.collapsed.has(r.el)) { S.collapsed.add(r.el); render(); } else { for (let j = i - 1; j >= 0; j--) if (rows[j].level < r.level) return go(j); } return; }
    if (k === 'Insert') { e.preventDefault(); return addSection(); }
    if (k === 'Delete') { e.preventDefault(); return del(); }
    if (k === 'Enter' || k === 'F2') { e.preventDefault(); if (r.rule) return openRule(null, r.el); S.side = 'props'; S.focusAfter = 'p-title'; render(); return; }
  }
}
// A row that gets focus from a mouse press is selected at once, but the page is redrawn only when the button is up again:
// redrawing under a pressed button would take the row away that a drag starts from.
let pressed = false; let redraw = false;
function onFocusIn(e) { const tr = e.target.closest?.('tr[data-row]'); if (tr && e.target === tr) { const r = rowsOf()[+tr.dataset.row]; if (r && S.sel !== r.el) { S.sel = r.el; if (pressed) redraw = true; else later(); } } }
const released = () => { pressed = false; if (redraw) { redraw = false; later(); } };

function start() {
  load(SAMPLES['new-test.xml'], 'new-test.xml');
  const app = $('#app');
  app.addEventListener('click', onClick); document.addEventListener('click', (e) => { if (e.target.closest('#dlgroot')) onClick(e); });
  for (const [ev, fn] of Object.entries(DND)) app.addEventListener(ev, fn);
  document.addEventListener('pointerdown', () => { pressed = true; }, true); document.addEventListener('pointerup', released, true); document.addEventListener('dragend', released, true);
  document.addEventListener('keydown', onKey); app.addEventListener('change', onChange); app.addEventListener('input', onInput); app.addEventListener('focusin', onFocusIn);
  window.qte = { S, xml: xmlString, problems: () => problems().map((p) => `${p.severity}:${p.ruleId}`), run: () => S.run && Object.fromEntries(Object.entries(S.run.outcomes).map(([k, v]) => [k, fmtV(v)])), steps: () => S.run?.steps.map((s) => s.text), flow: QtiFlow };
  render();
}
start();
