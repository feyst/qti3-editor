/* Formulas in the notation of the scoring workbook (ADR 0034): a small reader and writer for what this prototype needs.
   A formula becomes a tree of QTI expressions {q, at, ops}; the XML is written from the tree. No evaluation here: values come from the engine. */
function X(q, at, ops) { return { q: q, at: at || {}, ops: ops || [] }; }
var FUNCS = {
  RANDBETWEEN: function (a) { return X('qti-random-integer', { min: lit(a[0]), max: lit(a[1]), step: a[2] ? lit(a[2]) : null }); },
  RANDFLOAT: function (a) { return X('qti-random-float', { min: lit(a[0]), max: lit(a[1]) }); },
  RANDOMOF: function (a) { return X('qti-random', {}, [X('qti-multiple', {}, a)]); },
  MOD: function (a) { return X('qti-integer-modulus', {}, a); }, DIV: function (a) { return X('qti-integer-divide', {}, a); },
  ROUND: function (a) { return X('qti-round', {}, a); }, TRUNC: function (a) { return X('qti-truncate', {}, a); }, TOFLOAT: function (a) { return X('qti-integer-to-float', {}, a); },
  ROUNDTO: function (a) { return X('qti-round-to', { 'rounding-mode': 'decimalPlaces', figures: lit(a[1]) }, [a[0]]); },
  MIN: function (a) { return X('qti-min', {}, a); }, MAX: function (a) { return X('qti-max', {}, a); }, SUM: function (a) { return X('qti-sum', {}, a); }, PRODUCT: function (a) { return X('qti-product', {}, a); },
  ABS: function (a) { return X('qti-math-operator', { name: 'abs' }, a); }, POWER: function (a) { return X('qti-power', {}, a); },
  AND: function (a) { return X('qti-and', {}, a); }, OR: function (a) { return X('qti-or', {}, a); }, NOT: function (a) { return X('qti-not', {}, a); }, ISNULL: function (a) { return X('qti-is-null', {}, a); }
};
var ARITY = { RANDBETWEEN: [2, 3], RANDFLOAT: [2, 2], MOD: [2, 2], DIV: [2, 2], ROUND: [1, 1], TRUNC: [1, 1], TOFLOAT: [1, 1], ROUNDTO: [2, 2], ABS: [1, 1], POWER: [2, 2], NOT: [1, 1], ISNULL: [1, 1] };
/* an attribute takes a number or the name of a variable (TPL-02) */
function lit(n) { if (n.q === 'qti-base-value') return n.at.value; if (n.q === 'qti-variable') return n.at.identifier; throw new Error('Here a number or the name of a variable is needed, not a calculation.'); }
function parseFormula(src) {
  var toks = [], m, re = /\s*(?:(\d+\.\d+|\d+)|("(?:[^"]*)")|(#[A-Za-z_][\w.-]*)|([A-Za-z_][\w.]*)|(<>|<=|>=|[-+*\/×÷=<>(),;]))/y, pos = 0;
  src = String(src).replace(/^\s*=/, '');
  while (pos < src.length) { if (/^\s*$/.test(src.slice(pos))) break; re.lastIndex = pos; m = re.exec(src); if (!m) throw new Error('This cannot be read: “' + src.slice(pos).trim().slice(0, 12) + '”.'); pos = re.lastIndex; toks.push(m[1] ? { t: 'num', v: m[1] } : m[2] ? { t: 'str', v: m[2].slice(1, -1) } : m[3] ? { t: 'id', v: m[3].slice(1) } : m[4] ? { t: 'name', v: m[4] } : { t: m[5] === '×' ? '*' : m[5] === '÷' ? '/' : m[5] === ';' ? ',' : m[5] }); }
  var i = 0, peek = function () { return toks[i] || { t: 'end' }; }, eat = function (t) { if (peek().t !== t) throw new Error(t === ')' ? 'A closing bracket is missing.' : 'Expected ' + t + '.'); return toks[i++]; };
  function cmp() { var a = add(), t = peek().t, map = { '<': 'qti-lt', '<=': 'qti-lte', '>': 'qti-gt', '>=': 'qti-gte' }; if (t === '=' || t === '<>') { i++; var b = add(), e = X('qti-match', { op: 1 }, [a, b]); return t === '=' ? e : X('qti-not', {}, [e]); } if (map[t]) { i++; return X(map[t], {}, [a, add()]); } return a; }
  function add() { var a = mul(); while (peek().t === '+' || peek().t === '-') { var t = toks[i++].t, b = mul(); a = t === '+' ? (a.q === 'qti-sum' && !a.par ? (a.ops.push(b), a) : X('qti-sum', {}, [a, b])) : X('qti-subtract', {}, [a, b]); } return a; }
  function mul() { var a = un(); while (peek().t === '*' || peek().t === '/') { var t = toks[i++].t, b = un(); a = t === '*' ? (a.q === 'qti-product' && !a.par ? (a.ops.push(b), a) : X('qti-product', {}, [a, b])) : X('qti-divide', {}, [a, b]); } return a; }
  function un() { if (peek().t === '-') { i++; var n = un(); if (n.q === 'qti-base-value') { n.at.value = '-' + n.at.value; return n; } return X('qti-subtract', {}, [X('qti-base-value', { 'base-type': 'integer', value: '0' }), n]); } return prim(); }
  function prim() {
    var t = toks[i++]; if (!t) throw new Error('The formula stops too early.');
    if (t.t === 'num') return X('qti-base-value', { 'base-type': t.v.indexOf('.') >= 0 ? 'float' : 'integer', value: t.v });
    if (t.t === 'str') return X('qti-base-value', { 'base-type': 'string', value: t.v });
    if (t.t === 'id') return X('qti-base-value', { 'base-type': 'identifier', value: t.v });
    if (t.t === '(') { var e = cmp(); eat(')'); e.par = 1; return e; }
    if (t.t === 'name') {
      if (/^(TRUE|FALSE)$/.test(t.v)) return X('qti-base-value', { 'base-type': 'boolean', value: t.v.toLowerCase() });
      if (peek().t !== '(') return X('qti-variable', { identifier: t.v });
      var f = t.v.toUpperCase(), args = []; if (!FUNCS[f]) throw new Error('There is no function ' + t.v + '. Known here: ' + Object.keys(FUNCS).join(', ') + '.'); i++;
      if (peek().t !== ')') { args.push(cmp()); while (peek().t === ',') { i++; args.push(cmp()); } } eat(')');
      var ar = ARITY[f]; if (ar && (args.length < ar[0] || args.length > ar[1])) throw new Error(f + ' takes ' + (ar[0] === ar[1] ? ar[0] : ar[0] + ' or ' + ar[1]) + ' value' + (ar[1] === 1 ? '' : 's') + '.'); if (!args.length) throw new Error(f + ' needs at least one value.');
      return FUNCS[f](args);
    }
    throw new Error('Unexpected “' + t.t + '”.');
  }
  var out = cmp(); if (i < toks.length) throw new Error('Unexpected “' + (toks[i].v || toks[i].t) + '” after the formula.'); return out;
}
/* kind of value a tree gives: {bt, card}; vars = {name: {bt, card}}. Throws with plain words when the parts do not go together (EXPR-01). */
function typeOf(n, vars) {
  var T = function (bt, card) { return { bt: bt, card: card || 'single' }; }, ts = n.ops.map(function (o) { return typeOf(o, vars); }), num = function (t) { return t.card === 'single' && (t.bt === 'integer' || t.bt === 'float'); }, allNum = function (what) { ts.forEach(function (t) { if (!num(t)) throw new Error(what + ' needs numbers, and one part is a ' + words(t) + '.'); }); }, ints = function () { return ts.every(function (t) { return t.bt === 'integer'; }); };
  switch (n.q) {
    case 'qti-base-value': return T(n.at['base-type']);
    case 'qti-variable': if (!vars[n.at.identifier]) throw new Error('There is no value called ' + n.at.identifier + '.'); return vars[n.at.identifier];
    case 'qti-random-integer': return T('integer'); case 'qti-random-float': return T('float');
    case 'qti-multiple': if (ts.some(function (t) { return t.bt !== ts[0].bt; })) throw new Error('The values of a list must all be of one kind.'); return T(ts[0].bt, 'multiple');
    case 'qti-random': return T(ts[0].bt);
    case 'qti-sum': case 'qti-product': case 'qti-subtract': case 'qti-min': case 'qti-max': allNum('A calculation'); return T(ints() ? 'integer' : 'float');
    case 'qti-divide': case 'qti-power': allNum('A calculation'); return T('float');
    case 'qti-integer-modulus': case 'qti-integer-divide': allNum('MOD and DIV'); if (!ints()) throw new Error('MOD and DIV work on whole numbers only; use ROUND or TRUNC first.'); return T('integer');
    case 'qti-round': case 'qti-truncate': allNum('Rounding'); return T('integer');
    case 'qti-integer-to-float': if (ts[0].bt !== 'integer') throw new Error('TOFLOAT needs a whole number.'); return T('float');
    case 'qti-round-to': allNum('Rounding'); return T('float');
    case 'qti-math-operator': allNum('ABS'); return T('float');
    case 'qti-lt': case 'qti-lte': case 'qti-gt': case 'qti-gte': allNum('Comparing'); return T('boolean');
    case 'qti-match': if (ts[0].bt !== ts[1].bt && !(num(ts[0]) && num(ts[1]))) throw new Error('A ' + words(ts[0]) + ' cannot be compared with a ' + words(ts[1]) + '.'); return T('boolean');
    case 'qti-and': case 'qti-or': case 'qti-not': ts.forEach(function (t) { if (t.bt !== 'boolean') throw new Error('AND, OR and NOT need conditions (yes or no), and one part is a ' + words(t) + '.'); }); return T('boolean');
    case 'qti-is-null': return T('boolean');
  }
  throw new Error('Unknown part ' + n.q);
}
function words(t) { var b = { integer: 'whole number', float: 'number with decimals', boolean: 'yes or no', identifier: 'name', string: 'text' }[t.bt] || t.bt; return t.card === 'single' ? b : 'list of ' + b + 's'; }
/* the formula again, as the workbook shows it */
var INFIX = { 'qti-sum': ' + ', 'qti-product': ' * ', 'qti-subtract': ' - ', 'qti-divide': ' / ', 'qti-lt': ' < ', 'qti-lte': ' <= ', 'qti-gt': ' > ', 'qti-gte': ' >= ', 'qti-match': ' = ', 'qti-equal': ' = ' }, PREC = { 'qti-product': 3, 'qti-divide': 3, 'qti-sum': 2, 'qti-subtract': 2 };
function fmt(n, parent) {
  var a = n.at, fn = function (name, args) { return name + '(' + args.join(', ') + ')'; }, ops = function () { return n.ops.map(function (o) { return fmt(o, n); }); }, s;
  if (n.q === 'qti-base-value') return a['base-type'] === 'identifier' ? '#' + a.value : a['base-type'] === 'string' ? '"' + a.value + '"' : a['base-type'] === 'boolean' ? a.value.toUpperCase() : a.value;
  if (n.q === 'qti-variable') return a.identifier;
  if (n.q === 'qti-not' && INFIX[n.ops[0].q] === ' = ') return n.ops[0].ops.map(function (o) { return fmt(o, n.ops[0]); }).join(' <> ');
  if (INFIX[n.q]) { s = ops().join(INFIX[n.q]); return parent && (PREC[parent.q] || 1) >= (PREC[n.q] || 1) && PREC[n.q] && parent.q !== n.q ? '(' + s + ')' : s; }
  if (n.q === 'qti-random-integer') return fn('RANDBETWEEN', [a.min, a.max].concat(a.step && a.step !== '1' ? [a.step] : []));
  if (n.q === 'qti-random-float') return fn('RANDFLOAT', [a.min, a.max]);
  if (n.q === 'qti-random') return fn('RANDOMOF', n.ops[0].ops.map(function (o) { return fmt(o); }));
  if (n.q === 'qti-round-to') return fn('ROUNDTO', [fmt(n.ops[0]), a.figures]);
  var name = { 'qti-integer-modulus': 'MOD', 'qti-integer-divide': 'DIV', 'qti-round': 'ROUND', 'qti-truncate': 'TRUNC', 'qti-integer-to-float': 'TOFLOAT', 'qti-min': 'MIN', 'qti-max': 'MAX', 'qti-math-operator': 'ABS', 'qti-power': 'POWER', 'qti-and': 'AND', 'qti-or': 'OR', 'qti-not': 'NOT', 'qti-is-null': 'ISNULL', 'qti-multiple': 'LIST' }[n.q];
  return fn(name || n.q, ops());
}
function xe(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
/* XML; a comparison of numbers with decimals is written as qti-equal, everything else as qti-match (EXPR-03) */
function exprXml(n, ind, vars) {
  var q = n.q, at = '';
  if (q === 'qti-match') { var t = n.ops.map(function (o) { try { return typeOf(o, vars).bt; } catch (e) { return ''; } }); if (t.indexOf('float') >= 0) { q = 'qti-equal'; if (t[0] !== t[1]) n = X('qti-match', {}, n.ops.map(function (o, i) { return t[i] === 'integer' ? X('qti-integer-to-float', {}, [o]) : o; })); } }
  Object.keys(n.at).forEach(function (k) { if (k !== 'value' && k !== 'op' && n.at[k] != null && !(k === 'base-type' && q !== 'qti-base-value')) at += ' ' + k + '="' + xe(n.at[k]) + '"'; });
  if (q === 'qti-base-value') return ind + '<qti-base-value' + at + '>' + xe(n.at.value) + '</qti-base-value>';
  if (!n.ops.length) return ind + '<' + q + at + '/>';
  return ind + '<' + q + at + '>\n' + n.ops.map(function (o) { return exprXml(o, ind + '  ', vars); }).join('\n') + '\n' + ind + '</' + q + '>';
}
