// ---------- Step 11 variant B: the model side ----------
// Example questions as real QTI 3.0 XML, parsed with the app's parser. Everything that scores,
// draws, checks or explains comes from QtiEngine (packages/qti-model); the player is Citolab
// qti-components (ADR 0001). This file only holds documents, scenarios and editor actions.
const T = QtiEngine;
const ASI = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const XSI = 'http://www.w3.org/2001/XMLSchema-instance';
const LOC301 = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd';
const LOC300 = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0_v1p0.xsd';
const escX = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const head = (id, title, extra = '', loc = LOC301) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${ASI}" xmlns:xsi="${XSI}" xsi:schemaLocation="${loc}" identifier="${id}" title="${escX(title)}" adaptive="false" time-dependent="false"${extra}>`;
const SV = (id, v, t = 'identifier') => `<qti-set-outcome-value identifier="${id}"><qti-base-value base-type="${t}">${v}</qti-base-value></qti-set-outcome-value>`;

// 1. Multiple choice with feedback (paths 1): right/wrong feedback, a scorer rubric, shuffle.
const X_BEES1 = `${head('bees-1', 'Bees 1 · Insects', ' xml:lang="en"')}
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>C</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>1</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <p>A bee has six legs, two pairs of wings and three body parts.</p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1" shuffle="true">
      <qti-prompt>Which animal is also an insect?</qti-prompt>
      <qti-simple-choice identifier="A">Spider</qti-simple-choice>
      <qti-simple-choice identifier="B">Woodlouse</qti-simple-choice>
      <qti-simple-choice identifier="C">Ant</qti-simple-choice>
      <qti-simple-choice identifier="D" fixed="true">None of these</qti-simple-choice>
    </qti-choice-interaction>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="RIGHT" show-hide="show"><qti-content-body><p>Well done. An ant has six legs and three body parts.</p></qti-content-body></qti-feedback-block>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="WRONG" show-hide="show"><qti-content-body><p>Not quite. Count the legs: insects have six.</p></qti-content-body></qti-feedback-block>
    <qti-rubric-block use="scoring" view="scorer"><qti-content-body><p>Only C is right. Spiders have eight legs, woodlice fourteen.</p></qti-content-body></qti-rubric-block>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
        ${SV('FEEDBACK', 'RIGHT')}
      </qti-response-if>
      <qti-response-else>${SV('FEEDBACK', 'WRONG')}</qti-response-else>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>`;

// 2. Multiple response, partial feedback that never appears (path 2: the rule runs before SCORE
//    gets its value) and min-choices with a message for the student (path 5).
const X_BEES2 = `${head('bees-2', 'Bees 2 · Two insects', ' xml:lang="en"')}
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value><qti-value>C</qti-value></qti-correct-response>
    <qti-mapping lower-bound="0" upper-bound="1" default-value="0">
      <qti-map-entry map-key="A" mapped-value="0.5"/><qti-map-entry map-key="B" mapped-value="-0.5"/>
      <qti-map-entry map-key="C" mapped-value="0.5"/><qti-map-entry map-key="D" mapped-value="-0.5"/>
    </qti-mapping>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>1</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="2" min-choices="2" data-min-selections-message="Choose two animals.">
      <qti-prompt>Which two animals are insects?</qti-prompt>
      <qti-simple-choice identifier="A">Bee</qti-simple-choice>
      <qti-simple-choice identifier="B">Spider</qti-simple-choice>
      <qti-simple-choice identifier="C">Ant</qti-simple-choice>
      <qti-simple-choice identifier="D">Snail</qti-simple-choice>
    </qti-choice-interaction>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="RIGHT" show-hide="show"><qti-content-body><p>Both right.</p></qti-content-body></qti-feedback-block>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="PARTIAL" show-hide="show"><qti-content-body><p>One of the two is right. Which one has eight legs?</p></qti-content-body></qti-feedback-block>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="WRONG" show-hide="show"><qti-content-body><p>Not yet. Insects have six legs.</p></qti-content-body></qti-feedback-block>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-and>
          <qti-gt><qti-variable identifier="SCORE"/><qti-base-value base-type="float">0</qti-base-value></qti-gt>
          <qti-lt><qti-variable identifier="SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-lt>
        </qti-and>
        ${SV('FEEDBACK', 'PARTIAL')}
      </qti-response-if>
    </qti-response-condition>
    <qti-set-outcome-value identifier="SCORE"><qti-map-response identifier="RESPONSE"/></qti-set-outcome-value>
    <qti-response-condition>
      <qti-response-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        ${SV('FEEDBACK', 'RIGHT')}
      </qti-response-if>
      <qti-response-else-if>
        <qti-is-null><qti-variable identifier="FEEDBACK"/></qti-is-null>
        ${SV('FEEDBACK', 'WRONG')}
      </qti-response-else-if>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>`;

// 3. Template item (path 3): a × b with a constraint a × b ≥ 20.
const X_BEES3 = `${head('bees-3', 'Bees 3 · Honey', ' xml:lang="en"')}
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-template-declaration identifier="a" cardinality="single" base-type="integer" math-variable="true"><qti-default-value><qti-value>4</qti-value></qti-default-value></qti-template-declaration>
  <qti-template-declaration identifier="b" cardinality="single" base-type="integer" math-variable="true"><qti-default-value><qti-value>6</qti-value></qti-default-value></qti-template-declaration>
  <qti-template-processing>
    <qti-set-template-value identifier="a"><qti-random-integer min="2" max="9"/></qti-set-template-value>
    <qti-set-template-value identifier="b"><qti-random-integer min="2" max="9"/></qti-set-template-value>
    <qti-template-constraint>
      <qti-gte><qti-product><qti-variable identifier="a"/><qti-variable identifier="b"/></qti-product><qti-base-value base-type="integer">20</qti-base-value></qti-gte>
    </qti-template-constraint>
    <qti-set-correct-response identifier="RESPONSE"><qti-product><qti-variable identifier="a"/><qti-variable identifier="b"/></qti-product></qti-set-correct-response>
  </qti-template-processing>
  <qti-item-body>
    <p>A hive makes <qti-printed-variable identifier="a"/> kg of honey a week.</p>
    <p>How many kg does it make in <qti-printed-variable identifier="b"/> weeks? <qti-text-entry-interaction response-identifier="RESPONSE" expected-length="4" aria-label="Honey in kg"/> kg</p>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

// 4. Read aloud and glossary (path 4): a glossary card in two languages, a spoken card, a part the
//    voice skips.
const X_BEES4 = `${head('bees-4', 'Bees 4 · Pollen', ' xml:lang="en"')}
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body>
    <p id="p1">Bees carry <span data-catalog-idref="g-pollen">pollen</span> from flower to flower.</p>
    <p id="p2" data-catalog-idref="c-legs">On each back leg a bee has a basket of hairs.<span data-qti-suppress-tts="computer-read-aloud"> (Figure 2)</span></p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>What does a bee keep in the baskets on its legs?</qti-prompt>
      <qti-simple-choice identifier="A">Honey</qti-simple-choice>
      <qti-simple-choice identifier="B">Pollen</qti-simple-choice>
      <qti-simple-choice identifier="C">Wax</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-catalog-info>
    <qti-catalog id="g-pollen">
      <qti-card support="glossary-on-screen">
        <qti-card-entry xml:lang="en" default="true"><qti-html-content>pollen: a fine yellow powder that flowers make</qti-html-content></qti-card-entry>
        <qti-card-entry xml:lang="nl"><qti-html-content>stuifmeel: fijn geel poeder dat bloemen maken</qti-html-content></qti-card-entry>
      </qti-card>
    </qti-catalog>
    <qti-catalog id="c-legs">
      <qti-card support="spoken"><qti-html-content>On each back leg a bee has a small basket made of hairs.</qti-html-content></qti-card>
    </qti-catalog>
  </qti-catalog-info>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

// 5. Adaptive with a hint button that does not count (the adaptive cycle, completionStatus).
const X_BEES5 = `${head('bees-5', 'Bees 5 · Try again', ' xml:lang="en"').replace('adaptive="false"', 'adaptive="true"')}
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"><qti-correct-response><qti-value>6</qti-value></qti-correct-response></qti-response-declaration>
  <qti-response-declaration identifier="HINT" cardinality="single" base-type="boolean"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <p>How many legs does a bee have? <qti-text-entry-interaction response-identifier="RESPONSE" expected-length="2" aria-label="Number of legs"/></p>
    <p><qti-end-attempt-interaction response-identifier="HINT" title="Show a hint" count-attempt="false"/></p>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="HINT" show-hide="show"><qti-content-body><p>Hint: count them in pairs. A bee has three pairs.</p></qti-content-body></qti-feedback-block>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="TRY" show-hide="show"><qti-content-body><p>Not yet. Try again.</p></qti-content-body></qti-feedback-block>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="DONE" show-hide="show"><qti-content-body><p>Right: six legs.</p></qti-content-body></qti-feedback-block>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-variable identifier="HINT"/>
        ${SV('FEEDBACK', 'HINT')}
      </qti-response-if>
      <qti-response-else-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
        ${SV('FEEDBACK', 'DONE')}
        ${SV('completionStatus', 'completed')}
      </qti-response-else-if>
      <qti-response-else>${SV('FEEDBACK', 'TRY')}</qti-response-else>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>`;

// 6. An imported question from another program (path 6): QTI 3.0.0, about 30 problems.
const IMG = (n) => `<img src="images/bee-${n}.png" alt="" width="120" height="80" data-qte-needs-description="true"/>`;
const X_BEES6 = `${head('bees-6', 'Bees 6 · Imported quiz', '', LOC300)}
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-response-declaration identifier="RESPONSE_2" cardinality="single" base-type="string"/>
  <qti-response-declaration identifier="RESPONSE_3" cardinality="single" base-type="float"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SPEED" cardinality="single" base-type="float"/>
  <qti-item-body>
    <p id="intro" data-Colour="yellow">Look at the pictures of the hive.</p>
    <p>${IMG(1)} ${IMG(2)} ${IMG(3)}</p>
    <qti-choice-interaction response-identifier="RESPONSE" min-choices="3" max-choices="2" aria-describedby="hint-1">
      <qti-prompt>Which of these live in a hive?</qti-prompt>
      <qti-simple-choice identifier="A">Queen</qti-simple-choice>
      <qti-simple-choice identifier="B">Drone</qti-simple-choice>
      <qti-simple-choice identifier="C"> </qti-simple-choice>
      <qti-simple-choice identifier="D"></qti-simple-choice>
      <qti-simple-choice identifier="E"></qti-simple-choice>
      <qti-simple-choice identifier="F"></qti-simple-choice>
      <qti-simple-choice identifier="G"></qti-simple-choice>
    </qti-choice-interaction>
    <p id="intro">The queen lays the eggs. <qti-text-entry-interaction response-identifier="RESPONSE_4" expected-length="8" aria-describedby="hint-2"/></p>
    <p>A worker bee is <qti-inline-choice-interaction response-identifier="RESPONSE_3"><qti-inline-choice identifier="M">male</qti-inline-choice><qti-inline-choice identifier="F">female</qti-inline-choice></qti-inline-choice-interaction>.</p>
    <p data-Size="big">How do bees tell each other where flowers are? <qti-text-entry-interaction response-identifier="RESPONSE_2" expected-length="10" aria-labelledby="lbl-3"/></p>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="FAST" show-hide="show"><p>You were quick.</p></qti-feedback-block>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="GOOD" show-hide="show"><p>Good.</p></qti-feedback-block>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
      </qti-response-if>
    </qti-response-condition>
    <qti-set-outcome-value identifier="SPEED"><qti-variable identifier="duration"/></qti-set-outcome-value>
    <qti-response-condition>
      <qti-response-if>
        <qti-lt><qti-variable identifier="duration"/><qti-base-value base-type="float">30</qti-base-value></qti-lt>
        ${SV('FEEDBACK', 'QUICK')}
      </qti-response-if>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>`;

// ---------- seeded random (the preview's draws; ADR 0045: five fixed seeds) ----------
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SEEDS = [11, 23, 37, 41, 59, 61, 73, 89, 97, 101, 113, 127];

// ---------- XML helpers on the app's tree ----------
const el = (name, attributes = {}, children = []) => ({ kind: 'element', name, ns: ASI, prefix: undefined, attributes, namespaces: {}, children });
const tx = (value) => ({ kind: 'text', value });
const kids = (e, name) => (e ? e.children.filter((c) => c.kind === 'element' && (!name || c.name === name)) : []);
const kid = (e, name) => kids(e, name)[0];
const textOf = (n) => (n.kind === 'text' ? n.value : n.kind === 'element' ? n.children.map(textOf).join('') : '');
function walk(e, f, parent = null) { f(e, parent); for (const c of e.children) if (c.kind === 'element') walk(c, f, e); }
function find(e, pred) { let hit; walk(e, (x) => { if (!hit && pred(x)) hit = x; }); return hit; }
function parentOf(root, target) { let hit = null; walk(root, (x, p) => { if (x === target) hit = p; }); return hit; }
const at = (doc, path) => { const mp = T.parsePath(path); return mp ? T.resolvePath(doc, mp) : undefined; };

// "Lock values" (ADR 0014): a preview copy with one extra template constraint per locked value.
// Template processing still runs in the engine; a lock that the item's own constraint cannot meet
// makes the engine stop after 100 tries, like any unsatisfiable constraint. The QTI is not touched.
function withLocks(doc, locks) {
  const copy = structuredClone(doc);
  const tp = kid(copy.root, 'qti-template-processing');
  const decl = (id) => kids(copy.root, 'qti-template-declaration').find((d) => d.attributes.identifier === id);
  const entries = Object.entries(locks);
  if (!tp || !entries.length) return copy;
  const pos = tp.children.findIndex((c) => c.kind === 'element' && c.name === 'qti-set-correct-response');
  const extra = entries.map(([id, v]) => el('qti-template-constraint', { 'data-preview-lock': id }, [el('qti-match', {}, [el('qti-variable', { identifier: id }), el('qti-base-value', { 'base-type': decl(id)?.attributes['base-type'] || 'integer' }, [tx(String(v))])])]));
  tp.children.splice(pos < 0 ? tp.children.length : pos, 0, ...extra);
  return copy;
}

// ---------- documents ----------
const W = { docs: [], cur: null, bank: false, contentLang: 'en', name: 'Bees.zip' };
let DOCSEQ = 0;
function mkDoc(xml) { const x = T.parseItem(xml); return { x, ver: 0, uid: ++DOCSEQ, get id() { return this.x.root.attributes.identifier; }, get title() { return this.x.root.attributes.title || this.id; } }; }
function loadDemo() { W.docs = [X_BEES1, X_BEES2, X_BEES3, X_BEES4, X_BEES5, X_BEES6].map(mkDoc); W.bank = false; W.name = 'Bees.zip'; W.cur = W.docs[0]; }
// A bank of 200 questions (scale): variations of the examples, with the kind of problems imported
// material has. Deterministic.
function loadBank() {
  const out = [];
  for (let i = 1; i <= 200; i++) {
    const base = [X_BEES1, X_BEES2, X_BEES4][i % 3];
    let x = base.replace(/identifier="bees-\d"/, `identifier="bank-${i}"`).replace(/title="[^"]*"/, `title="Bank ${i} · ${['Insects', 'Two insects', 'Pollen'][i % 3]}"`);
    if (i % 7 === 0) x = x.replace(/(<qti-simple-choice identifier="B">)[^<]*/, '$1');
    if (i % 11 === 0) x = x.replace(' xml:lang="en"', '');
    if (i % 13 === 0 && i % 3 === 1) x = x.replace('max-choices="2" min-choices="2"', 'max-choices="2" min-choices="3"');
    if (i % 17 === 0) x = x.replace('<qti-item-body>', `<qti-item-body><p>${IMG(i)}</p>`);
    if (i % 19 === 0) x = x.replace(LOC301, LOC300);
    if (i % 23 === 0) x = x.replace(/identifier="RIGHT" show-hide/, 'identifier="Right" show-hide');
    out.push(mkDoc(x));
  }
  W.docs = out; W.bank = true; W.name = 'Question bank.zip'; W.cur = out[0];
}
const docById = (id) => W.docs.find((d) => d.id === id);
function touch(d) { d.ver++; }

// ---------- paths and document order ----------
function pathMap(root) {
  const m = new Map(); const order = new Map(); let n = 0;
  const rec = (e, p) => { m.set(e, p); order.set(p, n++); const cnt = {}; for (const c of e.children) if (c.kind === 'element') { cnt[c.name] = (cnt[c.name] || 0) + 1; rec(c, `${p}/${c.name}[${cnt[c.name]}]`); } };
  rec(root, `/${root.name}[1]`);
  return { m, order };
}
const elemPath = (p) => p.split('@')[0];

// ---------- example students (scenarios for previewScenarios) ----------
function interactionFor(root, rid) { return find(root, (e) => e.attributes['response-identifier'] === rid && /interaction$/.test(e.name)); }
function examplesFor(d) {
  const root = d.x.root; const decls = kids(root, 'qti-response-declaration');
  const tpl = !!kid(root, 'qti-template-processing');
  const per = decls.map((dc) => {
    const id = dc.attributes.identifier; const bt = dc.attributes['base-type']; const card = dc.attributes.cardinality;
    const ix = interactionFor(root, id); const choices = ix ? kids(ix).filter((c) => /choice$/.test(c.name)).map((c) => c.attributes.identifier) : [];
    const cr = kid(dc, 'qti-correct-response'); const crv = cr ? kids(cr, 'qti-value').map((v) => textOf(v).trim()) : [];
    const mk0 = (vals) => (vals === null ? null : card === 'single' ? T.single(bt, T.parseScalar(bt, vals[0])) : T.container(card, bt, vals.map((v) => T.parseScalar(bt, v))));
    const mk = (vals) => { try { return mk0(vals); } catch { return undefined; } };
    const opts = []; const push0 = opts.push.bind(opts); opts.push = (o) => (o.v === undefined ? 0 : push0(o));
    if (ix && ix.name === 'qti-end-attempt-interaction') return { id, opts: [{ label: '', v: T.single('boolean', false) }, { label: 'asks for a hint', v: T.single('boolean', true) }] };
    if (crv.length) opts.push({ label: 'right answer', v: mk(crv) });
    opts.push({ label: 'no answer', v: null });
    if (choices.length) {
      const ct = (c) => { const ch = kids(ix).find((x) => x.attributes.identifier === c); const t = ch ? textOf(ch).trim() : ''; return t ? `“${t.length > 14 ? t.slice(0, 13) + '…' : t}”` : c; };
      for (const c of choices) if (!(crv.length === 1 && crv[0] === c)) opts.push({ label: ct(c), v: mk([c]) });
      if (card !== 'single' && crv.length > 1) opts.push({ label: `${ct(crv[0])} and ${ct(choices.find((c) => !crv.includes(c)))}`, v: mk([crv[0], choices.find((c) => !crv.includes(c))]) });
    } else if (bt === 'integer' || bt === 'float') { opts.push({ label: '0', v: mk(['0']) }); if (tpl) opts.push({ label: '36', v: mk(['36']) }); }
    else if (bt === 'string') opts.push({ label: '“x”', v: mk(['x']) });
    return { id, opts };
  });
  const n = Math.min(8, Math.max(1, ...per.map((p) => p.opts.length)));
  const list = [];
  for (let k = 0; k < n; k++) {
    const r = {}; const labels = [];
    for (const p of per) { const o = p.opts[k % p.opts.length]; if (!o) continue; r[p.id] = o.v; if (o.label) labels.push(o.label); }
    list.push({ label: labels.join(' + ') || 'an attempt', responses: r });
  }
  return list;
}

// ---------- formulas (ADR 0034 notation: one canonical form, not translated) ----------
const OPS = { 'qti-match': ' = ', 'qti-gt': ' > ', 'qti-lt': ' < ', 'qti-gte': ' ≥ ', 'qti-lte': ' ≤ ', 'qti-and': ' AND ', 'qti-or': ' OR ', 'qti-product': ' × ', 'qti-sum': ' + ', 'qti-subtract': ' − ', 'qti-divide': ' ÷ ', 'qti-equal': ' = ' };
function fx(e) {
  if (!e) return '';
  const a = kids(e);
  switch (e.name) {
    case 'qti-variable': return e.attributes.identifier;
    case 'qti-base-value': return /string|identifier/.test(e.attributes['base-type']) ? `"${textOf(e).trim()}"` : textOf(e).trim();
    case 'qti-correct': return `CORRECT(${e.attributes.identifier})`;
    case 'qti-map-response': return `MAPRESPONSE(${e.attributes.identifier})`;
    case 'qti-is-null': return `ISNULL(${fx(a[0])})`;
    case 'qti-not': return `NOT(${fx(a[0])})`;
    case 'qti-random-integer': return `RANDBETWEEN(${e.attributes.min}, ${e.attributes.max})`;
    default: if (OPS[e.name]) return a.map((x) => (OPS[x.name] && /AND|OR/.test(OPS[x.name]) !== /AND|OR/.test(OPS[e.name]) ? `(${fx(x)})` : fx(x))).join(OPS[e.name]);
      return `${e.name.replace(/^qti-/, '').toUpperCase()}(${a.map(fx).join(', ')})`;
  }
}
// The same in words for the teacher (only the common forms; else the formula).
function words(e) {
  if (!e) return '';
  const a = kids(e); const v = (x) => (x && x.name === 'qti-variable' ? (x.attributes.identifier === 'RESPONSE' ? 'the answer' : x.attributes.identifier) : fx(x));
  if (e.name === 'qti-match' && a[1] && a[1].name === 'qti-correct') return `${v(a[0])} is right`;
  if (e.name === 'qti-map-response') return `the points for ${a.length ? 'the answer' : 'the answer'}`;
  if (e.name === 'qti-is-null') return `${v(a[0])} has no value yet`;
  if (e.name === 'qti-variable' && /HINT/.test(e.attributes.identifier)) return `the student asked for a hint`;
  if (e.name === 'qti-and') return a.map(words).join(' and ');
  if (OPS[e.name] && a.length === 2) return `${v(a[0])}${OPS[e.name]}${v(a[1])}`;
  return fx(e);
}
function assigns(e) { const out = []; walk(e, (x) => { if (x.name === 'qti-set-outcome-value' || x.name === 'qti-lookup-outcome-value') out.push(x); }); return out; }
function ruleText(r) {
  if (r.name === 'qti-set-outcome-value') return { f: `${r.attributes.identifier} := ${fx(kids(r)[0])}`, w: `${r.attributes.identifier} becomes ${words(kids(r)[0])}` };
  if (r.name === 'qti-response-condition') {
    const parts = kids(r).map((b) => { const [c, ...body] = b.name === 'qti-response-else' ? [null, ...kids(b)] : kids(b); return { b, c, body }; });
    const f = parts.map((p, i) => `${p.c ? (i ? 'ELSE IF ' : 'IF ') + fx(p.c) : 'ELSE'} → ${p.body.map((x) => ruleText(x).f).join('; ')}`).join('  ');
    const w = parts.map((p, i) => `${p.c ? (i ? 'otherwise, if ' : 'If ') + words(p.c) : 'otherwise'}: ${p.body.map((x) => ruleText(x).w).join(', ')}`).join('; ');
    return { f, w };
  }
  if (r.name === 'qti-exit-response') return { f: 'EXIT', w: 'stop' };
  return { f: r.name, w: r.name.replace(/^qti-/, '') };
}

// ---------- the three layers of checking, in one list (spec brief §5) ----------
// layer 1 'xsd': checkSerializable (the ASI 3.0.1 XSD tables); layer 2 'rule': the rule catalog
// (validate); layer 3 'tried': preview signals over the example students (previewScenarios);
// plus 'update': what changes from QTI 3.0.0 when saved (ADR 0006).
const SIGTEXT = {
  'preview.feedback-not-shown.outcome-null': (p, n) => `This feedback never appeared in ${n}: nothing gave ${p.outcome} a value.`,
  'preview.feedback-not-shown.identifier-not-in-value': (p, n) => `This feedback never appeared in ${n}: ${p.outcome} never became ${p.identifier}.`,
  'preview.feedback-not-shown.hidden-by-hide': (p, n) => `This feedback was hidden in ${n}.`,
  'preview.template-constraint-unsatisfiable': (p) => `No values met the condition in ${p.attempts} draws; the question uses its default values.`,
  'preview.null-score': () => `With no answer the score is empty (NULL), not 0.`,
  'preview.custom-operator': (p) => `The preview cannot run the custom operator ${p.definition}; its result is empty.`,
  'preview.pci-module': (p) => `The custom interaction for ${p.identifier} cannot be shown: its module is not available.`,
};
function problemsOf(d) {
  if (d._p && d._p.ver === d.ver) return d._p.rows;
  const { m, order } = pathMap(d.x.root);
  const rows = [];
  const add = (r) => { r.ep = elemPath(r.path); r.order = order.has(r.ep) ? order.get(r.ep) : 1e6; r.key = `${r.layer}|${r.ruleId}|${r.path}|${r.code}`; rows.push(r); };
  for (const p of T.checkSerializable(d.x)) add({ layer: 'xsd', sev: p.severity, ruleId: 'XSD', path: p.path, code: p.messageKey, text: T.formatMessage(p), specRef: ['ASI 3.0.1 XSD'], params: p.params });
  for (const p of T.validate(d.x)) add({ layer: 'rule', sev: p.severity, ruleId: p.ruleId, path: p.path, code: p.messageKey, text: T.formatMessage(p), specRef: p.specRef, params: p.params, literal: !!p.literalSchematron });
  const ex = examplesFor(d);
  let sigs = [];
  try { sigs = T.previewScenarios(d.x.root, ex.map((e) => [e.responses]), { random: mulberry(SEEDS[0]) }); } catch (e) { sigs = []; }
  const tries = `${ex.length} tries (${ex.map((e) => e.label).join(', ')})`;
  for (const s of sigs) {
    const path = s.path || `/${d.x.root.name}[1]`;
    const text = (SIGTEXT[s.message.code] || (() => T.formatModelMessage(s.message, T.previewMessagesEn)))(s.message.params, tries);
    const same = s.kind === 'feedback-not-shown' && rows.find((r) => r.ruleId === 'FB-01' && r.ep === path);
    if (same) { same.tried = { text, signal: s }; continue; }
    add({ layer: 'tried', sev: s.severity, ruleId: s.ruleId, path, code: s.message.code, text, specRef: s.specRef, params: s.message.params, signal: s, examples: ex });
  }
  if (T.asiVersionOf(d.x) === '3.0.0') add({ layer: 'update', sev: 'update', ruleId: 'UPDATE', path: `/${d.x.root.name}[1]`, code: 'asi-3.0.0', text: 'This question is QTI 3.0.0. It is written as QTI 3.0.1 when you save; nothing else changes.', specRef: ['ADR 0006'], params: {} });
  rows.sort((a, b) => a.order - b.order || (a.path < b.path ? -1 : 1));
  rows.forEach((r) => { r.fixes = fixesFor(d, r); });
  d._p = { ver: d.ver, rows };
  return rows;
}
const counts = (rows) => ({ error: rows.filter((r) => r.sev === 'error').length, warning: rows.filter((r) => r.sev === 'warning').length, tried: rows.filter((r) => r.layer === 'tried').length, update: rows.filter((r) => r.layer === 'update').length });

// ---------- fixes: editor actions on the tree (the "suggestions" of the spelling check) ----------
const LANGS = [['en', 'English'], ['nl', 'Dutch'], ['de', 'German'], ['fr', 'French']];
const langName = (c) => (LANGS.find(([v]) => v === c) || [c, c])[1];
function rpRules(d) { const rp = kid(d.x.root, 'qti-response-processing'); return rp ? kids(rp) : []; }
// Which top-level rule (1-based) holds this path, and does a condition read an outcome that a later rule sets?
function laterAssignment(d, signal) {
  const nr = signal.detail.notRun && signal.detail.notRun[0]; if (!nr || nr.takenInstead !== null || !nr.branch) return null;
  const m = /qti-response-processing\[1\]\/qti-response-condition\[(\d+)\]/.exec(nr.branch); if (!m) return null;
  const rules = rpRules(d); const conds = rules.filter((r) => r.name === 'qti-response-condition');
  const cond = conds[Number(m[1]) - 1]; const idx = rules.indexOf(cond);
  const reads = []; walk(cond, (x) => { if (x.name === 'qti-variable') reads.push(x.attributes.identifier); });
  const outs = new Set(kids(d.x.root, 'qti-outcome-declaration').map((o) => o.attributes.identifier));
  for (const id of reads) { if (!outs.has(id)) continue; const j = rules.findIndex((r, k) => k > idx && assigns(r).some((a) => a.attributes.identifier === id) || (k > idx && r.name === 'qti-set-outcome-value' && r.attributes.identifier === id)); if (j > idx) return { cond, idx, later: j, id }; }
  return null;
}
function fixesFor(d, r) {
  const x = d.x; const target = at(x, r.ep); const out = [];
  const fx1 = (label, run) => out.push({ label, run });
  if (r.layer === 'xsd' && target && target.name === 'p') {
    const par = parentOf(x.root, target);
    if (par && /^qti-(feedback-block|modal-feedback|rubric-block)$/.test(par.name)) fx1('Put the text in a content body', () => { const body = el('qti-content-body', {}, par.children.filter((c) => c.kind === 'element' || c.value.trim())); par.children = [body]; return 'The text is in a content body now.'; });
  }
  switch (r.ruleId) {
    case 'AUTH-16': if (r.code.endsWith('no-language')) fx1(`Set language: ${langName(W.contentLang)}`, () => { x.root.attributes['xml:lang'] = W.contentLang; return `Language set to ${langName(W.contentLang)}.`; }); break;
    case 'EXT-01': if (target && r.params.attribute) { const a = String(r.params.attribute); const low = a.toLowerCase(); if (/^data-/.test(a) && low !== a) fx1(`Rename to ${low}`, () => { const v = target.attributes[a]; delete target.attributes[a]; target.attributes[low] = v; return `Renamed to ${low}.`; }); } break;
    case 'ALT-01': if (target) { out.push({ label: 'Describe the picture…', ask: 'Description of the picture', run: (text) => { target.attributes.alt = text; delete target.attributes['data-qte-needs-description']; return 'The picture has a description.'; } }); fx1('Mark as decorative', () => { target.attributes.alt = ''; delete target.attributes['data-qte-needs-description']; target.attributes.role = 'presentation'; return 'Marked as decorative: a screen reader skips it.'; }); } break;
    case 'IDREF-01': if (target && r.code.endsWith('dangling') && r.params.attribute && String(r.params.attribute).startsWith('aria-')) fx1(`Remove the reference to “${r.params.id}”`, () => { delete target.attributes[r.params.attribute]; return 'Reference removed.'; });
      if (target && r.code.endsWith('duplicate-id')) { const nid = `${r.params.id}-2`; fx1(`Rename this one to “${nid}”`, () => { target.attributes.id = nid; return `Renamed to ${nid}.`; }); } break;
    case 'MINMAX-01': if (target) { const mx = target.attributes['max-choices']; const mn = target.attributes['min-choices']; fx1(`Set the minimum to ${mx}`, () => { target.attributes['min-choices'] = mx; return `Minimum is ${mx} now.`; }); if (mx !== '0') fx1(`Set the maximum to ${mn}`, () => { target.attributes['max-choices'] = mn; return `Maximum is ${mn} now.`; }); } break;
    case 'AUTH-11': if (target) { const n = String(r.params.count ?? 1); fx1(`Set the minimum to 1`, () => { target.attributes['min-choices'] = '1'; return 'Minimum is 1 now.'; }); } break;
    case 'AUTH-02': if (target) fx1('Remove this choice', () => { const p = parentOf(x.root, target); p.children = p.children.filter((c) => c !== target); return 'Choice removed.'; }); break;
    case 'BIND-01': if (target) { const id = target.attributes['response-identifier']; const bt = target.name === 'qti-text-entry-interaction' ? 'string' : 'identifier'; fx1(`Declare ${id} as ${bt === 'string' ? 'text' : 'a choice'}`, () => { const decls = kids(x.root, 'qti-response-declaration'); const last = decls[decls.length - 1]; const i = x.root.children.indexOf(last); x.root.children.splice(i + 1, 0, tx('\n  '), el('qti-response-declaration', { identifier: id, cardinality: 'single', 'base-type': bt })); return `${id} is declared.`; }); } break;
    case 'BIND-02': if (target && r.code.endsWith('wrong-base-type')) { const id = target.attributes['response-identifier']; const dc = kids(x.root, 'qti-response-declaration').find((q) => q.attributes.identifier === id); if (dc) fx1(`Change the type of ${id} to ${r.params.expected}`, () => { dc.attributes['base-type'] = String(r.params.expected).split(/[ ,|]/)[0]; return `${id} has type ${dc.attributes['base-type']} now.`; }); } break;
    case 'TIME-01': fx1('Make the question time-dependent', () => { x.root.attributes['time-dependent'] = 'true'; return 'The question is time-dependent now.'; }); break;
    case 'FB-01': case 'PREV-02': break;
  }
  if (r.layer === 'tried' && r.signal && r.signal.kind === 'feedback-not-shown' || r.tried) {
    const sig = r.signal || r.tried.signal; const la = laterAssignment(d, sig);
    if (la) fx1(`Move rule ${la.idx + 1} after rule ${la.later + 1}`, () => { const rp = kid(x.root, 'qti-response-processing'); const els = kids(rp); const mv = els[la.idx]; const after = els[la.later]; rp.children = rp.children.filter((c) => c !== mv); const j = rp.children.indexOf(after); rp.children.splice(j + 1, 0, tx('\n    '), mv); return `Rule ${la.idx + 1} now runs after ${la.id} has its value.`; });
  }
  return out;
}
function applyFix(d, f, arg) { const msg = f.run(arg); touch(d); return msg; }
