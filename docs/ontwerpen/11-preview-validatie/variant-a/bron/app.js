// ===== Step 11, variant A: "Try it like a student, with the receipt beside it" =====================================
// Edit view: the item as a page with wavy underlines, and Word's Editor pane on the right: one problem at a time with
// its fixes and "Why", the whole list under it, F8 / Shift+F8 to walk. Preview (Ctrl+F2): the student page as one
// player draws it, a one-line scenario above it, and the receipt on the right: per attempt what was answered, the
// score, which feedback showed and why the rest did not, and the rules that ran (trace).
// Every number comes from packages/qti-model: item sessions, template processing, trace, preview signals, validate,
// checkSerializable. This page draws the student view (a stand-in for qti-components) and checks min-choices before
// accepting an answer the way a player does with validate-responses.
const SAMPLES = /*SAMPLES*/null; // file → XML
const QTI_NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ic = (d) => `<svg class="i" viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { play: ic('M5 3l8 5-8 5z'), back: ic('M13 8h-9 M7 4.5l-3.5 3.5 3.5 3.5'), next: ic('M3 8h9 M9 4.5l3.5 3.5-3.5 3.5'), redo: ic('M12.5 5.5A5 5 0 1 0 13 9 M13 2.5v3h-3'), lock: ic('M4.5 7.5h7v6h-7z M6 7.5V5.5a2 2 0 0 1 4 0v2'), check: ic('M3 8.5l3 3 7-7'), x: ic('M4 4l8 8 M12 4l-8 8'), person: ic('M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M3 14c.5-3 2.5-4.5 5-4.5s4.5 1.5 5 4.5'), gear: ic('M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z M8 1.5v2 M8 12.5v2 M1.5 8h2 M12.5 8h2'), shuffle: ic('M2 4.5h3l6 7h3 M2 11.5h3l6-7h3') };
const ORDER_FILES = ['capital.xml', 'river.xml', 'sum.xml', 'plants.xml', 'rivers2.xml', 'fuzzy.xml', 'imported.xml'];

const S = { cur: 'capital.xml', docs: {}, undo: [], mode: 'edit', sheet: null, probKey: null, kinds: { e: true, w: true, n: true, t: true, u: true }, why: false, scen: null, seed: 1, shuffleSeed: 1, locks: {}, pnp: new Set(), gloss: new Set(), pv: null, toast: '', menu: null, dlg: null, focusAfter: null, seen: { f8: 0, fixes: 0, draws: 0 }, pkgFilter: 'problems', pkgBy: 'item' };
const DEFAULT_SCEN = () => ({ maxAttempts: 1, showFeedback: true, allowReview: true, showSolution: true, validateResponses: false, view: 'candidate', lang: '', context: {} });
S.scen = DEFAULT_SCEN();
const doc = () => S.docs[S.cur];
const root = () => doc().documentElement;
const kids = (el) => [...el.children].filter((c) => c.namespaceURI === QTI_NS);
const kid = (el, n) => kids(el).find((c) => c.localName === n);
const xmlString = () => new XMLSerializer().serializeToString(doc());
const titleOf = () => root().getAttribute('title') || S.cur;
function load(file, xml) { S.docs[file] = new DOMParser().parseFromString(xml, 'application/xml'); }

// ---- undo, messages, render (focus kept by data-k) --------------------------------------------------------------
function change(fn, msg) { S.undo.push([S.cur, xmlString()]); fn(); PROB.key = null; if (S.pv) restart(); if (msg) say(msg); later(); }
function undo() { const u = S.undo.pop(); if (!u) { say('Nothing to undo'); render(); return; } S.cur = u[0]; load(u[0], u[1]); PROB.key = null; say('Undone'); render(); }
function say(m) { S.toast = m; const l = $('#live'); if (l) { l.textContent = ''; setTimeout(() => { l.textContent = m; }, 30); } }
let queued = false;
function later() { if (!queued) { queued = true; setTimeout(() => { queued = false; render(); }, 0); } }
function render() {
  const a = document.activeElement; const k = a?.dataset?.k;
  renderAll();
  let want = S.focusAfter || k; S.focusAfter = null;
  if (want === 'pv-first') want = $('#docbody .page input:not([disabled]):not([readonly]), #docbody .page select:not([disabled])')?.dataset.k || 'pv-submit';
  let el = want && document.querySelector(`[data-k="${CSS.escape(want)}"]`);
  if (!el && (a === document.body || !document.contains(a))) el = $('#side button, #side [tabindex="0"], #docbody button');
  if (el && document.activeElement !== el) el.focus();
  checkPaths();
}

// ---- paths in the validation-layer form ---------------------------------------------------------------------------
function pathOfEl(el) { const steps = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const same = e.parentElement ? [...e.parentElement.children].filter((c) => c.localName === e.localName) : [e]; steps.unshift(`/${e.localName}[${same.indexOf(e) + 1}]`); } return steps.join(''); }
function elOfPath(p, d = doc()) { if (!p) return null; let cur = null; for (const m of p.replace(/@.*$/, '').matchAll(/\/([\w:.-]+)\[(\d+)\]/g)) { const [, n, i] = m; const pool = cur ? [...cur.children].filter((c) => c.localName === n.replace(/^.*:/, '')) : [d.documentElement]; cur = pool[+i - 1]; if (!cur) return null; } return cur; }
const mk = (name, attrs = {}, kids2 = []) => { const e = doc().createElementNS(QTI_NS, name); for (const [k, v] of Object.entries(attrs)) if (v !== undefined) e.setAttribute(k, v); for (const c of kids2) e.appendChild(typeof c === 'string' ? doc().createTextNode(c) : c); return e; };
const excerpt = (el, n = 48) => { const t = (el?.textContent || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const readExprDom = (el) => { if (!el) return null; const n = { q: el.localName.replace(/^qti-/, ''), a: {}, k: [] }; for (const a of el.attributes) n.a[a.name] = a.value; if (n.q === 'base-value') n.text = el.textContent; else n.k = kids(el).map(readExprDom); return n; };
const ENV = { label: (id) => (id === 'RESPONSE' ? 'the answer' : id) };
const sayEl = (el) => { try { return sayExpr(readExprDom(el), ENV); } catch { return el.localName; } };

// ---- the engine ------------------------------------------------------------------------------------------------------
const engineDoc = (x = xmlString()) => QtiE.parseXml(x);
const fmtV = (v) => (v === null || v === undefined ? 'empty (NULL)' : Array.isArray(v.value) ? v.value.map((x) => QtiE.formatScalar(v.baseType, x)).join(', ') || 'empty' : QtiE.formatScalar(v.baseType, v.value));
const valueHas = (v, id) => !!v && (Array.isArray(v.value) ? v.value.map(String).includes(id) : String(v.value) === id);
const declOf = (id, d = doc()) => [...d.documentElement.children].find((c) => /declaration$/.test(c.localName) && c.getAttribute('identifier') === id);

// ---- problems: XSD (layer 1), the rule catalog (layer 2), found when trying (layer 3), updated to 3.0.1 --------------
const SPEC_URL = { info: 'https://www.imsglobal.org/spec/qti/v3p0/info', impl: 'https://www.imsglobal.org/spec/qti/v3p0/impl', bind: 'https://www.imsglobal.org/spec/qti/v3p0/bind' };
const specLink = (ref) => { const m = /^(info|impl|bind)[-\d.]*(§[\d.]+)?(#.*)?$/.exec(ref); if (!m) return { href: '', label: ref }; return { href: SPEC_URL[m[1]] + (m[3] || ''), label: `${{ info: 'Information Model', impl: 'Implementation Guide', bind: 'Binding' }[m[1]]} ${m[2] || ''}`.trim() }; };
// English titles of the rules this prototype shows (the catalog's titles are Dutch; the app takes them from i18n keys)
const RULE_TITLE = { 'FB-01': 'Feedback can be seen', 'CAT-01': 'A link to alternative content needs its catalog', 'BIND-01': 'An interaction needs a declared response', 'BIND-02': 'Type and cardinality fit the interaction', 'IDREF-01': 'Every reference points to an existing id', 'MINMAX-01': 'Maximum choices not below the minimum', 'INLINE-01': 'Inline choice: at most one', 'PV-01': 'A printed variable shows a declared variable', 'OUT-01': 'SCORE and MAXSCORE are numbers with decimals', 'OUTCOME-01': 'Mastery value between minimum and maximum', 'AUTH-01': 'Interaction without a correct answer', 'AUTH-02': 'Empty choice', 'AUTH-03': 'Ordering with one choice', 'AUTH-08': 'Empty feedback', 'AUTH-16': 'Language missing', 'LANG-01': 'lang and xml:lang agree', 'PREV-01': 'The template condition can be met', 'PREV-02': 'SCORE gets a value', 'PREV-03': 'Can be previewed', 'XSD': 'Valid QTI', 'UPGRADE': 'Updated to QTI 3.0.1' };
const SEV_OF = (p) => p.layer === 'trying' ? 't' : p.layer === 'upgrade' ? 'u' : p.severity === 'error' ? 'e' : p.severity === 'warning' ? 'w' : 'n';
const KIND_LABEL = { e: 'Errors', w: 'Warnings', n: 'Notes', t: 'Found when trying', u: 'Updated to 3.0.1' };
const PROB = { key: null, list: [] };
/** The example answers the preview tries in the background: empty, the correct answer, and every single choice. */
function exampleAttempts(item) {
  const sets = [{}];
  for (const d of [...item.querySelectorAll('*')].filter((e) => e.localName === 'qti-response-declaration')) {
    const id = d.getAttribute('identifier'); const card = d.getAttribute('cardinality'); const bt = d.getAttribute('base-type');
    const cr = [...d.getElementsByTagNameNS(QTI_NS, 'qti-value')].map((v) => v.textContent);
    if (cr.length) sets.push({ [id]: card === 'single' ? { cardinality: 'single', baseType: bt, value: bt === 'integer' ? +cr[0] : cr[0] } : { cardinality: card, baseType: bt, value: cr } });
    const ia = [...item.querySelectorAll('*')].find((e) => e.getAttribute('response-identifier') === id && /choice-interaction$/.test(e.localName));
    if (ia && bt === 'identifier') for (const c of [...ia.children].filter((c) => /choice$/.test(c.localName))) sets.push({ [id]: card === 'single' ? { cardinality: 'single', baseType: bt, value: c.getAttribute('identifier') } : { cardinality: card, baseType: bt, value: [c.getAttribute('identifier')] } });
  }
  return sets;
}
function trying(x) {
  const out = [];
  let tries = [];
  try {
    const item = engineDoc(x).root; const dom = new DOMParser().parseFromString(x, 'application/xml').documentElement;
    tries = exampleAttempts(dom).map((a) => ({ a, s: QtiE.previewSignals(item, { attempts: [a], random: QtiE.seededRandom(1) }) }));
    const first = tries[tries.length > 1 ? 1 : 0].s;
    for (const s of first) if (s.kind !== 'feedback-not-shown') out.push({ ...s, tries: tries.length });
    const never = new Map();
    for (const t of tries) for (const s of t.s.filter((s) => s.kind === 'feedback-not-shown')) { const e = never.get(s.path) || { s, n: 0, values: new Set() }; e.n++; e.values.add(fmtV(s.detail.value)); never.set(s.path, e); }
    const blocked = first.some((s) => s.kind === 'not-previewable');
    for (const e of never.values()) if (e.n === tries.length) out.push({ ...e.s, tries: tries.length, values: [...e.values], blocked });
  } catch (err) { out.push({ kind: 'engine', ruleId: 'ENGINE', severity: 'warning', specRef: [], message: { code: 'engine', params: { text: err.message } }, detail: {} }); }
  return out;
}
function problems() {
  const x = xmlString(); const key = S.cur + '\n' + x + JSON.stringify(S.locks[S.cur] || {}); if (PROB.key === key) return PROB.list;
  const d = engineDoc(x); const list = [];
  for (const p of QtiE.checkSerializable(d)) list.push({ layer: 'xsd', ...p, text: QtiE.formatMessage(p) });
  for (const p of QtiE.validate(d)) list.push({ layer: 'rules', ...p, text: QtiE.formatMessage(p) });
  for (const s of trying(x)) {
    if (s.kind === 'feedback-not-shown') { const st = list.find((p) => p.ruleId === 'FB-01' && p.path.replace(/@.*$/, '') === s.path); if (st) { st.confirmed = s; continue; } }
    list.push({ layer: 'trying', ruleId: s.ruleId, severity: s.severity, specRef: s.specRef, path: s.path || '/qti-assessment-item[1]', signal: s, text: signalText(s) });
  }
  const lockSig = lockedSignal(); if (lockSig) list.push({ layer: 'trying', ruleId: lockSig.ruleId, severity: 'warning', specRef: lockSig.specRef, path: '/qti-assessment-item[1]/qti-template-processing[1]', signal: lockSig, text: signalText(lockSig) });
  if (QtiE.asiVersionOf(d) === '3.0.0') list.push({ layer: 'upgrade', ruleId: 'UPGRADE', severity: 'note', specRef: [], path: '/qti-assessment-item[1]', text: 'Read as QTI 3.0.0. When you save, the schema location becomes 3.0.1; nothing else in this item changes (ADR 0006).' });
  const rank = { e: 0, w: 1, n: 2, t: 3, u: 4 };
  list.forEach((p, i) => { p.sev = SEV_OF(p); p.i = i; p.key = `${p.ruleId}|${p.path}|${p.messageKey || p.signal?.kind || ''}`; });
  list.sort((a, b) => rank[a.sev] - rank[b.sev] || a.i - b.i);
  PROB.key = key; PROB.list = list; return list;
}
function signalText(s) {
  const p = s.message?.params || {};
  if (s.kind === 'feedback-not-shown') { const el = elOfPath(s.path); return `This feedback never appeared in ${s.tries} tries: ${p.outcome} was ${s.values?.join(' or ') || fmtV(s.detail.value)}, never ${p.identifier}.${el ? ` (“${excerpt(el, 30)}”)` : ''}${s.blocked ? ' The custom operator may be the cause: the preview cannot run it, so its condition is never true here.' : ''}`; }
  if (s.kind === 'template-constraint-unsatisfiable') return `No template values found: after ${s.detail.attempts} draws the condition “${condText()}” was never true${lockText()}. The student would get the default values.`;
  if (s.kind === 'null-score') return 'SCORE stays empty (NULL) after an answer: no rule gives it a value, and it has no default.';
  if (s.kind === 'not-previewable') return p.definition !== undefined ? `This item uses a custom operator (${p.definition || 'no definition'}). No player can run it without that code; the preview treats its value as empty.` : `The module of this custom interaction cannot be loaded here (${p.module || 'no module'}); it is not shown in the preview.`;
  return p.text || s.kind;
}
const condText = () => { const c = [...doc().getElementsByTagNameNS(QTI_NS, 'qti-template-constraint')][0]; return c ? sayEl(kids(c)[0]) : ''; };
const lockText = () => { const l = S.locks[S.cur] || {}; const ks = Object.keys(l); return ks.length ? ` with ${ks.map((k) => `${k} locked at ${l[k]}`).join(', ')}` : ''; };
const visibleProblems = () => problems().filter((p) => S.kinds[p.sev]);
function whereOf(p) {
  const el = elOfPath(p.path); if (!el) return 'In the item';
  const n = el.localName; const at = /@(.+)$/.exec(p.path)?.[1];
  const ia = el.closest ? [...ancestorsOf(el)].find((e) => /interaction$/.test(e.localName)) : null;
  const what = n === 'qti-assessment-item' ? 'the item' : /interaction$/.test(n) ? `the question “${excerpt(kid(el, 'qti-prompt') || el, 40)}”` : n === 'qti-modal-feedback' ? `the pop-up feedback “${excerpt(el, 30) || '(empty)'}”` : /declaration$/.test(n) ? `the variable ${el.getAttribute('identifier')}` : n === 'qti-simple-choice' ? `choice ${el.getAttribute('identifier')}${ia ? ` of “${excerpt(kid(ia, 'qti-prompt') || ia, 30)}”` : ''}` : n === 'span' ? `the words “${excerpt(el, 30)}”` : n === 'qti-printed-variable' ? `the shown value ${el.getAttribute('identifier')}` : n === 'qti-template-processing' ? 'the template rules' : n === 'p' ? `the paragraph “${excerpt(el, 30)}”` : n;
  return `In ${what}${at ? ` (${at})` : ''}`;
}
function ancestorsOf(el) { const a = []; for (let e = el; e; e = e.parentElement) a.push(e); return a; }

// ---- fixes (each one a small change in the XML; Ctrl+Z brings it back) ---------------------------------------------
function fixesOf(p) {
  const el = elOfPath(p.path); const out = [];
  if (!el && p.ruleId !== 'PREV-01') return out;
  if (p.ruleId === 'FB-01' && p.layer === 'rules') {
    const id = el.getAttribute('outcome-identifier'); const used = new Set([...doc().querySelectorAll('*')].filter((e) => /feedback/.test(e.localName) && e !== el && e.getAttribute('outcome-identifier') === id).map((e) => e.getAttribute('identifier')));
    const vals = [...new Set([...doc().getElementsByTagNameNS(QTI_NS, 'qti-set-outcome-value')].filter((s) => s.getAttribute('identifier') === id).map((s) => s.textContent.trim()).filter(Boolean))];
    for (const v of vals.filter((v) => !used.has(v))) out.push({ label: `Show it when ${id} is ${v}`, run: () => el.setAttribute('identifier', v), done: `This feedback now shows when ${id} is ${v}` });
  }
  if (p.ruleId === 'CAT-01') {
    out.push({ label: 'Remove the link', run: () => el.removeAttribute('data-catalog-idref'), done: 'Link removed' });
    const all = problems().filter((q) => q.ruleId === 'CAT-01');
    if (all.length > 1) out.push({ label: `Remove all ${all.length} broken links`, run: () => all.forEach((q) => elOfPath(q.path)?.removeAttribute('data-catalog-idref')), done: `${all.length} broken links removed` });
  }
  if (p.ruleId === 'BIND-01') {
    const rid = el.getAttribute('response-identifier'); const bt = /text-entry|extended-text/.test(el.localName) ? 'string' : 'identifier';
    out.push({ label: `Declare ${rid} (${bt === 'string' ? 'a text answer' : 'a choice'})`, run: () => { const last = [...root().children].filter((c) => c.localName === 'qti-response-declaration').pop(); const at = last ? last.nextSibling : root().firstElementChild; root().insertBefore(doc().createTextNode('\n  '), at); root().insertBefore(mk('qti-response-declaration', { identifier: rid, cardinality: 'single', 'base-type': bt }), at); }, done: `${rid} declared` });
  }
  if (p.ruleId === 'MINMAX-01') {
    // the fix that keeps the answer type first: a single answer cannot get a maximum above 1 (BIND-03)
    const mn = el.getAttribute('min-choices'); const mx = el.getAttribute('max-choices'); const single = declOf(el.getAttribute('response-identifier'))?.getAttribute('cardinality') === 'single';
    const lower = { label: `Set the minimum to ${mx}`, run: () => el.setAttribute('min-choices', mx), done: `Minimum set to ${mx}` };
    const raise = { label: `Set the maximum to ${mn}${single ? ' (the answer becomes multiple)' : ''}`, run: () => { el.setAttribute('max-choices', mn); if (single) declOf(el.getAttribute('response-identifier')).setAttribute('cardinality', 'multiple'); }, done: `Maximum set to ${mn}` };
    out.push(...(single ? [lower, raise] : [raise, lower]));
  }
  if (p.ruleId === 'INLINE-01') out.push({ label: 'Set the minimum to 1', run: () => el.setAttribute('min-choices', '1'), done: 'Minimum set to 1' });
  if (p.ruleId === 'OUT-01') out.push({ label: 'Make it a number with decimals (float)', run: () => el.setAttribute('base-type', 'float'), done: 'SCORE is now float' });
  if (p.ruleId === 'AUTH-16') for (const [code, name] of [['en', 'English'], ['nl', 'Dutch']]) out.push({ label: `The item is in ${name}`, run: () => el.setAttribute('xml:lang', code), done: `Language set to ${name}` });
  if (p.ruleId === 'PREV-01') for (const k of Object.keys(S.locks[S.cur] || {})) out.push({ label: `Unlock ${k}`, run: () => { delete S.locks[S.cur][k]; }, done: `${k} is drawn again`, noUndo: true });
  return out;
}
function applyFix(p, f) {
  const list = visibleProblems(); const at = list.findIndex((q) => q.key === p.key);
  if (f.noUndo) { f.run(); PROB.key = null; if (S.pv) restart(); } else change(f.run);
  S.seen.fixes++;
  const after = visibleProblems(); const nx = after[Math.min(at, after.length - 1)];
  S.probKey = nx ? nx.key : null; S.focusAfter = nx ? 'cur-card' : 'side-head';
  say(`${f.done}. ${after.length ? `${after.length} problem${after.length > 1 ? 's' : ''} left` : 'No problems left'}`);
  render();
}

// ---- F8: walk the problems like Word's Editor -------------------------------------------------------------------------
function nextProblem(dir = 1) {
  if (S.mode !== 'edit') setMode('edit');
  const list = visibleProblems(); if (!list.length) { say('No problems'); render(); return; }
  const i = list.findIndex((p) => p.key === S.probKey); const n = i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length;
  S.probKey = list[n].key; S.why = false; S.seen.f8++; S.focusAfter = 'cur-card';
  say(`${n + 1} of ${list.length}: ${list[n].text}`); render();
  $('.hit')?.scrollIntoView({ block: 'center' });
}

// ---- the preview session -----------------------------------------------------------------------------------------------
/** The item as the preview runs it: locked template values become the default and are not drawn (ADR 0014). */
function lockedItemXml() {
  const locks = S.locks[S.cur] || {}; if (!Object.keys(locks).length) return xmlString();
  const d = new DOMParser().parseFromString(xmlString(), 'application/xml');
  for (const [k, v] of Object.entries(locks)) {
    const decl = [...d.documentElement.children].find((c) => c.localName === 'qti-template-declaration' && c.getAttribute('identifier') === k);
    if (decl) { [...decl.children].filter((c) => c.localName === 'qti-default-value').forEach((c) => decl.removeChild(c)); const dv = d.createElementNS(QTI_NS, 'qti-default-value'); const qv = d.createElementNS(QTI_NS, 'qti-value'); qv.textContent = String(v); dv.appendChild(qv); decl.insertBefore(dv, decl.firstChild); }
    for (const s of [...d.getElementsByTagNameNS(QTI_NS, 'qti-set-template-value')].filter((s) => s.getAttribute('identifier') === k)) s.parentNode.removeChild(s);
  }
  return new XMLSerializer().serializeToString(d);
}
function lockedSignal() {
  const locks = S.locks[S.cur]; if (!locks || !Object.keys(locks).length) return null;
  try { return QtiE.previewSignals(engineDoc(lockedItemXml()).root, { random: QtiE.seededRandom(S.seed * 7919 + 13) }).find((s) => s.kind === 'template-constraint-unsatisfiable') || null; } catch { return null; }
}
function restart() {
  const itemEl = engineDoc(lockedItemXml()).root; const events = [];
  const max = root().getAttribute('adaptive') === 'true' ? 0 : S.scen.maxAttempts;
  const sess = QtiE.createItemSession(itemEl, { maxAttempts: max, random: QtiE.seededRandom(S.seed * 7919 + 13), trace: (e) => events.push(e) });
  S.pv = { sess, events, attempts: [], resp: {}, view: 'student', invalid: null, constraint: lockedSignal() || (hasTemplate() ? QtiE.previewSignals(itemEl, { random: QtiE.seededRandom(S.seed * 7919 + 13) }).find((s) => s.kind === 'template-constraint-unsatisfiable') || null : null) };
}
const hasTemplate = () => !!kid(root(), 'qti-template-processing');
const hasShuffle = () => [...doc().querySelectorAll('*')].some((e) => /interaction$/.test(e.localName) && e.getAttribute('shuffle') === 'true');
function setMode(m) {
  if (m === S.mode) return;
  S.mode = m; S.sheet = null;
  if (m === 'preview') { restart(); S.focusAfter = 'pv-first'; say(`Preview of “${titleOf()}” as a student. Esc goes back to editing.`); }
  else { S.pv = null; S.focusAfter = 'tb-preview'; say('Back to editing'); }
  render();
}
function interactions() { return [...root().getElementsByTagNameNS(QTI_NS, '*')].filter((e) => /interaction$/.test(e.localName)); }
function responsesFromUi() {
  const out = {};
  for (const ia of interactions()) {
    const id = ia.getAttribute('response-identifier'); const d = declOf(id); if (!d) continue;
    const card = d.getAttribute('cardinality'); const bt = d.getAttribute('base-type'); const v = S.pv.resp[id];
    if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
    if (card === 'single') out[id] = { cardinality: 'single', baseType: bt, value: bt === 'integer' ? parseInt(v, 10) : bt === 'float' ? parseFloat(v) : v };
    else out[id] = { cardinality: card, baseType: bt, value: Array.isArray(v) ? v : [v] };
  }
  return out;
}
/** What a player with validate-responses checks before it accepts an answer (info §7.19.7): min-choices here. */
function invalidAnswer() {
  for (const ia of interactions()) {
    const min = +(ia.getAttribute('min-choices') || 0); if (!min) continue;
    const v = S.pv.resp[ia.getAttribute('response-identifier')]; const n = Array.isArray(v) ? v.length : v ? 1 : 0;
    if (n < min) return { ia, n, min, msg: ia.getAttribute('data-min-selections-message'), attr: 'data-min-selections-message' };
  }
  return null;
}
function submit() {
  const pv = S.pv; if (!pv || pv.sess.state === 'closed') return;
  const bad = invalidAnswer();
  if (bad && S.scen.validateResponses) {
    pv.invalid = bad; S.seen.invalid = S.cur; S.focusAfter = 'pv-invalid';
    say(`Not accepted: ${bad.msg || `select at least ${bad.min}`}`); render(); return;
  }
  pv.invalid = null;
  const responses = responsesFromUi(); const from = pv.events.length;
  const r = pv.sess.submit(responses);
  pv.attempts.push({ n: r.attempt, responses, result: r, events: pv.events.slice(from), outcomes: r.outcomes, wouldRefuse: bad && !S.scen.validateResponses ? bad : null, answer: answerText(responses) });
  const sc = r.outcomes.SCORE; S.focusAfter = 'rc-0';
  say(`Attempt ${r.attempt}: score ${fmtV(sc)}${pv.sess.state === 'closed' ? '. The item is closed.' : ''}`);
  render();
}
function answerText(responses) {
  const parts = [];
  for (const ia of interactions()) {
    const id = ia.getAttribute('response-identifier'); const v = responses[id];
    const label = (x) => { const c = [...ia.children].find((c) => c.getAttribute('identifier') === String(x)); return c ? excerpt(c, 30) : String(x); };
    parts.push(!v ? 'no answer' : Array.isArray(v.value) ? v.value.map(label).join(' + ') : label(v.value));
  }
  return parts.join('; ');
}
/** Which feedback the outcomes make visible (show-hide, info §5.93): a player decides this, so the page does too. */
function feedbackState(outcomes) {
  return [...root().getElementsByTagNameNS(QTI_NS, '*')].filter((e) => /^qti-(modal-feedback|feedback-block|feedback-inline)$/.test(e.localName)).map((el) => {
    const out = el.getAttribute('outcome-identifier'); const id = el.getAttribute('identifier'); const hide = el.getAttribute('show-hide') === 'hide';
    const v = outcomes[out] ?? null; const has = valueHas(v, id);
    return { el, out, id, hide, v, shown: hide ? !has : has, kind: el.localName === 'qti-modal-feedback' ? 'pop-up' : el.localName === 'qti-feedback-block' ? 'block' : 'inline' };
  });
}
/** The trace of one attempt in sentences: which conditions were checked, which branch was taken, what was set. */
function traceLines(events) {
  const lines = [];
  for (const e of events.filter((x) => x.phase === 'response')) {
    if (e.source && !lines.some((l) => l.std)) lines.push({ std: true, text: `Standard rule ${e.source.split('/').pop().replace('.xml', '')}: the score comes from the correct answer.` });
    if (e.kind === 'branch' && !e.source) {
      const cond = elOfPath(e.path); if (!cond) continue;
      const branches = kids(cond); const taken = e.takenPath ? elOfPath(e.takenPath) : null; const ti = taken ? branches.indexOf(taken) : branches.length;
      branches.slice(0, ti).filter((b) => b.localName !== 'qti-response-else').forEach((b) => lines.push({ text: `Not true: ${sayEl(kids(b)[0])}` }));
      if (taken) lines.push({ text: taken.localName === 'qti-response-else' ? 'So “otherwise” applies' : `True: ${sayEl(kids(taken)[0])}` });
      else lines.push({ text: 'No branch applies' });
    }
    if (e.kind === 'rule' && e.assigned) lines.push({ text: `→ ${e.assigned.variable} becomes ${fmtV(e.assigned.value)}`, set: true });
  }
  return lines;
}

// ---- drawing the item: one function for the edit page and the student page ---------------------------------------------
const PASS = new Set(['p', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'em', 'strong', 'b', 'i', 'sub', 'sup', 'ul', 'ol', 'li', 'br', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'blockquote', 'code']);
const BLOCK = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'table', 'blockquote']);
function shuffled(ia) {
  const ch = [...ia.children].filter((c) => /choice$/.test(c.localName));
  if (ia.getAttribute('shuffle') !== 'true' || S.mode !== 'preview') return ch;
  const rnd = QtiE.seededRandom(S.shuffleSeed * 31 + 7); const free = ch.filter((c) => c.getAttribute('fixed') !== 'true');
  for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
  let k = 0; return ch.map((c) => (c.getAttribute('fixed') === 'true' ? c : free[k++]));
}
/** The correct response: drawn by template processing (set-correct-response), else the declaration's own. */
function correctOf(rid) {
  const drawn = S.pv?.sess.correctResponses[rid]; if (drawn) return drawn;
  const d = declOf(rid); const vs = d ? [...d.getElementsByTagNameNS(QTI_NS, 'qti-value')].filter((v) => v.parentElement.localName === 'qti-correct-response').map((v) => v.textContent.trim()) : [];
  if (!vs.length) return null; const bt = d.getAttribute('base-type');
  return d.getAttribute('cardinality') === 'single' ? { cardinality: 'single', baseType: bt, value: vs[0] } : { cardinality: d.getAttribute('cardinality'), baseType: bt, value: vs };
}
function catalogCard(id, support) { const cat = [...doc().getElementsByTagNameNS(QTI_NS, 'qti-catalog')].find((c) => c.getAttribute('id') === id); return cat ? [...cat.getElementsByTagNameNS(QTI_NS, 'qti-card')].find((c) => c.getAttribute('support') === support) : null; }
function renderNodes(nodes, ctx) { return nodes.map((n) => renderNode(n, ctx)).join(''); }
function renderNode(n, ctx) {
  if (n.nodeType === 3) return h(n.nodeValue);
  if (n.nodeType !== 1) return '';
  const t = n.localName; const path = pathOfEl(n); const mark = ctx.marks?.get(path); const hit = ctx.hit === path;
  const cls = [mark ? (BLOCK.has(t) || /interaction$|feedback/.test(t) ? `blk-${mark}` : `sq-${mark}`) : '', hit ? 'hit' : ''].filter(Boolean).join(' ');
  const pa = ` data-path="${h(path)}"${cls ? ` class="${cls}"` : ''}`;
  const lang = n.getAttribute('xml:lang') || n.getAttribute('lang'); const la = lang ? ` lang="${h(lang)}"` : '';
  const pv = ctx.pv; const live = ctx.mode === 'preview';
  const notRead = live && S.pnp.has('spoken') && /computer-read-aloud|screen-reader/.test(n.getAttribute('data-qti-suppress-tts') || '');
  if (t === 'span' && n.getAttribute('data-catalog-idref') && live) {
    const id = n.getAttribute('data-catalog-idref'); const g = catalogCard(id, 'glossary-on-screen');
    if (g && S.pnp.has('glossary-on-screen')) { const open = S.gloss.has(id); return `<button type="button" class="gloss" data-gloss="${h(id)}" data-k="gl-${h(id)}" aria-expanded="${open}">${renderNodes([...n.childNodes], ctx)}</button>${open ? `<span class="glossdef" role="note" data-k="gd-${h(id)}">${h(g.textContent.trim())}</span>` : ''}`; }
  }
  if (PASS.has(t)) return `<${t}${pa}${la}${notRead ? ' data-notread="1"' : ''}>${notRead ? `<span class="notread">${renderNodes([...n.childNodes], ctx)}</span><span class="sr"> (not read aloud)</span>` : renderNodes([...n.childNodes], ctx)}</${t}>`;
  if (t === 'img') { const alt = n.getAttribute('alt') || ''; return alt ? `<span${pa} role="img" aria-label="${h(alt)}">[picture: ${h(alt)}]</span>` : `<span${pa} class="muted ${cls}" aria-hidden="true">[picture: ${h(n.getAttribute('src'))}]</span>`; }
  if (t === 'qti-printed-variable') { const id = n.getAttribute('identifier'); const v = pv ? (pv.sess.templateValues[id] ?? pv.sess.outcomes[id]) : null; return live && v !== undefined && v !== null ? `<span class="pv"${pa}>${h(fmtV(v))}</span>` : `<span class="pv muted ${cls}" data-path="${h(path)}">[${h(id)}]</span>`; }
  if (t === 'qti-choice-interaction' || t === 'qti-order-interaction') {
    const rid = n.getAttribute('response-identifier'); const d = declOf(rid); const multi = (d?.getAttribute('cardinality') || 'single') !== 'single' || +(n.getAttribute('max-choices') || 1) !== 1;
    const prompt = kid(n, 'qti-prompt'); const sol = ctx.view === 'solution'; const ro = !live || ctx.view !== 'student' || pv?.sess.state === 'closed';
    const cr = sol ? correctOf(rid) : null; const cur = sol ? (cr ? (Array.isArray(cr.value) ? cr.value.map(String) : [String(cr.value)]) : []) : [].concat(pv?.resp[rid] ?? []);
    const choices = (t === 'qti-order-interaction' ? [...n.children].filter((c) => /choice$/.test(c.localName)) : shuffled(n));
    const lid = `lg-${path.replace(/\W+/g, '-')}`;
    return `<fieldset${pa} class="ia ${cls}"${la}><legend id="${lid}">${prompt ? renderNodes([...prompt.childNodes], ctx) : `Question (${h(rid)})`}</legend>${choices.map((c) => { const cid = c.getAttribute('identifier'); const on = cur.includes(cid); const cpath = pathOfEl(c); const cm = ctx.marks?.get(cpath); return `<label class="ch ${sol && on ? 'solution' : ''} ${cm ? 'sq-' + cm : ''} ${ctx.hit === cpath ? 'hit' : ''}" data-path="${h(cpath)}"><input type="${multi ? 'checkbox' : 'radio'}" name="${h(rid)}" value="${h(cid)}" data-resp="${h(rid)}" data-k="ch-${h(rid)}-${h(cid)}"${on ? ' checked' : ''}${ro ? ' disabled' : ''}><span>${renderNodes([...c.childNodes], ctx) || '<span class="muted">(empty choice)</span>'}</span>${sol && on ? '<span class="sr"> (correct answer)</span>' : ''}</label>`; }).join('')}${sol && !cr ? '<p class="muted" style="margin:4px 0 0">This question has no correct answer to show.</p>' : ''}</fieldset>`;
  }
  if (t === 'qti-text-entry-interaction') {
    const rid = n.getAttribute('response-identifier'); const sol = ctx.view === 'solution'; const cr = sol ? correctOf(rid) : null;
    const v = sol ? (cr ? fmtV(cr) : '') : pv?.resp[rid] ?? ''; const ro = !live || ctx.view !== 'student' || pv?.sess.state === 'closed';
    return `<input type="text" class="te ${cls}" data-path="${h(path)}" data-resp="${h(rid)}" data-k="te-${h(rid)}" aria-label="Answer" value="${h(v)}"${ro ? ' readonly' : ''} size="${h(n.getAttribute('expected-length') || 6)}">`;
  }
  if (t === 'qti-inline-choice-interaction') {
    const rid = n.getAttribute('response-identifier'); const ro = !live || ctx.view !== 'student' || pv?.sess.state === 'closed'; const v = pv?.resp[rid] ?? '';
    return `<select class="${cls}" data-path="${h(path)}" data-resp="${h(rid)}" data-k="ic-${h(rid)}" aria-label="Choose a word"${ro ? ' disabled' : ''}><option value="">…</option>${[...n.children].filter((c) => c.localName === 'qti-inline-choice').map((c) => `<option value="${h(c.getAttribute('identifier'))}"${v === c.getAttribute('identifier') ? ' selected' : ''}>${h(c.textContent)}</option>`).join('')}</select>`;
  }
  if (t === 'qti-feedback-inline' || t === 'qti-feedback-block') {
    if (!live) return `<span${pa} class="muted ${cls}">[feedback: ${h(excerpt(n, 30))}]</span>`;
    const st = pv.attempts.length && S.scen.showFeedback ? feedbackState(pv.attempts[pv.attempts.length - 1].outcomes).find((f) => f.el === n) : null;
    return st?.shown ? `<${t === 'qti-feedback-block' ? 'div' : 'span'} class="fbshow">${renderNodes([...n.childNodes], ctx)}</${t === 'qti-feedback-block' ? 'div' : 'span'}>` : '';
  }
  if (t === 'qti-prompt' || t === 'qti-content-body') return renderNodes([...n.childNodes], ctx);
  return `<span class="muted"${pa}>[${h(t.replace(/^qti-/, ''))}]</span>`;
}
/** The voice reads (PNP spoken): text in reading order, a spoken card instead of its text, suppressed parts skipped. */
function readAloud() {
  const out = []; let buf = ''; let notes = [];
  const flush = () => { const t = buf.replace(/\s+/g, ' ').trim(); if (t) out.push({ text: t }); buf = ''; out.push(...notes); notes = []; };
  const walk = (n) => {
    if (n.nodeType === 3) { buf += n.nodeValue; return; }
    if (n.nodeType !== 1) return;
    const t = n.localName;
    if (/computer-read-aloud|screen-reader/.test(n.getAttribute('data-qti-suppress-tts') || '')) { flush(); out.push({ skip: true, text: excerpt(n, 30) }); return; }
    const idref = n.getAttribute('data-catalog-idref'); const sp = idref && catalogCard(idref, 'spoken');
    if (sp) { buf += sp.textContent.trim(); notes.push({ note: `“${excerpt(n, 20)}” is read as “${sp.textContent.trim()}”` }); return; }
    if (/^qti-simple-choice$/.test(t)) { flush(); buf = `Option: `; [...n.childNodes].forEach(walk); flush(); return; }
    if (BLOCK.has(t) || t === 'qti-prompt' || /interaction$/.test(t)) { flush(); [...n.childNodes].forEach(walk); flush(); return; }
    [...n.childNodes].forEach(walk);
  };
  walk(kid(root(), 'qti-item-body')); flush();
  return out.filter((x) => x.text || x.note);
}

// ---- views -----------------------------------------------------------------------------------------------------------------
function problemMarks(list) { const m = new Map(); for (const p of list) { const path = p.path.replace(/@.*$/, ''); const s = p.sev === 'e' ? 'e' : 'w'; if (p.sev === 'u' || p.sev === 'n') continue; if (!m.has(path) || s === 'e') m.set(path, s); } return m; }
function editPage() {
  const list = visibleProblems(); const cur = list.find((p) => p.key === S.probKey);
  const ctx = { mode: 'edit', marks: problemMarks(list), hit: cur ? cur.path.replace(/@.*$/, '') : null };
  const body = kid(root(), 'qti-item-body');
  const fbs = kids(root()).filter((c) => c.localName === 'qti-modal-feedback');
  return `<div class="pagewrap"><article class="page" aria-label="Item ${h(titleOf())}"${root().getAttribute('xml:lang') ? ` lang="${h(root().getAttribute('xml:lang'))}"` : ''}>${body ? renderNodes([...body.childNodes], ctx) : ''}
    ${fbs.length ? `<div class="edit-fb"><div>Pop-up feedback</div>${fbs.map((f) => { const p = pathOfEl(f); const mk2 = ctx.marks.get(p); return `<div class="fbx ${mk2 ? 'blk-' + mk2 : ''} ${ctx.hit === p ? 'hit' : ''}" data-path="${h(p)}">When ${h(f.getAttribute('outcome-identifier'))} is ${h(f.getAttribute('identifier'))}: ${h(excerpt(f, 70)) || '<span class="muted">(empty)</span>'}</div>`; }).join('')}</div>` : ''}</article></div>`;
}
function scenarioSentence() {
  const sc = S.scen; const max = root().getAttribute('adaptive') === 'true' ? 'until complete (adaptive)' : sc.maxAttempts === 0 ? 'unlimited attempts' : `${sc.maxAttempts} attempt${sc.maxAttempts > 1 ? 's' : ''}`;
  return [max, sc.showFeedback ? 'feedback shown' : 'no feedback', sc.allowReview ? 'review' : 'no review', sc.showSolution ? 'solution' : 'no solution', sc.validateResponses ? 'answers checked first' : '', S.pnp.size ? `PNP: ${[...S.pnp].map(pnpName).join(', ')}` : ''].filter(Boolean).join(' · ');
}
function previewPage() {
  const pv = S.pv; const sess = pv.sess; const body = kid(root(), 'qti-item-body');
  const ctx = { mode: 'preview', pv, view: pv.view };
  const last = pv.attempts[pv.attempts.length - 1];
  const modal = last && S.scen.showFeedback && pv.view === 'student' ? feedbackState(last.outcomes).filter((f) => f.shown && f.kind === 'pop-up') : [];
  const tvars = kids(root()).filter((c) => c.localName === 'qti-template-declaration');
  const locks = S.locks[S.cur] || {};
  const closed = sess.state === 'closed'; const max = root().getAttribute('adaptive') === 'true' ? 0 : S.scen.maxAttempts;
  return `<div class="pagewrap">
    <div class="scen" role="group" aria-label="Scenario"><span>${I.person} <b>As a student</b>: ${h(scenarioSentence())}</span><span class="grow"></span>
      <label>Attempts <select class="sel" data-scen="maxAttempts" data-k="sc-max">${[1, 2, 3, 5, 0].map((n) => `<option value="${n}"${S.scen.maxAttempts === n ? ' selected' : ''}>${n || 'unlimited'}</option>`).join('')}</select></label>
      <button type="button" class="btn small" data-act="scenario" data-k="sc-more">${I.gear}Scenario…</button></div>
    ${tvars.length ? `<div class="tmpl" role="group" aria-label="Template values"><span>Values (draw ${S.seed}):</span>${tvars.map((d) => { const id = d.getAttribute('identifier'); const lk = id in locks; return `<span class="tval ${lk ? 'locked' : ''}">${h(id)} = ${lk ? `<input class="num" style="width:52px" type="text" value="${h(locks[id])}" data-lockval="${h(id)}" data-k="lv-${h(id)}" aria-label="Locked value of ${h(id)}">` : `<b>${h(fmtV(sess.templateValues[id]))}</b>`}<button type="button" class="btn small" data-lock="${h(id)}" data-k="lk-${h(id)}" aria-pressed="${lk}">${I.lock}Lock<span class="sr"> ${h(id)}</span></button></span>`; }).join('')}<button type="button" class="btn small" data-act="draw" data-k="pv-draw">${I.redo}Draw again (F9)</button>
      ${pv.constraint ? `<p class="err-t" role="note" data-k="pv-constraint" style="flex-basis:100%;margin:4px 0 0">${h(signalText(pv.constraint))}</p>` : ''}</div>` : ''}
    <div class="playerbar">${I.play} One player (qti-components). Other players may lay this out differently; the scores come from the editor’s engine.${pv.view !== 'student' ? ` <b>${pv.view === 'review' ? 'Review: your answers, locked' : 'Solution: the correct answers'}</b>` : ''}</div>
    ${problems().filter((p) => p.ruleId === 'PREV-03').map((p) => `<p class="playerbar warn-t" role="note">Not previewable: ${h(p.text)}</p>`).join('')}
    <article class="page" aria-label="Student view of ${h(titleOf())}"${root().getAttribute('xml:lang') ? ` lang="${h(root().getAttribute('xml:lang'))}"` : ''}>${body ? renderNodes([...body.childNodes], ctx) : ''}
      ${pv.invalid ? `<div class="invalid" role="alert" tabindex="-1" data-k="pv-invalid">${h(pv.invalid.msg || `Select at least ${pv.invalid.min}.`)}</div>` : ''}
      ${modal.map((f) => `<section class="modal-fb" aria-label="Feedback" tabindex="-1" data-k="pv-modal"><h2>${h(f.el.getAttribute('title') || 'Feedback')}</h2>${renderNodes([...(kid(f.el, 'qti-content-body') || f.el).childNodes], ctx)}</section>`).join('')}
      <div class="attemptbar">${pv.view === 'student' ? (closed ? `<span>The item is closed.</span>${S.scen.allowReview ? '<button type="button" class="btn" data-view="review" data-k="pv-review">Review</button>' : ''}${S.scen.showSolution ? '<button type="button" class="btn" data-view="solution" data-k="pv-solution">Show the solution</button>' : ''}` : `<button type="button" class="btn primary" data-act="submit" data-k="pv-submit">Submit answer</button><span class="muted">Attempt ${sess.numAttempts + 1}${max ? ` of ${max}` : ''}</span>`) : `<button type="button" class="btn" data-view="student" data-k="pv-back">Back to the student view</button>${pv.view === 'review' && S.scen.showSolution ? '<button type="button" class="btn" data-view="solution" data-k="pv-solution">Show the solution</button>' : ''}`}<span class="grow"></span><button type="button" class="btn small" data-act="restart" data-k="pv-restart">${I.redo}Start over</button></div>
    </article></div>`;
}
function receiptPane() {
  const pv = S.pv; const sess = pv.sess;
  const read = S.pnp.has('spoken') ? readAloud() : null;
  const cards = [...pv.attempts].reverse().map((a, i) => {
    const fb = feedbackState(a.outcomes); const max = a.outcomes.MAXSCORE ?? null; const lines = traceLines(a.events);
    const outs = [...kids(root())].filter((d) => d.localName === 'qti-outcome-declaration').map((d) => d.getAttribute('identifier'));
    return `<section class="rcpt" aria-labelledby="rc-h-${a.n}"><h3 id="rc-h-${a.n}" tabindex="-1" data-k="rc-${i}">Attempt ${a.n}: ${h(a.answer)}</h3>
      <div>Score <b>${h(fmtV(a.outcomes.SCORE))}</b>${max ? ` of ${h(fmtV(max))}` : ''}${a.outcomes.completionStatus ? ` · ${h(fmtV(a.outcomes.completionStatus))}` : ''}</div>
      ${a.wouldRefuse ? `<p class="warn-t" style="margin:4px 0">Accepted because answers are not checked first. With “Check answers first” on, the student would see: “${h(a.wouldRefuse.msg || 'the player’s own message')}”.</p>` : ''}
      ${fb.length ? `<ul>${fb.map((f) => `<li class="${f.shown && S.scen.showFeedback ? 'shown' : 'hidden'}">${f.shown ? (S.scen.showFeedback ? 'Shown' : 'Would show (feedback is off)') : 'Not shown'}: ${f.kind} “${h(excerpt(f.el, 36) || '(empty)')}” — ${f.shown ? `${h(f.out)} is ${h(fmtV(f.v))}` : `needs ${h(f.out)} ${f.hide ? 'not ' : ''}= ${h(f.id)}; ${h(f.out)} is ${h(fmtV(f.v))}`}</li>`).join('')}</ul>` : ''}
      <details><summary data-k="rc-how-${i}">How the score was worked out</summary><ul>${lines.map((l) => `<li>${h(l.text)}</li>`).join('') || '<li>No rules ran.</li>'}</ul></details>
      <details><summary data-k="rc-all-${i}">All values</summary><table><tbody>${[...outs, 'completionStatus'].map((o) => `<tr><th scope="row" class="mono">${h(o)}</th><td>${h(fmtV(a.outcomes[o]))}</td></tr>`).join('')}<tr><th scope="row" class="mono">numAttempts</th><td>${a.n}</td></tr></tbody></table></details></section>`;
  }).join('');
  const invalid = pv.invalid ? `<section class="rcpt"><h3>Not accepted</h3><p style="margin:0">${pv.invalid.n} choice${pv.invalid.n === 1 ? '' : 's'}, at least ${pv.invalid.min} needed (min-choices). The attempt does not count.</p><p style="margin:4px 0 0">The student sees ${pv.invalid.msg ? `the item’s own message (${h(pv.invalid.attr)}): “${h(pv.invalid.msg)}”` : 'the player’s own message: players differ here'}.</p></section>` : '';
  return `<div class="sidehead" tabindex="-1" data-k="side-head">What happened</div><div class="sidebody">
    <p class="rcpt" style="margin:0">${sess.state === 'closed' ? 'The item is closed.' : pv.attempts.length ? `${pv.attempts.length} attempt${pv.attempts.length > 1 ? 's' : ''} so far.` : 'Answer as a student and press Submit; each attempt is explained here.'} <span class="muted">Status ${h(sess.completionStatus)}, attempts ${sess.numAttempts}.</span></p>
    ${read ? `<section class="rcpt" aria-labelledby="rd-h"><h3 id="rd-h">The voice reads</h3><ol class="readlist">${read.map((r) => r.skip ? `<li class="skip">skipped: “${h(r.text)}” (not read aloud)</li>` : r.note ? `<li class="skip">${h(r.note)}</li>` : `<li>${h(r.text)}</li>`).join('')}</ol></section>` : ''}
    ${invalid}${cards}</div>`;
}
function problemsPane() {
  const all = problems(); const list = visibleProblems(); let cur = list.find((p) => p.key === S.probKey);
  const count = (s) => all.filter((p) => p.sev === s).length;
  const kinds = ['e', 'w', 'n', 't', 'u'].filter((s) => count(s));
  const fixes = cur ? fixesOf(cur) : [];
  const card = cur ? `<section class="cur ${cur.sev}" aria-labelledby="cur-h" data-k="cur-card" tabindex="-1"><h3 id="cur-h">${h(RULE_TITLE[cur.ruleId] || cur.ruleId)} <span class="mono muted" style="font-weight:normal">${h(cur.ruleId)}</span></h3>
      <p class="where">${h(whereOf(cur))} · ${h(KIND_LABEL[cur.sev])}</p><p class="msg">${h(cur.text)}</p>
      ${cur.confirmed ? `<p class="where">Confirmed when trying: it did not appear for any of ${cur.confirmed.tries} example answers (${h(cur.confirmed.values.join(', '))}).</p>` : ''}
      ${fixes.length ? `<div class="acts">${fixes.map((f, i) => `<button type="button" class="btn ${i === 0 ? 'primary' : ''}" data-fix="${i}" data-k="fix-${i}">${h(f.label)}</button>`).join('')}</div>` : '<p class="where">No automatic fix: go to it and change it yourself.</p>'}
      <details${S.why ? ' open' : ''} data-why="1"><summary data-k="cur-why">Why?</summary>${whyText(cur)}</details>
      <div class="nav"><button type="button" class="btn small" data-act="prevprob" data-k="cur-prev">Previous (Shift+F8)</button><button type="button" class="btn small" data-act="nextprob" data-k="cur-next">Next (F8)</button><span>${list.indexOf(cur) + 1} of ${list.length}</span></div></section>` : `<p class="rcpt" style="margin:0">${all.length ? 'Press F8 to go to the first problem, or choose one below.' : 'No problems in this item.'}</p>`;
  return `<div class="sidehead" tabindex="-1" data-k="side-head">Problems</div><div class="sidebody">${card}
    <div class="kinds" role="group" aria-label="Show">${kinds.map((s) => `<button type="button" class="tbtn" data-kind="${s}" data-k="kind-${s}" aria-pressed="${S.kinds[s]}"><span class="sev ${s}" aria-hidden="true"></span>${KIND_LABEL[s]} ${count(s)}</button>`).join('')}</div>
    <div class="plist" role="list" aria-label="All problems">${kinds.filter((s) => S.kinds[s]).map((s) => `<h4 role="presentation">${KIND_LABEL[s]}</h4>${list.filter((p) => p.sev === s).map((p) => `<div role="listitem"><button type="button" data-prob="${h(p.key)}" data-k="pl-${h(p.key)}" aria-current="${p === cur}"><span class="sev ${p.sev}" aria-hidden="true"></span><span>${h(p.text)}</span><span class="rid">${h(p.ruleId)}</span></button></div>`).join('')}`).join('')}</div></div>`;
}
function whyText(p) {
  const refs = (p.specRef || []).map(specLink);
  const lit = p.literalSchematron ? '<p style="margin:4px 0">Valid by the spec; a literal reading of the Schematron rejects it. We follow the spec (ADR 0007).</p>' : '';
  const layer = { xsd: 'The XML schema of QTI 3.0.1 (layer 1).', rules: `Rule ${h(p.ruleId)} of the rule catalog (layer 2): ${p.severity === 'error' ? 'the item can be saved, but not exported for delivery until it is fixed' : 'allowed, but probably not what you meant'}.`, trying: 'Found by running the item with example answers (layer 3); a check of the XML alone cannot see this for certain.', upgrade: 'The editor writes QTI 3.0.1 (ADR 0006); changes on the way are listed, never made silently.' }[p.layer];
  return `<p style="margin:4px 0">${layer}</p>${lit}${refs.length ? `<ul style="margin:4px 0;padding-left:18px">${refs.map((r) => `<li>${r.href ? `<a href="${h(r.href)}" target="_blank" rel="noopener">${h(r.label)}</a>` : h(r.label)}</li>`).join('')}</ul>` : ''}`;
}

// ---- the package check (200 items) ------------------------------------------------------------------------------------------
let PKG = null;
function packageReport() {
  if (PKG) return PKG;
  const base = SAMPLES['capital.xml']; const rows = [];
  for (let i = 1; i <= 200; i++) {
    let x = base.replace('identifier="capital" title="Capital of the Netherlands"', `identifier="geo-${String(i).padStart(3, '0')}" title="Geography ${i}"`);
    if (i % 7 === 0) x = x.replace(' xml:lang="en"', '');
    if (i % 13 === 0) x = x.replace('identifier="CORRECT" show-hide', 'identifier="RIGHT" show-hide');
    if (i % 17 === 0) x = x.replace('>Utrecht<', '><');
    if (i % 29 === 0) x = x.replace('max-choices="1" shuffle', 'min-choices="2" max-choices="1" shuffle');
    const ps = QtiE.validate(QtiE.parseXml(x));
    rows.push({ id: `geo-${String(i).padStart(3, '0')}`, title: `Geography ${i}`, xml: x, e: ps.filter((p) => p.severity === 'error').length, w: ps.filter((p) => p.severity !== 'error').length, rules: ps.map((p) => p.ruleId), first: ps[0] ? QtiE.formatMessage(ps[0]) : '' });
  }
  PKG = rows; return rows;
}
function packageSheet() {
  const rows = packageReport(); const bad = rows.filter((r) => r.e || r.w);
  const shown = (S.pkgFilter === 'errors' ? rows.filter((r) => r.e) : S.pkgFilter === 'problems' ? bad : rows).sort((a, b) => b.e - a.e || b.w - a.w);
  const byRule = new Map(); for (const r of rows) for (const id of new Set(r.rules)) byRule.set(id, (byRule.get(id) || 0) + 1);
  return `<div class="pagewrap"><section class="sheet pkgsheet" style="background:var(--qe-surface);margin:0 auto;max-width:900px" aria-labelledby="pk-h">
    <h2 id="pk-h" tabindex="-1" data-k="pk-head">Check package: 200 items</h2>
    <p>${bad.length} items have problems: ${rows.filter((r) => r.e).length} with errors (not ready for delivery), ${rows.filter((r) => !r.e && r.w).length} with warnings only. ${200 - bad.length} items are fine.</p>
    <div class="row-flex"><label>Show <select class="sel" data-pkgfilter="1" data-k="pk-filter"><option value="problems"${S.pkgFilter === 'problems' ? ' selected' : ''}>Items with problems (${bad.length})</option><option value="errors"${S.pkgFilter === 'errors' ? ' selected' : ''}>Items with errors (${rows.filter((r) => r.e).length})</option><option value="all"${S.pkgFilter === 'all' ? ' selected' : ''}>All 200 items</option></select></label>
      <label>Group <select class="sel" data-pkgby="1" data-k="pk-by"><option value="item"${S.pkgBy === 'item' ? ' selected' : ''}>By item</option><option value="rule"${S.pkgBy === 'rule' ? ' selected' : ''}>By problem</option></select></label></div>
    ${S.pkgBy === 'rule' ? `<table><caption class="sr">Problems by rule</caption><thead><tr><th scope="col">Problem</th><th scope="col">Rule</th><th scope="col" class="n">Items</th></tr></thead><tbody>${[...byRule].sort((a, b) => b[1] - a[1]).map(([id, n]) => `<tr><td>${h(RULE_TITLE[id] || id)}</td><td class="mono">${h(id)}</td><td class="n">${n}</td></tr>`).join('')}</tbody></table>`
      : `<table><caption class="sr">Items</caption><thead><tr><th scope="col">Item</th><th scope="col" class="n">Errors</th><th scope="col" class="n">Warnings</th><th scope="col">First problem</th><th scope="col"><span class="sr">Open</span></th></tr></thead><tbody>${shown.map((r) => `<tr><td>${h(r.title)} <span class="mono muted">${h(r.id)}</span></td><td class="n">${r.e || ''}</td><td class="n">${r.w || ''}</td><td>${h(r.first)}</td><td><button type="button" class="btn small" data-openpkg="${h(r.id)}" data-k="op-${h(r.id)}" aria-label="Open ${h(r.title)}">Open</button></td></tr>`).join('')}</tbody></table>`}
  </section></div>`;
}

// ---- dialogs --------------------------------------------------------------------------------------------------------------
function openDialog(d) {
  S.dlg = d; S.dlgReturn = d.ret || document.activeElement?.dataset?.k;
  let rt = $('#dlgroot'); if (!rt) { rt = document.createElement('div'); rt.id = 'dlgroot'; document.body.appendChild(rt); }
  rt.innerHTML = `<div class="scrim"><div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlgtitle"${d.desc ? ' aria-describedby="dlgdesc"' : ''}><h2 id="dlgtitle">${h(d.title)}</h2><div class="dlgbody" id="dlgbody">${d.body}</div><div class="dlgbtns">${d.buttons.map((b) => `<button type="button" class="btn ${b.primary ? 'primary' : ''}" data-dact="${b.act}">${h(b.label)}</button>`).join('')}</div></div></div>`;
  const app = $('#app'); app.inert = true; app.setAttribute('aria-hidden', 'true');
  ($('#dlgroot [data-autofocus]') || $('#dlgroot .dlgbody input, #dlgroot .dlgbody select') || $('#dlgroot .btn.primary')).focus();
}
function closeDialog() { S.dlg = null; $('#dlgroot').innerHTML = ''; const app = $('#app'); app.inert = false; app.removeAttribute('aria-hidden'); S.focusAfter = S.focusAfter || S.dlgReturn; render(); }
function dlgAct(a) { const d = S.dlg; if (!d) return; const keep = d.onAct?.(a, $('#dlgroot .dlg')); if (keep !== false) closeDialog(); }
const chk = (k, label, on, help = '') => `<label class="chk" style="display:flex"><input type="checkbox" data-sk="${k}"${on ? ' checked' : ''}>${label}</label>${help ? `<p class="help" style="margin:0 0 6px 22px">${help}</p>` : ''}`;
function openScenario() {
  const sc = S.scen; const ctxVars = kids(root()).filter((c) => c.localName === 'qti-context-declaration');
  openDialog({ title: 'Scenario for this preview', desc: true, body: `<p class="help" id="dlgdesc" style="margin-top:0">A single item has no test around it, so the preview plays a scenario (ADR 0015). It starts with feedback, review and solution on, so you see everything; in a test these come from item session control.</p>
    <div class="field"><label for="d-max">Attempts</label><select class="sel" id="d-max" data-sk="maxAttempts" data-autofocus>${[1, 2, 3, 5, 0].map((n) => `<option value="${n}"${sc.maxAttempts === n ? ' selected' : ''}>${n || 'unlimited'}</option>`).join('')}</select></div>
    ${chk('showFeedback', 'Show feedback after each attempt (show-feedback)', sc.showFeedback)}
    ${chk('allowReview', 'Student may review the answers afterwards (allow-review)', sc.allowReview)}
    ${chk('showSolution', 'Student may see the solution (show-solution)', sc.showSolution)}
    ${chk('validateResponses', 'Check answers first: refuse an answer that breaks the rules of the question (validate-responses)', sc.validateResponses, 'For example fewer choices than the minimum. The student sees the question’s own message.')}
    <div class="field"><label for="d-view">See it as</label><select class="sel" id="d-view" data-sk="view">${['candidate', 'scorer', 'author', 'tutor', 'proctor', 'testConstructor'].map((v) => `<option${sc.view === v ? ' selected' : ''}>${v}</option>`).join('')}</select><span class="help">Changes which instructions (rubric blocks) and values are shown.</span></div>
    <div class="field"><label for="d-lang">Language of alternatives</label><select class="sel" id="d-lang" data-sk="lang"><option value="">As the item</option><option value="nl"${sc.lang === 'nl' ? ' selected' : ''}>Dutch</option><option value="en"${sc.lang === 'en' ? ' selected' : ''}>English</option></select></div>
    <div class="field"><span class="lbl">Context values</span><span class="help">${ctxVars.length ? ctxVars.map((c) => h(c.getAttribute('identifier'))).join(', ') : 'This item reads no context values (QTI_CONTEXT or own context variables).'}</span></div>`,
    buttons: [{ label: 'OK', act: 'ok', primary: true }, { label: 'Preview defaults', act: 'reset' }, { label: 'Cancel', act: 'cancel' }],
    onAct: (a, dl) => {
      if (a === 'reset') { S.scen = DEFAULT_SCEN(); restart(); say('Scenario back to the preview defaults'); return true; }
      if (a !== 'ok') return true;
      for (const el of $$('[data-sk]', dl)) { const k = el.dataset.sk; S.scen[k] = el.type === 'checkbox' ? el.checked : k === 'maxAttempts' ? +el.value : el.value; }
      restart(); say(`Scenario: ${scenarioSentence()}. The preview starts over.`); return true;
    } });
}
const PNP = [['spoken', 'Read aloud (text to speech)'], ['glossary-on-screen', 'Glossary on screen'], ['keyword-translation', 'Word translations'], ['sign-language', 'Sign language video'], ['simplified-language-description', 'Simplified text'], ['high-contrast', 'High contrast']];
const pnpName = (k) => (PNP.find((p) => p[0] === k)?.[1] || k).replace(/ \(.*\)$/, '');
function openPnp() {
  const has = (k) => [...doc().getElementsByTagNameNS(QTI_NS, 'qti-card')].some((c) => c.getAttribute('support') === k) || (k === 'spoken');
  openDialog({ title: 'Simulate PNP', desc: true, body: `<p class="help" id="dlgdesc" style="margin-top:0">Show the item as a student with these supports in their profile (PNP) gets it. Only content the item has for a support changes anything.</p>
    <div class="row-flex" style="margin:0 0 8px">Quick: <button type="button" class="btn small" data-preset="spoken" data-k="pp-read">Reads aloud</button><button type="button" class="btn small" data-preset="glossary-on-screen" data-k="pp-gloss">Needs word help</button><button type="button" class="btn small" data-preset="" data-k="pp-none">No supports</button></div>
    ${PNP.map(([k, l]) => `<label class="chk" style="display:flex"><input type="checkbox" data-pnp="${k}"${S.pnp.has(k) ? ' checked' : ''}${k === 'spoken' ? ' data-autofocus' : ''}>${h(l)}${has(k) ? '' : ' <span class="muted">— nothing for this in the item</span>'}</label>`).join('')}`,
    buttons: [{ label: 'OK', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    onAct: (a, dl) => { if (a !== 'ok') return true; S.pnp = new Set($$('[data-pnp]', dl).filter((c) => c.checked).map((c) => c.dataset.pnp)); say(S.pnp.size ? `Simulating: ${[...S.pnp].map(pnpName).join(', ')}` : 'No supports simulated'); return true; } });
}

// ---- shell: menus, toolbar, panes, status ------------------------------------------------------------------------------------
const MENUS = () => [
  ['File', [['Save (checks everything)', save, 'Ctrl+S'], ['Check package (200 items)', () => { S.sheet = 'package'; S.mode = 'edit'; S.pv = null; S.focusAfter = 'pk-head'; render(); }], ['Show QTI', () => openDialog({ title: `QTI of ${S.cur}`, body: `<pre class="xml" tabindex="0" style="max-height:440px;overflow:auto;white-space:pre-wrap;font:12px/1.4 var(--qe-font-mono)">${h(qtiOut())}</pre>`, buttons: [{ label: 'Close', act: 'cancel', primary: true }] })]]],
  ['Edit', [['Undo', undo, 'Ctrl+Z']]],
  ['View', [[S.mode === 'preview' ? 'Back to editing' : 'Preview as a student', () => setMode(S.mode === 'preview' ? 'edit' : 'preview'), 'Ctrl+F2']]],
  ['Review', [['Next problem', () => nextProblem(1), 'F8'], ['Previous problem', () => nextProblem(-1), 'Shift+F8'], '-', ['Simulate PNP…', () => { if (S.mode !== 'preview') setMode('preview'); openPnp(); }], ['Scenario…', () => { if (S.mode !== 'preview') setMode('preview'); openScenario(); }]]],
  ['Help', [['Keyboard shortcuts', () => openDialog({ title: 'Keyboard shortcuts', body: `<table class="t"><tbody>${[['Ctrl+F2', 'Preview as a student / back to editing'], ['Esc', 'Back to editing (in the preview)'], ['F8 / Shift+F8', 'Next / previous problem'], ['F9', 'Draw template values again'], ['F6', 'Next area'], ['Ctrl+S', 'Save; checks everything'], ['Ctrl+Z', 'Undo']].map(([k, v]) => `<tr><th scope="row" class="mono">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`, buttons: [{ label: 'Close', act: 'cancel', primary: true }] }), 'F1']]],
];
function renderMenubar() { $('#menubar').innerHTML = MENUS().map(([t, items], i) => `<li role="none"><button class="mtop" role="menuitem" aria-haspopup="menu" aria-expanded="${S.menu === i}" data-k="menu-${i}" data-menu="${i}" tabindex="${i === 0 ? 0 : -1}">${t}</button>${S.menu === i ? `<ul class="menu" role="menu" aria-label="${t}">${items.map((x, j) => (x === '-' ? '<li role="separator" class="msep"></li>' : `<li role="none"><button class="mi" role="menuitem" tabindex="-1" data-mi="${i}:${j}" data-k="mi-${i}-${j}">${h(x[0])}${x[2] ? `<span class="k">${x[2]}</span>` : ''}</button></li>`)).join('')}</ul>` : ''}</li>`).join(''); }
function openMenu(i) { S.menu = i; renderMenubar(); $('#menubar .menu .mi')?.focus(); }
function closeMenu(refocus = true) { const i = S.menu; S.menu = null; renderMenubar(); if (refocus) $(`[data-k="menu-${i}"]`)?.focus(); }
const tb = (label, act, o = {}) => `<button class="tbtn" type="button" data-act="${act}" data-k="tb-${act}"${o.title ? ` title="${h(o.title)}"` : ''}${o.pressed !== undefined ? ` aria-pressed="${o.pressed}"` : ''}${o.disabled ? ' aria-disabled="true"' : ''}>${o.icon || ''}${h(label)}</button>`;
function renderToolbar() {
  if (S.mode === 'preview') {
    const pv = S.pv; const closed = pv.sess.state === 'closed';
    $('#toolbar').innerHTML = `<span class="tb-lbl">Preview</span>${tb('Back to editing', 'edit', { icon: I.back, title: 'Esc or Ctrl+F2' })}${tb('Start over', 'restart', { icon: I.redo })}${hasTemplate() ? tb('Draw again', 'draw', { icon: I.redo, title: 'F9' }) : ''}${hasShuffle() ? tb('Shuffle again', 'reshuffle', { icon: I.shuffle }) : ''}<span class="tb-sep"></span>${tb('Scenario…', 'scenario', { icon: I.gear })}${tb('Simulate PNP…', 'pnp', { pressed: S.pnp.size > 0 })}<span class="tb-sep"></span><span class="tb-lbl">Show</span>${tb('Student', 'v-student', { pressed: pv.view === 'student' })}${tb('Review', 'v-review', { pressed: pv.view === 'review', disabled: !closed || !S.scen.allowReview })}${tb('Solution', 'v-solution', { pressed: pv.view === 'solution', disabled: !S.scen.showSolution || (!closed && !pv.attempts.length) })}`;
  } else {
    $('#toolbar').innerHTML = `<span class="tb-lbl">Item</span>${tb('Preview as a student', 'preview', { icon: I.play, title: 'Ctrl+F2' })}<span class="tb-sep"></span>${tb('Previous problem', 'prevprob', { icon: I.back, title: 'Shift+F8' })}${tb('Next problem', 'nextprob', { icon: I.next, title: 'F8' })}${tb('Save', 'save', { icon: I.check, title: 'Ctrl+S: checks everything' })}${tb('Undo', 'undo', { title: 'Ctrl+Z' })}`;
  }
}
function renderPkg() {
  const counts = (f) => { if (f !== S.cur && !CNT[f]) { const d = QtiE.parseXml(new XMLSerializer().serializeToString(S.docs[f])); const ps = QtiE.validate(d); CNT[f] = { e: ps.filter((p) => p.severity === 'error').length, w: ps.filter((p) => p.severity !== 'error').length }; } if (f === S.cur) { const ps = problems(); return { e: ps.filter((p) => p.sev === 'e').length, w: ps.filter((p) => p.sev === 'w' || p.sev === 't').length }; } return CNT[f]; };
  const files = Object.keys(S.docs);
  $('#pkg').innerHTML = `<div class="sidehead">Package</div><ul class="itemlist">${files.map((f) => { const c = counts(f); const t = S.docs[f].documentElement.getAttribute('title'); return `<li><button type="button" data-open="${h(f)}" data-k="it-${h(f)}" aria-current="${f === S.cur && !S.sheet}"><span class="t">${h(t)}</span>${c.e ? `<span class="cnt e"><span class="sr">, </span>${c.e}<span class="sr"> error${c.e > 1 ? 's' : ''}</span></span>` : ''}${c.w ? `<span class="cnt w"><span class="sr">, </span>${c.w}<span class="sr"> warning${c.w > 1 ? 's' : ''}</span></span>` : ''}</button></li>`; }).join('')}</ul>
    <div class="pkgfoot"><button type="button" class="btn" data-act="pkgcheck" data-k="pkg-check" style="width:100%">Check package (200 items)</button></div>`;
}
const CNT = {};
function renderAll() {
  $('#wtitle').textContent = `${S.cur} — QTI Editor`;
  renderMenubar(); renderToolbar(); renderPkg();
  $('#doctabs').innerHTML = `<button class="doctab" role="tab" aria-selected="true" tabindex="0" data-k="doc-0">${h(S.sheet ? 'Package check' : S.mode === 'preview' ? `Preview: ${titleOf()}` : titleOf())}</button>`;
  $('#docbody').innerHTML = S.sheet === 'package' ? packageSheet() : S.mode === 'preview' ? previewPage() : editPage();
  $('#side').innerHTML = S.mode === 'preview' ? receiptPane() : problemsPane();
  const ps = problems(); const e = ps.filter((p) => p.sev === 'e').length; const w = ps.length - e;
  $('#status').innerHTML = `<span class="grow" aria-hidden="true">${h(S.toast || 'Ready')}</span><span>${S.mode === 'preview' ? 'Preview as a student' : 'Editing'}</span><button type="button" data-act="nextprob" data-k="st-probs" title="F8">${ps.length ? `<span class="${e ? 'err-t' : 'warn-t'}">${e} error${e === 1 ? '' : 's'}, ${w} other</span>` : 'No problems'}</button><span>QTI 3.0.1</span>`;
}
function qtiOut() { return QtiE.serializeItem(QtiE.parseXml(xmlString())); }
function save() { const ps = problems(); const e = ps.filter((p) => p.sev === 'e').length; say(e ? `Saved and checked: ${e} error${e > 1 ? 's' : ''} left; the item cannot be exported for delivery until they are fixed.` : `Saved and checked: ready for delivery${ps.length ? ` (${ps.length} warning${ps.length > 1 ? 's' : ''} or notes)` : ''}.`); S.saved = true; render(); }

// ---- events ---------------------------------------------------------------------------------------------------------------------
function act(a) {
  if (a === 'preview') return setMode('preview'); if (a === 'edit') return setMode('edit');
  if (a === 'nextprob') return nextProblem(1); if (a === 'prevprob') return nextProblem(-1);
  if (a === 'save') return save(); if (a === 'undo') return undo();
  if (a === 'pkgcheck') { S.sheet = 'package'; S.mode = 'edit'; S.pv = null; S.focusAfter = 'pk-head'; say('Package checked: 200 items'); return render(); }
  if (a === 'scenario') return openScenario(); if (a === 'pnp') return openPnp();
  if (a === 'restart') { restart(); say('Started over'); S.focusAfter = 'pv-first'; return render(); }
  if (a === 'draw') { if (!hasTemplate()) return; S.seed++; S.seen.draws++; restart(); say(`Draw ${S.seed}: ${kids(root()).filter((c) => c.localName === 'qti-template-declaration').map((d) => `${d.getAttribute('identifier')} = ${fmtV(S.pv.sess.templateValues[d.getAttribute('identifier')])}`).join(', ')}${S.pv.constraint ? '. No values meet the condition.' : ''}`); return render(); }
  if (a === 'reshuffle') { S.shuffleSeed++; say('The choices are shuffled again'); return render(); }
  if (a === 'submit') return submit();
  if (a.startsWith('v-')) { const v = a.slice(2); return setView(v); }
}
function setView(v) {
  const pv = S.pv; if (!pv) return; const closed = pv.sess.state === 'closed';
  if (v === 'review' && (!closed || !S.scen.allowReview)) { say('Review comes after the last attempt'); return render(); }
  if (v === 'solution' && !S.scen.showSolution) { say('The solution is off in this scenario'); return render(); }
  pv.view = v; if (v === 'solution') S.seen.solution = S.cur; S.focusAfter = v === 'student' ? 'pv-restart' : 'pv-back';
  say(v === 'review' ? 'Review: the answers as given, locked' : v === 'solution' ? 'Solution: the correct answers' : 'Student view'); render();
}
function onClick(e) {
  const t = e.target.closest('button, [data-gloss]'); if (!t) { if (S.menu !== null && !e.target.closest('#menubar')) closeMenu(false); const pe = e.target.closest('[data-path]'); if (pe && S.mode === 'edit' && !S.sheet) { const p = problems().find((q) => q.path.replace(/@.*$/, '') === pe.dataset.path); if (p) { S.probKey = p.key; S.focusAfter = 'cur-card'; render(); } } return; }
  const d = t.dataset;
  if (d.dact) return dlgAct(d.dact);
  if (d.preset !== undefined) { $$('#dlgroot [data-pnp]').forEach((c) => { c.checked = d.preset !== '' && c.dataset.pnp === d.preset; }); return; }
  if (d.menu !== undefined) { if (S.menu === +d.menu) closeMenu(); else openMenu(+d.menu); return; }
  if (d.mi) { const [i, j] = d.mi.split(':').map(Number); const fn = MENUS()[i][1][j][1]; closeMenu(false); fn(); return; }
  if (t.getAttribute('aria-disabled') === 'true') { say(t.dataset.act === 'v-review' ? 'Review comes after the last attempt' : 'Not available now'); render(); return; }
  if (d.open) { S.cur = d.open; S.sheet = null; S.probKey = null; S.pv = null; S.mode = 'edit'; S.focusAfter = 'it-' + d.open; say(`Opened ${S.docs[d.open].documentElement.getAttribute('title')}: ${problems().length} problems`); return render(); }
  if (d.openpkg) { const r = packageReport().find((x) => x.id === d.openpkg); const f = r.id + '.xml'; load(f, r.xml); S.cur = f; S.sheet = null; S.probKey = null; S.focusAfter = 'it-' + f; say(`Opened ${r.title}`); return render(); }
  if (d.prob) { S.probKey = d.prob; S.why = false; S.focusAfter = 'cur-card'; render(); $('.hit')?.scrollIntoView({ block: 'center' }); return; }
  if (d.fix !== undefined) { const p = visibleProblems().find((q) => q.key === S.probKey); const f = fixesOf(p)[+d.fix]; if (f) applyFix(p, f); return; }
  if (d.kind) { S.kinds[d.kind] = !S.kinds[d.kind]; return render(); }
  if (d.view) return setView(d.view);
  if (d.lock) { const l = (S.locks[S.cur] = S.locks[S.cur] || {}); if (d.lock in l) delete l[d.lock]; else l[d.lock] = S.pv.sess.templateValues[d.lock]?.value; S.seen.locked = S.seen.locked || d.lock in l; restart(); PROB.key = null; say(d.lock in l ? `${d.lock} locked at ${l[d.lock]}; change the number to try another value${S.pv.constraint ? '. No values meet the condition.' : ''}` : `${d.lock} is drawn again`); return render(); }
  if (d.gloss) { S.gloss.has(d.gloss) ? S.gloss.delete(d.gloss) : S.gloss.add(d.gloss); S.seen.gloss = S.cur; return render(); }
  if (d.act) return act(d.act);
}
function onChange(e) {
  const t = e.target; const d = t.dataset; if (t.closest('#dlgroot')) return;
  if (d.resp && S.pv) { const rid = d.resp; if (t.type === 'checkbox') { const cur = [].concat(S.pv.resp[rid] ?? []); S.pv.resp[rid] = t.checked ? [...cur, t.value] : cur.filter((x) => x !== t.value); } else S.pv.resp[rid] = t.value; S.pv.invalid = null; return later(); }
  if (d.scen) { S.scen[d.scen] = +t.value; restart(); say(`Scenario: ${scenarioSentence()}. The preview starts over.`); return later(); }
  if (d.lockval) { S.locks[S.cur][d.lockval] = parseInt(t.value, 10); restart(); PROB.key = null; say(`${d.lockval} locked at ${t.value}${S.pv.constraint ? '. No values meet the condition: see the warning above the item.' : ''}`); return later(); }
  if (d.pkgfilter) { S.pkgFilter = t.value; return later(); }
  if (d.pkgby) { S.pkgBy = t.value; return later(); }
}
function onToggle(e) { if (e.target.dataset?.why) S.why = e.target.open; }
const REGIONS = ['#menubar', '#toolbar', '#pkg', '#docbody', '#side', '#status'];
function onKey(e) {
  const t = e.target; const k = e.key; const ctrl = e.ctrlKey || e.metaKey;
  if (S.dlg) {
    if (k === 'Escape') { e.preventDefault(); dlgAct('cancel'); return; }
    if (k === 'Tab') { const f = $$('#dlgroot button, #dlgroot input, #dlgroot select, #dlgroot summary, #dlgroot [tabindex="0"]').filter((x) => !x.disabled && x.offsetParent); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } return; }
    if (k === 'Enter' && !t.closest('button') && t.type !== 'checkbox') { e.preventDefault(); dlgAct(S.dlg.buttons.find((b) => b.primary)?.act || 'ok'); }
    return;
  }
  if (k === 'F6') { e.preventDefault(); const i = REGIONS.findIndex((s) => t.closest(s)); for (let j = 1; j <= REGIONS.length; j++) { const r = $(REGIONS[(i + (e.shiftKey ? -j : j) + REGIONS.length * 2) % REGIONS.length]); const f = r?.querySelector('[tabindex="0"], button:not([disabled]), input:not([disabled]), select:not([disabled])'); if (f) { f.focus(); return; } } return; }
  if (k === 'F8') { e.preventDefault(); return nextProblem(e.shiftKey ? -1 : 1); }
  if (k === 'F9') { e.preventDefault(); if (S.mode === 'preview') return act('draw'); return; }
  if (ctrl && k === 'F2') { e.preventDefault(); return setMode(S.mode === 'preview' ? 'edit' : 'preview'); }
  if (ctrl && (k === 's' || k === 'S')) { e.preventDefault(); return save(); }
  if (k === 'Escape' && S.menu !== null) { e.preventDefault(); return closeMenu(); }
  if (k === 'Escape' && S.mode === 'preview') { e.preventDefault(); return setMode('edit'); }
  if (k === 'Escape' && S.sheet) { e.preventDefault(); S.sheet = null; S.focusAfter = 'tb-preview'; return render(); }
  const inField = t.matches?.('input[type="text"], textarea');
  if (ctrl && !inField && (k === 'z' || k === 'Z')) { e.preventDefault(); return undo(); }
  if (t.closest('#menubar')) {
    const tops = $$('#menubar .mtop'); const ti = t.dataset.menu !== undefined ? +t.dataset.menu : S.menu;
    if (t.classList.contains('mtop')) { if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); const n = (ti + (k === 'ArrowRight' ? 1 : -1) + tops.length) % tops.length; if (S.menu !== null) openMenu(n); else tops[n].focus(); } else if (k === 'ArrowDown' || k === 'Enter' || k === ' ') { e.preventDefault(); openMenu(ti); } }
    if (t.classList.contains('mi')) { const mis = $$('#menubar .menu .mi'); const i = mis.indexOf(t); if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); mis[(i + (k === 'ArrowDown' ? 1 : -1) + mis.length) % mis.length].focus(); } else if (k === 'Escape') { e.preventDefault(); closeMenu(); } else if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); openMenu((ti + (k === 'ArrowRight' ? 1 : -1) + tops.length) % tops.length); } }
    return;
  }
  if (t.closest('#toolbar') && t.classList.contains('tbtn') && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(k)) { e.preventDefault(); const bs = $$('#toolbar .tbtn'); let i = bs.indexOf(t); i = k === 'Home' ? 0 : k === 'End' ? bs.length - 1 : (i + (k === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length; bs[i].focus(); return; }
  if (k === 'Enter' && t.dataset.lockval) { e.preventDefault(); t.dispatchEvent(new Event('change', { bubbles: true })); }
}

// ---- the six paths (demo frame) -----------------------------------------------------------------------------------------------
function checkPaths() {
  const pv = S.pv; const p = {
    p1: S.cur === 'capital.xml' && S.seen.p1 || (S.cur === 'capital.xml' && pv && pv.attempts.length >= 3 && pv.attempts.slice(0, 2).every((a) => fmtV(a.outcomes.SCORE) === '0') && fmtV(pv.attempts[2].outcomes.SCORE) === '1' && S.seen.solution === 'capital.xml'),
    p2: !!S.docs['river.xml'] && !QtiE.validate(QtiE.parseXml(new XMLSerializer().serializeToString(S.docs['river.xml']))).some((x) => x.ruleId === 'FB-01'),
    p3: S.seen.draws >= 5 && !!(S.locks['sum.xml'] && Object.keys(S.locks['sum.xml']).length) && S.cur === 'sum.xml' && !!pv?.constraint,
    p4: S.pnp.has('spoken') && S.pnp.has('glossary-on-screen') && S.seen.gloss === 'plants.xml',
    p5: S.seen.invalid === 'rivers2.xml',
    p6: S.seen.f8 >= 3 && S.seen.fixes >= 3 && S.docs['imported.xml'] && S.cur === 'imported.xml',
  };
  if (p.p1) S.seen.p1 = true; if (p.p3) S.seen.p3 = true; if (p.p6) S.seen.p6 = true;
  p.p1 = p.p1 || S.seen.p1; p.p3 = p.p3 || S.seen.p3; p.p6 = p.p6 || S.seen.p6;
  for (const k of Object.keys(p)) $('#' + k)?.classList.toggle('done', !!p[k]);
}

function start() {
  for (const f of ORDER_FILES) load(f, SAMPLES[f]);
  S.cur = 'capital.xml';
  const app = $('#app');
  app.addEventListener('click', onClick); document.addEventListener('click', (e) => { if (e.target.closest('#dlgroot')) onClick(e); });
  document.addEventListener('keydown', onKey); app.addEventListener('change', onChange); app.addEventListener('toggle', onToggle, true);
  render();
  window.qte = { S, xml: qtiOut, problems: () => problems().map((p) => `${p.sev}:${p.ruleId}`), pv: () => S.pv && { state: S.pv.sess.state, attempts: S.pv.attempts.map((a) => ({ n: a.n, score: fmtV(a.outcomes.SCORE), answer: a.answer })), values: Object.fromEntries(Object.entries(S.pv.sess.templateValues).map(([k, v]) => [k, fmtV(v)])), constraint: !!S.pv.constraint } };
}
start();
