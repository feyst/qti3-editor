// ---------- model: item, standard rules (ADR 0029), typing, sentences, trace evaluator, XML ----------
let NID = 0;
const nid = () => 'n' + (++NID);
const clone = (x) => JSON.parse(JSON.stringify(x));
const escX = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (n) => { if (n == null || Number.isNaN(n)) return '—'; const r = Math.round(n * 1000) / 1000; return String(r); };

function initItem() {
  return {
    title: 'Leaves and light', ident: 'leaves-and-light',
    qs: [
      { rid: 'RESPONSE_1', n: 1, type: 'choice', prompt: 'Which two gases does a leaf take in or give off in the light?', choices: [['A', 'Nitrogen'], ['B', 'Carbon dioxide'], ['C', 'Oxygen'], ['D', 'Helium']], correct: ['B', 'C'], max: 2, bt: 'identifier', card: 'multiple', sc: { mode: 'match', pts: 1, map: null, tol: null } },
      { rid: 'RESPONSE_2', n: 2, type: 'text', prompt: 'At what temperature (°C) did the plant in the experiment grow best?', bt: 'float', card: 'single', correct: '21.5', sc: { mode: 'match', pts: 1, map: null, tol: null } },
    ],
    outs: [
      { id: 'SCORE', bt: 'float', card: 'single', def: '0', views: [], interp: '', longi: '', nmin: '', nmax: 'auto', mastery: '', ext: '', vref: '', table: null, fixed: 1 },
      { id: 'MAXSCORE', bt: 'float', card: 'single', def: 'auto', views: [], interp: '', longi: '', nmin: '', nmax: '', mastery: '', ext: '', vref: '', table: null, fixed: 1 },
    ],
    tmpl: [], ctx: [],
  };
}
const Q = (rid) => S.item.qs.find((q) => q.rid === rid);
const OUT = (id) => S.item.outs.find((o) => o.id === id);
const BUILTIN = { numAttempts: { bt: 'integer', card: 'single' }, duration: { bt: 'duration', card: 'single' }, completionStatus: { bt: 'identifier', card: 'single' } };
function declOf(id) { const q = Q(id); if (q) return { bt: q.bt, card: q.card, kind: 'response' }; const o = OUT(id); if (o) return { bt: o.bt, card: o.card, kind: 'outcome' }; if (BUILTIN[id]) return { ...BUILTIN[id], kind: 'builtin' }; return null; }
const BT2K = { identifier: 'id', boolean: 'bool', integer: 'int', float: 'float', string: 'str', point: 'point', pair: 'pair', directedPair: 'dpair', duration: 'dur', file: 'file', uri: 'uri' };
const vname = (id) => { const q = Q(id); return q ? `Question ${q.n}` : id; };

// ---- expression constructors ----
const E = {
  slot: () => ({ id: nid(), op: 'slot' }),
  v: (id) => ({ id: nid(), op: 'qti-variable', at: { identifier: id } }),
  cor: (id) => ({ id: nid(), op: 'qti-correct', at: { identifier: id } }),
  map: (id) => ({ id: nid(), op: 'qti-map-response', at: { identifier: id } }),
  num: (v, bt = 'float') => ({ id: nid(), op: 'qti-base-value', at: { 'base-type': bt }, v: String(v) }),
  op: (q, args, at = {}) => ({ id: nid(), op: q, a: args, at }),
};
const R = {
  set: (out, e) => ({ id: nid(), k: 'set', out, e }),
  look: (out, e) => ({ id: nid(), k: 'lookup', out, e }),
  cond: (test, body, els) => ({ id: nid(), k: 'cond', br: [{ id: nid(), test, body }], els: els ? { id: nid(), body: els } : null }),
};
function newExpr(q) {
  const c = CATBY[q]; const at = {};
  (c.attrs || []).forEach((a) => { if (a.def != null && a.req) at[a.n] = a.def; if (a.req && a.en && a.def == null) at[a.n] = a.en[0]; });
  const n = c.args ? c.args.length : c.ops ? Math.max(c.ops.min, c.ops.min === 0 ? 0 : 2) : 0;
  const nn = c.ops && c.ops.max === 1 ? 1 : n;
  return { id: nid(), op: q, a: Array.from({ length: nn }, E.slot), at };
}
// Quick values offered first in the picker (they are ordinary expressions).
function quickValues() {
  const out = [];
  S.item.qs.forEach((q) => {
    out.push({ label: `Question ${q.n} is correct`, make: () => E.op('qti-match', [E.v(q.rid), E.cor(q.rid)]), q: 'qti-match' });
    if (q.sc.mode === 'tol') out.push({ label: `Question ${q.n} is correct within ± ${q.sc.tol.v}`, make: () => tolEq(q), q: 'qti-equal' });
    out.push({ label: `Question ${q.n} is answered`, make: () => E.op('qti-not', [E.op('qti-is-null', [E.v(q.rid)])]), q: 'qti-not' });
    out.push({ label: `the answer to Question ${q.n}`, make: () => E.v(q.rid), q: 'qti-variable' });
    out.push({ label: `the correct answer to Question ${q.n}`, make: () => E.cor(q.rid), q: 'qti-correct' });
    if (q.sc.mode === 'map') out.push({ label: `the points for Question ${q.n}`, make: () => E.map(q.rid), q: 'qti-map-response' });
  });
  S.item.outs.forEach((o) => out.push({ label: o.id, make: () => E.v(o.id), q: 'qti-variable', sub: 'result' }));
  Object.keys(BUILTIN).forEach((b) => out.push({ label: b, make: () => E.v(b), q: 'qti-variable', sub: 'built in' }));
  return out;
}
const tolEq = (q) => E.op('qti-equal', [E.cor(q.rid), E.v(q.rid)], { 'tolerance-mode': q.sc.tol.mode, tolerance: String(q.sc.tol.v), ...(q.sc.tol.lo === false ? { 'include-lower-bound': 'false' } : {}), ...(q.sc.tol.hi === false ? { 'include-upper-bound': 'false' } : {}) });

// ---- the standard form (ADR 0029 + proposals: points n, margin) ----
function standardRules() {
  const rs = [R.set('SCORE', E.num(0))];
  S.item.qs.forEach((q) => {
    const add = (e) => R.set('SCORE', E.op('qti-sum', [E.v('SCORE'), e]));
    if (q.sc.mode === 'map') rs.push(R.cond(E.op('qti-not', [E.op('qti-is-null', [E.v(q.rid)])]), [add(E.map(q.rid))]));
    else if (q.sc.mode === 'match') rs.push(R.cond(E.op('qti-match', [E.v(q.rid), E.cor(q.rid)]), [add(E.num(q.sc.pts))]));
    else if (q.sc.mode === 'tol') rs.push(R.cond(tolEq(q), [add(E.num(q.sc.pts))]));
  });
  return rs;
}
const strip = (x) => JSON.stringify(x, (k, v) => (k === 'id' ? undefined : v));
const isStandardEquivalent = () => strip(S.rules) === strip(standardRules());
// In the standard layer the rules are generated; keep one copy with stable ids while nothing changes.
function activeRules() { if (S.mode !== 'standard') return S.rules; const fresh = standardRules(); if (!S.stdCache || strip(S.stdCache) !== strip(fresh)) S.stdCache = fresh; return S.stdCache; }

function qMax(q) {
  if (q.sc.mode === 'match' || q.sc.mode === 'tol') return q.sc.pts;
  if (q.sc.mode === 'map') {
    const m = q.sc.map; if (m.upper !== '' && m.upper != null) return +m.upper;
    const vals = q.choices ? q.choices.map((c) => +(m.entries[c[0]] ?? 0)) : Object.values(m.entries).map(Number);
    if (+m.def > 0) return Infinity;
    if (q.card === 'single') return Math.max(0, +m.def, ...vals);
    return vals.filter((v) => v > 0).sort((a, b) => b - a).slice(0, q.max || vals.length).reduce((s, v) => s + v, 0);
  }
  return 0;
}
function maxScore() { if (S.mode !== 'standard') return OUT('MAXSCORE').manual ?? null; const t = S.item.qs.reduce((s, q) => s + qMax(q), 0); return Number.isFinite(t) ? t : null; }

// ---- typing ----
function typeOf(e) {
  if (!e || e.op === 'slot') return null;
  const c = CATBY[e.op];
  if (e.op === 'qti-variable' || e.op === 'qti-default' || e.op === 'qti-correct') { const d = declOf(e.at.identifier); return d ? { k: BT2K[d.bt], c: d.card === 'single' ? 's' : 'c' } : { k: 'any', c: 'a' }; }
  if (e.op === 'qti-base-value') return { k: BT2K[e.at['base-type']] || 'any', c: 's' };
  if (c.res === 'numx') { const ts = (e.a || []).map(typeOf); if (ts.some((t) => t && t.k === 'float')) return { k: 'float', c: 's' }; if (ts.length && ts.every((t) => t && t.k === 'int')) return { k: 'int', c: 's' }; return { k: 'num', c: 's' }; }
  if (c.res === 'set' || c.res === 'list') { const t = typeOf((e.a || [])[0]); return { k: t ? t.k : 'any', c: 'c' }; }
  if (c.res === 'arg2') return typeOf((e.a || [])[1]) || { k: 'any', c: 'c' };
  if (c.res === 'arg1s') { const t = typeOf((e.a || [])[0]); return { k: t ? t.k : 'any', c: 's' }; }
  return { k: c.res === 'decl' || c.res === 'const' ? 'any' : c.res, c: 's' };
}
function wantOf(parentOp, i, siblings) {
  const c = CATBY[parentOp]; if (!c) return { k: 'any', c: 'a' };
  let w = c.args ? c.args[i] : c.ops;
  if (!w) return { k: 'any', c: 'a' };
  if (w.k === 'same') { const t = typeOf(siblings[0]); return t ? { k: t.k, c: t.c } : { k: 'any', c: 'a' }; }
  return w;
}
function fits(want, got) {
  if (!got) return true;
  const kOk = want.k === 'any' || got.k === 'any' || want.k === got.k || (want.k === 'num' && ['int', 'float', 'num'].includes(got.k)) || (want.k === 'float' && got.k === 'num') || (want.k === 'int' && got.k === 'num');
  const cOk = want.c === 'a' || got.c === 'a' || want.c === got.c;
  return kOk && cOk;
}
const kindText = (t) => t ? (t.c === 'c' ? `a list of ${KINDNAME[t.k] || t.k}s` : KINDNAME[t.k] || t.k) : 'something';
const outWant = (out) => { const d = declOf(out); return d ? { k: BT2K[d.bt], c: d.card === 'single' ? 's' : 'c' } : { k: 'any', c: 'a' }; };

// ---- walking the tree: rows with their expected type ----
function walk(rules, fn, ctx = { level: 0, parent: null, list: rules }) {
  rules.forEach((r, i) => {
    fn({ node: r, kind: 'rule', level: ctx.level, list: rules, index: i, parent: ctx.parent });
    const L = ctx.level + 1;
    if (r.k === 'set' || r.k === 'lookup') walkE(r.e, r.k === 'set' ? outWant(r.out) : { k: 'num', c: 's' }, L, fn, { rule: r, field: 'e' });
    if (r.k === 'cond') {
      r.br.forEach((b, bi) => { fn({ node: b, kind: 'branch', level: L, rule: r, bi, parent: r }); walkE(b.test, { k: 'bool', c: 's' }, L + 1, fn, { branch: b, field: 'test' }); walk(b.body, fn, { level: L + 1, parent: b, list: b.body }); });
      if (r.els) { fn({ node: r.els, kind: 'else', level: L, rule: r, parent: r }); walk(r.els.body, fn, { level: L + 1, parent: r.els, list: r.els.body }); }
    }
    if (r.k === 'frag') walk(r.body, fn, { level: L, parent: r, list: r.body });
  });
}
function walkE(e, want, level, fn, holder) {
  fn({ node: e, kind: e.op === 'slot' ? 'slot' : 'expr', level, want, holder });
  (e.a || []).forEach((x, i) => walkE(x, wantOf(e.op, i, e.a), level + 1, fn, { expr: e, index: i }));
}
function findPath(id, rules = S.rules) { let hit = null; walk(rules, (r) => { if (r.node.id === id) hit = r; }); return hit; }
function problemsOfRules(rules) {
  const out = [];
  walk(rules, (r) => {
    if (r.kind === 'slot') out.push({ sev: 'e', rule: 'RP-03 / EXPR-01', id: r.node.id, text: `Empty place: choose ${kindText(r.want)}.` });
    if (r.kind === 'expr') {
      const t = typeOf(r.node); if (!fits(r.want, t)) out.push({ sev: 'e', rule: r.want.k === 'float' && t.k === 'int' ? 'RP-02' : 'EXPR-01', id: r.node.id, text: `“${plainSay(r.node)}” gives ${kindText(t)}; this place needs ${kindText(r.want)}.` });
      const c = CATBY[r.node.op];
      (c.attrs || []).forEach((a) => { if (a.req && (r.node.at[a.n] == null || r.node.at[a.n] === '')) out.push({ sev: 'e', rule: 'EXPR-01', id: r.node.id, text: `“${c.name}” needs ${a.n}.` }); });
      if (r.node.op === 'qti-equal' && r.node.at['tolerance-mode'] && r.node.at['tolerance-mode'] !== 'exact' && !r.node.at.tolerance) out.push({ sev: 'e', rule: 'EXPR-01', id: r.node.id, text: 'A margin needs a tolerance.' });
      if (c.test) out.push({ sev: 'e', rule: 'EXPR-02', id: r.node.id, text: `“${c.name}” only works in test scoring (step 8).` });
      if (r.node.op === 'qti-match' && r.node.a && r.node.a.some((x) => (typeOf(x) || {}).k === 'float')) out.push({ sev: 'w', rule: 'EXPR-03', id: r.node.id, text: 'Comparing decimal numbers exactly rarely works; use “equals (with a margin)”.' });
    }
    if (r.kind === 'rule' && (r.node.k === 'set' || r.node.k === 'lookup') && !r.node.out) out.push({ sev: 'e', rule: 'RP-02', id: r.node.id, text: 'Choose which result to set.' });
    if (r.kind === 'rule' && r.node.k === 'lookup' && r.node.out && !(OUT(r.node.out) || {}).table) out.push({ sev: 'e', rule: 'RP-02', id: r.node.id, text: `${r.node.out} has no lookup table.` });
  });
  return out;
}
const complete = (rules) => !problemsOfRules(rules).some((p) => p.sev === 'e');

// ---- sentences (what a screen reader reads, and what the row shows) ----
function plainSay(e) {
  if (!e || e.op === 'slot') return '…';
  const a = (e.a || []).map(plainSay), A = e.a || [];
  const same = (x, y) => x && y && x.at && y.at && x.at.identifier === y.at.identifier;
  switch (e.op) {
    case 'qti-variable': { const q = Q(e.at.identifier); return q ? `the answer to Question ${q.n}` : e.at.identifier; }
    case 'qti-correct': return `the correct answer to ${vname(e.at.identifier)}`;
    case 'qti-default': return `the starting value of ${vname(e.at.identifier)}`;
    case 'qti-map-response': return `the points for ${vname(e.at.identifier)}`;
    case 'qti-map-response-point': return `the points for the point on ${vname(e.at.identifier)}`;
    case 'qti-base-value': return e.at['base-type'] === 'boolean' ? (e.v === 'true' ? 'yes' : 'no') : e.at['base-type'] === 'string' ? `“${e.v}”` : e.v;
    case 'qti-null': return 'nothing';
    case 'qti-and': return A.length === 2 ? `${a[0]} and ${a[1]}` : `all of: ${a.join('; ')}`;
    case 'qti-or': return A.length === 2 ? `${a[0]} or ${a[1]}` : `at least one of: ${a.join('; ')}`;
    case 'qti-not': if (A[0] && A[0].op === 'qti-is-null' && A[0].a[0] && Q(A[0].a[0].at?.identifier)) return `Question ${Q(A[0].a[0].at.identifier).n} is answered`; return `not (${a[0]})`;
    case 'qti-is-null': return `${a[0]} is empty`;
    case 'qti-match': if (A[0] && A[1] && A[0].op === 'qti-variable' && A[1].op === 'qti-correct' && same(A[0], A[1]) && Q(A[0].at.identifier)) return `Question ${Q(A[0].at.identifier).n} is correct`; return `${a[0]} is the same as ${a[1]}`;
    case 'qti-equal': { const tol = e.at['tolerance-mode'] && e.at['tolerance-mode'] !== 'exact' ? ` within ± ${e.at.tolerance}${e.at['tolerance-mode'] === 'relative' ? ' %' : ''}` : ''; if (A[0] && A[1] && A[0].op === 'qti-correct' && A[1].op === 'qti-variable' && same(A[0], A[1]) && Q(A[0].at.identifier)) return `Question ${Q(A[0].at.identifier).n} is correct${tol}`; return `${a[0]} equals ${a[1]}${tol}`; }
    case 'qti-sum': if (A.length === 2 && A[0].op === 'qti-variable' && A[0].at.identifier === 'SCORE') return `SCORE + ${a[1]}`; return A.length === 2 ? `${a[0]} + ${a[1]}` : `the sum of ${a.join(', ')}`;
    case 'qti-subtract': return `${a[0]} − ${a[1]}`;
    case 'qti-product': return A.length === 2 ? `${a[0]} × ${a[1]}` : `the product of ${a.join(', ')}`;
    case 'qti-divide': return `${a[0]} ÷ ${a[1]}`;
    case 'qti-lt': return `${a[0]} is less than ${a[1]}`;
    case 'qti-lte': return `${a[0]} is at most ${a[1]}`;
    case 'qti-gt': return `${a[0]} is more than ${a[1]}`;
    case 'qti-gte': return `${a[0]} is at least ${a[1]}`;
    case 'qti-integer-to-float': return `${a[0]} (as a decimal number)`;
  }
  const c = CATBY[e.op]; return `${c.name} (${a.join(', ')})`;
}
function ruleSay(r) {
  if (r.k === 'set') { const e = r.e; if (e && e.op === 'qti-sum' && e.a.length === 2 && e.a[0].op === 'qti-variable' && e.a[0].at.identifier === r.out) return `Add ${plainSay(e.a[1])} to ${r.out}`; return `Set ${r.out || '…'} to ${plainSay(e)}`; }
  if (r.k === 'lookup') return `Look up ${r.out || '…'} in its table, using ${plainSay(r.e)}`;
  if (r.k === 'exit') return 'Stop scoring here';
  if (r.k === 'frag') return `Group “${r.name}”`;
  if (r.k === 'cond') return r.br.map((b, i) => `${i ? 'otherwise, if' : 'If'} ${plainSay(b.test)}: ${b.body.map(ruleSay).join('; ') || 'nothing'}`).join('; ') + (r.els ? `; otherwise: ${r.els.body.map(ruleSay).join('; ') || 'nothing'}` : '');
  return '';
}

// ---- trace evaluator (the score tester shows these per row; the final score comes from the real engine) ----
const V = (k, v, c = 's') => ({ k, c, v });
function evalRules(rules, responses) {
  const env = {}; const trace = {};
  S.item.qs.forEach((q) => { env[q.rid] = responses[q.rid] ?? null; });
  S.item.outs.forEach((o) => { const d = o.id === 'MAXSCORE' ? maxScore() : o.def; env[o.id] = d === '' || d == null || d === 'auto' ? (o.bt === 'float' || o.bt === 'integer' ? V(BT2K[o.bt], 0) : null) : V(BT2K[o.bt], +d); });
  env.numAttempts = V('int', 1);
  let stop = false;
  const run = (list) => { for (const r of list) { if (stop) { trace[r.id] = 'skip'; continue; } exec(r); } };
  const skipAll = (list) => walk(list, (x) => { trace[x.node.id] = 'skip'; });
  function exec(r) {
    if (r.k === 'set') { const v = ev(r.e); env[r.out] = v; trace[r.id] = { ran: true, v }; }
    else if (r.k === 'lookup') { const v = ev(r.e); const o = OUT(r.out); let res = null; if (o && o.table) { const x = v ? v.v : null; res = x == null ? null : null; if (x != null) { for (const en of o.table.rows) { if (en.incl === false ? x > +en.src : x >= +en.src) { res = +en.tgt; break; } } } if (res == null && o.table.def !== '') res = +o.table.def; } env[r.out] = res == null ? null : V('float', res); trace[r.id] = { ran: true, v: env[r.out] }; }
    else if (r.k === 'exit') { trace[r.id] = { ran: true }; stop = true; }
    else if (r.k === 'frag') { trace[r.id] = { ran: true }; run(r.body); }
    else if (r.k === 'cond') {
      trace[r.id] = { ran: true }; let done = false;
      r.br.forEach((b) => { if (done) { trace[b.id] = 'skip'; skipAll(b.body); trace[b.test.id] = trace[b.test.id] || 'skip'; return; } const t = ev(b.test); const yes = t && t.v === true; trace[b.id] = { ran: yes, v: t }; if (yes) { done = true; run(b.body); } else skipAll(b.body); });
      if (r.els) { if (done) { trace[r.els.id] = 'skip'; skipAll(r.els.body); } else { trace[r.els.id] = { ran: true }; run(r.els.body); } }
    }
  }
  function ev(e) { const v = ev0(e); trace[e.id] = { v }; return v; }
  function ev0(e) {
    const a = () => e.a.map(ev);
    switch (e.op) {
      case 'qti-variable': return env[e.at.identifier] ?? null;
      case 'qti-correct': { const q = Q(e.at.identifier); if (!q) return null; return q.card === 'single' ? V(BT2K[q.bt], q.bt === 'float' ? +q.correct : q.correct) : V(BT2K[q.bt], q.correct, 'c'); }
      case 'qti-base-value': { const bt = e.at['base-type']; return V(BT2K[bt], bt === 'float' || bt === 'integer' ? +e.v : bt === 'boolean' ? e.v === 'true' : e.v); }
      case 'qti-null': return null;
      case 'qti-map-response': { const q = Q(e.at.identifier); const r = env[q.rid]; if (!r || (r.c === 'c' && !r.v.length)) return null; const m = q.sc.map; if (!m) return null; const get = (x) => (m.entries[x] != null ? +m.entries[x] : +m.def); if (r.c === 's') return V('float', get(r.v)); let s = [...new Set(r.v)].reduce((t, x) => t + get(x), 0); if (m.lower !== '' && m.lower != null) s = Math.max(+m.lower, s); if (m.upper !== '' && m.upper != null) s = Math.min(+m.upper, s); return V('float', s); }
      case 'qti-and': { const xs = a(); if (xs.some((x) => x && x.v === false)) return V('bool', false); if (xs.some((x) => x == null)) return null; return V('bool', true); }
      case 'qti-or': { const xs = a(); if (xs.some((x) => x && x.v === true)) return V('bool', true); if (xs.some((x) => x == null)) return null; return V('bool', false); }
      case 'qti-not': { const [x] = a(); return x == null ? null : V('bool', !x.v); }
      case 'qti-is-null': { const [x] = a(); return V('bool', x == null || (x.c === 'c' && !x.v.length) || x.v === ''); }
      case 'qti-match': { const [x, y] = a(); if (x == null || y == null) return null; if (x.c === 'c') { const p = [...new Set(x.v)].sort().join('|'), q2 = [...new Set(y.v)].sort().join('|'); return V('bool', p === q2); } return V('bool', x.v === y.v); }
      case 'qti-equal': { const [x, y] = a(); if (x == null || y == null) return null; const m = e.at['tolerance-mode'] || 'exact'; if (m === 'exact') return V('bool', x.v === y.v); const t = String(e.at.tolerance || '0').trim().split(/[\s,]+/).map(Number); const t0 = t[0], t1 = t[1] ?? t[0]; const lo = m === 'absolute' ? x.v - t0 : x.v * (1 - t0 / 100), hi = m === 'absolute' ? x.v + t1 : x.v * (1 + t1 / 100); const L = Math.min(lo, hi), H = Math.max(lo, hi); const incL = e.at['include-lower-bound'] !== 'false', incH = e.at['include-upper-bound'] !== 'false'; return V('bool', (incL ? y.v >= L : y.v > L) && (incH ? y.v <= H : y.v < H)); }
      case 'qti-lt': case 'qti-lte': case 'qti-gt': case 'qti-gte': { const [x, y] = a(); if (x == null || y == null) return null; const f = { 'qti-lt': x.v < y.v, 'qti-lte': x.v <= y.v, 'qti-gt': x.v > y.v, 'qti-gte': x.v >= y.v }[e.op]; return V('bool', f); }
      case 'qti-sum': case 'qti-product': case 'qti-min': case 'qti-max': { const xs = a(); if (xs.some((x) => x == null)) return null; const nums = xs.flatMap((x) => (x.c === 'c' ? x.v : [x.v])); const k = xs.every((x) => x.k === 'int') ? 'int' : 'float'; const r = e.op === 'qti-sum' ? nums.reduce((s, v) => s + v, 0) : e.op === 'qti-product' ? nums.reduce((s, v) => s * v, 1) : e.op === 'qti-min' ? Math.min(...nums) : Math.max(...nums); return V(k, r); }
      case 'qti-subtract': { const [x, y] = a(); if (x == null || y == null) return null; return V(x.k === 'int' && y.k === 'int' ? 'int' : 'float', x.v - y.v); }
      case 'qti-divide': { const [x, y] = a(); if (x == null || y == null || y.v === 0) return null; return V('float', x.v / y.v); }
      case 'qti-integer-to-float': { const [x] = a(); return x == null ? null : V('float', x.v); }
      case 'qti-round': { const [x] = a(); return x == null ? null : V('int', Math.floor(x.v + 0.5)); }
      case 'qti-truncate': { const [x] = a(); return x == null ? null : V('int', Math.trunc(x.v)); }
      case 'qti-container-size': { const [x] = a(); return V('int', x == null ? 0 : x.v.length); }
      case 'qti-member': { const [x, y] = a(); if (x == null || y == null) return null; return V('bool', y.v.includes(x.v)); }
      default: (e.a || []).forEach(ev); return undefined; // not traced here; the engine still computes the final score
    }
  }
  run(rules);
  return { env, trace };
}

// ---- XML ----
function exprXML(e, ind) {
  if (e.op === 'qti-base-value') return `${ind}<qti-base-value base-type="${e.at['base-type']}">${escX(e.v)}</qti-base-value>`;
  const at = Object.entries(e.at || {}).filter(([, v]) => v !== '' && v != null).map(([k, v]) => ` ${k}="${escX(v)}"`).join('');
  if (!e.a || !e.a.length) return `${ind}<${e.op}${at}/>`;
  return `${ind}<${e.op}${at}>\n${e.a.map((x) => exprXML(x, ind + '  ')).join('\n')}\n${ind}</${e.op}>`;
}
function ruleXML(r, ind) {
  if (r.k === 'set') return `${ind}<qti-set-outcome-value identifier="${r.out}">\n${exprXML(r.e, ind + '  ')}\n${ind}</qti-set-outcome-value>`;
  if (r.k === 'lookup') return `${ind}<qti-lookup-outcome-value identifier="${r.out}">\n${exprXML(r.e, ind + '  ')}\n${ind}</qti-lookup-outcome-value>`;
  if (r.k === 'exit') return `${ind}<qti-exit-response/>`;
  if (r.k === 'frag') return `${ind}<qti-response-processing-fragment>\n${r.body.map((x) => ruleXML(x, ind + '  ')).join('\n')}\n${ind}</qti-response-processing-fragment>`;
  const br = r.br.map((b, i) => { const t = i ? 'qti-response-else-if' : 'qti-response-if'; return `${ind}  <${t}>\n${exprXML(b.test, ind + '    ')}${b.body.length ? '\n' + b.body.map((x) => ruleXML(x, ind + '    ')).join('\n') : ''}\n${ind}  </${t}>`; }).join('\n');
  const el = r.els ? `\n${ind}  <qti-response-else>${r.els.body.length ? '\n' + r.els.body.map((x) => ruleXML(x, ind + '    ')).join('\n') + `\n${ind}  ` : ''}</qti-response-else>` : '';
  return `${ind}<qti-response-condition>\n${br}${el}\n${ind}</qti-response-condition>`;
}
function itemXML() {
  const I = '  ';
  const rules = S.mode === 'standard' ? standardRules() : complete(S.rules) ? S.rules : S.lastGood || standardRules();
  const decl = S.item.qs.map((q) => {
    let s = `${I}<qti-response-declaration identifier="${q.rid}" cardinality="${q.card}" base-type="${q.bt}">\n${I}  <qti-correct-response>${(q.card === 'single' ? [q.correct] : q.correct).map((v) => `<qti-value>${escX(v)}</qti-value>`).join('')}</qti-correct-response>`;
    if (q.sc.mode === 'map') { const m = q.sc.map; s += `\n${I}  <qti-mapping default-value="${m.def}"${m.lower !== '' ? ` lower-bound="${m.lower}"` : ''}${m.upper !== '' ? ` upper-bound="${m.upper}"` : ''}>\n${Object.entries(m.entries).map(([k, v]) => `${I}    <qti-map-entry map-key="${escX(k)}" mapped-value="${v}"${q.bt === 'string' ? ` case-sensitive="${!!m.cs}"` : ''}/>`).join('\n')}\n${I}  </qti-mapping>`; }
    return s + `\n${I}</qti-response-declaration>`;
  }).join('\n');
  const ms = maxScore();
  const outs = S.item.outs.map((o) => {
    let at = ` identifier="${o.id}" cardinality="${o.card}" base-type="${o.bt}"`;
    if (o.views.length) at += ` view="${o.views.join(' ')}"`;
    if (o.interp) at += ` interpretation="${escX(o.interp)}"`;
    if (o.longi) at += ` long-interpretation="${escX(o.longi)}"`;
    if (o.nmin !== '') at += ` normal-minimum="${o.nmin}"`;
    const nmax = o.nmax === 'auto' ? (ms != null ? fmt(ms) : '') : o.nmax; if (nmax !== '') at += ` normal-maximum="${nmax}"`;
    if (o.mastery !== '') at += ` mastery-value="${o.mastery}"`;
    if (o.ext) at += ` external-scored="${o.ext}"`;
    const def = o.id === 'MAXSCORE' ? (ms != null ? fmt(ms) : '') : o.def;
    let inner = def !== '' ? `\n${I}  <qti-default-value><qti-value>${escX(def)}</qti-value></qti-default-value>` : '';
    if (o.table) inner += `\n${I}  <qti-interpolation-table${o.table.def !== '' ? ` default-value="${o.table.def}"` : ''}>\n${o.table.rows.map((r) => `${I}    <qti-interpolation-table-entry source-value="${r.src}"${r.incl === false ? ' include-boundary="false"' : ''} target-value="${r.tgt}"/>`).join('\n')}\n${I}  </qti-interpolation-table>`;
    if (o.id === 'MAXSCORE' && ms == null && S.mode !== 'standard') return null;
    return `${I}<qti-outcome-declaration${at}${inner ? `>${inner}\n${I}</qti-outcome-declaration>` : '/>'}`;
  }).filter(Boolean).join('\n');
  const q1 = S.item.qs[0], q2 = S.item.qs[1];
  const body = `${I}<qti-item-body>
${I}  <h2>${escX(S.item.title)}</h2>
${I}  <qti-choice-interaction response-identifier="${q1.rid}" max-choices="${q1.max}">
${I}    <qti-prompt>${escX(q1.prompt)}</qti-prompt>
${q1.choices.map(([id, t]) => `${I}    <qti-simple-choice identifier="${id}">${escX(t)}</qti-simple-choice>`).join('\n')}
${I}  </qti-choice-interaction>
${I}  <p>${escX(q2.prompt)} <qti-text-entry-interaction response-identifier="${q2.rid}" expected-length="6"/> °C</p>
${I}</qti-item-body>`;
  const rp = rules.length ? `\n${I}<qti-response-processing>\n${rules.map((r) => ruleXML(r, I + '  ')).join('\n')}\n${I}</qti-response-processing>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="${S.item.ident}" title="${escX(S.item.title)}" adaptive="false" time-dependent="false" xml:lang="en">
${decl}
${outs}
${body}${rp}
</qti-assessment-item>
`;
}
// ---- the real engine ----
function engineRun(responses) {
  try {
    const doc = QtiEngine.parseItem(itemXML());
    const rs = {}; S.item.qs.forEach((q) => { const r = responses[q.rid]; rs[q.rid] = r == null ? null : r.c === 'c' ? { cardinality: q.card, baseType: q.bt, value: r.v } : { cardinality: 'single', baseType: q.bt, value: r.v }; });
    const res = QtiEngine.runResponseProcessing(doc.root, { responses: rs });
    return { outcomes: res.outcomes, messages: res.messages };
  } catch (err) { return { error: String(err.message || err) }; }
}
