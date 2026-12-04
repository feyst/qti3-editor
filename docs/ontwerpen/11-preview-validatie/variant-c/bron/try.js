/* Step 11, variant C — the sitting: trying a question as a student. The item session of packages/qti-model runs every
   attempt (`createItemSession`, with a trace); `previewSignals` says why a feedback did not show; `checkResponses`
   (the proposal in engine-entry.ts) says whether an answer may be handed in. This file keeps the scenario and the log. */
var T = null, SITS = {};
var VIEWS = [['candidate', 'a student'], ['scorer', 'the scorer'], ['author', 'the author'], ['proctor', 'the proctor'], ['tutor', 'the tutor'], ['testConstructor', 'the test constructor']];
var SUPPORT = { 'spoken': 'Other words to read aloud', 'glossary-on-screen': 'Glossary (a definition)', 'keyword-translation': 'Translation of the word', 'long-description': 'Long description', 'sign-language': 'Sign-language video',
  'simplified-language-portions': 'The same in simpler words', 'audio-description': 'Audio description', 'transcript': 'Transcript', 'braille': 'Text for braille', 'additional-directions': 'Extra directions', 'linguistic-guidance': 'Help with the language',
  'tts': 'Read aloud (text to speech)', 'keyword-emphasis': 'Keywords emphasised' };
var ATTEMPTS = [['1', '1 attempt'], ['2', '2 attempts'], ['3', '3 attempts'], ['5', '5 attempts'], ['0', 'as many attempts as wanted']];

function sitOf(d) {
  if (SITS[d.path]) return SITS[d.path];
  /* the scenario of a question on its own (ADR 0015): the defaults of the specification, but feedback, review and solution on */
  var t = { path: d.path, seed: 1, draws: 1, locks: {}, sc: { max: 1, feedback: true, review: true, solution: true, validate: false, skip: true }, view: 'candidate', lang: '', sup: {}, ctx: {}, det: {}, wrongs: 0 };
  kidsE(d.doc.root, 'qti-context-declaration').forEach(function (c) { var dv = kidsE(c, 'qti-default-value')[0]; t.ctx[c.attributes.identifier] = dv ? textOf(dv).trim() : ''; });
  return (SITS[d.path] = t);
}
function ctxValues() { var d = S.by[T.path], out = {}; kidsE(d.doc.root, 'qti-context-declaration').forEach(function (c) { var id = c.attributes.identifier, v = String(T.ctx[id] || '').trim(); if (v && c.attributes.cardinality === 'single') out[id] = V1(c.attributes['base-type'], /^(integer|float)$/.test(c.attributes['base-type']) ? Number(v) : v); });
  var rec = {}; ['candidateIdentifier', 'testIdentifier', 'environmentIdentifier'].forEach(function (k) { if (T.ctx['QTI_CONTEXT.' + k]) rec[k] = { baseType: 'string', value: T.ctx['QTI_CONTEXT.' + k] }; }); if (Object.keys(rec).length) out.QTI_CONTEXT = { cardinality: 'record', value: rec }; return out; }
function adaptive() { return T.root.attributes.adaptive === 'true'; }
function interactions(root) { var out = []; walk(root, function (e) { if (/-interaction$/.test(e.name) && e.attributes['response-identifier']) out.push(e); }); return out; }
function supportsIn(root) { var out = []; all(root, 'qti-card').forEach(function (c) { if (out.indexOf(c.attributes.support) < 0) out.push(c.attributes.support); }); var tts = false, kw = false; walk(root, function (e) { if (e.attributes['data-qti-suppress-tts']) tts = true; if (/\bqti-keyword-emphasis\b/.test(e.attributes['class'] || '')) kw = true; }); if (tts || out.indexOf('spoken') >= 0) out.push('tts'); if (kw) out.push('keyword-emphasis'); return out; }
function langsIn(root) { var out = []; all(root, 'qti-card-entry').forEach(function (c) { var l = c.attributes['xml:lang']; if (l && out.indexOf(l) < 0) out.push(l); }); return out; }

/* the question as this sitting runs it, and the values the author fixed: the model draws the rest around them */
function sitRoot(d) { return structuredClone(d.doc.root); }
function lockValues(root) { var out = {}, n = 0; Object.keys(T.locks).forEach(function (id) { var dc = declOf(root, id); if (!dc) return; var bt = dc.attributes['base-type']; out[id] = V1(bt, bt === 'integer' || bt === 'float' ? Number(T.locks[id]) : String(T.locks[id])); n++; }); return n ? out : undefined; }
/* is the answer valid: the model's `checkResponses`, in the words this file uses */
function validity(root, vals) { return QtiRp.checkResponses(root, vals).map(function (v) { return { response: v.response, constraint: v.kind, limit: v.params.limit, got: v.params.count, message: v.customMessage }; }); }
function start(why) {
  var d = S.by[T.path], root = T.root = sitRoot(d), vars = ctxValues(), locked = lockValues(root);
  T.stale = false; T.events = []; T.log = []; T.resp = {}; T.attempts = []; T.msgs = {}; T.state = 'open'; T.hist = []; T.err = '';
  try { T.ses = QtiRp.createItemSession(root, { random: QtiRp.seededRandom(T.seed), maxAttempts: T.sc.max, variables: vars, lockedTemplateValues: locked, trace: function (e) { T.events.push(e); } }); } catch (e) { T.ses = null; T.err = e.message || String(e); }
  T.first = T.ses ? Object.assign({}, T.ses.outcomes) : {};
  var sig = []; try { sig = QtiRp.previewSignals(root, { attempts: [], random: QtiRp.seededRandom(T.seed), variables: vars, lockedTemplateValues: locked }).filter(function (s) { return s.kind === 'template-constraint-unsatisfiable' || s.kind === 'not-previewable'; }); } catch (e) { /* said by T.err */ }
  T.unsat = sig.filter(function (s) { return s.kind === 'template-constraint-unsatisfiable'; })[0] || null;
  T.order = {}; var shuffled = [];
  all(root, 'qti-choice-interaction').forEach(function (it, i) { var cs = kidsE(it, 'qti-simple-choice'), ids = cs.map(function (c) { return c.attributes.identifier; });
    if (it.attributes.shuffle === 'true') { var rnd = QtiRp.seededRandom(T.seed * 31 + i + 7), free = cs.map(function (c, j) { return c.attributes.fixed === 'true' ? -1 : j; }).filter(function (j) { return j >= 0; }), perm = free.slice(); for (var k = perm.length - 1; k > 0; k--) { var r = Math.floor(rnd() * (k + 1)), x = perm[k]; perm[k] = perm[r]; perm[r] = x; } var out = ids.slice(); free.forEach(function (pos, n) { out[pos] = ids[perm[n]]; }); ids = out; shuffled.push({ fixed: cs.filter(function (c) { return c.attributes.fixed === 'true'; }).map(function (c) { return textOf(c).trim(); }) }); }
    T.order[it.attributes['response-identifier']] = ids; });
  /* a response that has a starting value is filled in before the student begins (info§2.2.2.2) */
  T.pre = []; if (T.ses) QtiRp.readDeclarations(root, []).forEach(function (dc, id) { if (dc.kind !== 'response' || dc.defaultValue == null || dc.defaultValue.cardinality === 'record') return; var dv = dc.defaultValue; T.resp[id] = dv.cardinality === 'single' ? (dc.baseType === 'identifier' ? [String(dv.value)] : String(dv.value)) : dv.value.map(String); T.pre.push(id + ' = ' + show(dv)); });
  T.t0 = Date.now();
  T.log.push({ k: 'start', pre: T.pre.slice(), why: why || '', values: T.ses ? T.ses.templateValues : {}, locks: Object.assign({}, T.locks), sig: sig.map(function (s) { return fromSignal(s, d); }), shuffled: shuffled, draw: T.draws });
  if (T.draws >= 6 && Object.keys(T.locks).length && T.unsat) done('p3');
}
function redraw() { T.seed = T.seed * 7 % 2147483 + 13; T.draws++; start('drawn'); return 'Drawn again (draw ' + T.draws + '). ' + valuesWords() + (T.unsat ? ' The condition could not be met.' : ''); }
function valuesWords() { var v = T.ses ? T.ses.templateValues : {}, ids = Object.keys(v); return ids.length ? ids.map(function (id) { return id + ' = ' + show(v[id]) + (T.locks[id] !== undefined && !T.unsat ? ' (fixed)' : ''); }).join(', ') + '.' : ''; }

/* what was answered, as values for the engine; `raw` keeps typed text as text, for the check on a pattern */
function values(raw) {
  var out = {}, decl = QtiRp.readDeclarations(T.root, []);
  interactions(T.root).forEach(function (it) { var id = it.attributes['response-identifier'], dc = decl.get(id), r = T.resp[id]; if (!dc || it.name === 'qti-end-attempt-interaction') return;
    if (Array.isArray(r)) out[id] = !r.length ? null : dc.cardinality === 'single' ? V1(dc.baseType, r[0]) : { cardinality: dc.cardinality, baseType: dc.baseType, value: r.slice() };
    else { var t = String(r == null ? '' : r).trim(); if (!t) out[id] = null; else if (raw) out[id] = V1('string', t); else if (dc.baseType === 'integer' || dc.baseType === 'float') { var n = Number(t.replace(',', '.')); out[id] = isNaN(n) || (dc.baseType === 'integer' && n % 1) ? null : V1(dc.baseType, n); } else out[id] = V1(dc.baseType, t); } });
  return out;
}
function choiceText(it, id) { var c = kidsE(it, 'qti-simple-choice').filter(function (x) { return x.attributes.identifier === id; })[0], t = c ? textOf(c).trim() : ''; return t || (c && all(c, 'img').length ? 'the picture' : id); }
function answerWords() { var parts = interactions(T.root).filter(function (it) { return it.name !== 'qti-end-attempt-interaction'; }).map(function (it) { var r = T.resp[it.attributes['response-identifier']]; if (Array.isArray(r)) return r.length ? r.map(function (id) { return q(choiceText(it, id)); }).join(' and ') : 'nothing'; return String(r || '').trim() ? q(String(r).trim()) : 'nothing'; }); return parts.join('; '); }
function shortText(el) { var t = textOf(el).replace(/\s+/g, ' ').trim(); return t.length > 46 ? t.slice(0, 44) + '…' : t; }
function fbKind(el) { return el.name === 'qti-modal-feedback' ? 'pop-up' : el.name === 'qti-feedback-inline' ? 'remark in the text' : 'block'; }
function feedbacks(root) { var out = []; walk(root, function (e) { if (e.name === 'qti-modal-feedback' || e.name === 'qti-feedback-block' || e.name === 'qti-feedback-inline') out.push(e); }); return out; }
/* the player's part: a feedback shows when its outcome holds its identifier (or does not, for show-hide="hide") */
/* show-feedback="false" counts after the last attempt only, and not for an adaptive question that may be looked back at
   (info§7.19.1-7.19.3, ADR 0033 addition of 2026-12-04) */
function fbOff() { return !!T.ses && T.state !== 'open' && !T.sc.feedback && !(adaptive() && T.sc.review); }
function holds(el, outcomes) {
  var v = outcomes[el.attributes['outcome-identifier']], has = v != null && v.cardinality !== 'record' && (v.cardinality === 'single' ? [v.value] : v.value).some(function (s) { return String(s) === el.attributes.identifier; });
  return el.attributes['show-hide'] === 'hide' ? !has : has;
}
function visible(el) {
  if (!T.ses) return false;
  /* before the first attempt, and after the last one when feedback is off: no pop-up, and the text as at the start of an
     attempt, which is what the starting values of the results show */
  if (!T.attempts.length || fbOff()) return el.name !== 'qti-modal-feedback' && holds(el, T.first || {});
  return holds(el, T.ses.outcomes);
}
function validityWords(x) {
  var n = x.got, lim = x.limit;
  return x.constraint === 'min-choices' ? 'The answer has ' + plural(n, 'choice') + '; the question asks at least ' + lim + '.' : x.constraint === 'max-choices' ? 'The answer has ' + plural(n, 'choice') + '; the question allows at most ' + lim + '.' : x.constraint === 'pattern-mask' ? 'The answer does not have the form the question asks.' : x.constraint === 'required' ? 'This part must be answered.' : 'The answer has ' + n + '; the question asks at least ' + lim + '.';
}
function handIn(endRid) {
  if (!T.ses || T.state !== 'open') return 'This sitting is closed. Start again with Shift+F5.';
  var d = S.by[T.path], vals = values(false), inv = endRid ? [] : validity(T.root, values(true)), answers = answerWords();
  T.msgs = {};
  if (!endRid && T.sc.validate && inv.length) { inv.forEach(function (x) { T.msgs[x.response] = x; }); T.log.push({ k: 'refused', inv: inv, answers: answers }); if (inv.some(function (x) { return x.constraint === 'min-choices'; })) done('p5'); return 'Not handed in. ' + validityWords(inv[0]) + ' The student sees: ' + (inv[0].message ? q(inv[0].message) : 'the player’s own words') + '.'; }
  if (!endRid && !T.sc.skip && Object.keys(vals).every(function (k) { return vals[k] === null; })) { T.log.push({ k: 'refused', skip: true, answers: answers }); return 'Not handed in: this sitting does not allow skipping, and nothing is answered.'; }
  if (endRid) vals[endRid] = V1('boolean', true);
  var before = Object.assign({}, T.ses.outcomes), from = T.events.length, res;
  var td = T.root.attributes['time-dependent'] === 'true', secs = Math.round((Date.now() - T.t0) / 100) / 10; T.t0 = Date.now();
  try { res = td ? T.ses.submit(vals, { duration: secs }) : T.ses.submit(vals); } catch (e) { T.log.push({ k: 'crash', text: e.message || String(e) }); return 'The rules of this question could not run: ' + (e.message || e); }
  T.attempts.push(vals);
  var sig = []; try { sig = QtiRp.previewSignals(T.root, { attempts: T.attempts, random: QtiRp.seededRandom(T.seed), variables: ctxValues(), lockedTemplateValues: lockValues(T.root) }); } catch (e) { /* the attempt itself ran */ }
  if (res.closed) T.state = 'closed';
  var fb = feedbacks(T.root).map(function (el) { var p = paths(d).of.get(elAt(d, pathIn(el))) || pathIn(el), s = sig.filter(function (x) { return x.kind === 'feedback-not-shown' && x.path === p; })[0]; return { path: p, kind: fbKind(el), text: shortText(el), shown: visible(el), outcome: el.attributes['outcome-identifier'], identifier: el.attributes.identifier, hide: el.attributes['show-hide'] === 'hide', sig: s || null }; });
  var score = res.outcomes.SCORE, right = score != null && score.value > 0;
  T.hist.push(endRid ? 'hint' : right ? 'right' : 'wrong');
  T.log.push({ k: 'attempt', n: res.attempt, counted: res.counted, hint: !!endRid, answers: answers, inv: inv, before: before, outcomes: res.outcomes, ev: T.events.slice(from), fb: fb, nullScore: sig.some(function (x) { return x.kind === 'null-score'; }), closed: res.closed, num: T.ses.numAttempts, status: T.ses.completionStatus, duration: td ? T.ses.duration : null, messages: res.messages || [], fbOff: fbOff() });
  var shown = fb.filter(function (f) { return f.shown; });
  return (endRid ? 'Hint asked; it does not count as an attempt. ' : 'Attempt ' + T.ses.numAttempts + ' handed in. ') + 'Score ' + show(score) + '. ' + (shown.length ? 'Shown: ' + shown.map(function (f) { return f.kind + ' ' + q(f.text); }).join(', ') + '.' : 'No feedback shown.') + (res.closed ? ' The sitting is closed.' : '');
}
/* the path of an element of the sitting's copy: the copy has the same shape as the document, so the same path */
function pathIn(el) { if (!T.pm || T.pmRoot !== T.root) { T.pm = new Map(); T.pmRoot = T.root; QtiRp.buildPaths(T.root).forEach(function (steps, e) { T.pm.set(e, QtiRp.pathToString({ steps: steps })); }); } return T.pm.get(el); }
function p1check() { var h = T.hist.filter(function (x) { return x !== 'hint'; }); if (T.path === 'items/high-tide.xml' && h.length >= 3 && h.slice(0, 2).every(function (x) { return x === 'wrong'; }) && h[2] === 'right' && T.state === 'solution') done('p1'); }
/* the trace of one attempt, in words: which condition took which branch, and what was stored */
function traceWords(entry, d) {
  var out = [];
  entry.ev.forEach(function (e) {
    var src = e.source ? 'standard scoring ' + e.source.replace(/^.*\//, '').replace(/\.xml$/, '') : '', el = e.source ? null : elAt(d, e.path);
    if (e.kind === 'branch') { var tk = e.takenPath && !e.source ? elAt(d, e.takenPath) : null; out.push({ t: tk ? 'Took: ' + R(tk) : e.taken ? (src ? src + ': ' : '') + 'took the ' + q(e.taken) + ' branch' : 'No branch applied' + (el ? ': ' + R(el) : src ? ' (' + src + ')' : ''), qn: e.path }); }
    else if (e.kind === 'rule' && e.assigned) out.push({ t: 'Stored: ' + (e.assigned.target === 'correct-response' ? 'the right answer of ' : '') + e.assigned.variable + ' := ' + showQ(e.assigned.value), qn: e.element + (src ? ' · ' + src : '') });
    else if (e.kind === 'exit') out.push({ t: 'Stopped here', qn: e.element });
  });
  return out;
}
