/* Step 11, variant C — core: the documents, the notes (XSD, rule catalog, what a run shows, upgrades) and the ways out.
   Nothing here decides whether a question is right: `checkSerializable`, `validate`, `previewSignals` and the item session
   of packages/qti-model do. This file turns their results into notes and holds the small edits a note offers. */
var byId = function (id) { return document.getElementById(id); };
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function q(s) { return '“' + s + '”'; }
function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
function ico(name) { return '<svg class="i" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }

var S = { docs: [], by: {}, tabs: ['items/high-tide.xml'], cur: 'items/high-tide.xml', view: 'page', qn: false, note: null, at: null, show: 'all', why: {}, grp: {}, grouped: null, filter: '', undo: null, focus: null,
  checked: 0, saved: '', cu: { by: 'kind', show: 'attn', open: {} }, f8: {}, solved: {}, msg: '' };
var DONE = {}, NID = {}, nidN = 0;
function done(p) { if (!DONE[p]) { DONE[p] = 1; var li = document.querySelector('#path [data-s="' + p + '"]'); if (li) li.classList.add('done'); } }
function nid(note) { return NID[note.id] || (NID[note.id] = 'n' + (++nidN)); }
function cur() { return S.by[S.cur]; }
function tell(msg) { S.msg = msg; var l = byId('live'); if (l) { l.textContent = ''; setTimeout(function () { l.textContent = msg; }, 30); } var sb = byId('sb-msg'); if (sb) sb.textContent = msg; }

/* ---------- the tree ---------- */
function kidsE(el, name) { return el.children.filter(function (c) { return c.kind === 'element' && (!name || c.name === name); }); }
function textOf(el) { return el.children.map(function (c) { return c.kind === 'text' ? c.value : c.kind === 'element' ? textOf(c) : ''; }).join(''); }
function walk(el, fn) { fn(el); el.children.forEach(function (c) { if (c.kind === 'element') walk(c, fn); }); }
function all(root, name) { var out = []; walk(root, function (e) { if (e.name === name) out.push(e); }); return out; }
function parentOf(root, el) { var found = null; walk(root, function (e) { if (e.children.indexOf(el) >= 0) found = e; }); return found; }
function removeEl(root, el) { var p = parentOf(root, el); if (p) p.children.splice(p.children.indexOf(el), 1); }
function paths(d) {
  if (d.pm && d.pm.rev === d.rev) return d.pm;
  var of = new Map(), at = {}, order = {}, i = 0;
  QtiRp.buildPaths(d.doc.root).forEach(function (steps, el) { var p = QtiRp.pathToString({ steps: steps }); of.set(el, p); at[p] = el; order[p] = i++; });
  return (d.pm = { rev: d.rev, of: of, at: at, order: order });
}
function elAt(d, path) { return paths(d).at[String(path).split('@')[0]]; }
function rootPath(d) { return '/' + d.doc.root.name + '[1]'; }
function declOf(root, id) { return kidsE(root).filter(function (e) { return /-declaration$/.test(e.name) && e.attributes.identifier === id; })[0]; }

/* ---------- words ---------- */
var KIND = { 'XSD': 'Not valid QTI', 'ALT-01': 'Picture without a description', 'MINMAX-01': 'The most is smaller than the least', 'ID-01': 'Two choices with one identifier', 'AUTH-02': 'Empty choice', 'AUTH-08': 'Empty feedback',
  'ARIA-02': 'A role a heading cannot have', 'OUTCOME-01': 'Mastery value outside the range', 'EXT-01': 'Attribute that is not allowed', 'AUTH-16': 'No language', 'BIND-03': 'Several choices, room for one answer',
  'FB-01': 'Feedback that never shows', 'AUTH-11': 'Right answer that cannot be given', 'AUTH-01': 'No right answer', 'SHOW-01': 'Shown by a value that does not exist', 'RPT-01': 'Standard scoring that does not fit',
  'EXPR-03': 'Decimal numbers compared exactly', 'PREV-01': 'Numbers that cannot be drawn', 'PREV-02': 'Empty score', 'PREV-03': 'Cannot be tried here', 'ASI 3.0.1': 'Updated from QTI 3.0.0' };
var SEV = { e: ['Error', 'error'], w: ['Warning', 'warn'], n: ['Note', 'note'], u: ['Updated', 'ok'] };
var SPEC = { info: 'Information Model', impl: 'Implementation Guide', bind: 'XSD binding', md: 'Metadata', vocab: 'Shared vocabulary', cp: 'Content Packaging', migr: 'Migration guide' };
function specWords(ref) { var m = /^([a-z]+)(?:-[\d.]+)?(§[\d.]+)?(?:#(.*))?$/.exec(ref); if (!m || !SPEC[m[1]]) return esc(ref); return SPEC[m[1]] + (m[2] ? ' ' + m[2] : '') + (m[3] ? ' <code>' + esc(m[3]) + '</code>' : ''); }
function kindOf(note) { return KIND[note.rule] || note.rule; }
var LANGS = [['en', 'English'], ['nl', 'Nederlands'], ['de', 'Deutsch'], ['fr', 'Français']];

/* how an expression and a rule read (the notation of ADR 0034); used for "which rules ran" */
function X(el) {
  var n = el.name.replace(/^qti-/, ''), k = kidsE(el), a = el.attributes, t = textOf(el).trim(), bin = function (op) { return X(k[0]) + ' ' + op + ' ' + X(k[1]); }, join = function (op) { return k.map(X).join(op); };
  switch (n) {
    case 'variable': return a.identifier;
    case 'correct': return 'the right answer of ' + a.identifier;
    case 'base-value': return a['base-type'] === 'identifier' || a['base-type'] === 'string' ? q(t) : t;
    case 'match': return k[1] && k[1].name === 'qti-correct' ? X(k[0]) + ' is the right answer' : bin('is');
    case 'equal': return bin('='); case 'lt': return bin('<'); case 'lte': return bin('≤'); case 'gt': return bin('>'); case 'gte': return bin('≥');
    case 'sum': return join(' + '); case 'product': return join(' × '); case 'subtract': return bin('−'); case 'divide': return bin('÷');
    case 'and': return join(' and '); case 'or': return '(' + join(' or ') + ')'; case 'not': return 'not (' + X(k[0]) + ')';
    case 'is-null': return X(k[0]) + ' is empty'; case 'member': return X(k[0]) + ' is in ' + X(k[1]);
    case 'multiple': case 'ordered': return '[' + join(', ') + ']';
    case 'random-integer': return 'a whole number from ' + a.min + ' to ' + a.max;
    case 'random-float': return 'a number from ' + a.min + ' to ' + a.max;
    case 'map-response': return 'the points of ' + a.identifier + ' from its table';
    case 'custom-operator': return 'a custom operator on ' + join(', ');
    case 'null': return 'empty';
    default: return n + '(' + join(', ') + ')';
  }
}
function R(el) {
  var n = el.name.replace(/^qti-/, ''), k = kidsE(el), a = el.attributes;
  if (n === 'set-outcome-value' || n === 'set-template-value') return a.identifier + ' := ' + (k[0] ? X(k[0]) : '?');
  if (n === 'set-correct-response') return 'the right answer of ' + a.identifier + ' := ' + (k[0] ? X(k[0]) : '?');
  if (n === 'set-default-value') return 'the starting value of ' + a.identifier + ' := ' + (k[0] ? X(k[0]) : '?');
  if (n === 'template-constraint') return 'only if ' + (k[0] ? X(k[0]) : '?');
  if (n === 'response-if' || n === 'response-else-if' || n === 'template-if' || n === 'template-else-if') return (n.indexOf('else') > 0 ? 'else if ' : 'if ') + X(k[0]) + ': ' + k.slice(1).map(R).join('; ');
  if (n === 'response-else' || n === 'template-else') return 'else: ' + k.map(R).join('; ');
  if (n === 'response-condition' || n === 'template-condition') return k.map(R).join(' · ');
  if (n === 'exit-response' || n === 'exit-template') return 'stop';
  return n;
}
function show(v) { if (v == null) return 'empty'; if (v.cardinality === 'record') return '{' + Object.keys(v.value).map(function (k) { return k + ': ' + v.value[k].value; }).join(', ') + '}'; var f = function (s) { return QtiRp.formatScalar(v.baseType, s); }; return v.cardinality === 'single' ? f(v.value) : '[' + v.value.map(f).join(', ') + ']'; }
function showQ(v) { return v && (v.baseType === 'identifier' || v.baseType === 'string') && v.cardinality === 'single' ? q(show(v)) : show(v); }
function V1(bt, v) { return { cardinality: 'single', baseType: bt, value: v }; }

/* ---------- loading and checking ---------- */
function load() {
  FIX.docs.concat(FIX.bank()).forEach(function (f) { var doc = QtiRp.parseItem(f.xml), d = { path: f.path, doc: doc, rev: 1, notes: null, bank: /^bank\//.test(f.path) }; S.docs.push(d); S.by[f.path] = d; });
  S.docs.forEach(function (d) { if (!d.bank) check(d); });
  S.checked = S.docs.filter(function (d) { return d.notes; }).length;
}
function titleOf(d) { return d.doc.root.attributes.title || d.path; }
/* the next documents, a few at a time: the check runs behind the work, like a spelling check (ADR 0005) */
function background() {
  var todo = S.docs.filter(function (d) { return !d.notes; }).slice(0, 12);
  if (!todo.length) return false;
  todo.forEach(check); S.checked = S.docs.filter(function (d) { return d.notes; }).length; return true;
}
function fromProblem(p, src) { return { sev: p.severity === 'error' ? 'e' : p.severity === 'warning' ? 'w' : 'n', rule: p.ruleId, key: p.messageKey, text: QtiRp.formatMessage(p), path: p.path, specRef: p.specRef || [], literal: !!p.literalSchematron, invalid: p.kind === 'invalid-qti', params: p.params || {}, cat: p.category, src: src, problem: p }; }
var SIGNAL = {
  'preview.feedback-not-shown': function (s) { var p = s.message.params; return p.reason === 'outcome-null' ? 'This feedback showed in none of the try-outs: no rule gives ' + p.outcome + ' a value.' : p.reason === 'hidden-by-hide' ? 'This feedback showed in none of the try-outs: it hides when ' + p.outcome + ' holds ' + q(p.identifier) + ', and it always does.' : 'This feedback showed in none of the try-outs: ' + p.outcome + ' never became ' + q(p.identifier) + '.'; },
  'preview.custom-operator': function (s) { return 'A rule uses a custom operator (' + s.message.params.definition + '). No player can run that without the program behind it: here its result is empty, and a real test may score differently.'; },
  'preview.pci-module': function () { return 'This custom interaction needs a module that is not in reach. It cannot be tried here.'; },
  'preview.template-constraint-unsatisfiable': function (s) { return 'The numbers cannot be drawn: after ' + s.message.params.attempts + ' tries the condition was still not met. A student gets the starting values.'; },
  'preview.null-score': function () { return 'After an attempt the score is empty, not 0: no rule gives SCORE a value and it has no starting value.'; }
};
function fromSignal(s, d) { return { sev: s.severity === 'warning' ? 'w' : 'n', rule: s.ruleId, key: s.message.code, text: (SIGNAL[s.message.code] || SIGNAL[s.message.code.replace(/\.[^.]+$/, '')] || function () { return s.message.code; })(s), path: s.path || rootPath(d), specRef: s.specRef, params: s.message.params || {}, src: 'run', detail: s.detail, kind: s.kind }; }
/* what only shows when the question runs: the model tries it with no answer, the right answer and every single choice;
   a signal counts when every one of those runs gives it */
function probe(d) {
  var root = d.doc.root, sets = [{}], ses = null, corr = {};
  try { ses = QtiRp.createItemSession(root, { random: QtiRp.seededRandom(1) }); } catch (e) { return []; }
  QtiRp.readDeclarations(root, []).forEach(function (dc, id) { if (dc.kind === 'response') { var c = ses.correctResponses[id] || dc.correctResponse; if (c) corr[id] = c; } });
  if (Object.keys(corr).length) sets.push(corr);
  all(root, 'qti-choice-interaction').slice(0, 2).forEach(function (it) { var rid = it.attributes['response-identifier'], dc = declOf(root, rid); if (!dc || dc.attributes.cardinality !== 'single') return; kidsE(it, 'qti-simple-choice').slice(0, 5).forEach(function (c) { var o = {}; o[rid] = V1('identifier', c.attributes.identifier); sets.push(o); }); });
  /* the model keeps a feedback that showed in none of these sittings */
  try { return QtiRp.previewScenarios(root, sets.map(function (a) { return [a]; }), { random: QtiRp.seededRandom(1) }).map(function (s) { return fromSignal(s, d); }); } catch (e) { return []; }
}
function check(d) {
  var notes = [], add = function (o) { o.el = o.path.split('@')[0]; o.id = d.path + '|' + o.rule + '|' + o.path + '|' + (o.key || ''); notes.push(o); };
  QtiRp.checkSerializable(d.doc).forEach(function (p) { add(fromProblem(p, 'xsd')); });
  QtiRp.validate(d.doc, { documentPath: d.path }).forEach(function (p) { add(fromProblem(p, 'rule')); });
  probe(d).forEach(function (n) { if (n.rule === 'FB-01' && notes.some(function (o) { return o.rule === 'FB-01' && o.el === n.path; })) return; add(n); });
  if (QtiRp.asiVersionOf(d.doc) === '3.0.0') add({ sev: 'u', rule: 'ASI 3.0.1', text: 'This question said QTI 3.0.0. It is saved as QTI 3.0.1. Nothing else in it changes.', path: rootPath(d), specRef: [], src: 'upgrade', params: {} });
  var ord = paths(d).order; notes.sort(function (a, b) { return (ord[a.el] || 0) - (ord[b.el] || 0); });
  d.notes = notes; return notes;
}
function count(d, sev) { return (d.notes || []).filter(function (n) { return n.sev === sev; }).length; }
function totals() { var t = { e: 0, w: 0, n: 0, u: 0, docsE: 0, docsW: 0 }; S.docs.forEach(function (d) { if (!d.notes) return; var e = count(d, 'e'), w = count(d, 'w'); t.e += e; t.w += w; t.n += count(d, 'n'); t.u += count(d, 'u'); if (e) t.docsE++; else if (w) t.docsW++; }); return t; }
function xmlOf(d) { return QtiRp.serializeItem(d.doc); }

/* ---------- the ways out ----------
   Per rule: the small edits a note offers. Each works on the element the note points at; the check runs again after it. */
/* the values the rules give an outcome, for the sentence that says why a feedback never shows */
function setsOf(root, outcome) { var vals = []; all(root, 'qti-set-outcome-value').forEach(function (r) { if (r.attributes.identifier !== outcome) return; var b = kidsE(r)[0]; if (b && b.name === 'qti-base-value') { var v = textOf(b).trim(); if (vals.indexOf(v) < 0) vals.push(v); } }); return vals; }
/* the model's own fixes (`fixesFor`, `applyFix`); the texts are the model's, with typographic quotes */
function nice(t) { return String(t).replace(/"([^"]*)"/g, '“$1”'); }
function waysOf(note, d) {
  if (!note.problem) return [];
  return QtiRp.fixesFor(d.doc, note.problem).map(function (f) { return { id: f.id, label: nice(QtiRp.formatFix(f)), all: !!f.all, input: f.input ? { label: nice(QtiRp.fixMessagesEn[f.input.labelKey] || f.input.labelKey), options: f.input.kind === 'language' ? LANGS : null } : null }; });
}
function snap(d) { S.undo = { path: d.path, doc: structuredClone(d.doc) }; }
function changed(d) { d.rev++; check(d); if (window.T && T.path === d.path) T.stale = true; }
function undo() { if (!S.undo) return tell('Nothing to undo.'); var d = S.by[S.undo.path]; d.doc = S.undo.doc; S.undo = null; changed(d); tell('Undone. The notes are checked again.'); }
/* runs way `i` of a note; returns the message */
function solve(d, note, i, val) {
  var w = waysOf(note, d)[i]; if (!w) return { err: 'This note is gone.' };
  var r = QtiRp.applyFix(d.doc, note.problem, w.id, val); if (r.error) return { err: nice(QtiRp.fixMessagesEn[r.error.code] || r.error.code) };
  snap(d); d.doc = r.document;
  var before = d.notes.length, wasE = note.sev === 'e'; changed(d);
  if (wasE) S.solved[d.path] = (S.solved[d.path] || 0) + 1;
  return { msg: 'Done: ' + w.label.toLowerCase() + '. ' + (before - d.notes.length > 1 ? plural(before - d.notes.length, 'note') + ' went with it. ' : '') + left(d) };
}
function solveAll(docs, rule, label) {
  var n = 0; docs.forEach(function (d) { var hit = (d.notes || []).filter(function (x) { return x.rule === rule; }); if (!hit.length) return; if (docs.length === 1) snap(d);
    /* from the last to the first, so a removal does not move the others */
    hit.slice().reverse().forEach(function (note) { var w = waysOf(note, d).filter(function (x) { return x.label === label && x.all; })[0]; if (!w) return; var r = QtiRp.applyFix(d.doc, note.problem, w.id); if (r.error) return; d.doc = r.document; n++; if (note.sev === 'e') S.solved[d.path] = (S.solved[d.path] || 0) + 1; });
    changed(d); });
  return n;
}
function left(d) { var e = count(d, 'e'), w = count(d, 'w'); return e || w ? 'Left in this question: ' + plural(e, 'error') + ', ' + plural(w, 'warning') + '.' : 'This question has no errors or warnings left.'; }
/* the notes of the current document in the order F8 walks them: the errors first, then the warnings */
function pool(d) { var e = d.notes.filter(function (n) { return n.sev === 'e'; }); return e.length ? e : d.notes.filter(function (n) { return n.sev === 'w'; }); }
