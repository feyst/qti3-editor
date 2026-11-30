// ===== Step 6, variant D: the item model with template variables, QTI in and out, draws =====
// Variables are kept as the editor shows them: a name and a formula (the same formula language as the scoring
// workbook of step 4, fn.js), plus conditions on the values (qti-template-constraint), "shown only when" switches
// (identifier variables set in a qti-template-condition), correct answers and defaults as formulas. From that the
// editor writes one fixed form of qti-template-processing; on opening it writes that form again for what it read and
// compares: only an exact match is "standard", everything else is kept as the author's own rules and never rewritten.
// Every value shown (draws, Show as, Try it) comes from template processing of packages/qti-model with a seed.
const QTI_NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const RPT = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const kids = (el) => [...el.children];
const qkids = (el) => kids(el).filter((c) => c.namespaceURI === QTI_NS);
const local = (el) => el.localName.replace(/^qti-/, '');
const attrsOf = (el) => { const a = {}; for (const at of el.attributes) if (!at.name.startsWith('xmlns') && !at.name.startsWith('xsi:')) a[at.name] = at.value; return a; };
const attrStr = (a) => Object.entries(a).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
const fmtN = (x) => (Number.isInteger(+x) ? String(+x) : String(+(+x).toFixed(6)));
const clone = (o) => JSON.parse(JSON.stringify(o));
const normXml = (s) => s.replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim();

// --- expressions (node shape of the scoring workbook: {q, a, k, text}) -----------------------------------------
function readExpr(el) { const n = { q: local(el), a: attrsOf(el), k: [] }; if (n.q === 'base-value') n.text = el.textContent; else n.k = qkids(el).map(readExpr); return n; }
function exprXml(n, ind = '') {
  const tag = 'qti-' + n.q;
  if (n.q === 'base-value') return `${ind}<${tag}${attrStr(n.a)}>${esc(n.text ?? '')}</${tag}>`;
  if (!n.k.length) return `${ind}<${tag}${attrStr(n.a)}/>`;
  return `${ind}<${tag}${attrStr(n.a)}>\n${n.k.map((c) => exprXml(c, ind + '  ')).join('\n')}\n${ind}</${tag}>`;
}
const strip = (k) => ({ q: k.q, a: { ...k.a }, k: k.k.map(strip), ...(k.text !== undefined ? { text: k.text } : {}) });
const V = (id) => ({ q: 'variable', a: { identifier: id }, k: [] });
const BV = (bt, text) => ({ q: 'base-value', a: { 'base-type': bt }, k: [], text: String(text) });
const E = (q, k, a = {}) => ({ q, a, k });
const F = (src) => strip(parseFormula(src));

// --- template rules ---------------------------------------------------------------------------------------------
// {t:'tset'|'corr'|'tdef', id, x} · {t:'cons', x} · {t:'tcond', br:[{t:'if'|'else-if'|'else', x, rules}]} · {t:'texit'}
const TAG = { tset: 'qti-set-template-value', corr: 'qti-set-correct-response', tdef: 'qti-set-default-value' };
function readTRules(parent) {
  const out = [];
  for (const el of qkids(parent)) {
    const q = local(el);
    if (q === 'set-template-value' || q === 'set-correct-response' || q === 'set-default-value') out.push({ t: { 'set-template-value': 'tset', 'set-correct-response': 'corr', 'set-default-value': 'tdef' }[q], id: el.getAttribute('identifier'), x: readExpr(qkids(el)[0]) });
    else if (q === 'template-constraint') out.push({ t: 'cons', x: readExpr(qkids(el)[0]) });
    else if (q === 'exit-template') out.push({ t: 'texit' });
    else if (q === 'template-condition') out.push({ t: 'tcond', br: qkids(el).map((b) => { const ch = qkids(b); const isElse = b.localName === 'qti-template-else'; const holder = document.createElementNS(QTI_NS, 'x'); (isElse ? ch : ch.slice(1)).forEach((r) => holder.appendChild(r.cloneNode(true))); return { t: b.localName.replace('qti-template-', ''), x: isElse ? null : readExpr(ch[0]), rules: readTRules(holder) }; }) });
  }
  return out;
}
function tRulesXml(rules, ind) {
  return rules.map((r) => {
    if (TAG[r.t]) return `${ind}<${TAG[r.t]} identifier="${esc(r.id)}">\n${exprXml(r.x, ind + '  ')}\n${ind}</${TAG[r.t]}>`;
    if (r.t === 'cons') return `${ind}<qti-template-constraint>\n${exprXml(r.x, ind + '  ')}\n${ind}</qti-template-constraint>`;
    if (r.t === 'texit') return `${ind}<qti-exit-template/>`;
    return `${ind}<qti-template-condition>\n${r.br.map((b) => { const tag = 'qti-template-' + b.t; const inner = [b.x ? exprXml(b.x, ind + '    ') : null, tRulesXml(b.rules, ind + '    ')].filter(Boolean).join('\n'); return `${ind}  <${tag}>\n${inner}\n${ind}  </${tag}>`; }).join('\n')}\n${ind}</qti-template-condition>`;
  }).join('\n');
}

// --- "shown only when": switches ------------------------------------------------------------------------------
// A switch is an identifier template variable that gets the value YES when its condition holds (SHOW-01: only an
// identifier variable can show or hide content). "Only when a is odd" reuses A_IS_EVEN with show-hide="hide".
const SWITCH_VALUE = 'YES';
function switchFor(it, cond) {
  const src = printFormula(cond);
  let s = it.switches.find((w) => printFormula(w.x) === src);
  if (!s) {
    let base = (src.replace(/MOD\(([A-Za-z_][\w]*), 2\) = 0/, '$1_IS_EVEN').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'SHOWN').toUpperCase().slice(0, 30);
    if (!/^[A-Z_]/.test(base)) base = 'SHOW_' + base;
    let id = base; let i = 2; while (allIds(it).includes(id)) id = base + '_' + i++;
    s = { id, x: cond }; it.switches.push(s);
  }
  return s;
}
const allIds = (it) => [...it.qs.map((q) => q.rid), ...it.vars.map((v) => v.id), ...it.switches.map((s) => s.id), 'SCORE', 'MAXSCORE'];

// --- reading -------------------------------------------------------------------------------------------------
function readParts(el) {
  const parts = [];
  for (const n of el.childNodes) {
    if (n.nodeType === 3) { const s = n.textContent.replace(/\s+/g, ' '); if (s) parts.push({ s }); }
    else if (n.nodeType === 1 && n.localName === 'qti-printed-variable') parts.push({ pv: attrsOf(n) });
    else if (n.nodeType === 1 && n.localName === 'qti-text-entry-interaction') parts.push({ te: n.getAttribute('response-identifier'), len: n.getAttribute('expected-length') || '' });
    else if (n.nodeType === 1) parts.push(...readParts(n));
  }
  if (parts[0] && parts[0].s) parts[0].s = parts[0].s.trimStart();
  return parts;
}
function readItem(xml, file) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('XML does not parse: ' + file);
  const root = doc.documentElement;
  const it = { file, id: root.getAttribute('identifier'), title: root.getAttribute('title') || '', lang: root.getAttribute('xml:lang') || 'en', qs: [], body: [], vars: [], cons: [], switches: [], keys: {}, defs: {}, tmode: 'std', trules: [], rpmode: 'template', outs: [] };
  const decl = new Map(qkids(root).filter((c) => c.localName === 'qti-response-declaration').map((d) => [d.getAttribute('identifier'), d]));
  for (const d of qkids(root).filter((c) => c.localName === 'qti-outcome-declaration')) { const dv = qkids(d).find((c) => c.localName === 'qti-default-value'); it.outs.push({ a: attrsOf(d), def: dv ? qkids(dv).map((v) => v.textContent) : null }); }
  const tdecls = qkids(root).filter((c) => c.localName === 'qti-template-declaration').map((d) => { const dv = qkids(d).find((c) => c.localName === 'qti-default-value'); return { a: attrsOf(d), def: dv ? qkids(dv).map((v) => v.textContent).join(' ') : '' }; });
  const addQ = (el, extra) => { const rid = el.getAttribute('response-identifier'); const d = decl.get(rid); const corr = d && qkids(d).find((c) => c.localName === 'qti-correct-response'); const q = { rid, card: d.getAttribute('cardinality'), bt: d.getAttribute('base-type'), correct: corr ? qkids(corr).map((v) => v.textContent) : [], ...extra }; it.qs.push(q); return q; };
  const body = qkids(root).find((c) => c.localName === 'qti-item-body');
  for (const el of body ? kids(body) : []) {
    const n = el.localName;
    if (n === 'qti-choice-interaction') {
      const q = addQ(el, { kind: 'choice', max: +(el.getAttribute('max-choices') ?? 1), prompt: readParts(qkids(el).find((c) => c.localName === 'qti-prompt') || document.createElement('x')), opts: [] });
      for (const c of qkids(el).filter((c) => c.localName === 'qti-simple-choice')) q.opts.push({ id: c.getAttribute('identifier'), parts: readParts(c), tid: c.getAttribute('template-identifier') || '', sh: c.getAttribute('show-hide') || 'show' });
      it.body.push({ t: 'q', rid: q.rid });
    } else if (n === 'qti-template-block') {
      it.body.push({ t: 'tb', tid: el.getAttribute('template-identifier'), v: el.getAttribute('identifier'), sh: el.getAttribute('show-hide') || 'show', parts: readParts(el) });
    } else {
      const parts = readParts(el);
      for (const p of parts) if (p.te) addQ(el.getElementsByTagNameNS(QTI_NS, 'qti-text-entry-interaction')[0], { kind: 'text', len: p.len });
      it.body.push({ t: 'p', tag: n, parts });
    }
  }
  const tp = qkids(root).find((c) => c.localName === 'qti-template-processing');
  const rules = tp ? readTRules(tp) : [];
  // the editor's view: variables (top-level set-template-value of a declared variable), conditions, switches, keys
  const isSwitch = (r) => r.t === 'tcond' && r.br.length === 1 && r.br[0].rules.length === 1 && r.br[0].rules[0].t === 'tset' && r.br[0].rules[0].x.q === 'base-value' && r.br[0].rules[0].x.text === SWITCH_VALUE;
  for (const d of tdecls) {
    const set = rules.find((r) => r.t === 'tset' && r.id === d.a.identifier);
    const sw = rules.find((r) => isSwitch(r) && r.br[0].rules[0].id === d.a.identifier);
    if (sw && d.a['base-type'] === 'identifier') it.switches.push({ id: d.a.identifier, x: sw.br[0].x });
    else it.vars.push({ id: d.a.identifier, bt: d.a['base-type'] || '', card: d.a.cardinality, x: set ? set.x : null, math: d.a['math-variable'] === 'true', param: d.a['param-variable'] === 'true', def: d.def });
  }
  for (const r of rules) {
    if (r.t === 'cons') it.cons.push({ x: r.x });
    if (r.t === 'corr') it.keys[r.id] = r.x;
    if (r.t === 'tdef') it.defs[r.id] = r.x;
  }
  if (tp && normXml(tRulesXml(tRulesOf(it), '')) !== normXml(tRulesXml(rules, ''))) { it.tmode = 'custom'; it.trules = rules; }
  const rp = qkids(root).find((c) => c.localName === 'qti-response-processing');
  it.rpmode = rp && rp.getAttribute('template') ? 'template' : rp ? 'kept' : 'none';
  if (it.rpmode === 'kept') it.rpXml = new XMLSerializer().serializeToString(rp).replace(/ xmlns="[^"]+"/, '');
  return it;
}

// --- the standard form of template processing ---------------------------------------------------------------------
// Order: variables (in the order of the Variables sheet), conditions on the values, switches, correct answers, defaults.
function tRulesOf(it) {
  if (it.tmode === 'custom') return it.trules;
  const r = [];
  for (const v of it.vars) if (v.x) r.push({ t: 'tset', id: v.id, x: v.x });
  for (const c of it.cons) r.push({ t: 'cons', x: c.x });
  for (const s of it.switches) r.push({ t: 'tcond', br: [{ t: 'if', x: s.x, rules: [{ t: 'tset', id: s.id, x: BV('identifier', SWITCH_VALUE) }] }] });
  for (const [id, x] of Object.entries(it.keys)) r.push({ t: 'corr', id, x });
  for (const [id, x] of Object.entries(it.defs)) r.push({ t: 'tdef', id, x });
  return r;
}

// --- writing -------------------------------------------------------------------------------------------------
function partsXml(it, parts) {
  return parts.map((p) => (p.s !== undefined ? esc(p.s) : p.pv ? `<qti-printed-variable${attrStr(p.pv)}/>` : `<qti-text-entry-interaction response-identifier="${esc(p.te)}"${p.len ? ` expected-length="${esc(p.len)}"` : ''}/>`)).join('');
}
function writeItem(it) {
  const L = ['<?xml version="1.0" encoding="UTF-8"?>'];
  L.push(`<qti-assessment-item xmlns="${QTI_NS}"\n    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"\n    xsi:schemaLocation="${QTI_NS} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd"\n    identifier="${esc(it.id)}" title="${esc(it.title)}"\n    adaptive="false" time-dependent="false" xml:lang="${esc(it.lang)}">`);
  for (const q of it.qs) {
    const corr = q.correct.length && !it.keys[q.rid] ? `\n    <qti-correct-response>\n${q.correct.map((v) => `      <qti-value>${esc(v)}</qti-value>`).join('\n')}\n    </qti-correct-response>\n  ` : '';
    L.push(`  <qti-response-declaration identifier="${esc(q.rid)}" cardinality="${q.card}" base-type="${q.bt}"${corr ? `>${corr}</qti-response-declaration>` : '/>'}`);
  }
  for (const o of it.outs) L.push(o.def ? `  <qti-outcome-declaration${attrStr(o.a)}>\n    <qti-default-value>\n${o.def.map((v) => `      <qti-value>${esc(v)}</qti-value>`).join('\n')}\n    </qti-default-value>\n  </qti-outcome-declaration>` : `  <qti-outcome-declaration${attrStr(o.a)}/>`);
  for (const v of it.vars) {
    const a = { identifier: v.id, cardinality: v.card || 'single', 'base-type': v.bt || 'integer', 'param-variable': v.param ? 'true' : undefined, 'math-variable': v.math ? 'true' : undefined };
    L.push(v.def !== '' && v.def !== undefined && v.def !== null ? `  <qti-template-declaration${attrStr(a)}>\n    <qti-default-value>\n${String(v.def).split(/\s+/).filter(Boolean).map((x) => `      <qti-value>${esc(x)}</qti-value>`).join('\n')}\n    </qti-default-value>\n  </qti-template-declaration>` : `  <qti-template-declaration${attrStr(a)}/>`);
  }
  for (const s of it.switches) L.push(`  <qti-template-declaration identifier="${esc(s.id)}" cardinality="single" base-type="identifier"/>`);
  const tr = tRulesOf(it);
  if (tr.length) L.push(`  <qti-template-processing>\n${tRulesXml(tr, '    ')}\n  </qti-template-processing>`);
  L.push('  <qti-item-body>');
  for (const b of it.body) {
    if (b.t === 'p') L.push(`    <${b.tag || 'p'}>${partsXml(it, b.parts)}</${b.tag || 'p'}>`);
    else if (b.t === 'tb') L.push(`    <qti-template-block template-identifier="${esc(b.tid)}" identifier="${esc(b.v)}"${b.sh === 'hide' ? ' show-hide="hide"' : ''}>\n      <p>${partsXml(it, b.parts)}</p>\n    </qti-template-block>`);
    else {
      const q = it.qs.find((x) => x.rid === b.rid);
      L.push(`    <qti-choice-interaction response-identifier="${esc(q.rid)}" max-choices="${q.max}">`);
      if (q.prompt.length) L.push(`      <qti-prompt>${partsXml(it, q.prompt)}</qti-prompt>`);
      for (const o of q.opts) L.push(`      <qti-simple-choice identifier="${esc(o.id)}"${o.tid ? ` template-identifier="${esc(o.tid)}" show-hide="${o.sh}"` : ''}>${partsXml(it, o.parts)}</qti-simple-choice>`);
      L.push('    </qti-choice-interaction>');
    }
  }
  L.push('  </qti-item-body>');
  if (it.rpmode === 'template') L.push(`  <qti-response-processing template="${RPT}"/>`);
  else if (it.rpmode === 'kept') L.push('  ' + it.rpXml);
  L.push('</qti-assessment-item>');
  return L.join('\n') + '\n';
}

// --- plain language ---------------------------------------------------------------------------------------------
const qNum = (it, rid) => it.qs.findIndex((q) => q.rid === rid) + 1;
const qName = (it, rid) => (it.qs.length > 1 ? `question ${qNum(it, rid)}` : 'the question');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** The kinds a variable can be made of in the dialog; each one is only a starting formula. */
const KINDS = [
  { k: 'int', label: 'A whole number from', make: (o) => `RANDBETWEEN(min: ${o.lo}, max: ${o.hi}${+o.step > 1 ? `, step: ${o.step}` : ''})` },
  { k: 'dec', label: 'A number from', make: (o) => `ROUNDTO(RAND(min: ${o.lo}, max: ${o.hi}), rounding-mode: decimalPlaces, figures: ${o.dec})` },
  { k: 'pick', label: 'One of these words', make: (o) => `PICK(LIST(${o.words.split(',').map((w) => '"' + w.trim().replace(/"/g, '""') + '"').filter((w) => w !== '""').join(', ')}))` },
  { k: 'calc', label: 'Worked out from other values', make: (o) => o.f },
];
function kindOf(v) {
  const x = v.x; if (!x) return 'none';
  if (x.q === 'random-integer') return 'int';
  if (x.q === 'round-to' && x.k[0] && x.k[0].q === 'random-float') return 'dec';
  if (x.q === 'random' && x.k[0] && x.k[0].q === 'multiple') return 'pick';
  return 'calc';
}
function varSays(it, v) {
  const x = v.x; if (!x) return 'gets its value elsewhere (its default)';
  const k = kindOf(v);
  if (k === 'int') return `a whole number from ${x.a.min ?? 0} to ${x.a.max}${x.a.step && x.a.step !== '1' ? ` in steps of ${x.a.step}` : ''}`;
  if (k === 'dec') return `a number from ${x.k[0].a.min ?? 0} to ${x.k[0].a.max}, rounded to ${x.a.figures} decimal${x.a.figures === '1' ? '' : 's'}`;
  if (k === 'pick') return `one of ${x.k[0].k.map((w) => '“' + w.text + '”').join(', ')}`;
  return sayExpr(x, sayEnv(it));
}
const sayEnv = (it) => ({ label: (id) => (it.qs.some((q) => q.rid === id) ? cap(qName(it, id)) : id), optLabel: (v) => v });
/** Type of a formula in this item (fn.js checkExpr), with the declarations as environment. */
function envOf(it) {
  const m = new Map();
  for (const q of it.qs) m.set(q.rid, { kind: 'response', b: q.bt, c: q.card });
  for (const v of it.vars) m.set(v.id, { kind: 'template', b: v.bt || 'any', c: v.card || 'single' });
  for (const s of it.switches) m.set(s.id, { kind: 'template', b: 'identifier', c: 'single' });
  for (const o of it.outs) m.set(o.a.identifier, { kind: 'outcome', b: o.a['base-type'], c: o.a.cardinality });
  return { decl: (id) => m.get(id) };
}
function typeOf(it, x) { const errs = []; const t = checkExpr(x, envOf(it), errs); return { t, errs: errs.filter((e) => e.sev !== 'warning') }; }

// --- draws: template processing with a seed (the real engine) ----------------------------------------------------
const memo = new Map();
function draw(it, seed, xml = writeItem(it)) {
  const key = xml + '\u0000' + seed;
  if (memo.has(key)) return memo.get(key);
  const root = QtiRp.parseXml(xml).root;
  const r = QtiRp.runTemplateProcessing(root, { random: QtiRp.seededRandom(seed) });
  // does a right answer score? response processing with the correct responses of this draw
  const right = {}; for (const q of it.qs) right[q.rid] = r.correctResponses[q.rid] ?? null;
  for (const q of it.qs) if (right[q.rid] === null && q.correct.length) right[q.rid] = q.card === 'single' ? QtiRp.single(q.bt, q.bt === 'integer' || q.bt === 'float' ? +q.correct[0] : q.correct[0]) : QtiRp.container(q.card, q.bt, q.correct);
  const rp = QtiRp.runResponseProcessing(root, { responses: right, templateValues: r.templateValues, correctResponses: r.correctResponses, defaults: r.defaults });
  const res = { seed, values: r.templateValues, correct: r.correctResponses, defaults: r.defaults, tries: r.attempts, failed: r.constraintsFailed, rightScore: rp.outcomes.SCORE };
  if (memo.size > 600) memo.clear();
  memo.set(key, res); return res;
}
const fmtVal = (v) => (v === null || v === undefined ? 'NULL' : v.cardinality === 'single' ? QtiRp.formatScalar(v.baseType, v.value) : v.cardinality === 'record' ? '{record}' : '[' + v.value.map((x) => QtiRp.formatScalar(v.baseType, x)).join(', ') + ']');
const hasVal = (v, id) => !!v && (v.cardinality === 'single' ? String(v.value) === id : Array.isArray(v.value) && v.value.map(String).includes(id));
/** Is content with template-identifier/identifier/show-hide visible in this draw (info§5.145, §5.132.3)? */
const shownIn = (d, tid, v, sh) => { const hit = hasVal(d.values[tid], v); return sh === 'hide' ? !hit : hit; };

// --- printed variables: how a player shows a value (display only, info§7.30) --------------------------------------
function printValue(pv, d) {
  const v = d ? d.values[pv.identifier] : undefined;
  if (v === undefined) return null;
  if (v === null) return '';
  const one = (bt, x) => {
    if ((bt === 'integer' || bt === 'float') && typeof x === 'number') {
      let s;
      const m = pv.format && /^%([+\- 0#]*)(\d*)(?:\.(\d+))?([dieEfgGxXo])$/.exec(pv.format);
      if (m) { const p = m[3] !== undefined ? +m[3] : undefined; const c = m[4]; s = c === 'f' ? x.toFixed(p ?? 6) : c === 'e' || c === 'E' ? x.toExponential(p ?? 6) : c === 'g' || c === 'G' ? String(+x.toPrecision(p || 6)) : c === 'x' || c === 'X' || c === 'o' ? Math.trunc(x).toString(c === 'o' ? 8 : 16) : String(Math.trunc(x)); if (c === 'E' || c === 'X' || c === 'G') s = s.toUpperCase(); if (m[1].includes('+') && x >= 0) s = '+' + s; }
      else if (pv.base && bt === 'integer') s = x.toString(+pv.base);
      else s = QtiRp.formatScalar(bt, x);
      if (pv['power-form'] === 'true' && /e/i.test(s)) { const [mm, ee] = s.split(/e/i); s = `${mm} × 10^${+ee}`; }
      return s;
    }
    return QtiRp.formatScalar(bt, x);
  };
  if (v.cardinality === 'single') return one(v.baseType, v.value);
  if (v.cardinality === 'record') { const f = pv.field && v.value[pv.field]; return f ? one(f.baseType, f.value) : ''; }
  if (pv.index) { const iv = /^-?\d+$/.test(pv.index) ? +pv.index : d.values[pv.index] && d.values[pv.index].value; const x = v.value[+iv - 1]; return x === undefined ? '' : one(v.baseType, x); }
  return v.value.map((x) => one(v.baseType, x)).join(pv.delimiter ?? ';');
}

if (typeof module !== 'undefined') module.exports = {};
