/* Step 11, variant C — the window: the page with its margin, the sitting, Properties, the checkup of the package. */
var H = {}, NB = {};
function on(id, fn) { H[id] = fn; return id; }
function sel(id, v, opts, label, fn) { on(id, fn); return '<select class="sel" id="' + id + '"' + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(v) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }
function chk(id, v, label, fn, qn) { on(id, fn); return '<label class="chk"><input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + '><span>' + label + (qn ? ' <span class="qn">' + qn + '</span>' : '') + '</span></label>'; }
function qn(s) { return ' <span class="qn">' + esc(s) + '</span>'; }
function sevIcon(sev) { return '<span class="sev sev-' + (sev === 'e' ? 'e' : sev === 'w' ? 'w' : 'ok') + '">' + ico(sev === 'e' ? 'error' : sev === 'w' ? 'warn' : sev === 'u' ? 'ok' : 'note') + '<span>' + SEV[sev][0] + '</span></span>'; }

/* ---------- the question on the page (Page view and Try view share this) ---------- */
var TAGS = { p: 1, span: 1, div: 1, strong: 1, em: 1, b: 1, i: 1, sub: 1, sup: 1, ul: 1, ol: 1, li: 1, br: 1 };
function limitWords(a) { var mn = a['min-choices'], mx = a['max-choices'] === undefined ? '1' : a['max-choices']; return (mn && mn !== '0' ? 'at least ' + mn + ', ' : '') + (mx === '0' ? 'as many as wanted' : 'at most ' + mx); }
function whenWords(a) { return (a['show-hide'] === 'hide' ? 'hidden' : 'shown') + ' when ' + a['outcome-identifier'] + ' is ' + q(a.identifier); }
function correctOf(rid) { var c = T.ses && T.ses.correctResponses[rid]; if (!c) { var dc = QtiRp.readDeclarations(T.root, []).get(rid); c = dc && dc.correctResponse; } return c || null; }
function cardText(card) { var entries = kidsE(card, 'qti-card-entry'); if (!entries.length) return textOf(card).trim(); var e = entries.filter(function (x) { return x.attributes['xml:lang'] === T.lang; })[0] || entries.filter(function (x) { return x.attributes['default'] === 'true'; })[0] || entries[0]; return (e.attributes['xml:lang'] ? e.attributes['xml:lang'] + ': ' : '') + textOf(e).trim(); }
function body(node, C) {
  if (node.kind === 'text') return esc(node.value);
  if (node.kind !== 'element') return '';
  var el = node, n = el.name, a = el.attributes, tr = C.mode === 'try', inner = function (x) { return (x || el).children.map(function (c) { return body(c, C); }).join(''); };
  var at = function (cls, e, deep) { var p = C.path(e || el), ns = tr ? null : deep ? C.d.notes.filter(function (x) { return x.el.indexOf(p) === 0; }) : C.notes[p], sq = ns && ns.length ? (ns.some(function (x) { return x.sev === 'e'; }) ? ' sq-e' : ns.some(function (x) { return x.sev === 'w'; }) ? ' sq-w' : '') : '';
    return (tr ? '' : ' data-p="' + esc(p) + '"') + ' class="' + cls + sq + (!tr && S.at === p ? ' at' : '') + '"' + (sq ? ' tabindex="0" aria-describedby="' + nid(ns[0]) + '"' : ''); };
  if (n === 'qti-item-body' || n === 'qti-content-body') return inner();
  if (/^h[1-6]$/.test(n)) return '<p' + at('ph') + '>' + inner() + '</p>';
  if (n === 'img') return '<span' + at('pic') + ' role="img" aria-label="' + esc(a.alt ? 'Picture: ' + a.alt : 'Picture without a description') + '">' + esc(a.alt || 'picture, not described') + '</span>';
  if (n === 'qti-choice-interaction') {
    var rid = a['response-identifier'], multi = (a['max-choices'] === undefined ? '1' : a['max-choices']) !== '1', pr = kidsE(el, 'qti-prompt')[0], cs = kidsE(el, 'qti-simple-choice');
    if (!tr) return '<div' + at('obj') + ' role="group" aria-label="Choice question"><span class="otab" aria-hidden="true">Choice · ' + limitWords(a) + (a.shuffle === 'true' ? ' · shuffled' : '') + '</span>' + (pr ? '<p class="prompt">' + inner(pr) + '</p>' : '') + '<ul class="cl">' + cs.map(function (c) { return '<li' + at('', c) + '><span class="glyph' + (multi ? ' sq' : '') + '" aria-hidden="true"></span><span>' + (inner(c).trim() || '<span class="muted">(empty)</span>') + '</span></li>'; }).join('') + '</ul></div>';
    var sol = T.state === 'solution', corr = sol ? correctOf(rid) : null, cv = corr ? (corr.cardinality === 'single' ? [corr.value] : corr.value).map(String) : [], mine = sol ? cv : (T.resp[rid] || []), dis = T.state !== 'open', m = T.msgs[rid];
    return '<div class="obj" role="group" aria-labelledby="pr-' + rid + '"><p class="prompt" id="pr-' + rid + '">' + (pr ? inner(pr) : 'Choose') + '</p><ul class="cl">' + (T.order[rid] || []).map(function (id) { var c = cs.filter(function (x) { return x.attributes.identifier === id; })[0]; return '<li' + (sol && cv.indexOf(id) >= 0 ? ' class="is-right"' : '') + '><label><input type="' + (multi ? 'checkbox' : 'radio') + '" name="in-' + rid + '" id="c-' + rid + '-' + id + '" data-r="' + rid + '" value="' + esc(id) + '"' + (mine.indexOf(id) >= 0 ? ' checked' : '') + (dis ? ' disabled' : '') + '><span>' + (inner(c).trim() || '(empty)') + (sol && cv.indexOf(id) >= 0 ? ' <span class="sup">right answer</span>' : '') + '</span></label></li>'; }).join('') + '</ul>' +
      (sol && !corr ? '<span class="vmsg">No right answer is stored for this part, so the solution shows nothing here.</span>' : '') + (m ? vmsg(m) : '') + '</div>';
  }
  if (n === 'qti-text-entry-interaction') {
    if (!tr) return '<span' + at('gapbox') + ' role="img" aria-label="Answer box"></span>';
    var r2 = a['response-identifier'], c2 = T.state === 'solution' ? correctOf(r2) : null, m2 = T.msgs[r2];
    return '<input class="ti" id="t-' + r2 + '" data-r="' + r2 + '" aria-label="Your answer" autocomplete="off" value="' + esc(T.state === 'solution' ? (c2 ? show(c2) : '') : (T.resp[r2] || '')) + '"' + (T.state !== 'open' ? ' disabled' : '') + (m2 ? ' aria-invalid="true" aria-describedby="vm-' + r2 + '"' : '') + '>' + (T.state === 'solution' && !c2 ? ' <span class="sup">no right answer stored</span>' : '') + (m2 ? vmsg(m2) : '');
  }
  if (n === 'qti-end-attempt-interaction') return tr ? '<button class="pbtn" type="button" id="end-' + a['response-identifier'] + '" data-a="end" data-p="' + a['response-identifier'] + '"' + (T.state !== 'open' ? ' disabled' : '') + '>' + esc(a.title || 'End attempt') + '</button>' : '<span' + at('sup') + '>Button: ' + esc(a.title || 'End attempt') + (a['count-attempt'] === 'false' ? ' · costs no attempt' : '') + '</span>';
  if (n === 'qti-feedback-block' || n === 'qti-feedback-inline' || n === 'qti-modal-feedback') {
    var inl = n === 'qti-feedback-inline', tag = inl ? 'span' : 'div';
    if (tr) return n === 'qti-modal-feedback' || !visible(el) ? '' : '<' + tag + ' class="fbk live' + (inl ? ' inl' : '') + '"' + (inl ? '' : ' role="note" aria-label="Feedback"') + '>' + inner() + '</' + tag + '>';
    return '<' + tag + at('fbk' + (inl ? ' inl' : '')) + '><span class="otab">' + (n === 'qti-modal-feedback' ? 'Pop-up' + (a.title ? ' ' + q(a.title) : '') : 'Feedback') + ' · ' + esc(whenWords(a)) + (inl ? ': ' : '') + '</span>' + (inner().trim() || '<span class="muted">(empty)</span>') + '</' + tag + '>';
  }
  if (n === 'qti-rubric-block') { var views = String(a.view || '').split(/\s+/), words = views.map(function (v) { var w = VIEWS.filter(function (x) { return x[0] === v; })[0]; return w ? w[1] : v; }).join(', '); if (tr && views.indexOf(T.view) < 0) return ''; return '<div' + at('rub') + '><span class="otab">Only for: ' + esc(words) + '</span>' + inner() + '</div>'; }
  if (n === 'qti-printed-variable') { if (!tr) return '<span' + at('pv') + '>' + esc(a.identifier) + '</span>'; var v = T.ses ? (T.ses.templateValues[a.identifier] !== undefined ? T.ses.templateValues[a.identifier] : T.ses.outcomes[a.identifier]) : null; return '<span class="pv val">' + esc(show(v)) + '</span>'; }
  if (n === 'span' || n === 'p' || TAGS[n]) {
    var cls = '', extra = '', cat = a['data-catalog-idref'], kw = /\bqti-keyword-emphasis\b/.test(a['class'] || ''), notts = a['data-qti-suppress-tts'];
    if (kw) cls += ' kw' + (tr && T.sup['keyword-emphasis'] ? ' on' : '');
    if (cat) { cls += ' hasgl'; if (tr) { var catalog = all(T.root, 'qti-catalog').filter(function (c) { return c.attributes.id === cat; })[0]; kidsE(catalog || { children: [] }, 'qti-card').forEach(function (card) { var s = card.attributes.support; if (!T.sup[s]) return; if (s === 'glossary-on-screen') C.after.push('<div class="glbox" role="note"><b>' + esc(textOf(el).trim()) + '</b> — ' + esc(cardText(card)) + '</div>'); else extra += ' <span class="sup">' + esc(s === 'spoken' ? 'read aloud as: ' : (SUPPORT[s] || s).toLowerCase() + ': ') + esc(q(cardText(card))) + '</span>'; }); } }
    if (notts && tr && (T.sup.tts || T.sup.spoken)) { cls += ' notts'; extra += ' <span class="sup">not read aloud</span>'; }
    if (n === 'br') return '<br>';
    var html = '<' + n + at(cls.trim()) + '>' + inner() + '</' + n + '>' + extra;
    if (n === 'p' && C.after.length) { html += C.after.join(''); C.after = []; }
    return html;
  }
  return '<span' + at('sup') + '>' + esc(n.replace(/^qti-/, '').replace(/-/g, ' ')) + ' (not drawn in this prototype)</span>';
}
function vmsg(m) { return '<span class="vmsg" id="vm-' + m.response + '">' + esc(m.message || (m.constraint === 'pattern-mask' ? 'This is not in the form that is asked.' : 'Choose more or fewer.')) + ' <small>' + (m.message ? 'the question’s own words' : 'no words of its own: every player says this differently') + '<span class="qn"> ' + m.messageAttribute + '</span></small></span>'; }
function behindWords(el) {
  var a = el.attributes, n = el.name.replace(/^qti-/, ''), k = kidsE(el), card = { single: 'one value', multiple: 'several values', ordered: 'values in an order', record: 'a record' }[a.cardinality] || '';
  if (n === 'response-declaration') { var c = kidsE(el, 'qti-correct-response')[0]; return 'Answer ' + a.identifier + ' · ' + card + ' · ' + (c ? 'right answer: ' + kidsE(c).map(function (v) { return textOf(v).trim(); }).join(', ') : 'no right answer stored'); }
  if (n === 'outcome-declaration') { var dv = kidsE(el, 'qti-default-value')[0]; return 'Result ' + a.identifier + ' · ' + card + (dv ? ' · starts at ' + textOf(dv).trim() : ' · starts empty') + (a['mastery-value'] !== undefined ? ' · mastery value ' + a['mastery-value'] + (a['normal-maximum'] !== undefined ? ' on a scale to ' + a['normal-maximum'] : '') : ''); }
  if (n === 'template-declaration') return 'Value ' + a.identifier + ' · differs per student';
  if (n === 'context-declaration') return 'Value from outside ' + a.identifier + ' · given by the test or the system';
  if (n === 'template-processing') return 'How the values are drawn: ' + k.map(R).join('; ');
  if (n === 'response-processing') return a.template ? 'Scoring: the standard way ' + q(a.template.replace(/^.*\//, '').replace(/\.xml$/, '')) : 'Scoring rules: ' + k.map(R).join(' · ');
  if (n === 'catalog-info') return 'Extra content for students with support: ' + plural(k.length, 'word');
  return n.replace(/-/g, ' ');
}
function pageHtml(d) {
  var root = d.doc.root, pm = paths(d), notes = {}; d.notes.forEach(function (x) { (notes[x.el] = notes[x.el] || []).push(x); });
  var C = { mode: 'page', d: d, notes: notes, after: [], path: function (e) { return pm.of.get(e); } }, rp = rootPath(d), rn = notes[rp], sq = rn ? (rn.some(function (x) { return x.sev === 'e'; }) ? ' sq-e' : rn.some(function (x) { return x.sev === 'w'; }) ? ' sq-w' : '') : '';
  var h = '<p class="docline' + sq + (S.at === rp ? ' at' : '') + '" data-p="' + rp + '"' + (sq ? ' tabindex="0" aria-describedby="' + nid(rn[0]) + '"' : '') + '><b>Question</b> · ' + esc(titleOf(d)) + ' · language: ' + esc(root.attributes['xml:lang'] || 'not stated') + (root.attributes.adaptive === 'true' ? ' · repeats until right' : '') + qn(' qti-assessment-item · ' + d.path) + '</p>';
  var bodyEl = kidsE(root, 'qti-item-body')[0]; if (bodyEl) h += body(bodyEl, C);
  kidsE(root, 'qti-modal-feedback').forEach(function (m) { h += body(m, C); });
  var rest = kidsE(root).filter(function (e) { return e.name !== 'qti-item-body' && e.name !== 'qti-modal-feedback'; });
  h += '<div class="behind"><h3>Behind the page</h3><ul>' + rest.map(function (e) { var p = pm.of.get(e), ns = d.notes.filter(function (x) { return x.el.indexOf(p) === 0; }), s2 = ns.length ? (ns.some(function (x) { return x.sev === 'e'; }) ? ' sq-e' : ns.some(function (x) { return x.sev === 'w'; }) ? ' sq-w' : '') : ''; return '<li data-p="' + esc(p) + '" class="' + s2.trim() + (S.at && S.at.indexOf(p) === 0 ? ' at' : '') + '"' + (s2 ? ' tabindex="0" aria-describedby="' + nid(ns[0]) + '"' : '') + '>' + esc(behindWords(e)) + qn(e.name) + '</li>'; }).join('') + '</ul></div>';
  return h;
}
function tryHtml(d) {
  if (!T.ses) return '<p class="docline"><b>This question cannot be tried.</b></p><p>' + esc(T.err) + '</p>';
  var C = { mode: 'try', d: d, notes: {}, after: [], path: pathIn }, h = '';
  if (T.state === 'review') h += '<p class="docline"><b>Review.</b> The question with the answers as they were handed in. Nothing can be changed.</p>';
  else if (T.state === 'solution') h += '<p class="docline"><b>Solution.</b> The right answers are filled in, in place of the student’s own.</p>';
  else h += '<p class="docline">' + esc(titleOf(d)) + (T.attempts.length ? ' · after attempt ' + T.ses.numAttempts : ' · before the first attempt') + '</p>';
  var bodyEl = kidsE(T.root, 'qti-item-body')[0]; if (bodyEl) h += body(bodyEl, C);
  kidsE(T.root, 'qti-modal-feedback').forEach(function (m) { if (visible(m) && T.state !== 'solution') h += '<div class="modalfb" role="note" aria-label="Pop-up"><b>' + esc(m.attributes.title || 'Feedback') + '</b>' + m.children.map(function (c) { return body(c, C); }).join('') + '</div>'; });
  var max = adaptive() ? 0 : T.sc.max, a = '<div class="acts">';
  if (T.state === 'open') a += '<button class="pbtn main" type="button" id="hand" data-a="hand">Hand in</button><span class="muted">Attempt ' + (T.ses.numAttempts + 1) + (max ? ' of ' + max : '') + ' · Ctrl+Enter</span>';
  else if (T.state === 'closed') a += '<span>This sitting is closed.</span>' + (T.sc.review ? '<button class="pbtn" type="button" id="b-review" data-a="state" data-p="review">Look back (review)</button>' : '') + (T.sc.solution ? '<button class="pbtn" type="button" id="b-solution" data-a="state" data-p="solution">Show the solution</button>' : '') + '<button class="pbtn" type="button" id="b-again" data-a="again">Start again</button>';
  else a += '<button class="pbtn main" type="button" id="b-back" data-a="state" data-p="closed">Back to the result</button><button class="pbtn" type="button" id="b-again" data-a="again">Start again</button>';
  return h + a + '</div>';
}

/* ---------- the margin ---------- */
function extraWords(note, d) { if (note.rule === 'FB-01' && note.key === 'validation.FB-01.identifier-never-set') { var el = elAt(d, note.path), vs = el ? setsOf(d.doc.root, el.attributes['outcome-identifier']) : []; return vs.length ? 'The rules only ever make it ' + vs.map(q).join(' or ') + '.' : ''; } return ''; }
function whyHtml(note, d) {
  var h = '<div class="why" id="why-' + nid(note) + '"><p>' + (note.src === 'xsd' ? 'The file would not be valid QTI: a test system may refuse it.' : note.src === 'run' ? 'Found by running the question with the editor’s engine, not by reading it. Another answer than the ones tried could still change it.' : note.src === 'upgrade' ? 'This editor writes QTI 3.0.1 (ADR 0006). The older file is read as it is.' : note.cat === 'authoring' ? 'Advice of this editor. The QTI specification allows it.' : 'The QTI specification asks this.') +
    (note.sev === 'e' ? ' An error never stops saving; it stops export for delivery.' : note.sev === 'w' ? ' A warning: allowed, but probably not what you mean.' : '') + '</p>';
  if (note.literal) h += '<p>A strict checker (the Schematron that comes with QTI) rejects this; the specification itself allows it. That is why it is a warning here (ADR 0007).</p>';
  if (note.detail && note.detail.ran && note.detail.ran.length) h += '<p>Rules that did run: ' + note.detail.ran.map(function (r) { var e = elAt(d, r.path); return esc(e ? R(e) : show(r.value)); }).join('; ') + '.</p>';
  if (note.detail && note.detail.notRun && note.detail.notRun.length) h += '<p>Rules that did not run: ' + note.detail.notRun.map(function (r) { var e = elAt(d, r.path); return esc(e ? R(e) : r.path); }).join('; ') + '.</p>';
  return h + '<p>Rule <code>' + esc(note.rule) + '</code>' + (note.specRef.length ? ' · ' + note.specRef.map(specWords).join('; ') : '') + '</p><p class="qn blk"><code>' + esc(note.path) + '</code></p></div>';
}
function noteHtml(note, d, inTry) {
  var id = nid(note), ways = waysOf(note, d), open = S.why[note.id], x = extraWords(note, d); NB[id] = { note: note, d: d };
  return '<div class="note2 ' + note.sev + (S.note === note.id ? ' cur' : '') + '" id="' + id + '" tabindex="0" role="group" aria-label="' + esc(SEV[note.sev][0] + ': ' + note.text) + '">' +
    '<div class="nh">' + sevIcon(note.sev) + '<span>' + esc(kindOf(note)) + '</span><span class="grow"></span>' + (note.src === 'run' ? '<span>seen while trying</span>' : note.invalid ? '<span>not valid QTI</span>' : '') + '</div><p>' + esc(note.text) + (x ? ' ' + esc(x) : '') + '</p><div class="nacts">' +
    ways.map(function (w, i) { var inp = ''; if (w.input) { var iid = 'in-' + id + '-' + i; inp = w.input.options ? '<select class="sel" style="width:auto;height:24px" id="' + iid + '" aria-label="' + esc(w.input.label) + '">' + w.input.options.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join('') + '</select>' : '<input class="inp" id="' + iid + '" aria-label="' + esc(w.input.label) + '" placeholder="' + esc(w.input.ph) + '" autocomplete="off">'; } return inp + '<button class="kbtn" type="button" id="w-' + id + '-' + i + '" data-a="solve" data-p="' + id + '|' + i + '">' + esc(w.label) + '</button>'; }).join('') +
    (inTry ? '' : '<button class="kbtn quiet" type="button" id="wh-' + id + '" data-a="where" data-p="' + id + '">Show where</button>') + '<button class="kbtn quiet" type="button" id="y-' + id + '" data-a="why" data-p="' + id + '" aria-expanded="' + (open ? 'true' : 'false') + '">Why</button></div>' + (open ? whyHtml(note, d) : '') + '</div>';
}
function shown(d) { return d.notes.filter(function (n) { return S.show === 'all' || (S.show === 'run' ? n.src === 'run' : n.sev === S.show); }); }
function marginHtml(d) {
  var e = count(d, 'e'), w = count(d, 'w'), u = count(d, 'u'), run = d.notes.filter(function (n) { return n.src === 'run'; }).length, list = shown(d), grouped = (S.grouped === null ? d.notes.length > 12 : S.grouped) && list.length > 6;
  var h = '<h2 id="mg-h">Notes on this question</h2>';
  if (!d.notes.length) return h + '<div class="note2 ok"><p>' + ico('ok') + ' Nothing to note. The file is valid QTI, no rule of the specification is broken and trying it showed nothing odd.</p></div><p class="logline">Checked with ' + QtiRp.CATALOG_VERSION + ' of the rule catalogue. The check runs again after every change.</p>';
  h += '<div class="mtools">' + sel('mg-show', S.show, [['all', 'All ' + d.notes.length], ['e', 'Errors ' + e], ['w', 'Warnings ' + w], ['run', 'Seen while trying ' + run], ['u', 'Updates ' + u]], 'Which notes to show', function (v) { S.show = v; return 'Showing ' + shown(cur()).length + ' notes.'; }) +
    (d.notes.length > 6 ? '<button class="kbtn" type="button" id="mg-group" data-a="group" aria-pressed="' + (grouped ? 'true' : 'false') + '">Same kind together</button>' : '') + '</div>';
  if (!grouped) return h + list.map(function (n) { return noteHtml(n, d); }).join('');
  var groups = [], by = {}; list.forEach(function (n) { if (!by[n.rule]) groups.push(by[n.rule] = { rule: n.rule, notes: [] }); by[n.rule].notes.push(n); });
  groups.sort(function (a, b) { return 'ewnu'.indexOf(a.notes[0].sev) - 'ewnu'.indexOf(b.notes[0].sev); });
  groups.forEach(function (g) {
    if (g.notes.length < 2) { h += noteHtml(g.notes[0], d); return; }
    var open = S.grp[g.rule] || g.notes.some(function (n) { return n.id === S.note; }), ways = waysOf(g.notes[0], d).filter(function (x) { return x.all; });
    h += '<div class="note2 ' + g.notes[0].sev + '" id="g-' + g.rule + '" role="group" aria-label="' + esc(g.notes.length + ' times: ' + kindOf(g.notes[0])) + '"><div class="nh">' + sevIcon(g.notes[0].sev) + '<span class="grow"></span><span>' + g.notes.length + ' places</span></div><p><b>' + esc(kindOf(g.notes[0])) + '</b></p><div class="nacts"><button class="kbtn" type="button" id="go-' + g.rule + '" data-a="grp" data-p="' + g.rule + '" aria-expanded="' + (open ? 'true' : 'false') + '">' + (open ? 'Hide' : 'Show') + ' the ' + g.notes.length + '</button>' +
      ways.map(function (x) { return '<button class="kbtn" type="button" id="ga-' + g.rule + '" data-a="solveall" data-p="' + g.rule + '|' + esc(x.label) + '">' + esc(x.label) + ', all ' + g.notes.length + '</button>'; }).join('') + '</div></div>';
    if (open) h += g.notes.map(function (n) { return noteHtml(n, d); }).join('');
  });
  return h;
}
function logHtml(d) {
  var h = '<h2 id="mg-h">What happened</h2><p class="logline">One player’s view. Another player may place and style things differently; the scores and the rules below come from the editor’s own engine.</p>';
  if (T.stale) h += '<div class="note2 w"><p>The question changed since this sitting began.</p><div class="nacts"><button class="kbtn" type="button" data-a="again" id="lg-stale">Start again with the new question</button></div></div>';
  T.log.forEach(function (e, i) {
    if (e.k === 'start') {
      var ids = Object.keys(e.values);
      h += '<div class="note2" id="lg-' + i + '"><h3>' + (e.why === 'drawn' ? 'Drawn again (draw ' + e.draw + ')' : 'A new sitting') + '</h3>' + (ids.length ? '<p>Numbers of this sitting: ' + ids.map(function (id) { return '<b>' + esc(id) + ' = ' + esc(show(e.values[id])) + '</b>' + (e.locks[id] !== undefined && !e.sig.some(function (s) { return s.kind === 'template-constraint-unsatisfiable'; }) ? ' (fixed by you)' : ''); }).join(', ') + '. <kbd>F9</kbd> draws again.</p>' : '') +
        e.shuffled.map(function (s) { return '<p>The choices stand in a drawn order' + (s.fixed.length ? '; ' + s.fixed.map(q).join(', ') + ' keeps its place' : '') + '. <kbd>F9</kbd> shuffles again.</p>'; }).join('') + (!ids.length && !e.shuffled.length ? '<p>Nothing in this question is drawn: every student gets the same.</p>' : '') + (e.pre.length ? '<p>Filled in before the student begins: ' + esc(e.pre.join(', ')) + '.</p>' : '') + '</div>';
      e.sig.forEach(function (n) { var un = n.kind === 'template-constraint-unsatisfiable', lk = Object.keys(e.locks);
        h += '<div class="note2 ' + n.sev + '" id="lg-' + i + '-s" role="group" aria-label="' + esc(n.text) + '"><div class="nh">' + sevIcon(n.sev) + '<span>' + esc(KIND[n.rule] || n.rule) + '</span></div><p>' + esc(n.text) + (un ? ' Those are the numbers above.' : '') + '</p>' + (un ? '<p>The condition: ' + (n.detail.constraints || []).map(function (c) { var el = elAt(d, c.path); return esc(el ? R(el) : c.path); }).join('; ') + ', not met in any of the ' + n.params.attempts + ' tries.' + (lk.length ? ' You fixed ' + lk.map(function (id) { return id + ' at ' + e.locks[id]; }).join(', ') + '.' : '') + '</p>' + (lk.length ? '<div class="nacts">' + lk.map(function (id) { return '<button class="kbtn" type="button" id="free-' + id + '" data-a="free" data-p="' + id + '">Let ' + esc(id) + ' go free</button>'; }).join('') + '</div>' : '') : '') + '</div>'; });
    } else if (e.k === 'refused') {
      h += '<div class="note2 w" id="lg-' + i + '"><h3>Not handed in</h3><p>You answered: ' + esc(e.answers) + '.</p>' + (e.skip ? '<p>This sitting does not allow skipping, and nothing is answered.</p>' : e.inv.map(function (x) { return '<p>' + esc(validityWords(x)) + ' The student sees: ' + (x.message ? '<b>' + esc(q(x.message)) + '</b>, the question’s own words.' : 'the player’s own words. The question has none of its own for this.') + qn(x.constraint + ' · ' + x.messageAttribute) + '</p>'; }).join('')) + '<p class="muted">No attempt is counted and no rule ran.</p></div>';
    } else if (e.k === 'crash') { h += '<div class="note2 e" id="lg-' + i + '"><h3>The rules could not run</h3><p>' + esc(e.text) + '</p></div>'; }
    else {
      var sc = e.outcomes.SCORE, mx = e.outcomes.MAXSCORE, open = T.det[i];
      h += '<div class="note2 ' + (e.hint ? '' : sc != null && sc.value > 0 ? 'ok' : '') + '" id="lg-' + i + '"><h3>' + (e.hint ? 'Hint asked' + (e.counted ? '' : ' (costs no attempt)') : 'Attempt ' + e.num) + '</h3><p>You answered: ' + esc(e.answers) + '.</p>' +
        e.inv.map(function (x) { return '<p>' + esc(validityWords(x)) + ' This sitting accepts that. With “Refuse an answer that is not valid” on, the student gets a message instead.</p>'; }).join('') +
        '<p><b>Score: ' + esc(show(sc)) + (mx != null ? ' of ' + esc(show(mx)) : '') + '</b>' + (e.nullScore ? ' — the score is empty, not 0: no rule gave it a value.' : '') + '</p>';
      if (e.fb.length) h += '<ul>' + e.fb.map(function (f, j) { var p = f.sig && f.sig.message.params, why = f.shown && e.fbOff ? 'it stands in the text at the start of every attempt' : f.shown ? 'because ' + f.outcome + ' ' + (f.hide ? 'does not hold ' : 'is ') + q(f.identifier) : e.fbOff ? 'feedback is off after the last attempt in this sitting' : !p ? '' : p.reason === 'outcome-null' ? 'nothing gave ' + f.outcome + ' a value' : p.reason === 'hidden-by-hide' ? f.outcome + ' holds ' + q(f.identifier) + ', and then it hides' : f.outcome + ' is ' + showQ(f.sig.detail.value) + ', not ' + q(f.identifier);
        var never = d.notes.filter(function (n) { return n.rule === 'FB-01' && n.src !== 'run' && n.el === f.path; })[0];
        return '<li>' + (f.shown ? '<b>Shown</b>' : '<b>Not shown</b>') + ': ' + f.kind + ' ' + esc(q(f.text)) + (why ? ' — ' + esc(why) : '') + '.' + (never && !f.shown ? ' <b>It never will:</b> ' + esc(extraWords(never, d) || never.text) + ' <span class="nacts" style="display:inline-flex">' + waysOf(never, d).map(function (w, k) { NB[nid(never)] = { note: never, d: d }; return '<button class="kbtn" type="button" id="lw-' + i + '-' + j + '-' + k + '" data-a="solve" data-p="' + nid(never) + '|' + k + '">' + esc(w.label) + '</button>'; }).join('') + '</span>' : '') + '</li>'; }).join('') + '</ul>';
      else h += '<p class="muted">This question has no feedback.</p>';
      if (e.closed) h += '<p>The sitting is closed: ' + (adaptive() ? 'the question says it is completed.' : (T.sc.max ? e.num + ' of ' + T.sc.max + ' attempts used.' : 'closed.')) + '</p>'; else if (adaptive()) h += '<p class="muted">Not completed yet: the question can be answered again.</p>';
      h += '<div class="nacts"><button class="kbtn quiet" type="button" id="det-' + i + '" data-a="det" data-p="' + i + '" aria-expanded="' + (open ? 'true' : 'false') + '">Details for the test constructor</button></div>';
      if (open) { var names = Object.keys(e.outcomes), tw = traceWords(e, d);
        h += '<table><caption class="sr">Results after this attempt</caption><thead><tr><th scope="col">Result</th><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>' + names.map(function (k) { var b = show(e.before[k]), a2 = show(e.outcomes[k]); var od = declOf(d.doc.root, k), ov = od && od.attributes.view; return '<tr><th scope="row">' + esc(k) + (ov ? ' <span class="muted">(only for ' + esc(ov) + ')</span>' : '') + '</th><td>' + esc(b) + '</td><td' + (a2 !== b ? ' class="chg"' : '') + '>' + esc(a2) + '</td></tr>'; }).join('') + '<tr><th scope="row">numAttempts</th><td></td><td>' + e.num + '</td></tr>' + (e.duration != null ? '<tr><th scope="row">duration</th><td></td><td>' + e.duration + ' s</td></tr>' : '') + '</tbody></table>' +
          '<p><b>Rules that ran</b>' + (adaptive() ? ' (the results keep their values between attempts)' : ' (the results start from their starting values each attempt)') + '</p><ol class="trace">' + (tw.map(function (t) { return '<li>' + esc(t.t) + qn(t.qn) + '</li>'; }).join('') || '<li>No rule ran.</li>') + '</ol>' + (e.messages.length ? '<p>The engine reported: ' + e.messages.map(function (m) { return '<code>' + esc(m.code) + '</code>'; }).join(', ') + '</p>' : ''); }
      h += '</div>';
    }
  });
  return h;
}

/* ---------- Properties ---------- */
function attrField(d, el, i, attr, label, type) { var id = 'pa-' + i + '-' + attr; on(id, function (v) { v = String(v).trim(); if (type === 'n' && v && !/^\d+$/.test(v)) return { err: 'Type a whole number, or leave it empty.' }; if (v === (el.attributes[attr] || '')) return ''; snap(d); if (v) el.attributes[attr] = v; else delete el.attributes[attr]; changed(d); return label + ' changed. The notes are checked again.'; }); return '<div class="frow"><label for="' + id + '">' + label + '</label><input class="inp" id="' + id + '" value="' + esc(el.attributes[attr] || '') + '" autocomplete="off"></div>' + (S.qn ? '<p class="help"><code>' + attr + '</code></p>' : ''); }
function propsPage(d) {
  var e = count(d, 'e'), w = count(d, 'w'), h = '<dl><dt>Question</dt><dd>' + esc(titleOf(d)) + '</dd><dt>File</dt><dd>' + esc(d.path) + '</dd><dt>Notes</dt><dd>' + plural(e, 'error') + ', ' + plural(w, 'warning') + '</dd></dl>';
  interactions(d.doc.root).forEach(function (it, i) {
    if (it.name === 'qti-choice-interaction') { var pr = kidsE(it, 'qti-prompt')[0]; h += '<fieldset><legend>Valid answer · ' + esc(pr ? shortText(pr) : 'choice') + '</legend>' + attrField(d, it, i, 'min-choices', 'At least', 'n') + attrField(d, it, i, 'max-choices', 'At most', 'n') + attrField(d, it, i, 'data-min-selections-message', 'Said when too few') + attrField(d, it, i, 'data-max-selections-message', 'Said when too many') + '</fieldset>'; }
    if (it.name === 'qti-text-entry-interaction') h += '<fieldset><legend>Valid answer · answer box</legend>' + attrField(d, it, i, 'pattern-mask', 'Form (pattern)') + attrField(d, it, i, 'data-patternmask-message', 'Said when the form is wrong') + '</fieldset>';
  });
  return h + '<p class="help">A student who breaks one of these gets the words you give here, if the test refuses answers that are not valid. Try it: F5, then “Refuse an answer that is not valid”.</p>';
}
/* what turning feedback off comes to in this sitting (ADR 0033) */
function fbNote() { if (T.sc.feedback) return ''; if (adaptive()) return T.sc.review ? 'This question repeats itself and may be looked back at: feedback stays, whatever this says.' : ''; return T.sc.max === 1 ? 'No feedback: there is only one attempt and feedback after it is off.' : ''; }
function propsTry(d) {
  var sc = T.sc, root = d.doc.root, restart = function (msg) { start('rules'); return msg + ' The sitting starts again.'; }, ad = root.attributes.adaptive === 'true';
  var h = '<p class="help">How this sitting goes. A question on its own has no such rules: a test gives them. These are the ones a test would use if it said nothing, with feedback, review and solution turned on so you can see them.</p>';
  h += '<fieldset><legend>Rules of the sitting</legend><div class="frow"><label for="sc-max">Attempts</label>' + (ad ? '<span id="sc-max" tabindex="0">until it is right (this question repeats itself)</span>' : sel('sc-max', sc.max, ATTEMPTS, '', function (v) { sc.max = Number(v); return restart(v === '0' ? 'As many attempts as wanted.' : plural(Number(v), 'attempt') + '.'); })) + '</div>' + (S.qn ? '<p class="help"><code>max-attempts</code></p>' : '') +
    chk('sc-fb', sc.feedback, 'Show feedback after the last attempt', function (v) { sc.feedback = v; return v ? 'Feedback stays after the last attempt.' : fbNote() || 'After the last attempt no feedback is shown. Before that it is.'; }, 'show-feedback') + (fbNote() ? '<p class="help" id="sc-fb-note">' + fbNote() + '</p>' : '') +
    chk('sc-rev', sc.review, 'Let the student look back (review)', function (v) { sc.review = v; if (!v && T.state === 'review') T.state = 'closed'; return v ? 'Review is allowed.' : 'Review is not allowed.'; }, 'allow-review') +
    chk('sc-sol', sc.solution, 'Let the student see the solution', function (v) { sc.solution = v; if (!v && T.state === 'solution') T.state = 'closed'; return v ? 'The solution may be shown.' : 'The solution is not shown.'; }, 'show-solution') +
    chk('sc-val', sc.validate, 'Refuse an answer that is not valid', function (v) { sc.validate = v; return v ? 'An answer that breaks the limits of the question is refused, with a message.' : 'Any answer can be handed in.'; }, 'validate-responses') +
    chk('sc-skip', sc.skip, 'Allow handing in nothing', function (v) { sc.skip = v; return v ? 'Skipping is allowed.' : 'An empty answer is refused.'; }, 'allow-skipping') + '</fieldset>';
  var tv = kidsE(root, 'qti-template-declaration'), shuf = all(root, 'qti-choice-interaction').some(function (c) { return c.attributes.shuffle === 'true'; });
  if (tv.length || shuf) { h += '<fieldset><legend>Numbers and order</legend>';
    if (tv.length) h += '<table><thead><tr><th scope="col">Value</th><th scope="col">Now</th><th scope="col">Fix at</th></tr></thead><tbody>' + tv.map(function (t) { var id = t.attributes.identifier; on('lock-' + id, function (v) { v = String(v).trim(); if (v === String(T.locks[id] === undefined ? '' : T.locks[id])) return ''; if (v === '') { delete T.locks[id]; start('rules'); return id + ' is drawn again each time.'; } if (isNaN(Number(v))) return { err: 'Type a number, or leave it empty to let it be drawn.' }; T.locks[id] = Number(v); start('rules'); return id + ' is fixed at ' + v + '. ' + (T.unsat ? 'With that, the condition cannot be met.' : 'The other values are drawn around it.'); }); return '<tr><th scope="row">' + esc(id) + '</th><td>' + esc(show(T.ses && T.ses.templateValues[id])) + '</td><td><input class="inp" id="lock-' + id + '" aria-label="Fix ' + esc(id) + ' at" value="' + (T.locks[id] === undefined ? '' : T.locks[id]) + '" placeholder="drawn" autocomplete="off"></td></tr>'; }).join('') + '</tbody></table>';
    h += '<button class="btn" type="button" id="draw" data-a="draw">Draw again <kbd>F9</kbd></button><p class="help">Draw ' + T.draws + '. ' + (shuf ? 'Drawing also shuffles the choices again. ' : '') + 'Fixing a value changes nothing in the question; it is only for trying.</p></fieldset>'; }
  var sups = supportsIn(root);
  h += '<fieldset><legend>Support this student has</legend>' + (sups.length ? sups.map(function (s) { return chk('sup-' + s, T.sup[s], SUPPORT[s] || s, function (v) { T.sup[s] = v; if (T.path === 'items/ebb-and-flood.xml' && T.sup.spoken && T.sup['glossary-on-screen']) done('p4'); return (SUPPORT[s] || s) + (v ? ' is on: the page shows what this student gets.' : ' is off.'); }, s === 'tts' || s === 'keyword-emphasis' ? '' : 'qti-card support="' + s + '"'); }).join('') : '<p class="help">This question has no extra content for any support.</p>') + (S.qn ? '<p class="help">Simulate PNP (ADR 0014)</p>' : '') + '</fieldset>';
  var langs = langsIn(root);
  h += '<fieldset><legend>Who looks, and in which language</legend><div class="frow"><label for="sc-view">Looking as</label>' + sel('sc-view', T.view, VIEWS, '', function (v) { T.view = v; return 'You look as ' + VIEWS.filter(function (x) { return x[0] === v; })[0][1] + '. Parts meant for others are hidden.'; }) + '</div>' +
    (langs.length ? '<div class="frow"><label for="sc-lang">Language of the support</label>' + sel('sc-lang', T.lang, [['', 'the default']].concat(langs.map(function (l) { return [l, l]; })), '', function (v) { T.lang = v; return v ? 'Support content in ' + v + '.' : 'Support content in its default language.'; }) + '</div>' : '') + '</fieldset>';
  var cx = kidsE(root, 'qti-context-declaration').map(function (c) { return c.attributes.identifier; });
  h += '<fieldset><legend>Values from outside</legend>' + cx.concat(['QTI_CONTEXT.candidateIdentifier', 'QTI_CONTEXT.testIdentifier', 'QTI_CONTEXT.environmentIdentifier']).map(function (id) { on('ctx-' + id, function (v) { if (v === (T.ctx[id] || '')) return ''; T.ctx[id] = v; start('rules'); return id + ' is ' + (v ? q(v) : 'empty') + '. The sitting starts again.'; }); return '<div class="frow"><label for="ctx-' + id + '">' + esc({ 'QTI_CONTEXT.candidateIdentifier': 'Student', 'QTI_CONTEXT.testIdentifier': 'Test', 'QTI_CONTEXT.environmentIdentifier': 'System' }[id] || id) + '</label><input class="inp" id="ctx-' + id + '" value="' + esc(T.ctx[id] || '') + '" autocomplete="off"></div>'; }).join('') + '<p class="help">What the test or the system tells the question. Only matters if a rule reads it.' + qn('qti-context-declaration · QTI_CONTEXT') + '</p></fieldset>';
  return h;
}

/* ---------- the checkup of the package ---------- */
function checkupHtml() {
  var t = totals(), cu = S.cu, rows = [], want = function (n) { return cu.show === 'attn' ? n.sev === 'e' || n.sev === 'w' : n.sev === cu.show; };
  var h = '<div class="checkup"><h2 id="cu-h" tabindex="-1">Checkup of the package</h2><p>' + (S.checked < S.docs.length ? 'Checking: ' + S.checked + ' of ' + S.docs.length + ' questions so far. ' : 'All ' + S.docs.length + ' questions are checked. ') + plural(t.docsE, 'question') + ' with errors, ' + t.docsW + ' with warnings only, ' + t.u + ' updated from QTI 3.0.0.</p>' +
    '<div class="tools"><label for="cu-show">Show</label>' + sel('cu-show', cu.show, [['attn', 'Errors and warnings (' + (t.e + t.w) + ')'], ['e', 'Errors (' + t.e + ')'], ['w', 'Warnings (' + t.w + ')'], ['n', 'Notes from trying (' + t.n + ')'], ['u', 'Updates (' + t.u + ')']], '', function (v) { cu.show = v; return ''; }) + '<label for="cu-by">together</label>' + sel('cu-by', cu.by, [['kind', 'by kind of problem'], ['doc', 'by question']], '', function (v) { cu.by = v; cu.open = {}; return ''; }) + '</div>';
  if (cu.by === 'kind') {
    var by = {}; S.docs.forEach(function (d) { (d.notes || []).filter(want).forEach(function (n) { var g = by[n.rule] || (rows.push(by[n.rule] = { rule: n.rule, sev: n.sev, items: [], docs: {} }), by[n.rule]); g.items.push({ n: n, d: d }); g.docs[d.path] = 1; }); });
    rows.sort(function (a, b) { return 'ewnu'.indexOf(a.sev) - 'ewnu'.indexOf(b.sev) || b.items.length - a.items.length; });
    h += rows.map(function (g) { var open = cu.open[g.rule], ways = waysOf(g.items[0].n, g.items[0].d).filter(function (x) { return x.all; }), nd = Object.keys(g.docs).length;
      return '<div class="crow"><div class="chead"><button class="exp" type="button" id="cx-' + g.rule + '" data-a="cuopen" data-p="' + g.rule + '" aria-expanded="' + (open ? 'true' : 'false') + '">' + sevIcon(g.sev) + '<b>' + esc(KIND[g.rule] || g.rule) + '</b>' + qn(g.rule) + '</button>' + ways.map(function (x) { return '<button class="kbtn" type="button" id="ca-' + g.rule + '" data-a="cuall" data-p="' + g.rule + '|' + esc(x.label) + '">' + esc(x.label) + ', all ' + g.items.length + '</button>'; }).join('') + '<span class="ct">' + plural(g.items.length, 'place') + ' in ' + plural(nd, 'question') + '</span></div>' +
        (open ? '<ul>' + g.items.slice(0, 40).map(function (x) { NB[nid(x.n)] = { note: x.n, d: x.d }; return '<li><button class="lnk" type="button" id="cg-' + nid(x.n) + '" data-a="goto" data-p="' + nid(x.n) + '">' + esc(titleOf(x.d)) + '</button><span>' + esc(x.n.text) + '</span></li>'; }).join('') + (g.items.length > 40 ? '<li class="muted">and ' + (g.items.length - 40) + ' more</li>' : '') + '</ul>' : '') + '</div>'; }).join('');
  } else {
    h += S.docs.filter(function (d) { return (d.notes || []).some(want); }).map(function (d) { var n = d.notes.filter(want); return '<div class="crow"><div class="chead"><button class="exp" type="button" id="cd-' + esc(d.path) + '" data-a="open" data-p="' + esc(d.path) + '">' + sevIcon(n[0].sev) + '<b>' + esc(titleOf(d)) + '</b></button><span class="ct">' + plural(count(d, 'e'), 'error') + ' · ' + plural(count(d, 'w'), 'warning') + '</span></div></div>'; }).join('');
  }
  if (!rows.length && cu.by === 'kind') h += '<p class="muted">Nothing of this kind in the package.</p>';
  return h + '<p class="muted" style="margin-top:12px">Saving is never refused. Export for delivery waits until the errors are gone; warnings and notes never stop anything.</p></div>';
}

/* ---------- the window ---------- */
function render() {
  var a = document.activeElement, keep = S.focus || (a && a.id) || '', d = cur(), isDoc = !!d; S.focus = null; H = {}; NB = {};
  byId('doctabs').innerHTML = S.tabs.map(function (p) { var t = p === 'check' ? 'Checkup' : titleOf(S.by[p]); return '<button class="doctab" role="tab" type="button" id="tab-' + esc(p) + '" data-a="open" data-p="' + esc(p) + '" aria-selected="' + (p === S.cur ? 'true' : 'false') + '">' + esc(t) + '</button>'; }).join('');
  ['page', 'try', 'xml'].forEach(function (v) { var b = byId('v-' + v); b.setAttribute('aria-pressed', isDoc && S.view === v ? 'true' : 'false'); b.disabled = !isDoc; });
  byId('showqn').setAttribute('aria-pressed', S.qn ? 'true' : 'false'); byId('win').classList.toggle('show-qn', S.qn);
  byId('ctx').innerHTML = isDoc && S.view === 'try' ? '<button class="tbtn" type="button" id="tb-again" data-a="again">Start again <kbd>Shift+F5</kbd></button><button class="tbtn" type="button" id="tb-draw" data-a="draw">Draw again <kbd>F9</kbd></button>' : '<button class="tbtn" type="button" id="tb-next" data-a="next">Next problem <kbd>F8</kbd></button><button class="tbtn" type="button" id="tb-check" data-a="checkup">Checkup of the package</button><button class="tbtn" type="button" id="tb-save" data-a="save">Save <kbd>Ctrl+S</kbd></button>';
  var f = S.filter.toLowerCase(), list = S.docs.filter(function (x) { return !f || titleOf(x).toLowerCase().indexOf(f) >= 0; }), own = list.filter(function (x) { return !x.bank; }), bank = list.filter(function (x) { return x.bank; }).sort(function (x, y) { return (count(y, 'e') ? 1 : 0) - (count(x, 'e') ? 1 : 0); }), row = function (x) { var e = count(x, 'e'), w = count(x, 'w'); return '<li><button type="button" id="pk-' + esc(x.path) + '" data-a="open" data-p="' + esc(x.path) + '"' + (x.path === S.cur ? ' aria-current="true"' : '') + '><span>' + esc(titleOf(x)) + '</span>' + (e ? '<span class="cnt" aria-label="' + plural(e, 'error') + '">' + e + '</span>' : w ? '<span class="cnt" style="color:var(--qe-warn)" aria-label="' + plural(w, 'warning') + '">' + w + '</span>' : '') + '</button></li>'; };
  byId('pkglist').innerHTML = '<li><button type="button" id="pk-check" data-a="checkup"' + (S.cur === 'check' ? ' aria-current="true"' : '') + '><span>Checkup</span></button></li><li class="pkhead">Questions (' + own.length + ')</li>' + own.map(row).join('') + '<li class="pkhead">Bank (' + bank.length + ')</li>' + bank.slice(0, f ? 60 : 16).map(row).join('') + (bank.length > (f ? 60 : 16) ? '<li class="pknote">and ' + (bank.length - (f ? 60 : 16)) + ' more: type in Filter</li>' : '');
  var desk = byId('desk'), sent = byId('sent'); sent.hidden = !(isDoc && S.view === 'try');
  if (!isDoc) { desk.innerHTML = checkupHtml(); byId('props').innerHTML = '<p class="help">The whole package. Open a row to see where; a name opens the question at that note.</p>'; }
  else if (S.view === 'xml') { desk.innerHTML = '<div id="altview"><p>' + esc(d.path) + ' as it is written (QTI 3.0.1).</p><pre id="xmltext" tabindex="0">' + esc(xmlOf(d)) + '</pre></div>'; byId('props').innerHTML = '<p class="help">Read only here. Page shows the notes.</p>'; }
  else if (S.view === 'try') {
    var ad = adaptive(), nsup = Object.keys(T.sup).filter(function (k) { return T.sup[k]; }).length;
    sent.innerHTML = '<span>You try this as</span>' + sel('se-view', T.view, VIEWS, 'Looking as', function (v) { T.view = v; return 'You look as ' + VIEWS.filter(function (x) { return x[0] === v; })[0][1] + '.'; }) + '<span>with</span>' + (ad ? '<span>attempts until it is right</span>' : sel('se-max', T.sc.max, ATTEMPTS, 'Attempts', function (v) { T.sc.max = Number(v); start('rules'); return (v === '0' ? 'As many attempts as wanted' : plural(Number(v), 'attempt')) + '. The sitting starts again.'; })) + '<span>· ' + (T.sc.feedback ? 'feedback stays after the last attempt' : fbNote() ? fbNote().replace(/\.$/, '').replace(/^N/, 'n').replace(/^T/, 't') : 'feedback goes after the last attempt') + ' · ' + (nsup ? plural(nsup, 'support') + ' on' : 'no support') + (T.sc.validate ? ' · answers that are not valid are refused' : '') + ' · the rest is in Properties</span>';
    desk.innerHTML = '<div class="sheet"><div class="paper" id="page" aria-label="The question as a student gets it">' + tryHtml(d) + '</div><aside class="margin" id="margin" aria-labelledby="mg-h">' + logHtml(d) + '</aside></div>'; byId('props').innerHTML = propsTry(d);
  } else { desk.innerHTML = '<div class="sheet"><div class="paper" id="page" aria-label="The question">' + pageHtml(d) + '</div><aside class="margin" id="margin" aria-labelledby="mg-h">' + marginHtml(d) + '</aside></div>'; byId('props').innerHTML = propsPage(d); }
  byId('props-h').textContent = isDoc && S.view === 'try' ? 'Properties of this sitting' : 'Properties';
  var t = totals(), sb = byId('sb-probs'); sb.innerHTML = isDoc ? (count(d, 'e') ? ico('error') : count(d, 'w') ? ico('warn') : ico('ok')) + '<span>This question: ' + plural(count(d, 'e'), 'error') + ' · ' + plural(count(d, 'w'), 'warning') + '</span>' : ico('note') + '<span>Checkup</span>';
  byId('sb-pkg').innerHTML = '<span>Package: ' + t.docsE + ' with errors · ' + t.docsW + ' with warnings</span>';
  byId('sb-check').textContent = S.checked < S.docs.length ? 'Checking ' + S.checked + ' of ' + S.docs.length + '…' : 'All ' + S.docs.length + ' checked' + (S.saved ? ' · saved ' + S.saved : ' · not saved yet');
  byId('sb-msg').textContent = S.msg;
  var k = keep && byId(keep); if (k && !k.disabled) k.focus();
}
function focusFirst(ids) { for (var i = 0; i < ids.length; i++) { var e = typeof ids[i] === 'string' ? (byId(ids[i]) || document.querySelector(ids[i])) : ids[i]; if (e && !e.disabled) { e.focus(); if (document.activeElement === e) return true; } } return false; }
function openDoc(p, keepView) { if (S.tabs.indexOf(p) < 0) S.tabs.push(p); if (S.tabs.length > 6) S.tabs.splice(S.tabs[0] === S.cur ? 1 : 0, 1); S.cur = p; S.at = null; S.note = null; S.pos = null; if (p !== 'check') { if (!S.by[p].notes) check(S.by[p]); if (!keepView) S.view = 'page'; S.grouped = null; S.show = 'all'; T = null; } }
function enterTry() { var d = cur(); T = sitOf(d); if (!T.ses || T.stale) start(''); S.view = 'try'; }
/* shows a note: its element on the page, the note itself in the margin */
function goNote(d, note, how) {
  if (S.cur !== d.path) openDoc(d.path); S.view = 'page'; if (S.show !== 'all' && shown(d).indexOf(note) < 0) S.show = 'all';
  S.note = note.id; S.at = note.el; S.pos = paths(d).order[note.el]; S.focus = nid(note); render(); var el = whereEl(note.el); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  var nt = byId(nid(note)); if (nt && nt.scrollIntoView) nt.scrollIntoView({ block: 'nearest' });
  var same = pool(d), i = same.indexOf(note); tell((how || '') + SEV[note.sev][0] + (i >= 0 ? ' ' + (i + 1) + ' of ' + same.length : '') + ': ' + note.text + (waysOf(note, d).length ? ' Tab for the way out.' : ''));
}
function whereEl(p) { p = String(p); while (p) { var e = document.querySelector('#page [data-p="' + p.replace(/"/g, '\\"') + '"]'); if (e) { if (!e.classList.contains('at')) e.classList.add('at'); return e; } p = p.replace(/\/[^/]*$/, ''); } return null; }
function step(dir) {
  var d = cur();
  if (d) { var pl = pool(d), i = pl.findIndex(function (n) { return n.id === S.note; }), ord = paths(d).order; if (pl.length) { var nx = pl[(i + dir + pl.length) % pl.length]; if (i < 0) { var after = pl.filter(function (n) { return S.pos != null && (dir > 0 ? ord[n.el] >= S.pos : ord[n.el] <= S.pos); }); nx = dir > 0 ? (after[0] || pl[0]) : (after[after.length - 1] || pl[pl.length - 1]); } if (nx.sev === 'e') { S.f8[d.path] = (S.f8[d.path] || 0) + 1; p6(); } return goNote(d, nx); } }
  var order = S.docs.filter(function (x) { return x.notes && x !== d; }), nd = order.filter(function (x) { return count(x, 'e'); })[0] || order.filter(function (x) { return count(x, 'w'); })[0];
  if (!nd) return tell('No errors and no warnings anywhere in the package.');
  goNote(nd, pool(nd)[0], (d ? 'Nothing left in this question. ' : '') + 'Opened ' + titleOf(nd) + '. ');
}
function p6() { var p = 'items/gauge-readings.xml'; if ((S.f8[p] || 0) >= 3 && (S.solved[p] || 0) >= 3) done('p6'); }
var A = {
  view: function (v) { if (!cur()) return; if (v === 'try') { enterTry(); render(); focusFirst(['#page input:not([disabled])', '#page button', 'se-view']); tell('Trying ' + titleOf(cur()) + ' as a student. ' + valuesWords() + ' Answer and hand in with Ctrl+Enter. F5 goes back to the page.'); } else { S.view = v; render(); focusFirst(v === 'xml' ? ['xmltext'] : ['#margin .note2', 'tb-next']); tell(v === 'xml' ? 'The XML of this question.' : 'The page, with its notes.'); } },
  qn: function () { S.qn = !S.qn; S.focus = 'showqn'; render(); tell(S.qn ? 'QTI names shown.' : 'QTI names hidden.'); },
  open: function (p) { openDoc(p); S.focus = p === 'check' ? 'cu-h' : null; render(); if (p !== 'check') { focusFirst(['#margin .note2', 'mg-show', 'tb-next']); tell(titleOf(cur()) + ' opened. ' + left(cur())); } },
  checkup: function () { openDoc('check'); render(); focusFirst(['cu-show']); var t = totals(); tell('Checkup of the package: ' + plural(t.docsE, 'question') + ' with errors, ' + t.docsW + ' with warnings only.'); },
  next: function () { step(1); }, prev: function () { step(-1); },
  where: function (id) { var b = NB[id]; if (!b) return; S.note = b.note.id; S.at = b.note.el; render(); var el = whereEl(b.note.el); if (el) { if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1'); el.focus(); el.scrollIntoView({ block: 'nearest' }); } tell('On the page: ' + (el ? el.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : 'the question itself') + '. Enter goes back to the note.'); },
  why: function (id) { var b = NB[id]; if (!b) return; S.why[b.note.id] = !S.why[b.note.id]; if (b.note.rule === 'FB-01') S.sawWhy = true; S.focus = 'y-' + id; render(); tell(S.why[b.note.id] ? byId('why-' + id).textContent : 'Closed.'); },
  solve: function (arg) {
    var a = arg.split('|'), b = NB[a[0]], i = Number(a[1]); if (!b) return; var inp = byId('in-' + a[0] + '-' + i), d = b.d, list = shown(d), at = list.indexOf(b.note), wasFb = b.note.rule === 'FB-01', pos = paths(d).order[b.note.el];
    var r = solve(d, b.note, i, inp ? inp.value : undefined); if (r.err) { tell(r.err); if (inp) { inp.setAttribute('aria-invalid', 'true'); inp.focus(); } return; }
    if (wasFb && (S.sawWhy || (T && T.log.some(function (e) { return e.k === 'attempt'; })))) done('p2'); p6();
    if (S.view === 'try' && T) { start('rules'); render(); focusFirst(['#page input:not([disabled])', 'hand']); return tell(r.msg + ' The sitting starts again with the repaired question.'); }
    var nl = shown(d), nx = nl[Math.min(at < 0 ? 0 : at, nl.length - 1)]; S.note = null; S.at = null; S.pos = pos; if (nx && S.grouped !== false && d.notes.length > 12) S.grp[nx.rule] = true; S.focus = nx ? nid(nx) : null; render(); if (!nx || !byId(nid(nx))) focusFirst(['#margin .note2[tabindex]', 'tb-next']); tell(r.msg + ' Ctrl+Z undoes it.');
  },
  solveall: function (arg) { var a = arg.split('|'), d = cur(), n = solveAll([d], a[0], a[1]); p6(); S.note = null; S.at = null; render(); focusFirst(['#margin .note2', 'mg-show', 'tb-next']); tell('Done for ' + plural(n, 'place') + ': ' + a[1].toLowerCase() + '. ' + left(d) + ' Ctrl+Z undoes it.'); },
  cuall: function (arg) { var a = arg.split('|'), n = solveAll(S.docs.filter(function (d) { return d.notes; }), a[0], a[1]); S.undo = null; render(); focusFirst(['cu-show']); tell('Done for ' + plural(n, 'place') + ' in the package: ' + a[1].toLowerCase() + '.'); },
  group: function () { var d = cur(); S.grouped = !(S.grouped === null ? d.notes.length > 12 : S.grouped); S.focus = 'mg-group'; render(); tell(S.grouped ? 'Notes of the same kind stand together.' : 'Every note on its own, in the order of the page.'); },
  grp: function (rule) { S.grp[rule] = !S.grp[rule]; S.focus = 'go-' + rule; render(); tell(S.grp[rule] ? 'The notes of this kind are shown below.' : 'Hidden.'); },
  cuopen: function (rule) { S.cu.open[rule] = !S.cu.open[rule]; S.focus = 'cx-' + rule; render(); },
  goto: function (id) { var b = NB[id]; if (b) goNote(b.d, b.note, 'Opened ' + titleOf(b.d) + '. '); },
  hand: function () { var msg = handIn(); S.focus = T.state === 'open' ? null : (T.sc.review ? 'b-review' : T.sc.solution ? 'b-solution' : 'b-again'); render(); scrollLog(); tell(msg); },
  end: function (rid) { var msg = handIn(rid); render(); scrollLog(); tell(msg); },
  state: function (st) { T.state = st; p1check(); S.focus = st === 'closed' ? (T.sc.review ? 'b-review' : 'b-again') : 'b-back'; render(); tell(st === 'review' ? 'Review: the answers as they were handed in. Nothing can be changed.' : st === 'solution' ? 'Solution: the right answers are filled in.' : 'Back at the result.'); },
  again: function () { if (S.view !== 'try') enterTry(); start('again'); render(); focusFirst(['#page input:not([disabled])', 'hand']); tell('A new sitting. ' + valuesWords()); },
  draw: function () { if (S.view !== 'try') enterTry(); var m = redraw(); S.focus = (document.activeElement && document.activeElement.id) || 'draw'; render(); if (!document.activeElement || document.activeElement === document.body) focusFirst(['draw', 'tb-draw']); tell(m); },
  free: function (id) { delete T.locks[id]; start('rules'); render(); focusFirst(['lock-' + id]); tell(id + ' is drawn again. ' + valuesWords()); },
  det: function (i) { T.det[i] = !T.det[i]; S.focus = 'det-' + i; render(); tell(T.det[i] ? 'Details shown: the results before and after, and the rules that ran.' : 'Details hidden.'); },
  save: function () { S.docs.forEach(function (d) { if (!d.notes) check(d); }); S.checked = S.docs.length; var n = new Date(); S.saved = ('0' + n.getHours()).slice(-2) + ':' + ('0' + n.getMinutes()).slice(-2); var t = totals(); render(); tell('Saved. Everything is checked: ' + plural(t.e, 'error') + ' in ' + plural(t.docsE, 'question') + ', ' + plural(t.w, 'warning') + '. Saving is never refused; the checkup shows them.'); }
};
function scrollLog() { var m = byId('margin'), l = m && m.lastElementChild; if (l && l.scrollIntoView) l.scrollIntoView({ block: 'nearest' }); }
var win = byId('win');
win.addEventListener('click', function (e) { var b = e.target.closest('[data-a]'); if (b && !b.disabled && A[b.dataset.a]) A[b.dataset.a](b.dataset.p); });
win.addEventListener('change', function (e) {
  var t = e.target;
  if (t.dataset.r && T && S.view === 'try') { var rid = t.dataset.r; if (t.type === 'radio') T.resp[rid] = [t.value]; else if (t.type === 'checkbox') T.resp[rid] = Array.from(document.querySelectorAll('input[name="in-' + rid + '"]:checked')).map(function (x) { return x.value; }); else T.resp[rid] = t.value; return; }
  if (t.id === 'pkg-filter') return;
  field(t, false);
});
/* a field of the window changed. The page is drawn again a moment later: by then Tab has moved the focus, and it is kept */
function field(t, now) {
  var fn = H[t.id]; if (!fn) return; var r = fn(t.type === 'checkbox' ? t.checked : t.value, t);
  if (r && r.err) { t.setAttribute('aria-invalid', 'true'); tell(r.err); return; }
  var go = function () { render(); if (typeof r === 'string' && r) tell(r); }; if (now) go(); else setTimeout(go, 0);
}
win.addEventListener('input', function (e) { var t = e.target; if (t.id === 'pkg-filter') { S.filter = t.value; render(); } else if (t.dataset.r && t.type !== 'radio' && t.type !== 'checkbox' && T) T.resp[t.dataset.r] = t.value; });
document.addEventListener('keydown', function (e) {
  var k = e.key, t = e.target, mod = e.ctrlKey || e.metaKey;
  if (k === 'Enter' && t.tagName === 'INPUT' && t.type === 'text' && H[t.id]) { e.preventDefault(); return field(t, true); }
  if (k === 'Enter' && t.tagName === 'INPUT' && /^in-n\d+-\d+$/.test(t.id)) { e.preventDefault(); var mm = /^in-(n\d+)-(\d+)$/.exec(t.id); return A.solve(mm[1] + '|' + mm[2]); }
  if (k === 'F8') { e.preventDefault(); return step(e.shiftKey ? -1 : 1); }
  if (k === 'F5') { e.preventDefault(); if (!cur()) return tell('Open a question first.'); return e.shiftKey ? A.again() : A.view(S.view === 'try' ? 'page' : 'try'); }
  if (k === 'F9') { e.preventDefault(); if (cur()) A.draw(); return; }
  if (mod && k === 'Enter' && S.view === 'try' && cur()) { e.preventDefault(); if (t.dataset && t.dataset.r && t.type !== 'radio' && t.type !== 'checkbox') T.resp[t.dataset.r] = t.value; return A.hand(); }
  if (mod && (k === 's' || k === 'S')) { e.preventDefault(); return A.save(); }
  if (mod && (k === 'z' || k === 'Z') && !(t.tagName === 'INPUT' && t.type !== 'checkbox' && t.type !== 'radio')) { e.preventDefault(); undo(); S.note = null; S.at = null; render(); focusFirst(['#margin .note2', 'tb-next']); return; }
  if (k === 'F6') { e.preventDefault(); var parts = [['pkg-filter'], ['#page [tabindex="0"]', '#page input:not([disabled])', '#page button:not([disabled])', 'cu-show', 'xmltext'], ['#margin .note2[tabindex]', '#margin button', 'mg-show'], ['#props input', '#props select', '#props [tabindex="0"]'], ['v-page']], zone = t.closest ? (t.closest('nav.pkg') ? 0 : t.closest('#page, .checkup, #altview') ? 1 : t.closest('#margin') ? 2 : t.closest('aside.props') ? 3 : 4) : 4; for (var i = 1; i <= 5; i++) { var z = (zone + (e.shiftKey ? 5 - i : i)) % 5; if (focusFirst(parts[z])) return; } return; }
  if (k === 'Enter' && t.dataset && t.dataset.p && t.closest('#page') && S.view === 'page' && t.getAttribute('aria-describedby')) { e.preventDefault(); var n = byId(t.getAttribute('aria-describedby')); if (n) { n.focus(); tell(n.getAttribute('aria-label')); } return; }
  if (k === 'Enter' && t.dataset && t.dataset.p && t.closest('#page') && S.view === 'page' && S.note) { e.preventDefault(); var b = Object.keys(NB).filter(function (id) { return NB[id].note.id === S.note; })[0]; if (b && byId(b)) byId(b).focus(); return; }
  if ((k === 'ArrowDown' || k === 'ArrowUp') && t.classList && t.classList.contains('note2') && t.closest('#margin')) { var ns = Array.from(document.querySelectorAll('#margin .note2[tabindex="0"]')), j = ns.indexOf(t) + (k === 'ArrowDown' ? 1 : -1); if (ns[j]) { e.preventDefault(); ns[j].focus(); } return; }
  if (k === 'Enter' && t.classList && t.classList.contains('note2') && t.id && NB[t.id] && S.view === 'page') { e.preventDefault(); A.where(t.id); }
});
window.__qe = { S: function () { return S; }, T: function () { return T; }, xml: function (p) { return xmlOf(S.by[p || S.cur]); }, notes: function (p) { return (S.by[p || S.cur].notes || []).map(function (n) { return { sev: n.sev, rule: n.rule, src: n.src, text: n.text, path: n.path }; }); }, done: function () { return Object.keys(DONE); }, docs: function () { return S.docs.map(function (d) { return d.path; }); }, totals: totals };
load(); render(); focusFirst(['#margin .note2', 'tb-next']);
/* the rest of the package is checked behind the work; only the status bar follows it until it is done */
(function bg() { if (background()) { var t = totals(); byId('sb-check').textContent = 'Checking ' + S.checked + ' of ' + S.docs.length + '…'; byId('sb-pkg').innerHTML = '<span>Package: ' + t.docsE + ' with errors · ' + t.docsW + ' with warnings</span>'; setTimeout(bg, 30); } else { render(); tell('The whole package is checked: ' + plural(totals().docsE, 'question') + ' with errors.'); } })();
