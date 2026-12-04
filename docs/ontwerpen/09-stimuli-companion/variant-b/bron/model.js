// Step 9, variant B "A shared text works like a header in Word". Model, XML, the package and its check.
// The package is built and checked with the app's own code (QtiEngine: createManifest, addResource,
// validatePackage, formatMessage); no own rules.
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const XSD = 'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd';
const escX = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const CALCS = [['', 'None'], ['basic', 'Basic'], ['standard', 'Standard'], ['scientific', 'Scientific'], ['graphing', 'Graphing']];
const RULERS = [['', 'None'], ['si', '30 cm, millimetres'], ['us', '12 inches, 1/16 inch']];
const PROTS = [['', 'None'], ['deg', 'Degrees'], ['rad', 'Radians']];
const MAT0 = () => ({ calc: '', ruler: '', prot: '', digital: [], physical: '' });
const matSig = (m) => [m.calc, m.ruler, m.prot, m.physical].join('|');
const matText = (m) => { const t = [m.calc ? `${m.calc[0].toUpperCase() + m.calc.slice(1)} calculator` : 'No calculator']; if (m.ruler) t.push(m.ruler === 'si' ? 'ruler (cm)' : 'ruler (inches)'); if (m.prot) t.push(`protractor (${m.prot === 'deg' ? 'degrees' : 'radians'})`); m.digital.forEach((x) => t.push(x.label)); if (m.physical) t.push(m.physical); return t.join(', '); };

function initPkg() {
  const ch = (prompt, a, b, c) => ({ k: 'choice', prompt, choices: [a, b, c] });
  const q = (id, title, blocks, extra = {}) => ({ kind: 'item', id, title, path: `items/${id}.xml`, blocks, refs: [], css: [], catalogs: [], side: '', ...extra, mat: { ...MAT0(), ...(extra.mat || {}) } });
  return {
    items: [
      q('q1', 'Bees 1 · Who collects pollen?', [
        { k: 'h', t: 'The life of a bee' },
        { k: 'p', t: 'A honey bee colony has one queen, a few hundred drones and thousands of worker bees.' },
        { k: 'img', src: '../images/bee.png', alt: 'A worker bee on a flower' },
        { k: 'p', t: 'Worker bees collect nectar and pollen. A worker bee lives about six weeks in summer.', gloss: 'pollen' },
        ch('Which bees collect pollen?', 'Worker bees', 'Drones', 'The queen'),
      ], { css: ['../styles/reading.css'], catalogs: [{ id: 'glossary-pollen', def: 'Fine powder from flowers that bees carry home as food.' }], mat: { calc: 'scientific' } }),
      q('q2', 'Bees 2 · How long does a worker live?', [ch('How long does a worker bee live in summer?', 'About six weeks', 'About a year', 'About a day')], { mat: { calc: 'scientific' } }),
      q('q3', 'Bees 3 · Honey', [ch('What do bees make honey from?', 'Nectar', 'Pollen', 'Wax')], { mat: { calc: 'scientific' } }),
      q('q4', 'Bees 4 · The queen', [ch('How many queens does a colony have?', 'One', 'A few hundred', 'Thousands')], { mat: { calc: 'basic' } }),
      q('q5', 'Bees 5 · Flowers per trip', [ch('A bee visits 50 flowers per trip and makes 10 trips. How many flowers is that?', '500', '60', '5000')], { mat: { calc: 'scientific', digital: [{ label: 'Formula sheet', href: '../files/formula-sheet.pdf', mime: 'application/pdf' }] } }),
      q('q6', 'Bees 6 · The waggle dance', [{ k: 'place', ref: 'STIM-BEES' }, ch('Why do bees dance?', 'To show where food is', 'To keep warm', 'To find the queen')],
        { refs: [{ id: 'STIM-BEES', href: '../stimuli/bee-life-v1.xml', title: 'The life of a bee' }], imported: { deps: [] } }),
    ],
    stims: [
      { kind: 'stim', id: 'bee-facts', title: 'Bee facts', path: 'stimuli/bee-facts.xml', lang: 'en', label: '', css: [], catalogs: [], blocks: [{ k: 'p', t: 'A drone is a male bee. It does not collect food.', gloss: 'drone' }, { k: 'table', caption: 'Bee facts', rows: [['', 'Queen', 'Worker', 'Drone'], ['Number', '1', '20 000 – 60 000', '300 – 3 000'], ['Lives', '2 – 5 years', '6 weeks (summer)', '8 weeks'], ['Job', 'Lays eggs', 'Collects food, builds, cleans', 'Mates with a queen']] }] },
    ],
    files: ['images/bee.png', 'styles/reading.css'],
  };
}
const ALLDOCS = (P) => [...P.items, ...P.stims];
const stimByRef = (P, item, ref) => { const r = item.refs.find((x) => x.id === ref); if (!r) return null; const path = resolve(item.path, r.href); return P.stims.find((s) => s.path === path) || null; };
function resolve(from, href) { const parts = from.split('/').slice(0, -1); for (const seg of href.split('/')) { if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg); } return parts.join('/'); }
const rel = (from, to) => { const up = from.split('/').length - 1; return '../'.repeat(up) + to; };
const usedBy = (P, stim) => P.items.filter((it) => it.refs.some((r) => resolve(it.path, r.href) === stim.path));

// ---------- XML ----------
function textXML(b, catalogs) {
  let t = escX(b.t);
  if (b.gloss) { const c = catalogs.find((x) => x.id === `glossary-${b.gloss}`); const id = c ? c.id : `glossary-${b.gloss}`; t = t.replace(new RegExp(`\\b${b.gloss}\\b`), `<span data-catalog-idref="${id}">${b.gloss}</span>`); }
  return t;
}
function blockXML(b, doc, I) {
  if (b.k === 'h') return `${I}<h3>${escX(b.t)}</h3>`;
  if (b.k === 'p') return `${I}<p>${textXML(b, doc.catalogs)}</p>`;
  if (b.k === 'img') return `${I}<figure><img src="${b.src}" alt="${escX(b.alt)}" width="160" height="110"/></figure>`;
  if (b.k === 'table') return `${I}<table>\n${I}  <caption>${escX(b.caption)}</caption>\n${b.rows.map((r, i) => `${I}  <tr>${r.map((c, j) => (i === 0 || j === 0 ? `<th${i === 0 ? ' scope="col"' : ' scope="row"'}>${escX(c)}</th>` : `<td>${escX(c)}</td>`)).join('')}</tr>`).join('\n')}\n${I}</table>`;
  if (b.k === 'place') return `${I}<div class="qti-shared-stimulus" data-stimulus-idref="${b.ref}"></div>`;
  return `${I}<qti-choice-interaction response-identifier="RESPONSE" max-choices="1">\n${I}  <qti-prompt>${escX(b.prompt)}</qti-prompt>\n${b.choices.map((c, i) => `${I}  <qti-simple-choice identifier="${'ABC'[i]}">${escX(c)}</qti-simple-choice>`).join('\n')}\n${I}</qti-choice-interaction>`;
}
const catXML = (doc, I) => (doc.catalogs.length ? `${I}<qti-catalog-info>\n${doc.catalogs.map((c) => `${I}  <qti-catalog id="${c.id}">\n${I}    <qti-card support="glossary-on-screen">\n${I}      <qti-html-content>${escX(c.def)}</qti-html-content>\n${I}    </qti-card>\n${I}  </qti-catalog>`).join('\n')}\n${I}</qti-catalog-info>\n` : '');
const cssXML = (doc, I) => doc.css.map((h) => `${I}<qti-stylesheet href="${h}" type="text/css"/>\n`).join('');
function matXML(m, I) {
  const parts = [];
  if (m.calc) parts.push(`${I}  <qti-calculator>\n${I}    <qti-calculator-type>${m.calc}</qti-calculator-type>\n${I}    <qti-description>${m.calc[0].toUpperCase() + m.calc.slice(1)} calculator</qti-description>\n${I}  </qti-calculator>`);
  if (m.ruler === 'si') parts.push(`${I}  <qti-rule>\n${I}    <qti-description>Ruler, 30 cm</qti-description>\n${I}    <qti-rule-system-si>\n${I}      <qti-minimum-length>30</qti-minimum-length>\n${I}      <qti-minor-increment unit="Millimeter">1</qti-minor-increment>\n${I}      <qti-major-increment unit="Centimeter">1</qti-major-increment>\n${I}    </qti-rule-system-si>\n${I}  </qti-rule>`);
  if (m.ruler === 'us') parts.push(`${I}  <qti-rule>\n${I}    <qti-description>Ruler, 12 inches</qti-description>\n${I}    <qti-rule-system-us>\n${I}      <qti-minimum-length>12</qti-minimum-length>\n${I}      <qti-minor-increment unit="Inch">0.0625</qti-minor-increment>\n${I}      <qti-major-increment unit="Inch">1</qti-major-increment>\n${I}    </qti-rule-system-us>\n${I}  </qti-rule>`);
  if (m.prot === 'deg') parts.push(`${I}  <qti-protractor>\n${I}    <qti-description>Protractor, degrees</qti-description>\n${I}    <qti-increment-us>\n${I}      <qti-minor-increment unit="Degree">1</qti-minor-increment>\n${I}      <qti-major-increment unit="Degree">10</qti-major-increment>\n${I}    </qti-increment-us>\n${I}  </qti-protractor>`);
  if (m.prot === 'rad') parts.push(`${I}  <qti-protractor>\n${I}    <qti-description>Protractor, radians</qti-description>\n${I}    <qti-increment-si>\n${I}      <qti-minor-increment unit="Radian">0.05</qti-minor-increment>\n${I}      <qti-major-increment unit="Radian">0.5</qti-major-increment>\n${I}    </qti-increment-si>\n${I}  </qti-protractor>`);
  m.digital.forEach((x) => parts.push(`${I}  <qti-digital-material label="${escX(x.label)}" mime-type="${x.mime}">\n${I}    <qti-file-href>${escX(x.href)}</qti-file-href>\n${I}  </qti-digital-material>`));
  if (m.physical) parts.push(`${I}  <qti-physical-material>${escX(m.physical)}</qti-physical-material>`);
  return parts.length ? `${I}<qti-companion-materials-info>\n${parts.join('\n')}\n${I}</qti-companion-materials-info>\n` : '';
}
function itemXML(it) {
  const I = '  ', J = I + I;
  let body;
  if (it.side) {
    const place = it.blocks.filter((b) => b.k === 'place' && b.ref === it.side); const rest = it.blocks.filter((b) => !(b.k === 'place' && b.ref === it.side));
    const left = it.sideAt === 'right' ? rest : place, right = it.sideAt === 'right' ? place : rest;
    const w = it.sideW || 6; const wl = it.sideAt === 'right' ? 12 - w : w; // ADR 0040: always 12 together, no offsets
    body = `${J}<div class="qti-layout-row">\n${J}  <div class="qti-layout-col${wl}">\n${left.map((b) => blockXML(b, it, J + '    ')).join('\n')}\n${J}  </div>\n${J}  <div class="qti-layout-col${12 - wl}">\n${right.map((b) => blockXML(b, it, J + '    ')).join('\n')}\n${J}  </div>\n${J}</div>`;
  } else body = it.blocks.map((b) => blockXML(b, it, J)).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${NS} ${XSD}" identifier="${it.id}" title="${escX(it.title)}" xml:lang="en" adaptive="false" time-dependent="false">
${I}<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
${I}${I}<qti-correct-response><qti-value>A</qti-value></qti-correct-response>
${I}</qti-response-declaration>
${I}<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1">
${I}${I}<qti-default-value><qti-value>0</qti-value></qti-default-value>
${I}</qti-outcome-declaration>
${it.refs.map((r) => `${I}<qti-assessment-stimulus-ref identifier="${r.id}" href="${r.href}" title="${escX(r.title)}"/>\n`).join('')}${matXML(it.mat, I)}${cssXML(it, I)}${I}<qti-item-body>
${body}
${I}</qti-item-body>
${catXML(it, I)}${I}<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;
}
function stimXML(s) {
  const I = '  ';
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${NS} ${XSD}" identifier="${s.id}" title="${escX(s.title)}"${s.label ? ` label="${escX(s.label)}"` : ''} xml:lang="${s.lang || 'en'}" tool-name="QTI 3 Editor" tool-version="0.9">
${cssXML(s, I)}${I}<qti-stimulus-body>
${s.blocks.map((b) => blockXML(b, s, I + I)).join('\n')}
${I}</qti-stimulus-body>
${catXML(s, I)}</qti-assessment-stimulus>`;
}
const docXML = (d) => (d.kind === 'item' ? itemXML(d) : stimXML(d));

// ---------- the package: resources and dependencies ----------
// The editor keeps dependencies complete (ADR 0015) for everything it made; an imported item keeps
// what it came with until the author fixes it.
function mediaOf(d) { const out = []; d.blocks.forEach((b) => { if (b.k === 'img') out.push(resolve(d.path, b.src)); }); d.css.forEach((h) => out.push(resolve(d.path, h))); if (d.mat) d.mat.digital.forEach((x) => out.push(resolve(d.path, x.href))); return out; }
const resId = (d) => `RES-${d.id}`;
function resources(P) {
  const docs = ALLDOCS(P); const media = {}; docs.forEach((d) => mediaOf(d).forEach((m) => { (media[m] = media[m] || []).push(d); }));
  const shared = Object.keys(media).filter((m) => media[m].length > 1);
  const out = docs.map((d) => {
    const own = mediaOf(d).filter((m) => !shared.includes(m) && P.files.includes(m));
    const deps = d.imported ? d.imported.deps.slice() : [...d.refs ? d.refs.map((r) => { const s = P.stims.find((x) => x.path === resolve(d.path, r.href)); return s && resId(s); }).filter(Boolean) : [], ...mediaOf(d).filter((m) => shared.includes(m)).map((m) => `RES-${m.replace(/[^A-Za-z0-9]/g, '-')}`)];
    return { identifier: resId(d), type: d.kind === 'item' ? 'imsqti_item_xmlv3p0' : 'imsqti_stimulus_xmlv3p0', href: d.path, files: [d.path, ...own], dependencies: [...new Set(deps)] };
  });
  shared.forEach((m) => out.push({ identifier: `RES-${m.replace(/[^A-Za-z0-9]/g, '-')}`, type: 'webcontent', files: [m], dependencies: [] }));
  P.files.filter((f) => !media[f]).forEach((f) => out.push({ identifier: `RES-${f.replace(/[^A-Za-z0-9]/g, '-')}`, type: 'webcontent', files: [f], dependencies: [] }));
  return out;
}
function buildManifest(P) { const m = QtiEngine.createManifest({ identifier: 'bees-package' }); resources(P).forEach((r) => QtiEngine.addResource(m.root, r)); return m; }
function manifestXML(P) { return QtiEngine.writeManifest(buildManifest(P), { pretty: true }).xml; }
// the check: every document with the package as context (validatePackage)
function checkPackage(P) {
  const docs = new Map(); const parseErr = [];
  ALLDOCS(P).forEach((d) => { try { docs.set(d.path, QtiEngine.parseDocument(docXML(d))); } catch (e) { parseErr.push({ doc: d, text: String(e.message || e) }); } });
  const manifest = buildManifest(P);
  const entries = ['imsmanifest.xml', ...ALLDOCS(P).map((d) => d.path), ...P.files];
  const res = QtiEngine.validatePackage({ entries, manifest, documents: docs });
  const out = [];
  for (const [path, list] of res) for (const pr of list) {
    const doc = ALLDOCS(P).find((d) => d.path === path || (pr.params && pr.params.resource === resId(d)));
    out.push({ rule: pr.ruleId, key: pr.messageKey, sev: pr.severity, text: QtiEngine.formatMessage(pr), params: pr.params, path, doc });
  }
  parseErr.forEach((e) => out.push({ rule: 'XML', sev: 'error', text: e.text, path: e.doc.path, doc: e.doc }));
  return out;
}
