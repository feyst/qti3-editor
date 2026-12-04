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

// --- "shown only when" ------------------------------------------------------------------------------------------
// Everything that depends on the values hangs on ONE template variable (multiple identifier, named SHOWN). A choice
// is shown when that variable contains the identifier of the choice (info§5.132.4), a template block when it contains
// the identifier of the block (info§5.145). Per condition the editor writes: if <condition> then SHOWN := SHOWN + id
// (qti-multiple merges a container and a value and ignores NULL). SHOW-01: only an identifier variable can do this.
const SHOW_VAR = 'SHOWN';
const isSwitch = (r, id) => { const s = r.t === 'tcond' && r.br.length === 1 && r.br[0].rules.length === 1 && r.br[0].rules[0]; return !!s && s.t === 'tset' && s.id === id && s.x.q === 'multiple' && s.x.k.length === 2 && s.x.k[0].q === 'variable' && s.x.k[0].a.identifier === id && s.x.k[1].q === 'base-value'; };
const switchRule = (it, s) => ({ t: 'tcond', br: [{ t: 'if', x: s.x, rules: [{ t: 'tset', id: it.showVar, x: E('multiple', [V(it.showVar), BV('identifier', s.id)]) }] }] });
/** Own rules: a new rule goes at the end, before a closing "stop here". */
function pushRule(it, rule) { const r = it.trules; const at = r.length && r[r.length - 1].t === 'texit' ? r.length - 1 : r.length; r.splice(at, 0, rule); }
/** Own rules: what the page shows (formula per variable, conditions, correct answers) is read from the rules. */
function derive(it) {
  const rules = it.trules;
  for (const v of it.vars) { const set = rules.find((r) => r.t === 'tset' && r.id === v.id); v.x = set ? set.x : null; }
  it.cons = rules.filter((r) => r.t === 'cons').map((r) => ({ x: r.x })); it.keys = {}; it.defs = {};
  for (const r of rules) { if (r.t === 'corr') it.keys[r.id] = r.x; if (r.t === 'tdef') it.defs[r.id] = r.x; }
  it.switches = it.showVar ? rules.filter((r) => isSwitch(r, it.showVar)).map((r) => ({ id: r.br[0].rules[0].x.k[1].text, x: r.br[0].x })) : [];
}
function addVar(it, v) {
  it.vars.push(v);
  if (it.tmode === 'custom') { let at = 0; it.trules.forEach((r, i) => { if (r.t === 'tset') at = i + 1; }); it.trules.splice(at, 0, { t: 'tset', id: v.id, x: v.x }); }
}
function setKey(it, rid, x) {
  it.rpLegacy = false; it.rawKeys = false; // ADR 0029 §2d point 7: a change of the scoring brings the rounded form
  if (it.tmode !== 'custom') { if (x) it.keys[rid] = x; else delete it.keys[rid]; return; }
  const i = it.trules.findIndex((r) => r.t === 'corr' && r.id === rid);
  if (i >= 0 && x) it.trules[i].x = x; else if (i >= 0) it.trules.splice(i, 1); else if (x) pushRule(it, { t: 'corr', id: rid, x });
}
function addCons(it, x) { if (it.tmode === 'custom') pushRule(it, { t: 'cons', x }); else it.cons.push({ x }); }
function showWhen(it, target, cond) {
  if (!it.showVar) { let id = SHOW_VAR; let i = 2; while (allIds(it).includes(id)) id = SHOW_VAR + '_' + i++; it.showVar = id; }
  if (it.tmode === 'custom') { const r = it.trules.find((r) => isSwitch(r, it.showVar) && r.br[0].rules[0].x.k[1].text === target); if (r) r.br[0].x = cond; else pushRule(it, switchRule(it, { id: target, x: cond })); return it.showVar; }
  const s = it.switches.find((w) => w.id === target);
  if (s) s.x = cond; else it.switches.push({ id: target, x: cond });
  return it.showVar;
}
/** The standard form becomes the author's own rules (for a rule the standard form does not have). */
function toCustom(it) { if (it.tmode === 'custom') return; it.trules = clone(tRulesOf(it)); it.tmode = 'custom'; derive(it); }
const allIds = (it) => [...it.qs.map((q) => q.rid), ...it.vars.map((v) => v.id), ...(it.showVar ? [it.showVar] : []), ...it.outs.map((o) => o.a.identifier), 'SCORE', 'MAXSCORE'];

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
  const it = { file, id: root.getAttribute('identifier'), title: root.getAttribute('title') || '', lang: root.getAttribute('xml:lang') || 'en', qs: [], body: [], vars: [], cons: [], switches: [], showVar: null, keys: {}, defs: {}, tmode: 'std', trules: [], rpmode: 'template', outs: [] };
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
      it.body.push({ t: 'tb', tid: el.getAttribute('template-identifier'), v: el.getAttribute('identifier'), sh: el.getAttribute('show-hide') || 'show', parts: (() => { const cb = kids(el).find((c) => c.localName === 'qti-content-body') || el; return readParts(kids(cb)[0] || cb); })() });
    } else {
      const parts = readParts(el);
      for (const p of parts) if (p.te) addQ(el.getElementsByTagNameNS(QTI_NS, 'qti-text-entry-interaction')[0], { kind: 'text', len: p.len });
      it.body.push({ t: 'p', tag: n, parts });
    }
  }
  const tp = qkids(root).find((c) => c.localName === 'qti-template-processing');
  const rules = tp ? readTRules(tp) : [];
  // the editor's view: variables (top-level set-template-value of a declared variable), conditions, switches, keys
  for (const d of tdecls) {
    const set = rules.find((r) => r.t === 'tset' && r.id === d.a.identifier);
    const sws = rules.filter((r) => isSwitch(r, d.a.identifier));
    if (sws.length && !set && !it.showVar && d.a['base-type'] === 'identifier' && d.a.cardinality === 'multiple') { it.showVar = d.a.identifier; for (const r of sws) it.switches.push({ id: r.br[0].rules[0].x.k[1].text, x: r.br[0].x }); }
    else it.vars.push({ id: d.a.identifier, bt: d.a['base-type'] || '', card: d.a.cardinality, x: set ? set.x : null, math: d.a['math-variable'] === 'true', param: d.a['param-variable'] === 'true', def: d.def });
  }
  it.rawKeys = true; // until the file is known to have the rounded key
  for (const r of rules) {
    if (r.t === 'cons') it.cons.push({ x: r.x });
    if (r.t === 'corr') it.keys[r.id] = r.x;
    if (r.t === 'tdef') it.defs[r.id] = r.x;
  }
  if (tp && normXml(tRulesXml(tRulesOf(it), '')) !== normXml(tRulesXml(rules, ''))) { it.tmode = 'custom'; it.trules = rules; }
  const rp = qkids(root).find((c) => c.localName === 'qti-response-processing');
  it.rpmode = rp && rp.getAttribute('template') ? 'template' : rp ? 'kept' : 'none';
  if (it.rpmode === 'kept') it.rpXml = new XMLSerializer().serializeToString(rp).replace(/ xmlns="[^"]+"/, '');
  const fq = roundedQ(it);
  // ADR 0029 §2d point 7: match_correct on a float response stays as it is until the scoring changes
  if (fq && it.rpmode === 'template') it.rpLegacy = true;
  if (fq && it.rpmode === 'kept') { const m = /<qti-equal-rounded rounding-mode="decimalPlaces" figures="(\d+)">/.exec(it.rpXml); if (m && normXml(it.rpXml) === normXml(roundedRp(m[1]))) { it.rpmode = 'template'; fq.dec = +m[1]; } }
  if (fq && it.tmode !== 'custom') { const k = it.keys[fq.rid]; if (k && k.q === 'round-to' && k.a['rounding-mode'] === 'decimalPlaces' && /^\d+$/.test(k.a.figures || '') && k.k.length === 1 && (fq.dec === undefined || fq.dec === +k.a.figures)) { fq.dec = +k.a.figures; it.keys[fq.rid] = k.k[0]; it.rawKeys = false; } }
  if (!fq || !it.keys[fq.rid]) it.rawKeys = false;
  return it;
}

// --- the standard form of template processing ---------------------------------------------------------------------
// Order: variables (in the order of the Variables sheet), conditions on the values, switches, correct answers, defaults.
/** ADR 0029 §2d: a single float response is scored "rounded" (qti-equal-rounded), never with match. */
const roundedQ = (it) => { const q = it.qs.length === 1 && it.qs[0].rid === 'RESPONSE' ? it.qs[0] : null; return q && q.card === 'single' && q.bt === 'float' ? q : null; };
/** Decimals in the answer: what the author chose, else 2 for a worked-out key, else as the fixed key was typed. */
const decOf = (it, q) => q.dec ?? (it.keys[q.rid] || !q.correct.length ? 2 : ((/\.(\d+)$/.exec(q.correct[0]) || [])[1] || '').length);
const roundedRp = (d) => `<qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-equal-rounded rounding-mode="decimalPlaces" figures="${d}">
          <qti-correct identifier="RESPONSE"/>
          <qti-variable identifier="RESPONSE"/>
        </qti-equal-rounded>
        <qti-set-outcome-value identifier="SCORE">
          <qti-sum>
            <qti-variable identifier="SCORE"/>
            <qti-base-value base-type="float">1</qti-base-value>
          </qti-sum>
        </qti-set-outcome-value>
      </qti-response-if>
    </qti-response-condition>
  </qti-response-processing>`;
/** The worked-out key of a float response is rounded too, so the shown solution is 3.15 and not 3.1500000000000004. */
const roundKey = (it, id, x) => { const q = roundedQ(it); if (!q || it.rawKeys || q.rid !== id || x.q === 'round-to') return x; return { q: 'round-to', a: { 'rounding-mode': 'decimalPlaces', figures: String(decOf(it, q)) }, k: [x] }; };
function tRulesOf(it) {
  if (it.tmode === 'custom') return it.trules;
  const r = [];
  for (const v of it.vars) if (v.x) r.push({ t: 'tset', id: v.id, x: v.x });
  for (const c of it.cons) r.push({ t: 'cons', x: c.x });
  for (const s of it.switches) r.push(switchRule(it, s));
  for (const [id, x] of Object.entries(it.keys)) r.push({ t: 'corr', id, x: roundKey(it, id, x) });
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
  if (it.showVar) L.push(`  <qti-template-declaration identifier="${esc(it.showVar)}" cardinality="multiple" base-type="identifier"/>`);
  const tr = tRulesOf(it);
  if (tr.length) L.push(`  <qti-template-processing>\n${tRulesXml(tr, '    ')}\n  </qti-template-processing>`);
  L.push('  <qti-item-body>');
  for (const b of it.body) {
    if (b.t === 'p') L.push(`    <${b.tag || 'p'}>${partsXml(it, b.parts)}</${b.tag || 'p'}>`);
    else if (b.t === 'tb') L.push(`    <qti-template-block template-identifier="${esc(b.tid)}" identifier="${esc(b.v)}"${b.sh === 'hide' ? ' show-hide="hide"' : ''}>\n      <qti-content-body>\n        <p>${partsXml(it, b.parts)}</p>\n      </qti-content-body>\n    </qti-template-block>`);
    else {
      const q = it.qs.find((x) => x.rid === b.rid);
      L.push(`    <qti-choice-interaction response-identifier="${esc(q.rid)}" max-choices="${q.max}">`);
      if (q.prompt.length) L.push(`      <qti-prompt>${partsXml(it, q.prompt)}</qti-prompt>`);
      for (const o of q.opts) L.push(`      <qti-simple-choice identifier="${esc(o.id)}"${o.tid ? ` template-identifier="${esc(o.tid)}" show-hide="${o.sh}"` : ''}>${partsXml(it, o.parts)}</qti-simple-choice>`);
      L.push('    </qti-choice-interaction>');
    }
  }
  L.push('  </qti-item-body>');
  if (it.rpmode === 'template' && roundedQ(it) && !it.rpLegacy) L.push('  ' + roundedRp(decOf(it, roundedQ(it))));
  else if (it.rpmode === 'template') L.push(`  <qti-response-processing template="${RPT}"/>`);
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
  if (it.showVar) m.set(it.showVar, { kind: 'template', b: 'identifier', c: 'multiple' });
  for (const o of it.outs) m.set(o.a.identifier, { kind: 'outcome', b: o.a['base-type'], c: o.a.cardinality });
  return { decl: (id) => m.get(id) };
}
/** Does a formula fit what it is assigned to? Types must match exactly (TPL-01); a bare whole number becomes a decimal one for a decimal target. */
function fitTarget(it, id, n) {
  const d = envOf(it).decl(id); const { t, errs } = typeOf(it, n);
  if (errs.length) return { err: errs[0].msg };
  if (!d || !t || t.b === 'any' || d.b === 'any') return { n };
  if (d.b === 'float' && n.q === 'base-value' && n.a['base-type'] === 'integer') return { n: BV('float', n.text) };
  if (t.b === d.b || (t.b === 'num' && (d.b === 'float' || d.b === 'integer'))) return { n };
  const nm = (b) => (b === 'integer' ? 'whole numbers' : b === 'float' ? 'decimal numbers' : b);
  return { err: `${id} takes ${nm(d.b)}; this formula gives ${plainType(t)} (TPL-01).${d.b === 'integer' && t.b === 'float' ? ' Round it, for example ROUND(…).' : d.b === 'float' && t.b === 'integer' ? ' Add 0.0 to make it a decimal number.' : ''}` };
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
  // a student types what is shown: a decimal answer with a rounding tail (7.109999999999999) cannot be typed
  const tails = [];
  for (const q of it.qs) { const v = right[q.rid]; if (v && v.cardinality === 'single' && v.baseType === 'float' && typeof v.value === 'number' && +v.value.toFixed(6) !== v.value) { tails.push(q.rid); right[q.rid] = QtiRp.single('float', +v.value.toFixed(6)); } }
  const rp = QtiRp.runResponseProcessing(root, { responses: right, templateValues: r.templateValues, correctResponses: r.correctResponses, defaults: r.defaults });
  const res = { seed, values: r.templateValues, correct: r.correctResponses, defaults: r.defaults, tries: r.attempts, failed: r.constraintsFailed, rightScore: rp.outcomes.SCORE, tails };
  if (memo.size > 600) memo.clear();
  memo.set(key, res); return res;
}
const fmtVal = (v) => (v === null || v === undefined ? 'NULL' : v.cardinality === 'single' ? QtiRp.formatScalar(v.baseType, v.value) : v.cardinality === 'record' ? '{record}' : '[' + v.value.map((x) => QtiRp.formatScalar(v.baseType, x)).join(', ') + ']');
const hasVal = (v, id) => !!v && (v.cardinality === 'single' ? String(v.value) === id : Array.isArray(v.value) && v.value.map(String).includes(id));
/** Is content with template-identifier/identifier/show-hide visible in this draw (info§5.145, §5.132.3)? */
const shownIn = (d, tid, v, sh) => { const hit = hasVal(d.values[tid], v); return sh === 'hide' ? !hit : hit; };

// --- printed variables: the text a player shows (info§7.30, ADR 0035), by the engine -------------------------------
/** {text, parts, messages} of a qti-printed-variable in a draw; null without a draw. */
function printed(pv, d) { return d ? QtiRp.renderPrintedVariable({ attributes: pv }, (id) => d.values[id]) : null; }
const printValue = (pv, d) => { const r = printed(pv, d); return r ? r.text ?? '' : null; };
const printHtml = (pv, d) => printed(pv, d).parts.map((p) => (p.superscript ? `<sup>${esc(p.text)}</sup>` : esc(p.text))).join('');

if (typeof module !== 'undefined') module.exports = {};
