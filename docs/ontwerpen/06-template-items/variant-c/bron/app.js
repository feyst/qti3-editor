/* Step 6, variant C: "Write one example, then let it vary". The page always shows a real draw; a number in the text becomes a value
   that varies; the table under the page has the values as columns and the draws as rows. Every draw and score comes from the engine
   of packages/qti-model (QtiRp), run on the XML this editor writes. */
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

/* ---------- updating in place ---------- */
function nodeKey(n) { return n.nodeType === 1 ? (n.id || '') : ''; }
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.parentNode.replaceChild(b, a); return; }
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  var i, n; for (i = a.attributes.length - 1; i >= 0; i--) { n = a.attributes[i].name; if (!b.hasAttribute(n)) a.removeAttribute(n); }
  for (i = 0; i < b.attributes.length; i++) if (a.getAttribute(b.attributes[i].name) !== b.attributes[i].value) a.setAttribute(b.attributes[i].name, b.attributes[i].value);
  var typing = a === document.activeElement && S.dirty;
  if (a.tagName === 'INPUT') { if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.hasAttribute('checked'); else if (!typing && a.value !== (b.getAttribute('value') || '')) a.value = b.getAttribute('value') || ''; return; }
  if (a.isContentEditable && typing) return;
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
var M, S = { sel: null, pop: null, view: 'page', undo: null, dirty: false, dock: 'draws', tryOn: null }, H = {};
function uid(p) { M.n = (M.n || 0) + 1; return p + M.n; }
function snap() { S.undo = JSON.stringify(M); }
function v(id) { return M.vars.filter(function (x) { return x.id === id; })[0]; }
function qs() { return M.blocks.filter(function (b) { return b.k === 'q'; }); }
function conds() { var out = []; M.blocks.forEach(function (b) { if (b.k === 'tb' && b.when) out.push({ id: b.id, when: b.when }); if (b.choices) b.choices.forEach(function (c) { if (c.when) out.push({ id: c.id, when: c.when }); }); }); return out; }
var KINDS = [['randint', 'a random whole number'], ['randfloat', 'a random number with decimals'], ['oneof', 'one of a list'], ['formula', 'worked out from other values'], ['fixed', 'always the same']];
/* the formula that sets a value, in workbook notation */
function varFormula(x) { return x.kind === 'randint' ? 'RANDBETWEEN(' + x.lo + ', ' + x.hi + (+x.step > 1 ? ', ' + x.step : '') + ')' : x.kind === 'randfloat' ? 'RANDFLOAT(' + x.lo + ', ' + x.hi + ')' : x.kind === 'oneof' ? 'RANDOMOF(' + x.list.split(/\s*;\s*/).filter(Boolean).map(function (s) { return isNaN(+s) ? (/^[A-Za-z_][\w.-]*$/.test(s) ? '#' + s : '"' + s + '"') : s; }).join(', ') + ')' : x.kind === 'formula' ? x.f : (isNaN(+x.f) ? '"' + x.f + '"' : x.f); }
var OPS = [['even', 'is even'], ['odd', 'is odd'], ['ne', 'is not equal to'], ['eq', 'is equal to'], ['lt', 'is less than'], ['gt', 'is more than'], ['lte', 'is at most'], ['gte', 'is at least'], ['formula', 'fits the formula']];
function condFormula(c) { return c.op === 'formula' ? c.f : c.op === 'even' ? 'MOD(' + c.l + ', 2) = 0' : c.op === 'odd' ? 'MOD(' + c.l + ', 2) = 1' : c.l + { ne: ' <> ', eq: ' = ', lt: ' < ', gt: ' > ', lte: ' <= ', gte: ' >= ' }[c.op] + c.r; }
function condWords(c) { return c.op === 'formula' ? c.f : c.l + ' ' + OPS.filter(function (o) { return o[0] === c.op; })[0][1] + (c.op === 'even' || c.op === 'odd' ? '' : ' ' + c.r); }
/* kinds of every value, in order: a value can only use the ones above it. errs: what is wrong with which one */
function typesOf() {
  var vars = {}, errs = {};
  M.vars.forEach(function (x) { try { vars[x.id] = typeOf(parseFormula(varFormula(x)), vars); } catch (e) { errs[x.id] = e.message; vars[x.id] = { bt: 'integer', card: 'single' }; } });
  qs().forEach(function (q) { vars[q.rid] = { bt: q.bt, card: 'single', resp: 1 }; });
  return { vars: vars, errs: errs };
}
function showVar(id) { return 'SHOW_' + id; }

/* ---------- XML: declarations, template processing, body, scoring ---------- */
function isF(s) { return /^\s*=/.test(String(s)); }
function xmlItem() {
  var ty = typesOf(), vars = ty.vars, I = '    ', o = '<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="' + M.ident + '" title="' + xe(M.title) + '" adaptive="false" time-dependent="false" xml:lang="en">\n';
  var scored = qs().filter(function (q) { return q.correct !== ''; }), tp = [], ex = function (f, ind) { return exprXml(parseFormula(f), ind, vars); };
  qs().forEach(function (q) { var kids = (q.def !== '' && !isF(q.def) ? '    <qti-default-value><qti-value>' + xe(q.def) + '</qti-value></qti-default-value>\n' : '') + (q.correct !== '' && !isF(q.correct) ? '    <qti-correct-response><qti-value>' + xe(q.correct) + '</qti-value></qti-correct-response>\n' : ''); o += '  <qti-response-declaration identifier="' + q.rid + '" cardinality="single" base-type="' + q.bt + '"' + (kids ? '>\n' + kids + '  </qti-response-declaration>' : '/>') + '\n'; });
  o += '  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="' + scored.length + '">\n    <qti-default-value><qti-value>0</qti-value></qti-default-value>\n  </qti-outcome-declaration>\n  <qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float">\n    <qti-default-value><qti-value>' + scored.length + '</qti-value></qti-default-value>\n  </qti-outcome-declaration>\n';
  M.vars.forEach(function (x) { var t = vars[x.id]; o += '  <qti-template-declaration identifier="' + x.id + '" cardinality="' + t.card + '" base-type="' + t.bt + '"' + (x.paramVar ? ' param-variable="true"' : '') + (x.mathVar ? ' math-variable="true"' : '') + (x.def !== '' && x.def != null ? '>\n    <qti-default-value><qti-value>' + xe(x.def) + '</qti-value></qti-default-value>\n  </qti-template-declaration>' : '/>') + '\n'; });
  conds().forEach(function (c) { o += '  <qti-template-declaration identifier="' + showVar(c.id) + '" cardinality="single" base-type="identifier"/>\n'; });
  M.vars.forEach(function (x) { if (!ty.errs[x.id]) tp.push(I + '<qti-set-template-value identifier="' + x.id + '">\n' + ex(varFormula(x), I + '  ') + '\n' + I + '</qti-set-template-value>'); });
  M.cons.forEach(function (c) { try { tp.push(I + '<qti-template-constraint>\n' + ex(condFormula(c), I + '  ') + '\n' + I + '</qti-template-constraint>'); } catch (e) { /* a draft: said in Problems */ } });
  conds().forEach(function (c) { try { tp.push(I + '<qti-template-condition>\n' + I + '  <qti-template-if>\n' + ex(condFormula(c.when), I + '    ') + '\n' + I + '    <qti-set-template-value identifier="' + showVar(c.id) + '">\n' + I + '      <qti-base-value base-type="identifier">' + c.id + '</qti-base-value>\n' + I + '    </qti-set-template-value>\n' + I + '  </qti-template-if>\n' + I + '</qti-template-condition>'); } catch (e) { /* draft */ } });
  qs().forEach(function (q) { try { if (isF(q.correct)) tp.push(I + '<qti-set-correct-response identifier="' + q.rid + '">\n' + ex(q.correct, I + '  ') + '\n' + I + '</qti-set-correct-response>'); if (isF(q.def)) tp.push(I + '<qti-set-default-value identifier="' + q.rid + '">\n' + ex(q.def, I + '  ') + '\n' + I + '</qti-set-default-value>'); } catch (e) { /* draft */ } });
  if (tp.length) o += '  <qti-template-processing>\n' + tp.join('\n') + '\n  </qti-template-processing>\n';
  var th = function (c) { return c.when ? ' template-identifier="' + showVar(c.id) + '"' + (c.when.sh === 'hide' ? ' show-hide="hide"' : ' show-hide="show"') : ''; };
  var inline = function (html) { return html.replace(/<br>/g, '').replace(/&nbsp;/g, ' ').replace(/<span data-pv="(\w+)"><\/span>/g, function (m, id) { return '\u0001' + id + '\u0001'; }).replace(/<[^>]+>/g, '').replace(/\u0001(\w+)\u0001/g, function (m, id) { var p = M.pvs[id]; if (!p || !v(p.v)) return ''; var f = p.dec !== '' && p.dec != null ? '%.' + p.dec + 'f' : p.format; return '<qti-printed-variable identifier="' + p.v + '"' + (f ? ' format="' + xe(f) + '"' : '') + (p.base && p.base !== '10' ? ' base="' + xe(p.base) + '"' : '') + (p.index ? ' index="' + xe(p.index) + '"' : '') + (p.power ? ' power-form="true"' : '') + (p.field ? ' field="' + xe(p.field) + '"' : '') + (p.delimiter && p.delimiter !== ';' ? ' delimiter="' + xe(p.delimiter) + '"' : '') + (p.mapping && p.mapping !== '=' ? ' mapping-indicator="' + xe(p.mapping) + '"' : '') + '/>'; }); };
  o += '  <qti-item-body>\n';
  M.blocks.forEach(function (b) {
    if (b.k === 'p') o += I + '<p>' + inline(b.html) + '</p>\n';
    if (b.k === 'tb') o += I + '<qti-template-block' + th(b).replace(' show-hide', ' identifier="' + b.id + '" show-hide') + '>\n' + I + '  <qti-content-body><p>' + inline(b.html) + '</p></qti-content-body>\n' + I + '</qti-template-block>\n';
    if (b.k === 'q' && b.choices) o += I + '<qti-choice-interaction response-identifier="' + b.rid + '" max-choices="1">\n' + I + '  <qti-prompt>' + inline(b.html) + '</qti-prompt>\n' + b.choices.map(function (c) { return I + '  <qti-simple-choice identifier="' + c.id + '"' + th(c) + '>' + xe(c.text) + '</qti-simple-choice>'; }).join('\n') + '\n' + I + '</qti-choice-interaction>\n';
    if (b.k === 'q' && !b.choices) o += I + '<p>' + inline(b.html) + ' <qti-text-entry-interaction response-identifier="' + b.rid + '" expected-length="6"/></p>\n';
  });
  o += '  </qti-item-body>\n';
  if (scored.length) o += '  <qti-response-processing>\n' + I + '<qti-set-outcome-value identifier="SCORE">\n' + I + '  <qti-base-value base-type="float">0</qti-base-value>\n' + I + '</qti-set-outcome-value>\n' + scored.map(function (q) { var t = q.bt === 'float' ? 'qti-equal' : 'qti-match'; return I + '<qti-response-condition>\n' + I + '  <qti-response-if>\n' + I + '    <' + t + '>\n' + I + '      <qti-variable identifier="' + q.rid + '"/>\n' + I + '      <qti-correct identifier="' + q.rid + '"/>\n' + I + '    </' + t + '>\n' + I + '    <qti-set-outcome-value identifier="SCORE">\n' + I + '      <qti-sum>\n' + I + '        <qti-variable identifier="SCORE"/>\n' + I + '        <qti-base-value base-type="float">1</qti-base-value>\n' + I + '      </qti-sum>\n' + I + '    </qti-set-outcome-value>\n' + I + '  </qti-response-if>\n' + I + '</qti-response-condition>'; }).join('\n') + '\n  </qti-response-processing>\n';
  return o + '</qti-assessment-item>\n';
}

/* ---------- draws: the engine runs the template processing of the XML above, with a seed per draw ---------- */
var CACHE = { xml: '', root: null, d: {} };
function itemRoot() { var x = xmlItem(); if (CACHE.xml !== x) { CACHE = { xml: x, d: {}, root: null }; try { CACHE.root = QtiRp.parseItem(x).root; } catch (e) { CACHE.err = String(e.message || e); } } return CACHE.root; }
function draw(seed) {
  var root = itemRoot(); if (!root) return { vals: {}, correct: {}, tries: 0, failed: false, err: CACHE.err };
  if (!CACHE.d[seed]) { try { var r = QtiRp.runTemplateProcessing(root, { random: QtiRp.seededRandom(seed) }); CACHE.d[seed] = { raw: r, vals: r.templateValues, correct: r.correctResponses, defaults: r.defaults, tries: r.attempts, failed: r.constraintsFailed, msgs: r.messages.map(function (m) { return m.code || m.message; }) }; } catch (e) { CACHE.d[seed] = { vals: {}, correct: {}, tries: 0, failed: false, err: String(e.message || e) }; } }
  return CACHE.d[seed];
}
function cur() { return draw(M.draws[M.cur].seed); }
function scalar(val) { return val == null ? null : val.value; }
function plain(val) { var s = scalar(val); return s == null ? '–' : Array.isArray(s) ? s.join('; ') : typeof s === 'number' ? String(+s.toFixed(6)) : String(s); }
/* how a value is printed in the text (qti-printed-variable): done by the player, shown here the same way */
function printed(p, val) {
  var s = scalar(val); if (s == null) return ''; if (Array.isArray(s)) { if (p.index) s = s[+p.index - 1]; else return s.join(p.delimiter || ';'); } if (typeof s !== 'number') return String(s);
  if (p.dec !== '' && p.dec != null) return s.toFixed(+p.dec); if (p.base && p.base !== '10' && Number.isInteger(s)) return s.toString(+p.base);
  var m = /^%(?:\.(\d+))?([dfiexX])$/.exec(p.format || ''); if (m) return m[2] === 'e' ? s.toExponential(m[1] ? +m[1] : 6) : /[xX]/.test(m[2]) ? Math.round(s).toString(16) : m[2] === 'f' ? s.toFixed(m[1] ? +m[1] : 6) : String(Math.round(s));
  if (p.power) { var e = s.toExponential().split('e'); return e[0] + ' × 10^' + (+e[1]); } return String(+s.toFixed(6));
}
function condTrue(c, d) { var val = d.vals[showVar(c.id)], on = scalar(val) === c.id; return c.when.sh === 'hide' ? !on : on; }
function newSeed() { M.seedN = (M.seedN || 100) + 37; return M.seedN; }
function redraw() { M.draws.forEach(function (d) { if (!d.locked) d.seed = newSeed(); }); }
/* your own example: look for the draw that gives exactly the numbers you typed, and lock it as draw 1 */
function keepExample() {
  var ids = Object.keys(M.example || {}).filter(function (id) { return v(id); }); if (!ids.length) return '';
  for (var s = 1; s <= 4000; s++) { var d = draw(s); if (ids.every(function (id) { return String(scalar(d.vals[id])) === String(M.example[id]); })) { M.draws[0] = { seed: s, locked: true, mine: true }; return ' Draw 1 is your own example, locked.'; } }
  M.draws[0].mine = false; return ' Your own example no longer fits; draw 1 is another one.';
}

/* ---------- problems ---------- */
function problems() {
  var out = [], ty = typesOf(), used = {}, all = JSON.stringify([M.vars.map(varFormula), M.cons.map(condFormula), conds().map(function (c) { return condFormula(c.when); }), qs().map(function (q) { return [q.correct, q.def]; })]);
  Object.keys(M.pvs).forEach(function (id) { if (blockOfPv(id)) used[M.pvs[id].v] = 1; });
  M.vars.forEach(function (x) { if (ty.errs[x.id]) out.push({ sev: 'e', rule: 'EXPR-01', text: 'The value ' + x.id + ' cannot be worked out: ' + ty.errs[x.id] + ' It is a draft and not in the file.', sel: 'v:' + x.id }); else if (!used[x.id] && !new RegExp('\\b' + x.id + '\\b').test(all.replace(new RegExp('"' + x.id + '"', 'g'), ''))) out.push({ sev: 'h', rule: '', text: 'The value ' + x.id + ' is not used in the text, in a formula or in a condition.', sel: 'v:' + x.id });
    if (x.kind !== 'fixed' && x.kind !== 'formula' && +x.hi < +x.lo && x.kind !== 'oneof') out.push({ sev: 'e', rule: '', text: x.id + ' runs from ' + x.lo + ' to ' + x.hi + ': the end lies before the start.', sel: 'v:' + x.id }); });
  var fails = M.draws.filter(function (d) { return draw(d.seed).failed; }).length, e0 = cur().err;
  if (e0) out.push({ sev: 'e', rule: '', text: 'The engine cannot run this item: ' + e0, sel: null });
  if (fails) out.push({ sev: 'w', rule: 'ADR 0014', text: 'For ' + fails + ' of the ' + M.draws.length + ' draws no values fit the conditions after 100 tries. A student then gets the starting values. Loosen a condition, or give the values a starting value.', sel: 'cons' });
  M.cons.forEach(function (c, i) { try { if (typeOf(parseFormula(condFormula(c)), ty.vars).bt !== 'boolean') throw new Error('It gives a ' + words(typeOf(parseFormula(condFormula(c)), ty.vars)) + ', not yes or no.'); } catch (e) { out.push({ sev: 'e', rule: 'RP-03', text: 'The condition “' + condWords(c) + '” cannot be used: ' + e.message, sel: 'cons' }); } });
  qs().forEach(function (q) { if (q.correct !== '' && !isF(q.correct) && M.vars.some(function (x) { return x.kind !== 'fixed'; })) out.push({ sev: 'w', rule: '', text: 'The correct answer of “' + q.label + '” is ' + q.correct + ' in every draw, while the numbers in the text change. Type = and a formula.', sel: q.id });
    if (isF(q.correct)) { try { var t = typeOf(parseFormula(q.correct), ty.vars); if (t.bt !== q.bt) out.push({ sev: 'e', rule: 'TPL-01', text: 'The formula of the correct answer gives a ' + words(t) + ', but the answer box takes a ' + words({ bt: q.bt, card: 'single' }) + '.', sel: q.id }); } catch (e) { out.push({ sev: 'e', rule: 'EXPR-01', text: 'The formula of the correct answer cannot be read: ' + e.message, sel: q.id }); } } });
  var rank = { e: 0, w: 1, n: 2, h: 3 }; return out.sort(function (a, b) { return rank[a.sev] - rank[b.sev]; });
}

/* ---------- the page ---------- */
function fS(id, val, opts, label, fn) { H[id] = fn; return '<select class="sf" id="' + id + '" aria-label="' + esc(label) + '">' + opts.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(val) === String(p[0]) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'; }
function fT(id, val, label, fn, cls, ph) { H[id] = fn; return '<input class="sf ' + (cls || '') + '" type="text" id="' + id + '" value="' + esc(val) + '" aria-label="' + esc(label) + '" autocomplete="off" spellcheck="false"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '>'; }
var SENT = { 'tpl.value.range': '{name} is {kind} from {from} to {to}.', 'tpl.value.list': '{name} is {kind}: {list}.', 'tpl.value.formula': '{name} is {kind}: = {formula}', 'tpl.value.fixed': '{name} is {kind}: {value}.', 'tpl.print': 'Here it is shown {decimals}.', 'tpl.answer': 'The correct answer is {answer} {now}', 'tpl.when': 'Show this {showHide} {value} {is} {other}', 'tpl.only': 'Only use draws where {value} {is} {other}' };
function fill(key, parts) { return SENT[key].replace(/\{(\w+)\}/g, function (m, n) { return parts[n] == null ? '' : parts[n]; }); }
function rename(x, nv) { nv = nv.trim(); if (!/^[A-Za-z_][\w]*$/.test(nv)) return { err: 'A name starts with a letter and has letters, digits and _ only.' }; if (nv !== x.id && (v(nv) || qs().some(function (q) { return q.rid === nv; }) || /^(SCORE|MAXSCORE|numAttempts|duration|completionStatus)$/.test(nv) || FUNCS[nv.toUpperCase()])) return { err: 'The name ' + nv + ' is already in use (DECL-01).' }; var re = new RegExp('\\b' + x.id + '\\b', 'g'), old = x.id; M.vars.forEach(function (y) { if (y.f) y.f = y.f.replace(re, nv); ['lo', 'hi', 'step'].forEach(function (k) { if (y[k] === old) y[k] = nv; }); }); M.cons.concat(conds().map(function (c) { return c.when; })).forEach(function (c) { ['l', 'r', 'f'].forEach(function (k) { if (typeof c[k] === 'string') c[k] = c[k].replace(re, nv); }); }); qs().forEach(function (q) { ['correct', 'def'].forEach(function (k) { if (isF(q[k])) q[k] = q[k].replace(re, nv); }); }); Object.keys(M.pvs).forEach(function (k) { if (M.pvs[k].v === old) M.pvs[k].v = nv; }); if (M.example && old in M.example) { M.example[nv] = M.example[old]; delete M.example[old]; } x.id = nv; if (S.sel === 'v:' + old) S.sel = 'v:' + nv; return 'Renamed to ' + nv + '. Formulas and conditions follow.'; }
function numOrVar(s, what) { s = String(s).trim(); if (s === '' || (isNaN(+s) && !v(s))) return { err: what + ' is a number, or the name of another value.' }; return null; }
function setKind(x, k) { x.kind = k; if (k === 'randint') { x.lo = Math.round(+x.lo) || 2; x.hi = Math.round(+x.hi) || 9; } if (k === 'randfloat') { x.lo = x.lo || 1; x.hi = x.hi || 10; } if (k === 'oneof' && !x.list) x.list = '2; 4; 6'; if (k === 'formula' && !x.f) x.f = M.vars.filter(function (y) { return y !== x; }).slice(0, 2).map(function (y) { return y.id; }).join(' * ') || '1'; if (k === 'fixed' && (x.f == null || isNaN(+x.f))) x.f = '1'; return { randint: 'A whole number between the two ends, both included.', randfloat: 'Any number between the two ends. In the text, choose how many decimals to show.', oneof: 'One of the values of the list, each as likely. Separate them with ;', formula: 'Worked out from the values above it. Type a formula, as in a spreadsheet.', fixed: 'The same in every draw.' }[k]; }
function valueSentence(x, pre) {
  var P = { name: fT(pre + 'nm-' + x.id, x.id, 'Name of the value', function (nv) { return rename(x, nv); }, 'mono nm'), kind: fS(pre + 'kd-' + x.id, x.kind, KINDS, 'What kind of value', function (k) { return setKind(x, k); }) };
  if (x.kind === 'randint' || x.kind === 'randfloat') { P.from = fT(pre + 'lo-' + x.id, x.lo, 'From', function (s) { var e = numOrVar(s, 'The start'); if (e) return e; x.lo = s.trim(); }, 'n'); P.to = fT(pre + 'hi-' + x.id, x.hi, 'To', function (s) { var e = numOrVar(s, 'The end'); if (e) return e; x.hi = s.trim(); }, 'n'); return fill('tpl.value.range', P); }
  if (x.kind === 'oneof') { P.list = fT(pre + 'li-' + x.id, x.list, 'The list, values separated by ;', function (s) { if (!s.split(';').filter(function (z) { return z.trim(); }).length) return { err: 'Give at least one value.' }; x.list = s.trim(); }, 'wide'); return fill('tpl.value.list', P); }
  var fx = function (s) { s = s.replace(/^\s*=/, '').trim(); try { var others = {}, ty = typesOf().vars; M.vars.slice(0, M.vars.indexOf(x)).forEach(function (y) { others[y.id] = ty[y.id]; }); typeOf(parseFormula(s), others); } catch (e) { return { err: e.message + (v((/called (\w+)/.exec(e.message) || [])[1]) ? ' It stands below this one: a value can only use the values above it.' : '') }; } x.f = s; };
  if (x.kind === 'formula') { P.formula = fT(pre + 'fx-' + x.id, x.f, 'Formula', fx, 'mono wide'); return fill('tpl.value.formula', P); }
  P.value = fT(pre + 'fx-' + x.id, x.f, 'Value', function (s) { if (!s.trim()) return { err: 'Give the value.' }; x.f = s.trim(); }, 'n'); return fill('tpl.value.fixed', P);
}
function condSentence(c, id, key, subject) {
  var names = M.vars.map(function (x) { return [x.id, x.id]; }), P = { showHide: key === 'tpl.when' ? fS('c-sh-' + id, c.sh || 'show', [['show', 'only when'], ['hide', 'except when']], 'Only when or except when', function (s) { c.sh = s; }) : '',
    value: c.op === 'formula' ? '' : fS('c-l-' + id, c.l, names, 'Which value', function (s) { c.l = s; }), is: fS('c-op-' + id, c.op, OPS, 'Compared how', function (s) { c.op = s; if (s === 'formula' && !c.f) c.f = c.l + ' > 0'; if (!c.r) c.r = '0'; }),
    other: c.op === 'even' || c.op === 'odd' ? '' : c.op === 'formula' ? '= ' + fT('c-f-' + id, c.f, 'Formula that gives yes or no', function (s) { s = s.replace(/^\s*=/, '').trim(); try { if (typeOf(parseFormula(s), typesOf().vars).bt !== 'boolean') return { err: 'This formula gives a value, not yes or no. Compare it with something, for example ' + s + ' > 0.' }; } catch (e) { return { err: e.message }; } c.f = s; }, 'mono wide') : fT('c-r-' + id, c.r, 'A number or another value', function (s) { var e = numOrVar(s, 'This'); if (e) return e; c.r = s.trim(); }, 'n') };
  return fill(key, P).replace('Show this ', 'Show this ' + (subject || '') + ' ');
}
function blockOfPv(id) { return M.blocks.filter(function (b) { return b.html && b.html.indexOf('data-pv="' + id + '"') >= 0; })[0]; }
function chips(html, d, student) { return html.replace(/<span data-pv="(\w+)"><\/span>/g, function (m, id) { var p = M.pvs[id], x = p && v(p.v); if (!x) return ''; var val = printed(p, d.vals[x.id]); return student ? esc(val) : '<span class="pv' + (S.sel === 'pv:' + id ? ' is-sel' : '') + '" contenteditable="false" id="pv-' + id + '" data-pv="' + id + '" tabindex="0" role="button" aria-haspopup="dialog" aria-expanded="' + (S.pop === id) + '" aria-label="' + esc('Value ' + x.id + ': ' + (val || 'empty') + ' in this draw. ' + cap(KINDS.filter(function (k) { return k[0] === x.kind; })[0][1]) + '. Enter to change it.') + '" data-name="' + esc(x.id) + '">' + esc(val || '–') + '</span>'; }); }
function popHtml(id) {
  var p = M.pvs[id], x = v(p.v), t = typesOf().vars[x.id];
  return '<div class="obj inpop is-sel" id="pop-' + id + '" role="dialog" aria-label="' + esc('The value ' + x.id) + '"><span class="otab" aria-hidden="true">' + svg('i-dice') + 'A value that varies</span><p class="sentence" id="sen-' + id + '">' + valueSentence(x, 's-') + '</p>' + (t.bt === 'float' || t.bt === 'integer' ? '<p class="sentence" id="sen2-' + id + '">' + fill('tpl.print', { decimals: fS('s-dec-' + id, p.dec == null ? '' : p.dec, [['', 'as it is'], ['0', 'without decimals'], ['1', 'with 1 decimal'], ['2', 'with 2 decimals'], ['3', 'with 3 decimals']], 'How many decimals are shown here', function (s) { p.dec = s; if (s !== '') p.format = ''; }) }) + '</p>' : '') + '<div class="ofoot"><span class="sum">In this draw: ' + esc(plain(cur().vals[x.id])) + '</span><button class="kbtn" type="button" id="pvdone-' + id + '" data-pvdone="' + id + '">Done</button></div></div>';
}
function renderPage() {
  var d = cur(), h = '';
  if (S.tryOn) { setHtml(page, tryHtml()); return; }
  h += '<div class="banner" id="banner" role="note"><b>' + (M.vars.length ? 'This is draw ' + (M.cur + 1) + ' of ' + M.draws.length + (M.draws[M.cur].mine ? ', your own example' : '') + '.' : 'A fixed question.') + '</b> ' + (M.vars.length ? 'The numbers with a dotted line differ per student. Select a number and choose Make it vary to add one.' : 'Select a number in the text and choose <b>Make it vary</b> (Ctrl+Alt+V): the question then gets other numbers for every student.') + '</div><h2 class="ptitle2" id="pt" tabindex="-1">' + esc(M.title) + '</h2>';
  M.blocks.forEach(function (b) {
    var pops = ''; (b.html || '').replace(/data-pv="(\w+)"/g, function (m, id) { if (S.pop === id && M.pvs[id]) pops += popHtml(id); });
    if (b.k === 'p') h += '<p class="blk" id="' + b.id + '" data-blk="' + b.id + '" contenteditable="true">' + chips(b.html, d) + '</p>' + pops;
    if (b.k === 'tb') h += '<div class="obj tbo' + (S.sel === b.id ? ' is-sel' : '') + (condTrue(b, d) ? '' : ' off') + '" id="o-' + b.id + '" data-obj="' + b.id + '" tabindex="0" role="group" aria-roledescription="text for some draws" aria-label="' + esc('Text shown ' + (b.when.sh === 'hide' ? 'except when ' : 'only when ') + condWords(b.when) + '. ' + (condTrue(b, d) ? 'Shown' : 'Not shown') + ' in this draw.') + '"><span class="otab" aria-hidden="true">Text for some draws · ' + (condTrue(b, d) ? 'shown in this draw' : 'not in this draw') + '</span><p class="sentence" id="sen-' + b.id + '">' + condSentence(b.when, b.id, 'tpl.when', 'text') + '</p><p class="blk" id="' + b.id + '" data-blk="' + b.id + '" contenteditable="true" data-ph="Type the text">' + chips(b.html, d) + '</p>' + pops + '</div>';
    if (b.k === 'q') {
      h += '<div class="obj' + (S.sel === b.id ? ' is-sel' : '') + '" id="o-' + b.id + '" data-obj="' + b.id + '" tabindex="0" role="group" aria-roledescription="question" aria-label="' + esc((b.choices ? 'Choice question' : 'Answer box') + ': ' + b.label + (b.choices ? '' : '. Correct answer ' + (isF(b.correct) ? b.correct + ', in this draw ' + plain(d.correct[b.rid]) : b.correct || 'not set'))) + '"><span class="otab" aria-hidden="true">' + (b.choices ? 'Choice' : 'Answer box') + '</span><p class="blk prompt" id="' + b.id + '" data-blk="' + b.id + '" contenteditable="true">' + chips(b.html, d) + '</p>' + pops;
      if (b.choices) h += '<ol class="rows">' + b.choices.map(function (c, i) { var on = !c.when || condTrue(c, d); return '<li class="row crow' + (on ? '' : ' off') + '" id="cr-' + c.id + '"><span class="gut"><span class="pos" aria-hidden="true">' + (i + 1) + '</span></span><span>' + esc(c.text) + (on ? '' : ' <span class="muted">· not in this draw</span>') + (c.when ? '<span class="sentence csen" id="sen-' + c.id + '">' + condSentence(c.when, c.id, 'tpl.when', 'answer') + '</span>' : '') + '</span><span class="key"><button class="kbtn" type="button" id="cw-' + c.id + '" data-when="' + c.id + '" aria-pressed="' + !!c.when + '">' + (c.when ? 'Always show' : 'Only in some draws…') + '<span class="sr">, answer ' + esc(c.text) + '</span></button></span></li>'; }).join('') + '</ol>';
      else h += '<p class="arow"><span class="abox" aria-hidden="true">' + esc(isF(b.def) ? plain((d.defaults || {})[b.rid]) : b.def) + '</span></p><p class="sentence" id="sen-' + b.id + '">' + fill('tpl.answer', { answer: fT('q-co-' + b.id, b.correct, 'Correct answer: a number, or = and a formula', function (s) { return setCorrect(b, s); }, 'mono', 'a number, or = a formula'), now: isF(b.correct) ? '<span class="fix" id="now-' + b.id + '">→ ' + esc(plain(d.correct[b.rid])) + ' in this draw.</span>' : '<span class="fix">in every draw.</span>' }) + '</p>';
      h += '</div>';
    }
  });
  setHtml(page, h);
}
function setCorrect(q, s) { s = s.trim(); if (isF(s)) { try { var t = typeOf(parseFormula(s), typesOf().vars); if (t.card !== 'single' || !/integer|float/.test(t.bt)) return { err: 'The formula gives a ' + words(t) + '; an answer box needs a number.' }; var was = q.bt; q.bt = t.bt; q.correct = '=' + s.replace(/^\s*=\s*/, ''); return 'The correct answer follows the draw: ' + fmt(parseFormula(s)) + '.' + (was !== t.bt ? ' The answer box now takes a ' + words(t) + '.' : ''); } catch (e) { return { err: e.message }; } } if (s !== '' && isNaN(+s.replace(',', '.'))) return { err: 'A number, or = and a formula (for example =a*b).' }; q.correct = s.replace(',', '.'); if (s !== '') q.bt = /\./.test(q.correct) ? 'float' : 'integer'; }

/* ---------- the draws: values as columns, draws as rows ---------- */
function renderDock() {
  var all = problems(), e = all.filter(function (p) { return p.sev === 'e'; }).length, w = all.filter(function (p) { return p.sev === 'w'; }).length, name = { e: 'Error', w: 'Warning', n: 'Note', h: 'Hint' };
  $$('.dtab').forEach(function (b) { var on = b.dataset.dock === S.dock; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  setHtml(byId('dt-dr'), 'Draws (' + M.draws.length + ')'); setHtml(byId('dt-pr'), 'Problems (' + (e + w) + ')'); $('#probpanel').hidden = S.dock !== 'problems'; $('#drawpanel').hidden = S.dock !== 'draws';
  setHtml($('#problems'), all.length ? all.map(function (p, i) { return '<li><span class="sev sev-' + (p.sev === 'e' || p.sev === 'w' ? p.sev : 'ok') + '">' + svg(p.sev === 'e' ? 'i-error' : p.sev === 'w' ? 'i-warn' : 'i-ok') + name[p.sev] + '</span><button type="button" id="prob-' + i + '" data-prob="' + i + '">' + esc(p.text) + '</button><span class="muted">' + p.rule + '</span></li>'; }).join('') : '<li><span class="sev sev-ok">' + svg('i-ok') + 'OK</span><span>No problems.</span><span></span></li>');
  setHtml($('#sb-probs'), (e ? svg('i-error') : w ? svg('i-warn') : svg('i-ok')) + (e + w ? e + (e === 1 ? ' error' : ' errors') + ', ' + w + (w === 1 ? ' warning' : ' warnings') : 'No problems'));
  var h = '<div class="consbar" id="consbar">' + M.cons.map(function (c, i) { return '<p class="sentence cons" id="sen-con' + i + '">' + condSentence(c, 'con' + i, 'tpl.only') + ' <button class="kbtn sq quiet" type="button" id="cx-' + i + '" data-delcon="' + i + '" aria-label="Remove this condition">×</button></p>'; }).join('') + '<span class="dbtns"><button class="kbtn" type="button" id="add-con"' + (M.vars.length ? '' : ' aria-disabled="true"') + '>' + svg('i-plus') + 'Only draws where…</button><button class="kbtn" type="button" id="redraw">' + svg('i-dice') + 'Draw again <kbd>F9</kbd></button><button class="kbtn" type="button" id="add-draw">' + svg('i-plus') + 'Draw</button></span></div>';
  if (!M.vars.length) h += '<p class="muted" style="margin:6px 10px">Nothing varies yet, so every student gets the same question.</p>';
  else h += '<table class="dtab2" id="dtable" aria-label="Draws: one row per draw, one column per value"><thead><tr><th scope="col">Draw</th>' + M.vars.map(function (x) { return '<th scope="col"><button type="button" class="vname" id="vh-' + x.id + '" data-selvar="' + x.id + '" aria-pressed="' + (S.sel === 'v:' + x.id) + '"><code>' + esc(x.id) + '</code></button><span class="muted vdef">' + esc(varFormula(x)) + '</span></th>'; }).join('') + qs().filter(function (q) { return !q.choices; }).map(function (q) { return '<th scope="col">Correct answer<span class="muted vdef">' + esc(isF(q.correct) ? q.correct : 'fixed') + '</span></th>'; }).join('') + (conds().length ? '<th scope="col">Shown only now</th>' : '') + '<th scope="col">Tries</th><th scope="col">Kept</th></tr></thead><tbody>' + M.draws.map(function (dr, i) { var d = draw(dr.seed), on = i === M.cur;
    return '<tr id="dr-' + i + '" data-draw="' + i + '" class="' + (on ? 'is-sel' : '') + (dr.locked ? ' locked' : '') + '" tabindex="' + (on ? 0 : -1) + '" aria-selected="' + on + '"><th scope="row">' + (i + 1) + (dr.mine ? ' <span class="muted">your example</span>' : '') + '</th>' + M.vars.map(function (x) { return '<td>' + esc(plain(d.vals[x.id])) + '</td>'; }).join('') + qs().filter(function (q) { return !q.choices; }).map(function (q) { return '<td>' + esc(isF(q.correct) ? plain(d.correct[q.rid]) : q.correct || '–') + '</td>'; }).join('') + (conds().length ? '<td>' + (conds().filter(function (c) { return condTrue(c, d); }).map(function (c) { var ch = null; M.blocks.forEach(function (b) { (b.choices || []).forEach(function (z) { if (z.id === c.id) ch = z.text; }); }); return esc(ch ? '“' + ch + '”' : 'the extra text'); }).join(', ') || '–') + '</td>' : '') + '<td>' + (d.failed ? '<span class="warn-t">' + svg('i-warn') + 'none fits</span>' : d.tries) + '</td><td><button class="kbtn sq' + (dr.locked ? ' ok' : ' quiet') + '" type="button" id="lk-' + i + '" data-lock="' + i + '" aria-pressed="' + !!dr.locked + '" tabindex="-1" aria-label="' + (dr.locked ? 'kept' : 'keep') + ': draw ' + (i + 1) + ' stays when drawing again">' + (dr.locked ? svg('i-check') + 'kept' : 'keep') + '</button></td></tr>'; }).join('') + '</tbody></table><p class="muted" style="margin:4px 10px 6px">↑ ↓ shows a draw on the page · Space keeps it · F9 draws the others again · Delete removes it. “Tries” is how often the engine had to draw before the conditions fitted.</p>';
  setHtml($('#drawpanel'), h);
}

/* ---------- the Rules tab of the workbook: template rules before, scoring after; one column per draw ---------- */
function renderRules() {
  var ty = typesOf(), rows = [], n = 0, ds = M.draws.map(function (d) { return draw(d.seed); }), cell = function (fn) { return ds.map(function (d) { return '<td>' + fn(d) + '</td>'; }).join(''); };
  M.vars.forEach(function (x) { rows.push(['Set ' + x.id, ty.errs[x.id] ? '<span class="err">draft: ' + esc(ty.errs[x.id]) + '</span>' : esc(varFormula(x)), 'qti-set-template-value', cell(function (d) { return esc(plain(d.vals[x.id])); })]); });
  M.cons.forEach(function (c) { rows.push(['Only if', esc(condFormula(c)), 'qti-template-constraint', cell(function (d) { return d.failed ? '<span class="warn-t">never</span>' : 'yes, try ' + d.tries; })]); });
  conds().forEach(function (c) { rows.push(['If', esc(condFormula(c.when)), 'qti-template-condition › qti-template-if', cell(function (d) { return scalar(d.vals[showVar(c.id)]) === c.id ? 'yes' : 'no'; })]); rows.push(['&nbsp;&nbsp;&nbsp;Set ' + showVar(c.id), '#' + c.id, 'qti-set-template-value', cell(function (d) { return esc(plain(d.vals[showVar(c.id)])); })]); });
  qs().forEach(function (q) { if (isF(q.correct)) rows.push(['Correct answer of ' + q.rid, esc(q.correct.replace(/^=/, '')), 'qti-set-correct-response', cell(function (d) { return esc(plain(d.correct[q.rid])); })]); if (isF(q.def)) rows.push(['Start value of ' + q.rid, esc(q.def.replace(/^=/, '')), 'qti-set-default-value', cell(function (d) { return esc(plain((d.defaults || {})[q.rid])); })]); });
  var head = '<tr><th scope="col">#</th><th scope="col">Rule</th><th scope="col">Formula</th>' + M.draws.map(function (d, i) { return '<th scope="col">Draw ' + (i + 1) + '</th>'; }).join('') + '</tr>';
  setHtml($('#rulesview'), '<div class="shead"><div class="layer"><b>' + (rows.length ? 'This item varies.' : 'A fixed item.') + '</b> The rules under “Before the question” run once for every student, before they see the question; the editor writes them from what you set on the page. The columns are the draws, worked out by the engine.</div></div><div class="wtabs" role="tablist" aria-label="Scoring workbook"><button class="wtab" role="tab" type="button" aria-selected="false" tabindex="-1" id="wt-p" data-off="1">Points</button><button class="wtab" role="tab" type="button" aria-selected="false" tabindex="-1" id="wt-v" data-off="1">Variables</button><button class="wtab" role="tab" type="button" aria-selected="true" tabindex="0" id="wt-r">Rules</button></div><table class="rtab" aria-label="Rules, from top to bottom"><thead>' + head + '</thead><tbody><tr class="rgroup"><th colspan="' + (3 + M.draws.length) + '" scope="colgroup">Before the question <span class="muted">· template processing</span></th></tr>' + (rows.map(function (r) { n++; return '<tr id="rr-' + n + '"><td class="muted">' + n + '</td><td>' + r[0] + '<span class="qn">' + r[2] + '</span></td><td><code>' + r[1] + '</code></td>' + r[3] + '</tr>'; }).join('') || '<tr><td></td><td colspan="' + (2 + M.draws.length) + '" class="muted">No rules: nothing varies.</td></tr>') + '</tbody><tbody><tr class="rgroup"><th colspan="' + (3 + M.draws.length) + '" scope="colgroup">After handing in <span class="muted">· scoring, standard form (ADR 0029)</span></th></tr><tr><td class="muted">' + (n + 1) + '</td><td>Set SCORE</td><td><code>0.0</code></td>' + cell(function () { return ''; }) + '</tr>' + qs().filter(function (q) { return q.correct !== ''; }).map(function (q, i) { return '<tr><td class="muted">' + (n + 2 + i) + '</td><td>If ' + q.rid + ' is the correct answer: SCORE + 1</td><td><code>' + q.rid + ' = CORRECT(' + q.rid + ')</code></td>' + cell(function (d) { return 'correct = ' + esc(isF(q.correct) ? plain(d.correct[q.rid]) : q.correct); }) + '</tr>'; }).join('') + '</tbody></table><p class="muted" style="margin:8px 0 0">The same treegrid, formula bar and functions as the scoring workbook of step 4 (ADR 0034) edit these rules; there the other template rules are added too: “Otherwise, if”, “Otherwise” (qti-template-else-if, qti-template-else) and “Stop making values” (qti-exit-template). This prototype shows the tab read-only.</p>');
}

/* ---------- properties ---------- */
function fld(id, label, control, qn, help) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + control + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function row2(label, html, qn, help) { return '<div class="field top"><span>' + label + '</span><div>' + html + '</div>' + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function pI(id, val, fn, extra) { H[id] = fn; return '<input class="inp" id="' + id + '" value="' + esc(val == null ? '' : val) + '"' + (extra || '') + ' autocomplete="off" spellcheck="false">'; }
function pC(id, on, label, fn) { H[id] = fn; return '<label class="chkl"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '>' + label + '</label>'; }
function renderProps() {
  var keep = {}; Object.keys(H).forEach(function (k) { if (!/^p-/.test(k)) keep[k] = H[k]; }); H = keep;
  var sel = S.sel || '', pv = sel.indexOf('pv:') === 0 && M.pvs[sel.slice(3)], x = sel.indexOf('v:') === 0 ? v(sel.slice(2)) : pv ? v(pv.v) : null, b = M.blocks.filter(function (z) { return z.id === sel; })[0], h, ty = typesOf();
  if (x) { var t = ty.vars[x.id];
    h = '<div class="ptitle"><b>Value ' + esc(x.id) + '</b><span class="muted">differs per student</span><span class="qn">qti-template-declaration</span></div><div class="fields"><div class="sub">1 · What it is</div><p class="sentence psen" id="psen">' + valueSentence(x, 'p-') + '</p>' + row2('In the file', '<div class="declbox"><code>' + esc(x.id) + ' = ' + esc(varFormula(x)) + '</code><br>' + words(t) + ' · <code>base-type="' + t.bt + '" cardinality="' + t.card + '"</code></div>', 'qti-set-template-value · identifier · base-type · cardinality', 'The kind follows from the formula.') + (x.kind === 'randint' ? fld('p-step', 'In steps of', pI('p-step', x.step || 1, function (s) { var e = numOrVar(s, 'The step'); if (e) return e; x.step = s.trim(); }), 'qti-random-integer step', 'From, to and step take a number or the name of another value.') : '') +
      fld('p-def', 'Starting value', pI('p-def', x.def, function (s) { x.def = s.trim(); }, ' placeholder="none (empty)"'), 'qti-default-value', 'Used when no draw fits the conditions after 100 tries, and overridden from a test (step 8). Without one the value is empty then.') +
      '<div class="sub">2 · Where it is used</div>' + row2('In the text', (Object.keys(M.pvs).filter(function (k) { return M.pvs[k].v === x.id && blockOfPv(k); }).length || 'not') + ' printed', 'qti-printed-variable') + '<div class="field"><span></span>' + pC('p-mv', x.mathVar, 'Also fill it in inside formulas on the page (MathML)', function (on) { x.mathVar = on; return on ? 'In a formula on the page, the letter ' + x.id + ' is replaced by the value. This is the only way to get a value into a formula.' : ''; }) + '<span class="qn">math-variable</span></div><div class="field"><span></span>' + pC('p-pv', x.paramVar, 'Pass it to embedded objects (rare)', function (on) { x.paramVar = on; }) + '<span class="qn">param-variable</span><span class="help">Replaces the value of a param with the same name in an object.</span></div>' + row2('Elsewhere', 'A custom question (PCI) can receive this value: Properties of that question (step 3c). A test can give it another starting value (step 8).', 'qti-template-variable · qti-template-default');
    if (pv) h += '<div class="sub">3 · How it is printed here</div>' + fld('p-dec', 'Decimals', pI('p-dec', pv.dec, function (s) { if (s.trim() !== '' && !/^\d$/.test(s.trim())) return { err: '0 to 9, or empty for “as it is”.' }; pv.dec = s.trim(); if (pv.dec !== '') pv.format = ''; }, ' placeholder="as it is" inputmode="numeric"'), 'format="%.nf"') + fld('p-fmt', 'Own format', pI('p-fmt', pv.format, function (s) { if (s.trim() && !/^%/.test(s.trim())) return { err: 'A format starts with %, for example %.2f, %d or %e.' }; pv.format = s.trim(); if (pv.format) pv.dec = ''; }, ' placeholder="for example %05.1f"'), 'format', 'For numbers; as in a spreadsheet function.') + fld('p-base', 'Number base', pI('p-base', pv.base || 10, function (s) { if (!(+s >= 2 && +s <= 36) && !v(s.trim())) return { err: '2 to 36, or the name of a value.' }; pv.base = s.trim(); }), 'base', 'Whole numbers only: 2 writes it in binary.') + '<div class="field"><span></span>' + pC('p-pow', pv.power, 'Write large numbers as × 10ⁿ', function (on) { pv.power = on; }) + '<span class="qn">power-form</span></div>' + fld('p-idx', 'Which one of a list', pI('p-idx', pv.index, function (s) { pv.index = s.trim(); }, ' placeholder="all"'), 'index', 'For a list in order: 1 is the first. A number or the name of a value.') + fld('p-del', 'Between the values of a list', pI('p-del', pv.delimiter == null ? ';' : pv.delimiter, function (s) { pv.delimiter = s; }), 'delimiter') + fld('p-fld', 'Field of a record', pI('p-fld', pv.field, function (s) { pv.field = s.trim(); }, ' placeholder="all fields"'), 'field') + fld('p-map', 'Between name and value of a field', pI('p-map', pv.mapping == null ? '=' : pv.mapping, function (s) { pv.mapping = s; }), 'mapping-indicator');
    h += '<div class="field"><span></span><button class="btn" type="button" id="p-delv">Make ' + esc(x.id) + ' fixed again</button></div></div>'; H['p-delv'] = function () { return unvary(x); };
  } else if (b && b.k === 'q') h = '<div class="ptitle"><b>' + (b.choices ? 'Choice question' : 'Answer box') + '</b><span class="qn">' + (b.choices ? 'qti-choice-interaction' : 'qti-text-entry-interaction') + '</span></div><div class="fields">' + (b.choices ? row2('Answers in some draws', b.choices.filter(function (c) { return c.when; }).map(function (c) { return esc(c.text) + ': ' + (c.when.sh === 'hide' ? 'except when ' : 'only when ') + esc(condWords(c.when)) + '<br><code>template-identifier="' + showVar(c.id) + '" show-hide="' + (c.when.sh || 'show') + '"</code>'; }).join('<br>') || 'All answers show in every draw.', 'template-identifier · show-hide', 'The editor makes a hidden value per answer (a name, not a number: only a name can switch something on) and the rule that sets it. The same works for options of a dropdown, gaps, draggable texts and pictures, hot texts and hotspots.') : fld('p-co', 'Correct answer', pI('p-co', b.correct, function (s) { return setCorrect(b, s); }, ' placeholder="a number, or = a formula"'), 'qti-correct-response | qti-set-correct-response', 'A number is the same in every draw. = and a formula follows the draw.') + fld('p-de', 'Filled in beforehand', pI('p-de', b.def, function (s) { s = s.trim(); if (isF(s)) { try { typeOf(parseFormula(s), ty.vars); } catch (e) { return { err: e.message }; } } b.def = s; }, ' placeholder="nothing"'), 'qti-default-value | qti-set-default-value', 'Also takes = and a formula. The starting value of an outcome is set the same way in the workbook.') + row2('Answer is', words({ bt: b.bt, card: 'single' }) + ', from the correct answer', 'base-type (TPL-01)')) + '</div>';
  else if (b && b.k === 'tb') h = '<div class="ptitle"><b>Text for some draws</b><span class="qn">qti-template-block</span></div><div class="fields">' + row2('Shown', esc((b.when.sh === 'hide' ? 'except when ' : 'only when ') + condWords(b.when)), 'template-identifier="' + showVar(b.id) + '" identifier="' + b.id + '" show-hide="' + (b.when.sh || 'show') + '"', 'No questions inside (SHOW-02). The same inside a line of text is qti-template-inline; inside instructions for the scorer it works the same.') + '<div class="field"><span></span><button class="btn" type="button" id="p-deltb">Delete this text</button></div></div>';
  else h = '<div class="ptitle"><b>Item</b><span class="muted">' + esc(M.title) + '</span></div><div class="fields">' + row2('Varies', M.vars.length ? M.vars.length + ' values: ' + M.vars.map(function (y) { return esc(y.id); }).join(', ') + '. Each student gets their own draw; it stays the same for all their attempts.' : 'No: every student gets the same question.', 'qti-template-declaration · qti-template-processing') + row2('Copies', 'A system that makes copies beforehand gives every copy its own identifier and records the values used.', '') + row2('In a test', 'A test can set starting values and link values between items: step 8.', 'qti-template-default') + '</div>';
  H['p-deltb'] = function () { M.blocks.splice(M.blocks.indexOf(b), 1); S.sel = null; return { say: 'Text deleted. Ctrl+Z puts it back.', focus: 'pt' }; };
  setHtml($('#pb-p'), h);
}
function render() {
  H = {};
  setHtml($('#ctx'), '<button class="tbtn" type="button" tabindex="-1" id="vary">' + svg('i-dice') + 'Make it vary</button><button class="tbtn" type="button" tabindex="-1" id="ins-tb">' + svg('i-plus') + 'Text for some draws</button><button class="tbtn" type="button" tabindex="-1" id="try-btn" aria-pressed="' + !!S.tryOn + '">' + svg('i-play') + 'Try it</button>');
  renderPage(); renderRules(); renderProps(); renderDock(); checkPaths();
  if (S.view === 'xml') $('#altview').innerHTML = '<pre tabindex="0" role="region" aria-label="Item XML, read-only">' + esc(xmlItem()) + '</pre>';
}

/* ---------- changes ---------- */
function apply(fn, val, el) {
  snap(); var r = fn(val, el); if (r === false) return;
  if (r && r.err) { S.undo = null; if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } tell(r.err); return; }
  var ex = M.example && Object.keys(M.example).length && M.draws[0].mine ? keepExample() : ''; if (M.cur >= M.draws.length) M.cur = 0;
  S.dirty = false; render();
  if (r && r.focus && !(el && el.tagName === 'SELECT')) { var f = byId(r.focus); if (f) { f.focus(); if (r.select && f.select) f.select(); } }
  setTimeout(function () { if (!document.activeElement || document.activeElement === document.body) { var g = byId('pv-' + S.pop) || byId('o-' + S.sel) || byId('pt'); if (g) g.focus(); } }, 0);
  var msg = (typeof r === 'string' ? r : (r && r.say) || '') + (/no longer fits/.test(ex) ? ex : ''); if (msg.trim()) tell(msg.trim());
}
function htmlOf(el) { return el.innerHTML.replace(/<span class="pv[^>]*data-pv="(\w+)"[^>]*>[^<]*<\/span>/g, '<span data-pv="$1"></span>').replace(/<span data-mark="1"><\/span>/, '\u0002'); }
/* make the selected number vary: it becomes a value with a name, and what you typed stays as your own example */
function makeVary() {
  var sel = window.getSelection(), node = sel.rangeCount ? sel.getRangeAt(0).commonAncestorContainer : null, el = node && (node.nodeType === 1 ? node : node.parentNode).closest && (node.nodeType === 1 ? node : node.parentNode).closest('[data-blk]');
  if (!el || !el.isContentEditable) { tell('Put the cursor in the text first: select a number, or the place where a value should come.'); return; }
  var r = sel.getRangeAt(0), text = r.toString().trim();
  apply(function () {
    var blk = M.blocks.filter(function (b) { return b.id === el.dataset.blk; })[0], names = 'abcdefghkmnpqrstuvwxyz'.split(''), name = names.filter(function (n) { return !v(n); })[0], num = text !== '' && !isNaN(+text.replace(',', '.')), val = num ? +text.replace(',', '.') : null, mark = document.createElement('span'); mark.setAttribute('data-mark', '1');
    r.deleteContents(); r.insertNode(mark); var id = uid('pv'), x = { id: name, kind: 'randint', lo: 2, hi: 9, step: 1, list: '', f: '', def: '', mathVar: false, paramVar: false };
    if (num && !Number.isInteger(val)) { x.kind = 'randfloat'; x.lo = Math.floor(val); x.hi = Math.floor(val) + 1; } else if (num && val > 9) { var p = Math.pow(10, String(Math.round(val)).length - 1); x.lo = p; x.hi = p * 10 - 1; } else if (num && val < 2) { x.lo = 0; } else if (!num && text) { x.kind = 'oneof'; x.list = text; }
    blk.html = htmlOf(el).replace('\u0002', '<span data-pv="' + id + '"></span>'); M.vars.push(x); M.pvs[id] = { v: name, dec: num && !Number.isInteger(val) ? String((text.split(/[.,]/)[1] || '').length) : '', format: '', base: '', index: '', delimiter: ';', field: '', mapping: '=', power: false };
    M.example = M.example || {}; if (text && !(num && !Number.isInteger(val))) M.example[name] = num ? val : text; if (!M.draws.length || !M.draws.some(function (d) { return d.locked && !d.mine; })) M.draws = [0, 1, 2, 3, 4].map(function (i) { return M.draws[i] && M.draws[i].locked ? M.draws[i] : { seed: newSeed(), locked: false }; }); M.draws[0].mine = true; M.cur = 0; var ex = keepExample(); S.pop = id; S.sel = 'pv:' + id;
    return { say: (text ? '“' + text + '” is now the value ' + name + ': ' : 'A new value ' + name + ': ') + KINDS.filter(function (k) { return k[0] === x.kind; })[0][1] + (x.kind === 'oneof' ? '' : ' from ' + x.lo + ' to ' + x.hi) + '. Change its name or its ends here.' + ex, focus: 's-lo-' + name, select: true };
  });
}
function unvary(x) { var d = cur(), val = plain(d.vals[x.id]); Object.keys(M.pvs).forEach(function (k) { if (M.pvs[k].v === x.id) { var b = blockOfPv(k); if (b) b.html = b.html.replace('<span data-pv="' + k + '"></span>', esc(printed(M.pvs[k], d.vals[x.id]))); delete M.pvs[k]; } }); M.vars.splice(M.vars.indexOf(x), 1); if (M.example) delete M.example[x.id]; S.pop = null; S.sel = null; return { say: x.id + ' is fixed again: the text has ' + val + '. Formulas that used it are drafts now (Problems). Ctrl+Z puts it back.', focus: 'pt' }; }
function toggleWhen(cid) { apply(function () { var c = null; qs().forEach(function (q) { (q.choices || []).forEach(function (z) { if (z.id === cid) c = z; }); }); if (c.when) { c.when = null; return { say: 'This answer shows in every draw again.', focus: 'cw-' + cid }; } if (!M.vars.length) return { err: 'Nothing varies yet. Make a number in the text vary first.' }; c.when = { sh: 'show', l: M.vars[0].id, op: 'even', r: '0', f: '' }; return { say: 'This answer now shows only when ' + condWords(c.when) + '. Change the condition in the sentence under it. The table of draws says in which draws it shows.', focus: 'c-l-' + cid }; }); }

/* ---------- try it: the item session of the engine, on the draw you are looking at ---------- */
function tryHtml() {
  var t = S.tryOn, d = cur(), h = '<div class="banner" role="note"><b>Trying draw ' + (M.cur + 1) + ' as a student.</b> The values stay the same for every attempt. <button class="kbtn" type="button" id="try-again">Start again</button> <button class="kbtn" type="button" id="try-stop">Back to editing (Esc)</button></div><h2 class="ptitle2" id="pt" tabindex="-1">' + esc(M.title) + '</h2>', off = t.res ? ' disabled' : '';
  M.blocks.forEach(function (b) {
    if (b.k === 'p') h += '<p>' + chips(b.html, d, true) + '</p>';
    if (b.k === 'tb' && condTrue(b, d)) h += '<p>' + chips(b.html, d, true) + '</p>';
    if (b.k === 'q' && b.choices) h += '<fieldset class="tq"><legend>' + chips(b.html, d, true) + '</legend>' + b.choices.filter(function (c) { return !c.when || condTrue(c, d); }).map(function (c) { return '<label class="chkl"><input type="radio" name="tr-' + b.rid + '" id="tr-' + b.rid + '-' + c.id + '" data-ans="' + b.rid + '" value="' + c.id + '"' + (t.ans[b.rid] === c.id ? ' checked' : '') + off + '>' + esc(c.text) + '</label>'; }).join('') + '</fieldset>';
    if (b.k === 'q' && !b.choices) h += '<p><label for="tr-' + b.rid + '">' + chips(b.html, d, true) + '</label> <input class="inp" style="width:110px" id="tr-' + b.rid + '" data-ans="' + b.rid + '" value="' + esc(t.ans[b.rid] == null ? (isF(b.def) ? plain((d.defaults || {})[b.rid]) : b.def) : t.ans[b.rid]) + '"' + off + '></p>';
  });
  return h + '<p><button class="btn primary" type="button" id="try-submit"' + off + '>Hand in</button> <span id="try-state" class="' + (t.res ? (t.res.score >= t.res.max ? 'ok-t' : 'err-t') : 'muted') + '">' + (t.res ? 'Score ' + t.res.score + ' of ' + t.res.max + ' · ' + t.res.text : 'Not handed in yet.') + '</span></p>';
}
function trySubmit() {
  var t = S.tryOn, d = cur(), root = itemRoot(), resp = {};
  qs().forEach(function (q) { var el = byId('tr-' + q.rid), raw = q.choices ? t.ans[q.rid] : (el ? el.value : '').trim().replace(',', '.'); resp[q.rid] = raw == null || raw === '' || (!q.choices && isNaN(+raw)) ? null : { cardinality: 'single', baseType: q.bt, value: q.choices ? raw : q.bt === 'integer' ? Math.round(+raw) : +raw }; if (!q.choices) t.ans[q.rid] = raw; });
  try { var s = QtiRp.createItemSession(root, { templateValues: d.raw.templateValues, correctResponses: d.raw.correctResponses, defaults: d.raw.defaults }), r = s.submit(resp), sc = scalar(r.outcomes.SCORE), mx = scalar(r.outcomes.MAXSCORE);
    t.res = { score: sc, max: mx, text: qs().filter(function (q) { return q.correct !== ''; }).map(function (q) { return 'the correct answer in this draw is ' + (isF(q.correct) ? plain(d.correct[q.rid]) : q.correct); }).join('; ') + '. The item is ' + (s.state === 'closed' ? 'finished' : 'not finished') + '.' }; } catch (e) { t.res = { score: 0, max: 0, text: 'The engine stopped: ' + (e.message || e) }; }
  M.tried = true; render(); tell('Handed in. Score ' + t.res.score + ' of ' + t.res.max + ': ' + t.res.text); byId('try-again').focus();
}

/* ---------- events ---------- */
document.addEventListener('focusin', function () { S.dirty = false; });
document.addEventListener('input', function (e) { S.dirty = true; var t = e.target; if (t.dataset.blk && !S.tryOn) { var b = M.blocks.filter(function (z) { return z.id === t.dataset.blk; })[0]; b.html = htmlOf(t); if (b.k === 'q') b.label = t.textContent; } });
win.addEventListener('change', function (e) { var t = e.target; if (t.dataset.ans && S.tryOn) { S.tryOn.ans[t.dataset.ans] = t.value; return; } if (H[t.id]) apply(H[t.id], t.type === 'checkbox' ? t.checked : t.value, t); });
page.addEventListener('focusin', function (e) { if (S.tryOn) return; var pvEl = e.target.closest('[data-pv]'), pop = e.target.closest('.inpop'), o = e.target.closest('[data-obj]'), id = pop ? 'pv:' + pop.id.slice(4) : pvEl ? 'pv:' + pvEl.dataset.pv : o ? o.dataset.obj : null; if (id !== S.sel) { S.sel = id; if (S.pop && id !== 'pv:' + S.pop) S.pop = null; render(); } });
win.addEventListener('click', function (e) {
  var b = e.target.closest('button, [data-pv], tr[data-draw]'); if (!b) return; var d = b.dataset;
  if (d.pvdone) { S.pop = null; render(); byId('pv-' + d.pvdone).focus(); }
  else if (d.pv && b.classList.contains('pv')) openPop(d.pv);
  else if (b.id === 'vary') makeVary(); else if (b.id === 'try-btn') (S.tryOn ? stopTry : startTry)();
  else if (b.id === 'ins-tb') apply(function () { if (!M.vars.length) return { err: 'Nothing varies yet. Make a number in the text vary first.' }; var id = uid('T'), i = M.blocks.findIndex(function (z) { return z.id === S.lastBlk; }); M.blocks.splice(i < 0 ? M.blocks.length : i + 1, 0, { k: 'tb', id: id, html: '', when: { sh: 'show', l: M.vars[0].id, op: 'even', r: '0', f: '' } }); S.sel = id; return { say: 'Text that shows only in some draws. Type it; set when in the sentence above it.', focus: id }; });
  else if (d.when) toggleWhen(d.when);
  else if (d.lock) { e.stopPropagation(); toggleLock(+d.lock); }
  else if (d.draw && !e.target.closest('button')) { showDraw(+d.draw, true); }
  else if (b.id === 'redraw') doRedraw(b); else if (b.id === 'add-draw') apply(function () { M.draws.push({ seed: newSeed(), locked: false }); M.cur = M.draws.length - 1; return { say: 'Draw ' + M.draws.length + ' added.', focus: 'dr-' + (M.draws.length - 1) }; });
  else if (b.id === 'add-con') { if (!M.vars.length) { tell('Nothing varies yet, so there is nothing to put a condition on.'); return; } apply(function () { M.cons.push({ l: M.vars[0].id, op: 'ne', r: M.vars[1] ? M.vars[1].id : '0', f: '' }); redraw(); return { say: 'Only draws where ' + condWords(M.cons[M.cons.length - 1]) + ' are used now. The engine draws again until it fits (at most 100 times); the column Tries shows how often.', focus: 'c-l-con' + (M.cons.length - 1) }; }); }
  else if (d.delcon) apply(function () { M.cons.splice(+d.delcon, 1); return { say: 'Condition removed.', focus: 'add-con' }; });
  else if (d.selvar) { S.sel = 'v:' + d.selvar; S.pop = null; render(); byId('vh-' + d.selvar).focus(); tell('Value ' + d.selvar + ': ' + varFormula(v(d.selvar)) + '. Its fields are in Properties.'); }
  else if (d.view) setView(d.view); else if (d.dock) { S.dock = d.dock; renderDock(); }
  else if (d.prob) { var p = problems()[+d.prob]; goProblem(p); sayLive(p.text); }
  else if (d.off) tell('The ' + b.textContent + ' tab is the scoring workbook of step 4; this prototype shows Rules.');
  else if (b.id === 'try-submit') trySubmit(); else if (b.id === 'try-again') { S.tryOn = { ans: {} }; render(); ($('#page input') || byId('try-submit')).focus(); tell('Started again, with the same values.'); } else if (b.id === 'try-stop') stopTry();
  else if (b.id === 'sb-probs') { S.dock = 'problems'; renderDock(); var f = $('#problems button'); if (f) f.focus(); }
  else if (H[b.id]) apply(H[b.id], null, b);
});
function goProblem(p) { S.tryOn = null; if (p.sel === 'cons') { S.dock = 'draws'; render(); (byId('c-l-con0') || byId('c-f-con0') || byId('add-con')).focus(); return; } S.sel = p.sel; S.view = 'page'; syncView(); render(); var el = p.sel && p.sel.indexOf('v:') === 0 ? byId('p-nm-' + p.sel.slice(2)) : byId('q-co-' + p.sel) || byId('o-' + p.sel) || byId('pt'); if (el) el.focus(); }
function openPop(id) { S.pop = id; S.sel = 'pv:' + id; render(); var f = byId('s-lo-' + M.pvs[id].v) || byId('s-li-' + M.pvs[id].v) || byId('s-fx-' + M.pvs[id].v); f.focus(); if (f.select) f.select(); }
function showDraw(i, focus) { M.cur = i; S.tryOn = null; render(); if (focus) byId('dr-' + i).focus(); var d = cur(); tell('Draw ' + (i + 1) + ': ' + M.vars.map(function (x) { return x.id + ' = ' + plain(d.vals[x.id]); }).join(', ') + (qs().filter(function (q) { return isF(q.correct); }).map(function (q) { return ', correct answer ' + plain(d.correct[q.rid]); }).join('')) + (d.failed ? '. No values fitted the conditions.' : '.')); }
function toggleLock(i) { var dr = M.draws[i]; dr.locked = !dr.locked; if (!dr.locked) dr.mine = false; M.cur = i; render(); byId('dr-' + i).focus(); tell('Draw ' + (i + 1) + (dr.locked ? ' is kept: Draw again leaves it as it is. Its seed is stored with the item in the editor, not in the QTI.' : ' is no longer kept.')); if (dr.locked) M.lockedOnce = true; }
function doRedraw(back) { if (!M.vars.length) { tell('Nothing varies yet.'); return; } snap(); redraw(); M.redrawn = M.draws.some(function (d) { return d.locked; }); render(); if (back && document.contains(back)) back.focus(); var k = M.draws.filter(function (d) { return d.locked; }).length; tell('Drawn again: ' + (M.draws.length - k) + ' new draws' + (k ? ', ' + k + ' kept' : '') + '.'); }
function startTry() { S.tryOn = { ans: {} }; S.view = 'page'; S.pop = null; syncView(); render(); ($('#page input') || byId('try-submit')).focus(); tell('Trying draw ' + (M.cur + 1) + ' as a student. Esc goes back to editing.'); }
function stopTry() { S.tryOn = null; render(); byId('try-btn').focus(); tell('Back to editing.'); }
$('#drawpanel').addEventListener('keydown', function (e) {
  var tr = e.target.closest('tr[data-draw]'), k = e.key; if (e.target.tagName === 'INPUT' && k === 'Enter' && H[e.target.id]) { e.preventDefault(); apply(H[e.target.id], e.target.value, e.target); return; }
  if (!tr || e.target !== tr) return; var i = +tr.dataset.draw;
  if (k === 'ArrowDown' && M.draws[i + 1]) { e.preventDefault(); showDraw(i + 1, true); } else if (k === 'ArrowUp' && i > 0) { e.preventDefault(); showDraw(i - 1, true); }
  else if (k === ' ' || k === 'Enter') { e.preventDefault(); toggleLock(i); }
  else if ((k === 'Delete' || k === 'Backspace') && M.draws.length > 1) { e.preventDefault(); apply(function () { M.draws.splice(i, 1); M.cur = Math.min(i, M.draws.length - 1); return { say: 'Draw removed.', focus: 'dr-' + M.cur }; }); }
});
page.addEventListener('keydown', function (e) {
  var t = e.target, k = e.key;
  if (S.tryOn) { if (k === 'Escape') { e.preventDefault(); stopTry(); } if (k === 'Enter' && t.tagName === 'INPUT' && t.type !== 'radio') { e.preventDefault(); trySubmit(); } return; }
  if (t.dataset.blk) S.lastBlk = t.dataset.blk;
  if (t.classList.contains('pv')) { if (k === 'Enter' || k === ' ') { e.preventDefault(); openPop(t.dataset.pv); } else if (k === 'Escape' && S.pop) { e.preventDefault(); S.pop = null; render(); byId(t.id).focus(); } return; }
  if (t.classList.contains('sf')) { var pop = t.closest('.inpop'); if (k === 'Escape') { e.preventDefault(); if (pop) { var id = pop.id.slice(4); S.pop = null; render(); byId('pv-' + id).focus(); } else (t.closest('[data-obj]') || byId('pt')).focus(); } if (k === 'Enter' && t.tagName === 'INPUT' && H[t.id]) { e.preventDefault(); apply(H[t.id], t.value, t); } return; }
  if (t.dataset.blk && k === 'Escape') { e.preventDefault(); (t.closest('[data-obj]') || byId('pt')).focus(); return; }
  var o = t.closest('[data-obj]'); if (o && t === o) { if (k === 'Enter') { e.preventDefault(); var f = $('.sf, .blk', o); if (f) f.focus(); } if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); var n = k === 'ArrowDown' ? o.nextElementSibling : o.previousElementSibling; if (n) n.focus(); } }
});
$('.props').addEventListener('keydown', function (e) { var t = e.target; if (e.key === 'Enter' && t.tagName === 'INPUT' && t.type !== 'checkbox' && H[t.id]) { e.preventDefault(); apply(H[t.id], t.value, t); } });
document.addEventListener('keydown', function (e) {
  var k = e.key;
  if ((e.ctrlKey || e.metaKey) && e.altKey && (k === 'v' || k === 'V')) { e.preventDefault(); makeVary(); }
  if (k === 'F9') { e.preventDefault(); doRedraw(document.activeElement); }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 'F2') { e.preventDefault(); (S.tryOn ? stopTry : startTry)(); }
  if (k === 'F8') { var all = problems().filter(function (p) { return p.sev === 'e' || p.sev === 'w'; }); if (!all.length) { tell('No problems.'); return; } e.preventDefault(); S.pi = ((S.pi == null ? -1 : S.pi) + (e.shiftKey ? -1 : 1) + all.length) % all.length; goProblem(all[S.pi]); tell((all[S.pi].sev === 'e' ? 'Error ' : 'Warning ') + (S.pi + 1) + ' of ' + all.length + ': ' + all[S.pi].text); }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (k === 'z' || k === 'Z') && S.undo) { if ((e.target.isContentEditable || e.target.tagName === 'INPUT') && S.dirty) return; e.preventDefault(); M = JSON.parse(S.undo); S.undo = null; S.dirty = false; S.tryOn = null; S.pop = null; S.sel = null; render(); if (!document.activeElement || document.activeElement === document.body || !document.contains(document.activeElement)) byId('pt').focus(); tell('Undone.'); }
});
function syncView() { $$('.views button').forEach(function (y) { y.setAttribute('aria-pressed', String(y.dataset.view === S.view)); }); $('#pagewrap').hidden = S.view !== 'page'; $('#rulesview').hidden = S.view !== 'rules'; $('#altview').hidden = S.view !== 'xml'; }
function setView(view) { S.view = view; S.tryOn = null; syncView(); render(); if (view === 'xml') $('#altview pre').focus(); else if (view === 'rules') byId('wt-r').focus(); else byId('pt').focus(); tell({ page: 'The page.', rules: 'The Rules tab of the scoring workbook, with the template rules first.', xml: 'The XML of the item, read-only.' }[view]); }
$('#showqn').addEventListener('click', function () { var on = win.classList.toggle('show-qn'); this.setAttribute('aria-pressed', String(on)); tell(on ? 'QTI names are shown under each field.' : 'QTI names hidden.'); });
(function () { [$('#toolbar'), $('.menubar'), $('.dtabs')].forEach(function (bar) { bar.addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; var b = $$('button', bar), i = b.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); var n = b[(i + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length]; n.focus(); if (n.dataset.dock) n.click(); }); }); $('.menubar').addEventListener('click', function () { tell('The menus are part of the shell (step 1) and are not built in this prototype.'); }); })();
/* the toolbar must not take the selection away from the text */
$('#toolbar').addEventListener('mousedown', function (e) { if (e.target.closest('#vary')) e.preventDefault(); });

function checkPaths() {
  var a = v('a'), b = v('b'), has = function (re) { return re.test(CACHE.xml || xmlItem()); };
  if (M.vars.length >= 2 && M.vars.filter(function (x) { return x.kind === 'randint' && +x.lo === 2 && +x.hi === 9; }).length >= 2 && qs().some(function (q) { return isF(q.correct); })) done('p1');
  if (M.cons.some(function (c) { return c.op === 'ne'; })) done('p2');
  if (Object.keys(M.pvs).some(function (k) { return M.pvs[k].dec === '2' && blockOfPv(k); })) done('p3');
  if (conds().some(function (c) { return c.when.op === 'even'; })) done('p4');
  if (M.draws.length >= 5 && M.lockedOnce && M.redrawn) done('p5');
  if (M.tried) done('p6');
}
function demo() {
  M = { name: 'Multiplying', ident: 'multiplying', title: 'Multiplying', n: 10, vars: [], cons: [], pvs: {}, draws: [{ seed: 1, locked: false }], cur: 0, example: {},
    blocks: [{ k: 'p', id: 'b1', html: 'A box holds 7 rows of 4 pencils.' }, { k: 'p', id: 'b1b', html: 'One pencil costs 0.35 euro.' }, { k: 'q', id: 'b2', rid: 'RESPONSE', bt: 'integer', html: 'How many pencils are in the box?', label: 'How many pencils are in the box?', correct: '28', def: '' }, { k: 'q', id: 'b3', rid: 'RESPONSE_2', bt: 'identifier', html: 'How did you work it out?', label: 'How did you work it out?', correct: '', def: '', choices: [{ id: 'MEM', text: 'From memory', when: null }, { id: 'ADD', text: 'By adding the rows', when: null }, { id: 'HALF', text: 'By halving the rows and doubling', when: null }] }] };
}
demo(); syncView(); render(); byId('b1').focus();
window.__qe = { M: function () { return M; }, S: S, xml: xmlItem, problems: problems, draw: function (i) { var d = draw(M.draws[i].seed), o = {}; Object.keys(d.vals).forEach(function (k) { o[k] = scalar(d.vals[k]); }); Object.keys(d.correct).forEach(function (k) { o['correct:' + k] = scalar(d.correct[k]); }); o.tries = d.tries; o.failed = d.failed; return o; }, sentences: SENT };
