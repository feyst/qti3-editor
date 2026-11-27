// Step 8, variant B "The test as an outline". Model, XML and the run-through.
// Scores are worked out only by the app's engine (QtiEngine: createItemSession, createTestEnvironment,
// runOutcomeProcessing, evaluateRuleCondition). The run-through only walks the test (selection,
// order, jumps); every number in it comes from the engine.
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const XSD = 'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd';
const escX = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- the package: questions ----------
const BANK = [
  ['q01', 'Half of 8', 'What is half of 8?', ['4', '2', '6']],
  ['q02', 'A quarter of 12', 'What is a quarter of 12?', ['3', '4', '6']],
  ['q03', 'Which is bigger?', 'Which is bigger: 1/2 or 1/3?', ['1/2', '1/3', 'They are equal']],
  ['q04', 'Simplify 4/8', 'Simplify 4/8.', ['1/2', '2/4', '4/8']],
  ['q05', 'Add quarters', 'What is 1/4 + 1/4?', ['1/2', '2/8', '1/8']],
  ['q06', 'Shaded part', 'Three of four parts are shaded. Which fraction is shaded?', ['3/4', '1/4', '4/3']],
  ['q07', 'Order fractions', 'Which is the smallest?', ['1/5', '1/3', '1/2']],
  ['q08', 'A third of 9', 'What is a third of 9?', ['3', '6', '27']],
  ['q09', 'Mixed number', 'Write 5/2 as a mixed number.', ['2 1/2', '5 1/2', '2 1/5']],
  ['q10', 'Half as a decimal', 'Write 1/2 as a decimal.', ['0.5', '0.2', '1.2']],
  ['q11', '25 percent', 'What is 25% as a fraction?', ['1/4', '1/25', '2/5']],
  ['q12', 'Number line', 'Which fraction is halfway between 0 and 1?', ['1/2', '1/4', '2/1']],
].map(([id, title, prompt, ch]) => ({ id, title, prompt, choices: ch, points: 1 }));
function bankItem(id) { return BANK.find((b) => b.id === id); }
function makeBank60() {
  const topics = ['Halves', 'Quarters', 'Compare', 'Simplify', 'Add', 'Decimals'];
  const out = [];
  topics.forEach((t, s) => { for (let i = 1; i <= 10; i++) { const n = s * 10 + i; out.push({ id: `b${String(n).padStart(2, '0')}`, title: `${t} ${i}`, prompt: `${t}: question ${i}.`, choices: ['Right', 'Wrong', 'Also wrong'], points: i % 5 === 0 ? 2 : 1 }); } });
  return out;
}
function questionXML(b) {
  const max = b.points;
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${NS} ${XSD}" identifier="${b.id}" title="${escX(b.title)}" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="${max}">
    <qti-default-value><qti-value>0</qti-value></qti-default-value>
  </qti-outcome-declaration>
  <qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float">
    <qti-default-value><qti-value>${max}</qti-value></qti-default-value>
  </qti-outcome-declaration>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>${escX(b.prompt)}</qti-prompt>
${b.choices.map((c, i) => `      <qti-simple-choice identifier="${'ABC'[i]}">${escX(c)}</qti-simple-choice>`).join('\n')}
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">${max}</qti-base-value></qti-set-outcome-value>
      </qti-response-if>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>`;
}

// ---------- the test: a flat outline, like Word's outline view ----------
// Rows: part (level 0), sec (lvl 1..n), item (belongs to the nearest heading above it).
const ISC = [
  // key, attribute, label, default, kind
  ['tries', 'max-attempts', 'Tries per question', 1, 'tries'],
  ['fb', 'show-feedback', 'Show feedback after the last try', false, 'bool'],
  ['review', 'allow-review', 'Let students look back', true, 'bool'],
  ['sol', 'show-solution', 'Show the correct answer', false, 'bool'],
  ['comment', 'allow-comment', 'Let students add a comment', false, 'bool'],
  ['skip', 'allow-skipping', 'Let students skip a question', true, 'bool'],
  ['validate', 'validate-responses', 'Check the answer is complete before handing in', false, 'bool'],
];
function newTest() {
  return {
    id: 'fractions-check', title: 'Fractions check-up', time: {}, rows: [
      { k: 'part', id: 'P1', title: 'Part 1', nav: 'linear', sub: 'individual', isc: {}, time: {}, pre: [], br: [] },
      newSection('A', 1),
    ],
    score: { mode: 'sum', fb: [] }, bank: BANK,
  };
}
function newSection(letter, lvl) { return { k: 'sec', lvl, id: letter, title: `Section ${letter}`, visible: true, required: false, fixed: false, keep: true, pick: 0, repl: false, shuffle: false, isc: {}, time: {}, pre: [], br: [], collapsed: false }; }
function newRef(T, itemId) {
  const used = new Set(T.rows.filter((r) => r.k !== 'part' || true).map((r) => r.id || r.ref));
  let ref = itemId, n = 2; while (used.has(ref)) ref = `${itemId}-${n++}`; // ADR 0015: a second copy gets its own identifier
  return { k: 'item', ref, item: itemId, required: false, fixed: false, cat: [], weight: '', isc: {}, time: {}, pre: [], br: [], map: [], tdef: [] };
}
const rowId = (r) => (r.k === 'item' ? r.ref : r.id);

// tree with parent links (index into rows)
function buildTree(T) {
  const parts = []; let part = null; let stack = [];
  T.rows.forEach((r, i) => {
    if (r.k === 'part') { part = { row: r, i, kids: [], parent: null }; parts.push(part); stack = []; return; }
    if (!part) return;
    if (r.k === 'sec') { while (stack.length && stack[stack.length - 1].row.lvl >= r.lvl) stack.pop(); const parent = stack[stack.length - 1] || part; const n = { row: r, i, kids: [], parent }; parent.kids.push(n); stack.push(n); return; }
    const parent = stack[stack.length - 1] || part; parent.kids.push({ row: r, i, kids: [], parent });
  });
  return parts;
}
function nodeIndex(T) { const m = new Map(); const walk = (n) => { m.set(n.i, n); n.kids.forEach(walk); }; buildTree(T).forEach(walk); return m; }
function ancestors(T, i) { const n = nodeIndex(T).get(i); const out = []; let p = n && n.parent; while (p) { out.push(p); p = p.parent; } return out; }
function partOf(T, i) { const a = [nodeIndex(T).get(i), ...ancestors(T, i)]; return a.find((n) => n && n.row.k === 'part'); }
const LVLNAME = (r) => (r.k === 'part' ? r.title : r.k === 'sec' ? r.title : r.ref);
// effective item session control: the nearest level wins (info§7.19)
function effIsc(T, i, key) {
  const def = ISC.find((x) => x[0] === key)[3];
  const chain = [nodeIndex(T).get(i), ...ancestors(T, i)].filter(Boolean);
  for (const n of chain) if (n.row.isc && n.row.isc[key] !== undefined) return { v: n.row.isc[key], from: n.i === i ? 'here' : LVLNAME(n.row), fromI: n.i };
  return { v: def, from: 'default', fromI: -1 };
}
function sayIsc(key, v) { if (key === 'tries') return +v === 0 ? 'unlimited tries' : `${v} ${+v === 1 ? 'try' : 'tries'}`; const l = ISC.find((x) => x[0] === key)[2]; return `${l}: ${v ? 'yes' : 'no'}`; }

// ---------- jumps and conditions (branch rules, pre-conditions) ----------
// cond: { what: 'sec'|'item'|'test', of: id, op: '<'|'<='|'>'|'>='|'=', n }
const OPS = { '<': ['qti-lt', 'less than', 'LT'], '<=': ['qti-lte', 'at most', 'LTE'], '>': ['qti-gt', 'more than', 'GT'], '>=': ['qti-gte', 'at least', 'GTE'], '=': ['qti-equal', 'exactly', 'EQUAL'] };
const secScoreVar = (id) => `SCORE_${id}`;
function condVar(c) { return c.what === 'sec' ? secScoreVar(c.of) : c.what === 'item' ? `${c.of}.SCORE` : c.what === 'pct' ? 'PERCENT' : 'SCORE'; }
function condSay(c) { const w = c.what === 'sec' ? `the points in ${titleOf(c.of)}` : c.what === 'item' ? `the points for question ${c.of}` : c.what === 'pct' ? 'the percentage so far' : 'the test score so far'; return `${w} ${c.what === 'sec' || c.what === 'item' ? 'are' : 'is'} ${OPS[c.op][1]} ${c.n}${c.what === 'pct' ? '%' : ''}`; }
function condFormula(c) { return `${OPS[c.op][2]}(${condVar(c)}, ${c.n})`; }
function condXML(c, I) { const op = OPS[c.op][0]; const eq = c.op === '=' ? ' tolerance-mode="exact"' : ''; return `${I}<${op}${eq}>\n${I}  <qti-variable identifier="${condVar(c)}"/>\n${I}  <qti-base-value base-type="float">${c.n}</qti-base-value>\n${I}</${op}>`; }
let CUR = null; // the test the helpers talk about
function titleOf(id) { const r = CUR.rows.find((x) => rowId(x) === id); return r ? (r.k === 'item' ? `question ${r.ref}` : r.title) : id; }
// What comes after the block of row i (for "skip section B")
function blockEnd(T, i) { const r = T.rows[i]; let e = i + 1; if (r.k === 'item') return e; while (e < T.rows.length) { const x = T.rows[e]; if (x.k === 'part' || (r.k === 'sec' && x.k === 'sec' && x.lvl <= r.lvl)) break; if (r.k === 'part' && x.k === 'part') break; e++; } return e; }
// jump: { cond, to: 'skip:<id>' | 'goto:<id>' | 'EXIT_SECTION' | 'EXIT_TESTPART' | 'EXIT_TEST' }
function jumpTarget(T, j) {
  if (!j.to.startsWith('skip:') && !j.to.startsWith('goto:')) return j.to;
  const id = j.to.slice(5); const i = T.rows.findIndex((r) => rowId(r) === id); if (i < 0) return 'EXIT_TESTPART';
  if (j.to.startsWith('goto:')) return id;
  const e = blockEnd(T, i); const nx = T.rows[e];
  return !nx || nx.k === 'part' ? 'EXIT_TESTPART' : rowId(nx);
}
function jumpSay(T, j) { const t = j.to; const a = t.startsWith('skip:') ? `skip ${titleOf(t.slice(5))}` : t.startsWith('goto:') ? `go on at ${titleOf(t.slice(5))}` : t === 'EXIT_SECTION' ? 'leave this section' : t === 'EXIT_TESTPART' ? 'end the part' : 'end the test'; return `if ${condSay(j.cond)}, ${a}`; }

// ---------- outcome processing (the recognised form) ----------
function weighted(T) { return T.rows.some((r) => r.k === 'item' && r.weight !== '' && +r.weight !== 1); }
function secScores(T) { const s = new Set(); T.rows.forEach((r) => [...(r.pre || []).map((c) => c), ...(r.br || []).map((j) => j.cond)].forEach((c) => { if (c.what === 'sec') s.add(c.of); })); return [...s]; }
function opRules(T) {
  const W = weighted(T) ? ' weight-identifier="W"' : '';
  const wf = weighted(T) ? ', weight: W' : '';
  const R = [];
  R.push({ out: 'SCORE', f: `SUM(TEST_VARIABLES(SCORE${wf}))`, say: weighted(T) ? 'Test score: the points of all questions, each times its weight' : 'Test score: the points of all questions added up', x: (I) => `${I}<qti-sum>\n${I}  <qti-test-variables variable-identifier="SCORE"${W}/>\n${I}</qti-sum>` });
  R.push({ out: 'MAXSCORE', f: `SUM(OUTCOME_MAXIMUM(SCORE${wf}))`, say: 'Most points possible: the maximum of every question that was picked', x: (I) => `${I}<qti-sum>\n${I}  <qti-outcome-maximum outcome-identifier="SCORE"${W}/>\n${I}</qti-sum>` });
  if (T.score.mode === 'percent' || T.score.fb.length) R.push({ out: 'PERCENT', f: 'ROUND_TO(PRODUCT(DIVIDE(SCORE, MAXSCORE), 100), 0 decimals)', say: 'Percentage: score out of the most points possible, rounded', x: (I) => `${I}<qti-round-to rounding-mode="decimalPlaces" figures="0">\n${I}  <qti-product>\n${I}    <qti-divide>\n${I}      <qti-variable identifier="SCORE"/>\n${I}      <qti-variable identifier="MAXSCORE"/>\n${I}    </qti-divide>\n${I}    <qti-base-value base-type="float">100</qti-base-value>\n${I}  </qti-product>\n${I}</qti-round-to>` });
  secScores(T).forEach((s) => R.push({ out: secScoreVar(s), f: `SUM(TEST_VARIABLES(SCORE, section: ${s}))`, say: `Points in ${titleOf(s)} (made for a jump or condition: those cannot count points themselves, EXPR-02)`, x: (I) => `${I}<qti-sum>\n${I}  <qti-test-variables variable-identifier="SCORE" section-identifier="${s}"/>\n${I}</qti-sum>` }));
  return R;
}
const fbVar = (f) => `FB_${f.what === 'pct' ? 'PCT' : 'SCORE'}_${String(f.n).replace('.', '_')}`;
function testXML(T = CUR) {
  const I = '  ';
  const rules = opRules(T);
  const decl = (id, bt, dflt, extra = '') => `${I}<qti-outcome-declaration identifier="${id}" cardinality="single" base-type="${bt}"${extra}>${dflt !== undefined ? `\n${I}  <qti-default-value><qti-value>${dflt}</qti-value></qti-default-value>\n${I}` : ''}</qti-outcome-declaration>`;
  const decls = [...rules.map((r) => decl(r.out, 'float', 0)), ...T.score.fb.map((f) => decl('TEST_FEEDBACK', 'identifier')).slice(0, 1)];
  const timeX = (t, ind) => (t.max || t.min ? `${ind}<qti-time-limits${t.min ? ` min-time="${Math.round(t.min * 60)}"` : ''}${t.max ? ` max-time="${Math.round(t.max * 60)}"` : ''}${t.late ? ' allow-late-submission="true"' : ''}/>\n` : '');
  const iscX = (r, ind) => { const at = ISC.filter(([k]) => r.isc && r.isc[k] !== undefined).map(([k, a]) => ` ${a}="${k === 'tries' ? r.isc[k] : String(!!r.isc[k])}"`).join(''); return at ? `${ind}<qti-item-session-control${at}/>\n` : ''; };
  const preX = (r, ind) => (r.pre || []).map((c) => `${ind}<qti-pre-condition>\n${condXML(c, ind + '  ')}\n${ind}</qti-pre-condition>\n`).join('');
  const brX = (r, ind) => (r.br || []).map((j) => `${ind}<qti-branch-rule target="${jumpTarget(T, j)}">\n${condXML(j.cond, ind + '  ')}\n${ind}</qti-branch-rule>\n`).join('');
  const node = (n, ind) => {
    const r = n.row;
    if (r.k === 'item') {
      const kids = `${preX(r, ind + I)}${brX(r, ind + I)}${iscX(r, ind + I)}${timeX(r.time || {}, ind + I)}${(r.map || []).map((m) => `${ind + I}<qti-variable-mapping source-identifier="${m.src}" target-identifier="${m.tgt}"/>\n`).join('')}${r.weight !== '' && +r.weight !== 1 ? `${ind + I}<qti-weight identifier="W" value="${+r.weight}"/>\n` : ''}${(r.tdef || []).map((d) => `${ind + I}<qti-template-default template-identifier="${d.id}">\n${ind + I}  <qti-base-value base-type="integer">${d.v}</qti-base-value>\n${ind + I}</qti-template-default>\n`).join('')}`;
      const at = `identifier="${r.ref}" href="items/${r.item}.xml"${r.required ? ' required="true"' : ''}${r.fixed ? ' fixed="true"' : ''}${r.cat.length ? ` category="${r.cat.join(' ')}"` : ''}`;
      return kids ? `${ind}<qti-assessment-item-ref ${at}>\n${kids}${ind}</qti-assessment-item-ref>\n` : `${ind}<qti-assessment-item-ref ${at}/>\n`;
    }
    const sel = r.pick ? `${ind + I}<qti-selection select="${r.pick}"${r.repl ? ' with-replacement="true"' : ''}/>\n` : '';
    const ord = r.shuffle ? `${ind + I}<qti-ordering shuffle="true"/>\n` : '';
    return `${ind}<qti-assessment-section identifier="${r.id}" title="${escX(r.title)}" visible="${r.visible}"${r.required ? ' required="true"' : ''}${r.fixed ? ' fixed="true"' : ''}${r.keep ? '' : ' keep-together="false"'}>\n${preX(r, ind + I)}${brX(r, ind + I)}${iscX(r, ind + I)}${timeX(r.time || {}, ind + I)}${sel}${ord}${n.kids.map((k) => node(k, ind + I)).join('')}${ind}</qti-assessment-section>\n`;
  };
  const parts = buildTree(T).map((p) => { const r = p.row; return `${I}<qti-test-part identifier="${r.id}" title="${escX(r.title)}" navigation-mode="${r.nav}" submission-mode="${r.sub}">\n${preX(r, I + I)}${brX(r, I + I)}${iscX(r, I + I)}${timeX(r.time || {}, I + I)}${p.kids.filter((k) => k.row.k === 'sec').map((k) => node(k, I + I)).join('')}${I}</qti-test-part>\n`; }).join('');
  const fbRules = T.score.fb.map((f) => `${I}${I}<qti-outcome-condition>\n${I}${I}${I}<qti-outcome-if>\n${condXML({ what: f.what, op: '>=', n: f.n }, I + I + I + I)}\n${I}${I}${I}${I}<qti-set-outcome-value identifier="TEST_FEEDBACK">\n${I}${I}${I}${I}${I}<qti-base-value base-type="identifier">${fbVar(f)}</qti-base-value>\n${I}${I}${I}${I}</qti-set-outcome-value>\n${I}${I}${I}</qti-outcome-if>\n${I}${I}</qti-outcome-condition>\n`).join('');
  const op = `${I}<qti-outcome-processing>\n${rules.map((r) => `${I}${I}<qti-set-outcome-value identifier="${r.out}">\n${r.x(I + I + I)}\n${I}${I}</qti-set-outcome-value>\n`).join('')}${fbRules}${I}</qti-outcome-processing>\n`;
  const tfb = T.score.fb.map((f) => `${I}<qti-test-feedback access="atEnd" outcome-identifier="TEST_FEEDBACK" identifier="${fbVar(f)}" show-hide="show">\n${I}${I}<qti-content-body><p>${escX(f.text)}</p></qti-content-body>\n${I}</qti-test-feedback>\n`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${NS} ${XSD}" identifier="${T.id}" title="${escX(T.title)}">
${decls.join('\n')}${decls.length ? '\n' : ''}${timeX(T.time || {}, I)}${parts}${op}${tfb}</qti-assessment-test>`;
}

// ---------- problems (TEST-01..08 and friends) ----------
function problems(T = CUR) {
  const out = []; const tree = buildTree(T); const idx = nodeIndex(T);
  const ids = new Map(); T.rows.forEach((r, i) => { const id = rowId(r); if (ids.has(id)) out.push({ sev: 'e', rule: 'TEST-04', text: `The name ${id} is used twice.`, at: i }); ids.set(id, i); if (/\./.test(id)) out.push({ sev: 'e', rule: 'TEST-04', text: `${id}: a name cannot contain a full stop.`, at: i }); });
  T.rows.forEach((r, i) => {
    const n = idx.get(i);
    if (r.k === 'sec' && n && n.kids.length === 0) out.push({ sev: 'e', rule: 'TEST-08', text: `${r.title} is empty. Add a question or remove the section.`, at: i });
    if (r.k === 'sec' && r.pick) { const nk = n ? n.kids.length : 0; const req = n ? n.kids.filter((k) => k.row.required).length : 0; if (!r.repl && r.pick > nk) out.push({ sev: 'e', rule: 'TEST-03', text: `${r.title}: pick ${r.pick} of ${nk} is not possible.`, at: i }); if (r.pick < req) out.push({ sev: 'e', rule: 'TEST-03', text: `${r.title}: ${req} questions must always be included, but only ${r.pick} are picked.`, at: i }); }
    if (r.k === 'item' && n && n.parent && n.parent.row.k === 'part') out.push({ sev: 'e', rule: 'TEST-08', text: `Question ${r.ref} is not in a section. Move it under a section heading.`, at: i });
    const p = partOf(T, i);
    if (p && r.k !== 'part' && (r.pre.length || r.br.length) && p.row.nav === 'nonlinear') out.push({ sev: 'w', rule: 'TEST-01', text: `${LVLNAME(r)}: jumps and conditions are ignored when students can move freely (${p.row.title}).`, at: i });
    if (p && p.row.sub === 'simultaneous') {
      if (r.k !== 'part' && r.br.some((j) => j.cond.what !== 'test') || r.pre.some((c) => c.what !== 'test')) out.push({ sev: 'w', rule: 'TEST-06 (proposal)', text: `${LVLNAME(r)}: answers are handed in together at the end of ${p.row.title}, so the points are not known yet when this jump is checked.`, at: i });
      if (r.isc && (r.isc.skip !== undefined || r.isc.validate !== undefined)) out.push({ sev: 'w', rule: 'TEST-06', text: `${LVLNAME(r)}: skipping and checking answers only apply when each answer is handed in separately.`, at: i });
      if (r.isc && r.isc.tries !== undefined && +r.isc.tries !== 1) out.push({ sev: 'w', rule: 'TEST-06', text: `${LVLNAME(r)}: with answers handed in together each question has one try.`, at: i });
    }
    if ((r.k === 'sec' || r.k === 'item') && r.time && r.time.min && p && p.row.nav !== 'linear') out.push({ sev: 'w', rule: 'TEST-06', text: `${LVLNAME(r)}: a minimum time only works when students go through the part in order.`, at: i });
    if (r.k === 'item' && r.ref !== r.item && !/-\d+$/.test(r.ref)) out.push({ sev: 'w', rule: 'ADR 0015', text: `${r.ref} has another name than question ${r.item}. Some players expect the same name.`, at: i });
    (r.br || []).forEach((j) => { if (j.to.startsWith('skip:') || j.to.startsWith('goto:')) { const t = T.rows.findIndex((x) => rowId(x) === j.to.slice(5)); if (t < 0) out.push({ sev: 'e', rule: 'TEST-02', text: `${LVLNAME(r)}: the jump goes to something that is gone.`, at: i }); else if (t <= i) out.push({ sev: 'e', rule: 'TEST-02', text: `${LVLNAME(r)}: a jump can only go forward.`, at: i }); } });
  });
  if (!tree.length) out.push({ sev: 'e', rule: 'XSD', text: 'A test needs at least one part.', at: 0 });
  return out;
}

// ---------- run-through ----------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const V = (bt, v) => ({ cardinality: 'single', baseType: bt, value: v });
// answers: 'right' | 'wrong' | 'mixed' | 'lowA' ; per-item overrides in over[ref]
function answerFor(T, ref, mode, r, over, secOf) {
  if (over && over[ref]) return over[ref];
  if (mode === 'right') return 'right';
  if (mode === 'wrong') return 'wrong';
  if (mode === 'lowA') return secOf === firstSection(T) ? 'wrong' : 'right';
  const x = r(); return x < 0.5 ? 'right' : x < 0.75 ? 'wrong-right' : 'wrong';
}
function firstSection(T) { const s = T.rows.find((r) => r.k === 'sec'); return s && s.id; }
function simulate(T, seed, mode, over) {
  const r = rng(seed); const ans = rng(seed ^ 0x5bd1e995);
  const testXml = testXML(T); let testEl;
  try { testEl = QtiEngine.parseDocument(testXml).root; } catch (e) { return { error: String(e.message || e) }; }
  const bankBy = new Map(T.bank.map((b) => [b.id, b]));
  const itemEls = {}; const itemEl = (id) => itemEls[id] || (itemEls[id] = QtiEngine.parseItem(questionXML(bankBy.get(id))).root);
  // rule elements by owner identifier
  const ruleEls = new Map(); (function walk(el) { for (const c of el.children) { if (c.kind !== 'element') continue; if (c.name === 'qti-pre-condition' || c.name === 'qti-branch-rule') { const id = el.attributes.identifier; if (!ruleEls.has(id)) ruleEls.set(id, { pre: [], br: [] }); ruleEls.get(id)[c.name === 'qti-pre-condition' ? 'pre' : 'br'].push(c); } walk(c); } })(testEl);
  const sessions = {}; const status = {}; let outcomes = {}; const steps = [];
  const env = () => QtiEngine.createTestEnvironment(testEl, sessions);
  const cond = (el) => QtiEngine.evaluateRuleCondition(el, QtiEngine.createContext(testEl, { environment: env(), outcomes }));
  const runOP = () => { const res = QtiEngine.runOutcomeProcessing(testEl, { environment: env() }); outcomes = res.outcomes; return res; };
  // 1. selection and order, per section, at the start (info§2.8.4)
  const seq = []; // entries: {t:'start'|'end'|'item', n}
  const lay = (n) => {
    let kids = n.kids.slice(); const row = n.row;
    if (row.k === 'sec' && row.pick) {
      const req = kids.filter((k) => k.row.required); let rest = kids.filter((k) => !k.row.required); const picked = new Set(req);
      while (picked.size < Math.min(row.pick, kids.length)) { const k = rest[Math.floor(r() * rest.length)]; picked.add(k); rest = rest.filter((x) => x !== k); }
      kids.filter((k) => !picked.has(k)).forEach((k) => { const mark = (m) => { status[rowId(m.row)] = { st: 'notpicked' }; m.kids.forEach(mark); }; mark(k); });
      kids = kids.filter((k) => picked.has(k));
    }
    if (row.k === 'sec' && row.shuffle) {
      const free = kids.filter((k) => !k.row.fixed); for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
      kids = kids.map((k) => (k.row.fixed ? k : free.shift()));
    }
    return kids;
  };
  const tree = buildTree(T);
  tree.forEach((p) => { seq.push({ t: 'start', n: p }); const walk = (n) => { lay(n).forEach((k) => { if (k.row.k === 'item') seq.push({ t: 'item', n: k }); else { seq.push({ t: 'start', n: k }); walk(k); seq.push({ t: 'end', n: k }); } }); }; walk(p); seq.push({ t: 'end', n: p }); });
  // every selected item has a session from the start (not attempted yet)
  seq.filter((e) => e.t === 'item').forEach((e) => { const row = e.n.row; sessions[row.ref] = { item: itemEl(row.item), responses: {}, outcomes: {}, attempted: false }; });
  T.rows.filter((x) => x.k === 'item' && status[x.ref] && status[x.ref].st === 'notpicked').forEach((x) => { sessions[x.ref] = { item: itemEl(x.item), responses: {}, outcomes: {}, selected: false, attempted: false }; });
  // 2. walk: pre-conditions, items, branch rules
  const order = [];
  let i = 0;
  const endOf = (k) => { let d = 0; for (let j = k; j < seq.length; j++) { if (seq[j].t === 'start') d++; if (seq[j].t === 'end') { d--; if (d === 0) return j; } } return seq.length - 1; };
  const skipRange = (a, b, why) => { for (let j = a; j < b; j++) if (seq[j].t === 'item' && !status[seq[j].n.row.ref]) status[seq[j].n.row.ref] = { st: 'skipped', why }; };
  const jump = (owner, k) => {
    const rules = (ruleEls.get(rowId(owner.n.row)) || {}).br || [];
    for (const el of rules) {
      if (!cond(el)) continue;
      const tgt = el.attributes.target; const why = `jump after ${LVLNAME(owner.n.row)}: ${jumpSay(T, owner.n.row.br[rules.indexOf(el)])}`;
      steps.push(why);
      let to;
      if (tgt === 'EXIT_TEST') to = seq.length;
      else if (tgt === 'EXIT_TESTPART') { const pi = seq.findIndex((e, j) => j > k && e.t === 'end' && e.n.row.k === 'part'); to = pi < 0 ? seq.length : pi; }
      else if (tgt === 'EXIT_SECTION') { let j = k; const sec = owner.t === 'item' ? owner.n.parent : owner.n.parent; const se = seq.findIndex((e, x) => x > j && e.t === 'end' && e.n === sec); to = se < 0 ? k + 1 : se; }
      else { const ti = seq.findIndex((e, x) => x > k && e.t !== 'end' && rowId(e.n.row) === tgt); to = ti < 0 ? seq.length : ti; }
      skipRange(k + 1, to, why); return to;
    }
    return k + 1;
  };
  while (i < seq.length) {
    const e = seq[i]; const row = e.n.row;
    if (e.t === 'start' || e.t === 'item') {
      const pres = (ruleEls.get(rowId(row)) || {}).pre || [];
      const failed = pres.findIndex((el) => !cond(el));
      if (failed >= 0) { const why = `only if ${condSay(row.pre[failed])}`; steps.push(`${LVLNAME(row)} skipped: ${why}`); if (e.t === 'item') { status[row.ref] = { st: 'skipped', why }; i++; } else { const end = endOf(i); skipRange(i, end, why); i = end + 1; } continue; }
    }
    if (e.t === 'item') {
      const secOf = e.n.parent && e.n.parent.row.id;
      const a = answerFor(T, row.ref, mode, ans, over, secOf);
      const tries = +effIsc(T, e.n.i, 'tries').v;
      const ses = QtiEngine.createItemSession(itemEl(row.item), { maxAttempts: tries });
      const right = V('identifier', 'A'), wrong = V('identifier', 'B');
      const seqA = a === 'right' ? [right] : a === 'wrong' ? [wrong] : [wrong, right];
      let used = 0; for (const x of seqA) { if (ses.state === 'closed') break; const res = ses.submit({ RESPONSE: x }); used++; if (res.closed) break; }
      sessions[row.ref] = { item: itemEl(row.item), responses: ses.responses, outcomes: ses.reportedOutcomes, attempted: true };
      runOP();
      const sc = ses.reportedOutcomes.SCORE; status[row.ref] = { st: 'done', ans: a, tries: used, allowed: tries, score: sc ? sc.value : 0 };
      order.push(row.ref);
      i = jump(e, i); continue;
    }
    if (e.t === 'end') { i = jump(e, i); continue; }
    i++;
  }
  const fin = runOP();
  return { seed, order, status, steps, outcomes: fin.outcomes, messages: fin.messages, sessions: Object.keys(sessions).length };
}
const num = (v) => (v && v.value != null ? +(+v.value).toFixed(2) : null);
