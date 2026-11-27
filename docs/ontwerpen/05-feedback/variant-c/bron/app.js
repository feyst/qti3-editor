/* Step 5, variant C: "Write it where the student sees it". The Show states of the page are the place where feedback is made:
   pick a situation, see what that student sees, insert feedback that belongs to it. The condition is a sentence with fields. */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function svg(id) { return '<svg class="i" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
function byId(id) { return document.getElementById(id); }
var win = $('#win'), page = $('#page');
function sayLive(t) { var l = $('#live'); l.textContent = ''; setTimeout(function () { l.textContent = t; }, 30); }
function tell(t) { sayLive(t); $('#sb-msg').textContent = t; }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function clone(x) { return JSON.parse(JSON.stringify(x)); }
var DONE = {}; function done(k) { DONE[k] = 1; $$('#path li').forEach(function (l) { l.classList.toggle('done', !!DONE[l.dataset.s]); }); }

/* ---------- updating in place: nodes stay, so the focus stays ---------- */
function nodeKey(n) { return n.nodeType === 1 ? (n.id || '') : ''; }
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.parentNode.replaceChild(b, a); return; }
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  var i, n; for (i = a.attributes.length - 1; i >= 0; i--) { n = a.attributes[i].name; if (!b.hasAttribute(n)) a.removeAttribute(n); }
  for (i = 0; i < b.attributes.length; i++) if (a.getAttribute(b.attributes[i].name) !== b.attributes[i].value) a.setAttribute(b.attributes[i].name, b.attributes[i].value);
  var typing = a === document.activeElement && S.dirty;
  if (a.tagName === 'INPUT') { if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.hasAttribute('checked'); else if (!typing && a.value !== (b.getAttribute('value') || '')) a.value = b.getAttribute('value') || ''; return; }
  if (a.isContentEditable && a === document.activeElement) return;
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
var D = { docs: [], cur: 0 }, M, S = { sel: null, sit: 'author', view: 'page', undo: null, dirty: false, dock: 'problems', tryOn: null }, H = {};
function uid(p) { M.n = (M.n || 0) + 1; return p + M.n; }
function snap() { S.undo = JSON.stringify(D); }
function qs() { return M.blocks.filter(function (b) { return b.k === 'q'; }); }
function q(rid) { return qs().filter(function (x) { return x.rid === rid; })[0]; }
function hints() { return M.blocks.filter(function (b) { return b.k === 'hint'; }); }
function qName(x) { return 'question ' + (qs().indexOf(x) + 1); }
function fb(id) { return M.fbs.filter(function (f) { return f.id === id; })[0]; }
function choiceText(x, id) { var c = (x.choices || []).filter(function (z) { return z.id === id; })[0]; return c ? c.text : id; }
function FB() { return 'FEEDBACK'; }
/* a condition in the author's words -> the outcome and the value the file uses. Nobody types these. */
function markOf(c) {
  if (c.k === 'choice') return { out: 'FEEDBACK_' + c.r, id: c.id };
  if (c.k === 'hint') return { out: 'FEEDBACK', id: 'HINT_' + c.h };
  if (c.k === 'mark') return { out: c.out || 'FEEDBACK', id: c.id };
  if (c.k === 'score') return { out: FB(), id: 'SCORE_' + (c.op === 'gte' ? 'AT_LEAST_' : 'BELOW_') + String(c.n).replace('.', '_') };
  return { out: FB(), id: c.r + '_' + { right: 'RIGHT', wrong: 'WRONG', none: 'EMPTY', answered: 'ANSWERED' }[c.k] };
}
function condWords(c) {
  var x = c.r && q(c.r), h = c.h && hints().filter(function (z) { return z.rid === c.h; })[0];
  if (c.k === 'score') return 'the score is ' + (c.op === 'gte' ? 'at least ' : 'less than ') + c.n;
  if (c.k === 'hint') return 'the student pressed “' + (h ? h.title : c.h) + '”';
  if (c.k === 'mark') return 'the rules mark “' + (c.label || c.id) + '”';
  if (!x) return 'a question that is gone';
  return 'the answer to ' + qName(x) + ' is ' + (c.k === 'choice' ? '“' + choiceText(x, c.id) + '”' : { right: 'right', wrong: 'wrong', none: 'not given', answered: 'given' }[c.k]);
}
function kindWords(f) { return { modal: 'message after handing in', block: 'block on the page', inline: 'in the line of text' }[f.kind]; }
function fbWords(f) { return 'shown ' + (f.hide ? 'unless ' : 'when ') + condWords(f.cond); }

/* ---------- the rules: scoring (ADR 0029), then feedback, then hints and the finish ---------- */
function testOf(x) { return x.tol ? X('qti-equal', { 'tolerance-mode': 'absolute', tolerance: String(x.tol) }, [vCorrect(x.rid), vVar(x.rid)]) : X('qti-match', {}, [vVar(x.rid), vCorrect(x.rid)]); }
function addMark(out, id) { return { k: 'set', id: out, e: X('qti-multiple', {}, [vVar(out), vBase('identifier', id)]) }; }
function iff(e, rules) { return { k: 'cond', branches: [{ t: 'if', e: e, rules: rules }] }; }
function condExpr(c) {
  var x = q(c.r), nn = function (r) { return X('qti-not', {}, [X('qti-is-null', {}, [vVar(r)])]); };
  if (c.k === 'right') return testOf(x);
  if (c.k === 'wrong') return X('qti-and', {}, [nn(c.r), X('qti-not', {}, [testOf(x)])]);
  if (c.k === 'none') return X('qti-is-null', {}, [vVar(c.r)]);
  if (c.k === 'answered') return nn(c.r);
  if (c.k === 'score') return X(c.op === 'gte' ? 'qti-gte' : 'qti-lt', {}, [vVar('SCORE'), vBase('float', c.n)]);
  return null;
}
function usedConds() { var seen = {}, out = []; M.fbs.forEach(function (f) { var m = markOf(f.cond), k = m.out + '/' + m.id; if (!seen[k] && (f.cond.k !== 'choice' || !seen['c/' + f.cond.r])) { seen[k] = 1; if (f.cond.k === 'choice') seen['c/' + f.cond.r] = 1; out.push(f.cond); } }); return out; }
function feedbackRules() {
  var out = [], conds = usedConds().filter(function (c) { return c.k !== 'hint' && c.k !== 'mark' && (c.k === 'score' || q(c.r)); });
  conds.forEach(function (c) { if (c.k === 'choice') out.push({ k: 'set', id: 'FEEDBACK_' + c.r, e: vVar(c.r) }); else if (c.k !== 'right' && c.k !== 'wrong' || q(c.r).correct.length) out.push(iff(condExpr(c), [addMark(markOf(c).out, markOf(c).id)])); });
  /* with hint buttons (ADR 0029 §2a) outcomes are kept between attempts and asking for a hint is an attempt too:
     feedback about the answers is only worked out when the student hands in, which is also what finishes the item */
  return M.adaptive && hints().length && out.length ? [iff(noHint(), out)] : out;
}
function noHint() { var nots = hints().map(function (h) { return X('qti-or', {}, [X('qti-is-null', {}, [vVar(h.rid)]), X('qti-not', {}, [vVar(h.rid)])]); }); return nots.length > 1 ? X('qti-and', {}, nots) : nots[0]; }
function scoringRules() { var out = [{ k: 'set', id: 'SCORE', e: vBase('float', 0) }]; qs().forEach(function (x) { if (x.correct.length) out.push(iff(testOf(x), [{ k: 'set', id: 'SCORE', e: X('qti-sum', {}, [vVar('SCORE'), vBase('float', 1)]) }])); }); return out; }
function finishRules() {
  var hs = hints(), out = []; if (!M.adaptive || !hs.length) return out;
  hs.forEach(function (h) { out.push(iff(vVar(h.rid), [addMark('FEEDBACK', 'HINT_' + h.rid)])); });
  out.push(iff(noHint(), [{ k: 'set', id: 'completionStatus', e: vBase('identifier', 'completed') }])); return out;
}
/* groups of the Rules tab; in own rules there is one group, and it is the author's */
function ruleGroups() { if (M.mode === 'own') return [{ name: 'Your own rules', rules: M.own }]; return [{ name: 'Scoring', note: 'from the Points tab', rules: scoringRules() }, { name: 'Feedback', note: 'from the feedback on the page; kept by the editor', rules: feedbackRules() }, { name: 'Hints and finishing', note: 'for an adaptive item', rules: finishRules() }].filter(function (g) { return g.rules.length; }); }
function allRules() { var out = []; ruleGroups().forEach(function (g) { out = out.concat(g.rules); }); return out; }
function template() { return M.mode === 'standard' && !M.adaptive && !M.fbs.length && qs().length === 1 && qs()[0].rid === 'RESPONSE' && !qs()[0].tol ? 'match_correct' : ''; }
/* the marks the rules can set: every "X := the list X, NAME" in them */
function marksInRules() { var out = []; walkRules(allRules(), function (r) { if (r.k === 'set' && r.e && r.e.q === 'qti-multiple' && r.e.ops.length === 2 && r.e.ops[0] && r.e.ops[0].q === 'qti-variable' && r.e.ops[0].at.identifier === r.id && r.e.ops[1] && r.e.ops[1].q === 'qti-base-value') out.push({ out: r.id, id: r.e.ops[1].at.value }); if (r.k === 'set' && r.e && r.e.q === 'qti-variable' && r.id === 'FEEDBACK_' + r.e.at.identifier && q(r.e.at.identifier)) (q(r.e.at.identifier).choices || []).forEach(function (c) { out.push({ out: r.id, id: c.id }); }); }); return out; }
function outcomes() {
  var out = [{ id: 'SCORE', card: 'single', bt: 'float' }], seen = { SCORE: 1 }, add = function (id, card) { if (!seen[id]) { seen[id] = 1; out.push({ id: id, card: card || 'multiple', bt: 'identifier' }); } };
  walkRules(allRules(), function (r) { if (r.k === 'set' && r.id !== 'completionStatus') add(r.id, /^FEEDBACK_/.test(r.id) && q(r.id.slice(9)) ? q(r.id.slice(9)).card : 'multiple'); });
  M.fbs.forEach(function (f) { add(markOf(f.cond).out); }); return out;
}
function envNew() { var e = { q: {}, decl: {}, vars: {}, defaults: {}, typeOfVar: function (id) { var x = e.q[id] || e.decl[id]; return x ? { c: x.card, b: x.bt } : null; }, nameOf: function (id, tag) { var x = q(id); return x ? (tag === 'qti-variable' ? 'the answer to ' : '') + qName(x) : id || '…'; } }; qs().forEach(function (x) { e.q[x.rid] = x; }); hints().forEach(function (h) { e.q[h.rid] = { rid: h.rid, card: 'single', bt: 'boolean', correct: [] }; }); outcomes().forEach(function (o) { e.decl[o.id] = o; }); return e; }
/* the item session (ADR 0033): steps = attempts; an adaptive item keeps its outcomes, another one starts again every time */
function runSession(steps) {
  var env = envNew(), reset = function () { outcomes().forEach(function (o) { env.vars[o.id] = o.bt === 'float' ? val('single', 'float', 0) : null; }); }, log = [], closed = false; reset();
  steps.forEach(function (st, i) {
    if (closed) return; if (!M.adaptive) reset();
    qs().forEach(function (x) { env.vars[x.rid] = parseVal(x.card, x.bt, (st.ans || {})[x.rid]); });
    hints().forEach(function (h) { env.vars[h.rid] = val('single', 'boolean', st.press === h.rid); });
    runRules(allRules().map(function (r, k) { return Object.assign({ uid: 'x' + k }, r); }), env, {});
    closed = M.adaptive ? !!(env.vars.completionStatus && env.vars.completionStatus.v === 'completed') : true;
    log.push({ score: env.vars.SCORE ? env.vars.SCORE.v : 0, closed: closed, press: st.press });
  });
  return { vars: env.vars, log: log, closed: closed, ran: steps.length > 0 };
}
function visible(f, res) { var m = markOf(f.cond), v = res.vars[m.out], has = !!v && (Array.isArray(v.v) ? v.v.indexOf(m.id) >= 0 : v.v === m.id); if (f.kind === 'modal' && !res.ran) return false; return f.hide ? !has : has; }
/* the situations follow from the item: one for every condition that feedback uses, and the plain ones per question */
function answersFor(c) {
  var ans = {}, x = c.r && q(c.r), right = function (z) { return z.correct.join(';'); }, wrong = function (z) { var w = (z.choices || []).filter(function (ch) { return z.correct.indexOf(ch.id) < 0; })[0]; return w ? w.id : z.bt === 'float' ? String((+z.correct[0] || 0) + 99) : 'x'; };
  if (c.k === 'right') ans[c.r] = right(x); else if (c.k === 'wrong') ans[c.r] = wrong(x); else if (c.k === 'choice') ans[c.r] = c.id; else if (c.k === 'answered') ans[c.r] = right(x) || wrong(x);
  else if (c.k === 'score') qs().forEach(function (z) { ans[z.rid] = c.op === 'gte' ? right(z) : ''; });
  return c.k === 'hint' ? [{ press: c.h }] : c.k === 'mark' ? null : [{ ans: ans }];
}
function situations() {
  var out = [{ id: 'author', name: 'Author (everything)' }, { id: 'before', name: 'Before answering', steps: [] }], seen = {}, add = function (c) { var k = JSON.stringify(c); if (seen[k]) return; seen[k] = 1; var st = answersFor(c); out.push({ id: 's' + out.length, name: cap(condWords(c)).replace(/^The answer to q/, 'Q').replace(/^The student pressed/, 'After').replace(/^The score is/, 'Score'), cond: c, steps: st, unknown: !st }); };
  qs().forEach(function (x) { if (x.correct.length) { add({ k: 'right', r: x.rid }); add({ k: 'wrong', r: x.rid }); } });
  M.fbs.forEach(function (f) { if (f.cond.k !== 'right' && f.cond.k !== 'wrong') add(f.cond); });
  (M.sits || []).forEach(add);
  return out;
}
function curSit() { return situations().filter(function (s) { return s.id === S.sit; })[0] || situations()[0]; }

/* ---------- problems ---------- */
function shownSomewhere(f) { return situations().some(function (s) { return s.steps && visible(f, runSession(s.steps)); }) !== !!0; }
function problems() {
  var out = [], marks = marksInRules();
  M.fbs.forEach(function (f) {
    var m = markOf(f.cond), go = 'fbt-' + f.id, set = marks.some(function (z) { return z.out === m.out && z.id === m.id; });
    if (!f.text.trim()) out.push({ sev: 'w', rule: 'AUTH-08', text: 'Feedback ' + fbWords(f) + ' is empty.', go: go, fb: f.id });
    if ((f.cond.k === 'right' || f.cond.k === 'wrong') && q(f.cond.r) && !q(f.cond.r).correct.length) out.push({ sev: 'w', rule: 'FB-01', text: 'Feedback ' + fbWords(f) + ' is never ' + (f.hide ? 'hidden' : 'shown') + ': ' + qName(q(f.cond.r)) + ' has no correct answer yet.', go: go, fb: f.id });
    else if (!set) out.push({ sev: 'w', rule: 'FB-01', text: 'Feedback ' + fbWords(f) + ' is ' + (f.hide ? 'always' : 'never') + ' shown: no rule sets this' + (M.mode === 'own' ? '. Add a feedback rule in the Rules tab.' : '.'), go: go, fb: f.id });
    if (f.cond.r && !q(f.cond.r)) out.push({ sev: 'e', rule: 'SHOW-01', text: 'Feedback belongs to a question that is gone.', go: go, fb: f.id });
  });
  if (M.adaptive && !/completionStatus/.test(JSON.stringify(allRules()))) out.push({ sev: 'w', rule: 'ADAPT-01', text: 'This item is adaptive but no rule finishes it: students can never be done. ' + (M.mode === 'own' ? 'Add a rule that sets completionStatus to completed.' : 'Insert a hint button, or switch adaptive off (Item).'), go: 'view-rules' });
  if (M.mode === 'own') out.push({ sev: 'n', rule: 'ADR 0029', text: 'Scoring is custom: feedback rules are added at the end of your rules, and from then on they are yours.', go: 'view-rules' });
  var rank = { e: 0, w: 1, n: 2, h: 3 }; return out.sort(function (a, b) { return rank[a.sev] - rank[b.sev]; });
}

/* ---------- the page ---------- */
function fS(id, v, opts, label, fn) { H[id] = fn; return '<select class="sf" id="' + id + '" aria-label="' + esc(label) + '">' + opts.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(v) === String(p[0]) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'; }
function fN(id, v, label, fn) { H[id] = fn; return '<input class="sf" type="number" id="' + id + '" value="' + v + '" min="0" step="0.5" aria-label="' + esc(label) + '">'; }
function fT(id, v, label, fn) { H[id] = fn; return '<input class="sf" type="text" id="' + id + '" value="' + esc(v) + '" aria-label="' + esc(label) + '" autocomplete="off">'; }
/* the condition as a sentence: one i18n key per kind of subject, the fields are its placeholders */
var SENT = { 'fb.when.answer': 'Shown {showHide} {subject} {answerIs}, as a {kind}.', 'fb.when.score': 'Shown {showHide} {subject} {scoreIs} {points}, as a {kind}.', 'fb.when.button': 'Shown {showHide} the student pressed {subject}, as a {kind}.', 'fb.when.rules': 'Shown {showHide} {subject} {mark}, as a {kind}.', 'fb.when.choice': 'Shown when the student chose this answer.' };
function fill(key, parts) { return SENT[key].replace(/\{(\w+)\}/g, function (m, n) { return parts[n] == null ? m : parts[n]; }); }
function subjects() { return qs().map(function (x) { return ['q:' + x.rid, 'the answer to ' + qName(x)]; }).concat([['score', 'the score']]).concat(hints().map(function (h) { return ['h:' + h.rid, '“' + h.title + '”']; })).concat(M.mode === 'own' || marksInRules().some(isOwnMark) ? [['rules', 'the rules mark']] : []); }
function isOwnMark(m) { return !/^(FEEDBACK_|HINT_)/.test(m.id) && !/^FEEDBACK_.+/.test(m.out) && !(/_(RIGHT|WRONG|EMPTY|ANSWERED)$/.test(m.id) && q(m.id.replace(/_[A-Z]+$/, ''))) && !/^SCORE_(AT_LEAST|BELOW)_/.test(m.id); }
function setSubject(f, v) {
  var p = v.split(':');
  if (p[0] === 'q') f.cond = { k: q(p[1]).correct.length ? 'right' : 'answered', r: p[1] }; else if (p[0] === 'score') f.cond = { k: 'score', op: 'gte', n: Math.max(1, qs().length) }; else if (p[0] === 'h') f.cond = { k: 'hint', h: p[1] };
  else { var m = marksInRules().filter(isOwnMark)[0]; if (!m) return { err: 'Your rules set no mark yet. Add a feedback rule in the Rules tab first.' }; f.cond = { k: 'mark', id: m.id, out: m.out, label: (M.labels || {})[m.id] }; }
  return ensureRule(f);
}
/* in own rules the editor does not rewrite anything: a rule that is missing is added at the end, and said */
function ensureRule(f) {
  if (M.mode !== 'own') return ''; var m = markOf(f.cond); if (marksInRules().some(function (z) { return z.out === m.out && z.id === m.id; })) return '';
  if (f.cond.k === 'mark' || f.cond.k === 'hint') return '';
  M.own.push(f.cond.k === 'choice' ? { k: 'set', id: m.out, e: vVar(f.cond.r) } : iff(condExpr(f.cond), [addMark(m.out, m.id)])); stamp(M.own);
  return ' A rule for “' + condWords(f.cond) + '” was added at the end of your own rules; it is yours now (Rules tab).';
}
function stamp(rules) { walkRules(rules, function (r) { if (!r.uid) r.uid = uid('r'); }); }
function whenSentence(f) {
  var c = f.cond, id = f.id, x = c.r && q(c.r), P = { showHide: fS('w-sh-' + id, f.hide ? 'hide' : 'show', [['show', 'when'], ['hide', 'unless']], 'Shown when or unless', function (v) { f.hide = v === 'hide'; return v === 'hide' ? 'Shown all the time, except in this case.' : ''; }),
    subject: fS('w-su-' + id, c.k === 'score' ? 'score' : c.k === 'hint' ? 'h:' + c.h : c.k === 'mark' ? 'rules' : 'q:' + c.r, subjects(), 'What it depends on', function (v) { return setSubject(f, v); }),
    kind: f.at && f.at.choice ? '<span class="fix">line inside the answer</span>' : fS('w-ki-' + id, f.kind, [['modal', 'message after handing in'], ['block', 'block on the page'], ['inline', 'part of the line of text']], 'How it is shown', function (v) { return setKind(f, v); }) };
  if (f.at && f.at.choice) return fill('fb.when.choice', P);
  if (c.k === 'score') { P.scoreIs = fS('w-op-' + id, c.op, [['gte', 'is at least'], ['lt', 'is less than']], 'Compared how', function (v) { c.op = v; return ensureRule(f); }); P.points = fN('w-n-' + id, c.n, 'Points', function (v) { if (!(+v >= 0)) return { err: 'A number of points.' }; c.n = +v; return ensureRule(f); }); return fill('fb.when.score', P); }
  if (c.k === 'hint') return fill('fb.when.button', P);
  if (c.k === 'mark') { P.mark = fS('w-mk-' + id, c.out + '/' + c.id, marksInRules().filter(isOwnMark).map(function (m) { return [m.out + '/' + m.id, '“' + ((M.labels || {})[m.id] || m.id) + '”']; }), 'Which mark', function (v) { var p = v.split('/'); c.out = p[0]; c.id = p[1]; c.label = (M.labels || {})[p[1]]; }); return fill('fb.when.rules', P); }
  P.answerIs = fS('w-is-' + id, c.k === 'choice' ? 'c:' + c.id : c.k, (x && x.correct.length ? [['right', 'is right'], ['wrong', 'is wrong']] : []).concat([['none', 'is not given'], ['answered', 'is given']]).concat(x && x.choices ? x.choices.map(function (ch) { return ['c:' + ch.id, 'is “' + ch.text + '”']; }) : []), 'The answer is', function (v) { f.cond = v.indexOf('c:') === 0 ? { k: 'choice', r: c.r, id: v.slice(2) } : { k: v, r: c.r }; return ensureRule(f); });
  return fill('fb.when.answer', P);
}
function setKind(f, v) { f.kind = v; if (v === 'modal') { f.at = null; return 'A message after handing in: it has no place on the page, so it stands in the list at the bottom. The player decides how it looks.'; } if (!f.at || f.at.choice) f.at = { after: lastBlockId() }; if (v === 'inline') { f.at = { after: lineHost(f.at.after) }; return 'Part of the line of text, at the end of that paragraph: no paragraphs or lists inside it.'; } return ''; }
/* an inline feedback needs a line of text to stand in: this paragraph, or the nearest one above */
function lineHost(id) { var i = M.blocks.findIndex(function (b) { return b.id === id; }); for (; i >= 0; i--) if (!(M.blocks[i].k === 'q' && M.blocks[i].choices)) return M.blocks[i].id; return M.blocks[0].id; }
function lastBlockId() { var b = M.blocks.filter(function (x) { return x.id === S.sel; })[0] || (S.sel && fb(S.sel) && fb(S.sel).at && M.blocks.filter(function (x) { return x.id === fb(S.sel).at.after; })[0]); return (b || M.blocks[M.blocks.length - 1]).id; }
function fbLabel(f) { return 'Feedback, ' + (f.at && f.at.choice ? 'line inside the answer “' + choiceText(q(f.at.choice[0]), f.at.choice[1]) + '”' : kindWords(f)) + ', ' + fbWords(f) + ': ' + (f.text.trim() || 'empty'); }
function fbHtml(f, res, student) {
  var vis = !student || visible(f, res), id = f.id, sel = S.sel === id;
  if (student && !vis) return '<p class="hiddenline" id="fbh-' + id + '"><button class="kbtn quiet" type="button" id="fbo-' + id + '" data-showall="1">Not shown in this situation: feedback ' + esc(fbWords(f)) + '. Show everything</button></p>';
  var text = '<div class="fbtext ph" id="fbt-' + id + '" data-fbt="' + id + '" contenteditable="true" role="textbox" aria-multiline="true" aria-label="' + esc('Text of the feedback ' + fbWords(f)) + '" data-ph="Type what the student reads">' + esc(f.text) + '</div>';
  if (student) return '<div class="obj fbo shown ' + f.kind + '" id="fbo-' + id + '" data-fb="' + id + '" tabindex="0" role="group" aria-label="' + esc(fbLabel(f)) + '">' + (f.kind === 'modal' ? '<div class="mtitle">' + esc(f.title || 'Message') + '</div>' : '') + text + '</div>';
  return '<div class="obj fbo' + (sel ? ' is-sel' : '') + ' ' + f.kind + '" id="fbo-' + id + '" data-fb="' + id + '" tabindex="0" role="group" aria-roledescription="feedback" aria-label="' + esc(fbLabel(f)) + '"><span class="otab" aria-hidden="true">' + svg('i-fb') + 'Feedback · ' + esc(fbWords(f)) + '</span><p class="sentence" role="group" aria-label="When it is shown, as a sentence with fields" id="sen-' + id + '">' + whenSentence(f) + '</p>' + (f.kind === 'modal' ? '<p class="mrow"><label for="w-ti-' + id + '">Title of the message</label> ' + fT('w-ti-' + id, f.title || '', 'Title of the message', function (v) { f.title = v; }) + '</p>' : '') + text + '</div>';
}
function inlineHtml(f, res, student) { var vis = !student || visible(f, res); if (student && !vis) return ''; return '<span class="fbi' + (S.sel === f.id ? ' is-sel' : '') + (student ? ' shown' : '') + '" id="fbo-' + f.id + '" data-fb="' + f.id + '">' + (student ? '' : '<span class="fbtag" aria-hidden="true">' + svg('i-fb') + (f.at.choice ? 'if chosen' : esc(fbWords(f))) + '</span>') + '<span class="fbtext ph" id="fbt-' + f.id + '" data-fbt="' + f.id + '" contenteditable="true" role="textbox" aria-label="' + esc(fbLabel(f).split(':')[0]) + '" data-ph="feedback">' + esc(f.text) + '</span></span>'; }
function renderPage() {
  var sit = curSit(), student = sit.id !== 'author', res = student && sit.steps ? runSession(sit.steps) : { vars: {}, ran: false }, h = '', ans = student && sit.steps && sit.steps.length ? sit.steps[sit.steps.length - 1].ans || {} : {};
  if (S.tryOn) { setHtml(page, tryHtml()); return; }
  if (student) h += '<div class="banner" id="banner" role="note"><b>Showing as: ' + esc(sit.name) + '.</b> ' + (sit.unknown ? 'The editor cannot make up answers for this one: use Try it. ' : '') + 'Editor labels are hidden; you can keep typing, and feedback you insert now belongs to this situation. <button class="kbtn" type="button" id="showall" data-showall="1">Show everything</button></div>';
  h += '<h2 class="ptitle2" id="pt">' + esc(M.title) + '</h2>';
  M.blocks.forEach(function (b) {
    var inl = M.fbs.filter(function (f) { return f.kind === 'inline' && f.at && f.at.after === b.id; }).map(function (f) { return ' ' + inlineHtml(f, res, student); }).join('');
    if (b.k === 'p') h += '<p class="blk" id="' + b.id + '" data-blk="' + b.id + '" tabindex="0">' + esc(b.text) + inl + '</p>';
    if (b.k === 'hint') h += '<p class="blk" id="' + b.id + '" data-blk="' + b.id + '" tabindex="0">' + esc(b.text) + ' <span class="eachip' + (student && sit.steps && sit.steps.some(function (s) { return s.press === b.rid; }) ? ' pressed' : '') + '">' + esc(b.title) + '</span>' + inl + '</p>';
    if (b.k === 'q') {
      var x = b; h += '<div class="obj' + (S.sel === x.id ? ' is-sel' : '') + '" id="' + x.id + '" data-blk="' + x.id + '" tabindex="0" role="group" aria-roledescription="question" aria-label="' + esc(cap(qName(x)) + ': ' + x.label + '. ' + M.fbs.filter(function (f) { return f.cond.r === x.rid; }).length + ' pieces of feedback.') + '">' + (student ? '' : '<span class="otab" aria-hidden="true">' + cap(qName(x)) + ' · ' + (x.choices ? 'choice' : 'answer box') + '</span>') + '<p class="prompt">' + esc(x.label) + '</p>';
      if (x.choices) h += '<ul class="choices">' + x.choices.map(function (c) { var f = M.fbs.filter(function (z) { return z.at && z.at.choice && z.at.choice[0] === x.rid && z.at.choice[1] === c.id; })[0], on = ans[x.rid] === c.id; return '<li class="' + (on ? 'on' : '') + '"><span class="radio" aria-hidden="true">' + (on ? '◉' : '○') + '</span><span>' + esc(c.text) + (!student && x.correct.indexOf(c.id) >= 0 ? ' <span class="ok-t">' + svg('i-check') + 'correct</span>' : '') + (on ? '<span class="sr"> (chosen in this situation)</span>' : '') + (f ? ' ' + inlineHtml(f, res, student) : '') + '</span></li>'; }).join('') + '</ul>';
      else h += '<p><span class="abox">' + esc(ans[x.rid] || '') + '</span>' + (student ? '' : ' <span class="muted">correct: ' + esc(x.correct.join(', ')) + (x.tol ? ' ± ' + x.tol : '') + '</span>') + inl + '</p>';
      h += '</div>';
    }
    M.fbs.forEach(function (f) { if (f.kind === 'block' && f.at && f.at.after === b.id) h += fbHtml(f, res, student); });
  });
  var modals = M.fbs.filter(function (f) { return f.kind === 'modal'; });
  if (modals.length) h += '<h3 class="msec" id="msec">' + (student ? 'After handing in, this student gets:' : 'Messages after handing in') + (student ? '' : ' <span class="muted">· not part of the page; the player shows them as a message</span>') + '</h3>' + modals.map(function (f) { return fbHtml(f, res, student); }).join('') + (student && !modals.some(function (f) { return visible(f, res); }) ? '' : '');
  setHtml(page, h);
}
/* the situation bar: the Show states of the page, made visible, and the place where feedback starts */
function renderBar() {
  var s = situations(); if (!s.some(function (z) { return z.id === S.sit; })) S.sit = 'author';
  setHtml($('#sitbar'), '<span class="sb-l" id="sit-l">Show as</span>' + s.map(function (z, i) { var n = z.steps ? M.fbs.filter(function (f) { return visible(f, runSession(z.steps)); }).length : 0; return '<button class="chip" type="button" role="radio" id="sit-' + z.id + '" data-sit="' + z.id + '" aria-checked="' + (S.sit === z.id) + '" tabindex="' + (S.sit === z.id ? 0 : -1) + '">' + esc(z.name) + (z.id !== 'author' && n ? ' <span class="cnt" aria-hidden="true">' + n + '</span><span class="sr">, ' + n + ' feedback shown</span>' : '') + '</button>'; }).join('') + '<button class="chip add" type="button" id="sit-new" tabindex="-1">' + svg('i-plus') + 'New situation…</button>');
  setHtml($('#ctx'), '<button class="tbtn" type="button" tabindex="-1" id="ins-fb" aria-haspopup="menu">' + svg('i-fb') + 'Insert feedback' + svg('i-chev-d').replace('class="i"', 'class="i" style="width:10px"') + '</button><button class="tbtn" type="button" tabindex="-1" id="try-btn" aria-pressed="' + !!S.tryOn + '">' + svg('i-play') + 'Try it</button>');
}

/* ---------- dock: every piece of feedback in this item, and where it is seen ---------- */
function renderDock() {
  var all = problems(), e = all.filter(function (p) { return p.sev === 'e'; }).length, w = all.filter(function (p) { return p.sev === 'w'; }).length, name = { e: 'Error', w: 'Warning', n: 'Note', h: 'Hint' }, sits = situations().filter(function (s) { return s.steps; });
  $$('.dtab').forEach(function (b) { var on = b.dataset.dock === S.dock; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  setHtml(byId('dt-fb'), 'Feedback (' + M.fbs.length + ')'); setHtml(byId('dt-pr'), 'Problems (' + (e + w) + ')');
  $('#probpanel').hidden = S.dock !== 'problems'; $('#fblist').hidden = S.dock !== 'feedback';
  setHtml($('#problems'), all.length ? all.map(function (p, i) { return '<li><span class="sev sev-' + (p.sev === 'e' || p.sev === 'w' ? p.sev : 'ok') + '">' + svg(p.sev === 'e' ? 'i-error' : p.sev === 'w' ? 'i-warn' : 'i-ok') + name[p.sev] + '</span><button type="button" id="prob-' + i + '" data-prob="' + i + '">' + esc(p.text) + '</button><span class="muted">' + p.rule + '</span></li>'; }).join('') : '<li><span class="sev sev-ok">' + svg('i-ok') + 'OK</span><span>No problems.</span><span></span></li>');
  setHtml($('#fblist'), M.fbs.length ? '<table class="fbtab" aria-label="All feedback in this item"><thead><tr><th scope="col">Shown</th><th scope="col">As</th><th scope="col">Text</th><th scope="col">Seen in</th></tr></thead><tbody>' + M.fbs.map(function (f) { var seen = sits.filter(function (s) { return visible(f, runSession(s.steps)); }).map(function (s) { return s.name; }); return '<tr><th scope="row"><button type="button" class="vname" id="fl-' + f.id + '" data-gofb="' + f.id + '">' + esc((f.hide ? 'unless ' : 'when ') + condWords(f.cond)) + '</button></th><td>' + (f.at && f.at.choice ? 'line inside the answer' : kindWords(f)) + '</td><td>' + (f.text.trim() ? esc(f.text.slice(0, 60)) : '<span class="warn-t">empty</span>') + '</td><td>' + (seen.length ? esc(seen.join(' · ')) : '<span class="warn-t">' + svg('i-warn') + 'no situation</span>') + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="muted" style="margin:6px 10px">No feedback yet. Choose a situation above the page and use Insert feedback.</p>');
  setHtml($('#sb-probs'), (e ? svg('i-error') : w ? svg('i-warn') : svg('i-ok')) + (e + w ? e + (e === 1 ? ' error' : ' errors') + ', ' + w + (w === 1 ? ' warning' : ' warnings') : 'No problems'));
}

/* ---------- the Rules tab of the scoring workbook (ADR 0034): feedback is a group of its own ---------- */
function ruleLine(r, env) { if (r.t) return (r.t === 'if' ? 'If ' : r.t === 'elif' ? 'Otherwise, if ' : 'Otherwise') + (r.t === 'else' ? '' : say(r.e, env)) + ':'; if (r.k === 'set') { var m = r.e && r.e.q === 'qti-multiple' && r.e.ops[1] && r.e.ops[1].q === 'qti-base-value' ? r.e.ops[1].at.value : null; return m ? 'Add the mark ' + m + ' to ' + r.id : 'Set ' + r.id + ' to ' + say(r.e, env); } return r.k; }
function renderRules() {
  var env = envNew(), n = 0, h = '<div class="shead"><div class="layer"><b>' + (M.mode === 'own' ? 'Your own rules decide the score.' : 'Standard scoring.') + '</b> ' + (M.mode === 'own' ? 'The editor does not change them. Feedback rules you add here come at the end.' : template() ? 'Written as the template <code>match_correct</code>. ' + 'As soon as the item gets feedback, the editor writes the same rules out (ADR 0014).' : 'The editor writes these rules from the Points tab and from the feedback on the page.') + '</div>' + (M.mode === 'own' ? '<button class="btn" type="button" id="add-fbrule">' + svg('i-plus') + 'Add a feedback rule…</button>' : '') + '</div><div class="wtabs" role="tablist" aria-label="Scoring workbook"><button class="wtab" role="tab" type="button" aria-selected="false" tabindex="-1" id="wt-p" data-off="1">Points</button><button class="wtab" role="tab" type="button" aria-selected="false" tabindex="-1" id="wt-v" data-off="1">Variables</button><button class="wtab" role="tab" type="button" aria-selected="true" tabindex="0" id="wt-r">Rules</button></div>';
  h += '<table class="rtab" aria-label="Rules, from top to bottom"><thead><tr><th scope="col">#</th><th scope="col">Rule</th><th scope="col">For feedback</th></tr></thead>';
  ruleGroups().forEach(function (g, gi) {
    h += '<tbody><tr class="rgroup"><th colspan="3" scope="colgroup" id="rg-' + gi + '">' + g.name + (g.note ? ' <span class="muted">· ' + g.note + '</span>' : '') + '</th></tr>';
    walkRules(g.rules, function (r, list, depth) { if (r.k === 'cond') return; n++; var m = r.k === 'set' && r.e && r.e.q === 'qti-multiple' && r.e.ops[1] ? r.e.ops[1].at.value : null, uses = m ? M.fbs.filter(function (f) { return markOf(f.cond).id === m && markOf(f.cond).out === r.id; }) : r.k === 'set' && /^FEEDBACK_/.test(r.id) && r.e.q === 'qti-variable' ? M.fbs.filter(function (f) { return markOf(f.cond).out === r.id; }) : []; h += '<tr id="rr-' + n + '"' + (r.uid && r.uid === S.newRule ? ' class="is-sel"' : '') + '><td class="muted">' + n + '</td><td style="padding-left:' + (8 + depth * 22) + 'px">' + (r.t ? '<b>' : '') + esc(ruleLine(r, env)) + (r.t ? '</b>' : '') + '</td><td>' + (uses.length ? uses.map(function (f) { return '<button type="button" class="vname" id="ru-' + n + '-' + f.id + '" data-gofb="' + f.id + '">' + esc(f.text.trim().slice(0, 28) || 'empty feedback') + '</button>'; }).join(' ') : m && isOwnMark({ id: m, out: r.id }) ? '<span class="warn-t">no feedback uses this mark yet</span>' : '') + '</td></tr>'; });
    h += '</tbody>';
  });
  setHtml($('#rulesview'), h + '</table><p class="muted" style="margin:8px 0 0">Points, Variables and the editing of rules are the scoring workbook of step 4 (ADR 0034). This prototype shows the Rules tab read-only, with what step 5 adds: the group Feedback, the column “For feedback”, and “Add a feedback rule”.</p>');
}

/* ---------- properties ---------- */
function fld(id, label, control, qn, help) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + control + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function row2(label, html, qn, help) { return '<div class="field top"><span>' + label + '</span><div>' + html + '</div>' + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function pS(id, v, opts, fn) { H[id] = fn; return '<select class="sel" id="' + id + '">' + opts.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(v) === String(p[0]) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'; }
function pI(id, v, fn, extra) { H[id] = fn; return '<input class="inp" id="' + id + '" value="' + esc(v) + '"' + (extra || '') + ' autocomplete="off">'; }
function renderProps() {
  var f = S.sel && fb(S.sel), x = S.sel && M.blocks.filter(function (b) { return b.id === S.sel && b.k === 'q'; })[0], h;
  var keep = {}; Object.keys(H).forEach(function (k) { if (!/^p-/.test(k)) keep[k] = H[k]; }); H = keep;
  if (f) { var m = markOf(f.cond), inChoice = f.at && f.at.choice, tag = { modal: 'qti-modal-feedback', block: 'qti-feedback-block', inline: 'qti-feedback-inline' }[f.kind];
    h = '<div class="ptitle"><b>Feedback</b><span class="muted">' + (inChoice ? 'line inside an answer' : kindWords(f)) + '</span><span class="qn">' + tag + '</span></div><div class="fields"><div class="sub">1 · When it is shown</div>' +
      fld('p-sh', 'Shown', pS('p-sh', f.hide ? 'hide' : 'show', [['show', 'when this is the case'], ['hide', 'unless this is the case (otherwise always)']], function (v) { f.hide = v === 'hide'; }), 'show-hide' + (f.kind === 'modal' ? ' (always written: a message has no default)' : ' (default show)')) +
      (inChoice ? row2('Depends on', 'the student chose “' + esc(choiceText(q(f.at.choice[0]), f.at.choice[1])) + '” in ' + qName(q(f.at.choice[0])) + '. Move the line to another answer to change this.', '') : fld('p-su', 'Depends on', pS('p-su', f.cond.k === 'score' ? 'score' : f.cond.k === 'hint' ? 'h:' + f.cond.h : f.cond.k === 'mark' ? 'rules' : 'q:' + f.cond.r, subjects(), function (v) { return setSubject(f, v); }), '', 'The rest of the condition is in the sentence on the feedback itself.')) + row2('Reads as', '<div class="declbox" id="p-reads">' + esc(cap(fbWords(f))) + '.</div>', '') +
      '<div class="sub">2 · How it is shown</div>' + (inChoice ? row2('As', 'a line inside the answer (inline). A block does not fit inside an answer.', 'qti-feedback-inline in qti-simple-choice') : fld('p-ki', 'As', pS('p-ki', f.kind, [['modal', 'a message after handing in'], ['block', 'a block on the page'], ['inline', 'part of the line of text']], function (v) { return setKind(f, v); }), 'qti-modal-feedback | qti-feedback-block | qti-feedback-inline', f.kind === 'modal' ? 'Text, pictures, formulas; no questions and no other feedback inside. The player decides how it looks, and may leave the title out.' : f.kind === 'inline' ? 'Only text in the line: no paragraphs, no block feedback inside.' : M.adaptive ? 'May hold a follow-up question: this item is adaptive.' : 'No questions inside feedback unless the item is adaptive (SHOW-02).')) +
      (f.kind === 'modal' ? fld('p-ti', 'Title', pI('p-ti', f.title || '', function (v) { f.title = v; }), 'title') : '') +
      '<div class="sub">3 · In the file</div>' + row2('Outcome', '<div class="declbox"><code>' + esc(m.out) + '</code> · ' + (/^FEEDBACK_/.test(m.out) && q(m.out.slice(9)) ? 'the chosen answer of ' + qName(q(m.out.slice(9))) : 'a list of names') + '</div>', 'outcome-identifier (SHOW-01: base-type identifier)', 'Made and kept by the editor.') + row2('Value', '<div class="declbox"><code>' + esc(m.id) + '</code></div>', 'identifier', f.cond.k === 'mark' ? 'A mark set by your own rules.' : 'Follows from the condition; you never type it.') +
      row2('Rule', '<button class="btn" type="button" id="p-rule">Show the rule in the Rules tab</button>', 'qti-response-processing') + '<div class="sub">4 · More</div><div class="field"><span>Look, read aloud</span><button class="btn" type="button" id="p-more">Style sheets, catalog, classes, ARIA…</button><span class="qn">qti-stylesheet · qti-catalog-info · class · id · data-* · aria-*</span></div><div class="field"><span></span><button class="btn" type="button" id="p-del">Delete this feedback</button></div></div>';
    H['p-rule'] = function () { setView('rules'); return false; }; H['p-more'] = function () { return 'Style sheets (step 2), the catalog and ARIA (step 7) open here; they work on feedback as on any block.'; }; H['p-del'] = function () { delFb(f); return false; };
  } else if (x) h = '<div class="ptitle"><b>' + cap(qName(x)) + '</b><span class="muted">' + esc(x.label) + '</span></div><div class="fields">' + row2('Feedback', (M.fbs.filter(function (z) { return z.cond.r === x.rid; }).map(function (z) { return '<button type="button" class="vname" id="p-go-' + z.id + '" data-gofb="' + z.id + '">' + esc(fbWords(z)) + '</button>'; }).join('<br>') || 'None yet.'), '', 'Insert feedback (toolbar) adds feedback for this question.') + row2('Correct', esc(x.correct.map(function (c) { return choiceText(x, c); }).join(', ') || 'not set') + (x.tol ? ' ± ' + x.tol : ''), 'qti-correct-response', 'Set on the page (step 3); points in the scoring workbook (step 4).') + '</div>';
  else h = '<div class="ptitle"><b>Item</b><span class="muted">' + esc(M.title) + '</span></div><div class="fields"><div class="field"><span></span><label class="chkl"><input type="checkbox" id="p-ad"' + (M.adaptive ? ' checked' : '') + (M.mode === 'own' ? ' disabled' : '') + '>Adaptive: students can answer again until the item is finished</label><span class="qn">adaptive</span><span class="help">' + (M.mode === 'own' ? 'With your own rules, your rules decide; change it there.' : 'Standard scoring handles one kind of adaptive item: hint buttons (ADR 0029 §2a). Anything else, like a follow-up question after a wrong answer or feedback that depends on the number of attempts, needs your own rules.') + '</span></div>' + row2('Feedback', M.fbs.length + ' in this item. The list is in the tab Feedback under the page.', '') + row2('Shown in a test?', 'Whether students get to see feedback is also decided by the test (step 8) and the player.', 'show-feedback (item session control)') + row2('Feedback of a test', 'Feedback on the score of a whole test is made in the test (step 8); it works the same way.', 'qti-test-feedback') + '</div>';
  H['p-ad'] = function (v) { M.adaptive = v; return v ? (hints().length ? 'Adaptive.' : 'Adaptive, but nothing finishes the item yet: see Problems.') : 'Not adaptive: every attempt starts from nothing.'; };
  setHtml($('#pb-p'), h);
}
function render() {
  H = {}; M = D.docs[D.cur];
  setHtml($('#doctabs'), D.docs.map(function (d, i) { return '<span class="doctab" role="tab" id="dt-' + i + '" data-doc="' + i + '" aria-selected="' + (i === D.cur) + '" tabindex="' + (i === D.cur ? 0 : -1) + '">' + esc(d.name) + '</span>'; }).join(''));
  renderBar(); renderPage(); renderRules(); renderProps(); renderDock(); checkPaths();
  if (S.view === 'xml') $('#altview').innerHTML = '<pre tabindex="0" role="region" aria-label="Item XML, read-only">' + esc(xmlItem()) + '</pre>';
}

/* ---------- changes ---------- */
function apply(fn, v, el) {
  var tpl = template(); snap(); var r = fn(v, el); if (r === false) return;
  if (r && r.err) { S.undo = null; if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } tell(r.err); return; }
  S.dirty = false; render();
  if (r && r.focus && !(el && el.tagName === 'SELECT')) { var f = byId(r.focus); if (f) f.focus(); }
  setTimeout(function () { if (!document.activeElement || document.activeElement === document.body) { var g = byId('fbo-' + S.sel) || byId(S.sel) || byId('pt'); if (g) g.focus(); } }, 0);
  var msg = (typeof r === 'string' ? r : (r && r.say) || '') + (tpl && !template() ? ' The item used the template ' + tpl + '; because it now has feedback, the editor wrote the same rules out. The score does not change.' : ''); if (msg.trim()) tell(msg.trim());
}
/* what to insert follows from where you are: the situation you look at, or the question you are on */
function defaultCond() {
  var sit = curSit(), sel = M.blocks.filter(function (b) { return b.id === S.sel; })[0] || (S.sel && fb(S.sel) && fb(S.sel).cond.r && q(fb(S.sel).cond.r)), x = sel && sel.k === 'q' ? sel : qs()[0], used = function (k) { return M.fbs.some(function (f) { return f.cond.k === k && f.cond.r === x.rid; }); };
  if (sit.cond) return clone(sit.cond); if (sel && sel.k === 'hint') return { k: 'hint', h: sel.rid }; if (S.sel && fb(S.sel) && fb(S.sel).cond.k === 'hint') return clone(fb(S.sel).cond);
  return { k: !x.correct.length ? 'answered' : !used('right') ? 'right' : !used('wrong') ? 'wrong' : 'right', r: x.rid };
}
function insertFb(kind) {
  apply(function () {
    var c = defaultCond(), f = { id: uid('f'), kind: kind, cond: c, hide: false, text: '', title: '', at: kind === 'modal' ? null : { after: kind === 'inline' ? lineHost(lastBlockId()) : lastBlockId() } }; M.fbs.push(f); S.sel = f.id;
    return { say: cap(kindWords(f)) + ' inserted, ' + fbWords(f) + '. Type what the student reads; change the condition in the sentence above it.' + ensureRule(f), focus: 'fbt-' + f.id };
  });
}
function insertPerChoice() {
  var sel = M.blocks.filter(function (b) { return b.id === S.sel; })[0], x = sel && sel.k === 'q' && sel.choices ? sel : qs().filter(function (z) { return z.choices; })[0];
  apply(function () { if (!x) return { err: 'There is no question with choices in this item.' }; var first = null, msg = ''; x.choices.forEach(function (c) { if (M.fbs.some(function (f) { return f.at && f.at.choice && f.at.choice[0] === x.rid && f.at.choice[1] === c.id; })) return; var f = { id: uid('f'), kind: 'inline', cond: { k: 'choice', r: x.rid, id: c.id }, hide: false, text: '', title: '', at: { choice: [x.rid, c.id] } }; M.fbs.push(f); msg = msg || ensureRule(f); first = first || f.id; }); if (!first) return { err: 'Every answer of ' + qName(x) + ' already has its line.' }; S.sel = first; return { say: 'A feedback line in every answer of ' + qName(x) + '. Type the first; Tab goes to the next. Each line shows only to the student who chose that answer.' + msg, focus: 'fbt-' + first }; });
}
function insertHint() {
  apply(function () { var n = hints().length + 1, h = { k: 'hint', id: uid('b'), rid: 'HINT' + (n > 1 ? '_' + n : ''), title: 'Show hint', text: 'Stuck?' }, i = M.blocks.findIndex(function (b) { return b.id === lastBlockId(); }), was = M.adaptive; if (M.mode === 'own') return { err: 'With your own rules a hint button needs rules of your own (finishing the item, ADAPT-01). Build it in the Rules tab.' }; M.blocks.splice(i + 1, 0, h); M.adaptive = true; var f = { id: uid('f'), kind: 'block', cond: { k: 'hint', h: h.rid }, hide: false, text: '', title: '', at: { after: h.id } }; M.fbs.push(f); S.sel = f.id; return { say: 'Hint button inserted, with its hint below it.' + (was ? '' : ' The item is now adaptive: students can answer again after the hint, a hint costs no attempt, and feedback about the answers comes only when the student hands in.') + ' Ctrl+Z undoes all of it.', focus: 'fbt-' + f.id }; });
}
function delFb(f) { apply(function () { var i = M.fbs.indexOf(f); M.fbs.splice(i, 1); S.sel = null; return { say: 'Feedback deleted' + (M.mode === 'own' ? '; its rule stays in your own rules' : ', with its rule') + '. Ctrl+Z puts it back.', focus: f.at && f.at.after ? f.at.after : f.at && f.at.choice ? q(f.at.choice[0]).id : 'pt' }; }); }

/* ---------- menus, dialogs ---------- */
function closeMenu() { var m = byId('menu'); if (m) m.remove(); document.removeEventListener('pointerdown', menuOut, true); }
function menuOut(e) { var m = byId('menu'); if (m && !m.contains(e.target)) closeMenu(); }
function menu(anchor, list, label) {
  closeMenu(); var ul = document.createElement('ul'); ul.className = 'rowmenu'; ul.id = 'menu'; ul.setAttribute('role', 'menu'); ul.setAttribute('aria-label', label);
  ul.innerHTML = list.map(function (it, i) { return it.sep ? '<li class="sep" role="separator"></li>' : '<li role="menuitem" tabindex="-1" data-i="' + i + '"' + (it.off ? ' aria-disabled="true"' : '') + '><span>' + it.label + (it.off ? ' <span class="muted">· ' + it.off + '</span>' : '') + '</span><span class="sc">' + (it.sc || '') + '</span></li>'; }).join('');
  win.appendChild(ul); var r = anchor.getBoundingClientRect(), wr = win.getBoundingClientRect(); ul.style.left = Math.max(4, Math.min(r.left - wr.left, wr.width - ul.offsetWidth - 4)) + 'px'; ul.style.top = Math.max(4, Math.min(r.bottom - wr.top + 2, wr.height - ul.offsetHeight - 4)) + 'px';
  var its = $$('[data-i]', ul), run = function (li) { var it = list[+li.dataset.i]; if (it.off) { tell(it.label.replace(/<[^>]+>/g, '') + ': ' + it.off + '.'); return; } closeMenu(); if (document.contains(anchor)) anchor.focus(); it.fn(); };
  ul.addEventListener('click', function (e) { var li = e.target.closest('[data-i]'); if (li) run(li); });
  ul.addEventListener('keydown', function (e) { var i = its.indexOf(document.activeElement), k = e.key; e.stopPropagation(); if (k === 'ArrowDown') { e.preventDefault(); its[(i + 1) % its.length].focus(); } else if (k === 'ArrowUp') { e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); } else if (k === 'Enter' || k === ' ') { e.preventDefault(); run(its[i]); } else if (k === 'Escape' || k === 'Tab') { e.preventDefault(); closeMenu(); if (document.contains(anchor)) anchor.focus(); } });
  its[0].focus(); setTimeout(function () { document.addEventListener('pointerdown', menuOut, true); }, 0);
}
function insertMenu(anchor) {
  var c = defaultCond(), w = condWords(c), sel = M.blocks.filter(function (b) { return b.id === S.sel; })[0], x = sel && sel.k === 'q' && sel.choices ? sel : qs().filter(function (z) { return z.choices; })[0];
  menu(anchor, [{ label: 'Message after handing in <span class="muted">· when ' + esc(w) + '</span>', sc: 'modal', fn: function () { insertFb('modal'); } }, { label: 'Block on the page, here <span class="muted">· when ' + esc(w) + '</span>', sc: 'block', fn: function () { insertFb('block'); } }, { label: 'In the line of text, here <span class="muted">· when ' + esc(w) + '</span>', sc: 'inline', fn: function () { insertFb('inline'); } }, { sep: 1 }, { label: 'A line in every answer' + (x ? ' of ' + qName(x) : '') + ' <span class="muted">· shown to who chose it</span>', off: x ? '' : 'no question with choices', fn: insertPerChoice }, { label: 'Hint button with a hint <span class="muted">· makes the item adaptive</span>', fn: insertHint }, { sep: 1 }, { label: 'Feedback on a whole test', off: 'made in the test, step 8', fn: function () {} }], 'Insert feedback');
}
var scrim = $('#scrim');
function dialog(title, body, okLabel, onOk) {
  var back = document.activeElement; scrim.innerHTML = '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">' + title + '</div><div class="db">' + body + '</div><div class="df"><button class="btn primary" type="button" id="dlg-ok">' + okLabel + '</button><button class="btn" type="button" id="dlg-cancel">Cancel</button></div></div>'; scrim.hidden = false;
  function close(ok) { if (ok && onOk() === false) return; scrim.hidden = true; scrim.innerHTML = ''; if (!ok && back && document.contains(back)) back.focus(); }
  $('#dlg-ok').onclick = function () { close(true); }; $('#dlg-cancel').onclick = function () { close(false); };
  scrim.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(false); } if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); close(true); } if (e.key === 'Tab') { var f = $$('select, input, button', scrim), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } };
  ($('input, select', scrim) || $('#dlg-ok')).focus();
}
function dsel(id, label, opts) { return '<div class="field"><label for="' + id + '">' + label + '</label><select class="sel" id="' + id + '">' + opts.map(function (p) { return '<option value="' + esc(p[0]) + '">' + esc(p[1]) + '</option>'; }).join('') + '</select></div>'; }
/* a situation in plain words; the editor makes the outcome and the rule only when feedback is put in it */
function newSituation() {
  var subs = subjects().filter(function (s) { return s[0] !== 'rules'; });
  dialog('New situation', '<p style="margin:0">Describe the student you want to look at. Nothing is added to the file until you put feedback in this situation.</p>' + dsel('ns-su', 'The student for whom', subs) + '<div class="field"><label for="ns-is">is</label><select class="sel" id="ns-is"></select></div><div class="field" id="ns-nw"><label for="ns-n">points</label><input class="inp" id="ns-n" type="number" min="0" step="0.5" value="' + Math.max(1, qs().length) + '"></div>', 'Show this situation', function () {
    var su = byId('ns-su').value.split(':'), is = byId('ns-is').value, c = su[0] === 'q' ? (is.indexOf('c:') === 0 ? { k: 'choice', r: su[1], id: is.slice(2) } : { k: is, r: su[1] }) : su[0] === 'score' ? { k: 'score', op: is, n: +byId('ns-n').value || 0 } : { k: 'hint', h: su[1] };
    snap(); M.sits = (M.sits || []).concat([c]); var s = situations().filter(function (z) { return JSON.stringify(z.cond) === JSON.stringify(c); })[0]; S.sit = s.id; render(); byId('sit-' + s.id).focus(); tell('Page now shows: ' + s.name + '. Insert feedback puts feedback in this situation.');
  });
  var sync = function () { var su = byId('ns-su').value.split(':'), x = su[0] === 'q' && q(su[1]); byId('ns-is').innerHTML = (su[0] === 'q' ? (x.correct.length ? [['right', 'right'], ['wrong', 'wrong']] : []).concat([['none', 'not given'], ['answered', 'given']]).concat((x.choices || []).map(function (c) { return ['c:' + c.id, '“' + c.text + '”']; })) : su[0] === 'score' ? [['gte', 'at least'], ['lt', 'less than']] : [['pressed', 'pressed']]).map(function (p) { return '<option value="' + p[0] + '">' + esc(p[1]) + '</option>'; }).join(''); byId('ns-nw').hidden = su[0] !== 'score'; };
  byId('ns-su').onchange = sync; sync();
}
/* own rules: a feedback rule is a mark with a name; the editor makes the identifier from the name */
function addFeedbackRule() {
  var ifs = [], n = 0, env = envNew(); walkRules(M.own, function (r) { if (r.k === 'cond') return; n++; if (r.t && r.t !== 'else') ifs.push([r.uid, 'inside line ' + n + ': ' + ruleLine(r, env).slice(0, 70)]); });
  dialog('Add a feedback rule', '<p style="margin:0">Your rules decide when; you give the moment a name. Feedback on the page can then be shown “when the rules mark” that name.</p><div class="field"><label for="fr-name">Name</label><input class="inp" id="fr-name" aria-describedby="fr-err" placeholder="for example: both right"><span class="err" id="fr-err"></span></div>' + dsel('fr-at', 'Put the rule', ifs.concat([['', 'at the end: always']])) + '<div class="field"><span></span><label class="chkl"><input type="checkbox" id="fr-blk" checked>Also put a feedback block for it at the end of the page</label></div>', 'Add the rule', function () {
    var name = byId('fr-name').value.trim(), id = name.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, ''), at = byId('fr-at').value, blk = byId('fr-blk').checked;
    if (!id) { byId('fr-name').setAttribute('aria-invalid', 'true'); byId('fr-err').textContent = 'Give the moment a name, in your own words.'; sayLive('Give it a name.'); return false; } if (/^\d/.test(id)) id = 'FB_' + id;
    if (marksInRules().some(function (m) { return m.id === id; })) { byId('fr-name').setAttribute('aria-invalid', 'true'); byId('fr-err').textContent = 'There is already a mark with this name.'; sayLive('This name exists.'); return false; }
    apply(function () { var rule = addMark('FEEDBACK', id), host = null; walkRules(M.own, function (r) { if (r.uid === at) host = r; }); (host ? host.rules : M.own).push(rule); stamp(M.own); S.newRule = rule.uid; M.labels = M.labels || {}; M.labels[id] = name;
      if (!blk) return { say: 'Rule added: it marks “' + name + '”. No feedback uses it yet.', focus: 'add-fbrule' };
      var f = { id: uid('f'), kind: 'block', cond: { k: 'mark', id: id, out: 'FEEDBACK', label: name }, hide: false, text: '', title: '', at: { after: M.blocks[M.blocks.length - 1].id } }; M.fbs.push(f); S.sel = f.id; S.view = 'page'; syncView();
      return { say: 'Rule added: it marks “' + name + '”' + (host ? ' inside that If' : '') + '. A feedback block for it stands at the end of the page: type its text.', focus: 'fbt-' + f.id }; });
  });
}

/* ---------- try it: real attempts, with the item session ---------- */
function tryHtml() {
  var t = S.tryOn, res = runSession(t.steps), last = res.log[res.log.length - 1], h = '<div class="banner" role="note"><b>Trying as a student.</b> ' + (M.adaptive ? 'Adaptive item: you can answer again until it is finished.' : 'One attempt, as in a test without retries.') + ' <button class="kbtn" type="button" id="try-again">Start again</button> <button class="kbtn" type="button" id="try-stop">Back to editing (Esc)</button></div><h2 class="ptitle2" id="pt">' + esc(M.title) + '</h2>', off = res.closed ? ' disabled' : '';
  M.blocks.forEach(function (b) {
    var inl = M.fbs.filter(function (f) { return f.kind === 'inline' && f.at && f.at.after === b.id && visible(f, res); }).map(function (f) { return ' <span class="fbi shown">' + esc(f.text) + '</span>'; }).join('');
    if (b.k === 'p') h += '<p>' + esc(b.text) + inl + '</p>';
    if (b.k === 'hint') h += '<p>' + esc(b.text) + ' <button class="eabtn" type="button" id="tr-' + b.rid + '" data-press="' + b.rid + '"' + off + '>' + esc(b.title) + '</button>' + inl + '</p>';
    if (b.k === 'q') h += '<fieldset class="tq"><legend>' + esc(b.label) + '</legend>' + (b.choices ? b.choices.map(function (c) { var f = M.fbs.filter(function (z) { return z.at && z.at.choice && z.at.choice[0] === b.rid && z.at.choice[1] === c.id && visible(z, res); })[0]; return '<label class="chkl"><input type="radio" name="tr-' + b.rid + '" id="tr-' + b.rid + '-' + c.id + '" data-ans="' + b.rid + '" value="' + c.id + '"' + (t.ans[b.rid] === c.id ? ' checked' : '') + off + '>' + esc(c.text) + (f ? ' <span class="fbi shown">' + esc(f.text) + '</span>' : '') + '</label>'; }).join('') : '<input class="inp" style="width:120px" id="tr-' + b.rid + '" data-ans="' + b.rid + '" value="' + esc(t.ans[b.rid] || '') + '" aria-label="' + esc(b.label) + '"' + off + '>' + inl) + '</fieldset>';
    M.fbs.forEach(function (f) { if (f.kind === 'block' && f.at && f.at.after === b.id && visible(f, res)) h += '<div class="obj fbo shown block">' + esc(f.text || '(empty feedback)') + '</div>'; });
  });
  h += '<p><button class="btn primary" type="button" id="try-submit"' + off + '>Hand in</button> <span class="muted" id="try-state">' + (res.log.length ? 'Attempt ' + res.log.length + (last.press ? ' ended with the hint button' : ' handed in') + ' · score ' + last.score + (res.closed ? ' · the item is finished' : ' · not finished: you can answer again') : 'Not handed in yet.') + '</span></p>';
  M.fbs.filter(function (f) { return f.kind === 'modal' && visible(f, res) && !(last && last.press && f.cond.k !== 'hint'); }).forEach(function (f) { h += '<div class="obj fbo shown modal" role="group" aria-label="Message"><div class="mtitle">' + esc(f.title || 'Message') + '</div>' + esc(f.text || '(empty feedback)') + '</div>'; });
  return h;
}
function trySubmit(press) { var t = S.tryOn; t.steps.push({ ans: clone(t.ans), press: press || null }); M.tried = true; render(); var res = runSession(t.steps), seen = M.fbs.filter(function (f) { return visible(f, res) && f.text.trim(); }).map(function (f) { return f.text.trim(); }); tell((press ? 'Hint asked. ' : 'Handed in. ') + (seen.length ? 'Feedback: ' + seen.join(' · ') : 'No feedback.') + (res.closed ? ' The item is finished.' : ' You can answer again.')); var f = byId(res.closed ? 'try-again' : press ? 'tr-' + press : 'try-submit'); if (f) f.focus(); }

/* ---------- events ---------- */
document.addEventListener('focusin', function () { S.dirty = false; });
document.addEventListener('input', function (e) { S.dirty = true; var t = e.target; if (t.dataset.fbt) { fb(t.dataset.fbt).text = t.textContent; if (!t.textContent) t.innerHTML = ''; renderDock(); checkPaths(); } if (t.dataset.ans && S.tryOn && t.type !== 'radio') S.tryOn.ans[t.dataset.ans] = t.value; });
win.addEventListener('change', function (e) { var t = e.target; if (t.dataset.ans && S.tryOn) { S.tryOn.ans[t.dataset.ans] = t.value; return; } if (H[t.id]) apply(H[t.id], t.type === 'checkbox' ? t.checked : t.value, t); });
page.addEventListener('focusin', function (e) { if (S.tryOn) return; var o = e.target.closest('[data-fb], [data-blk]'), id = o ? o.dataset.fb || o.dataset.blk : null; if (id !== S.sel) { S.sel = id; render(); } });
page.addEventListener('focusout', function (e) { if (e.target.dataset && e.target.dataset.fbt) { S.dirty = false; var a = document.activeElement; setTimeout(function () { if (!document.activeElement.isContentEditable) renderPage(); }, 0); } });
win.addEventListener('click', function (e) {
  var b = e.target.closest('button, [data-doc]'); if (!b) return; var d = b.dataset;
  if (d.doc) switchDoc(+d.doc); else if (d.sit) setSit(d.sit, true); else if (b.id === 'sit-new') newSituation(); else if (b.id === 'ins-fb') insertMenu(b); else if (b.id === 'try-btn') (S.tryOn ? stopTry : startTry)();
  else if (d.showall) setSit('author', true); else if (d.view) setView(d.view); else if (d.dock) { S.dock = d.dock; renderDock(); }
  else if (d.gofb) goFb(d.gofb); else if (d.prob) { var p = problems()[+d.prob]; if (p.fb) goFb(p.fb); else if (p.go === 'view-rules') setView('rules'); sayLive(p.text); }
  else if (b.id === 'add-fbrule') addFeedbackRule(); else if (d.off) tell('The ' + b.textContent + ' tab is the scoring workbook of step 4; this prototype shows Rules.');
  else if (b.id === 'try-submit') trySubmit(); else if (d.press) trySubmit(d.press); else if (b.id === 'try-again') { S.tryOn = { ans: {}, steps: [] }; render(); byId('try-submit').focus(); tell('Started again.'); } else if (b.id === 'try-stop') stopTry();
  else if (b.id === 'sb-probs') { S.dock = 'problems'; renderDock(); var f = $('#problems button'); if (f) f.focus(); }
  else if (H[b.id]) apply(H[b.id], null, b);
});
function goFb(id) { S.sit = 'author'; S.tryOn = null; S.sel = id; S.view = 'page'; syncView(); render(); var el = byId('fbt-' + id); el.focus(); el.scrollIntoView({ block: 'nearest' }); }
function setSit(id, focus) { S.sit = id; S.tryOn = null; render(); var s = curSit(), hid = s.steps ? M.fbs.filter(function (f) { return !visible(f, runSession(s.steps)); }).length : 0; if (focus) byId('sit-' + id).focus(); tell(id === 'author' ? 'Page shows everything again, with editor labels.' : 'Page now shows: ' + s.name + '. ' + (M.fbs.length - hid) + ' feedback shown, ' + hid + ' hidden.'); }
function startTry() { S.tryOn = { ans: {}, steps: [] }; S.view = 'page'; syncView(); render(); var f = $('#page input, #page button.eabtn'); (f || byId('try-submit')).focus(); tell('Trying as a student. Answer and hand in; Esc goes back to editing.'); }
function stopTry() { S.tryOn = null; render(); byId('try-btn').focus(); tell('Back to editing.'); }
$('#sitbar').addEventListener('keydown', function (e) { var b = $$('#sitbar button'), i = b.indexOf(document.activeElement), k = e.key; if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); var n = b[(i + (k === 'ArrowRight' ? 1 : -1) + b.length) % b.length]; if (n.dataset.sit) setSit(n.dataset.sit, true); else n.focus(); } if (k === 'Escape' && S.sit !== 'author') { e.preventDefault(); setSit('author', true); } });
page.addEventListener('keydown', function (e) {
  var t = e.target, k = e.key;
  if (S.tryOn) { if (k === 'Escape') { e.preventDefault(); stopTry(); } return; }
  if (t.dataset.fbt) { if (k === 'Escape') { e.preventDefault(); byId('fbo-' + t.dataset.fbt).focus && (byId('fbo-' + t.dataset.fbt).tabIndex >= 0 ? byId('fbo-' + t.dataset.fbt) : t.closest('[data-blk]')).focus(); } if (k === 'Enter' && fb(t.dataset.fbt).kind === 'inline') { e.preventDefault(); var all = $$('.fbi .fbtext', page), n = all[all.indexOf(t) + 1]; if (n) n.focus(); else t.closest('[data-blk]').focus(); } return; }
  if (t.classList.contains('sf')) { if (k === 'Escape') { e.preventDefault(); t.closest('.fbo').focus(); } if (k === 'Enter' && t.tagName === 'INPUT' && H[t.id]) { e.preventDefault(); apply(H[t.id], t.value, t); } return; }
  var o = t.closest('[data-fb], [data-blk]'); if (!o || t !== o) return;
  if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); var list = $$('#page > [tabindex="0"]'), j = list.indexOf(o) + (k === 'ArrowDown' ? 1 : -1); if (list[j]) list[j].focus(); }
  else if (k === 'Enter') { e.preventDefault(); var f = $('.fbtext', o); if (f) f.focus(); }
  else if ((k === 'Delete' || k === 'Backspace') && o.dataset.fb) { e.preventDefault(); delFb(fb(o.dataset.fb)); }
  else if ((e.shiftKey && k === 'F10') || k === 'ContextMenu') { e.preventDefault(); insertMenu(o); }
});
$('.props').addEventListener('keydown', function (e) { var t = e.target; if (e.key === 'Enter' && t.tagName === 'INPUT' && t.type !== 'checkbox' && H[t.id]) { e.preventDefault(); apply(H[t.id], t.value, t); } });
document.addEventListener('keydown', function (e) {
  var k = e.key;
  if ((e.ctrlKey || e.metaKey) && e.altKey && (k === 'f' || k === 'F')) { e.preventDefault(); insertMenu(byId('ins-fb')); }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 'F2') { e.preventDefault(); (S.tryOn ? stopTry : startTry)(); }
  if (k === 'F8') { var all = problems().filter(function (p) { return p.sev === 'e' || p.sev === 'w'; }); if (!all.length) { tell('No problems.'); return; } e.preventDefault(); S.pi = ((S.pi == null ? -1 : S.pi) + (e.shiftKey ? -1 : 1) + all.length) % all.length; var p = all[S.pi]; if (p.fb) goFb(p.fb); else setView('rules'); tell((p.sev === 'e' ? 'Error ' : 'Warning ') + (S.pi + 1) + ' of ' + all.length + ': ' + p.text); }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (k === 'z' || k === 'Z') && S.undo) { if (e.target.isContentEditable && S.dirty) return; e.preventDefault(); D = JSON.parse(S.undo); S.undo = null; S.dirty = false; S.tryOn = null; M = D.docs[D.cur]; if (S.sel && !fb(S.sel) && !M.blocks.some(function (b) { return b.id === S.sel; })) S.sel = null; render(); if (!document.activeElement || document.activeElement === document.body || !document.contains(document.activeElement)) (byId('fbo-' + S.sel) || byId(S.sel) || byId('ins-fb')).focus(); tell('Undone.'); }
});
$('#doctabs').addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); switchDoc((D.cur + (e.key === 'ArrowRight' ? 1 : -1) + D.docs.length) % D.docs.length); } });
function switchDoc(i) { D.cur = i; S.sel = null; S.sit = 'author'; S.undo = null; S.tryOn = null; S.newRule = null; render(); byId('dt-' + i).focus(); tell('Document ' + D.docs[i].name + '.'); }
function syncView() { $$('.views button').forEach(function (y) { y.setAttribute('aria-pressed', String(y.dataset.view === S.view)); }); $('#pagewrap').hidden = S.view !== 'page'; $('#rulesview').hidden = S.view !== 'rules'; $('#altview').hidden = S.view !== 'xml'; }
function setView(v) { S.view = v; S.tryOn = null; syncView(); render(); if (v === 'xml') $('#altview pre').focus(); else if (v === 'rules') (byId('add-fbrule') || byId('wt-r')).focus(); else byId('sit-' + S.sit).focus(); tell({ page: 'The page.', rules: 'The Rules tab of the scoring workbook.', xml: 'The XML of the item, read-only.' }[v]); }
$('#showqn').addEventListener('click', function () { var on = win.classList.toggle('show-qn'); this.setAttribute('aria-pressed', String(on)); tell(on ? 'QTI names are shown under each field.' : 'QTI names hidden.'); });
(function () { [$('#toolbar'), $('.menubar'), $('.dtabs')].forEach(function (bar) { bar.addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; var b = $$('button', bar), i = b.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); var n = b[(i + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length]; n.focus(); if (n.dataset.dock) n.click(); }); }); $('.menubar').addEventListener('click', function () { tell('The menus are part of the shell (step 1) and are not built in this prototype.'); }); })();

/* ---------- XML ---------- */
function fbAttrs(f, always) { var m = markOf(f.cond); return ' outcome-identifier="' + m.out + '" identifier="' + m.id + '"' + (always || f.hide ? ' show-hide="' + (f.hide ? 'hide' : 'show') + '"' : ''); }
function xmlItem() {
  var o = '<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="' + QNS + '" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="' + QNS + ' https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="' + M.ident + '" title="' + xe(M.title) + '" adaptive="' + M.adaptive + '" time-dependent="false" xml:lang="en">\n', tpl = template(), rules = allRules();
  qs().forEach(function (x) { o += '  <qti-response-declaration identifier="' + x.rid + '" cardinality="' + x.card + '" base-type="' + x.bt + '"' + (x.correct.length ? '>\n    <qti-correct-response>' + x.correct.map(function (c) { return '<qti-value>' + xe(c) + '</qti-value>'; }).join('') + '</qti-correct-response>\n  </qti-response-declaration>' : '/>') + '\n'; });
  hints().forEach(function (h) { o += '  <qti-response-declaration identifier="' + h.rid + '" cardinality="single" base-type="boolean"/>\n'; });
  var mx = qs().filter(function (x) { return x.correct.length; }).length;
  outcomes().forEach(function (d) { o += d.id === 'SCORE' ? (tpl ? '  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>\n' : '  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"' + (M.mode === 'standard' ? ' normal-maximum="' + mx + '"' : '') + '>\n    <qti-default-value><qti-value>0</qti-value></qti-default-value>\n  </qti-outcome-declaration>\n' + (M.mode === 'standard' ? '  <qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float">\n    <qti-default-value><qti-value>' + mx + '</qti-value></qti-default-value>\n  </qti-outcome-declaration>\n' : '')) : '  <qti-outcome-declaration identifier="' + d.id + '" cardinality="' + d.card + '" base-type="identifier"/>\n'; });
  var inl = function (b) { return M.fbs.filter(function (f) { return f.kind === 'inline' && f.at && f.at.after === b.id; }).map(function (f) { return ' <qti-feedback-inline' + fbAttrs(f) + '>' + xe(f.text.trim()) + '</qti-feedback-inline>'; }).join(''); };
  o += '  <qti-item-body>\n';
  M.blocks.forEach(function (b) {
    if (b.k === 'p') o += '    <p>' + xe(b.text) + inl(b) + '</p>\n';
    if (b.k === 'hint') o += '    <p>' + xe(b.text) + ' <qti-end-attempt-interaction response-identifier="' + b.rid + '" title="' + xe(b.title) + '" count-attempt="false"/>' + inl(b) + '</p>\n';
    if (b.k === 'q' && b.choices) o += '    <qti-choice-interaction response-identifier="' + b.rid + '" max-choices="1">\n      <qti-prompt>' + xe(b.label) + '</qti-prompt>\n' + b.choices.map(function (c) { var f = M.fbs.filter(function (z) { return z.at && z.at.choice && z.at.choice[0] === b.rid && z.at.choice[1] === c.id; })[0]; return '      <qti-simple-choice identifier="' + c.id + '">' + xe(c.text) + (f ? ' <qti-feedback-inline' + fbAttrs(f) + '>' + xe(f.text.trim()) + '</qti-feedback-inline>' : '') + '</qti-simple-choice>'; }).join('\n') + '\n    </qti-choice-interaction>\n';
    if (b.k === 'q' && !b.choices) o += '    <p>' + xe(b.label) + ' <qti-text-entry-interaction response-identifier="' + b.rid + '" expected-length="6"/>' + inl(b) + '</p>\n';
    M.fbs.forEach(function (f) { if (f.kind === 'block' && f.at && f.at.after === b.id) o += '    <qti-feedback-block' + fbAttrs(f) + '>\n      <qti-content-body><p>' + xe(f.text.trim()) + '</p></qti-content-body>\n    </qti-feedback-block>\n'; });
  });
  o += '  </qti-item-body>\n' + (tpl ? '  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/' + tpl + '.xml"/>\n' : rules.length ? '  <qti-response-processing>\n' + rulesXml(rules, '    ') + '\n  </qti-response-processing>\n' : '');
  M.fbs.forEach(function (f) { if (f.kind === 'modal') o += '  <qti-modal-feedback' + fbAttrs(f, true) + (f.title ? ' title="' + xe(f.title) + '"' : '') + '>\n    <qti-content-body><p>' + xe(f.text.trim()) + '</p></qti-content-body>\n  </qti-modal-feedback>\n'; });
  return o + '</qti-assessment-item>\n';
}

/* ---------- the paths of the brief ---------- */
function checkPaths() {
  D.docs.forEach(function (d) { var has = function (fn) { return d.fbs.some(fn); }, txt = function (f) { return !!f.text.trim(); };
    if (has(function (f) { return f.kind === 'modal' && f.cond.k === 'right' && txt(f); }) && has(function (f) { return f.kind === 'modal' && f.cond.k === 'wrong' && txt(f); })) done('p1');
    if (d.fbs.filter(function (f) { return f.at && f.at.choice && txt(f); }).length >= 3) done('p2');
    if (has(function (f) { return f.cond.k === 'score' && f.cond.op === 'gte' && f.cond.n === 2 && txt(f); })) done('p3');
    if (d.adaptive && has(function (f) { return f.cond.k === 'hint' && txt(f); }) && d.fbs.filter(function (f) { return f.cond.k === 'hint'; }).length >= 2) done('p4');
    if (d.mode === 'own' && has(function (f) { return f.cond.k === 'mark' && txt(f); })) done('p5');
    if (d.tried && DONE.sit) done('p6'); });
  if (S.sit !== 'author') DONE.sit = 1;
}
function demo() {
  var q1 = { k: 'q', id: 'b2', rid: 'RESPONSE_1', label: 'Which unit fits a speed best?', card: 'single', bt: 'identifier', choices: [{ id: 'KMH', text: 'km/h' }, { id: 'KM', text: 'km' }, { id: 'H', text: 'hours' }], correct: ['KMH'] }, q2 = { k: 'q', id: 'b3', rid: 'RESPONSE_2', label: 'A cyclist covers 50 km in 4 hours. Her average speed in km/h:', card: 'single', bt: 'float', correct: ['12.5'], tol: 0.5 };
  var a = { name: 'Speed and distance', ident: 'speed-and-distance', title: 'Speed and distance', adaptive: false, mode: 'standard', own: [], fbs: [], n: 10, blocks: [{ k: 'p', id: 'b1', text: 'Read the questions and answer both.' }, q1, q2] };
  var b = clone(a); b.name = 'Bonus (own rules)'; b.ident = 'bonus'; b.title = 'Bonus for both'; b.mode = 'own'; M = b;
  b.own = scoringRules().concat([iff(X('qti-and', {}, [testOf(q1), testOf(q2)]), [{ k: 'set', id: 'SCORE', e: vBase('float', 3) }])]); stamp(b.own);
  var c = { name: 'One question', ident: 'one-question', title: 'Units', adaptive: false, mode: 'standard', own: [], fbs: [], n: 10, blocks: [{ k: 'p', id: 'b1', text: 'Choose one answer.' }, Object.assign(clone(q1), { rid: 'RESPONSE' })] };
  D.docs = [a, b, c]; D.cur = 0; M = a;
}
demo(); syncView(); render(); byId('sit-author').focus();
window.__qe = { M: function () { return M; }, D: function () { return D; }, S: S, xml: xmlItem, problems: problems, situations: situations, sentences: SENT, seen: function (steps) { var r = runSession(steps); return M.fbs.filter(function (f) { return visible(f, r); }).map(function (f) { return f.text; }); } };
