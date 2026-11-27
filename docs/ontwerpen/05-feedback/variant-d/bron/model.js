// ===== Step 5, variant D: the item model, QTI in and out, the standard form with feedback, example students =====
// Reads and writes the items of this prototype (choice, text entry, hint button, feedback of all three kinds).
// Feedback conditions are stored in plain terms (cond) and turned into the marks and rules of ADR 0029 §2/§2a/§2b.
// Recognition (ADR 0029 §4) is literal: the editor writes the standard form for what it read and compares it with
// the response processing in the file; only an exact match counts as standard. Everything else stays "custom" and
// is never rewritten. Scores, feedback and Try it come from the real item session (QtiRp, packages/qti-model).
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

// --- expressions and rules (same node shape as the scoring workbook, ADR 0034: {q, a, k, text}) ---------------
function readExpr(el) {
  const n = { q: local(el), a: attrsOf(el), k: [] };
  if (n.q === 'base-value') n.text = el.textContent; else n.k = qkids(el).map(readExpr);
  return n;
}
function readRules(parent) {
  const out = [];
  for (const el of qkids(parent)) {
    const q = local(el);
    if (q === 'response-condition') out.push({ t: 'cond', br: qkids(el).map((b) => { const ch = qkids(b); const isElse = b.localName === 'qti-response-else'; const x = isElse ? null : ch[0]; const holder = document.createElementNS(QTI_NS, 'x'); (isElse ? ch : ch.slice(1)).forEach((r) => holder.appendChild(r.cloneNode(true))); return { t: b.localName.replace('qti-response-', ''), x: x ? readExpr(x) : null, rules: readRules(holder) }; }) });
    else if (q === 'set-outcome-value' || q === 'lookup-outcome-value') out.push({ t: q === 'set-outcome-value' ? 'set' : 'lookup', id: el.getAttribute('identifier'), x: qkids(el)[0] ? readExpr(qkids(el)[0]) : null });
    else if (q === 'exit-response') out.push({ t: 'exit' });
  }
  return out;
}
function exprXml(n, ind = '') {
  const tag = 'qti-' + n.q;
  if (n.q === 'base-value') return `${ind}<${tag}${attrStr(n.a)}>${esc(n.text ?? '')}</${tag}>`;
  if (!n.k.length) return `${ind}<${tag}${attrStr(n.a)}/>`;
  return `${ind}<${tag}${attrStr(n.a)}>\n${n.k.map((c) => exprXml(c, ind + '  ')).join('\n')}\n${ind}</${tag}>`;
}
function rulesXml(rules, ind) {
  return rules.map((r) => {
    if (r.t === 'set' || r.t === 'lookup') { const tag = r.t === 'set' ? 'qti-set-outcome-value' : 'qti-lookup-outcome-value'; return `${ind}<${tag} identifier="${esc(r.id)}">\n${exprXml(r.x, ind + '  ')}\n${ind}</${tag}>`; }
    if (r.t === 'exit') return `${ind}<qti-exit-response/>`;
    return `${ind}<qti-response-condition>\n${r.br.map((b) => { const tag = 'qti-response-' + b.t; const inner = [b.x ? exprXml(b.x, ind + '    ') : null, rulesXml(b.rules, ind + '    ')].filter(Boolean).join('\n'); return inner ? `${ind}  <${tag}>\n${inner}\n${ind}  </${tag}>` : `${ind}  <${tag}/>`; }).join('\n')}\n${ind}</qti-response-condition>`;
  }).join('\n');
}
// builders
const V = (id) => ({ q: 'variable', a: { identifier: id }, k: [] });
const BV = (bt, text) => ({ q: 'base-value', a: { 'base-type': bt }, k: [], text: String(text) });
const E = (q, k, a = {}) => ({ q, a, k });
const SET = (id, x) => ({ t: 'set', id, x });
const IF = (x, rules) => ({ t: 'cond', br: [{ t: 'if', x, rules }] });

// --- feedback conditions in plain terms → marks (ADR 0029 §2b, §2a) ---------------------------------------------
// cond.t: right | wrong | empty | chose (per chosen answer) | atLeast | below | hint | custom
const scoreMark = (pre, n) => `SCORE_${pre}_${fmtN(n).replace('.', '_').replace('-', 'MINUS_')}`;
function markOf(it, c) {
  switch (c.t) {
    case 'right': return { out: 'FEEDBACK', id: `${c.rid}_RIGHT` };
    case 'wrong': return { out: 'FEEDBACK', id: `${c.rid}_WRONG` };
    case 'empty': return { out: 'FEEDBACK', id: `${c.rid}_EMPTY` };
    case 'chose': return { out: `FEEDBACK_${c.rid}`, id: c.v };
    case 'atLeast': return { out: 'FEEDBACK', id: scoreMark('AT_LEAST', c.n) };
    case 'below': return { out: 'FEEDBACK', id: scoreMark('BELOW', c.n) };
    case 'hint': return { out: 'FEEDBACK', id: `HINT_${c.rid}` };
    default: return { out: c.out, id: c.v };
  }
}
/** The plain condition that a mark stands for in the standard form, or a custom one. */
function condOfMark(it, out, id) {
  const q = (rid) => it.qs.find((x) => x.rid === rid);
  if (out === 'FEEDBACK') {
    let m;
    if ((m = /^(.+)_(RIGHT|WRONG|EMPTY)$/.exec(id)) && q(m[1]) && q(m[1]).kind !== 'hint') return { t: m[2].toLowerCase(), rid: m[1] };
    if ((m = /^HINT_(.+)$/.exec(id)) && q(m[1]) && q(m[1]).kind === 'hint') return { t: 'hint', rid: m[1] };
    if ((m = /^SCORE_(AT_LEAST|BELOW)_(MINUS_)?(\d+)(?:_(\d+))?$/.exec(id))) return { t: m[1] === 'AT_LEAST' ? 'atLeast' : 'below', n: (m[2] ? -1 : 1) * +(m[3] + (m[4] ? '.' + m[4] : '')) };
  }
  let m;
  if ((m = /^FEEDBACK_(.+)$/.exec(out)) && q(m[1]) && q(m[1]).kind === 'choice' && q(m[1]).opts.some((o) => o.id === id)) return { t: 'chose', rid: m[1], v: id };
  return { t: 'custom', out, v: id };
}

// --- reading -------------------------------------------------------------------------------------------------
let FID = 1;
const newFid = () => 'f' + FID++;
function readFb(el, kind) {
  const a = attrsOf(el);
  const fb = { fid: newFid(), kind, out: a['outcome-identifier'], v: a.identifier, sh: a['show-hide'] || (kind === 'modal' ? 'show' : 'show'), title: a.title || '', live: a['aria-live'] || '', attrs: {} };
  for (const [k, v] of Object.entries(a)) if (!['outcome-identifier', 'identifier', 'show-hide', 'title', 'aria-live'].includes(k)) fb.attrs[k] = v;
  if (kind === 'inline') fb.text = el.textContent.replace(/\s+/g, ' ').trim();
  else { const cb = qkids(el).find((c) => c.localName === 'qti-content-body'); fb.text = cb ? [...cb.children].map((p) => p.textContent.replace(/\s+/g, ' ').trim()).join('\n') : ''; }
  return fb;
}
function readItem(xml, file) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('XML does not parse: ' + file);
  const root = doc.documentElement;
  const it = { file, id: root.getAttribute('identifier'), title: root.getAttribute('title') || '', lang: root.getAttribute('xml:lang') || 'en', adaptive: root.getAttribute('adaptive') === 'true', qs: [], body: [], fbs: {}, modals: [], outs: [], mode: 'none', rules: [], lastStd: null };
  const decl = new Map(qkids(root).filter((c) => c.localName === 'qti-response-declaration').map((d) => [d.getAttribute('identifier'), d]));
  for (const d of qkids(root).filter((c) => c.localName === 'qti-outcome-declaration')) {
    const a = attrsOf(d); const dv = qkids(d).find((c) => c.localName === 'qti-default-value');
    it.outs.push({ id: a.identifier, c: a.cardinality, b: a['base-type'], a, def: dv ? qkids(dv).map((v) => v.textContent) : null });
  }
  const pointsOf = {};
  const addQ = (ie, extra) => {
    const rid = ie.getAttribute('response-identifier'); const d = decl.get(rid);
    const corr = d && qkids(d).find((c) => c.localName === 'qti-correct-response');
    const q = { rid, card: d.getAttribute('cardinality'), bt: d.getAttribute('base-type'), correct: corr ? qkids(corr).map((v) => v.textContent) : [], points: 1, ...extra };
    it.qs.push(q); return q;
  };
  const body = qkids(root).find((c) => c.localName === 'qti-item-body');
  for (const el of body ? kids(body) : []) {
    const n = el.localName;
    if (n === 'qti-choice-interaction') {
      const q = addQ(el, { kind: 'choice', max: +(el.getAttribute('max-choices') ?? 1), shuffle: el.getAttribute('shuffle') === 'true', prompt: (qkids(el).find((c) => c.localName === 'qti-prompt')?.textContent || '').trim(), opts: [] });
      for (const c of qkids(el).filter((c) => c.localName === 'qti-simple-choice')) {
        const o = { id: c.getAttribute('identifier'), text: [...c.childNodes].filter((x) => x.nodeType === 3 || (x.nodeType === 1 && !/feedback/.test(x.localName))).map((x) => x.textContent).join('').replace(/\s+/g, ' ').trim(), fb: [] };
        for (const f of qkids(c).filter((x) => x.localName === 'qti-feedback-inline' || x.localName === 'qti-feedback-block')) { const fb = readFb(f, f.localName === 'qti-feedback-inline' ? 'inline' : 'block'); fb.inChoice = { rid: q.rid, oid: o.id }; it.fbs[fb.fid] = fb; o.fb.push(fb.fid); }
        q.opts.push(o);
      }
      it.body.push({ t: 'q', rid: q.rid });
    } else if (n === 'p' && el.getElementsByTagNameNS(QTI_NS, 'text-entry-interaction').length + el.getElementsByTagNameNS(QTI_NS, 'qti-text-entry-interaction').length) {
      const ie = [...el.children].find((c) => c.localName === 'qti-text-entry-interaction');
      const parts = [...el.childNodes]; const i = parts.indexOf(ie);
      const q = addQ(ie, { kind: 'text', before: parts.slice(0, i).map((x) => x.textContent).join('').replace(/\s+/g, ' ').trimStart(), after: parts.slice(i + 1).map((x) => x.textContent).join('').replace(/\s+/g, ' ').trimEnd(), len: ie.getAttribute('expected-length') || '' });
      it.body.push({ t: 'q', rid: q.rid });
    } else if (n === 'p' && [...el.children].some((c) => c.localName === 'qti-end-attempt-interaction')) {
      const ie = [...el.children].find((c) => c.localName === 'qti-end-attempt-interaction');
      const q = addQ(ie, { kind: 'hint', title: ie.getAttribute('title') || 'Show hint', before: [...el.childNodes].filter((x) => x !== ie).map((x) => x.textContent).join('').replace(/\s+/g, ' ').trim(), countAttempt: ie.getAttribute('count-attempt') });
      it.body.push({ t: 'q', rid: q.rid });
    } else if (n === 'qti-feedback-block') {
      const fb = readFb(el, 'block'); it.fbs[fb.fid] = fb; it.body.push({ t: 'fb', fid: fb.fid });
    } else {
      it.body.push({ t: 'p', tag: n, text: el.textContent.replace(/\s+/g, ' ').trim() });
    }
  }
  for (const m of qkids(root).filter((c) => c.localName === 'qti-modal-feedback')) { const fb = readFb(m, 'modal'); it.fbs[fb.fid] = fb; it.modals.push(fb.fid); }
  // points per question from the file's score rules (n of ADR 0029 §2); default 1
  const rp = qkids(root).find((c) => c.localName === 'qti-response-processing');
  if (rp) {
    for (const s of rp.getElementsByTagNameNS(QTI_NS, 'qti-set-outcome-value')) {
      if (s.getAttribute('identifier') !== 'SCORE') continue;
      const cond = s.parentElement; const x = cond && cond.localName === 'qti-response-if' ? qkids(cond)[0] : null;
      const m = x && x.localName === 'qti-match' ? qkids(x).find((c) => c.localName === 'qti-variable') : null;
      const bv = qkids(s)[0] && [...qkids(s)[0].children].find((c) => c.localName === 'qti-base-value');
      if (m && bv) pointsOf[m.getAttribute('identifier')] = +bv.textContent;
    }
  }
  for (const q of it.qs) if (pointsOf[q.rid] > 0) q.points = pointsOf[q.rid];
  // conditions
  for (const fb of Object.values(it.fbs)) { fb.cond = condOfMark(it, fb.out, fb.v); }
  // recognise the scoring layer
  const tpl = rp && rp.getAttribute('template');
  if (!rp) it.mode = 'none';
  else if (tpl) it.mode = /match_correct/.test(tpl) && !qkids(rp).length ? 'template' : 'custom';
  else {
    const std = standardRules(it);
    it.mode = std && normRules(rulesXml(std, '')) === normRules(rulesXml(readRules(rp), '')) ? 'standard' : 'custom';
  }
  if (it.mode === 'template' && !templateFits(it)) it.mode = 'custom';
  if (it.mode === 'custom') { it.rules = readRules(rp); it.template = tpl || ''; for (const fb of Object.values(it.fbs)) fb.cond = { t: 'custom', out: fb.out, v: fb.v }; }
  return it;
}
const normRules = (s) => s.replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim();

// --- the standard form ---------------------------------------------------------------------------------------
const scoredQs = (it) => it.qs.filter((q) => q.kind !== 'hint' && q.correct.length);
const hintQs = (it) => it.qs.filter((q) => q.kind === 'hint');
const allFbs = (it) => Object.values(it.fbs);
const matchX = (rid) => E('match', [V(rid), E('correct', [], { identifier: rid })]);
function templateFits(it) {
  const s = scoredQs(it);
  return !it.adaptive && it.qs.length === 1 && s.length === 1 && s[0].rid === 'RESPONSE' && s[0].points === 1 && !allFbs(it).length;
}
/** Marks of the feedback objects that the standard form must set, in a fixed order. */
function usedMarks(it) {
  const fbs = allFbs(it);
  const has = (pred) => fbs.some((f) => f.cond && pred(f.cond));
  const marks = [];
  for (const q of it.qs.filter((q) => q.kind !== 'hint')) {
    for (const t of ['right', 'wrong', 'empty']) if (has((c) => c.t === t && c.rid === q.rid)) marks.push({ t, rid: q.rid });
    if (has((c) => c.t === 'chose' && c.rid === q.rid)) marks.push({ t: 'chose', rid: q.rid });
  }
  const ns = (t) => [...new Set(fbs.filter((f) => f.cond && f.cond.t === t).map((f) => +f.cond.n))].sort((a, b) => a - b);
  for (const n of ns('atLeast')) marks.push({ t: 'atLeast', n });
  for (const n of ns('below')) marks.push({ t: 'below', n });
  return marks;
}
const addMark = (id) => SET('FEEDBACK', E('multiple', [V('FEEDBACK'), BV('identifier', id)]));
function feedbackRules(it) {
  const marks = usedMarks(it); const out = [];
  const hasEmpty = (rid) => marks.some((m) => m.t === 'empty' && m.rid === rid);
  for (const m of marks) {
    const id = markOf(it, m).id;
    if (m.t === 'right') out.push(IF(matchX(m.rid), [addMark(id)]));
    if (m.t === 'wrong') out.push(IF(hasEmpty(m.rid) ? E('and', [E('not', [E('is-null', [V(m.rid)])]), E('not', [matchX(m.rid)])]) : E('or', [E('is-null', [V(m.rid)]), E('not', [matchX(m.rid)])]), [addMark(id)]));
    if (m.t === 'empty') out.push(IF(E('is-null', [V(m.rid)]), [addMark(id)]));
    if (m.t === 'chose') out.push(SET(`FEEDBACK_${m.rid}`, V(m.rid)));
    if (m.t === 'atLeast') out.push(IF(E('gte', [V('SCORE'), BV('float', fmtN(m.n))]), [addMark(id)]));
    if (m.t === 'below') out.push(IF(E('lt', [V('SCORE'), BV('float', fmtN(m.n))]), [addMark(id)]));
  }
  return out;
}
const noHintX = (it) => { const ors = hintQs(it).map((h) => E('or', [E('is-null', [V(h.rid)]), E('not', [V(h.rid)])])); return ors.length === 1 ? ors[0] : E('and', ors); };
/** ADR 0029 §2 (+ §2a with hint buttons, §2b feedback with the guard). Null when there is nothing to score. */
function standardRules(it) {
  const scored = scoredQs(it); const hints = hintQs(it);
  if (!scored.length && !hints.length) return null;
  const rules = [SET('SCORE', BV('float', '0'))];
  for (const q of scored) rules.push(IF(matchX(q.rid), [SET('SCORE', E('sum', [V('SCORE'), BV('float', fmtN(q.points))]))]));
  const fr = feedbackRules(it);
  if (hints.length && it.adaptive) {
    if (fr.length) rules.push(IF(noHintX(it), fr));
    for (const h of hints) {
      const id = `HINT_${h.rid}`;
      rules.push(IF(E('and', [V(h.rid), E('or', [E('is-null', [V('FEEDBACK')]), E('not', [E('member', [BV('identifier', id), V('FEEDBACK')])])])]), [addMark(id)]));
    }
    rules.push(IF(noHintX(it), [SET('completionStatus', BV('identifier', 'completed'))]));
  } else rules.push(...fr);
  return rules;
}
const maxScore = (it) => scoredQs(it).reduce((s, q) => s + q.points, 0);

// --- declarations the standard form needs ---------------------------------------------------------------------
function stdOutcomes(it) {
  const max = fmtN(maxScore(it));
  const outs = [
    { id: 'SCORE', a: { identifier: 'SCORE', cardinality: 'single', 'base-type': 'float', 'normal-maximum': scoredQs(it).length ? max : undefined }, def: ['0'] },
    { id: 'MAXSCORE', a: { identifier: 'MAXSCORE', cardinality: 'single', 'base-type': 'float' }, def: [max] },
  ];
  const needFb = usedMarks(it).some((m) => m.t !== 'chose') || (it.adaptive && hintQs(it).length) || allFbs(it).some((f) => f.cond.t === 'hint');
  if (needFb) outs.push({ id: 'FEEDBACK', a: { identifier: 'FEEDBACK', cardinality: 'multiple', 'base-type': 'identifier' }, def: null });
  for (const m of usedMarks(it).filter((m) => m.t === 'chose')) { const q = it.qs.find((x) => x.rid === m.rid); outs.push({ id: `FEEDBACK_${m.rid}`, a: { identifier: `FEEDBACK_${m.rid}`, cardinality: q.card, 'base-type': 'identifier' }, def: null }); }
  // feedback with a custom condition keeps the outcome it names, if the item declares it
  return outs;
}

// --- writing -------------------------------------------------------------------------------------------------
function fbAttrs(it, fb) {
  const m = markOf(it, fb.cond);
  return { 'outcome-identifier': m.out, identifier: m.id, 'show-hide': fb.kind === 'modal' || fb.sh === 'hide' ? fb.sh : 'show', title: fb.kind === 'modal' ? fb.title : undefined, ...fb.attrs, 'aria-live': fb.kind === 'modal' ? undefined : fb.live || undefined };
}
const parasXml = (text, ind) => (text.trim() ? text.split('\n').filter((l) => l.trim()) : ['']).map((l) => `${ind}<p>${esc(l)}</p>`).join('\n');
function fbXml(it, fb, ind) {
  if (fb.kind === 'inline') return `<qti-feedback-inline${attrStr(fbAttrs(it, fb))}>${esc(fb.text)}</qti-feedback-inline>`;
  const tag = fb.kind === 'modal' ? 'qti-modal-feedback' : 'qti-feedback-block';
  return `${ind}<${tag}${attrStr(fbAttrs(it, fb))}>\n${ind}  <qti-content-body>\n${parasXml(fb.text, ind + '    ')}\n${ind}  </qti-content-body>\n${ind}</${tag}>`;
}
function writeItem(it) {
  const L = ['<?xml version="1.0" encoding="UTF-8"?>'];
  L.push(`<qti-assessment-item xmlns="${QTI_NS}"\n    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"\n    xsi:schemaLocation="${QTI_NS} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd"\n    identifier="${esc(it.id)}" title="${esc(it.title)}"\n    adaptive="${it.adaptive}" time-dependent="false" xml:lang="${esc(it.lang)}">`);
  for (const q of it.qs) {
    const corr = q.correct.length ? `\n    <qti-correct-response>\n${q.correct.map((v) => `      <qti-value>${esc(v)}</qti-value>`).join('\n')}\n    </qti-correct-response>\n  ` : '';
    L.push(`  <qti-response-declaration identifier="${esc(q.rid)}" cardinality="${q.card}" base-type="${q.bt}"${corr ? `>${corr}</qti-response-declaration>` : '/>'}`);
  }
  const outs = it.mode === 'custom' ? it.outs : stdOutcomes(it);
  for (const o of outs) L.push(o.def ? `  <qti-outcome-declaration${attrStr(o.a)}>\n    <qti-default-value>\n${o.def.map((v) => `      <qti-value>${esc(v)}</qti-value>`).join('\n')}\n    </qti-default-value>\n  </qti-outcome-declaration>` : `  <qti-outcome-declaration${attrStr(o.a)}/>`);
  L.push('  <qti-item-body>');
  for (const b of it.body) {
    if (b.t === 'p') L.push(`    <${b.tag || 'p'}>${esc(b.text)}</${b.tag || 'p'}>`);
    else if (b.t === 'fb') L.push(fbXml(it, it.fbs[b.fid], '    '));
    else {
      const q = it.qs.find((x) => x.rid === b.rid);
      if (q.kind === 'choice') {
        L.push(`    <qti-choice-interaction response-identifier="${esc(q.rid)}" max-choices="${q.max}"${q.shuffle ? ' shuffle="true"' : ''}>`);
        if (q.prompt) L.push(`      <qti-prompt>${esc(q.prompt)}</qti-prompt>`);
        for (const o of q.opts) L.push(`      <qti-simple-choice identifier="${esc(o.id)}">${esc(o.text)}${o.fb.map((f) => ' ' + fbXml(it, it.fbs[f], '')).join('')}</qti-simple-choice>`);
        L.push('    </qti-choice-interaction>');
      } else if (q.kind === 'text') L.push(`    <p>${esc(q.before)}<qti-text-entry-interaction response-identifier="${esc(q.rid)}"${q.len ? ` expected-length="${esc(q.len)}"` : ''}/>${esc(q.after)}</p>`);
      else L.push(`    <p>${esc(q.before)}${q.before ? ' ' : ''}<qti-end-attempt-interaction response-identifier="${esc(q.rid)}" title="${esc(q.title)}" count-attempt="false"/></p>`);
    }
  }
  L.push('  </qti-item-body>');
  const rules = it.mode === 'custom' ? it.rules : it.mode === 'template' ? null : standardRules(it);
  if (it.mode === 'template') L.push(`  <qti-response-processing template="${RPT}"/>`);
  else if (it.mode === 'custom' && it.template && !rules.length) L.push(`  <qti-response-processing template="${esc(it.template)}"/>`);
  else if (rules && rules.length) L.push(`  <qti-response-processing>\n${rulesXml(rules, '    ')}\n  </qti-response-processing>`);
  for (const f of it.modals) L.push(fbXml(it, it.fbs[f], '  '));
  L.push('</qti-assessment-item>');
  return L.join('\n') + '\n';
}
/** After a change: which layer writes the response processing (ADR 0029 §1, ADR 0014). Returns a notice or null. */
function settleMode(it) {
  if (it.mode === 'custom') return null;
  if (templateFits(it)) { if (it.mode !== 'template') { const was = it.mode; it.mode = 'template'; return was === 'standard' ? 'template-back' : null; } return null; }
  if (it.mode === 'template') { it.mode = 'standard'; return 'template-out'; }
  it.mode = standardRules(it) ? 'standard' : 'none';
  return null;
}

// --- plain language --------------------------------------------------------------------------------------------
const qNum = (it, rid) => it.qs.filter((q) => q.kind !== 'hint').findIndex((q) => q.rid === rid) + 1;
const qName = (it, rid) => { const q = it.qs.find((x) => x.rid === rid); if (!q) return rid; if (q.kind === 'hint') return `the hint button “${q.title}”`; return it.qs.filter((x) => x.kind !== 'hint').length > 1 ? `question ${qNum(it, rid)}` : 'the question'; };
const optText = (it, rid, oid) => { const q = it.qs.find((x) => x.rid === rid); const o = q && q.opts && q.opts.find((x) => x.id === oid); return o ? o.text : oid; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** "shown when …" in plain words. */
function condText(it, c) {
  switch (c.t) {
    case 'right': return `${qName(it, c.rid)} is answered right`;
    case 'wrong': return usedMarks(it).some((m) => m.t === 'empty' && m.rid === c.rid) ? `${qName(it, c.rid)} is answered wrong` : `${qName(it, c.rid)} is wrong or not answered`;
    case 'empty': return `${qName(it, c.rid)} is not answered`;
    case 'chose': return `the student chose “${optText(it, c.rid, c.v)}”`;
    case 'atLeast': return `the total score is at least ${fmtN(c.n)}`;
    case 'below': return `the total score is below ${fmtN(c.n)}`;
    case 'hint': return `the student asks for the hint (“${it.qs.find((q) => q.rid === c.rid).title}”)`;
    default: return `the rules put ${c.v} in ${c.out}`;
  }
}
function fbLabel(it, fb) {
  const where = fb.kind === 'modal' ? 'Pop-up after submitting' : fb.inChoice ? `Feedback in answer “${optText(it, fb.inChoice.rid, fb.inChoice.oid)}”` : 'Feedback';
  return `${where}, ${fb.sh === 'hide' ? 'hidden' : 'shown'} when ${condText(it, fb.cond)}`;
}
/** The situations an author can pick from, built from the item (the "When?" list). */
function situations(it, ctx = {}) {
  const out = [];
  const qs = it.qs.filter((q) => q.kind !== 'hint');
  for (const q of qs) {
    const g = qs.length > 1 ? `Question ${qNum(it, q.rid)}` : 'The question';
    const ok = q.correct.length > 0;
    const why = ok ? '' : 'This question has no correct answer yet. Mark one first (Ctrl+Enter on the answer).';
    out.push({ g, c: { t: 'right', rid: q.rid }, label: `${cap(qName(it, q.rid))} is answered right`, off: why });
    out.push({ g, c: { t: 'wrong', rid: q.rid }, label: `${cap(qName(it, q.rid))} is wrong or not answered`, off: why });
    out.push({ g, c: { t: 'empty', rid: q.rid }, label: `${cap(qName(it, q.rid))} is not answered`, off: '' });
    if (q.kind === 'choice') for (const o of q.opts) out.push({ g, c: { t: 'chose', rid: q.rid, v: o.id }, label: `The student chose “${o.text}”`, off: '' });
  }
  const max = maxScore(it);
  out.push({ g: 'Total score', c: { t: 'atLeast', n: ctx.n ?? (max > 1 ? max : 1) }, label: 'The total score is at least …', off: max ? '' : 'No question gives points yet.' });
  out.push({ g: 'Total score', c: { t: 'below', n: ctx.n ?? (max > 1 ? max : 1) }, label: 'The total score is below …', off: max ? '' : 'No question gives points yet.' });
  for (const h of hintQs(it)) out.push({ g: 'Hints', c: { t: 'hint', rid: h.rid }, label: `The student asks for the hint “${h.title}”`, off: '' });
  return out;
}
const sameCond = (a, b) => a.t === b.t && (a.rid || '') === (b.rid || '') && (a.v || '') === (b.v || '') && (a.out || '') === (b.out || '') && (a.n === undefined || +a.n === +b.n);

// --- example students: response sets that the item session runs ----------------------------------------------------
const wrongOf = (q) => q.kind === 'choice' ? (q.opts.find((o) => !q.correct.includes(o.id)) || {}).id : q.bt === 'float' || q.bt === 'integer' ? String(+q.correct[0] + 10) : 'xyz';
const rightOf = (q) => (q.kind === 'choice' ? (q.card === 'single' ? q.correct[0] : q.correct.slice()) : q.correct[0]);
const ansText = (it, q, v) => (v === null || v === undefined ? '—' : q.kind === 'choice' ? [].concat(v).map((x) => optText(it, q.rid, x)).join(', ') : String(v));
function exampleStudents(it) {
  const qs = it.qs.filter((q) => q.kind !== 'hint'); const hints = hintQs(it);
  const base = {}; for (const q of qs) base[q.rid] = q.correct.length ? rightOf(q) : null;
  const list = [];
  const add = (key, name, attempts) => {
    const sig = JSON.stringify(attempts);
    const dup = list.find((s) => JSON.stringify(s.attempts) === sig);
    if (dup) { if (!dup.alias.includes(name)) dup.alias.push(name); return; }
    list.push({ key, name, alias: [], attempts });
  };
  const fin = (r) => (hints.length && it.adaptive ? [r] : [r]);
  const scored = qs.filter((q) => q.correct.length);
  if (scored.length) add('right', 'All right', fin({ ...base }));
  for (const q of scored) add('wrong-' + q.rid, qs.length > 1 ? `Question ${qNum(it, q.rid)} wrong` : 'Wrong', fin({ ...base, [q.rid]: q.card === 'single' || q.kind !== 'choice' ? wrongOf(q) : [wrongOf(q)] }));
  for (const q of qs.filter((q) => q.kind === 'choice' && allFbs(it).some((f) => f.cond.t === 'chose' && f.cond.rid === q.rid)))
    for (const o of q.opts) add('chose-' + q.rid + '-' + o.id, `Chose ${o.text}`, fin({ ...base, [q.rid]: q.card === 'single' ? o.id : [o.id] }));
  const none = {}; for (const q of qs) none[q.rid] = null;
  add('none', 'Nothing answered', fin(none));
  for (const h of hints) {
    add('hint-' + h.rid, 'Asked for the hint', [{ ...none, [h.rid]: true }]);
    if (scored.length) add('hint-right-' + h.rid, 'Hint, then right', [{ ...none, [h.rid]: true }, { ...base }]);
    for (const q of scored.slice(0, 1)) add('hint-wrong-' + h.rid, 'Hint, then wrong', [{ ...none, [h.rid]: true }, { ...base, [q.rid]: q.card === 'single' || q.kind !== 'choice' ? wrongOf(q) : [wrongOf(q)] }]);
  }
  for (const s of it.kept || []) add(s.key, s.name, s.attempts);
  return list;
}
/** Responses in the app's terms → engine values. Hint buttons that were not pressed are false (ADR 0033 nr. 2). */
function toValues(it, resp) {
  const vals = {};
  for (const q of it.qs) {
    const v = resp[q.rid];
    if (q.kind === 'hint') { vals[q.rid] = QtiRp.single('boolean', v === true); continue; }
    if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) { vals[q.rid] = null; continue; }
    if (q.card === 'single') vals[q.rid] = QtiRp.single(q.bt, q.bt === 'float' || q.bt === 'integer' ? +v : v);
    else vals[q.rid] = QtiRp.container(q.card, q.bt, [].concat(v));
  }
  return vals;
}
const memo = new Map();
/** Runs a student through the real item session; returns the outcomes after every attempt. */
function runStudent(it, st, xml = writeItem(it)) {
  const key = xml + '\u0000' + JSON.stringify(st.attempts);
  if (memo.has(key)) return memo.get(key);
  const session = QtiRp.createItemSession(QtiRp.parseXml(xml).root, { maxAttempts: 0 });
  const steps = [];
  for (const a of st.attempts) { if (session.state === 'closed') break; const r = session.submit(toValues(it, a)); steps.push({ outcomes: r.outcomes, counted: r.counted, closed: r.closed, status: session.completionStatus, num: session.numAttempts }); }
  const res = { steps, last: steps[steps.length - 1] };
  if (memo.size > 400) memo.clear();
  memo.set(key, res); return res;
}
const hasVal = (v, id) => !!v && (v.cardinality === 'single' ? String(v.value) === id : Array.isArray(v.value) && v.value.map(String).includes(id));
/** Is this feedback visible with these outcomes (info§5.49/§5.93: show-hide)? */
const fbVisible = (it, fb, outcomes) => { const m = markOf(it, fb.cond); const hit = hasVal(outcomes[m.out], m.id); return fb.sh === 'hide' ? !hit : hit; };
const fmtVal = (v) => (v === null || v === undefined ? 'NULL' : v.cardinality === 'single' ? QtiRp.formatScalar(v.baseType, v.value) : '[' + v.value.map((x) => QtiRp.formatScalar(v.baseType, x)).join(', ') + ']');

if (typeof module !== 'undefined') module.exports = {};
