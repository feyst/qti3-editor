/* Types, checks, a small evaluator and the XML writer for rules and expressions.
   The evaluator follows ADR 0018 where it matters for the paths; the build uses the engine of packages/qti-model. */
var QNS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
var RESERVED = ['completionStatus', 'numAttempts', 'duration', 'QTI_CONTEXT'];
function X(q, at, ops) { return { q: q, at: at || {}, ops: ops || [] }; }
function vVar(id) { return X('qti-variable', { identifier: id }); }
function vCorrect(id) { return X('qti-correct', { identifier: id }); }
function vBase(bt, v) { return X('qti-base-value', { 'base-type': bt, value: String(v) }); }
function newExpr(q) { var e = CAT[q], at = {}; e.at.forEach(function (a) { if (a.d != null && (a.req || a.k === 'tolerance-mode')) at[a.k] = a.d; }); if (q === 'qti-base-value') at = { 'base-type': 'float', value: '0' }; var n = Array.isArray(e.ops) ? e.ops.length : Math.max(e.ops.min, q === 'qti-and' || q === 'qti-or' || q === 'qti-sum' || q === 'qti-product' ? 2 : 1); var ops = []; while (ops.length < n) ops.push(null); return X(q, at, ops); }
function slotOf(node, i) { var e = CAT[node.q]; return Array.isArray(e.ops) ? e.ops[i] : e.ops.slot; }
function variadic(node) { return !Array.isArray(CAT[node.q].ops); }

/* ---------- types ---------- */
function typeOf(n, env) { if (!n) return null; var e = CAT[n.q]; if (!e || !e.res) return null; if (typeof e.res !== 'function') return e.res; return e.res(n.ops.map(function (o) { return typeOf(o, env); }), n, env) || null; }
function fits(slot, t) { if (!t) return false; var bOk = !slot.b || t.b === 'any' || slot.b.indexOf(t.b) >= 0, cOk = t.c === 'any' || (slot.c ? slot.c.indexOf(t.c) >= 0 : true); return bOk && cOk; }
function typeWords(t) { if (!t) return 'not known yet'; var b = { identifier: 'name', boolean: 'yes or no', integer: 'whole number', float: 'number', string: 'text', point: 'point', pair: 'pair', directedPair: 'pair with a direction', duration: 'duration', file: 'file', uri: 'web address', any: 'any value' }[t.b] || t.b; return t.c === 'single' || t.c === 'any' ? b : t.c === 'record' ? 'record' : 'list of ' + b + 's' + (t.c === 'ordered' ? ' in order' : ''); }
function slotWords(s) { var b = !s.b ? 'any value' : s.b.join() === 'integer,float' ? 'number' : s.b.map(function (x) { return typeWords({ c: 'single', b: x }); }).join(' or '); var c = !s.c ? '' : s.c.length === 1 && s.c[0] === 'single' ? '' : s.c.indexOf('single') >= 0 ? ' (or a list)' : s.c[0] === 'record' ? ' (a record)' : ' (a list)'; return b + c; }
/* problems of one expression tree: holes, wrong types, missing attributes. path = positions from the root */
function checkExpr(n, slot, env, path, out) {
  out = out || []; path = path || [];
  if (!n) { out.push({ path: path, draft: 1, text: 'Something is still missing here: ' + (slot ? slotWords(slot) : 'a value') + '.' }); return out; }
  var e = CAT[n.q], t = typeOf(n, env);
  if (e.g === 'F') out.push({ path: path, rule: 'EXPR-02', text: '“' + e.n + '” exists only in the scoring of a test (step 8), not in an item.' });
  if (slot && t && !fits(slot, t)) out.push({ path: path, rule: 'EXPR-01', text: 'This gives a ' + typeWords(t) + ', but a ' + slotWords(slot) + ' is needed here.' });
  e.at.forEach(function (a) { var v = n.at[a.k]; if (a.req && (v == null || v === '')) out.push({ path: path, draft: 1, text: a.l + ' is not filled in.' }); if (a.t === 'var' || a.t === 'resp') { if (v && !env.typeOfVar(v)) out.push({ path: path, rule: 'RP-01', text: 'There is no variable ' + v + ' in this item.' }); } if (v && (a.t === 'int' || a.t === 'num') && isNaN(+v) && !(a.ref && env.typeOfVar(v))) out.push({ path: path, rule: 'TPL-02', text: a.l + ': “' + v + '” is not a number and not a variable of this item.' }); });
  if (n.q === 'qti-base-value' && n.at.value !== '' && /integer|float/.test(n.at['base-type']) && isNaN(+n.at.value)) out.push({ path: path, rule: 'EXPR-01', text: '“' + n.at.value + '” is not a number.' });
  if (/^qti-map-response/.test(n.q) && env.q[n.at.identifier] && !(n.q === 'qti-map-response' ? env.q[n.at.identifier].mapping : env.q[n.at.identifier].area)) out.push({ path: path, rule: 'RPT-01', text: env.nameOf(n.at.identifier) + ' has no points per ' + (n.q === 'qti-map-response' ? 'answer' : 'area') + ' to take the points from.' });
  if (n.q === 'qti-equal' && n.at['tolerance-mode'] !== 'exact' && !n.at.tolerance) out.push({ path: path, draft: 1, text: 'The size of the margin is not filled in.' });
  var ts = n.ops.map(function (o) { return typeOf(o, env); });
  if (e.same) { var k = ts.filter(function (x) { return x && x.b !== 'any'; }); if (k.length > 1 && k.some(function (x) { return x.b !== k[0].b; })) out.push({ path: path, rule: 'EXPR-01', text: 'The parts must be of the same kind: ' + k.map(typeWords).join(' and ') + ' do not go together.' }); if (n.q === 'qti-match' && k.length > 1 && k[0].c !== k[1].c && k[0].c !== 'any' && k[1].c !== 'any') out.push({ path: path, rule: 'EXPR-01', text: 'One value cannot be compared with a list: ' + typeWords(k[0]) + ' and ' + typeWords(k[1]) + '.' }); }
  if (e.warn && e.warn(ts)) out.push({ path: path, rule: 'EXPR-03', warn: 1, text: e.warn(ts) });
  if (e.g === 'G') out.push({ path: path, warn: 1, text: 'The editor cannot run a custom operator; it is kept as it is.' });
  if (n.q === 'qti-pattern-match' && /[\^$]/.test(n.at.pattern || '')) out.push({ path: path, warn: 1, rule: 'EXPR-04', text: '^ and $ are ordinary characters in this kind of pattern: the whole text must fit anyway.' });
  n.ops.forEach(function (o, i) { checkExpr(o, slotOf(n, i), env, path.concat(i), out); });
  return out;
}

/* ---------- plain language (the sentence of an expression, also what a screen reader hears) ---------- */
function say(n, env, wrap) {
  if (!n) return '…';
  var e = CAT[n.q], s = e.ph.replace(/\{(\*|\d+|[\w-]+)\}/g, function (m, k) {
    if (k === '*') return n.ops.length ? n.ops.map(function (o) { return say(o, env, 1); }).join(e.sep) : '(nothing yet)';
    if (/^\d+$/.test(k)) return say(n.ops[+k], env, 1);
    var a = e.at.filter(function (x) { return x.k === k; })[0], v = n.at[k] == null ? (a && a.d) || '' : n.at[k];
    if (k === 'identifier' && env.nameOf) return env.nameOf(v, n.q);
    if (n.q === 'qti-equal' && k === 'tolerance') return n.at['tolerance-mode'] === 'exact' ? '' : (v || '…') + (n.at['tolerance-mode'] === 'relative' ? ' %' : '');
    if (n.q === 'qti-base-value' && n.at['base-type'] === 'string') return '“' + v + '”';
    return a && a.show ? a.show[v] || v : v === '' ? '…' : v;
  }).replace(/\s+/g, ' ').trim();
  return wrap && n.ops.length && !/^(qti-variable|qti-correct|qti-base-value)$/.test(n.q) ? '(' + s + ')' : s;
}

/* ---------- values at run time: null = NULL, else {c, b, v} ---------- */
function val(c, b, v) { return v == null || (Array.isArray(v) && !v.length) || (b === 'string' && v === '') ? null : { c: c, b: b, v: v }; }
function parseOne(b, s) { s = String(s).trim(); if (s === '') return null; if (b === 'integer') return /^-?\d+$/.test(s) ? +s : null; if (b === 'float' || b === 'duration') return isNaN(+s.replace(',', '.')) ? null : +s.replace(',', '.'); if (b === 'boolean') return s === 'true'; return s; }
function parseVal(c, b, s) { if (s == null) return null; if (c === 'single') return val(c, b, parseOne(b, s)); return val(c, b, String(s).split(/\s*[;,]\s*/).map(function (x) { return parseOne(b, x); }).filter(function (x) { return x != null; })); }
function show(v) { return !v ? 'NULL' : Array.isArray(v.v) ? '{' + v.v.join(', ') + '}' : typeof v.v === 'number' ? String(+v.v.toFixed(6)) : String(v.v); }
function nums(vs) { var out = []; for (var i = 0; i < vs.length; i++) { if (!vs[i]) return null; out = out.concat(vs[i].v); } return out.some(function (x) { return typeof x !== 'number' || isNaN(x); }) ? null : out; }
function allInt(vs) { return vs.every(function (v) { return v && v.b === 'integer'; }); }
function numV(x, int) { return x == null || isNaN(x) || (!int && !isFinite(x)) ? null : val('single', int ? 'integer' : 'float', x); }
function eq1(a, b) { return a === b; }
function sameVal(a, b) { if (a.c === 'single') return b.b === 'pair' ? a.v === b.v || a.v.split(' ').reverse().join(' ') === b.v : eq1(a.v, b.v); if (a.v.length !== b.v.length) return false; if (a.c === 'ordered') return a.v.every(function (x, i) { return x === b.v[i]; }); var r = b.v.slice(); return a.v.every(function (x) { var i = r.indexOf(x); if (i < 0) return false; r.splice(i, 1); return true; }); }
function insideShape(shape, coords, p) { var c = String(coords).split(',').map(Number), x = +p.split(' ')[0], y = +p.split(' ')[1]; if (shape === 'default') return true; if (shape === 'rect') return x >= c[0] && x <= c[2] && y >= c[1] && y <= c[3]; if (shape === 'circle') return Math.hypot(x - c[0], y - c[1]) <= c[2]; if (shape === 'ellipse') return Math.pow((x - c[0]) / c[2], 2) + Math.pow((y - c[1]) / c[3], 2) <= 1; var inside = false; for (var i = 0, j = c.length / 2 - 1; i < c.length / 2; j = i++) { var xi = c[2 * i], yi = c[2 * i + 1], xj = c[2 * j], yj = c[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; }
function roundTo(x, mode, f) { if (mode === 'decimalPlaces') { var m = Math.pow(10, f); return Math.sign(x) * Math.round(Math.abs(x) * m) / m; } if (x === 0) return 0; var d = Math.pow(10, f - 1 - Math.floor(Math.log10(Math.abs(x)))); return Math.sign(x) * Math.round(Math.abs(x) * d) / d; }
function gcd2(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
function mapResponse(q, v) {
  if (!v || !q || !q.mapping) return null; var m = q.mapping, used = {}, total = 0;
  var one = function (x) { for (var i = 0; i < m.entries.length; i++) { var en = m.entries[i], hit = q.bt === 'string' && !en.cs ? String(x).toLowerCase() === String(en.key).toLowerCase() : String(x) === String(en.key); if (hit) { if (used[i]) return 0; used[i] = 1; return +en.val; } } var k = 'd:' + x; if (used[k]) return 0; used[k] = 1; return +m.def || 0; };
  if (v.c === 'single') return val('single', 'float', one(v.v));
  v.v.forEach(function (x) { total += one(x); }); if (m.lb !== '' && m.lb != null) total = Math.max(total, +m.lb); if (m.ub !== '' && m.ub != null) total = Math.min(total, +m.ub); return val('single', 'float', total);
}
function mapPoint(q, v) {
  if (!v || !q || !q.area) return null; var m = q.area, used = {}, total = 0, pts = v.c === 'single' ? [v.v] : v.v;
  pts.forEach(function (p) { for (var i = 0; i < m.entries.length; i++) if (insideShape(m.entries[i].shape, m.entries[i].coords, p)) { if (!used[i]) { used[i] = 1; total += +m.entries[i].val; } return; } if (!used['d' + p]) { used['d' + p] = 1; total += +m.def || 0; } });
  if (v.c !== 'single') { if (m.lb !== '' && m.lb != null) total = Math.max(total, +m.lb); if (m.ub !== '' && m.ub != null) total = Math.min(total, +m.ub); } return val('single', 'float', total);
}
/* env: { vars: {id: value}, q: {rid: question}, defaults: {id: value}, typeOfVar } */
function ev(n, env) {
  if (!n) return null;
  var a = n.at, o = n.ops.map(function (x) { return ev(x, env); }), B = function (x) { return x == null ? null : val('single', 'boolean', x); }, ref = function (k, d) { var s = a[k] == null || a[k] === '' ? d : a[k]; return isNaN(+s) ? (env.vars[s] ? env.vars[s].v : null) : +s; }, x, y, ns, i;
  switch (n.q) {
    case 'qti-variable': return env.vars[a.identifier] || null;
    case 'qti-correct': x = env.q[a.identifier]; return x && x.correct.length ? parseVal(x.card, x.bt, x.correct.join(';')) : null;
    case 'qti-default': return env.defaults[a.identifier] || null;
    case 'qti-base-value': return val('single', a['base-type'], parseOne(a['base-type'], a.value));
    case 'qti-null': return null;
    case 'qti-math-constant': return numV(a.name === 'e' ? Math.E : Math.PI);
    case 'qti-random-integer': x = ref('min', 0); y = ref('max'); i = ref('step', 1); return numV(x + i * Math.floor(Math.random() * (Math.floor((y - x) / i) + 1)), 1);
    case 'qti-random-float': x = ref('min', 0); return numV(x + Math.random() * (ref('max') - x));
    case 'qti-map-response': return mapResponse(env.q[a.identifier], env.vars[a.identifier]);
    case 'qti-map-response-point': return mapPoint(env.q[a.identifier], env.vars[a.identifier]);
    case 'qti-and': if (o.some(function (v) { return v && v.v === false; })) return B(false); return o.some(function (v) { return !v; }) ? null : B(true);
    case 'qti-or': if (o.some(function (v) { return v && v.v === true; })) return B(true); return o.some(function (v) { return !v; }) ? null : B(false);
    case 'qti-not': return o[0] ? B(!o[0].v) : null;
    case 'qti-any-n': x = o.filter(function (v) { return v && v.v; }).length; y = o.filter(function (v) { return !v; }).length; if (x > ref('max') || x + y < ref('min')) return B(false); return x >= ref('min') && x + y <= ref('max') ? B(true) : null;
    case 'qti-match': return o[0] && o[1] ? B(o[0].c === o[1].c && sameVal(o[0], o[1])) : null;
    case 'qti-equal': if (!o[0] || !o[1]) return null; x = o[0].v; y = o[1].v; if (a['tolerance-mode'] === 'exact' || !a['tolerance-mode']) return B(x === y);
      var t = String(a.tolerance || '0').trim().split(/[\s,]+/).map(function (s) { return isNaN(+s) ? (env.vars[s] ? env.vars[s].v : 0) : +s; }), t0 = t[0], t1 = t.length > 1 ? t[1] : t[0], lo = a['tolerance-mode'] === 'absolute' ? x - t0 : x * (1 - t0 / 100), hi = a['tolerance-mode'] === 'absolute' ? x + t1 : x * (1 + t1 / 100); if (lo > hi) { i = lo; lo = hi; hi = i; }
      return B((a['include-lower-bound'] === 'false' ? y > lo : y >= lo - 1e-12) && (a['include-upper-bound'] === 'false' ? y < hi : y <= hi + 1e-12));
    case 'qti-equal-rounded': return o[0] && o[1] ? B(roundTo(o[0].v, a['rounding-mode'] || 'significantFigures', ref('figures')) === roundTo(o[1].v, a['rounding-mode'] || 'significantFigures', ref('figures'))) : null;
    case 'qti-lt': case 'qti-duration-lt': return o[0] && o[1] ? B(o[0].v < o[1].v) : null;
    case 'qti-lte': return o[0] && o[1] ? B(o[0].v <= o[1].v) : null;
    case 'qti-gt': return o[0] && o[1] ? B(o[0].v > o[1].v) : null;
    case 'qti-gte': case 'qti-duration-gte': return o[0] && o[1] ? B(o[0].v >= o[1].v) : null;
    case 'qti-string-match': return o[0] && o[1] ? B(a['case-sensitive'] === 'true' ? o[0].v === o[1].v : o[0].v.toLowerCase() === o[1].v.toLowerCase()) : null;
    case 'qti-substring': return o[0] && o[1] ? B(a['case-sensitive'] === 'true' ? o[1].v.indexOf(o[0].v) >= 0 : o[1].v.toLowerCase().indexOf(o[0].v.toLowerCase()) >= 0) : null;
    case 'qti-pattern-match': try { return o[0] ? B(new RegExp('^(?:' + a.pattern + ')$').test(o[0].v)) : null; } catch (err) { return null; }
    case 'qti-is-null': return B(!o[0]);
    case 'qti-inside': return o[0] ? B((o[0].c === 'single' ? [o[0].v] : o[0].v).some(function (p) { return insideShape(a.shape, a.coords, p); })) : null;
    case 'qti-sum': ns = nums(o); return ns ? numV(ns.reduce(function (s, v) { return s + v; }, 0), allInt(o)) : null;
    case 'qti-product': ns = nums(o); return ns ? numV(ns.reduce(function (s, v) { return s * v; }, 1), allInt(o)) : null;
    case 'qti-subtract': ns = nums(o); return ns ? numV(ns[0] - ns[1], allInt(o)) : null;
    case 'qti-divide': ns = nums(o); return ns && ns[1] !== 0 ? numV(ns[0] / ns[1]) : null;
    case 'qti-power': ns = nums(o); return ns ? numV(Math.pow(ns[0], ns[1])) : null;
    case 'qti-integer-divide': ns = nums(o); return ns && ns[1] !== 0 ? numV(Math.floor(ns[0] / ns[1]), 1) : null;
    case 'qti-integer-modulus': ns = nums(o); return ns && ns[1] !== 0 ? numV(ns[0] - ns[1] * Math.floor(ns[0] / ns[1]), 1) : null;
    case 'qti-integer-to-float': return o[0] ? numV(o[0].v) : null;
    case 'qti-round': return o[0] ? numV(Math.floor(o[0].v + 0.5), 1) : null;
    case 'qti-round-to': return o[0] ? numV(roundTo(o[0].v, a['rounding-mode'], ref('figures'))) : null;
    case 'qti-truncate': return o[0] ? numV(Math.trunc(o[0].v), 1) : null;
    case 'qti-min': ns = nums(o); return ns ? numV(Math.min.apply(null, ns), allInt(o)) : null;
    case 'qti-max': ns = nums(o); return ns ? numV(Math.max.apply(null, ns), allInt(o)) : null;
    case 'qti-gcd': ns = nums(o); return ns ? numV(ns.reduce(gcd2, 0), 1) : null;
    case 'qti-lcm': ns = nums(o); return ns ? numV(ns.reduce(function (p, v) { return p === 0 || v === 0 ? 0 : Math.abs(p * v) / gcd2(p, v); }, 1), 1) : null;
    case 'qti-math-operator': ns = nums(o); if (!ns) return null; x = ns[0]; var f = { sec: 1 / Math.cos(x), csc: 1 / Math.sin(x), cot: 1 / Math.tan(x), atan2: Math.atan2(x, ns[1]), asec: Math.acos(1 / x), acsc: Math.asin(1 / x), acot: x === 0 ? Math.PI / 2 : Math.atan(1 / x), sech: 1 / Math.cosh(x), csch: 1 / Math.sinh(x), coth: 1 / Math.tanh(x), log: Math.log10(x), ln: Math.log(x), signum: Math.sign(x), toDegrees: x * 180 / Math.PI, toRadians: x * Math.PI / 180 }; y = a.name in f ? f[a.name] : Math[a.name](x); return numV(y, /signum|floor|ceil/.test(a.name));
    case 'qti-stats-operator': ns = nums(o); if (!ns) return null; x = ns.reduce(function (s, v) { return s + v; }, 0) / ns.length; if (a.name === 'mean') return numV(x); y = ns.reduce(function (s, v) { return s + (v - x) * (v - x); }, 0); i = /^sample/.test(a.name) ? ns.length - 1 : ns.length; if (!i) return null; return numV(/SD$/.test(a.name) ? Math.sqrt(y / i) : y / i);
    case 'qti-multiple': case 'qti-ordered': case 'qti-repeat': x = o.filter(Boolean); if (!x.length) return null; y = []; x.forEach(function (v) { y = y.concat(v.v); }); if (n.q === 'qti-repeat') { ns = []; for (i = 0; i < ref('number-repeats'); i++) ns = ns.concat(y); y = ns; } return val(n.q === 'qti-multiple' ? 'multiple' : 'ordered', x[0].b, y);
    case 'qti-container-size': return numV(o[0] ? o[0].v.length : 0, 1);
    case 'qti-member': return o[0] && o[1] ? B(o[1].v.indexOf(o[0].v) >= 0) : null;
    case 'qti-contains': if (!o[0] || !o[1]) return null; if (o[0].c === 'ordered') return B(o[0].v.join('\u0001').indexOf(o[1].v.join('\u0001')) >= 0); x = o[0].v.slice(); return B(o[1].v.every(function (v) { i = x.indexOf(v); if (i < 0) return false; x.splice(i, 1); return true; }));
    case 'qti-delete': return o[0] && o[1] ? val(o[1].c, o[1].b, o[1].v.filter(function (v) { return v !== o[0].v; })) : null;
    case 'qti-index': i = ref('n'); return o[0] && i >= 1 && i <= o[0].v.length ? val('single', o[0].b, o[0].v[i - 1]) : null;
    case 'qti-random': return o[0] ? val('single', o[0].b, o[0].v[Math.floor(Math.random() * o[0].v.length)]) : null;
    case 'qti-field-value': return o[0] && o[0].v ? o[0].v[a['field-identifier']] || null : null;
  }
  return null;   /* test-level and custom operators: unknown here */
}
/* run the rules; trace[rule.uid] = what happened at that rule */
function lookupTable(tab, v) { if (v && tab) for (var i = 0; i < tab.entries.length; i++) { var en = tab.entries[i]; if (tab.type === 'match' ? v.v === +en.src : (en.incl === false ? v.v > +en.src : v.v >= +en.src)) return en.tgt; } return tab && tab.def !== '' && tab.def != null ? tab.def : null; }
function runRules(rules, env, trace) {
  for (var i = 0; i < rules.length; i++) {
    var r = rules[i], t = trace[r.uid] = { ran: true }, v;
    if (r.k === 'exit') { t.text = 'stops here'; return 'exit'; }
    if (r.k === 'include') { t.text = 'not run here'; continue; }
    if (r.k === 'frag') { if (runRules(r.rules, env, trace) === 'exit') return 'exit'; continue; }
    if (r.k === 'set') { v = ev(r.e, env); var d = env.typeOfVar(r.id); t.before = env.vars[r.id]; env.vars[r.id] = v; t.value = v; t.text = r.id + ' = ' + show(v) + (d && v && d.b !== v.b ? ' (wrong kind)' : ''); continue; }
    if (r.k === 'lookup') { v = ev(r.e, env); var dec = env.decl[r.id], out = lookupTable(dec && dec.table, v); env.vars[r.id] = out == null || !dec ? null : val('single', dec.bt, parseOne(dec.bt, out)); t.value = env.vars[r.id]; t.text = r.id + ' = ' + show(env.vars[r.id]); continue; }
    if (r.k === 'cond') { var taken = false; for (var b = 0; b < r.branches.length; b++) { var br = r.branches[b], bt = trace[br.uid] = { ran: !taken }; if (taken) continue; if (br.t === 'else') { bt.cond = 'else'; bt.text = 'otherwise: yes'; taken = true; } else { v = ev(br.e, env); bt.cond = v ? v.v : null; bt.text = v == null ? 'NULL, so no' : v.v ? 'yes' : 'no'; taken = !!(v && v.v === true); } if (taken && runRules(br.rules, env, trace) === 'exit') return 'exit'; } }
  }
}

/* ---------- XML ---------- */
function xe(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
function exprXml(n, ind) {
  var e = CAT[n.q], at = '', text = null;
  e.at.forEach(function (a) { var v = n.at[a.k]; if (a.text) { text = v; return; } if (v == null || v === '') return; if (!a.req && String(v) === String(a.d) && !(n.q === 'qti-equal' && a.k === 'tolerance-mode')) return; if (n.q === 'qti-equal' && a.k === 'tolerance' && n.at['tolerance-mode'] === 'exact') return; at += ' ' + a.k + '="' + xe(v) + '"'; });
  if (n.q === 'qti-equal' && n.at['tolerance-mode'] === 'exact') at = at.replace(' tolerance-mode="exact"', '');
  if (n.raw) return ind + n.raw;
  if (text != null) return ind + '<' + n.q + at + '>' + xe(text) + '</' + n.q + '>';
  if (!n.ops.length) return ind + '<' + n.q + at + '/>';
  return ind + '<' + n.q + at + '>\n' + n.ops.map(function (o) { return exprXml(o, ind + '  '); }).join('\n') + '\n' + ind + '</' + n.q + '>';
}
function rulesXml(rules, ind) {
  return rules.map(function (r) {
    if (r.k === 'exit') return ind + '<qti-exit-response/>';
    if (r.k === 'include') return ind + '<xi:include xmlns:xi="http://www.w3.org/2001/XInclude" href="' + xe(r.href) + '"/>';
    if (r.k === 'frag') return ind + '<qti-response-processing-fragment>\n' + rulesXml(r.rules, ind + '  ') + '\n' + ind + '</qti-response-processing-fragment>';
    if (r.k === 'set' || r.k === 'lookup') { var tag = r.k === 'set' ? 'qti-set-outcome-value' : 'qti-lookup-outcome-value'; return ind + '<' + tag + ' identifier="' + xe(r.id) + '">\n' + exprXml(r.e, ind + '  ') + '\n' + ind + '</' + tag + '>'; }
    return ind + '<qti-response-condition>\n' + r.branches.map(function (b) { var tag = { 'if': 'qti-response-if', elif: 'qti-response-else-if', 'else': 'qti-response-else' }[b.t]; return ind + '  <' + tag + '>\n' + (b.t === 'else' ? '' : exprXml(b.e, ind + '    ') + '\n') + (b.rules.length ? rulesXml(b.rules, ind + '    ') + '\n' : '') + ind + '  </' + tag + '>'; }).join('\n') + '\n' + ind + '</qti-response-condition>';
  }).join('\n');
}
/* every rule and branch, depth first: fn(rule or branch, parent list, depth) */
function walkRules(rules, fn, depth) { depth = depth || 0; rules.forEach(function (r) { fn(r, rules, depth); if (r.k === 'cond') r.branches.forEach(function (b) { fn(b, r.branches, depth, r); walkRules(b.rules, fn, depth + 1); }); if (r.k === 'frag') walkRules(r.rules, fn, depth + 1); }); }
