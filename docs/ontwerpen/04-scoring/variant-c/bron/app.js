/* Step 4, variant C: "The score sheet". Scoring reads top to bottom like a statement: every line is a sentence,
   the columns on the right are example students with the running SCORE. Own rules are the same sheet, opened up. */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function svg(id) { return '<svg class="i" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
function byId(id) { return document.getElementById(id); }
var win = $('#win'), sheet = $('#sheet');
function sayLive(t) { var l = $('#live'); l.textContent = ''; setTimeout(function () { l.textContent = t; }, 30); }
function tell(t) { sayLive(t); $('#sb-msg').textContent = t; }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function clone(x) { return JSON.parse(JSON.stringify(x)); }
var DONE = {}; function done(k) { DONE[k] = 1; $$('#path li').forEach(function (l) { l.classList.toggle('done', !!DONE[l.dataset.s]); }); }

/* ---------- updating the page in place (nodes stay, so the focus stays) ---------- */
function nodeKey(n) { return n.nodeType === 1 ? (n.id || '') : ''; }
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.parentNode.replaceChild(b, a); return; }
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  var i, n; for (i = a.attributes.length - 1; i >= 0; i--) { n = a.attributes[i].name; if (!b.hasAttribute(n)) a.removeAttribute(n); }
  for (i = 0; i < b.attributes.length; i++) if (a.getAttribute(b.attributes[i].name) !== b.attributes[i].value) a.setAttribute(b.attributes[i].name, b.attributes[i].value);
  var typing = a === document.activeElement && S.dirty;
  if (a.tagName === 'INPUT') { if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.hasAttribute('checked'); else if (!typing && a.value !== (b.getAttribute('value') || '')) a.value = b.getAttribute('value') || ''; return; }
  if (a.tagName === 'TEXTAREA') { if (!typing && a.value !== b.textContent) a.value = b.textContent; return; }
  morphKids(a, b);
  if (a.tagName === 'SELECT') { var so = $('option[selected]', b); a.value = so ? so.value : a.options[0] ? a.options[0].value : ''; }
}
function morphKids(a, b) {
  var list = Array.prototype.slice.call(b.childNodes), need = {}; list.forEach(function (n) { var k = nodeKey(n); if (k) need[k] = 1; });
  var same = function (x, y) { return x.nodeType === y.nodeType && x.nodeName === y.nodeName && nodeKey(x) === nodeKey(y); };
  list.forEach(function (bc, i) { var ac = a.childNodes[i], k = nodeKey(bc), m = null, j;
    while (ac && !same(ac, bc) && !(nodeKey(ac) && need[nodeKey(ac)])) { a.removeChild(ac); ac = a.childNodes[i]; }
    if (ac && same(ac, bc)) m = ac; else if (k) { for (j = i + 1; j < a.childNodes.length; j++) if (same(a.childNodes[j], bc)) { m = a.childNodes[j]; break; } if (m) while (a.childNodes[i] !== m) a.appendChild(a.childNodes[i]); }
    if (m) morph(m, bc); else a.insertBefore(bc, ac || null); if (k) delete need[k]; });
  while (a.childNodes.length > list.length) a.removeChild(a.lastChild);
}
function setHtml(root, html) { var t = document.createElement(root.tagName); t.innerHTML = html; morphKids(root, t); }

/* ---------- model ---------- */
var D = { docs: [], cur: 0 }, M, S = { sel: 'head', tok: null, view: 'sheet', undo: null, dirty: false, fold: {}, open: {} }, H = {};
function uid(p) { M.n = (M.n || 0) + 1; return p + M.n; }
function snap() { S.undo = JSON.stringify(D); }
function q(rid) { return M.qs.filter(function (x) { return x.rid === rid; })[0]; }
function decl(id) { return allDecls().filter(function (x) { return x.id === id; })[0]; }
function qName(x) { return 'Question ' + (M.qs.indexOf(x) + 1); }
function mkDecl(kind, id, card, bt) { return { kind: kind, id: id, card: card || 'single', bt: bt || 'float', def: '', defInterp: '', view: [], interpretation: '', longInterpretation: '', normalMin: '', normalMax: '', mastery: '', external: '', varRef: '', table: null, fromScore: false, paramVariable: false, mathVariable: false, fields: [] }; }
function env0() {
  return { q: (function () { var o = {}; M.qs.forEach(function (x) { o[x.rid] = x; }); return o; })(), decl: (function () { var o = {}; allDecls().forEach(function (x) { o[x.id] = x; }); return o; })(),
    typeOfVar: function (id) { var x = q(id) || decl(id); if (x) return { c: x.card, b: x.card === 'record' ? 'any' : x.bt }; return { numAttempts: { c: 'single', b: 'integer' }, duration: { c: 'single', b: 'duration' }, completionStatus: { c: 'single', b: 'identifier' }, QTI_CONTEXT: { c: 'record', b: 'any' } }[id] || null; },
    nameOf: function (id, tag) { var x = q(id); return x ? (tag === 'qti-variable' ? 'the answer to ' + qName(x).toLowerCase() : qName(x).toLowerCase()) + ' (' + id + ')' : id || '…'; } };
}
/* the standard form of ADR 0029 §2, as rules, from what the author chose per question */
function addTo(expr) { return { k: 'set', id: 'SCORE', e: X('qti-sum', {}, [vVar('SCORE'), expr]) }; }
function stdRule(x) {
  var R = x.rid, e, pts = vBase('float', x.n);
  if (x.form === 'area') { e = X('qti-not', {}, [X('qti-is-null', {}, [vVar(R)])]); pts = X('qti-map-response-point', { identifier: R }); }
  else if (x.form === 'map') { e = X('qti-not', {}, [X('qti-is-null', {}, [vVar(R)])]); pts = X('qti-map-response', { identifier: R }); }
  else if (x.form === 'range') e = X('qti-and', {}, [X('qti-gte', {}, [vVar(R), vBase(x.bt, x.range.lo)]), X('qti-lte', {}, [vVar(R), vBase(x.bt, x.range.hi)])]);
  else if (x.form === 'margin') e = X('qti-equal', { 'tolerance-mode': x.tol.mode, tolerance: String(x.tol.t) }, [vCorrect(R), vVar(R)]);
  else if (x.form === 'match' && x.correct.length) e = X('qti-match', {}, [vVar(R), vCorrect(R)]);
  else return null;
  return { k: 'cond', uid: 'q-' + R, src: R, branches: [{ t: 'if', uid: 'qb-' + R, e: e, rules: [Object.assign(addTo(pts), { uid: 'qs-' + R })] }] };
}
function stdRules() {
  var out = [{ k: 'set', uid: 'z0', id: 'SCORE', e: vBase('float', 0) }];
  M.qs.forEach(function (x) { var r = stdRule(x); if (r) out.push(r); });
  M.decls.forEach(function (d) { if (d.kind === 'outcome' && d.fromScore && d.table && d.table.type === 'interpolation') out.push({ k: 'lookup', uid: 'l-' + d.id, id: d.id, e: vVar('SCORE') }); });
  return out;
}
function rulesNow() { return M.mode === 'own' ? M.rules : stdRules(); }
function strip(o) { return JSON.stringify(o, function (k, v) { return k === 'uid' || k === 'src' ? undefined : v; }); }
/* which template does exactly this (ADR 0029 §1) */
function templateFor() { if (M.mode !== 'standard' || M.adaptive || M.qs.length !== 1 || M.qs[0].rid !== 'RESPONSE' || stdRules().length !== 2) return ''; var x = M.qs[0]; return x.form === 'match' && +x.n === 1 ? 'match_correct' : x.form === 'map' ? 'map_response' : x.form === 'area' ? 'map_response_point' : ''; }
/* ADR 0029 §4: are these rules the standard form? Returns {ok, set: per question, why} */
function recognize(rules) {
  var seen = {}, set = {}, i, r, m = function (e, tag) { return e && e.q === tag; }, isVar = function (e, id) { return m(e, 'qti-variable') && (!id || e.at.identifier === id); };
  if (!rules.length || strip(rules[0]) !== strip({ k: 'set', id: 'SCORE', e: vBase('float', 0) })) return { ok: false, why: 'the first line no longer sets SCORE to 0' };
  for (i = 1; i < rules.length; i++) {
    r = rules[i]; var why = 'line ' + (i + 1) + ' is not one of the standard forms';
    if (r.k === 'lookup') { var d = decl(r.id); if (!isVar(r.e, 'SCORE') || !d || !d.table || d.table.type !== 'interpolation') return { ok: false, why: why }; if (rules.slice(i + 1).some(function (z) { return z.k !== 'lookup'; })) return { ok: false, why: 'a look-up line stands before a scoring line' }; set['l:' + r.id] = 1; continue; }
    if (r.k !== 'cond' || r.branches.length !== 1 || r.branches[0].rules.length !== 1) return { ok: false, why: why };
    var e = r.branches[0].e, s = r.branches[0].rules[0], add = s.k === 'set' && s.id === 'SCORE' && m(s.e, 'qti-sum') && s.e.ops.length === 2 && isVar(s.e.ops[0], 'SCORE') ? s.e.ops[1] : null, n = add && m(add, 'qti-base-value') && /^(float|integer)$/.test(add.at['base-type']) && +add.at.value > 0 ? +add.at.value : null, R, f = null;
    if (!e || !add) return { ok: false, why: why };
    if (m(e, 'qti-match') && isVar(e.ops[0]) && m(e.ops[1], 'qti-correct') && e.ops[1].at.identifier === e.ops[0].at.identifier && n) { R = e.ops[0].at.identifier; f = { form: 'match', n: n }; }
    else if (m(e, 'qti-equal') && /^(absolute|relative)$/.test(e.at['tolerance-mode']) && m(e.ops[0], 'qti-correct') && isVar(e.ops[1], e.ops[0].at.identifier) && n && !isNaN(+e.at.tolerance)) { R = e.ops[0].at.identifier; f = { form: 'margin', n: n, tol: { mode: e.at['tolerance-mode'], t: +e.at.tolerance } }; }
    else if (m(e, 'qti-and') && e.ops.length === 2 && m(e.ops[0], 'qti-gte') && m(e.ops[1], 'qti-lte') && isVar(e.ops[0].ops[0]) && isVar(e.ops[1].ops[0], e.ops[0].ops[0].at.identifier) && m(e.ops[0].ops[1], 'qti-base-value') && m(e.ops[1].ops[1], 'qti-base-value') && n && +e.ops[0].ops[1].at.value <= +e.ops[1].ops[1].at.value) { R = e.ops[0].ops[0].at.identifier; f = { form: 'range', n: n, range: { lo: +e.ops[0].ops[1].at.value, hi: +e.ops[1].ops[1].at.value } }; }
    else if (m(e, 'qti-not') && m(e.ops[0], 'qti-is-null') && isVar(e.ops[0].ops[0]) && /^qti-map-response(-point)?$/.test(add.q) && add.at.identifier === e.ops[0].ops[0].at.identifier) { R = add.at.identifier; f = { form: add.q === 'qti-map-response' ? 'map' : 'area' }; if (!q(R) || !(f.form === 'map' ? q(R).mapping : q(R).area)) f = null; }
    if (!f || !q(R) || seen[R]) return { ok: false, why: why }; seen[R] = 1; set[R] = f;
  }
  return { ok: true, set: set };
}
/* ADR 0029 §3: the highest score of the standard form; null = cannot be computed */
function maxOf(x) {
  if (x.form === 'match' || x.form === 'margin' || x.form === 'range') return x.form === 'match' && !x.correct.length ? 0 : +x.n;
  var m = x.form === 'map' ? x.mapping : x.form === 'area' ? x.area : null; if (!m) return 0; if (m.ub !== '' && m.ub != null) return +m.ub; if (+m.def > 0 && x.card !== 'single') return null;
  var vals = m.entries.map(function (e) { return +e.val; }); if (x.card === 'single') return Math.max.apply(null, vals.concat([+m.def || 0, 0]));
  vals = vals.filter(function (v) { return v > 0; }).sort(function (a, b) { return b - a; }); if (x.max) vals = vals.slice(0, x.max); return vals.reduce(function (s, v) { return s + v; }, 0);
}
function maxScore() { var t = 0; for (var i = 0; i < M.qs.length; i++) { var m = maxOf(M.qs[i]); if (m == null) return null; t += m; } return t; }
/* run one example student; returns {vars, trace} */
function runExample(ex) {
  var env = env0(), trace = {}; env.vars = {}; env.defaults = {};
  M.qs.forEach(function (x) { env.vars[x.rid] = parseVal(x.card, x.bt, ex.ans[x.rid]); });
  allDecls().forEach(function (d) { var v = d.def !== '' && d.def != null ? parseVal(d.card, d.bt, d.def) : d.kind === 'outcome' && /integer|float/.test(d.bt) && d.card === 'single' ? val('single', d.bt, 0) : null; env.defaults[d.id] = v; env.vars[d.id] = v; });
  env.vars.numAttempts = val('single', 'integer', 1);
  if (!draftCount()) runRules(rulesNow(), env, trace);
  return { vars: env.vars, trace: trace };
}
/* SCORE and MAXSCORE of the standard form: kept by the editor */
function autoDecls() { if (!M.auto) M.auto = { s: mkDecl('outcome', 'SCORE'), m: mkDecl('outcome', 'MAXSCORE') }; var mx = maxScore(), s = M.auto.s, m = M.auto.m; s.def = '0'; s.normalMax = mx == null ? '' : String(mx); m.def = mx == null ? '' : String(mx); s.auto = m.auto = true; return mx == null ? [s] : [s, m]; }
function allDecls() { return (M.mode === 'standard' ? autoDecls() : []).concat(M.decls); }

/* ---------- problems ---------- */
function ruleProblems() {
  var out = [], env = env0(), n = 0;
  if (M.mode !== 'own') return out;
  walkRules(M.rules, function (r) {
    if (r.t) { if (r.t !== 'else') checkExpr(r.e, { b: ['boolean'], c: ['single'], l: 'condition' }, env).forEach(function (p) { p.uid = r.uid; out.push(p); }); return; }
    n++;
    if (r.k === 'set' || r.k === 'lookup') { var d = env.decl[r.id], t = d && { c: d.card, b: d.bt };
      if (!d || d.kind !== 'outcome') out.push({ uid: r.uid, field: 1, draft: !r.id, rule: 'RP-01', text: r.id ? r.id + ' is not an outcome of this item.' : 'Choose the outcome to set.' });
      if (r.k === 'lookup' && d && !d.table) out.push({ uid: r.uid, field: 1, rule: 'RP-02', text: d.id + ' has no table to look up in. Give it one in Variables.' });
      checkExpr(r.e, r.k === 'set' && t ? { b: [t.b], c: [t.c], l: 'value' } : { b: NUM.concat(['duration']), c: ['single'], l: 'number' }, env).forEach(function (p) { p.uid = r.uid; if (p.rule === 'EXPR-01' && !p.path.length && r.k === 'set') { p.rule = 'RP-02'; p.text += ' Whole numbers and numbers with decimals are not converted by themselves: use “as a number with decimals” or “rounded”.'; } out.push(p); }); }
    if (r.k === 'include' && !r.href) out.push({ uid: r.uid, field: 1, draft: 1, text: 'The file to include is not filled in.' });
  });
  return out;
}
function draftCount() { return ruleProblems().filter(function (p) { return !p.warn; }).length; }
function problems() {
  var out = ruleProblems().map(function (p) { return { sev: p.warn ? 'w' : 'e', rule: p.rule || '', text: p.text, go: p.field ? 'f-' + p.uid : tokId(p.uid, p.path), sel: p.uid }; }), ids = {};
  M.qs.forEach(function (x) { if (M.mode === 'standard' && x.form === 'match' && !x.correct.length) out.push({ sev: 'w', rule: 'AUTH-01', text: qName(x) + ' has no correct answer, so it gives no points.', go: 'row-q-' + x.rid, sel: 'q-' + x.rid });
    if (x.form === 'match' && x.bt === 'float' && M.mode === 'standard') out.push({ sev: 'w', rule: 'EXPR-03', text: qName(x) + ' is a number with decimals scored as “exactly right”. A margin is safer.', go: 's-form-' + x.rid, sel: 'q-' + x.rid });
    if (x.form === 'map' && x.bt === 'float') out.push({ sev: 'h', rule: 'MAP-01', text: 'Points per answer on a number with decimals is advised against (' + qName(x) + ').', go: 'row-q-' + x.rid, sel: 'q-' + x.rid }); });
  allDecls().concat(M.qs.map(function (x) { return { id: x.rid }; })).forEach(function (d) { if (ids[d.id]) out.push({ sev: 'e', rule: 'DECL-01', text: 'Two variables are called ' + d.id + '.', go: 'vrow-' + d.id, sel: 'd-' + d.id }); ids[d.id] = 1; });
  M.decls.forEach(function (d) { if (d.kind !== 'outcome') return;
    if (/^(SCORE|MAXSCORE)$/.test(d.id) && (d.bt !== 'float' || d.card !== 'single')) out.push({ sev: 'e', rule: 'OUT-01', text: d.id + ' must be one number with decimals.', go: 'vrow-' + d.id, sel: 'd-' + d.id });
    if (d.id === 'PASSED' && d.bt !== 'boolean') out.push({ sev: 'e', rule: 'OUT-01', text: 'PASSED must be yes or no.', go: 'vrow-' + d.id, sel: 'd-' + d.id });
    if (d.mastery !== '' && ((d.normalMax !== '' && +d.mastery > +d.normalMax) || +d.mastery < (+d.normalMin || 0))) out.push({ sev: 'e', rule: 'OUTCOME-01', text: 'The pass mark of ' + d.id + ' lies outside its lowest and highest value.', go: 'vrow-' + d.id, sel: 'd-' + d.id });
    if (d.table && d.table.type === 'match') out.push({ sev: 'n', rule: 'ADR 0014', text: d.id + ' has a match table. It is kept as it is; the editor cannot change it.', go: 'vrow-' + d.id, sel: 'd-' + d.id });
    if (d.table && d.table.type === 'interpolation' && (d.table.def === '' || d.table.def == null)) out.push({ sev: 'h', rule: '', text: 'The table of ' + d.id + ' has no value for “otherwise”: without a hit ' + d.id + ' stays empty.', go: 'vrow-' + d.id, sel: 'd-' + d.id });
    if (d.external && M.mode === 'own' && JSON.stringify(M.rules).indexOf('"id":"' + d.id + '"') >= 0) out.push({ sev: 'e', rule: 'ADR 0029', text: d.id + ' is scored from outside, but a rule sets it too.', go: 'vrow-' + d.id, sel: 'd-' + d.id }); });
  if (M.mode === 'own') { var rec = recognize(M.rules); if (!rec.ok) out.push({ sev: 'n', rule: 'ADR 0029', text: 'Scoring is custom: the editor does not add new questions to the score and does not keep MAXSCORE right.', go: 'mode-btn', sel: 'head' }); }
  var rank = { e: 0, w: 1, n: 2, h: 3 }; return out.sort(function (a, b) { return rank[a.sev] - rank[b.sev]; });
}

/* ---------- the sheet ---------- */
function tokId(u, path) { return 't-' + u + '-' + (path && path.length ? path.join('.') : 'r'); }
function nodeAt(e, path) { for (var i = 0; i < path.length; i++) e = e.ops[path[i]]; return e; }
/* an expression as a flat run of buttons: a leaf is a button, an operator is its own word(s); brackets are plain text */
function tokens(n, u, path, slot, env, probs, depth) {
  var id = tokId(u, path), bad = probs.filter(function (p) { return p.path.join('.') === path.join('.'); }), cls = 'tok' + (bad.some(function (p) { return !p.warn; }) ? ' bad' : bad.length ? ' warn' : '') + (S.tok === id ? ' cur' : '');
  var btn = function (text, extra) { return '<button type="button" class="' + cls + (extra || '') + '" id="' + id + '" data-tok="' + u + '" data-path="' + path.join('.') + '" tabindex="' + (S.tok === id ? 0 : -1) + '" aria-label="' + esc((n ? say(n, env) + '. Gives a ' + typeWords(typeOf(n, env)) : 'choose a ' + (slot.l || 'value') + '… Empty: needs a ' + slotWords(slot)) + (bad.length ? '. Problem: ' + bad.map(function (p) { return p.text; }).join(' ') : '') + '.') + '">' + text + '</button>'; };
  if (!n) return btn('choose a ' + esc(slot.l || 'value') + '…', ' hole');
  var e = CAT[n.q], used = false, parts = e.ph.split(/(\{(?:\*|\d+|[\w-]+)\})/), html = '', txt = function (s) { s = s.replace(/^\s+|\s+$/g, ' '); if (!s.trim()) return s; if (used) return '<span class="tw" aria-hidden="true">' + esc(s) + '</span>'; used = true; return ' ' + btn(esc(s.trim()), ' op') + ' '; };
  if (!n.ops.length) return btn(esc(say(n, env)) || '…', ' leaf');
  var attrText = function (k) { var a = e.at.filter(function (z) { return z.k === k; })[0], v = n.at[k] == null ? a.d || '' : n.at[k]; if (n.q === 'qti-equal' && k === 'tolerance') return n.at['tolerance-mode'] === 'exact' ? '' : (v || '…') + (n.at['tolerance-mode'] === 'relative' ? ' %' : ''); return a.show ? a.show[v] || v : v === '' ? '…' : v; };
  parts.forEach(function (p) { var m = /^\{(.+)\}$/.exec(p);
    if (!m) html += txt(p);
    else if (m[1] === '*') n.ops.forEach(function (o, i) { if (i) html += txt(e.sep); html += tokens(o, u, path.concat(i), slotOf(n, i), env, probs, depth + 1); });
    else if (/^\d+$/.test(m[1])) html += tokens(n.ops[+m[1]], u, path.concat(+m[1]), slotOf(n, +m[1]), env, probs, depth + 1);
    else html += txt(' ' + attrText(m[1]) + ' '); });
  if (!used) html = btn(esc(e.n), ' op') + ' ' + html;
  return depth ? '<span class="grp"><span aria-hidden="true">(</span>' + html + '<span aria-hidden="true">)</span></span>' : html;
}
function fN(id, v, label, fn, attrs) { H[id] = fn; return '<input class="sf" type="number" id="' + id + '" value="' + (v == null ? '' : v) + '" aria-label="' + esc(label) + '"' + (attrs || ' min="0" step="any"') + '>'; }
function fT(id, v, label, fn, cls) { H[id] = fn; return '<input class="sf ' + (cls || '') + '" type="text" id="' + id + '" value="' + esc(v) + '" aria-label="' + esc(label) + '" autocomplete="off" spellcheck="false">'; }
function fS(id, v, opts, label, fn) { H[id] = fn; return '<select class="sf" id="' + id + '" aria-label="' + esc(label) + '">' + opts.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(v) === String(p[0]) ? ' selected' : '') + (p[2] ? ' disabled' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'; }
function outOpts(tables) { return [['', 'choose…']].concat(allDecls().filter(function (d) { return d.kind === 'outcome' && (!tables || d.table); }).map(function (d) { return [d.id, d.id]; })); }
function forms(x) { var num = /integer|float/.test(x.bt) && x.card === 'single'; return [['match', 'exactly right'], ['margin', 'right within a margin', !num || !x.correct.length], ['range', 'inside a range', !num], ['map', 'worth points per answer', /file|duration/.test(x.bt) || x.bt === 'point'], ['area', 'worth points per area', x.bt !== 'point']]; }
function setForm(x, v) {
  x.form = v;
  if (v === 'margin' && !x.tol) x.tol = { mode: 'absolute', t: 0.5 };
  if (v === 'range' && !x.range) { var c = +x.correct[0] || 0; x.range = { lo: c, hi: c }; }
  if (v === 'map' && !x.mapping) x.mapping = { lb: '', ub: '', def: 0, entries: (x.choices || []).map(function (c) { return { key: c.id, val: x.correct.indexOf(c.id) >= 0 ? +x.n : 0, cs: false }; }) };
  if (v === 'map' && !x.mapping.entries.length) x.mapping.entries = x.correct.map(function (c) { return { key: c, val: +x.n, cs: false }; });
  if (v === 'area' && !x.area) x.area = { lb: '', ub: '', def: 0, entries: [{ shape: 'rect', coords: '0,0,100,100', val: 1 }] };
  return { map: 'Points per answer: each answer has its own row below. The total follows from the rows.', area: 'Points per area: each area has its own row below.', margin: 'A margin of ' + (x.tol ? x.tol.t : '') + ' around the correct answer; the edges count.', range: 'A range: every answer from the first to the last value counts.', match: 'Only the exact answer counts.' }[v];
}
/* "2 points" on a question with points per answer scales the rows (ADR 0029 §2) */
function setPoints(x, v) { v = +v; if (!(v > 0)) return { err: 'Points must be more than 0.' }; if (x.form === 'map' || x.form === 'area') { var m = x.form === 'map' ? x.mapping : x.area, old = maxOf(x); if (!old) return { err: 'Give a row points first.' }; m.entries.forEach(function (e) { e.val = +(e.val * v / old).toFixed(4); }); if (m.ub !== '') m.ub = v; return 'All rows were scaled: the best answer now gives ' + v + '.'; } x.n = v; }
function correctWords(x) { if (!x.correct.length) return 'not set yet'; return x.correct.map(function (c) { var ch = (x.choices || []).filter(function (z) { return z.id === c; })[0]; return ch ? ch.text : c; }).join(', '); }
/* the sentence of one question in the standard form: one i18n key per form, the fields are its placeholders */
var SENT = {
  'score.line.start': 'Start: SCORE is 0.',
  'score.line.match': '{question} gives {points} points when the answer is {form}: {correct}.',
  'score.line.margin': '{question} gives {points} points when the answer is {form} of {margin} {unit} around {correct}.',
  'score.line.range': '{question} gives {points} points when the answer is {form}, from {from} to {to}.',
  'score.line.map': '{question} is {form}, at most {points} together.',
  'score.line.area': '{question} is {form}, at most {points} together.',
  'score.line.none': '{question} has no correct answer yet, so it gives no points.',
  'score.line.lookup': '{outcome} is looked up from SCORE in its table: {table}.',
  'score.map.row': '{answer} gives {points} points {capitals}',
  'score.map.other': 'Any other answer gives {points} points. The total stays between {lowest} and {highest}.',
  'score.area.row': 'A click in the {shape} {coords} gives {points} points'
};
function fill(key, parts) { return SENT[key].replace(/\{(\w+)\}/g, function (m, n) { return parts[n] == null ? m : parts[n]; }); }
function qSentence(x) {
  var R = x.rid, P = { question: '<b>' + qName(x) + '</b> <span class="fix">' + esc(x.label) + '</span>', form: fS('s-form-' + R, x.form, forms(x), 'How ' + qName(x) + ' is scored', function (v) { return setForm(x, v); }), points: fN('s-pt-' + R, x.form === 'map' || x.form === 'area' ? maxOf(x) : x.n, 'Points for ' + qName(x), function (v) { return setPoints(x, v); }, ' min="0" step="0.5"'), correct: '<span class="fix">' + esc(correctWords(x)) + '</span>' };
  if (x.form === 'match' && !x.correct.length) return fill('score.line.none', P);
  if (x.form === 'margin') { P.margin = fN('s-tol-' + R, x.tol.t, 'Size of the margin', function (v) { if (!(+v >= 0)) return { err: 'The margin cannot be below 0.' }; x.tol.t = +v; }); P.unit = fS('s-mode-' + R, x.tol.mode, [['absolute', 'either way'], ['relative', 'percent either way']], 'Kind of margin', function (v) { x.tol.mode = v; }); }
  if (x.form === 'range') { P.from = fN('s-lo-' + R, x.range.lo, 'Range from', function (v) { x.range.lo = +v; if (x.range.hi < x.range.lo) { x.range.hi = x.range.lo; return 'The other end moved along.'; } }, ' step="any"'); P.to = fN('s-hi-' + R, x.range.hi, 'Range up to', function (v) { x.range.hi = +v; if (x.range.hi < x.range.lo) { x.range.lo = x.range.hi; return 'The other end moved along.'; } }, ' step="any"'); }
  return fill('score.line.' + x.form, P);
}
function subRows(x) {
  var R = x.rid, rows = [], m = x.form === 'map' ? x.mapping : x.form === 'area' ? x.area : null; if (!m) return rows;
  m.entries.forEach(function (e, i) {
    var id = 'm-' + R + '-' + i, ch = (x.choices || []).filter(function (z) { return z.id === e.key; })[0], pts = fN('s-mv-' + R + '-' + i, e.val, 'Points', function (v) { e.val = +v || 0; }, ' step="0.5"'), del = '<button class="kbtn sq quiet" type="button" id="s-md-' + R + '-' + i + '" data-delentry="' + R + ':' + i + '" aria-label="Remove this row">×</button>';
    var html = x.form === 'area' ? fill('score.area.row', { shape: fS('s-sh-' + R + '-' + i, e.shape, SHAPES.map(function (s) { return [s, s === 'default' ? 'whole picture' : s === 'rect' ? 'rectangle' : s === 'poly' ? 'polygon' : s]; }), 'Shape', function (v) { e.shape = v; }), coords: fT('s-co-' + R + '-' + i, e.coords, 'Coordinates', function (v) { v = v.replace(/\s/g, ''); if (!/^\d+(,\d+)+$/.test(v)) return { err: 'Whole numbers with commas, for example 10,10,200,120 (COORDS-01).' }; e.coords = v; }, 'mono'), points: pts }) + del
      : fill('score.map.row', { answer: x.choices ? '<span class="fix">' + esc(ch ? ch.text + ' (' + e.key + ')' : e.key) + '</span>' + (x.correct.indexOf(e.key) >= 0 ? ' <span class="ok-t">' + svg('i-check') + 'correct</span>' : '') : fT('s-mk-' + R + '-' + i, e.key, 'Answer', function (v) { if (!v.trim()) return { err: 'Type the answer this row is for.' }; e.key = v.trim(); }), points: pts, capitals: x.bt === 'string' ? '<label class="chkl"><input type="checkbox" id="s-cs-' + R + '-' + i + '" data-cs="' + R + ':' + i + '"' + (e.cs ? ' checked' : '') + '>capitals matter</label>' : '' }) + (x.choices ? '' : del);
    rows.push({ id: id, level: 2, sel: 'q-' + R, html: html, kind: 'entry' });
  });
  rows.push({ id: 'm-' + R + '-o', level: 2, sel: 'q-' + R, kind: 'entry', html: (x.form === 'map' ? fill('score.map.other', { points: fN('s-md-' + R, m.def, 'Points for any other answer', function (v) { m.def = +v || 0; }, ' step="0.5"'), lowest: fN('s-lb-' + R, m.lb, 'Lowest total', function (v) { m.lb = v === '' ? '' : +v; }, ' step="0.5" placeholder="–"'), highest: fN('s-ub-' + R, m.ub, 'Highest total', function (v) { m.ub = v === '' ? '' : +v; }, ' step="0.5" placeholder="–"') }) : 'A click anywhere else gives ' + fN('s-md-' + R, m.def, 'Points for a click anywhere else', function (v) { m.def = +v || 0; }, ' step="0.5"') + ' points. The first area in the list wins where areas overlap.') + (x.choices ? '' : ' <button class="kbtn" type="button" id="s-ma-' + R + '" data-addentry="' + R + '">' + svg('i-plus') + (x.form === 'area' ? 'Add an area' : 'Add an answer') + '</button>') });
  return rows;
}
function tableWords(d) { return d.table.entries.map(function (e) { return 'from ' + e.src + ' → ' + e.tgt; }).join(', ') + (d.table.def !== '' ? ', otherwise ' + d.table.def : ''); }
/* all rows of the sheet, in both layers: {id, level, sel, html, uid (for the example columns), kind} */
function sheetRows() {
  var rows = [], env = env0(), probs = ruleProblems();
  if (M.mode === 'standard') {
    rows.push({ id: 'row-z0', level: 1, sel: 'head', uid: 'z0', kind: 'set', html: fill('score.line.start', {}) });
    M.qs.forEach(function (x) { rows.push({ id: 'row-q-' + x.rid, level: 1, sel: 'q-' + x.rid, uid: 'qb-' + x.rid, setUid: 'qs-' + x.rid, kind: 'q', html: qSentence(x), fold: x.form === 'map' || x.form === 'area' ? 'q-' + x.rid : '' }); if (!S.fold['q-' + x.rid]) rows = rows.concat(subRows(x)); });
    M.decls.forEach(function (d) { if (d.kind === 'outcome' && d.fromScore && d.table && d.table.type === 'interpolation') rows.push({ id: 'row-l-' + d.id, level: 1, sel: 'd-' + d.id, uid: 'l-' + d.id, kind: 'set', html: fill('score.line.lookup', { outcome: '<b>' + esc(d.id) + '</b>', table: '<span class="fix">' + esc(tableWords(d)) + '</span>' }) }); });
    return rows;
  }
  var hidden = null;
  walkRules(M.rules, function (r, list, depth, cond) {
    var level = depth + 1, u = r.uid, html, own = probs.filter(function (p) { return p.uid === u; }), ex = own.filter(function (p) { return !p.field; }), fld = own.some(function (p) { return p.field; });
    if (hidden != null) { if (level > hidden) return; hidden = null; }
    if (r.t) html = '<span class="kw">' + { 'if': 'If', elif: 'Otherwise, if', 'else': 'Otherwise' }[r.t] + '</span> ' + (r.t === 'else' ? '' : tokens(r.e, u, [], { b: ['boolean'], c: ['single'], l: 'condition' }, env, ex, 0)) + '<span class="kw"> ' + (r.t === 'else' ? ':' : 'then:') + '</span>' + (r.rules.length ? '' : ' <span class="muted">(nothing happens yet)</span>');
    else if (r.k === 'set') html = '<span class="kw">Set</span> ' + fS('f-' + u, r.id, outOpts(), 'Outcome to set', function (v) { r.id = v; }).replace('class="sf"', 'class="sf' + (fld ? ' bad' : '') + '"') + ' <span class="kw">to</span> ' + tokens(r.e, u, [], (function () { var d = decl(r.id) || allDecls().filter(function (z) { return z.id === r.id; })[0]; return d ? { b: [d.bt], c: [d.card], l: 'value' } : { b: null, c: null, l: 'value' }; })(), env, ex, 0);
    else if (r.k === 'lookup') html = '<span class="kw">Look up</span> ' + fS('f-' + u, r.id, outOpts(true), 'Outcome with a table', function (v) { r.id = v; }).replace('class="sf"', 'class="sf' + (fld ? ' bad' : '') + '"') + ' <span class="kw">in its table, from</span> ' + tokens(r.e, u, [], { b: NUM.concat(['duration']), c: ['single'], l: 'number' }, env, ex, 0);
    else if (r.k === 'exit') html = '<span class="kw">Stop the scoring here.</span>';
    else if (r.k === 'frag') html = '<span class="kw">Group of rules</span> <span class="muted">(a fragment: can be kept as a file of its own)</span>';
    else if (r.k === 'include') html = '<span class="kw">Use the rules from the file</span> ' + fT('f-' + u, r.href, 'File with rules', function (v) { r.href = v.trim(); }, 'mono').replace('class="sf', 'class="sf' + (fld ? ' bad' : ''));
    else return;   /* a condition has no row of its own: its branches are the rows */
    var foldable = r.t || r.k === 'frag'; if (foldable && S.fold[u]) hidden = level;
    rows.push({ id: 'row-' + u, level: level, sel: 'r-' + u, uid: u, kind: r.t ? 'branch' : r.k, html: html, fold: foldable && r.rules.length ? u : '', draft: own.some(function (p) { return !p.warn; }), own: true });
  });
  return rows;
}
function exCell(row, res) {
  var t = res.trace[row.uid]; if (!row.uid || row.kind === 'entry') return '';
  if (draftCount()) return '<span class="muted">–</span>'; if (!t || !t.ran) return '<span class="muted" title="not reached">·</span><span class="sr">not reached</span>';
  if (row.kind === 'q') { var s = res.trace[row.setUid], yes = t.cond === true; return '<span class="' + (yes ? 'ok-t' : t.cond == null ? 'warn-t' : 'muted') + '">' + (yes ? 'yes' : t.cond == null ? 'no answer' : 'no') + '</span>' + (yes && s ? ' <b>+' + show(val('single', 'float', (s.value ? s.value.v : 0) - (s.before ? s.before.v : 0))) + '</b> → ' + show(s.value) : ''); }
  if (row.kind === 'branch') return '<span class="' + (t.cond === true || t.cond === 'else' ? 'ok-t' : t.cond == null ? 'warn-t' : 'muted') + '">' + esc(t.text) + '</span>';
  return esc(t.text || '');
}
function renderSheet() {
  var rows = sheetRows(), res = M.examples.map(runExample), cols = M.examples.length, h;
  S.rows = rows; if (!rows.some(function (r) { return r.id === S.row; })) S.row = rows[0] ? rows[0].id : null;
  h = '<div class="sgrid" role="treegrid" aria-label="Score sheet: the scoring rules from top to bottom, with what happens for each example student" style="--cols:' + cols + '">';
  h += '<div class="srow ghead" role="row"><span role="columnheader" class="c-n">#</span><span role="columnheader" class="c-w">What happens</span>' + M.examples.map(function (e, i) { return '<span role="columnheader" class="c-x" id="xh-' + i + '">' + esc(e.name) + '</span>'; }).join('') + '</div>';
  rows.forEach(function (r, i) {
    var sel = S.row === r.id;
    h += '<div class="srow' + (sel ? ' is-sel' : '') + (r.kind === 'entry' ? ' sub' : '') + (r.draft ? ' draft' : '') + '" role="row" id="' + r.id + '" data-row="' + r.id + '" aria-level="' + r.level + '"' + (r.fold ? ' aria-expanded="' + !S.fold[r.fold] + '"' : '') + ' tabindex="' + (sel ? 0 : -1) + '"><span role="gridcell" class="c-n">' + (r.kind === 'entry' ? '' : i + 1) + '</span><span role="gridcell" class="c-w" style="padding-left:' + ((r.level - 1) * 22 + 6) + 'px">' + (r.fold ? '<span class="tw fold" aria-hidden="true">' + (S.fold[r.fold] ? '▸' : '▾') + '</span>' : '') + '<span class="line" id="ln-' + r.id + '">' + (sel ? r.html : r.html.replace(/<(input|select|button class="kbtn)/g, '<$1 tabindex="-1"').replace(/<input tabindex="-1"/g, '<input tabindex="-1"')) + '</span>' + (r.draft ? ' <span class="flag">draft</span>' : '') + '</span>' + res.map(function (x) { return '<span role="gridcell" class="c-x">' + exCell(r, x) + '</span>'; }).join('') + '</div>';
  });
  /* the result: one row per outcome, the final values */
  allDecls().filter(function (d) { return d.kind === 'outcome'; }).forEach(function (d) { h += '<div class="srow total" role="row" id="tot-' + d.id + '" aria-level="1"><span role="gridcell" class="c-n"></span><span role="gridcell" class="c-w"><b>' + esc(d.id) + '</b> ' + (d.id === 'SCORE' ? 'the score of the item' + (M.mode === 'standard' ? (maxScore() == null ? ' (highest score unknown)' : ', at most ' + maxScore()) : '') : d.id === 'MAXSCORE' ? 'the highest score, ' + (d.auto ? 'kept right by the editor' : 'kept by you') : d.external ? 'scored ' + (d.external === 'human' ? 'by a person' : 'by another system') : d.interpretation || '') + '</span>' + res.map(function (x) { return '<span role="gridcell" class="c-x"><b>' + esc(d.external ? 'later' : show(x.vars[d.id])) + '</b></span>'; }).join('') + '</div>'; });
  h += '</div>';
  if (M.mode === 'own') h += '<p class="addbar"><button class="kbtn" type="button" id="add-rule" aria-haspopup="menu">' + svg('i-plus') + 'Add a rule</button> <span class="muted">Insert: a rule below the line you are on · Enter: into the line · ← →: from part to part · Enter on a part: choose · Delete: empty it · Shift+F10: more</span></p>';
  setHtml(sheet, h);
}
/* the head: which layer is active, and the way to the other one */
function renderHead() {
  var tpl = templateFor(), dc = draftCount(), rec = M.mode === 'own' ? recognize(M.rules) : null, h;
  if (M.mode === 'standard') h = '<div class="layer"><b>Standard scoring.</b> The editor writes the rules from the lines below and keeps the highest score right. <span class="muted" id="filed">In the file: ' + (tpl ? 'the standard template <code>' + tpl + '</code>' : stdRules().length > 1 ? 'the editor’s standard rules' : 'no rules yet') + '.</span></div><button class="btn" type="button" id="mode-btn">Write my own rules…</button>';
  else h = '<div class="layer"><b>Your own rules.</b> The editor does not change them. ' + (dc ? '<span class="warn-t" id="filed">' + svg('i-warn') + dc + (dc === 1 ? ' thing is' : ' things are') + ' still missing or wrong: the file keeps the last complete rules until they are filled in.</span>' : '<span class="muted" id="filed">In the file: these rules.</span>') + ' <span class="muted">' + (rec.ok ? 'They are still the standard form, so you can go back without losing anything.' : 'Going back to standard would lose them: ' + esc(rec.why) + '.') + '</span></div><button class="btn" type="button" id="mode-btn">' + (rec.ok ? 'Back to standard scoring' : 'Back to standard scoring…') + '</button>';
  setHtml($('#shead'), h);
  /* the example students: the score tester is part of the sheet */
  var x = '<table class="extab"><caption>Example students <span class="muted">· type an answer and see in the sheet what each line does with it</span></caption><thead><tr><th scope="col">Answer to</th>' + M.examples.map(function (e, i) { H['xn-' + i] = function (v) { e.name = v.trim() || e.name; }; return '<th scope="col"><input class="sf" id="xn-' + i + '" value="' + esc(e.name) + '" aria-label="Name of example ' + (i + 1) + '">' + (M.examples.length > 1 ? '<button class="kbtn sq quiet" type="button" id="xd-' + i + '" data-delex="' + i + '" aria-label="Remove ' + esc(e.name) + '">×</button>' : '') + '</th>'; }).join('') + '<th><button class="kbtn" type="button" id="add-ex">' + svg('i-plus') + 'Example</button></th></tr></thead><tbody>';
  M.qs.forEach(function (qq) { x += '<tr><th scope="row">' + qName(qq) + ' <span class="muted">' + esc(qq.label) + '</span></th>' + M.examples.map(function (e, i) { var id = 'xa-' + i + '-' + qq.rid, fn = function (v) { e.ans[qq.rid] = v; M.touchedEx = true; }, lab = qName(qq) + ', ' + e.name; return '<td>' + (qq.choices && qq.card === 'single' ? fS(id, e.ans[qq.rid] || '', [['', '(no answer)']].concat(qq.choices.map(function (c) { return [c.id, c.text]; })), lab, fn) : fT(id, e.ans[qq.rid] || '', lab, fn)) + '</td>'; }).join('') + '<td class="muted">' + (qq.bt === 'point' ? 'x y' : qq.card !== 'single' ? 'values with ;' : '') + '</td></tr>'; });
  setHtml($('#examples'), x + '</tbody></table>');
}
/* layer 2: every variable of the item */
function renderVars() {
  var kinds = [['response', 'Answers', 'One per question; made on the page.'], ['outcome', 'Outcomes', 'What the scoring produces.'], ['template', 'Template variables', 'Values that differ per student (step 6).'], ['context', 'Context variables', 'Filled in by the test system.']], h = '<table class="vartab" aria-label="Variables of this item"><thead><tr><th scope="col">Name</th><th scope="col">Holds</th><th scope="col">Starts as</th><th scope="col">Notes</th></tr></thead>';
  kinds.forEach(function (k) {
    var list = k[0] === 'response' ? M.qs.map(function (x) { return { id: x.rid, card: x.card, bt: x.bt, def: x.def || '', note: qName(x) + ' · correct: ' + correctWords(x) + (x.form === 'map' ? ' · points per answer' : x.form === 'area' ? ' · points per area' : ''), sel: 'q-' + x.rid }; }) : allDecls().filter(function (d) { return d.kind === k[0]; }).map(function (d) { return { id: d.id, card: d.card, bt: d.bt, def: d.def, sel: 'd-' + d.id, note: (d.auto ? 'kept by the editor' : '') + (d.table ? ' table with ' + d.table.entries.length + ' rows' : '') + (d.external ? ' scored ' + (d.external === 'human' ? 'by a person' : 'by another system') : '') + (d.view.length ? ' seen by ' + d.view.join(', ') : '') }; });
    h += '<tbody><tr class="vgroup"><th colspan="4" scope="colgroup">' + k[1] + ' <span class="muted">' + k[2] + '</span>' + (k[0] === 'response' ? '' : ' <button class="kbtn" type="button" id="add-' + k[0] + '" data-adddecl="' + k[0] + '">' + svg('i-plus') + 'Add</button>') + '</th></tr>';
    list.forEach(function (d) { h += '<tr id="vrow-' + d.id + '" class="' + (S.sel === d.sel ? 'is-sel' : '') + '"><th scope="row"><button class="vname" type="button" id="vb-' + d.id + '" data-sel="' + d.sel + '" aria-pressed="' + (S.sel === d.sel) + '"><code>' + esc(d.id) + '</code></button></th><td>' + typeWords({ c: d.card, b: d.bt }) + '</td><td>' + (d.def === '' || d.def == null ? (k[0] === 'outcome' && /integer|float/.test(d.bt) ? '0' : 'empty') : esc(d.def)) + '</td><td class="muted">' + esc(d.note) + '</td></tr>'; });
    if (k[0] === 'context') h += '<tr><th scope="row"><code>QTI_CONTEXT</code></th><td>record</td><td>filled in</td><td class="muted">built in: candidateIdentifier, testIdentifier, environmentIdentifier</td></tr>';
    h += '</tbody>';
  });
  setHtml($('#vars'), h + '</table>');
}
function render() {
  H = {}; M = D.docs[D.cur];
  setHtml($('#doctabs'), D.docs.map(function (d, i) { return '<span class="doctab" role="tab" id="dt-' + i + '" data-doc="' + i + '" aria-selected="' + (i === D.cur) + '" tabindex="' + (i === D.cur ? 0 : -1) + '">' + esc(d.name) + '</span>'; }).join(''));
  renderHead(); renderSheet(); renderVars(); renderProps(); renderProblems(); checkPaths();
  setHtml($('#pageview'), '<h2>' + esc(M.title) + '</h2>' + M.qs.map(function (x) { return '<div class="obj"><span class="otab" aria-hidden="true">' + { choice: 'Choice', text: 'Answer box', point: 'Click on a picture' }[x.type] + '</span><p class="prompt">' + esc(x.label) + '</p>' + (x.choices ? '<ul class="klist">' + x.choices.map(function (c) { return '<li>' + esc(c.text) + (x.correct.indexOf(c.id) >= 0 ? ' <span class="ok-t">correct</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="muted">Correct: ' + esc(correctWords(x)) + '</p>') + '<div class="ofoot"><span class="sum">' + (M.mode === 'standard' ? esc(x.form === 'match' ? x.n + ' point' + (x.n === 1 ? '' : 's') + ' if exactly right' : 'at most ' + maxOf(x) + ' points') : 'scored by your own rules') + '</span><button class="kbtn" type="button" id="door-' + x.rid + '" data-door="' + x.rid + '">' + svg('i-score') + 'Scoring…</button></div></div>'; }).join(''));
  if (S.view === 'xml') $('#altview').innerHTML = '<pre tabindex="0" role="region" aria-label="Item XML, read-only">' + esc(xmlItem()) + '</pre>';
}

/* ---------- changes ---------- */
function apply(fn, v, el) {
  snap(); var r = fn(v, el); if (r === false) return;
  if (r && r.err) { if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } tell(r.err); return; }
  if (M.mode === 'own' && !draftCount()) M.lastValid = clone(M.rules);
  S.dirty = false; render();
  /* a choice in a list does not move the focus: Tab goes on to what the choice added */
  if (r && r.focus && !(el && el.tagName === 'SELECT')) { var f = byId(r.focus); if (f) f.focus(); }
  setTimeout(function () { if (!document.activeElement || document.activeElement === document.body) { var g = byId(S.row); if (g) g.focus(); } }, 0);
  var msg = typeof r === 'string' ? r : (r && r.say) || ''; if (msg) tell(msg);
}
function selectRow(id, focus) { var r = (S.rows || []).filter(function (x) { return x.id === id; })[0]; if (!r) return; S.row = id; S.sel = r.sel; if (!S.tok || S.tok.indexOf('t-' + r.uid + '-') !== 0) S.tok = null; render(); if (focus) byId(id).focus(); }
function findRule(u) { var hit = null; walkRules(M.rules, function (r, list, depth, cond) { if (r.uid === u) hit = { r: r, list: list, i: list.indexOf(r), cond: cond }; }); return hit; }
function newRule(kind) { var r = { set: { k: 'set', id: 'SCORE', e: null }, lookup: { k: 'lookup', id: '', e: vVar('SCORE') }, cond: { k: 'cond', branches: [{ t: 'if', uid: uid('b'), e: null, rules: [] }] }, exit: { k: 'exit' }, frag: { k: 'frag', rules: [] }, include: { k: 'include', href: '' } }[kind]; r.uid = uid('r'); return r; }
/* add a rule after the current line; on an "If" line (or a group) it goes inside it */
function addRule(kind, top) {
  apply(function () {
    var cur = !top && S.row && S.row.indexOf('row-') === 0 ? findRule(S.row.slice(4)) : null, r = newRule(kind), focus;
    if (cur && (cur.r.t || cur.r.k === 'frag')) { cur.r.rules.push(r); delete S.fold[cur.r.uid]; }
    else if (cur) cur.list.splice(cur.i + 1, 0, r); else M.rules.push(r);
    var u = kind === 'cond' ? r.branches[0].uid : r.uid; S.row = 'row-' + u; S.sel = 'r-' + u; S.tok = kind === 'cond' || kind === 'set' ? tokId(u, []) : null; focus = kind === 'include' ? 'f-' + u : S.tok || 'row-' + u;
    return { say: { cond: 'An “If” line is added. Choose its condition.', set: 'A “Set” line is added. Choose the value.', lookup: 'A “Look up” line is added. Choose the outcome with the table.', exit: 'Scoring stops at this line.', frag: 'A group is added. Add rules inside it.', include: 'Type the file with the rules.' }[kind], focus: focus };
  });
}
function findRuleOwner(c) { var hit = null; (function look(list) { list.forEach(function (r, i) { if (r === c) hit = { list: list, i: i }; if (r.k === 'cond') r.branches.forEach(function (b) { look(b.rules); }); if (r.k === 'frag') look(r.rules); }); })(M.rules); return hit; }
function addBranch(t) { apply(function () { var cur = findRule(S.row.slice(4)), c = cur.cond; if (!c) return { err: 'Go to an “If” line first.' }; if (t === 'else' && c.branches.some(function (b) { return b.t === 'else'; })) return { err: 'There is already an “Otherwise”.' }; var b = { t: t, uid: uid('b'), rules: [] }; if (t === 'elif') { b.e = null; var e = c.branches.findIndex(function (z) { return z.t === 'else'; }); c.branches.splice(e < 0 ? c.branches.length : e, 0, b); } else c.branches.push(b); S.row = 'row-' + b.uid; S.sel = 'r-' + b.uid; S.tok = t === 'elif' ? tokId(b.uid, []) : null; return { say: t === 'else' ? '“Otherwise” added. Add what happens then.' : '“Otherwise, if” added. Choose its condition.', focus: S.tok || S.row }; }); }
function delRule() { apply(function () { var cur = findRule(S.row.slice(4)); if (!cur) return false; var i = S.rows.findIndex(function (r) { return r.id === S.row; }); if (cur.r.t) { if (cur.r.t === 'if') { var o = findRuleOwner(cur.cond); o.list.splice(o.i, 1); } else cur.cond.branches.splice(cur.cond.branches.indexOf(cur.r), 1); } else cur.list.splice(cur.i, 1); var nx = S.rows[i - 1] || S.rows[i + 1]; S.row = nx ? nx.id : null; S.tok = null; return { say: 'Line deleted' + (cur.r.t === 'if' ? ', with everything under it' : '') + '. Ctrl+Z puts it back.', focus: S.row }; }); }
function moveRule(d) { apply(function () { var cur = findRule(S.row.slice(4)); if (!cur) return false; var list = cur.list, i = cur.i; if (cur.r.t) { if (cur.r.t !== 'if') return { err: 'Only whole rules move; an “Otherwise” stays with its “If”.' }; var o = findRuleOwner(cur.cond); list = o.list; i = o.i; } var j = i + d; if (j < 0 || j >= list.length) return { err: d < 0 ? 'Already the first line here.' : 'Already the last line here.' }; var r = list.splice(i, 1)[0]; list.splice(j, 0, r); return { say: 'Moved ' + (d < 0 ? 'up' : 'down') + '. The order matters: lines run from top to bottom.', focus: S.row }; }); }
/* tokens */
function tokInfo(el) { var u = el.dataset.tok, hit = findRule(u), path = el.dataset.path === '' ? [] : el.dataset.path.split('.').map(Number); return { u: u, rule: hit.r, path: path, node: nodeAt(hit.r.e, path), parent: path.length ? nodeAt(hit.r.e, path.slice(0, -1)) : null, slot: path.length ? slotOf(nodeAt(hit.r.e, path.slice(0, -1)), path[path.length - 1]) : hit.r.t ? { b: ['boolean'], c: ['single'], l: 'condition' } : hit.r.k === 'lookup' ? { b: NUM, c: ['single'], l: 'number' } : (function () { var d = allDecls().filter(function (z) { return z.id === hit.r.id; })[0]; return d ? { b: [d.bt], c: [d.card], l: 'value' } : { b: null, c: null, l: 'value' }; })() }; }
function setNode(info, node) { if (info.parent) info.parent.ops[info.path[info.path.length - 1]] = node; else info.rule.e = node; }
function clearTok(el) { var t = tokInfo(el); apply(function () { if (!t.node && t.parent && variadic(t.parent) && t.parent.ops.length > CAT[t.parent.q].ops.min && t.parent.ops.length > 1) { t.parent.ops.splice(t.path[t.path.length - 1], 1); S.tok = tokId(t.u, t.path.slice(0, -1)); return { say: 'Part removed.', focus: S.tok }; } if (!t.node) return { err: 'This part is already empty.' }; setNode(t, null); return { say: 'Emptied. The rule is a draft until this part is filled in.', focus: S.tok }; }); }
function addOperand(el) { var t = tokInfo(el), n = t.node && variadic(t.node) ? t.node : t.parent && variadic(t.parent) ? t.parent : null; if (!n) { tell('Parts can only be added to a list such as “all of”, “+” or “the highest of”.'); return; } apply(function () { n.ops.push(null); var p = (n === t.node ? t.path : t.path.slice(0, -1)).concat(n.ops.length - 1); S.tok = tokId(t.u, p); return { say: 'A part is added. Choose what goes there.', focus: S.tok }; }); }
function moveTok(el, d) { var all = $$('.tok', el.closest('.srow')), i = all.indexOf(el) + d; if (i < 0 || i >= all.length) return; S.tok = all[i].id; all.forEach(function (b, k) { b.tabIndex = k === i ? 0 : -1; b.classList.toggle('cur', k === i); }); all[i].focus(); renderProps(); }

/* ---------- the picker: search by plain name or QTI name; what does not fit says why ---------- */
function macros(slot) {
  var out = [], ok = function (t) { return fits(slot, t); };
  M.qs.forEach(function (x) { if (ok(BOOL) && x.correct.length) out.push({ label: qName(x) + ' is correct', hint: /float/.test(x.bt) ? 'equal, exactly' : 'the same as its correct answer', make: function () { return x.form === 'margin' ? X('qti-equal', { 'tolerance-mode': x.tol.mode, tolerance: String(x.tol.t) }, [vCorrect(x.rid), vVar(x.rid)]) : X('qti-match', {}, [vVar(x.rid), vCorrect(x.rid)]); } });
    if (ok({ c: x.card, b: x.bt })) out.push({ label: 'the answer to ' + qName(x).toLowerCase() + ' (' + x.rid + ')', hint: 'qti-variable', make: function () { return vVar(x.rid); } });
    if (ok(FLOAT) && x.mapping) out.push({ label: 'the points per answer for ' + qName(x).toLowerCase(), hint: 'qti-map-response', make: function () { return X('qti-map-response', { identifier: x.rid }); } }); });
  allDecls().forEach(function (d) { if (ok({ c: d.card, b: d.bt })) out.push({ label: d.id, hint: d.kind + ' · qti-variable', make: function () { return vVar(d.id); } }); });
  return out;
}
function literal(text, slot) { var out = [], t = text.trim(); if (!t) return out; var add = function (bt, label) { if (fits(slot, { c: 'single', b: bt })) out.push({ label: label, hint: 'a fixed value · qti-base-value', make: function () { return vBase(bt, bt === 'float' ? t.replace(',', '.') : t); } }); };
  if (/^-?\d+$/.test(t)) { add('integer', 'the whole number ' + t); add('float', 'the number ' + t); } else if (/^-?\d+[.,]\d+$/.test(t)) add('float', 'the number ' + t); if (/^(true|false)$/.test(t)) add('boolean', t === 'true' ? 'yes (true)' : 'no (false)'); add('string', 'the text “' + t + '”'); if (/^[A-Za-z_][\w.-]*$/.test(t)) add('identifier', 'the name ' + t); return out; }
function openPicker(el, wrap) {
  var t = tokInfo(el), env = env0(), box = document.createElement('div'); closePicker(); box.id = 'picker'; box.className = 'picker'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', wrap ? 'Put this part inside' : 'Choose what goes here');
  box.innerHTML = '<div class="pk-h">' + (wrap ? 'Put “' + esc(say(t.node, env)) + '” inside…' : 'Needed here: <b>' + esc(slotWords(t.slot)) + '</b>') + '</div><input class="inp" id="pk-in" role="combobox" aria-expanded="true" aria-controls="pk-list" aria-autocomplete="list" aria-label="Search by name, QTI name, or type a value" placeholder="Search, or type a value" autocomplete="off" spellcheck="false"><ul id="pk-list" role="listbox" aria-label="Choices"></ul><div class="pk-f" id="pk-info" aria-live="polite"></div>';
  win.appendChild(box); var r = el.getBoundingClientRect(), wr = win.getBoundingClientRect(); box.style.left = Math.max(4, Math.min(r.left - wr.left, wr.width - 440)) + 'px'; box.style.top = Math.min(r.bottom - wr.top + 4, wr.height - 380) + 'px';
  var input = $('#pk-in', box), list = $('#pk-list', box), items = [], cur = 0;
  function fill() {
    var s = input.value.trim().toLowerCase(); items = [];
    /* a typed number or yes/no comes first; a typed word is first looked up in the item, and only then offered as a text */
    if (!wrap) { var lit = literal(input.value, t.slot), isNum = function (m) { return /^(the whole number|the number|yes|no) /.test(m.label + ' '); }; lit.filter(isNum).forEach(function (m) { items.push(Object.assign({ grp: 'Fixed value' }, m)); }); macros(t.slot).forEach(function (m) { if (!s || m.label.toLowerCase().indexOf(s) >= 0 || m.hint.indexOf(s) >= 0) items.push(Object.assign({ grp: 'From this item' }, m)); }); lit.filter(function (m) { return !isNum(m); }).forEach(function (m) { items.push(Object.assign({ grp: 'Fixed value', late: 1 }, m)); }); }
    CATALOG.forEach(function (e) {
      if (s && e.n.toLowerCase().indexOf(s) < 0 && e.q.indexOf(s) < 0 && GROUPS[e.g].toLowerCase().indexOf(s) < 0) return; if (wrap && !e.ops.length && Array.isArray(e.ops)) return;
      var res = typeof e.res === 'function' ? null : e.res, off = e.g === 'F' ? 'only in the scoring of a test (step 8)' : e.g === 'G' ? 'can only be kept, not made' : res && !fits(t.slot, res) ? 'gives a ' + typeWords(res) : '';
      if (!off && typeof e.res === 'function' && t.slot.b && /^[BC]$/.test(e.g) === false) { var probe = newExpr(e.q), pt = typeOf(probe, env); if (pt && !fits(t.slot, pt)) off = 'gives a ' + typeWords(pt); if (!pt && e.g === 'D' && t.slot.b.every(function (b) { return NUM.indexOf(b) < 0; })) off = 'gives a number'; }
      if (wrap && !off) { var first = Array.isArray(e.ops) ? e.ops[0] : e.ops.slot, tt = typeOf(t.node, env); if (tt && !fits(first, tt)) off = 'cannot hold a ' + typeWords(tt); }
      items.push({ grp: GROUPS[e.g], label: e.n, hint: e.q, off: off, nul: e.nul, make: function () { var n = newExpr(e.q); if (e.q === 'qti-base-value' && t.slot.b) { var bt = t.slot.b.indexOf('float') >= 0 ? 'float' : t.slot.b[0]; n.at = { 'base-type': bt, value: bt === 'boolean' ? 'true' : /integer|float/.test(bt) ? '0' : '' }; } if (wrap) n.ops[0] = t.node; else if (t.node && t.node.ops.length) t.node.ops.forEach(function (o, i) { if (i < n.ops.length || variadic(n)) n.ops[i] = o; }); return n; } });
    });
    var late = items.filter(function (it) { return it.late; }); items = items.filter(function (it) { return !it.late; }); items.sort(function (a, b) { return (a.off ? 1 : 0) - (b.off ? 1 : 0); }); var k = items.findIndex(function (it) { return it.off; }); items.splice.apply(items, [k < 0 ? items.length : k, 0].concat(late)); cur = 0; draw();
  }
  function draw() { var g = ''; list.innerHTML = items.map(function (it, i) { var head = it.grp !== g && !it.off ? '<li class="pk-g" role="presentation">' + (g = it.grp) + '</li>' : ''; return head + '<li role="option" id="pk-' + i + '" data-i="' + i + '" aria-selected="' + (i === cur) + '"' + (it.off ? ' aria-disabled="true"' : '') + '><span>' + esc(it.label) + '</span><small>' + esc(it.off ? it.off + ' · ' + it.hint : it.hint) + '</small></li>'; }).join('') || '<li class="pk-g" role="presentation">Nothing found. Search on a plain word (“sum”, “empty”) or a QTI name (“qti-match”).</li>'; input.setAttribute('aria-activedescendant', items.length ? 'pk-' + cur : ''); var c = byId('pk-' + cur); if (c) c.scrollIntoView({ block: 'nearest' }); $('#pk-info').textContent = items[cur] ? (items[cur].off ? 'Does not fit here: ' + items[cur].off + '.' : items[cur].nul || '') : ''; }
  function choose(i) { var it = items[i]; if (!it) return; if (it.off) { tell(it.label + ' does not fit here: ' + it.off + '.'); return; } closePicker(); apply(function () { var n = it.make(); setNode(t, n); var first = n.ops.indexOf(null); S.tok = first >= 0 ? tokId(t.u, t.path.concat(first)) : tokId(t.u, t.path); var bad = checkExpr(nodeAt(findRule(t.u).r.e, []), null, env0()).filter(function (p) { return !p.warn && !p.draft; }); return { say: cap(say(n, env0())) + '.' + (first >= 0 ? ' Now choose the ' + slotOf(n, first).l + '.' : '') + (bad.length ? ' ' + bad[0].text : ''), focus: S.tok }; }); }
  input.addEventListener('input', fill);
  input.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'ArrowDown') { e.preventDefault(); cur = Math.min(cur + 1, items.length - 1); draw(); } else if (e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(cur - 1, 0); draw(); } else if (e.key === 'Enter') { e.preventDefault(); choose(cur); } else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closePicker(); el.focus(); } });
  list.addEventListener('mousedown', function (e) { var li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); choose(+li.dataset.i); } });
  fill(); input.focus(); setTimeout(function () { document.addEventListener('pointerdown', pickOut, true); }, 0);
}
function pickOut(e) { var p = byId('picker'); if (p && !p.contains(e.target)) closePicker(); }
function closePicker() { var p = byId('picker'); if (p) p.remove(); document.removeEventListener('pointerdown', pickOut, true); }

/* ---------- menus and dialogs ---------- */
function closeMenu() { var m = byId('menu'); if (m) m.remove(); document.removeEventListener('pointerdown', menuOut, true); }
function menuOut(e) { var m = byId('menu'); if (m && !m.contains(e.target)) closeMenu(); }
function menu(anchor, list, label) {
  closeMenu(); var ul = document.createElement('ul'); ul.className = 'rowmenu'; ul.id = 'menu'; ul.setAttribute('role', 'menu'); ul.setAttribute('aria-label', label);
  ul.innerHTML = list.map(function (it, i) { return it.sep ? '<li class="sep" role="separator"></li>' : '<li role="menuitem" tabindex="-1" data-i="' + i + '"' + (it.off ? ' aria-disabled="true"' : '') + '><span>' + it.label + (it.off ? ' <span class="muted">· ' + it.off + '</span>' : '') + '</span><span class="sc">' + (it.sc || '') + '</span></li>'; }).join('');
  win.appendChild(ul); var r = anchor.getBoundingClientRect(), wr = win.getBoundingClientRect(); ul.style.left = Math.max(4, Math.min(r.left - wr.left, wr.width - ul.offsetWidth - 4)) + 'px'; ul.style.top = Math.max(4, Math.min(r.bottom - wr.top + 2, wr.height - ul.offsetHeight - 4)) + 'px';
  var its = $$('[data-i]', ul), run = function (li) { var it = list[+li.dataset.i]; if (it.off) { tell(it.label + ': ' + it.off + '.'); return; } closeMenu(); if (document.contains(anchor)) anchor.focus(); it.fn(); };
  ul.addEventListener('click', function (e) { var li = e.target.closest('[data-i]'); if (li) run(li); });
  ul.addEventListener('keydown', function (e) { var i = its.indexOf(document.activeElement), k = e.key; e.stopPropagation(); if (k === 'ArrowDown') { e.preventDefault(); its[(i + 1) % its.length].focus(); } else if (k === 'ArrowUp') { e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); } else if (k === 'Home') { e.preventDefault(); its[0].focus(); } else if (k === 'End') { e.preventDefault(); its[its.length - 1].focus(); } else if (k === 'Enter' || k === ' ') { e.preventDefault(); run(its[i]); } else if (k === 'Escape' || k === 'Tab') { e.preventDefault(); closeMenu(); if (document.contains(anchor)) anchor.focus(); } });
  its[0].focus(); setTimeout(function () { document.addEventListener('pointerdown', menuOut, true); }, 0);
}
function ruleMenu(anchor, top) { var mk = function (k) { return function () { addRule(k, top); }; }; menu(anchor, [{ label: 'If … then', fn: mk('cond') }, { label: 'Set an outcome', fn: mk('set') }, { label: 'Look up an outcome in its table', fn: mk('lookup') }, { label: 'Stop the scoring here', fn: mk('exit') }, { sep: 1 }, { label: 'Group of rules (fragment)', fn: mk('frag') }, { label: 'Rules from another file (include)', fn: mk('include') }], top ? 'Kind of rule to add at the end' : 'Kind of rule to add here'); }
function rowMenu(anchor) {
  var cur = M.mode === 'own' && S.row && findRule(S.row.slice(4)); if (!cur) { tell('In standard scoring the lines follow the questions. Choose “Write my own rules” to add, move or delete lines.'); return; }
  var inIf = !!cur.r.t;
  menu(anchor, [{ label: 'Add a rule below…', sc: 'Insert', fn: function () { ruleMenu(byId(S.row)); } }, { label: 'Add “Otherwise, if”', off: inIf || cur.cond ? '' : 'only on an “If”', fn: function () { addBranch('elif'); } }, { label: 'Add “Otherwise”', off: inIf || cur.cond ? '' : 'only on an “If”', fn: function () { addBranch('else'); } }, { sep: 1 }, { label: 'Move up', sc: 'Alt+Shift+↑', fn: function () { moveRule(-1); } }, { label: 'Move down', sc: 'Alt+Shift+↓', fn: function () { moveRule(1); } }, { label: 'Delete', sc: 'Del', fn: delRule }], 'Actions for this line');
}
function tokMenu(el) { var t = tokInfo(el); menu(el, [{ label: t.node ? 'Replace…' : 'Choose…', sc: 'Enter', fn: function () { openPicker(el); } }, { label: 'Put inside… (for example “not …”, “… + …”)', sc: 'Shift+Enter', off: t.node ? '' : 'empty', fn: function () { openPicker(el, true); } }, { label: 'Add another part', sc: '+', off: (t.node && variadic(t.node)) || (t.parent && variadic(t.parent)) ? '' : 'not a list', fn: function () { addOperand(el); } }, { label: 'Take out of its brackets (keep only this part)', off: t.parent ? '' : 'not inside anything', fn: function () { apply(function () { var up = { u: t.u, rule: t.rule, path: t.path.slice(0, -1) }; up.parent = up.path.length ? nodeAt(t.rule.e, up.path.slice(0, -1)) : null; setNode(up, t.node); S.tok = tokId(t.u, up.path); return { say: 'Only this part is kept.', focus: S.tok }; }); } }, { label: 'Empty', sc: 'Del', fn: function () { clearTok(el); } }], 'Actions for this part'); }
var scrim = $('#scrim');
function dialog(title, body, okLabel, onOk) {
  var back = document.activeElement; scrim.innerHTML = '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">' + title + '</div><div class="db">' + body + '</div><div class="df"><button class="btn primary" type="button" id="dlg-ok">' + okLabel + '</button><button class="btn" type="button" id="dlg-cancel">Cancel</button></div></div>'; scrim.hidden = false;
  function close(ok) { scrim.hidden = true; scrim.innerHTML = ''; if (ok) onOk(); else if (back && document.contains(back)) back.focus(); }
  $('#dlg-ok').onclick = function () { close(true); }; $('#dlg-cancel').onclick = function () { close(false); };
  scrim.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(false); } if (e.key === 'Tab') { e.preventDefault(); (document.activeElement.id === 'dlg-ok' ? $('#dlg-cancel') : $('#dlg-ok')).focus(); } };
  $('#dlg-ok').focus();
}
/* between the layers: nothing is lost without the author saying so */
function switchMode() {
  if (M.mode === 'standard') { var tpl = templateFor(); apply(function () { M.rules = clone(stdRules()); walkRules(M.rules, function (r) { r.uid = uid(r.t ? 'b' : 'r'); delete r.src; }); M.decls = clone(autoDecls()).map(function (d) { delete d.auto; return d; }).concat(M.decls); M.mode = 'own'; M.lastValid = clone(M.rules); S.row = null; S.fold = {}; return { say: 'These are now your own rules: the same ' + (M.rules.length) + ' lines' + (tpl ? ', written out from the template ' + tpl : '') + ', and they score exactly as before. From here the editor no longer changes them, and SCORE and MAXSCORE are yours.', focus: 'mode-btn' }; }); return; }
  var rec = recognize(M.rules), back = function () { apply(function () { if (rec.ok) Object.keys(rec.set).forEach(function (R) { if (q(R)) Object.assign(q(R), rec.set[R]); }); M.qs.forEach(function (x) { if (rec.ok && !rec.set[x.rid] && x.form !== 'map' && x.form !== 'area') { x.form = 'match'; } }); M.decls.forEach(function (d) { if (d.kind === 'outcome' && d.table) d.fromScore = rec.ok ? !!rec.set['l:' + d.id] : d.fromScore; }); var os = M.decls.filter(function (d) { return d.id === 'SCORE'; })[0]; M.decls = M.decls.filter(function (d) { return !/^(SCORE|MAXSCORE)$/.test(d.id); }); M.mode = 'standard'; if (os) ['view', 'interpretation', 'longInterpretation', 'mastery', 'normalMin'].forEach(function (k) { autoDecls()[0][k] = os[k]; }); M.rules = []; S.row = null; S.tok = null; return { say: 'Back to standard scoring' + (rec.ok ? ': nothing was lost; points and margins were taken from your rules.' : '. Your own rules are gone; Ctrl+Z brings them back.'), focus: 'mode-btn' }; }); };
  if (rec.ok) back(); else dialog('Back to standard scoring', '<p style="margin:0">Your rules are not the standard form (' + esc(rec.why) + '). <b>Going back throws them away</b> and scores each question from its own line again.</p><p style="margin:0">Ctrl+Z brings them back.</p>', 'Throw my rules away', back);
}

/* ---------- properties ---------- */
function fld(id, label, control, qn, help) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + control + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function row2(label, html, qn, help) { return '<div class="field top"><span>' + label + '</span><div>' + html + '</div>' + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function pI(id, v, fn, extra) { H[id] = fn; return '<input class="inp" id="' + id + '" value="' + esc(v) + '"' + (extra || '') + ' autocomplete="off" spellcheck="false">'; }
function pS(id, v, opts, fn) { H[id] = fn; return '<select class="sel" id="' + id + '">' + opts.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(v) === String(p[0]) ? ' selected' : '') + (p[2] ? ' disabled' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'; }
function pC(id, on, label, fn) { H[id] = fn; return '<label class="chkl"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '>' + label + '</label>'; }
function sec(title, body) { return '<div class="sub">' + title + '</div>' + body; }
var CARDS = [['single', 'one value'], ['multiple', 'several values'], ['ordered', 'several values in order'], ['record', 'a record (named fields)']], BTW = BASETYPES.map(function (b) { return [b, typeWords({ c: 'single', b: b }) + ' (' + b + ')']; });
function declFields(d) {
  var p = 'p-' + d.id + '-', lock = d.auto, isOut = d.kind === 'outcome', h = '';
  h += fld(p + 'id', 'Name', pI(p + 'id', d.id, function (v) { v = v.trim(); if (!/^[A-Za-z_][\w.-]*$/.test(v)) return { err: 'Start with a letter; letters, digits, _ . - only.' }; if (RESERVED.indexOf(v) >= 0) return { err: v + ' is a name QTI keeps for itself.' }; if (v !== d.id && (q(v) || allDecls().some(function (z) { return z.id === v; }))) return { err: 'There is already a variable called ' + v + ' (DECL-01).' }; var old = d.id; d.id = v; if (M.mode === 'own') M.rules = JSON.parse(JSON.stringify(M.rules).split('"' + old + '"').join('"' + v + '"')); S.sel = 'd-' + v; return 'Renamed. The rules follow.'; }, lock ? ' disabled' : ''), 'identifier');
  h += fld(p + 'card', 'Holds', pS(p + 'card', d.card, CARDS, function (v) { d.card = v; }), 'cardinality') + (d.card === 'record' ? '' : fld(p + 'bt', 'Kind of value', pS(p + 'bt', d.bt, BTW, function (v) { d.bt = v; }), 'base-type'));
  h += fld(p + 'def', 'Starts as', pI(p + 'def', d.def, function (v) { d.def = v.trim(); }, lock ? ' disabled' : ' placeholder="' + (isOut && /integer|float/.test(d.bt) ? '0' : 'empty') + '"'), 'qti-default-value', d.card === 'record' ? 'One field per line in Fields below.' : d.card !== 'single' ? 'Several values: separate them with ;' : isOut ? 'Outcomes go back to this value before every scoring (not in an adaptive item).' : '') + fld(p + 'di', 'Meaning of that value', pI(p + 'di', d.defInterp, function (v) { d.defInterp = v; }), 'qti-default-value interpretation');
  if (d.card === 'record') h += row2('Fields', '<table class="ctab"><thead><tr><th scope="col">Field</th><th scope="col">Kind</th><th scope="col">Value</th></tr></thead><tbody>' + d.fields.map(function (f, i) { return '<tr><td>' + pI(p + 'ff' + i, f.id, function (v) { f.id = v.trim(); }, ' aria-label="Name of field ' + (i + 1) + '"') + '</td><td>' + pS(p + 'fb' + i, f.bt, BTW, function (v) { f.bt = v; }).replace('<select', '<select aria-label="Kind of field ' + (i + 1) + '"') + '</td><td>' + pI(p + 'fv' + i, f.v, function (v) { f.v = v; }, ' aria-label="Value of field ' + (i + 1) + '"') + '</td></tr>'; }).join('') + '</tbody></table><button class="btn" type="button" id="' + p + 'fa">Add a field</button>', 'qti-value field-identifier base-type (VAL-01)');
  H[p + 'fa'] = function () { d.fields.push({ id: 'field' + (d.fields.length + 1), bt: 'string', v: '' }); return { focus: p + 'ff' + (d.fields.length - 1) }; };
  if (isOut) {
    h += sec('Meaning and range', fld(p + 'in', 'What it means', pI(p + 'in', d.interpretation, function (v) { d.interpretation = v; }), 'interpretation', 'For people who read the results, for example “grade A–C”.') + fld(p + 'li', 'Longer explanation (web address)', pI(p + 'li', d.longInterpretation, function (v) { d.longInterpretation = v.trim(); }), 'long-interpretation') +
      row2('Runs', '<div class="range"><label>from ' + pI(p + 'nmin', d.normalMin, function (v) { d.normalMin = v.trim(); }, ' class="inp num" placeholder="0" inputmode="decimal"').replace('class="inp" ', '') + '</label><label>to ' + pI(p + 'nmax', d.normalMax, function (v) { if (+v < 0) return { err: 'The highest value cannot be below 0.' }; d.normalMax = v.trim(); }, lock ? ' class="inp num" disabled' : ' class="inp num" inputmode="decimal"').replace('class="inp" ', '') + '</label></div>', 'normal-minimum · normal-maximum', lock ? 'The highest value follows from the lines of the sheet.' : '') + fld(p + 'ma', 'Pass mark', pI(p + 'ma', d.mastery, function (v) { d.mastery = v.trim(); }, ' inputmode="decimal"'), 'mastery-value (OUTCOME-01)'));
    h += row2('Who sees it in reports', ['author', 'candidate', 'proctor', 'scorer', 'testConstructor', 'tutor'].map(function (v) { return pC(p + 'v-' + v, d.view.indexOf(v) >= 0, v === 'testConstructor' ? 'test constructor' : v, function (on) { d.view = d.view.filter(function (z) { return z !== v; }); if (on) d.view.push(v); }); }).join('<br>'), 'view', 'Nothing ticked = everyone. Values you only use on the way to the score: author.');
    h += sec('Where the value comes from', fld(p + 'ex', 'Scored', pS(p + 'ex', d.external, [['', 'by the rules of this item'], ['human', 'by a person'], ['externalMachine', 'by another system']], function (v) { d.external = v; }), 'external-scored', 'Never on an outcome that a rule sets.') + fld(p + 'vr', 'Belongs to (free)', pI(p + 'vr', d.varRef, function (v) { d.varRef = v.trim(); }), 'variable-identifier-ref', 'The spec does not say what this points to; kept as typed (ADR 0014).'));
    var tb = d.table;
    h += sec('Table: turn a number into this outcome', fld(p + 'tt', 'Table', pS(p + 'tt', tb ? tb.type : '', [['', 'none'], ['interpolation', 'from a number upwards (interpolation table)'], ['match', 'exact whole number (match table)', !tb || tb.type !== 'match']], function (v) { d.table = v ? { type: v, def: '', entries: [{ src: '0', incl: true, tgt: '' }] } : null; if (!v) d.fromScore = false; return v ? { say: 'Table added. Rows are tried from top to bottom: the first that fits wins.', focus: p + 'ts0' } : 'Table removed.'; }), 'qti-interpolation-table · qti-match-table', 'A match table cannot be written validly (ADR 0014): one from an opened file is kept, not made.'));
    if (tb) { var ro = tb.type === 'match';
      h += row2('Rows', '<table class="ctab"><thead><tr><th scope="col">' + (ro ? 'Exactly' : 'From') + '</th><th scope="col">becomes</th>' + (ro ? '' : '<th scope="col">edge</th>') + '<td></td></tr></thead><tbody>' + tb.entries.map(function (e, i) { H[p + 'tx' + i] = function () { tb.entries.splice(i, 1); return { focus: p + 'ta' }; }; H[p + 'tu' + i] = function () { if (!i) return { err: 'Already the first row.' }; tb.entries.splice(i - 1, 0, tb.entries.splice(i, 1)[0]); return { say: 'Moved up. The first row that fits wins.', focus: p + 'tu' + (i - 1) }; };
        return '<tr><td>' + pI(p + 'ts' + i, e.src, function (v) { if (isNaN(+v) || v.trim() === '') return { err: 'A number.' }; e.src = v.trim(); }, ' class="inp num" aria-label="Row ' + (i + 1) + ': from"' + (ro ? ' disabled' : '')).replace('class="inp" ', '') + '</td><td>' + pI(p + 'tg' + i, e.tgt, function (v) { e.tgt = v.trim(); }, ' aria-label="Row ' + (i + 1) + ': becomes"' + (ro ? ' disabled' : '')) + '</td>' + (ro ? '' : '<td>' + pC(p + 'tb' + i, e.incl !== false, '<span class="sr">row ' + (i + 1) + ': the value itself </span>counts', function (on) { e.incl = on; }) + '</td>') + '<td>' + (ro ? '' : '<button class="btn sq" type="button" id="' + p + 'tu' + i + '" aria-label="Move row ' + (i + 1) + ' up">↑</button><button class="btn sq" type="button" id="' + p + 'tx' + i + '" aria-label="Remove row ' + (i + 1) + '">−</button>') + '</td></tr>'; }).join('') + '</tbody></table>' + (ro ? '' : '<button class="btn" type="button" id="' + p + 'ta">Add a row</button>'), ro ? 'qti-match-table-entry' : 'qti-interpolation-table-entry: source-value · target-value · include-boundary', 'Put the highest “from” first: rows are tried from top to bottom.') +
        fld(p + 'td', 'Otherwise', pI(p + 'td', tb.def, function (v) { tb.def = v.trim(); }, ro ? ' disabled' : ''), 'default-value', 'Used when no row fits or the number is empty.');
      H[p + 'ta'] = function () { tb.entries.push({ src: '0', incl: true, tgt: '' }); return { focus: p + 'ts' + (tb.entries.length - 1), say: 'Row added.' }; };
      if (!ro && M.mode === 'standard') h += '<div class="field"><span></span>' + pC(p + 'fs', d.fromScore, 'Fill this outcome from SCORE (adds a line to the sheet)', function (on) { d.fromScore = on; return on ? d.id + ' is now looked up from SCORE: see the new line at the bottom of the sheet.' : 'The look-up line is gone.'; }) + '<span class="qn">qti-lookup-outcome-value</span></div>';
      if (!ro && M.mode === 'own') h += '<div class="field"><span></span><span class="help" style="display:block">In your own rules: add the line “Look up an outcome in its table”.</span></div>'; }
  }
  if (d.kind === 'template') h += sec('Template (step 6)', '<div class="field"><span></span>' + pC(p + 'pv', d.paramVariable, 'Pass on to style sheets and custom questions', function (on) { d.paramVariable = on; }) + '<span class="qn">param-variable</span></div><div class="field"><span></span>' + pC(p + 'mv', d.mathVariable, 'Can be used inside formulas (MathML)', function (on) { d.mathVariable = on; }) + '<span class="qn">math-variable</span></div>');
  if (!lock) h += '<div class="field"><span></span><button class="btn" type="button" id="' + p + 'del">Delete this variable</button></div>';
  H[p + 'del'] = function () { if (M.mode === 'own' && JSON.stringify(M.rules).indexOf('"' + d.id + '"') >= 0) return { err: d.id + ' is used in your rules. Change those lines first.' }; M.decls.splice(M.decls.indexOf(d), 1); S.sel = 'head'; return { say: d.id + ' deleted. Ctrl+Z puts it back.', focus: 'add-' + d.kind }; };
  return h;
}
function qFields(x) {
  var p = 'p-' + x.rid + '-', m = x.form === 'map' ? x.mapping : x.form === 'area' ? x.area : null, own = M.mode === 'own';
  return sec('1 · Correct answer', fld(p + 'co', 'Correct answer', pI(p + 'co', x.correct.join('; '), function (v) { x.correct = v.split(/\s*;\s*/).filter(Boolean); if (x.card === 'single' && x.correct.length > 1) x.correct = x.correct.slice(0, 1); return 'Correct answer changed. Usually you mark it on the page.'; }), 'qti-correct-response', (x.choices ? 'The names of the choices: ' + x.choices.map(function (c) { return c.id + ' = ' + c.text; }).join(', ') + '. ' : '') + (x.card !== 'single' ? 'Several values: separate them with ;' : '') + ' Also what students see as the solution.') + fld(p + 'ci', 'Meaning of the answer', pI(p + 'ci', x.correctInterp || '', function (v) { x.correctInterp = v; }), 'qti-correct-response interpretation')) +
    sec('2 · Points', own ? row2('Scoring', 'This item has its own rules. The lines of the sheet decide what this question gives.', 'qti-response-processing') : fld(p + 'fo', 'The answer is', pS(p + 'fo', x.form, forms(x).map(function (f) { return [f[0], cap(f[1]), f[2]]; }), function (v) { return setForm(x, v); }), { match: 'qti-match', margin: 'qti-equal tolerance-mode', range: 'qti-and(qti-gte, qti-lte)', map: 'qti-mapping · qti-map-response', area: 'qti-area-mapping · qti-map-response-point' }[x.form]) + fld(p + 'pt', m ? 'Best answer gives' : 'Points', pI(p + 'pt', m ? maxOf(x) : x.n, function (v) { return setPoints(x, v); }, ' inputmode="decimal"'), m ? 'mapped-value (scaled)' : 'qti-base-value in the rule') +
      (x.form === 'margin' ? fld(p + 'tm', 'Margin', pS(p + 'tm', x.tol.mode, [['absolute', 'a fixed amount either way'], ['relative', 'a percentage either way']], function (v) { x.tol.mode = v; }), 'tolerance-mode') + fld(p + 'tt', 'Size', pI(p + 'tt', x.tol.t, function (v) { if (!(+v >= 0)) return { err: 'Not below 0.' }; x.tol.t = +v; }, ' inputmode="decimal"'), 'tolerance', 'Around the correct answer; both edges count. Different margins below and above, or edges that do not count: your own rules.') : '') +
      (m ? fld(p + 'lb', 'Lowest total', pI(p + 'lb', m.lb, function (v) { m.lb = v.trim() === '' ? '' : +v; }, ' placeholder="no limit"'), 'lower-bound') + fld(p + 'ub', 'Highest total', pI(p + 'ub', m.ub, function (v) { m.ub = v.trim() === '' ? '' : +v; }, ' placeholder="no limit"'), 'upper-bound', 'Limits count for several answers together; one answer gets its own points.') + fld(p + 'md', 'Any other answer', pI(p + 'md', m.def, function (v) { m.def = +v || 0; }), 'default-value') + row2('Rows', m.entries.length + ' rows, in the sheet under this question.', x.form === 'map' ? 'qti-map-entry: map-key · mapped-value · case-sensitive' : 'qti-area-map-entry: shape · coords · mapped-value', x.form === 'area' ? 'Draw and move the areas on the picture with the drawing tool of step 3b; the rows hold the same numbers.' : x.bt === 'string' ? 'Capitals do not matter unless you tick it on the row. Each different answer counts once.' : 'Each different answer counts once.') : '')) +
    sec('3 · Answer variable', row2('Stored as', '<div class="declbox"><b>' + esc(x.rid) + '</b>: ' + typeWords({ c: x.card, b: x.bt }) + '<br><code>base-type="' + x.bt + '" cardinality="' + x.card + '"</code></div>', 'qti-response-declaration', 'Follows from the question type; changed on the page.') + fld(p + 'de', 'Filled in beforehand', pI(p + 'de', x.def || '', function (v) { x.def = v.trim(); }, ' placeholder="nothing"'), 'qti-default-value', 'What the student sees filled in at the start. It is not a score: until the first attempt the answer is empty.') + fld(p + 'dei', 'Meaning of that value', pI(p + 'dei', x.defInterp || '', function (v) { x.defInterp = v; }), 'qti-default-value interpretation'));
}
function tokFields() {
  var el = S.tok && byId(S.tok); if (!el || M.mode !== 'own') return ''; var t = tokInfo(el), env = env0(), n = t.node; if (!n) return sec('This part', row2('Empty', 'Needs a ' + slotWords(t.slot) + '. Press Enter on it to choose.', ''));
  var e = CAT[n.q], h = row2('Says', '<div class="declbox">' + esc(cap(say(n, env))) + '.</div>', n.q) + row2('Gives', typeWords(typeOf(n, env)), 'group ' + e.g + ' · ' + GROUPS[e.g]) + (e.nul ? row2('When something is empty', e.nul, 'NULL') : '');
  e.at.forEach(function (a) { var id = 'a-' + a.k, v = n.at[a.k] == null ? '' : n.at[a.k], set = function (val2) { if (a.req && val2 === '') return { err: a.l + ' cannot be empty.' }; if ((a.t === 'int' || a.t === 'num') && val2 !== '' && isNaN(+val2) && !(a.ref && env.typeOfVar(val2))) return { err: 'A number' + (a.ref ? ', or the name of a variable of this item' : '') + '.' }; if (val2 === '') delete n.at[a.k]; else n.at[a.k] = val2; };
    var ctl = a.t === 'enum' ? pS(id, v === '' ? a.d || '' : v, a.v.map(function (o) { return [o, a.show ? a.show[o] || o : o || '(not set)']; }), set) : a.t === 'bt' ? pS(id, v, BTW, set) : a.t === 'var' || a.t === 'resp' ? pS(id, v, [['', 'choose…']].concat(M.qs.map(function (x) { return [x.rid, qName(x) + ' (' + x.rid + ')']; })).concat(a.t === 'var' ? allDecls().map(function (d) { return [d.id, d.id]; }).concat(RESERVED.map(function (r) { return [r, r + ' (built in)']; })) : []), set) : pI(id, v, function (val2) { return set(val2.trim()); }, a.d != null ? ' placeholder="' + esc(a.d) + '"' : '');
    h += fld(id, a.l, ctl, a.k, a.ref === 2 ? 'A variable can stand in the pattern as {NAME}.' : a.ref ? 'A number, or the name of a template or outcome variable.' : ''); });
  if (variadic(n)) h += '<div class="field"><span>Parts</span><span>' + n.ops.length + ' <button class="btn" type="button" id="a-addop">Add a part</button></span></div>'; H['a-addop'] = function () { n.ops.push(null); S.tok = tokId(t.u, t.path.concat(n.ops.length - 1)); return { say: 'Part added.', focus: S.tok }; };
  var pr = checkExpr(n, t.slot, env).filter(function (p) { return !p.path.length; }); if (pr.length) h += row2('Problem', '<span class="err">' + pr.map(function (p) { return esc(p.text); }).join('<br>') + '</span>', pr.map(function (p) { return p.rule || ''; }).join(' '));
  return sec('This part of the line', h);
}
function renderProps() {
  var pb = $('#pb-p'), h, sel = S.sel || 'head', x = sel.indexOf('q-') === 0 && q(sel.slice(2)), d = sel.indexOf('d-') === 0 && allDecls().filter(function (z) { return z.id === sel.slice(2); })[0], r = sel.indexOf('r-') === 0 && M.mode === 'own' && findRule(sel.slice(2));
  var keep = {}; Object.keys(H).forEach(function (k) { if (!/^(p-|a-|h-)/.test(k)) keep[k] = H[k]; }); H = keep;
  if (x) h = '<div class="ptitle"><b>' + qName(x) + '</b><span class="muted">' + esc(x.label) + '</span><span class="qn">qti-response-declaration</span></div><div class="fields">' + qFields(x) + '</div>';
  else if (d) h = '<div class="ptitle"><b>' + esc(d.id) + '</b><span class="muted">' + { outcome: 'Outcome', template: 'Template variable', context: 'Context variable' }[d.kind] + (d.auto ? ' · kept by the editor' : '') + '</span><span class="qn">qti-' + d.kind + '-declaration</span></div><div class="fields">' + declFields(d) + '</div>';
  else if (r) { var k = r.r.t ? 'qti-response-' + { 'if': 'if', elif: 'else-if', 'else': 'else' }[r.r.t] + ' in qti-response-condition' : { set: 'qti-set-outcome-value', lookup: 'qti-lookup-outcome-value', exit: 'qti-exit-response', frag: 'qti-response-processing-fragment', include: 'xi:include' }[r.r.k];
    h = '<div class="ptitle"><b>' + (r.r.t ? { 'if': 'If', elif: 'Otherwise, if', 'else': 'Otherwise' }[r.r.t] : { set: 'Set an outcome', lookup: 'Look up in a table', exit: 'Stop', frag: 'Group of rules', include: 'Rules from a file' }[r.r.k]) + '</b><span class="qn">' + k + '</span></div><div class="fields">' + row2('Reads as', '<div class="declbox" id="reads">' + esc(readRule(r.r)) + '</div>', '', r.r.t && r.r.t !== 'else' ? 'If the condition is empty (NULL), it counts as “no” and the line is skipped.' : r.r.k === 'set' ? 'The value must be of exactly the kind of the outcome: whole numbers and numbers with decimals are not converted by themselves (RP-02).' : r.r.k === 'lookup' ? 'The first row of the table that fits wins; without a hit the “otherwise” of the table is used.' : r.r.k === 'frag' ? 'A group can be saved as a separate file and shared between items (packages, step 10).' : '') + tokFields() + '</div>'; }
  else h = '<div class="ptitle"><b>Scoring of this item</b><span class="qn">qti-response-processing</span></div><div class="fields">' + row2('Now', M.mode === 'standard' ? 'Standard scoring: one line per question, added up in SCORE.' : 'Your own rules.', '') + (M.mode === 'standard' ? row2('In the file', templateFor() ? 'The template <code>' + templateFor() + '</code>: one question called RESPONSE, scored the way the template does.' : 'The standard rules of the editor (a template only fits one question called RESPONSE).', 'template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/….xml"', 'Other spellings of the template address in opened files are recognised; the editor writes this one (ADR 0014).') + fld('h-tpl', 'Use another standard template', pS('h-tpl', M.forceTpl || '', [['', 'chosen by the editor'], ['CC2_match', 'CC2_match (Common Cartridge)'], ['CC2_match_basic', 'CC2_match_basic'], ['CC2_map_response', 'CC2_map_response']], function (v) { M.forceTpl = v; return v ? 'The file will name the template ' + v + '. The sheet keeps showing what the editor’s own rules would do.' : ''; }), 'template', 'Only for one question called RESPONSE.') + fld('h-loc', 'Copy of the template in the package', pI('h-loc', M.tplLoc || '', function (v) { M.tplLoc = v.trim(); }, ' placeholder="none"'), 'template-location') : '') + row2('Adaptive item', M.adaptive ? 'Yes: outcomes are not reset between attempts (step 5).' : 'No: every attempt is scored from the starting values.', 'adaptive') + '</div>';
  setHtml(pb, h);
}
function readRule(r) { var env = env0(); if (r.t) return r.t === 'else' ? 'Otherwise: do the lines under this one.' : (r.t === 'if' ? 'If ' : 'Otherwise, if ') + say(r.e, env) + ', do the lines under this one.'; if (r.k === 'set') return 'Set ' + (r.id || '…') + ' to ' + say(r.e, env) + '.'; if (r.k === 'lookup') return 'Look up ' + (r.id || '…') + ' in its table, from ' + say(r.e, env) + '.'; return { exit: 'Stop the scoring here; later lines are not run.', frag: 'A group of rules.', include: 'Use the rules from ' + (r.href || '…') + '.' }[r.k]; }
function renderProblems() {
  var all = problems(), e = all.filter(function (p) { return p.sev === 'e'; }).length, w = all.filter(function (p) { return p.sev === 'w'; }).length, name = { e: 'Error', w: 'Warning', n: 'Note', h: 'Hint' };
  setHtml($('#problems'), all.length ? all.map(function (p, i) { return '<li><span class="sev sev-' + (p.sev === 'e' || p.sev === 'w' ? p.sev : 'ok') + '">' + svg(p.sev === 'e' ? 'i-error' : p.sev === 'w' ? 'i-warn' : 'i-ok') + name[p.sev] + '</span><button type="button" id="prob-' + i + '" data-prob="' + i + '">' + esc(p.text) + '</button><span class="muted">' + p.rule + '</span></li>'; }).join('') : '<li><span class="sev sev-ok">' + svg('i-ok') + 'OK</span><span>No problems.</span><span></span></li>');
  setHtml($('#sb-probs'), (e ? svg('i-error') : w ? svg('i-warn') : svg('i-ok')) + (e + w ? e + (e === 1 ? ' error' : ' errors') + ', ' + w + (w === 1 ? ' warning' : ' warnings') : 'No problems'));
}
function goProblem(p) { if (p.sel.indexOf('d-') === 0 || p.sel.indexOf('q-') === 0 || p.sel === 'head') S.sel = p.sel; else { S.row = 'row-' + p.sel; S.sel = 'r-' + p.sel; if (p.go.indexOf('t-') === 0) S.tok = p.go; } render(); var el = byId(p.go) || byId(S.row); if (el) { el.focus(); el.scrollIntoView({ block: 'nearest' }); } }

/* ---------- events ---------- */
document.addEventListener('focusin', function () { S.dirty = false; });
document.addEventListener('input', function (e) { if (e.target.closest('#win') && e.target.id !== 'pk-in') S.dirty = true; });
win.addEventListener('change', function (e) { var t = e.target; if (t.dataset.cs) { var p = t.dataset.cs.split(':'); apply(function () { q(p[0]).mapping.entries[+p[1]].cs = t.checked; return t.checked ? 'Capitals matter for this answer.' : 'Capitals do not matter for this answer.'; }, null, t); return; } if (H[t.id]) apply(H[t.id], t.type === 'checkbox' ? t.checked : t.value, t); });
win.addEventListener('click', function (e) {
  var b = e.target.closest('button, [data-row], [data-doc]'); if (!b) return; var d = b.dataset;
  if (d.doc) { switchDoc(+d.doc); return; }
  if (d.tok) { var rowEl = b.closest('.srow'); S.row = rowEl.id; S.sel = 'r-' + d.tok; S.tok = b.id; render(); byId(b.id).focus(); if (e.detail === 2) openPicker(byId(b.id)); return; }
  if (b.id === 'mode-btn') switchMode(); else if (b.id === 'add-rule') ruleMenu(b, true); else if (d.door) { setView('sheet'); if (M.mode === 'standard') selectRow('row-q-' + d.door, true); else tell('This item has its own rules: the sheet shows them.'); } else if (b.id === 'add-ex') apply(function () { M.examples.push({ name: 'Example ' + (M.examples.length + 1), ans: {} }); return { say: 'Example added. Type its answers.', focus: 'xn-' + (M.examples.length - 1) }; });
  else if (d.delex) apply(function () { M.examples.splice(+d.delex, 1); return { focus: 'add-ex' }; });
  else if (d.addentry) apply(function () { var x = q(d.addentry), m = x.form === 'map' ? x.mapping : x.area; m.entries.push(x.form === 'map' ? { key: '', val: 0, cs: false } : { shape: 'rect', coords: '0,0,50,50', val: 1 }); return { say: 'Row added.', focus: (x.form === 'map' ? 's-mk-' : 's-co-') + x.rid + '-' + (m.entries.length - 1) }; });
  else if (d.delentry) apply(function () { var p = d.delentry.split(':'), x = q(p[0]); (x.form === 'map' ? x.mapping : x.area).entries.splice(+p[1], 1); return { say: 'Row removed.', focus: 's-ma-' + x.rid }; });
  else if (d.adddecl) apply(function () { var n = 1, base = { outcome: 'OUTCOME', template: 'TEMPLATE', context: 'CONTEXT' }[d.adddecl]; while (q(base + n) || allDecls().some(function (z) { return z.id === base + n; })) n++; M.decls.push(mkDecl(d.adddecl, base + n, 'single', d.adddecl === 'outcome' ? 'float' : 'string')); S.sel = 'd-' + base + n; return { say: cap(d.adddecl) + ' variable added. Give it a name in Properties.', focus: 'p-' + base + n + '-id' }; });
  else if (d.sel) { S.sel = d.sel; render(); byId(b.id).focus(); }
  else if (d.prob) { var p = problems()[+d.prob]; goProblem(p); sayLive(p.text); }
  else if (d.view) setView(d.view);
  else if (b.id === 'sb-probs') { var f = $('#problems button'); if (f) f.focus(); }
  else if (H[b.id] && b.tagName === 'BUTTON') apply(H[b.id], null, b);
  else if (d.row && !e.target.closest('input, select, button, label')) selectRow(d.row, true);
});
$('#shead').addEventListener('focusin', function () { if (S.sel !== 'head') { S.sel = 'head'; renderVars(); renderProps(); } });
sheet.addEventListener('focusin', function (e) { var r = e.target.closest('.srow[data-row]'); if (r && r.id !== S.row) { var keepTok = e.target.dataset.tok ? e.target.id : null; S.row = r.id; var row = S.rows.filter(function (x) { return x.id === r.id; })[0]; S.sel = row.sel; S.tok = keepTok; render(); } });
sheet.addEventListener('keydown', function (e) {
  var t = e.target, k = e.key, row = t.closest('.srow[data-row]'); if (!row) return;
  var i = S.rows.findIndex(function (r) { return r.id === row.id; }), meta = S.rows[i], inner = t !== row;
  if (t.dataset.tok) {
    if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); moveTok(t, k === 'ArrowRight' ? 1 : -1); } else if (k === 'Enter' && e.shiftKey) { e.preventDefault(); openPicker(t, true); } else if (k === 'Enter' || k === 'F2') { e.preventDefault(); openPicker(t); } else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); clearTok(t); } else if (k === '+') { e.preventDefault(); addOperand(t); } else if ((e.shiftKey && k === 'F10') || k === 'ContextMenu') { e.preventDefault(); tokMenu(t); } else if (k === 'Escape') { e.preventDefault(); row.focus(); } else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && /[\w"-]/.test(k)) { openPicker(t); }
    return;
  }
  if (inner) { if (k === 'Escape') { e.preventDefault(); row.focus(); } if (k === 'Enter' && t.tagName === 'INPUT' && H[t.id] && t.type !== 'checkbox') { e.preventDefault(); apply(H[t.id], t.value, t); } return; }
  var go = function (j) { if (S.rows[j]) { e.preventDefault(); selectRow(S.rows[j].id, true); } };
  if (k === 'ArrowDown') go(i + 1); else if (k === 'ArrowUp') go(i - 1); else if (k === 'Home') go(0); else if (k === 'End') go(S.rows.length - 1);
  else if (e.altKey && e.shiftKey && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); moveRule(k === 'ArrowUp' ? -1 : 1); }
  else if (k === 'ArrowRight' && meta.fold && S.fold[meta.fold]) { e.preventDefault(); delete S.fold[meta.fold]; render(); }
  else if (k === 'ArrowLeft' && meta.fold && !S.fold[meta.fold]) { e.preventDefault(); S.fold[meta.fold] = 1; render(); tell('Folded: ' + row.querySelector('.line').textContent.trim().slice(0, 80)); }
  else if (k === 'ArrowLeft') { for (var j = i - 1; j >= 0; j--) if (S.rows[j].level < meta.level) { go(j); break; } }
  else if (k === 'Enter' || k === 'ArrowRight') { e.preventDefault(); var f = $('.tok, .sf, .kbtn', row); if (f) { if (f.dataset.tok) { S.tok = f.id; render(); byId(f.id).focus(); } else f.focus(); } else tell('Nothing to change on this line.'); }
  else if (k === 'Insert' && M.mode === 'own') { e.preventDefault(); ruleMenu(row); }
  else if (k === 'Insert') { e.preventDefault(); rowMenu(row); }
  else if ((k === 'Delete' || k === 'Backspace') && M.mode === 'own') { e.preventDefault(); delRule(); }
  else if ((e.shiftKey && k === 'F10') || k === 'ContextMenu') { e.preventDefault(); rowMenu(row); }
});
$('.props').addEventListener('keydown', function (e) { var t = e.target; if (e.key === 'Enter' && t.tagName === 'INPUT' && t.type !== 'checkbox' && H[t.id]) { e.preventDefault(); apply(H[t.id], t.value, t); } if (e.key === 'Escape') { var r = byId(S.tok) || byId(S.row); if (r) { e.preventDefault(); r.focus(); } } });
$('#examples').addEventListener('keydown', function (e) { var t = e.target; if (e.key === 'Enter' && t.tagName === 'INPUT' && H[t.id]) { e.preventDefault(); apply(H[t.id], t.value, t); } });
document.addEventListener('keydown', function (e) {
  var k = e.key;
  if (k === 'F8') { var all = problems().filter(function (p) { return p.sev === 'e' || p.sev === 'w'; }); if (!all.length) { tell('No problems.'); return; } e.preventDefault(); S.pi = ((S.pi == null ? -1 : S.pi) + (e.shiftKey ? -1 : 1) + all.length) % all.length; goProblem(all[S.pi]); tell((all[S.pi].sev === 'e' ? 'Error ' : 'Warning ') + (S.pi + 1) + ' of ' + all.length + ': ' + all[S.pi].text); }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (k === 'z' || k === 'Z') && S.undo) { var t = e.target; if (/INPUT|TEXTAREA/.test(t.tagName) && S.dirty) return; e.preventDefault(); D = JSON.parse(S.undo); S.undo = null; S.tok = null; S.dirty = false; render(); var f = byId(S.row) || byId('mode-btn'); if (!document.activeElement || document.activeElement === document.body || !document.contains(document.activeElement)) f.focus(); tell('Undone.'); }
});
$('#doctabs').addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); switchDoc((D.cur + (e.key === 'ArrowRight' ? 1 : -1) + D.docs.length) % D.docs.length); } });
function switchDoc(i) { D.cur = i; S.sel = 'head'; S.row = null; S.tok = null; S.undo = null; S.fold = {}; render(); byId('dt-' + i).focus(); tell('Document ' + M.name + '.'); }
function setView(v) { S.view = v; $$('.views button').forEach(function (y) { y.setAttribute('aria-pressed', String(y.dataset.view === v)); }); $('#sheetview').hidden = v !== 'sheet'; $('#pageview').hidden = v !== 'page'; $('#altview').hidden = v !== 'xml'; render(); if (v === 'xml') $('#altview pre').focus(); else if (v === 'page') $('#pageview').focus(); else byId('mode-btn').focus(); }
$('#showqn').addEventListener('click', function () { var on = win.classList.toggle('show-qn'); this.setAttribute('aria-pressed', String(on)); tell(on ? 'QTI names are shown under each field.' : 'QTI names hidden.'); });
(function () { [$('#toolbar'), $('.menubar')].forEach(function (bar) { bar.addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; var b = $$('button', bar), i = b.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); b[(i + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length].focus(); }); }); $('.menubar').addEventListener('click', function () { tell('The menus are part of the shell (step 1) and are not built in this prototype.'); }); })();
$$('.ptab').forEach(function (b) { b.addEventListener('click', function () { tell('Accessibility of the item itself is step 7; scoring has nothing to set there.'); }); });

/* ---------- XML ---------- */
function valuesXml(tag, str, card, interp, ind, fields) { var vals = card === 'record' ? (fields || []).map(function (f) { return '<qti-value field-identifier="' + xe(f.id) + '" base-type="' + f.bt + '">' + xe(f.v) + '</qti-value>'; }) : String(str).split(card === 'single' ? /\u0000/ : /\s*;\s*/).filter(function (v) { return v !== ''; }).map(function (v) { return '<qti-value>' + xe(v) + '</qti-value>'; }); return vals.length ? ind + '<' + tag + (interp ? ' interpretation="' + xe(interp) + '"' : '') + '>' + vals.join('') + '</' + tag + '>\n' : ''; }
function rpXml() {
  var tpl = M.mode === 'standard' ? (M.forceTpl && M.qs.length === 1 && M.qs[0].rid === 'RESPONSE' ? M.forceTpl : templateFor()) : '';
  if (tpl) return '  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/' + tpl + '.xml"' + (M.tplLoc ? ' template-location="' + xe(M.tplLoc) + '"' : '') + '/>\n';
  var rules = M.mode === 'own' ? (draftCount() ? M.lastValid : M.rules) : stdRules(); if (!rules || rules.length < (M.mode === 'own' ? 1 : 2)) return '';
  return '  <qti-response-processing>\n' + rulesXml(rules, '    ') + '\n  </qti-response-processing>\n';
}
function xmlItem() {
  var o = '<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="' + QNS + '" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="' + QNS + ' https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="' + M.ident + '" title="' + xe(M.title) + '" adaptive="' + M.adaptive + '" time-dependent="false" xml:lang="en">\n', tpl = templateFor() && !M.forceTpl;
  var dx = function (d) { var tag = 'qti-' + d.kind + '-declaration', at = ' identifier="' + d.id + '" cardinality="' + d.card + '"' + (d.card === 'record' ? '' : ' base-type="' + d.bt + '"'), kids = valuesXml('qti-default-value', d.def, d.card, d.defInterp, '    ', d.fields);
    if (d.kind === 'outcome') { if (d.view.length) at += ' view="' + d.view.join(' ') + '"'; if (d.interpretation) at += ' interpretation="' + xe(d.interpretation) + '"'; if (d.longInterpretation) at += ' long-interpretation="' + xe(d.longInterpretation) + '"'; if (d.normalMax !== '') at += ' normal-maximum="' + d.normalMax + '"'; if (d.normalMin !== '') at += ' normal-minimum="' + d.normalMin + '"'; if (d.mastery !== '') at += ' mastery-value="' + d.mastery + '"'; if (d.external) at += ' external-scored="' + d.external + '"'; if (d.varRef) at += ' variable-identifier-ref="' + xe(d.varRef) + '"';
      if (d.table && d.table.type === 'interpolation') kids += '    <qti-interpolation-table' + (d.table.def !== '' ? ' default-value="' + xe(d.table.def) + '"' : '') + '>\n' + d.table.entries.map(function (e) { return '      <qti-interpolation-table-entry source-value="' + e.src + '"' + (e.incl === false ? ' include-boundary="false"' : '') + ' target-value="' + xe(e.tgt) + '"/>'; }).join('\n') + '\n    </qti-interpolation-table>\n';
      if (d.table && d.table.type === 'match') kids += '    ' + d.table.raw + '\n'; }
    if (d.kind === 'template') { if (d.paramVariable) at += ' param-variable="true"'; if (d.mathVariable) at += ' math-variable="true"'; }
    return '  <' + tag + at + (kids ? '>\n' + kids + '  </' + tag + '>' : '/>') + '\n'; };
  allDecls().filter(function (d) { return d.kind === 'context'; }).forEach(function (d) { o += dx(d); });
  M.qs.forEach(function (x) { var kids = valuesXml('qti-default-value', x.def || '', x.card, x.defInterp, '    ') + valuesXml('qti-correct-response', x.correct.join(';'), x.card === 'single' ? 'multiple' : x.card, x.correctInterp, '    '), m;
    if (x.mapping && (x.form === 'map' || M.mode === 'own')) { m = x.mapping; kids += '    <qti-mapping' + (m.lb !== '' ? ' lower-bound="' + m.lb + '"' : '') + (m.ub !== '' ? ' upper-bound="' + m.ub + '"' : '') + ' default-value="' + (+m.def || 0) + '">\n' + m.entries.map(function (e) { return '      <qti-map-entry map-key="' + xe(e.key) + '" mapped-value="' + e.val + '"' + (x.bt === 'string' ? ' case-sensitive="' + !!e.cs + '"' : '') + '/>'; }).join('\n') + '\n    </qti-mapping>\n'; }
    if (x.area && (x.form === 'area' || M.mode === 'own')) { m = x.area; kids += '    <qti-area-mapping' + (m.lb !== '' ? ' lower-bound="' + m.lb + '"' : '') + (m.ub !== '' ? ' upper-bound="' + m.ub + '"' : '') + ' default-value="' + (+m.def || 0) + '">\n' + m.entries.map(function (e) { return '      <qti-area-map-entry shape="' + e.shape + '" coords="' + e.coords + '" mapped-value="' + e.val + '"/>'; }).join('\n') + '\n    </qti-area-mapping>\n'; }
    o += '  <qti-response-declaration identifier="' + x.rid + '" cardinality="' + x.card + '" base-type="' + x.bt + '"' + (kids ? '>\n' + kids + '  </qti-response-declaration>' : '/>') + '\n'; });
  allDecls().filter(function (d) { return d.kind === 'outcome'; }).forEach(function (d) { if (tpl && d.id === 'MAXSCORE') return; if (tpl && d.id === 'SCORE') { o += '  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>\n'; return; } o += dx(d); });
  allDecls().filter(function (d) { return d.kind === 'template'; }).forEach(function (d) { o += dx(d); });
  o += '  <qti-item-body>\n' + M.qs.map(function (x) {
    if (x.type === 'choice') return '    <qti-choice-interaction response-identifier="' + x.rid + '" max-choices="' + (x.max || 0) + '">\n      <qti-prompt>' + xe(x.label) + '</qti-prompt>\n' + x.choices.map(function (c) { return '      <qti-simple-choice identifier="' + c.id + '">' + xe(c.text) + '</qti-simple-choice>'; }).join('\n') + '\n    </qti-choice-interaction>';
    if (x.type === 'point') return '    <qti-select-point-interaction response-identifier="' + x.rid + '" max-choices="' + (x.max || 0) + '">\n      <qti-prompt>' + xe(x.label) + '</qti-prompt>\n      <img src="images/map.png" alt="Map of the country with the weather fronts" width="400" height="300"/>\n    </qti-select-point-interaction>';
    return '    <p>' + xe(x.label) + ' <qti-text-entry-interaction response-identifier="' + x.rid + '" expected-length="6"/></p>'; }).join('\n') + '\n  </qti-item-body>\n';
  return o + rpXml() + '</qti-assessment-item>\n';
}

/* ---------- the paths of the brief ---------- */
function checkPaths() {
  D.docs.forEach(function (d) { var keep = M; M = d;
    d.qs.forEach(function (x) { if (x.type === 'choice' && x.form === 'map' && maxOf(x) === 2) done('p1'); if (x.type === 'text' && x.form === 'margin' && x.tol.t === 0.5) done('p2'); });
    if (d.mode === 'own' && d.qs.length === 2) { done('p3'); var s = JSON.stringify(d.rules); if (/"qti-and"/.test(s) && /"value":"3"/.test(s) && !draftCount()) { done('p4'); if (d.touchedEx) done('p6'); } }
    if (d.decls.some(function (z) { return z.table && z.table.entries.length > 1 && (z.fromScore || /"k":"lookup","id":"\w+"/.test(JSON.stringify(d.rules || []))); })) done('p5');
    M = keep; });
}
function mkQ(o) { return Object.assign({ card: 'single', correct: [], form: 'match', n: 1, def: '' }, o); }
function demo() {
  var a = { name: 'Speed and distance', ident: 'speed-and-distance', title: 'Speed and distance', adaptive: false, mode: 'standard', rules: [], decls: [], n: 0,
    qs: [mkQ({ rid: 'RESPONSE_1', type: 'choice', label: 'Which unit fits a speed best?', bt: 'identifier', max: 1, choices: [{ id: 'KMH', text: 'km/h' }, { id: 'MS', text: 'm/s²' }, { id: 'KM', text: 'km' }], correct: ['KMH'] }), mkQ({ rid: 'RESPONSE_2', type: 'text', label: 'A cyclist covers 50 km in 4 hours. Her average speed in km/h:', bt: 'float', correct: ['12.5'] })],
    examples: [{ name: 'Ann: all right', ans: { RESPONSE_1: 'KMH', RESPONSE_2: '12.5' } }, { name: 'Ben: close', ans: { RESPONSE_1: 'MS', RESPONSE_2: '12.9' } }, { name: 'Cas: nothing', ans: {} }] };
  var b = { name: 'Weather map', ident: 'weather-map', title: 'Weather map', adaptive: false, mode: 'standard', rules: [], decls: [], n: 0,
    qs: [mkQ({ rid: 'RESPONSE', type: 'point', label: 'Click where it rains hardest.', bt: 'point', max: 1, form: 'area', area: { lb: '', ub: '', def: 0, entries: [{ shape: 'circle', coords: '120,90,30', val: 2 }, { shape: 'rect', coords: '60,40,200,160', val: 1 }] } })],
    examples: [{ name: 'Ann: bull’s eye', ans: { RESPONSE: '125 95' } }, { name: 'Ben: near', ans: { RESPONSE: '70 150' } }] };
  D.docs = [a, b]; D.cur = 0; M = a;
}
demo(); render(); byId('mode-btn').focus();
window.__qe = { M: function () { return M; }, D: function () { return D; }, S: S, xml: xmlItem, problems: problems, run: function (i) { return runExample(M.examples[i]); }, catalog: CATALOG, sentences: SENT };
