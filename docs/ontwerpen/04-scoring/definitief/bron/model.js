// ===== Item model: read QTI, write QTI, standard scoring (ADR 0029 + proposals), MAXSCORE, checks, trace =====
const QTI_NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const XI_NS = 'http://www.w3.org/2001/XInclude';
const RPT_BASE = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/';
const RESERVED = ['completionStatus', 'numAttempts', 'duration', 'QTI_CONTEXT'];
const VIEWS = ['author', 'candidate', 'proctor', 'scorer', 'testConstructor', 'tutor'];
let UID = 1;
const uid = () => 'r' + UID++;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmtNum = (x) => (Number.isInteger(x) ? String(x) : String(+x.toFixed(6)));

// --- reading ------------------------------------------------------------------------------------------------
const kids = (el) => [...el.children];
const qkids = (el) => kids(el).filter((c) => c.namespaceURI === QTI_NS);
const local = (el) => el.localName.replace(/^qti-/, '');
const attrsOf = (el) => { const a = {}; for (const at of el.attributes) if (!at.name.startsWith('xmlns')) a[at.name] = at.value; return a; };
const valuesOf = (el) => (el ? qkids(el).filter((v) => v.localName === 'qti-value').map((v) => ({ text: v.textContent, a: attrsOf(v) })) : null);

function readExpr(el) {
  const n = { q: local(el), a: attrsOf(el), k: [] };
  if (n.q === 'base-value') n.text = el.textContent;
  else n.k = qkids(el).map(readExpr);
  if (n.q === 'custom-operator') n.raw = new XMLSerializer().serializeToString(el);
  return n;
}
function readRules(parent) {
  const out = [];
  for (const el of kids(parent)) {
    if (el.namespaceURI === XI_NS) { out.push({ u: uid(), t: 'include', raw: new XMLSerializer().serializeToString(el), href: el.getAttribute('href') || '' }); continue; }
    const q = local(el);
    if (q === 'response-condition') out.push({ u: uid(), t: 'cond', br: qkids(el).map((b) => { const [x, ...rs] = b.localName === 'qti-response-else' ? [null, ...qkids(b)] : qkids(b); const holder = document.createElementNS(QTI_NS, 'x'); rs.forEach((r) => holder.appendChild(r.cloneNode(true))); return { u: uid(), t: b.localName.replace('qti-response-', ''), x: x ? readExpr(x) : null, rules: readRules(holder) }; }) });
    else if (q === 'set-outcome-value') out.push({ u: uid(), t: 'set', id: el.getAttribute('identifier'), x: qkids(el)[0] ? readExpr(qkids(el)[0]) : null });
    else if (q === 'lookup-outcome-value') out.push({ u: uid(), t: 'lookup', id: el.getAttribute('identifier'), x: qkids(el)[0] ? readExpr(qkids(el)[0]) : null });
    else if (q === 'exit-response') out.push({ u: uid(), t: 'exit' });
    else if (q === 'response-processing-fragment') { const c = [...el.childNodes].find((n) => n.nodeType === 8 && /^\s*qte-label:/.test(n.data)); out.push({ u: uid(), t: 'frag', rules: readRules(el), ...(c ? { label: c.data.replace(/^\s*qte-label:\s*/, '').trim() } : {}) }); }
  }
  return out;
}

/** Reads one of our items. Interactions: choice, text entry, select point, slider (enough for the samples). */
function readItem(xml, file) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const root = doc.documentElement;
  const it = { file, id: root.getAttribute('identifier'), title: root.getAttribute('title'), adaptive: root.getAttribute('adaptive') === 'true', qs: [], decls: [], rp: { mode: 'auto', rules: [] }, tests: [] };
  const body = qkids(root).find((c) => c.localName === 'qti-item-body');
  it.bodyXml = body ? new XMLSerializer().serializeToString(body).replace(/ xmlns="[^"]+"/, '') : '';
  const respDecl = new Map(qkids(root).filter((c) => c.localName === 'qti-response-declaration').map((d) => [d.getAttribute('identifier'), d]));
  const inters = body ? [...body.getElementsByTagNameNS(QTI_NS, '*')].filter((e) => /-interaction$/.test(e.localName)) : [];
  inters.forEach((ie, i) => {
    const rid = ie.getAttribute('response-identifier'); const d = respDecl.get(rid);
    const kind = ie.localName.replace(/^qti-|-interaction$/g, '');
    const prompt = (qkids(ie).find((c) => c.localName === 'qti-prompt')?.textContent || (kind === 'text-entry' ? [...ie.parentNode.childNodes].map((x) => (x === ie ? '…' : x.textContent)).join('') : '')).replace(/\s+/g, ' ').trim();
    const q = { rid, kind, n: i + 1, prompt, card: d.getAttribute('cardinality'), bt: d.getAttribute('base-type'), maxChoices: +(ie.getAttribute('max-choices') || (kind === 'choice' ? 1 : 0)), choices: qkids(ie).filter((c) => c.localName === 'qti-simple-choice').map((c) => ({ id: c.getAttribute('identifier'), text: c.textContent.trim() })), score: { how: 'none', points: 1 } };
    if (kind === 'slider') Object.assign(q, { lo: +ie.getAttribute('lower-bound'), hi: +ie.getAttribute('upper-bound') });
    if (kind === 'select-point') { const img = ie.getElementsByTagName('img')[0]; Object.assign(q, { img: img.getAttribute('src'), alt: img.getAttribute('alt'), w: +img.getAttribute('width'), h: +img.getAttribute('height') }); }
    const corr = qkids(d).find((c) => c.localName === 'qti-correct-response');
    q.correct = corr ? valuesOf(corr).map((v) => v.text) : [];
    q.corrInterp = corr?.getAttribute('interpretation') ?? undefined;
    const dv = qkids(d).find((c) => c.localName === 'qti-default-value');
    q.prefill = dv ? valuesOf(dv).map((v) => v.text) : null; q.prefillInterp = dv?.getAttribute('interpretation') ?? undefined;
    const m = qkids(d).find((c) => c.localName === 'qti-mapping');
    if (m) q.score.map = { def: m.getAttribute('default-value') ?? undefined, lower: m.getAttribute('lower-bound') ?? undefined, upper: m.getAttribute('upper-bound') ?? undefined, entries: qkids(m).map((e) => ({ key: e.getAttribute('map-key'), val: e.getAttribute('mapped-value'), cs: e.getAttribute('case-sensitive') ?? undefined })) };
    const am = qkids(d).find((c) => c.localName === 'qti-area-mapping');
    if (am) q.score.area = { def: am.getAttribute('default-value') ?? undefined, lower: am.getAttribute('lower-bound') ?? undefined, upper: am.getAttribute('upper-bound') ?? undefined, entries: qkids(am).map((e) => ({ shape: e.getAttribute('shape'), coords: e.getAttribute('coords'), val: e.getAttribute('mapped-value') })) };
    q.score.how = am ? 'area' : m ? 'map' : q.correct.length ? 'match' : 'none';
    it.qs.push(q);
  });
  for (const d of qkids(root)) {
    const kind = { 'qti-outcome-declaration': 'outcome', 'qti-template-declaration': 'template', 'qti-context-declaration': 'context' }[d.localName];
    if (!kind) continue;
    const a = attrsOf(d); const dv = qkids(d).find((c) => c.localName === 'qti-default-value');
    const v = { kind, id: a.identifier, c: a.cardinality, b: a['base-type'], a, def: dv ? valuesOf(dv) : null, defInterp: dv?.getAttribute('interpretation') ?? undefined };
    const tb = qkids(d).find((c) => c.localName === 'qti-interpolation-table' || c.localName === 'qti-match-table');
    if (tb) v.table = { kind: tb.localName === 'qti-match-table' ? 'match' : 'interpolation', def: tb.getAttribute('default-value') ?? undefined, entries: qkids(tb).map((e) => ({ src: e.getAttribute('source-value'), tgt: e.getAttribute('target-value'), incl: e.getAttribute('include-boundary') ?? undefined })) };
    it.decls.push(v);
  }
  const rp = qkids(root).find((c) => c.localName === 'qti-response-processing');
  if (rp) {
    it.rp.template = rp.getAttribute('template') ?? undefined; it.rp.templateLocation = rp.getAttribute('template-location') ?? undefined;
    it.rp.rules = readRules(rp);
  }
  recognise(it);
  return it;
}

// --- writing ------------------------------------------------------------------------------------------------
const attrStr = (a) => Object.entries(a).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
function exprXml(n, ind = '') {
  if (n.raw) return ind + n.raw.replace(/ xmlns="http:\/\/www\.imsglobal\.org\/xsd\/imsqtiasi_v3p0"/, '');
  const tag = 'qti-' + n.q;
  if (n.q === 'base-value') return `${ind}<${tag}${attrStr(n.a)}>${esc(n.text ?? '')}</${tag}>`;
  if (!n.k.length) return `${ind}<${tag}${attrStr(n.a)}/>`;
  return `${ind}<${tag}${attrStr(n.a)}>\n${n.k.map((c) => exprXml(c, ind + '  ')).join('\n')}\n${ind}</${tag}>`;
}
/** A rule is written only when complete (ADR 0014 point 4): drafts stay in the editor's recovery store. */
const ruleOk = (r) => !r.draftNew && (r.t === 'exit' || r.t === 'include' || r.t === 'frag' || (r.t === 'cond' ? r.br[0] && r.br[0].x && !r.br[0].draftNew : !!r.x && !!r.id));
function rulesXml(rules, ind) {
  return rules.filter(ruleOk).map((r) => {
    if (r.t === 'set' || r.t === 'lookup') { const tag = r.t === 'set' ? 'qti-set-outcome-value' : 'qti-lookup-outcome-value'; return `${ind}<${tag} identifier="${esc(r.id)}">\n${exprXml(r.x, ind + '  ')}\n${ind}</${tag}>`; }
    if (r.t === 'exit') return `${ind}<qti-exit-response/>`;
    if (r.t === 'include') return ind + r.raw.replace(/ xmlns:xi="[^"]+"/, '');
    if (r.t === 'frag') { const lab = r.label ? `${ind}  <!--qte-label: ${r.label.replace(/--+/g, '-')} -->` : ''; const inner = [lab, rulesXml(r.rules, ind + '  ')].filter(Boolean).join('\n'); return inner ? `${ind}<qti-response-processing-fragment>\n${inner}\n${ind}</qti-response-processing-fragment>` : `${ind}<qti-response-processing-fragment/>`; }
    const brs = r.br.filter((b) => (b.t === 'else' || (b.x && !b.draftNew)));
    return `${ind}<qti-response-condition>\n${brs.map((b) => { const tag = 'qti-response-' + b.t; const inner = [b.x ? exprXml(b.x, ind + '    ') : null, rulesXml(b.rules, ind + '    ')].filter(Boolean).join('\n'); return inner ? `${ind}  <${tag}>\n${inner}\n${ind}  </${tag}>` : `${ind}  <${tag}/>`; }).join('\n')}\n${ind}</qti-response-condition>`;
  }).filter(Boolean).join('\n');
}
const valsXml = (tag, vals, interp, ind, bt) => vals ? `${ind}<${tag}${attrStr({ interpretation: interp })}>\n${vals.map((v) => `${ind}  <qti-value${attrStr(typeof v === 'string' ? {} : v.a || {})}>${esc(typeof v === 'string' ? v : v.text)}</qti-value>`).join('\n')}\n${ind}</${tag}>` : '';
function writeItem(it) {
  syncAuto(it);
  const L = [];
  const usesXi = JSON.stringify(it.rp.rules).includes('"include"');
  L.push('<?xml version="1.0" encoding="UTF-8"?>');
  L.push(`<qti-assessment-item xmlns="${QTI_NS}"${usesXi ? ` xmlns:xi="${XI_NS}"` : ''}\n    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"\n    xsi:schemaLocation="${QTI_NS} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd"\n    identifier="${esc(it.id)}" title="${esc(it.title)}"\n    adaptive="${it.adaptive}" time-dependent="false" xml:lang="en">`);
  const declXml = (v) => {
    const tag = `qti-${v.kind}-declaration`;
    const inner = [v.def ? valsXml('qti-default-value', v.def, v.defInterp, '    ') : '', v.table ? tableXml(v.table) : ''].filter(Boolean).join('\n');
    return inner ? `  <${tag}${attrStr(v.a)}>\n${inner}\n  </${tag}>` : `  <${tag}${attrStr(v.a)}/>`;
  };
  for (const v of it.decls.filter((d) => d.kind === 'context')) L.push(declXml(v));
  for (const q of it.qs) {
    const s = q.score; const inner = [];
    if (q.prefill) inner.push(valsXml('qti-default-value', q.prefill, q.prefillInterp, '    '));
    if (q.correct.length) inner.push(valsXml('qti-correct-response', q.correct, q.corrInterp, '    '));
    if (s.how === 'map' && s.map) inner.push(`    <qti-mapping${attrStr({ 'default-value': s.map.def, 'lower-bound': s.map.lower, 'upper-bound': s.map.upper })}>\n${s.map.entries.map((e) => `      <qti-map-entry map-key="${esc(e.key)}" mapped-value="${esc(e.val)}"${attrStr({ 'case-sensitive': e.cs })}/>`).join('\n')}\n    </qti-mapping>`);
    if (s.how === 'area' && s.area) inner.push(`    <qti-area-mapping${attrStr({ 'default-value': s.area.def, 'lower-bound': s.area.lower, 'upper-bound': s.area.upper })}>\n${s.area.entries.map((e) => `      <qti-area-map-entry shape="${e.shape}" coords="${esc(e.coords)}" mapped-value="${esc(e.val)}"/>`).join('\n')}\n    </qti-area-mapping>`);
    L.push(`  <qti-response-declaration identifier="${esc(q.rid)}" cardinality="${q.card}" base-type="${q.bt}"${inner.length ? `>\n${inner.join('\n')}\n  </qti-response-declaration>` : '/>'}`);
  }
  for (const v of it.decls.filter((d) => d.kind === 'outcome')) L.push(declXml(v));
  for (const v of it.decls.filter((d) => d.kind === 'template')) L.push(declXml(v));
  L.push('  ' + it.bodyXml.replace(/\n/g, '\n'));
  const rp = effectiveRp(it);
  if (rp.template) L.push(`  <qti-response-processing${attrStr({ template: rp.template, 'template-location': rp.templateLocation })}${rp.rules.some(ruleOk) ? `>\n${rulesXml(rp.rules, '    ')}\n  </qti-response-processing>` : '/>'}`);
  else if (rp.rules.some(ruleOk)) L.push(`  <qti-response-processing>\n${rulesXml(rp.rules, '    ')}\n  </qti-response-processing>`);
  L.push('</qti-assessment-item>');
  return L.join('\n') + '\n';
}
function tableXml(t) {
  if (t.kind === 'match') return `    <qti-match-table${attrStr({ 'default-value': t.def })}>\n${t.entries.map((e) => `      <qti-match-table-entry source-value="${esc(e.src)}" target-value="${esc(e.tgt)}"/>`).join('\n')}\n    </qti-match-table>`;
  return `    <qti-interpolation-table${attrStr({ 'default-value': t.def })}>\n${t.entries.map((e) => `      <qti-interpolation-table-entry source-value="${esc(e.src)}"${attrStr({ 'include-boundary': e.incl })} target-value="${esc(e.tgt)}"/>`).join('\n')}\n    </qti-interpolation-table>`;
}

// --- standard scoring (ADR 0029, with the proposals of this variant: points per question, margin, grade tail) ----
const V = (id) => ({ q: 'variable', a: { identifier: id }, k: [] });
const BV = (bt, text) => ({ q: 'base-value', a: { 'base-type': bt }, k: [], text });
const E = (q, k, a = {}) => ({ q, a, k });
const scored = (q) => ['match', 'map', 'area', 'margin', 'range'].includes(q.score.how) && ((q.score.how !== 'match' && q.score.how !== 'margin') || q.correct.length > 0);
function questionRule(q) {
  const s = q.score, R = q.rid, add = (x) => [{ u: uid(), t: 'set', id: 'SCORE', x: E('sum', [V('SCORE'), x]) }];
  const pts = BV('float', fmtNum(+s.points || 0));
  if (s.how === 'area') return { cond: E('not', [E('is-null', [V(R)])]), then: add(E('map-response-point', [], { identifier: R })) };
  if (s.how === 'map') return { cond: E('not', [E('is-null', [V(R)])]), then: add(E('map-response', [], { identifier: R })) };
  if (s.how === 'range') return { cond: E('and', [E('gte', [V(R), BV(q.bt, String(s.range.lo))]), E('lte', [V(R), BV(q.bt, String(s.range.hi))])]), then: add(pts) };
  if (s.how === 'margin') return { cond: E('equal', [E('correct', [], { identifier: R }), V(R)], { 'tolerance-mode': s.margin.mode, tolerance: s.margin.tol, ...(s.margin.lo === false ? { 'include-lower-bound': 'false' } : {}), ...(s.margin.hi === false ? { 'include-upper-bound': 'false' } : {}) }), then: add(pts) };
  return { cond: E('match', [V(R), E('correct', [], { identifier: R })]), then: add(pts) };
}
/** What the editor writes in auto mode: a template, the standard form, or nothing. */
/** Rows of the standard form get fixed ids, so a selection survives a rewrite. */
function autoRp(it) { const keep = UID; UID = 900000; try { return autoRp0(it); } finally { UID = keep; } }
function autoRp0(it) {
  const qs = it.qs.filter(scored); const grade = it.grade && it.grade.length;
  if (!qs.length) return { rules: [] };
  if (it.qs.length === 1 && qs[0].rid === 'RESPONSE' && !it.adaptive && !grade) {
    const s = qs[0].score;
    if (s.how === 'match' && +s.points === 1) return { template: RPT_BASE + 'match_correct.xml', rules: [], kind: 'template' };
    if (s.how === 'map') return { template: RPT_BASE + 'map_response.xml', rules: [], kind: 'template' };
    if (s.how === 'area') return { template: RPT_BASE + 'map_response_point.xml', rules: [], kind: 'template' };
  }
  const rules = [{ u: uid(), t: 'set', id: 'SCORE', x: BV('float', '0') }];
  for (const q of qs) { const r = questionRule(q); rules.push({ u: uid(), t: 'cond', br: [{ u: uid(), t: 'if', x: r.cond, rules: r.then }] }); }
  for (const g of it.grade || []) rules.push({ u: uid(), t: 'lookup', id: g, x: V('SCORE') });
  return { rules, kind: 'standard' };
}
const effectiveRp = (it) => (it.rp.mode === 'auto' ? (it._auto || (it._auto = autoRp(it))) : it.rp);
const strip = (rules) => JSON.stringify(rules, (k, v) => (k === 'u' ? undefined : v));
/** Reading: recognise the template or the standard form; anything else is custom (ADR 0029 §4). */
function recognise(it) {
  if (it.adaptive) { it.rp.mode = 'custom'; it.grade = []; it.rp.readAs = 'custom (adaptive item)'; return; }
  const rp = it.rp; const tname = rp.template && (/(?:^|\/)(match_correct|map_response_point|map_response|CC2_match_basic|CC2_match|CC2_map_response)(?:\.xml)?$/.exec(rp.template.trim()) || [])[1];
  // infer per-question settings from the rules of the standard form
  const rest = [...rp.rules]; it.grade = [];
  while (rest.length && rest[rest.length - 1].t === 'lookup' && rest[rest.length - 1].x?.q === 'variable' && rest[rest.length - 1].x.a.identifier === 'SCORE') it.grade.unshift(rest.pop().id);
  for (const r of rest) {
    if (r.t !== 'cond' || r.br.length !== 1) continue;
    const c = r.br[0].x; const set = r.br[0].rules[0]; if (!c || !set || set.t !== 'set') continue;
    const val = set.x?.k?.[1];
    if (c.q === 'equal' && c.k[0]?.q === 'correct') { const q = it.qs.find((x) => x.rid === c.k[0].a.identifier); if (q) { q.score.how = 'margin'; q.score.margin = { mode: c.a['tolerance-mode'] || 'exact', tol: c.a.tolerance || '', lo: c.a['include-lower-bound'] !== 'false', hi: c.a['include-upper-bound'] !== 'false' }; if (val?.q === 'base-value') q.score.points = +val.text; } }
    if (c.q === 'and' && c.k.length === 2 && c.k[0].q === 'gte' && c.k[1].q === 'lte') { const q = it.qs.find((x) => x.rid === c.k[0].k[0]?.a.identifier); if (q && q.kind === 'slider') { q.score.how = 'range'; q.score.range = { lo: +c.k[0].k[1].text, hi: +c.k[1].k[1].text }; if (val?.q === 'base-value') q.score.points = +val.text; } }
    if (c.q === 'match' && c.k[1]?.q === 'correct' && val?.q === 'base-value') { const q = it.qs.find((x) => x.rid === c.k[1].a.identifier); if (q && q.score.how === 'match') q.score.points = +val.text; }
  }
  const auto = autoRp(it);
  const same = tname ? auto.kind === 'template' && auto.template === RPT_BASE + tname + '.xml' : !rp.template && strip(auto.rules) === strip(rp.rules);
  if (same && (!tname || rp.rules.length === 0)) { it.rp = { mode: 'auto', rules: [], readTemplate: rp.template }; it._auto = auto; if (tname) it._auto = { ...auto, template: rp.template }; }
  else { rp.mode = 'custom'; if (!rp.rules.length && tname) rp.templateName = tname; it.grade = []; }
  it.rp.readAs = same ? (tname ? 'template' : auto.kind) : rp.rules.length || rp.template ? 'custom' : 'none';
}

// --- MAXSCORE (ADR 0029 §3) and the managed outcomes ---------------------------------------------------------
function maxOf(q) {
  const s = q.score;
  if (s.how === 'match' || s.how === 'margin' || s.how === 'range') return +s.points || 0;
  const m = s.how === 'map' ? s.map : s.how === 'area' ? s.area : null;
  if (!m) return 0;
  if (m.upper !== undefined && m.upper !== '') return +m.upper;
  const vals = m.entries.map((e) => +e.val).filter((x) => !isNaN(x));
  if (q.card === 'single') return Math.max(0, +(m.def || 0), ...vals);
  if (+(m.def || 0) > 0) return null;
  const pos = vals.filter((x) => x > 0).sort((a, b) => b - a);
  const k = q.maxChoices > 0 ? q.maxChoices : pos.length;
  return pos.slice(0, k).reduce((a, b) => a + b, 0);
}
function computedMax(it) { let t = 0; for (const q of it.qs.filter(scored)) { const m = maxOf(q); if (m === null) return null; t += m; } return +t.toFixed(6); }
const outcome = (it, id) => it.decls.find((d) => d.kind === 'outcome' && d.id === id);
function ensureOutcome(it, id, b, c = 'single') { let d = outcome(it, id); if (!d) { d = { kind: 'outcome', id, b, c, a: { identifier: id, cardinality: c, 'base-type': b }, def: null }; it.decls.push(d); } return d; }
/** Auto mode keeps SCORE/MAXSCORE (and SCORE_<rid> for questions scored by a person) as ADR 0029 §3/§5 says. */
function syncAuto(it) {
  if (it.rp.mode !== 'auto') return;
  it._auto = autoRp(it);
  // ADR 0014: a template address as read (any known spelling) is kept until the author changes the scoring
  if (it.rp.readTemplate && it._auto.template && it.rp.readTemplate.replace(/\.xml$/, '').endsWith(it._auto.template.replace(/.*\//, '').replace('.xml', ''))) it._auto = { ...it._auto, template: it.rp.readTemplate };
  const ext = it.qs.filter((q) => q.score.how === 'external');
  const auto = it.qs.filter(scored);
  const score = ensureOutcome(it, 'SCORE', 'float');
  if (auto.length) {
    if (!score.def) score.def = [{ text: '0', a: {} }];
    delete score.a['external-scored'];
    const mx = computedMax(it);
    if (mx === null) { delete score.a['normal-maximum']; it.decls = it.decls.filter((d) => !(d.kind === 'outcome' && d.id === 'MAXSCORE')); }
    else { score.a['normal-maximum'] = fmtNum(mx); const m = ensureOutcome(it, 'MAXSCORE', 'float'); m.def = [{ text: fmtNum(mx), a: {} }]; }
    for (const q of ext) { const d = ensureOutcome(it, 'SCORE_' + q.rid, 'float'); d.a['external-scored'] = q.score.ext || 'human'; d.a['normal-maximum'] = fmtNum(+q.score.points || 0); d.managed = true; }
  } else if (ext.length) {
    score.def = null; score.a['external-scored'] = ext[0].score.ext || 'human';
    const sum = ext.reduce((a, q) => a + (+q.score.points || 0), 0); score.a['normal-maximum'] = fmtNum(sum);
    const m = ensureOutcome(it, 'MAXSCORE', 'float'); m.def = [{ text: fmtNum(sum), a: {} }];
  }
  it.decls = it.decls.filter((d) => !(d.managed && d.id.startsWith('SCORE_') && !ext.some((q) => 'SCORE_' + q.rid === d.id)));
  // keep the managed ones first, in the order SCORE, MAXSCORE
  it.decls.sort((a, b) => (a.id === 'SCORE' ? -1 : b.id === 'SCORE' ? 1 : a.id === 'MAXSCORE' ? -1 : b.id === 'MAXSCORE' ? 1 : 0));
}

// --- declarations as the type checker sees them --------------------------------------------------------------
function declMap(it) {
  const m = new Map();
  for (const id of ['numAttempts']) m.set(id, { kind: 'builtin', b: 'integer', c: 'single' });
  m.set('duration', { kind: 'builtin', b: 'duration', c: 'single' });
  m.set('completionStatus', { kind: 'builtin', b: 'identifier', c: 'single' });
  m.set('QTI_CONTEXT', { kind: 'builtin', b: 'record', c: 'record' });
  for (const q of it.qs) m.set(q.rid, { kind: 'response', b: q.bt, c: q.card, mapping: q.score.how === 'map' && !!q.score.map, area: q.score.how === 'area' && !!q.score.area, q });
  for (const d of it.decls) m.set(d.id, { kind: d.kind, b: d.c === 'record' ? 'record' : d.b, c: d.c, table: d.table?.kind, d });
  return m;
}
function envOf(it) {
  const m = declMap(it);
  return { decl: (id) => m.get(id), label: (id) => { const d = m.get(id); return d?.kind === 'response' ? msg('say.question', { n: d.q.n }) : id; }, optLabel: (id) => { for (const q of it.qs) { const c = q.choices.find((x) => x.id === id); if (c) return `“${c.text}”`; } return id; } };
}
/** Problems of a rule in place (RP-02, RP-03 and the expression checks). */
function ruleProblems(it, r, br) {
  const env = envOf(it); const errs = [];
  const x = br ? br.x : r.x;
  if (br && br.t !== 'else') {
    if (!x) return errs;
    const t = checkExpr(x, env, errs);
    if (!(t.b === 'boolean' || t.b === 'any') || t.c !== 'single' && t.c !== 'any') errs.push({ msg: `A condition must be true or false; this is ${art(plainType(t))}`, rule: 'RP-03', sev: 'error', s: x.s, e: x.e });
    return errs;
  }
  if (r.t === 'set' || r.t === 'lookup') {
    const d = env.decl(r.id);
    if (!r.id) errs.push({ msg: 'Choose which result to set', rule: 'RP-02', sev: 'error' });
    else if (!d) errs.push({ msg: `There is no variable ${r.id}`, rule: 'RP-02', sev: 'error' });
    else if (d.kind === 'builtin' && r.id === 'completionStatus' && r.t === 'set') { /* adaptive items set it (ADR 0029 §2a) */ }
    else if (d.kind !== 'outcome') errs.push({ msg: `${r.id} is ${d.kind === 'response' ? 'an answer' : 'a ' + d.kind + ' variable'}; rules can only set results (outcomes)`, rule: 'RP-02', sev: 'error' });
    else if (d.d.a['external-scored']) errs.push({ msg: `${r.id} is scored outside the editor (external-scored); rules must not set it`, rule: 'RP-02', sev: 'error' });
    if (!x) return errs;
    const t = checkExpr(x, env, errs);
    if (r.t === 'set' && d && (d.kind === 'outcome' || r.id === 'completionStatus') && !fits(t, { b: d.b, c: d.c }, true)) {
      const fix = t.b === 'integer' && d.b === 'float' ? 'TOFLOAT' : t.b === 'float' && d.b === 'integer' ? 'ROUND' : null;
      errs.push({ msg: `${r.id} holds ${art(plainType({ b: d.b, c: d.c }))}, this formula gives ${art(plainType(t))}${fix ? `; wrap it in ${fix}(…)` : ''}`, rule: 'RP-02', sev: 'error', fix });
    }
    if (r.t === 'lookup' && d && d.kind === 'outcome') {
      if (!d.table) errs.push({ msg: `${r.id} has no conversion table; add one in Variables`, rule: 'RP-02', sev: 'error' });
      else if (!['integer', 'float', 'duration', 'any', 'num'].includes(t.b) || t.c !== 'single' && t.c !== 'any') errs.push({ msg: `A table looks up a single number; this is ${art(plainType(t))}`, rule: 'RP-02', sev: 'error' });
      else if (d.table === 'match' && t.b === 'float') errs.push({ msg: 'A match table looks up whole numbers', rule: 'RP-02', sev: 'error' });
    }
  }
  return errs;
}
/** Problems with the declarations (DECL-01/02, OUT-01, OUTCOME-01, VAL-01). */
function declProblems(it, d) {
  const p = [];
  const all = [...it.qs.map((q) => q.rid), ...it.decls.map((x) => x.id)];
  if (!/^[A-Za-z_][\w.-]*$/.test(d.id || '')) p.push({ rule: 'DECL-01', msg: 'A name starts with a letter and has no spaces' });
  if (all.filter((x) => x === d.id).length > 1) p.push({ rule: 'DECL-01', msg: `The name ${d.id} is used twice` });
  if (RESERVED.includes(d.id)) p.push({ rule: 'DECL-01', msg: `${d.id} is a built-in name` });
  if ((d.id === 'SCORE' || d.id === 'MAXSCORE') && (d.b !== 'float' || d.c !== 'single')) p.push({ rule: 'OUT-01', msg: `${d.id} must be a single number (float)` });
  if (d.id === 'PASSED' && (d.b !== 'boolean' || d.c !== 'single')) p.push({ rule: 'OUT-01', msg: 'PASSED must be true/false' });
  if (d.c === 'record' && d.b) p.push({ rule: 'DECL-02', msg: 'A record has no type of its own' });
  if (d.c !== 'record' && !d.b) p.push({ rule: 'DECL-02', msg: 'Choose a type' });
  const nmin = d.a['normal-minimum'], nmax = d.a['normal-maximum'], mv = d.a['mastery-value'];
  if (nmax !== undefined && +nmax < 0) p.push({ rule: 'OUTCOME-01', msg: 'The normal maximum cannot be negative' });
  if (nmin !== undefined && nmax !== undefined && +nmin > +nmax) p.push({ rule: 'OUTCOME-01', msg: 'The normal minimum is above the maximum' });
  if (mv !== undefined && ((nmin !== undefined && +mv < +nmin) || (nmax !== undefined && +mv > +nmax))) p.push({ rule: 'OUTCOME-01', msg: 'The pass mark lies outside the normal range' });
  for (const v of d.def || []) if ((d.b === 'integer' && !/^-?\d+$/.test(v.text.trim())) || (d.b === 'float' && isNaN(+v.text)) || (d.b === 'boolean' && !/^(true|false|1|0)$/.test(v.text.trim()))) p.push({ rule: 'VAL-01', msg: `"${v.text}" is not ${art(plainType({ b: d.b, c: 'single' }))}` });
  if (d.table?.kind === 'interpolation') { const srcs = d.table.entries.map((e) => +e.src); srcs.forEach((s, i) => { if (srcs.slice(0, i).some((x) => x <= s && !(x === s && d.table.entries[i - 1]?.incl === 'false'))) p.push({ rule: 'TABLE', sev: 'warning', msg: `Row ${i + 1} (from ${s}) is never used: an earlier row already catches it. Rows are checked from the top.` }); }); }
  return p;
}

// --- running: the real engine (packages/qti-model) with a trace per rule ---------------------------------------
function answerValue(q, a) {
  const E2 = QtiRp;
  if (a === undefined || a === null || a === '' || (Array.isArray(a) && !a.length)) return null;
  const conv = (t) => E2.parseScalar(q.bt, String(t));
  if (q.card === 'single') return E2.single(q.bt, conv(Array.isArray(a) ? a[0] : a));
  return E2.container(q.card, q.bt, (Array.isArray(a) ? a : String(a).split(',')).map((x) => conv(String(x).trim())));
}
function fmtVal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (v.cardinality === 'record') return '{' + Object.entries(v.value).map(([k, f]) => `${k}: ${QtiRp.formatScalar(f.baseType, f.value)}`).join(', ') + '}';
  const f = (s) => { const t = QtiRp.formatScalar(v.baseType, s); return v.baseType === 'float' && /^-?\d+$/.test(t) ? t + '.0' : v.baseType === 'string' ? `“${t}”` : t; };
  return v.cardinality === 'single' ? f(v.value) : (v.cardinality === 'ordered' ? '⟨' : '{') + v.value.map(f).join(', ') + (v.cardinality === 'ordered' ? '⟩' : '}');
}
/** A value in formula notation: TRUE/FALSE, #option, "text", 1.0, NULL. */
function fmtValF(v) {
  if (v === null || v === undefined) return 'NULL';
  if (v.cardinality === 'single' && v.baseType === 'boolean') return v.value ? 'TRUE' : 'FALSE';
  if (v.cardinality === 'single' && v.baseType === 'identifier') return '#' + v.value;
  if (v.cardinality === 'single' && v.baseType === 'string') return '"' + String(v.value).replace(/"/g, '""') + '"';
  return fmtVal(v);
}
const wrapNs = (inner) => `<x xmlns="${QTI_NS}">${inner}</x>`;
const elOf = (xml) => QtiRp.parseXml(wrapNs(xml)).root.children.find((c) => c.kind === 'element');
/** The paths of the engine's trace (validation-layer form) for the editor's rules: xpath → { u, r, b }. Drafts are
 * not in the QTI, so they get no path; the filter is the same as in rulesXml. */
const RULE_EL = { cond: 'qti-response-condition', set: 'qti-set-outcome-value', lookup: 'qti-lookup-outcome-value', exit: 'qti-exit-response', frag: 'qti-response-processing-fragment', include: 'xi:include' };
function rulePaths(rules, base) {
  const m = new Map();
  const walk = (rs, p0) => { const n = {}; rs.filter(ruleOk).forEach((r) => {
    const el = RULE_EL[r.t]; n[el] = (n[el] || 0) + 1; const p = `${p0}/${el}[${n[el]}]`; m.set(p, { u: r.u, r });
    if (r.t === 'cond') { const bn = {}; r.br.filter((b) => b.t === 'else' || (b.x && !b.draftNew)).forEach((b) => { const be = 'qti-response-' + b.t; bn[be] = (bn[be] || 0) + 1; const bp = `${p}/${be}[${bn[be]}]`; m.set(bp, { u: b.u, r, b }); walk(b.rules, bp); }); }
    if (r.t === 'frag') walk(r.rules, p);
  }); };
  walk(rules, base); return m;
}
/** Paths of every sub-expression of a node under `base` (the same form): xpath → node. */
function exprPaths(n, base) { const m = new Map(); const walk = (x, p) => { m.set(p, x); const c = {}; (x.k || []).forEach((k) => { const e = 'qti-' + k.q; c[e] = (c[e] || 0) + 1; walk(k, `${p}/${e}[${c[e]}]`); }); }; walk(n, `${base}/qti-${n.q}[1]`); return m; }
const shownRules = (it) => { const rp = effectiveRp(it); return rp.template && !rp.rules.some(ruleOk) ? templateRules(rp.template) : rp.rules; };
const rpBase = (it) => { const rp = effectiveRp(it); return rp.template && !rp.rules.some(ruleOk) ? '/qti-response-processing[1]' : '/qti-assessment-item[1]/qti-response-processing[1]'; };
/** Runs response processing with the engine's trace and turns the events into the rows of the Rules sheet.
 * trace: uid → { st: taken|skipped|notreached|done|exit|skip|draft, v }; before: uid → values just before the rule. */
function runScoring(it, answers, opts = {}) {
  const xml = writeItem(it);
  const responses = {}; const bad = [];
  for (const q of it.qs) { try { responses[q.rid] = answerValue(q, answers[q.rid]); } catch { bad.push(q); responses[q.rid] = null; } }
  const { result, events, initial } = QtiTrace.run(xml, { responses, random: opts.random || mulberry(7) });
  const pm = rulePaths(shownRules(it), rpBase(it));
  const trace = new Map(); const before = new Map(); const values = new Map(initial);
  const lastExpr = new Map();
  for (const ev of events) {
    // values just before a rule: the first event inside it (or of the rule itself)
    for (let p = ev.path; p.includes('/'); p = p.slice(0, p.lastIndexOf('/'))) { const hit = pm.get(p); if (hit && !before.has(hit.u)) before.set(hit.u, new Map(values)); }
    if (ev.kind === 'expression') { lastExpr.set(ev.path, ev.value); continue; }
    const hit = pm.get(ev.path);
    if (ev.kind === 'rule') { if (ev.assigned) values.set(ev.assigned.variable, ev.assigned.value); if (hit) trace.set(hit.u, ev.assigned ? { st: 'done', v: ev.assigned.value } : { st: 'done' }); }
    else if (ev.kind === 'exit' && hit) trace.set(hit.u, { st: 'exit' });
    else if (ev.kind === 'branch' && hit) {
      const brs = hit.r.br.filter((b) => b.t === 'else' || (b.x && !b.draftNew)); let past = false;
      const bn = {};
      for (const b of brs) {
        const be = 'qti-response-' + b.t; bn[be] = (bn[be] || 0) + 1; const bp = `${ev.path}/${be}[${bn[be]}]`;
        const tested = b.x ? lastExpr.get(`${bp}/qti-${b.x.q}[1]`) : undefined;
        if (past) trace.set(b.u, { st: 'notreached' });
        else if (bp === ev.takenPath) { trace.set(b.u, { st: 'taken', v: b.t === 'else' ? undefined : tested }); past = true; }
        else if (b.t === 'else') trace.set(b.u, { st: 'notreached' });
        else trace.set(b.u, { st: 'skipped', v: tested ?? null });
      }
    }
  }
  const mark = (rs) => rs.forEach((r) => { if (!ruleOk(r)) trace.set(r.u, { st: 'draft' }); else if (r.t === 'include') trace.set(r.u, { st: 'skip' }); (r.br || []).forEach((b) => { if (b.t !== 'else' && (!b.x || b.draftNew)) trace.set(b.u, { st: 'draft' }); mark(b.rules); }); if (r.rules) mark(r.rules); });
  mark(shownRules(it));
  const outcomes = {};
  for (const d of it.decls.filter((x) => x.kind === 'outcome')) outcomes[d.id] = result.outcomes[d.id] ?? null;
  if (it.adaptive) outcomes.completionStatus = result.values.get('completionStatus') ?? null;
  const errors = (result.messages || []).filter((m) => /^rp\./.test(m.code)).map((m) => ({ msg: `${m.code}${m.params ? ' ' + JSON.stringify(m.params) : ''}` }));
  return { outcomes, trace, before, errors, bad, events, xml, values: result.values, pm };
}
/** The path of a row in the trace (for Evaluate and "go to"). */
const pathOfRow = (res, u) => [...res.pm].find(([, v]) => v.u === u)?.[0];
/** One expression against the variables as they were just before a rule ran (trace contract: evaluate). */
const evaluateAt = (res, u, node) => QtiTrace.evaluate(res.xml, res.before.get(u) || res.values, exprXml(stripSpans(node)));
function mulberry(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const TPL_CACHE = new Map();
function templateRules(uri) {
  if (!TPL_CACHE.has(uri)) {
    const el = QtiRp.standardTemplate(uri);
    const ser = (e) => e.kind === 'text' ? esc(e.value) : e.kind === 'element' ? `<${e.name}${Object.entries(attrsObj(e)).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')}>${e.children.map(ser).join('')}</${e.name}>` : '';
    const xml = el ? ser(el) : '';
    const d = new DOMParser().parseFromString(xml.replace('<qti-response-processing', `<qti-response-processing xmlns="${QTI_NS}"`), 'application/xml');
    TPL_CACHE.set(uri, el ? readRules(d.documentElement) : []);
  }
  return TPL_CACHE.get(uri);
}
function attrsObj(e) { const o = {}; for (const [k, v] of Object.entries(e.attributes || {})) if (v !== undefined && !k.startsWith('xmlns')) o[k] = v; return o; }
