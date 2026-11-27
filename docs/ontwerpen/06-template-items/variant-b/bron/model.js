// ---------- model: variables, formulas, template processing, draws, XML ----------
const escX = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clone = (x) => JSON.parse(JSON.stringify(x));

function initItem() {
  return {
    title: 'Times tables', ident: 'times-tables',
    vars: [], // {id, how: int|float|pick|calc|fixed, min, max, step, dec, list, f, def, math, param}
    conds: [], // formula strings: "draw again until …"
    switches: [], // {id, f} identifier helper for "show only when" (SHOW-01)
    paras: ['What is a × b?', 'Hint: their average is avg.'], // strings with [[name|fmt]] fields
    q1: { rid: 'RESPONSE', prompt: 'Type the answer:', fixed: '42', f: '', deff: '' },
    q2: { rid: 'RESPONSE_2', prompt: 'Which number is a × b?', choices: [{ id: 'A', text: '42' }, { id: 'B', text: '13' }, { id: 'C', text: '43' }, { id: 'D', text: 'It is even, because a is even' }], correct: 'A' },
    fmts: {}, // field settings per occurrence key "p:i" → {format, base, ...}
  };
}
const VAR = (id) => S.item.vars.find((v) => v.id === id);
const SW = (id) => S.item.switches.find((v) => v.id === id);

// ---- a small formula language for teachers: a × b, (a + b) ÷ 2, a ≠ b, a is even, round(x) ----
function tokenize(src) {
  const re = /\s*(\d+(?:[.,]\d+)?|[A-Za-z_][A-Za-z0-9_]*|≠|!=|<=|>=|≤|≥|==|[-+×*÷/()<>=,])/y; const out = []; let m; re.lastIndex = 0;
  while (re.lastIndex < src.length) { const at = re.lastIndex; m = re.exec(src); if (!m) { if (/^\s*$/.test(src.slice(at))) break; throw new Error(`I do not understand “${src.slice(at).trim().slice(0, 12)}”`); } out.push(m[1]); }
  return out;
}
function parseFormula(src) {
  const t = tokenize(src); let i = 0;
  const peek = () => t[i], eat = (x) => { if (t[i] === x) { i++; return true; } return false; };
  const need = (x) => { if (!eat(x)) throw new Error(`“${x}” expected${t[i] ? ` before “${t[i]}”` : ' at the end'}`); };
  const or = () => { let a = and(); while (peek() && peek().toLowerCase() === 'or') { i++; a = { op: 'or', a: [a, and()] }; } return a; };
  const and = () => { let a = cmp(); while (peek() && peek().toLowerCase() === 'and') { i++; a = { op: 'and', a: [a, cmp()] }; } return a; };
  const cmp = () => {
    if (peek() && peek().toLowerCase() === 'not') { i++; return { op: 'not', a: [cmp()] }; }
    const a = sum();
    if (peek() && peek().toLowerCase() === 'is') { i++; const w = (t[i++] || '').toLowerCase(); if (w === 'even' || w === 'odd') return { op: w, a: [a] }; throw new Error('After “is”: even or odd'); }
    const ops = { '=': 'eq', '==': 'eq', '≠': 'ne', '!=': 'ne', '<': 'lt', '>': 'gt', '≤': 'lte', '<=': 'lte', '≥': 'gte', '>=': 'gte' };
    if (ops[peek()]) { const o = ops[t[i++]]; return { op: o, a: [a, sum()] }; }
    return a;
  };
  const sum = () => { let a = prod(); while (peek() === '+' || peek() === '-') { const o = t[i++]; a = { op: o === '+' ? 'add' : 'sub', a: [a, prod()] }; } return a; };
  const prod = () => { let a = un(); while (['×', '*', '÷', '/'].includes(peek())) { const o = t[i++]; a = { op: o === '×' || o === '*' ? 'mul' : 'div', a: [a, un()] }; } return a; };
  const un = () => { if (eat('-')) return { op: 'neg', a: [un()] }; return atom(); };
  const atom = () => {
    const x = t[i++]; if (x == null) throw new Error('A value is missing at the end');
    if (/^\d/.test(x)) return { op: 'num', v: x.replace(',', '.') };
    if (x === '(') { const e = or(); need(')'); return e; }
    if (/^[A-Za-z_]/.test(x)) {
      const fn = x.toLowerCase();
      if (['round', 'min', 'max', 'abs'].includes(fn) && peek() === '(') { i++; const args = [or()]; while (eat(',')) args.push(or()); need(')'); return { op: fn, a: args }; }
      if (!VAR(x)) throw new Error(`There is no variable “${x}”`);
      return { op: 'var', id: x };
    }
    throw new Error(`I do not understand “${x}”`);
  };
  const e = or(); if (i < t.length) throw new Error(`I do not understand “${t[i]}”`); return e;
}
// type of a parsed formula: int | float | bool | str | id
function ftype(e) {
  switch (e.op) {
    case 'num': return e.v.includes('.') ? 'float' : 'int';
    case 'var': return vtype(VAR(e.id));
    case 'add': case 'sub': case 'mul': case 'min': case 'max': return e.a.every((x) => ftype(x) === 'int') ? 'int' : 'float';
    case 'neg': case 'abs': return ftype(e.a[0]);
    case 'div': return 'float';
    case 'round': return 'int';
    default: return 'bool';
  }
}
function vtype(v) { if (!v) return 'int'; if (v.how === 'int') return 'int'; if (v.how === 'float') return 'float'; if (v.how === 'pick') return v.list.split(/[;,]\s*/).every((x) => /^-?\d+$/.test(x.trim())) ? 'int' : v.list.split(/[;,]\s*/).every((x) => /^-?\d+([.,]\d+)?$/.test(x.trim())) ? 'float' : 'str'; if (v.how === 'fixed') return /^-?\d+$/.test(v.f) ? 'int' : /^-?\d+([.,]\d+)?$/.test(v.f) ? 'float' : 'str'; if (v._t) return v._t; try { return ftype(parseFormula(v.f)); } catch (e) { return 'int'; } }
const BT = { int: 'integer', float: 'float', bool: 'boolean', str: 'string', id: 'identifier' };
// to QTI expression trees
function toQ(e) {
  const b = (bt, v) => ({ op: 'qti-base-value', at: { 'base-type': bt }, v: String(v) });
  const f = (x) => (ftype(x) === 'int' ? x : x);
  switch (e.op) {
    case 'num': return b(e.v.includes('.') ? 'float' : 'integer', e.v);
    case 'var': return { op: 'qti-variable', at: { identifier: e.id } };
    case 'add': return { op: 'qti-sum', a: flat(e, 'add').map(toQ) };
    case 'mul': return { op: 'qti-product', a: flat(e, 'mul').map(toQ) };
    case 'sub': return { op: 'qti-subtract', a: e.a.map(toQ) };
    case 'div': return { op: 'qti-divide', a: e.a.map(toQ) };
    case 'neg': return { op: 'qti-subtract', a: [b(ftype(e.a[0]) === 'int' ? 'integer' : 'float', 0), toQ(e.a[0])] };
    case 'round': return { op: 'qti-round', a: [toQ(e.a[0])] };
    case 'min': return { op: 'qti-min', a: e.a.map(toQ) };
    case 'max': return { op: 'qti-max', a: e.a.map(toQ) };
    case 'abs': return { op: 'qti-math-operator', at: { name: 'abs' }, a: [toQ(e.a[0])] };
    case 'and': return { op: 'qti-and', a: flat(e, 'and').map(toQ) };
    case 'or': return { op: 'qti-or', a: flat(e, 'or').map(toQ) };
    case 'not': return { op: 'qti-not', a: [toQ(e.a[0])] };
    case 'even': case 'odd': return { op: 'qti-match', a: [{ op: 'qti-integer-modulus', a: [toQ(e.a[0]), b('integer', 2)] }, b('integer', e.op === 'even' ? 0 : 1)] };
    case 'eq': case 'ne': { const fl = ftype(e.a[0]) === 'float' || ftype(e.a[1]) === 'float'; const m = fl ? { op: 'qti-equal', a: e.a.map(toQ) } : { op: 'qti-match', a: e.a.map(toQ) }; return e.op === 'eq' ? m : { op: 'qti-not', a: [m] }; }
    case 'lt': case 'gt': case 'lte': case 'gte': return { op: 'qti-' + e.op, a: e.a.map(toQ) };
  }
  void f;
}
function flat(e, op) { return e.a.flatMap((x) => (x.op === op ? flat(x, op) : [x])); }
const FN = (op) => op.replace(/^qti-/, '').replace(/-/g, '_').toUpperCase();
function formulaOf(q) { if (q.op === 'qti-variable') return q.at.identifier; if (q.op === 'qti-base-value') return q.at['base-type'] === 'identifier' || q.at['base-type'] === 'string' ? `"${q.v}"` : q.v; const at = Object.entries(q.at || {}).map(([k, v]) => `, ${k}: ${v}`).join(''); return `${FN(q.op)}(${(q.a || []).map(formulaOf).join(', ')}${at})`; }
function niceF(src) { return src.replace(/\*/g, '×').replace(/\//g, '÷').replace(/!=/g, '≠').replace(/<=/g, '≤').replace(/>=/g, '≥'); }

// ---- variables: what they are, in words and in QTI ----
function varSay(v) {
  switch (v.how) {
    case 'int': return `a random whole number from ${v.min} to ${v.max}${+v.step !== 1 ? `, in steps of ${v.step}` : ''}`;
    case 'float': return `a random number from ${v.min} to ${v.max}, rounded to ${v.dec} decimal${+v.dec === 1 ? '' : 's'}`;
    case 'pick': return `one of: ${v.list}`;
    case 'fixed': return `always ${v.f}`;
    default: return `calculated: ${niceF(v.f)}`;
  }
}
function varExpr(v) {
  const b = (bt, x) => ({ op: 'qti-base-value', at: { 'base-type': bt }, v: String(x) });
  if (v.how === 'int') return { op: 'qti-random-integer', at: { min: String(v.min), max: String(v.max), ...(+v.step !== 1 ? { step: String(v.step) } : {}) } };
  if (v.how === 'float') return { op: 'qti-round-to', at: { 'rounding-mode': 'decimalPlaces', figures: String(v.dec) }, a: [{ op: 'qti-random-float', at: { min: String(v.min), max: String(v.max) } }] };
  if (v.how === 'pick') { const t = vtype(v); return { op: 'qti-random', a: [{ op: 'qti-multiple', a: v.list.split(/[;,]\s*/).map((x) => b(BT[t], x.trim().replace(',', '.'))) }] }; }
  if (v.how === 'fixed') return b(BT[vtype(v)], v.f);
  return toQ(parseFormula(v.f));
}
// The recognised form of template processing: random and fixed values, calculated values,
// conditions (template-constraint), switches for "show only when", then correct answers and
// starting values. One rule per thing, in that order.
function templateRules() {
  const R = [];
  const vs = S.item.vars;
  vs.filter((v) => v.how !== 'calc').forEach((v) => R.push({ k: 'set', out: v.id, e: varExpr(v), g: 'value', say: `${v.id} becomes ${varSay(v)}` }));
  vs.filter((v) => v.how === 'calc').forEach((v) => { try { R.push({ k: 'set', out: v.id, e: varExpr(v), g: 'value', say: `${v.id} becomes ${niceF(v.f)}` }); } catch (e) { /* draft */ } });
  S.item.conds.forEach((c) => { try { R.push({ k: 'constraint', e: toQ(parseFormula(c)), g: 'cond', say: `Draw again until ${niceF(c)}` }); } catch (e) { } });
  // A choice with template-identifier is shown when the variable's value equals the CHOICE's identifier
  // (info §5.132.3), so the switch gets the choice identifier, or NONE.
  S.item.switches.forEach((s) => { try { R.push({ k: 'cond', test: toQ(parseFormula(s.f)), then: { k: 'set', out: s.id, e: { op: 'qti-base-value', at: { 'base-type': 'identifier' }, v: s.val } }, els: { k: 'set', out: s.id, e: { op: 'qti-base-value', at: { 'base-type': 'identifier' }, v: 'NONE' } }, g: 'switch', say: `${s.id} is “${s.val}” (show answer ${s.val}) when ${niceF(s.f)}, otherwise “NONE”` }); } catch (e) { } });
  const q1 = S.item.q1;
  if (q1.f) { try { R.push({ k: 'correct', out: q1.rid, e: toQ(parseFormula(q1.f)), g: 'answer', say: `The correct answer to question 1 is ${niceF(q1.f)}` }); } catch (e) { } }
  if (q1.deff) { try { R.push({ k: 'default', out: q1.rid, e: toQ(parseFormula(q1.deff)), g: 'answer', say: `Question 1 starts filled in with ${niceF(q1.deff)}` }); } catch (e) { } }
  return R;
}
const q1Type = () => (S.item.q1.f ? (() => { try { return ftype(parseFormula(S.item.q1.f)); } catch (e) { return 'int'; } })() : /^-?\d+$/.test(S.item.q1.fixed) ? 'int' : 'float');
function problems() {
  const out = [];
  S.item.vars.forEach((v) => { if (v.how === 'calc') { try { parseFormula(v.f); } catch (e) { out.push({ sev: 'e', rule: 'EXPR-01', text: `${v.id}: ${e.message}.`, at: 'var:' + v.id }); } } if (v.how === 'int' && +v.min > +v.max) out.push({ sev: 'e', rule: 'TPL-01', text: `${v.id}: “from” is more than “to”.`, at: 'var:' + v.id }); });
  S.item.conds.forEach((c, i) => { try { const e = parseFormula(c); if (ftype(e) !== 'bool') out.push({ sev: 'e', rule: 'RP-03', text: `Condition ${i + 1} is not a yes/no statement.`, at: 'cond:' + i }); } catch (e) { out.push({ sev: 'e', rule: 'EXPR-01', text: `Condition ${i + 1}: ${e.message}.`, at: 'cond:' + i }); } });
  if (S.item.q1.f) { try { parseFormula(S.item.q1.f); } catch (e) { out.push({ sev: 'e', rule: 'EXPR-01', text: `Answer of question 1: ${e.message}.`, at: 'q1' }); } }
  const fails = (S.draws || []).filter((d) => d.res && d.res.constraintsFailed).length;
  if (fails) out.push({ sev: 'w', rule: 'TPL constraint (ADR 0014)', text: `${fails} draw${fails === 1 ? '' : 's'}: the conditions were not met in 100 tries; the starting values were used.`, at: 'conds' });
  if (S.item.vars.length && !S.item.q1.f && S.item.paras.join(' ').includes('[[')) out.push({ sev: 'w', rule: 'AUTH (proposal)', text: 'The question changes with each draw, but the correct answer of question 1 is fixed. Make it a formula.', at: 'q1' });
  return out;
}

// ---- XML ----
function exprXML(e, ind) {
  if (e.op === 'qti-base-value') return `${ind}<qti-base-value base-type="${e.at['base-type']}">${escX(e.v)}</qti-base-value>`;
  const at = Object.entries(e.at || {}).map(([k, v]) => ` ${k}="${escX(v)}"`).join('');
  if (!e.a || !e.a.length) return `${ind}<${e.op}${at}/>`;
  return `${ind}<${e.op}${at}>\n${e.a.map((x) => exprXML(x, ind + '  ')).join('\n')}\n${ind}</${e.op}>`;
}
function tplRuleXML(r, I) {
  if (r.k === 'set') return `${I}<qti-set-template-value identifier="${r.out}">\n${exprXML(r.e, I + '  ')}\n${I}</qti-set-template-value>`;
  if (r.k === 'constraint') return `${I}<qti-template-constraint>\n${exprXML(r.e, I + '  ')}\n${I}</qti-template-constraint>`;
  if (r.k === 'correct') return `${I}<qti-set-correct-response identifier="${r.out}">\n${exprXML(r.e, I + '  ')}\n${I}</qti-set-correct-response>`;
  if (r.k === 'default') return `${I}<qti-set-default-value identifier="${r.out}">\n${exprXML(r.e, I + '  ')}\n${I}</qti-set-default-value>`;
  return `${I}<qti-template-condition>\n${I}  <qti-template-if>\n${exprXML(r.test, I + '    ')}\n${tplRuleXML(r.then, I + '    ')}\n${I}  </qti-template-if>\n${I}  <qti-template-else>\n${tplRuleXML(r.els, I + '    ')}\n${I}  </qti-template-else>\n${I}</qti-template-condition>`;
}
function fieldXML(name, fmt) {
  const f = fmt || {}; const at = [['format', f.format], ['base', f.base], ['index', f.index], ['delimiter', f.delimiter], ['field', f.field], ['mapping-indicator', f.mapping], ['power-form', f.power ? 'true' : '']].filter(([, v]) => v !== '' && v != null).map(([k, v]) => ` ${k}="${escX(v)}"`).join('');
  return `<qti-printed-variable identifier="${name}"${at}/>`;
}
function textXML(s, pkey) { let k = 0; return s.split(/(\[\[[^\]]+\]\])/).map((part) => { const m = /^\[\[([^\]|]+)\]\]$/.exec(part); if (m) { const key = `${pkey}:${k++}`; return fieldXML(m[1], S.item.fmts[key]); } return escX(part); }).join(''); }
function itemXML() {
  const I = '  '; const it = S.item; const q1 = it.q1, q2 = it.q2;
  const q1bt = BT[q1Type()] === 'string' ? 'string' : BT[q1Type()];
  const decl = [`${I}<qti-response-declaration identifier="${q1.rid}" cardinality="single" base-type="${q1bt}">${q1.f ? '' : `\n${I}  <qti-correct-response><qti-value>${escX(q1.fixed)}</qti-value></qti-correct-response>\n${I}`}</qti-response-declaration>`,
    `${I}<qti-response-declaration identifier="${q2.rid}" cardinality="single" base-type="identifier">\n${I}  <qti-correct-response><qti-value>${q2.correct}</qti-value></qti-correct-response>\n${I}</qti-response-declaration>`];
  const outs = `${I}<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="2">\n${I}  <qti-default-value><qti-value>0</qti-value></qti-default-value>\n${I}</qti-outcome-declaration>\n${I}<qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float">\n${I}  <qti-default-value><qti-value>2</qti-value></qti-default-value>\n${I}</qti-outcome-declaration>`;
  const tdecl = [...it.vars.map((v) => { const bt = BT[vtype(v)]; return `${I}<qti-template-declaration identifier="${v.id}" cardinality="single" base-type="${bt}"${v.math ? ' math-variable="true"' : ''}${v.param ? ' param-variable="true"' : ''}${v.def !== '' && v.def != null ? `>\n${I}  <qti-default-value><qti-value>${escX(v.def)}</qti-value></qti-default-value>\n${I}</qti-template-declaration>` : '/>'}`; }),
    ...it.switches.map((s) => `${I}<qti-template-declaration identifier="${s.id}" cardinality="single" base-type="identifier"/>`)];
  const rules = templateRules();
  const tp = rules.length ? `\n${I}<qti-template-processing>\n${rules.map((r) => tplRuleXML(r, I + '  ')).join('\n')}\n${I}</qti-template-processing>` : '';
  const choice = (c) => { const sw = c.show ? ` template-identifier="${c.show}" show-hide="show"` : ''; return `${I}    <qti-simple-choice identifier="${c.id}"${sw}>${textXML(c.text, 'c' + c.id)}</qti-simple-choice>`; };
  const body = `${I}<qti-item-body>
${I}  <h2>${escX(it.title)}</h2>
${it.paras.map((p, i) => `${I}  <p>${textXML(p, 'p' + i)}</p>`).join('\n')}
${I}  <p>${escX(q1.prompt)} <qti-text-entry-interaction response-identifier="${q1.rid}" expected-length="4"/></p>
${I}  <qti-choice-interaction response-identifier="${q2.rid}" max-choices="1">
${I}    <qti-prompt>${escX(q2.prompt)}</qti-prompt>
${q2.choices.map(choice).join('\n')}
${I}  </qti-choice-interaction>
${I}</qti-item-body>`;
  const m = (rid) => `${I}  <qti-response-condition>\n${I}    <qti-response-if>\n${I}      <qti-match><qti-variable identifier="${rid}"/><qti-correct identifier="${rid}"/></qti-match>\n${I}      <qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum></qti-set-outcome-value>\n${I}    </qti-response-if>\n${I}  </qti-response-condition>`;
  const rp = `${I}<qti-response-processing>\n${I}  <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value>\n${m(q1.rid)}\n${m(q2.rid)}\n${I}</qti-response-processing>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="${it.ident}" title="${escX(it.title)}" adaptive="false" time-dependent="false" xml:lang="en">
${decl.join('\n')}
${outs}${tdecl.length ? '\n' + tdecl.join('\n') : ''}${tp}
${body}
${rp}
</qti-assessment-item>
`;
}

// ---- draws: the real template processing, with a seed per draw ----
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function drawWith(seed) {
  try { const doc = QtiEngine.parseItem(itemXML()); return QtiEngine.runTemplateProcessing(doc.root, { random: rng(seed) }); }
  catch (err) { return { error: String(err.message || err), templateValues: {}, correctResponses: {}, defaults: {} }; }
}
function tryDraw(d, answers) {
  const doc = QtiEngine.parseItem(itemXML());
  const ses = QtiEngine.createItemSession(doc.root, { templateValues: d.res.templateValues, correctResponses: d.res.correctResponses, defaults: d.res.defaults, maxAttempts: 0 });
  const bt = BT[q1Type()];
  const r = { [S.item.q1.rid]: answers.q1 === '' || answers.q1 == null ? null : { cardinality: 'single', baseType: bt, value: bt === 'string' ? answers.q1 : +String(answers.q1).replace(',', '.') }, [S.item.q2.rid]: answers.q2 ? { cardinality: 'single', baseType: 'identifier', value: answers.q2 } : null };
  return ses.submit(r).outcomes;
}
// printed-variable formatting (the renderer does this in the app; ISO C printf subset)
function fmtValue(v, f = {}) {
  if (v == null) return '';
  let x = v.value; if (Array.isArray(x)) { const d = f.delimiter ?? ';'; if (f.index) return fmtValue({ ...v, cardinality: 'single', value: x[+f.index - 1] }, { ...f, index: '' }); return x.map((y) => fmtValue({ ...v, cardinality: 'single', value: y }, f)).join(d); }
  if (typeof x !== 'number') return String(x);
  if (f.base && +f.base !== 10 && Number.isInteger(x)) return x.toString(+f.base);
  const m = /^%(-?\d*)(?:\.(\d+))?([dfeEgGxis])$/.exec(f.format || '');
  if (m) { const p = m[2] != null ? +m[2] : 6; switch (m[3]) { case 'd': case 'i': return String(Math.trunc(x)); case 'f': return x.toFixed(p); case 'e': case 'E': { const s = x.toExponential(p); return f.power ? s.replace(/e([+-]?)(\d+)/, (_, sg, ex) => ` × 10${sup((sg === '-' ? '-' : '') + ex)}`) : s; } case 'x': return Math.trunc(x).toString(16); default: return String(x); } }
  return v.baseType === 'float' ? String(Math.round(x * 1e6) / 1e6) : String(x);
}
const sup = (s) => s.replace(/./g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(c)] ?? (c === '-' ? '⁻' : c));
