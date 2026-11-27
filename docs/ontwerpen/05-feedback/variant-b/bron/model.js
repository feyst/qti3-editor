// ---------- model: item, feedback objects, the recognisable rule forms, XML, engine ----------
let NID = 0;
const nid = () => 'n' + (++NID);
const clone = (x) => JSON.parse(JSON.stringify(x));
const escX = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function initItem() {
  return {
    title: 'Leaves and light', ident: 'leaves-and-light', adaptive: false, own: false,
    qs: [
      { rid: 'RESPONSE_1', n: 1, type: 'choice', prompt: 'Which gas does a leaf take in to make sugar?', choices: [['A', 'Nitrogen'], ['B', 'Oxygen'], ['C', 'Carbon dioxide']], correct: 'C' },
      { rid: 'RESPONSE_2', n: 2, type: 'num', prompt: 'At what temperature (°C) did the plant grow best?', correct: '21.5', tol: 0.5, hint: null },
    ],
    fbs: [], // { id, kind: modal|block|inline, when: {t, q, choice, n, hint, out, val}, text, title, showHide, at: {q, choice} }
  };
}
const Q = (rid) => S.item.qs.find((q) => q.rid === rid);
const F = (id) => S.item.fbs.find((f) => f.id === id);

// ---- the "when" of a feedback object, and what it means in QTI ----
// right/wrong/score/hint use the outcome FEEDBACK (identifier, multiple); "this answer" uses FB_<rid>
// (identifier, single) = the chosen answer, so the block's identifier is simply the choice's identifier.
function binding(w) {
  if (w.t === 'right') return { out: 'FEEDBACK', id: `Q${Q(w.q).n}_RIGHT` };
  if (w.t === 'wrong') return { out: 'FEEDBACK', id: `Q${Q(w.q).n}_WRONG` };
  if (w.t === 'allright') return { out: 'FEEDBACK', id: 'ALL_RIGHT' };
  if (w.t === 'score') return { out: 'FEEDBACK', id: `SCORE_AT_LEAST_${String(w.n).replace('.', '_')}` };
  if (w.t === 'hint') return { out: 'FEEDBACK', id: `HINT_${Q(w.q).hint.rid}` };
  if (w.t === 'answer') return { out: `FB_${w.q}`, id: w.choice };
  return { out: w.out, id: w.val }; // own: chosen by an expert in Properties
}
function whenSay(w) {
  const q = w.q ? Q(w.q) : null;
  switch (w.t) {
    case 'right': return `the answer to question ${q.n} is right`;
    case 'wrong': return `the answer to question ${q.n} is wrong or empty`;
    case 'allright': return 'every question is right';
    case 'answer': return `the student picks “${q.choices.find((c) => c[0] === w.choice)[1]}” in question ${q.n}`;
    case 'score': return `the score is at least ${w.n}`;
    case 'hint': return `the student asks for the hint “${q.hint.title}”`;
    default: return `${w.out} contains ${w.val || '…'} (own rule)`;
  }
}
const kindSay = { modal: 'After submitting', block: 'In the text', inline: 'Next to the answer' };

// ---- expressions and rules (same shapes as the step 4 editor) ----
const E = {
  v: (id) => ({ op: 'qti-variable', at: { identifier: id } }),
  cor: (id) => ({ op: 'qti-correct', at: { identifier: id } }),
  b: (bt, v) => ({ op: 'qti-base-value', at: { 'base-type': bt }, v: String(v) }),
  op: (op, a, at = {}) => ({ op, a, at }),
};
const isRight = (q) => q.type === 'num'
  ? E.op('qti-equal', [E.cor(q.rid), E.v(q.rid)], { 'tolerance-mode': 'absolute', tolerance: String(q.tol) })
  : E.op('qti-match', [E.v(q.rid), E.cor(q.rid)]);
const addFb = (id) => ({ k: 'set', out: 'FEEDBACK', e: E.op('qti-multiple', [E.v('FEEDBACK'), E.b('identifier', id)]) });
const cond = (test, body, els) => ({ k: 'cond', test, body, els });
const hints = () => S.item.qs.filter((q) => q.hint).map((q) => q.hint);

function scoringRules() {
  const rs = [{ k: 'set', out: 'SCORE', e: E.b('float', 0), g: 'score' }];
  S.item.qs.forEach((q) => rs.push({ ...cond(isRight(q), [{ k: 'set', out: 'SCORE', e: E.op('qti-sum', [E.v('SCORE'), E.b('float', 1)]) }]), g: 'score' }));
  return rs;
}
// The feedback group: one rule per distinct "when", in a fixed order (recognisable, ADR 0014).
function feedbackRules() {
  const whens = []; const seen = new Set();
  S.item.fbs.forEach((f) => { if (f.when.t === 'hint' || f.when.t === 'own') return; const key = f.when.t === 'answer' ? 'answer:' + f.when.q : JSON.stringify(binding(f.when)); if (!seen.has(key)) { seen.add(key); whens.push(f.when); } });
  const order = { right: 0, wrong: 1, allright: 2, score: 3, answer: 4 };
  whens.sort((a, b) => order[a.t] - order[b.t]);
  const rs = [];
  whens.forEach((w) => {
    const b = binding(w);
    if (w.t === 'right') rs.push(cond(isRight(Q(w.q)), [addFb(b.id)]));
    if (w.t === 'wrong') { const q = Q(w.q); rs.push(cond(E.op('qti-or', [E.op('qti-is-null', [E.v(q.rid)]), E.op('qti-not', [isRight(q)])]), [addFb(b.id)])); }
    if (w.t === 'allright') rs.push(cond(E.op('qti-and', S.item.qs.map(isRight)), [addFb(b.id)]));
    if (w.t === 'score') rs.push(cond(E.op('qti-gte', [E.v('SCORE'), E.b('float', w.n)]), [addFb(b.id)]));
    if (w.t === 'answer') rs.push({ k: 'set', out: b.out, e: E.v(w.q) });
  });
  rs.forEach((r) => { r.g = 'fb'; });
  if (!rs.length) return rs;
  if (!S.item.adaptive) return rs;
  // Adaptive (hint form, ADR 0029 §2a): a hint request also runs the response processing. Without a
  // guard it would show "wrong" feedback for the empty answers. So feedback only on a real
  // submission; that submission also finishes the item, so right/wrong feedback cannot go stale.
  return [{ ...cond(notHint(), rs), g: 'fb', guard: true }];
}
const notHint = () => { const hs = hints(); const one = (h) => E.op('qti-or', [E.op('qti-is-null', [E.v(h.rid)]), E.op('qti-not', [E.v(h.rid)])]); return hs.length === 1 ? one(hs[0]) : E.op('qti-and', hs.map(one)); };
function hintRules() {
  if (!S.item.adaptive) return [];
  const rs = hints().map((h) => ({ ...cond(E.op('qti-and', [E.v(h.rid), E.op('qti-or', [E.op('qti-is-null', [E.v('FEEDBACK')]), E.op('qti-not', [E.op('qti-member', [E.b('identifier', `HINT_${h.rid}`), E.v('FEEDBACK')])])])]), [addFb(`HINT_${h.rid}`)]), g: 'hint' }));
  rs.push({ ...cond(notHint(), [{ k: 'set', out: 'completionStatus', e: E.b('identifier', 'completed') }]), g: 'finish' });
  return rs;
}
const allRules = () => [...(S.item.own ? S.ownScoring : scoringRules()), ...feedbackRules(), ...hintRules()];
const outcomesUsed = () => { const o = new Set(); S.item.fbs.forEach((f) => o.add(binding(f.when).out)); if (S.item.adaptive) o.add('FEEDBACK'); return o; };

// ---- formulas (ADR 0034: one canonical notation) and sentences ----
const FN = (op) => op.replace(/^qti-/, '').replace(/-/g, '_').toUpperCase();
function formula(e) {
  if (e.op === 'qti-variable') return e.at.identifier;
  if (e.op === 'qti-base-value') return e.at['base-type'] === 'identifier' ? `"${e.v}"` : e.v;
  if (e.op === 'qti-correct') return `CORRECT(${e.at.identifier})`;
  const at = Object.entries(e.at || {}).map(([k, v]) => `, ${k}: ${v}`).join('');
  return `${FN(e.op)}(${(e.a || []).map(formula).join(', ')}${at})`;
}
function sayE(e) {
  const A = e.a || [];
  const qOf = (x) => x && x.at && Q(x.at.identifier);
  switch (e.op) {
    case 'qti-match': if (qOf(A[0]) && A[1].op === 'qti-correct') return `question ${qOf(A[0]).n} is right`; break;
    case 'qti-equal': if (A[0].op === 'qti-correct' && qOf(A[1])) return `question ${qOf(A[1]).n} is right (± ${e.at.tolerance})`; break;
    case 'qti-or': if (A.length === 2 && A[0].op === 'qti-is-null' && A[1].op === 'qti-not' && qOf(A[0].a[0])) return `question ${qOf(A[0].a[0]).n} is wrong or empty`; if (A.length === 2 && A[0].op === 'qti-is-null' && A[1].op === 'qti-not' && A[0].a[0].at.identifier.startsWith('HINT')) return 'the student did not ask for a hint'; return A.map(say).join(' or ');
    case 'qti-and': if (A[0] && A[0].op === 'qti-variable' && A[0].at.identifier.startsWith('HINT')) return 'the student asks for the hint, for the first time'; return '(' + A.map(say).join(') and (') + ')';
    case 'qti-gte': return `${sayE(A[0])} is at least ${sayE(A[1])}`;
    case 'qti-variable': return qOf(e) ? `the answer to question ${qOf(e).n}` : e.at.identifier;
    case 'qti-base-value': return e.v;
    case 'qti-not': return `not (${sayE(A[0])})`;
    case 'qti-is-null': return `${sayE(A[0])} is empty`;
  }
  return formula(e);
}
function ruleSay(r) {
  if (r.k === 'set') {
    if (r.forget) return 'Forget the feedback of the previous attempt (hints stay)';
    if (r.out === 'FEEDBACK' && r.e.op === 'qti-multiple') return `Show feedback “${r.e.a[1].v}”`;
    if (r.out.startsWith('FB_')) return `Remember the answer to question ${Q(r.out.slice(3)).n}, to show its feedback`;
    if (r.out === 'completionStatus') return 'The item is finished';
    if (r.e.op === 'qti-sum') return `Add ${r.e.a[1].v} to ${r.out}`;
    return `${r.out} becomes ${sayE(r.e)}`;
  }
  return `If ${sayE(r.test)}: ${r.body.map(ruleSay).join('; ')}`;
}

// ---- XML ----
function exprXML(e, ind) {
  if (e.op === 'qti-base-value') return `${ind}<qti-base-value base-type="${e.at['base-type']}">${escX(e.v)}</qti-base-value>`;
  const at = Object.entries(e.at || {}).map(([k, v]) => ` ${k}="${escX(v)}"`).join('');
  if (!e.a || !e.a.length) return `${ind}<${e.op}${at}/>`;
  return `${ind}<${e.op}${at}>\n${e.a.map((x) => exprXML(x, ind + '  ')).join('\n')}\n${ind}</${e.op}>`;
}
function ruleXML(r, ind) {
  if (r.k === 'set') return `${ind}<qti-set-outcome-value identifier="${r.out}">\n${exprXML(r.e, ind + '  ')}\n${ind}</qti-set-outcome-value>`;
  return `${ind}<qti-response-condition>\n${ind}  <qti-response-if>\n${exprXML(r.test, ind + '    ')}\n${r.body.map((x) => ruleXML(x, ind + '    ')).join('\n')}\n${ind}  </qti-response-if>\n${ind}</qti-response-condition>`;
}
const fbAttrs = (f) => { const b = binding(f.when); return ` outcome-identifier="${b.out}" identifier="${escX(b.id)}" show-hide="${f.showHide}"`; };
function itemXML() {
  const I = '  '; const [q1, q2] = S.item.qs;
  const decl = [`${I}<qti-response-declaration identifier="${q1.rid}" cardinality="single" base-type="identifier">\n${I}  <qti-correct-response><qti-value>${q1.correct}</qti-value></qti-correct-response>\n${I}</qti-response-declaration>`,
    `${I}<qti-response-declaration identifier="${q2.rid}" cardinality="single" base-type="float">\n${I}  <qti-correct-response><qti-value>${q2.correct}</qti-value></qti-correct-response>\n${I}</qti-response-declaration>`,
    ...hints().map((h) => `${I}<qti-response-declaration identifier="${h.rid}" cardinality="single" base-type="boolean"/>`)];
  const outs = [`${I}<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="2">\n${I}  <qti-default-value><qti-value>0</qti-value></qti-default-value>\n${I}</qti-outcome-declaration>`,
    `${I}<qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float">\n${I}  <qti-default-value><qti-value>2</qti-value></qti-default-value>\n${I}</qti-outcome-declaration>`];
  const used = outcomesUsed();
  if (used.has('FEEDBACK')) outs.push(`${I}<qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/>`);
  S.item.qs.forEach((q) => { if (used.has(`FB_${q.rid}`)) outs.push(`${I}<qti-outcome-declaration identifier="FB_${q.rid}" cardinality="single" base-type="identifier"/>`); });
  S.item.fbs.filter((f) => f.when.t === 'own' && f.when.out && !['FEEDBACK'].includes(f.when.out) && !f.when.out.startsWith('FB_')).forEach((f) => { if (!outs.some((o) => o.includes(`"${f.when.out}"`))) outs.push(`${I}<qti-outcome-declaration identifier="${f.when.out}" cardinality="multiple" base-type="identifier"/>`); });
  const inl = (q, c) => S.item.fbs.filter((f) => f.kind === 'inline' && f.at.q === q.rid && f.at.choice === c).map((f) => ` <qti-feedback-inline${fbAttrs(f)}>${escX(f.text)}</qti-feedback-inline>`).join('');
  const blocks = (rid) => S.item.fbs.filter((f) => f.kind === 'block' && f.at.q === rid).map((f) => `${I}  <qti-feedback-block${fbAttrs(f)}>\n${I}    <qti-content-body><p>${escX(f.text)}</p></qti-content-body>\n${I}  </qti-feedback-block>`).join('\n');
  const b1 = blocks(q1.rid), b2 = blocks(q2.rid);
  const body = `${I}<qti-item-body>
${I}  <h2>${escX(S.item.title)}</h2>
${I}  <qti-choice-interaction response-identifier="${q1.rid}" max-choices="1">
${I}    <qti-prompt>${escX(q1.prompt)}</qti-prompt>
${q1.choices.map(([id, t]) => `${I}    <qti-simple-choice identifier="${id}">${escX(t)}${inl(q1, id)}</qti-simple-choice>`).join('\n')}
${I}  </qti-choice-interaction>${b1 ? '\n' + b1 : ''}
${I}  <p>${escX(q2.prompt)} <qti-text-entry-interaction response-identifier="${q2.rid}" expected-length="6"/> °C${q2.hint ? ` <qti-end-attempt-interaction response-identifier="${q2.hint.rid}" title="${escX(q2.hint.title)}" count-attempt="false"/>` : ''}</p>${b2 ? '\n' + b2 : ''}
${I}</qti-item-body>`;
  const rules = allRules();
  const rp = `${I}<qti-response-processing>\n${rules.map((r) => ruleXML(r, I + '  ')).join('\n')}\n${I}</qti-response-processing>`;
  const modals = S.item.fbs.filter((f) => f.kind === 'modal').map((f) => `${I}<qti-modal-feedback${fbAttrs(f)}${f.title ? ` title="${escX(f.title)}"` : ''}>\n${I}  <qti-content-body><p>${escX(f.text)}</p></qti-content-body>\n${I}</qti-modal-feedback>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="${S.item.ident}" title="${escX(S.item.title)}" adaptive="${S.item.adaptive}" time-dependent="false" xml:lang="en">
${decl.join('\n')}
${outs.join('\n')}
${body}
${rp}${modals ? '\n' + modals : ''}
</qti-assessment-item>
`;
}

// ---- the real engine: an item session per scenario ----
// answers: {RESPONSE_1: 'C'|null, RESPONSE_2: '21.7'|null}; steps: list of 'submit' | 'hint'
function runScenario(answers, steps = ['submit']) {
  const doc = QtiEngine.parseItem(itemXML());
  const ses = QtiEngine.createItemSession(doc.root, { maxAttempts: 0 });
  const rs = (hint) => { const r = {}; const [q1, q2] = S.item.qs; r[q1.rid] = answers[q1.rid] ? { cardinality: 'single', baseType: 'identifier', value: answers[q1.rid] } : null; r[q2.rid] = answers[q2.rid] !== '' && answers[q2.rid] != null ? { cardinality: 'single', baseType: 'float', value: +answers[q2.rid] } : null; hints().forEach((h) => { r[h.rid] = { cardinality: 'single', baseType: 'boolean', value: !!hint }; }); return r; };
  let last = null; const log = [];
  for (const st of steps) { last = ses.submit(rs(st === 'hint')); log.push({ step: st, outcomes: last.outcomes, closed: last.closed }); }
  return { outcomes: last ? last.outcomes : ses.outcomes, log, completion: ses.completionStatus };
}
function visibleIn(outcomes, f) {
  const b = binding(f.when); const v = outcomes[b.out];
  const has = !!v && (v.cardinality === 'single' ? v.value === b.id : v.value.includes(b.id));
  return f.showHide === 'show' ? has : !has;
}
