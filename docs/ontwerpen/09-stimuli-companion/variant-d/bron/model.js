// ===== Step 9, variant D "The sharing sheet": the package model, QTI in and out =====
// A package is a set of files: items, shared texts (stimuli) and the manifest. The editor keeps them as it shows
// them: an item has blocks, one question, links to shared texts (qti-assessment-stimulus-ref) with a place
// (ADR 0015, ADR 0040) and its companion materials; a shared text has blocks and stylesheets; the manifest has
// resources with dependencies. Everything shown as a problem comes from validatePackage of packages/qti-model.
const QTI_NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const CP_NS = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1';
const RPT = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const kids = (el, name) => [...el.children].filter((c) => !name || c.localName === name);
const kid = (el, name) => kids(el, name)[0] || null;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const clone = (o) => JSON.parse(JSON.stringify(o));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'text';
const parse = (xml, file) => { const d = new DOMParser().parseFromString(xml, 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw new Error('XML does not parse: ' + file); return d.documentElement; };
const dirOf = (p) => p.slice(0, p.lastIndexOf('/') + 1);
/** A relative href from one package file to another, and back. */
function relHref(from, to) { const a = dirOf(from).split('/').filter(Boolean); const b = to.split('/'); let i = 0; while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++; return '../'.repeat(a.length - i) + b.slice(i).join('/'); }
function resolveHref(from, href) { const out = dirOf(from).split('/').filter(Boolean); for (const s of href.split('/')) { if (s === '..') out.pop(); else if (s !== '.') out.push(s); } return out.join('/'); }

// --- blocks: what a text is made of (the same in an item body and a stimulus body) ----------------------------
// {t:'p'|'h2', s} · {t:'table', head:[…], rows:[[…]]} · {t:'dock', id} (item only: "the shared text goes here")
function readBlocks(parent) {
  const out = [];
  for (const el of kids(parent)) {
    const n = el.localName;
    if (n === 'p' || n === 'h2') out.push({ t: n, s: txt(el) });
    else if (n === 'table') out.push({ t: 'table', head: kids(kid(kid(el, 'thead'), 'tr')).map(txt), rows: kids(kid(el, 'tbody'), 'tr').map((r) => kids(r).map(txt)) });
    else if (n === 'div' && el.hasAttribute('data-stimulus-idref')) out.push({ t: 'dock', id: el.getAttribute('data-stimulus-idref') });
  }
  return out;
}
function blocksXml(blocks, ind) {
  return blocks.map((b) => {
    if (b.t === 'dock') return `${ind}<div class="qti-shared-stimulus" data-stimulus-idref="${esc(b.id)}"></div>`;
    if (b.t === 'table') return `${ind}<table>\n${ind}  <thead>\n${ind}    <tr>${b.head.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>\n${ind}  </thead>\n${ind}  <tbody>\n${b.rows.map((r) => `${ind}    <tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('\n')}\n${ind}  </tbody>\n${ind}</table>`;
    return `${ind}<${b.t}>${esc(b.s)}</${b.t}>`;
  }).join('\n');
}

// --- companion materials (info§5.33): the order of the parts is fixed ---------------------------------------------
const CALC = { basic: 'Basic', standard: 'Standard', scientific: 'Scientific', graphing: 'Graphing' };
const CALC_DESC = { basic: 'A basic calculator: add, subtract, multiply, divide.', standard: 'A standard calculator with memory, percent and square root.', scientific: 'A scientific calculator with powers, roots, logarithms and trigonometry.', graphing: 'A graphing calculator.' };
const UNITS = { si: ['Millimeter', 'Centimeter', 'Meter', 'Kilometer'], us: ['Inch', 'Foot', 'Yard', 'Mile'] };
const ANGLE = { si: ['Radian'], us: ['Degree', 'Minute', 'Second'] };
const inc = (el) => (el ? { v: txt(el), unit: el.getAttribute('unit') } : null);
function readComp(root) {
  const c = { calc: null, rule: null, prot: null, phys: '', rest: [] };
  const info = kid(root, 'qti-companion-materials-info'); if (!info) return c;
  const ser = (el) => new XMLSerializer().serializeToString(el).replace(/ xmlns="[^"]+"/, '');
  for (const el of kids(info)) {
    const n = el.localName;
    if (n === 'qti-calculator' && !c.calc && !kid(el, 'qti-calculator-info')) c.calc = { type: txt(kid(el, 'qti-calculator-type')), desc: txt(kid(el, 'qti-description')) };
    else if (n === 'qti-rule' && !c.rule) { const sys = kid(el, 'qti-rule-system-si') ? 'si' : 'us'; const s = kid(el, 'qti-rule-system-' + sys); c.rule = { desc: txt(kid(el, 'qti-description')), sys, min: txt(kid(s, 'qti-minimum-length')), minor: inc(kid(s, 'qti-minor-increment')), major: inc(kid(s, 'qti-major-increment')) }; }
    else if (n === 'qti-protractor' && !c.prot) { const sys = kid(el, 'qti-increment-si') ? 'si' : 'us'; const s = kid(el, 'qti-increment-' + sys); c.prot = { desc: txt(kid(el, 'qti-description')), sys, minor: inc(kid(s, 'qti-minor-increment')), major: inc(kid(s, 'qti-major-increment')) }; }
    else if (n === 'qti-physical-material' && !c.phys) c.phys = txt(el);
    else c.rest.push({ n, xml: ser(el) }); // a second calculator, digital material, extensions: kept as they are
  }
  return c;
}
function compXml(c) {
  const L = []; const rest = (n) => c.rest.filter((r) => r.n === n).forEach((r) => L.push('    ' + r.xml));
  const incX = (tag, i) => (i && i.v !== '' ? `        <${tag} unit="${esc(i.unit)}">${esc(i.v)}</${tag}>\n` : '');
  if (c.calc) L.push(`    <qti-calculator>\n      <qti-calculator-type>${esc(c.calc.type)}</qti-calculator-type>\n      <qti-description>${esc(c.calc.desc)}</qti-description>\n    </qti-calculator>`);
  rest('qti-calculator');
  if (c.rule) L.push(`    <qti-rule>\n      <qti-description>${esc(c.rule.desc)}</qti-description>\n      <qti-rule-system-${c.rule.sys}>\n        <qti-minimum-length>${esc(c.rule.min)}</qti-minimum-length>\n${incX('qti-minor-increment', c.rule.minor)}${incX('qti-major-increment', c.rule.major)}      </qti-rule-system-${c.rule.sys}>\n    </qti-rule>`);
  rest('qti-rule');
  if (c.prot) L.push(`    <qti-protractor>\n      <qti-description>${esc(c.prot.desc)}</qti-description>\n      <qti-increment-${c.prot.sys}>\n${incX('qti-minor-increment', c.prot.minor)}${incX('qti-major-increment', c.prot.major)}      </qti-increment-${c.prot.sys}>\n    </qti-protractor>`);
  rest('qti-protractor'); rest('qti-digital-material');
  if (c.phys) L.push(`    <qti-physical-material>${esc(c.phys)}</qti-physical-material>`);
  rest('qti-physical-material'); c.rest.filter((r) => !r.n.startsWith('qti-')).forEach((r) => L.push('    ' + r.xml));
  return L.length ? `  <qti-companion-materials-info>\n${L.join('\n')}\n  </qti-companion-materials-info>\n` : '';
}
/** One cell of the sheet in words; the same words mean the same QTI. */
const COMP_COLS = [['calc', 'Calculator'], ['rule', 'Ruler'], ['prot', 'Protractor'], ['phys', 'Other material']];
function compSays(c, col) {
  const v = c[col];
  if (!v) return '';
  if (col === 'calc') return CALC[v.type] || v.type;
  if (col === 'rule') return `${v.min} ${v.major ? v.major.unit.toLowerCase() : ''}${v.minor && v.minor.v !== '' ? `, marks per ${v.minor.v} ${v.minor.unit.toLowerCase()}` : ''}`.trim();
  if (col === 'prot') return v.sys === 'si' ? 'Radians' : `Degrees, marks per ${v.major ? v.major.v : ''}°`;
  return v;
}
const compKey = (c, col) => (c[col] ? JSON.stringify(c[col]) : '');

// --- items --------------------------------------------------------------------------------------------------
// refs: [{id, href, title, place}] with place 'player' | 'here' | 'left' | 'right'. 'here' has a dock block among the
// blocks; 'left'/'right' is the form of impl §3.7.7 (ADR 0040): one qti-layout-row with two columns, the docks in one.
function readItem(xml, path) {
  const root = parse(xml, path);
  const it = { kind: 'item', path, id: root.getAttribute('identifier'), title: root.getAttribute('title') || '', lang: root.hasAttribute('xml:lang') ? root.getAttribute('xml:lang') : null, refs: [], w: 6, blocks: [], q: null, comp: readComp(root) };
  it.refs = kids(root, 'qti-assessment-stimulus-ref').map((r) => ({ id: r.getAttribute('identifier'), href: r.getAttribute('href'), title: r.getAttribute('title') || '', place: 'player' }));
  let body = kid(root, 'qti-item-body');
  const row = kids(body).length === 1 && kid(body, 'div') && /\bqti-layout-row\b/.test(kid(body, 'div').getAttribute('class') || '') ? kid(body, 'div') : null;
  if (row) {
    const cols = kids(row, 'div'); const wOf = (c) => +(/\bqti-layout-col(\d+)\b/.exec(c.getAttribute('class') || '') || [])[1];
    // ADR 0040 point 4: a column with only docking elements, or the column that is the docking element itself
    const docksOf = (c) => (c.hasAttribute('data-stimulus-idref') && kids(c).length === 0 ? [c] : kids(c).length > 0 && kids(c).every((d) => d.hasAttribute('data-stimulus-idref')) ? kids(c) : []);
    const onlyDocks = (c) => docksOf(c).length > 0;
    if (cols.length === 2 && wOf(cols[0]) + wOf(cols[1]) === 12 && (onlyDocks(cols[0]) || onlyDocks(cols[1]))) {
      const si = onlyDocks(cols[0]) ? 0 : 1; it.w = wOf(cols[si]);
      for (const d of docksOf(cols[si])) { const r = it.refs.find((r) => r.id === d.getAttribute('data-stimulus-idref')); if (r) r.place = si === 0 ? 'left' : 'right'; }
      body = cols[1 - si];
    }
  }
  it.blocks = readBlocks(body);
  for (const b of it.blocks) if (b.t === 'dock') { const r = it.refs.find((r) => r.id === b.id); if (r) r.place = 'here'; }
  const ci = kid(body, 'qti-choice-interaction'); const decl = kid(root, 'qti-response-declaration');
  if (ci) it.q = { prompt: txt(kid(ci, 'qti-prompt')), opts: kids(ci, 'qti-simple-choice').map((c) => ({ id: c.getAttribute('identifier'), s: txt(c) })), correct: txt(kid(decl, 'qti-correct-response')) };
  return it;
}
function writeItem(it) {
  const side = it.refs.filter((r) => r.place === 'left' || r.place === 'right');
  const inner = (ind) => [blocksXml(it.blocks.filter((b) => b.t !== 'dock' || it.refs.some((r) => r.id === b.id && r.place === 'here')), ind), it.q ? `${ind}<qti-choice-interaction response-identifier="RESPONSE" max-choices="1">\n${ind}  <qti-prompt>${esc(it.q.prompt)}</qti-prompt>\n${it.q.opts.map((o) => `${ind}  <qti-simple-choice identifier="${esc(o.id)}">${esc(o.s)}</qti-simple-choice>`).join('\n')}\n${ind}</qti-choice-interaction>` : ''].filter(Boolean).join('\n');
  let body;
  if (side.length) {
    const sc = `      <div class="qti-layout-col${it.w}">\n${side.map((r) => `        <div class="qti-shared-stimulus" data-stimulus-idref="${esc(r.id)}"></div>`).join('\n')}\n      </div>`;
    const qc = `      <div class="qti-layout-col${12 - it.w}">\n${inner('        ')}\n      </div>`;
    body = `    <div class="qti-layout-row">\n${side[0].place === 'left' ? sc + '\n' + qc : qc + '\n' + sc}\n    </div>`;
  } else body = inner('    ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${QTI_NS}"
    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
    xsi:schemaLocation="${QTI_NS} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd"
    identifier="${esc(it.id)}" title="${esc(it.title)}"
    adaptive="false" time-dependent="false"${it.lang !== null && it.lang !== undefined ? ` xml:lang="${esc(it.lang)}"` : ''}>
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response>
      <qti-value>${esc(it.q.correct)}</qti-value>
    </qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
${it.refs.map((r) => `  <qti-assessment-stimulus-ref identifier="${esc(r.id)}" href="${esc(r.href)}"${r.title ? ` title="${esc(r.title)}"` : ''}/>\n`).join('')}${compXml(it.comp)}  <qti-item-body>
${body}
  </qti-item-body>
  <qti-response-processing template="${RPT}"/>
</qti-assessment-item>
`;
}

// --- shared texts (qti-assessment-stimulus, info§4.3) ------------------------------------------------------------
function readStim(xml, path) {
  const root = parse(xml, path);
  const cat = kid(root, 'qti-catalog-info');
  return { kind: 'stim', path, id: root.getAttribute('identifier'), title: root.getAttribute('title') || '', lang: root.hasAttribute('xml:lang') ? root.getAttribute('xml:lang') : null, sheets: kids(root, 'qti-stylesheet').map((s) => s.getAttribute('href')), blocks: readBlocks(kid(root, 'qti-stimulus-body')), catalog: cat ? new XMLSerializer().serializeToString(cat).replace(/ xmlns="[^"]+"/, '') : '' };
}
function writeStim(st) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${QTI_NS}"
    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
    xsi:schemaLocation="${QTI_NS} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_stimulusv3p0p1_v1p0.xsd"
    identifier="${esc(st.id)}" title="${esc(st.title)}"${st.lang !== null && st.lang !== undefined ? ` xml:lang="${esc(st.lang)}"` : ''}>
${st.sheets.map((h) => `  <qti-stylesheet href="${esc(h)}" type="text/css"/>\n`).join('')}  <qti-stimulus-body>
${blocksXml(st.blocks, '    ')}
  </qti-stimulus-body>
${st.catalog ? '  ' + st.catalog + '\n' : ''}</qti-assessment-stimulus>
`;
}

// --- the manifest (CP 3.0.1): resources and their dependencies -------------------------------------------------
function readManifest(xml) {
  const root = parse(xml, 'imsmanifest.xml');
  return { id: root.getAttribute('identifier'), res: kids(kid(root, 'resources'), 'resource').map((r) => ({ id: r.getAttribute('identifier'), type: r.getAttribute('type'), href: r.getAttribute('href'), files: kids(r, 'file').map((f) => f.getAttribute('href')), deps: kids(r, 'dependency').map((d) => d.getAttribute('identifierref')) })) };
}
function writeManifest(m) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="${CP_NS}"
    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
    xsi:schemaLocation="${CP_NS} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqtiv3p0p1_imscpv1p2_v1p0.xsd"
    identifier="${esc(m.id)}">
  <metadata>
    <schema>QTI Package</schema>
    <schemaversion>3.0.1</schemaversion>
  </metadata>
  <organizations/>
  <resources>
${m.res.map((r) => `    <resource identifier="${esc(r.id)}" type="${esc(r.type)}" href="${esc(r.href)}">\n${r.files.map((f) => `      <file href="${esc(f)}"/>\n`).join('')}${r.deps.map((d) => `      <dependency identifierref="${esc(d)}"/>\n`).join('')}    </resource>`).join('\n')}
  </resources>
</manifest>
`;
}

// --- the package ------------------------------------------------------------------------------------------------
function readPackage(files) {
  const P = { items: [], stims: [], manifest: null, other: [] };
  for (const [path, xml] of Object.entries(files)) {
    if (path === 'imsmanifest.xml') P.manifest = readManifest(xml);
    else if (/<qti-assessment-stimulus[\s>]/.test(xml)) P.stims.push(readStim(xml, path));
    else P.items.push(readItem(xml, path));
  }
  const order = (d) => { const i = P.manifest ? P.manifest.res.findIndex((r) => r.href === d.path) : -1; return i < 0 ? 1e9 : i; };
  P.items.sort((a, b) => order(a) - order(b)); P.stims.sort((a, b) => order(a) - order(b));
  return P;
}
const fileOf = (path) => path.slice(path.lastIndexOf('/') + 1);
const stimOfRef = (P, it, r) => P.stims.find((s) => s.path === resolveHref(it.path, r.href)) || null;
const usedBy = (P, st) => P.items.filter((it) => it.refs.some((r) => stimOfRef(P, it, r) === st));
const resOf = (P, path) => P.manifest.res.find((r) => r.href === path);
/** Every file of the package as text, as it would be saved. */
function packageFiles(P) { const out = { 'imsmanifest.xml': writeManifest(P.manifest) }; for (const it of P.items) out[it.path] = writeItem(it); for (const s of P.stims) out[s.path] = writeStim(s); return out; }

/** Links an item to a shared text: the reference, the place, and the dependency in the manifest (PKG-03). */
function link(P, it, st, place = 'player') {
  if (it.refs.some((r) => stimOfRef(P, it, r) === st)) return;
  let id = st.id; let n = 2; while (it.refs.some((r) => r.id === id)) id = st.id + '-' + n++;
  const side = it.refs.find((r) => r.place === 'left' || r.place === 'right');
  it.refs.push({ id, href: relHref(it.path, st.path), title: st.title, place: place === 'player' && side ? side.place : place });
  const ri = resOf(P, it.path); const rs = resOf(P, st.path); if (ri && rs && !ri.deps.includes(rs.id)) ri.deps.push(rs.id);
}
function unlink(P, it, ref) {
  const st = stimOfRef(P, it, ref);
  it.refs = it.refs.filter((r) => r !== ref); it.blocks = it.blocks.filter((b) => b.t !== 'dock' || b.id !== ref.id);
  const ri = resOf(P, it.path); const rs = st && resOf(P, st.path); if (ri && rs) ri.deps = ri.deps.filter((d) => d !== rs.id);
}
/** Where the shared text goes in this item (ADR 0040). One side per item: left and right do not mix. */
function setPlace(it, ref, place, at) {
  it.blocks = it.blocks.filter((b) => b.t !== 'dock' || b.id !== ref.id);
  if (place === 'here') it.blocks.splice(Math.min(at ?? 0, it.blocks.length), 0, { t: 'dock', id: ref.id });
  if (place === 'left' || place === 'right') for (const r of it.refs) if (r.place === 'left' || r.place === 'right') r.place = place;
  ref.place = place;
}
/** Moves blocks of an item to a new shared text and leaves the text in place ("here"). */
function shareBlocks(P, it, from, to, title) {
  let base = slug(title); let id = base; let n = 2; while (P.stims.some((s) => s.id === id) || P.manifest.res.some((r) => r.id === id)) id = base + '-' + n++;
  const st = { kind: 'stim', path: `stimuli/${id}.xml`, id, title, lang: it.lang, sheets: [], blocks: it.blocks.slice(from, to + 1).filter((b) => b.t !== 'dock'), catalog: '' };
  P.stims.push(st); P.manifest.res.push({ id, type: 'imsqti_stimulus_xmlv3p0', href: st.path, files: [st.path], deps: [] });
  it.blocks.splice(from, to - from + 1);
  link(P, it, st, 'here'); const ref = it.refs[it.refs.length - 1]; it.blocks.splice(from, 0, { t: 'dock', id: ref.id });
  return st;
}
/** A copy of a shared text for one item only. */
function copyFor(P, st, it) {
  let id = st.id + '-' + it.id; let n = 2; while (P.stims.some((s) => s.id === id)) id = st.id + '-' + it.id + '-' + n++;
  const cp = { ...clone(st), id, path: `stimuli/${id}.xml`, title: `${st.title} (${it.title})` };
  P.stims.push(cp); P.manifest.res.push({ id, type: 'imsqti_stimulus_xmlv3p0', href: cp.path, files: [cp.path], deps: [] });
  const ref = it.refs.find((r) => stimOfRef(P, it, r) === st); const rs = resOf(P, st.path); const ri = resOf(P, it.path);
  ref.href = relHref(it.path, cp.path); ref.title = cp.title; if (ri) { ri.deps = ri.deps.filter((d) => !rs || d !== rs.id); ri.deps.push(id); }
  return cp;
}

// --- problems: the rule catalog on the whole package ---------------------------------------------------------------
function packageProblems(P) {
  const files = packageFiles(P); const documents = new Map(); let manifest;
  for (const [path, xml] of Object.entries(files)) { if (path === 'imsmanifest.xml') manifest = QtiRp.parseManifest(xml); else documents.set(path, QtiRp.parseXml(xml)); }
  const out = [];
  for (const [path, ps] of QtiRp.validatePackage({ entries: Object.keys(files), manifest, documents })) for (const p of ps) out.push({ path, id: p.ruleId, sev: p.severity, variant: p.messageKey.split('.').pop(), msg: QtiRp.formatMessage(p), params: p.params, spec: p.specRef.join(', '), at: p.path });
  return out;
}
