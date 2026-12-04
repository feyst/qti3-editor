// Step 10, variant B "File › Info, as in Word". Fixtures, the package as the app's QtiPackage, and
// the few editor operations the model does not have yet (rename a file with its links, metadata
// fields). Reading, upgrading, building, finalizing, writing and checking come from QtiEngine.
const T = QtiEngine;
const ASI = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const CP = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1';
const CPX = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_extensionv1p2';
const LOM = T.LOM_NAMESPACE, CSM = T.CSM_NAMESPACE, QTIM = T.QTI_METADATA_NAMESPACE, AFA = T.AFA_DRD_NAMESPACE;
const XSD300 = 'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0_v1p0.xsd';
const XSD301 = 'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd';
const escX = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LANGS = [['en', 'English'], ['nl', 'Dutch'], ['de', 'German'], ['fr', 'French'], ['', 'Unknown']];
const langName = (v) => (LANGS.find((x) => x[0] === v) || [v, v])[1];

// ---------- fixtures ----------
const PNG = (n) => T.textToBytes(`\x89PNG fake image ${n} `.repeat(40 + n.length));
function itemXML({ id, title, lang, img, alt, prompt, choices, xsd = XSD301, stim }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${ASI}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${ASI} ${xsd}" identifier="${id}" title="${escX(title)}"${lang === undefined ? '' : ` xml:lang="${lang}"`} adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
${stim ? `  <qti-assessment-stimulus-ref identifier="STIM" href="../stimuli/bee-life.xml" title="The life of a bee"/>\n` : ''}  <qti-item-body>
${img ? `    <p><img src="${img}" alt="${escX(alt)}" width="160" height="110"/></p>\n` : ''}    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>${escX(prompt)}</qti-prompt>
${choices.map((c, i) => `      <qti-simple-choice identifier="${'ABC'[i]}">${escX(c)}</qti-simple-choice>`).join('\n')}
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;
}
const stimXML = (xsd = XSD301) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${ASI}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${ASI} ${xsd}" identifier="bee-life" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body>
    <p>A honey bee colony has one queen, a few hundred drones and thousands of worker bees.</p>
  </qti-stimulus-body>
</qti-assessment-stimulus>
`;
const BEES = [
  ['q1', 'Bees 1 · Who collects pollen?', 'Which bees collect pollen?', ['Worker bees', 'Drones', 'The queen'], '../images/bee.png', 'A worker bee on a flower'],
  ['q2', 'Bees 2 · Flowers', 'Which flower do bees visit most?', ['Clover', 'Grass', 'Moss'], '../images/flower.jpg', 'A clover flower'],
  ['q3', 'Bees 3 · Honey', 'What do bees make honey from?', ['Nectar', 'Pollen', 'Wax'], '../images/bee.png', 'A worker bee on a flower'],
  ['q4', 'Bees 4 · The queen', 'How many queens does a colony have?', ['One', 'A few hundred', 'Thousands'], null, null, true],
  ['q5', 'Bees 5 · Wings', 'How many wings does a bee have?', ['Four', 'Two', 'Six'], '../images/bee.png', 'A worker bee on a flower'],
  ['q6', 'Bees 6 · Drones', 'What do drones do?', ['Mate with a queen', 'Collect food', ''], null, null, true],
  ['q7', 'Bees 7 · A busy day', 'When are bees busiest?', ['Midday', 'Midnight', 'Early morning'], '../images/graph.png', 'Bee visits per hour'],
  ['q8', 'Bees 8 · Stings', 'Can a worker bee sting twice?', ['No', 'Yes', 'Only in winter'], null, null],
];
// A QTI 3.0.0 package as another tool wrote it: 3.0.0 schema, a variant with AfA DRD, an unknown LOM
// field and an extension, metadata that no longer matches its item, a file nobody uses and a picture
// whose name differs in case.
function fixture300() {
  const files = [];
  BEES.forEach(([id, title, prompt, choices, img, alt, stim]) => files.push(QtiEngine.textFile(`items/${id}.xml`, itemXML({ id, title, lang: id === 'q8' ? undefined : 'en', img, alt, prompt, choices, xsd: XSD300, stim }))));
  files.push(QtiEngine.textFile('stimuli/bee-life.xml', stimXML(XSD300)));
  files.push({ path: 'images/bee.png', bytes: PNG('bee') }, { path: 'images/flower.jpg', bytes: PNG('flower') }, { path: 'images/Graph.png', bytes: PNG('graph') }, { path: 'images/old-logo.png', bytes: PNG('logo') }, { path: 'media/q2-spoken.mp3', bytes: PNG('mp3') });
  const lom = (id, title, extra = '') => `<lom:lom><lom:general><lom:identifier><lom:entry>${id}</lom:entry></lom:identifier><lom:title><lom:string language="en">${escX(title)}</lom:string></lom:title><lom:language>en</lom:language></lom:general>${extra}<lom:technical><lom:format>text/x-imsqti-item-xml</lom:format></lom:technical></lom:lom>`;
  const res = BEES.map(([id, title, , , img, , stim]) => {
    const deps = [stim ? '<dependency identifierref="RES-bee-life"/>' : '', img === '../images/bee.png' ? '<dependency identifierref="RES-bee-png"/>' : ''].join('');
    const own = img === '../images/flower.jpg' ? '<file href="images/flower.jpg"/>' : img === '../images/graph.png' ? '<file href="images/graph.png"/>' : '';
    const qtim = id === 'q3' ? '<qtim:qtiMetadata><qtim:timeDependent>true</qtim:timeDependent><qtim:interactionType>textEntryInteraction</qtim:interactionType><qtim:toolName>OldTool</qtim:toolName></qtim:qtiMetadata>' : '';
    const ltitle = id === 'q5' ? 'Bees 5' : title;
    const extra = id === 'q1' ? '<lom:classification><lom:purpose><lom:source>LOMv1.0</lom:source><lom:value>discipline</lom:value></lom:purpose><lom:taxonPath><lom:source><lom:string language="en">School subjects</lom:string></lom:source><lom:taxon><lom:id>BIO</lom:id></lom:taxon></lom:taxonPath></lom:classification><school:reviewStatus xmlns:school="urn:example:school">approved</school:reviewStatus>' : '';
    const variant = id === 'q2' ? `<cpext:variant identifier="VAR-q2-spoken" identifierref="RES-q2-spoken"><cpext:metadata><afa:accessForAllResource><afa:accessModeAdapted>visual</afa:accessModeAdapted><afa:adaptationType>auditoryRepresentation</afa:adaptationType><afa:isAdaptationOf>RES-q2</afa:isAdaptationOf></afa:accessForAllResource></cpext:metadata></cpext:variant>` : '';
    return `    <resource identifier="RES-${id}" type="imsqti_item_xmlv3p0" href="items/${id}.xml"><metadata>${qtim}${lom(id, ltitle, extra)}</metadata><file href="items/${id}.xml"/>${own}${deps}${variant}</resource>`;
  });
  res.push('    <resource identifier="RES-bee-life" type="imsqti_stimulus_xmlv3p0" href="stimuli/bee-life.xml"><file href="stimuli/bee-life.xml"/></resource>');
  res.push('    <resource identifier="RES-bee-png" type="webcontent"><file href="images/bee.png"/></resource>');
  res.push('    <resource identifier="RES-logo" type="webcontent"><file href="images/old-logo.png"/></resource>');
  res.push('    <resource identifier="RES-q2-spoken" type="webcontent"><file href="media/q2-spoken.mp3"/></resource>');
  const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="${CP}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:lom="${LOM}" xmlns:qtim="${QTIM}" xmlns:cpext="${CPX}" xmlns:afa="${AFA}" identifier="MAN-bees" xsi:schemaLocation="${CP} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqtiv3p0_imscpv1p2_v1p0.xsd">
  <metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion><lom:lom><lom:general><lom:title><lom:string language="en">Bees</lom:string></lom:title><lom:language>en</lom:language></lom:general></lom:lom></metadata>
  <organizations/>
  <resources>
${res.join('\n')}
  </resources>
</manifest>
`;
  files.push(QtiEngine.textFile('imsmanifest.xml', manifest));
  return QtiEngine.zipPackage(QtiEngine.createPackageData(files));
}
const LOOSE = () => itemXML({ id: 'photosynthesis-1', title: 'Photosynthesis 1', lang: 'en', prompt: 'What do plants need for photosynthesis?', choices: ['Light, water and carbon dioxide', 'Only water', 'Only soil'] });
// 200 questions, 10 shared texts, 150 media files (scale)
function fixtureBig() {
  const files = []; const res = [];
  for (let s = 1; s <= 10; s++) { const id = `text-${String(s).padStart(2, '0')}`; files.push(QtiEngine.textFile(`stimuli/${id}.xml`, stimXML().replace(/bee-life/g, id).replace('The life of a bee', `Reading text ${s}`))); res.push(`<resource identifier="RES-${id}" type="imsqti_stimulus_xmlv3p0" href="stimuli/${id}.xml"><file href="stimuli/${id}.xml"/></resource>`); }
  for (let m = 1; m <= 150; m++) files.push({ path: `images/pic-${String(m).padStart(3, '0')}.png`, bytes: PNG(String(m)) });
  for (let q = 1; q <= 200; q++) {
    const id = `q${String(q).padStart(3, '0')}`; const pic = q <= 150 ? `pic-${String(q).padStart(3, '0')}.png` : null; const st = `text-${String(((q - 1) % 10) + 1).padStart(2, '0')}`;
    files.push(QtiEngine.textFile(`items/${id}.xml`, itemXML({ id, title: `Question ${q}`, lang: 'en', img: pic && `../images/${pic}`, alt: `Picture ${q}`, prompt: `Question ${q}?`, choices: ['A', 'B', 'C'] }).replace('<qti-item-body>', `<qti-assessment-stimulus-ref identifier="STIM" href="../stimuli/${st}.xml"/>\n  <qti-item-body>`)));
    res.push(`<resource identifier="RES-${id}" type="imsqti_item_xmlv3p0" href="items/${id}.xml"><file href="items/${id}.xml"/>${pic ? `<file href="images/${pic}"/>` : ''}<dependency identifierref="RES-${st}"/></resource>`);
  }
  files.push(QtiEngine.textFile('imsmanifest.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<manifest xmlns="${CP}" identifier="MAN-big"><metadata><schema>QTI Package</schema><schemaversion>3.0.1</schemaversion></metadata><organizations/><resources>${res.join('')}</resources></manifest>\n`));
  return QtiEngine.zipPackage(QtiEngine.createPackageData(files));
}
const DEMO_FILES = [
  { name: 'Bees (from another tool).zip', kind: 'zip', make: fixture300, note: 'QTI 3.0.0 · 8 questions' },
  { name: 'Photosynthesis 1.xml', kind: 'xml', make: () => T.textToBytes(LOOSE()), note: 'One question, no package' },
  { name: 'Year 10 biology bank.zip', kind: 'zip', make: fixtureBig, note: 'QTI 3.0.1 · 200 questions' },
];

// ---------- XML tree helpers (the app's XmlElement shape) ----------
const el = (name, ns, prefix, attributes = {}, children = []) => ({ kind: 'element', name, prefix, ns, namespaces: {}, attributes, children });
const tx = (value) => ({ kind: 'text', value });
const kids = (e, name, ns) => (e ? e.children.filter((c) => c.kind === 'element' && (!name || c.name === name) && (!ns || c.ns === ns)) : []);
const kid = (e, name, ns) => kids(e, name, ns)[0];
const textOf = (e) => (e ? e.children.map((c) => (c.kind === 'text' ? c.value : c.kind === 'element' ? textOf(c) : '')).join('') : '');
function* walk(e) { yield e; for (const c of e.children) if (c.kind === 'element') yield* walk(c); }
const L = (name, children = [], attrs = {}) => el(name, LOM, 'lom', attrs, children);
const Lt = (name, value) => L(name, [tx(value)]);
const C = (name, children = [], attrs = {}) => el(name, CSM, 'csm', attrs, children);

// ---------- the open package ----------
// W = { pkg: QtiPackage, name, kind: 'zip'|'xml', from: '3.0.0'|'3.0.1'|null, report, kept: Set }
let W = null;
const relPath = (from, to) => { const a = from.split('/').slice(0, -1), b = to.split('/'); let i = 0; while (i < a.length && a[i] === b[i]) i++; return '../'.repeat(a.length - i) + b.slice(i).join('/'); };
const resources = () => T.getResources(W.pkg.manifest.root);
const QTI_TYPES = { imsqti_item_xmlv3p0: 'question', imsqti_stimulus_xmlv3p0: 'shared text', imsqti_test_xmlv3p0: 'test' };
const kindOfPath = (p) => (/\.(png|jpe?g|gif|svg)$/i.test(p) ? 'picture' : /\.(mp3|wav|ogg)$/i.test(p) ? 'sound' : /\.(mp4|webm)$/i.test(p) ? 'video' : /\.css$/i.test(p) ? 'style' : /\.pdf$/i.test(p) ? 'document' : 'file');
function docs() {
  // every QTI document of the package, with its title and what it uses
  return resources().filter((r) => QTI_TYPES[r.type] && r.href).map((r) => {
    const path = r.href; const bytes = W.pkg.files.get(path); let x = null; try { x = bytes && T.parseXml(T.bytesToText(bytes)); } catch { /* unreadable */ }
    const refs = x ? T.documentReferences(x, path) : { documents: [], media: [] };
    return { res: r, path, kind: QTI_TYPES[r.type], id: x ? x.root.attributes.identifier : r.identifier, title: x ? x.root.attributes.title || '' : '', lang: x ? x.root.attributes['xml:lang'] : undefined, x, refs };
  });
}
function usage() {
  const D = docs(); const used = new Map();
  D.forEach((d) => [...d.refs.media, ...d.refs.documents].forEach((p) => { if (!used.has(p)) used.set(p, []); used.get(p).push(d); }));
  const files = [...W.pkg.files.keys()].filter((p) => !D.some((d) => d.path === p));
  const unused = files.filter((p) => !used.has(p));
  const missing = [...used.keys()].filter((p) => !W.pkg.files.has(p));
  return { D, used, files, unused, missing };
}
function writeDoc(path, x) { W.pkg.files.set(path, T.textToBytes(T.serializeXml(x))); }
// Rename or move a file: every document that points at it and the manifest follow. (Not in the
// model yet: proposal `renameFile` for model-dev.)
function renameFile(from, to) {
  if (from === to || W.pkg.files.has(to)) return false;
  const bytes = W.pkg.files.get(from); W.pkg.files.delete(from); W.pkg.files.set(to, bytes);
  docs().forEach((d) => {
    if (!d.x) return; let hit = false;
    for (const e of walk(d.x.root)) {
      for (const a of ['src', 'href', 'data']) { const v = e.attributes[a]; if (v && T.resolvePackagePath(d.path, v) === from) { e.attributes[a] = relPath(d.path, to); hit = true; } }
      if (e.name === 'qti-file-href' && T.resolvePackagePath(d.path, textOf(e).trim()) === from) { e.children = [tx(relPath(d.path, to))]; hit = true; }
    }
    if (hit) writeDoc(d.path, d.x);
  });
  resources().forEach((r) => { if (r.href === from) r.element.attributes.href = to; kids(r.element, 'file').forEach((f) => { if (f.attributes.href === from) f.attributes.href = to; }); });
  return true;
}
// Remove a file: its <file> entries go; a resource left without files goes with its dependencies.
function removeFile(path) {
  W.pkg.files.delete(path);
  const gone = [];
  resources().forEach((r) => { r.element.children = r.element.children.filter((c) => !(c.kind === 'element' && c.name === 'file' && c.attributes.href === path)); if (!kids(r.element, 'file').length && !QTI_TYPES[r.type]) gone.push(r.identifier); });
  const box = kid(W.pkg.manifest.root, 'resources');
  box.children = box.children.filter((c) => !(c.kind === 'element' && gone.includes(c.attributes.identifier)));
  resources().forEach((r) => { r.element.children = r.element.children.filter((c) => !(c.kind === 'element' && c.name === 'dependency' && gone.includes(c.attributes.identifierref))); });
}
// Point every link to `from` at `to` instead (missing file → an existing one).
function repoint(from, to) {
  docs().forEach((d) => { if (!d.x) return; let hit = false; for (const e of walk(d.x.root)) for (const a of ['src', 'href', 'data']) { const v = e.attributes[a]; if (v && T.resolvePackagePath(d.path, v) === from) { e.attributes[a] = relPath(d.path, to); hit = true; } } if (hit) writeDoc(d.path, d.x); });
  resources().forEach((r) => { r.element.children = r.element.children.filter((c) => !(c.kind === 'element' && c.name === 'file' && c.attributes.href === from)); });
}
// A file added before any question uses it: in the package as its own webcontent resource, so the
// manifest stays complete (PKG-01); the panel says "Not used yet".
function addMedia(path, bytes) { T.addFile(W.pkg, path, bytes); T.addResource(W.pkg.manifest.root, { identifier: `RES-${path.replace(/[^A-Za-z0-9]/g, '-')}`, type: 'webcontent', files: [path] }); }

// ---------- metadata (one LOM record per resource, ADR 0041) ----------
function metaOf(target) { // target: resource element, or the manifest root
  const isMan = target === W.pkg.manifest.root;
  let meta = kid(target, 'metadata', CP);
  if (!meta) { meta = el('metadata', CP, null); const i = target.children.findIndex((c) => c.kind === 'element' && c.name === 'file'); target.children.splice(i < 0 ? target.children.length : i, 0, meta); }
  return { meta, isMan };
}
function lomOf(target, create = true) {
  const { meta } = metaOf(target); let lom = kid(meta, 'lom', LOM);
  if (!lom && create) { lom = L('lom'); meta.children.push(lom); }
  return lom;
}
function lomPart(lom, part, create = true) {
  let p = kid(lom, part, LOM); if (!p && create) {
    p = L(part); const ORDER = ['general', 'lifeCycle', 'metaMetadata', 'technical', 'educational', 'rights', 'relation', 'annotation', 'classification'];
    const at = lom.children.findIndex((c) => c.kind === 'element' && c.ns === LOM && ORDER.indexOf(c.name) > ORDER.indexOf(part));
    lom.children.splice(at < 0 ? lom.children.length : at, 0, p);
  }
  return p;
}
// langstring field: { en: '...', nl: '...' }
function readLang(parent, name) { const out = {}; const f = kid(parent, name, LOM); kids(f, 'string', LOM).forEach((s) => { out[s.attributes.language || ''] = textOf(s); }); return out; }
function writeLang(parent, name, values, after = []) {
  parent.children = parent.children.filter((c) => !(c.kind === 'element' && c.name === name && c.ns === LOM));
  const strings = Object.entries(values).filter(([, v]) => v !== '').map(([lang, v]) => L('string', [tx(v)], lang ? { language: lang } : {}));
  if (!strings.length) return;
  const at = parent.children.findIndex((c) => c.kind === 'element' && !after.includes(c.name));
  parent.children.splice(at < 0 ? parent.children.length : at, 0, L(name, strings));
}
function readMeta(target) {
  const lom = lomOf(target, false); const g = lom && kid(lom, 'general', LOM); const r = lom && kid(lom, 'rights', LOM); const lc = lom && kid(lom, 'lifeCycle', LOM);
  const author = lc ? kids(lc, 'contribute', LOM).map((c) => textOf(kid(c, 'entity', LOM)).match(/FN:(.*)/)).filter(Boolean).map((m) => m[1].trim())[0] || '' : '';
  const keywords = {}; if (g) kids(g, 'keyword', LOM).forEach((k) => kids(k, 'string', LOM).forEach((s) => { const l = s.attributes.language || ''; (keywords[l] = keywords[l] || []).push(textOf(s)); }));
  const { meta } = metaOf(target); const set = kid(meta, 'curriculumStandardsMetadataSet', CSM);
  const goals = []; if (set) for (const e of walk(set)) if (e.name === 'labelledGUID') goals.push({ label: textOf(kid(e, 'label', CSM)), uri: textOf(kid(e, 'caseItemURI', CSM)), guid: textOf(kid(e, 'GUID', CSM)) });
  const known = new Set(['general', 'lifeCycle', 'technical', 'rights']);
  const other = lom ? lom.children.filter((c) => c.kind === 'element' && (c.ns !== LOM || !known.has(c.name))).map((c) => (c.ns === LOM ? `LOM ${c.name}` : `${c.prefix || ''}:${c.name}`)) : [];
  return {
    title: g ? readLang(g, 'title') : {}, languages: g ? kids(g, 'language', LOM).map(textOf) : [], description: g ? readLang(g, 'description') : {}, keywords,
    author, rights: r ? readLang(r, 'description') : {}, copyright: r ? textOf(kid(kid(r, 'copyrightAndOtherRestrictions', LOM), 'value', LOM)) : '', goals, other,
  };
}
function setGeneral(target, f) { const lom = lomOf(target); const g = lomPart(lom, 'general'); f(g); }
function setTitleStrings(target, values) { setGeneral(target, (g) => writeLang(g, 'title', values, ['identifier'])); }
function setLanguages(target, langs) { setGeneral(target, (g) => { g.children = g.children.filter((c) => !(c.kind === 'element' && c.name === 'language')); const at = g.children.findIndex((c) => c.kind === 'element' && !['identifier', 'title'].includes(c.name)); g.children.splice(at < 0 ? g.children.length : at, 0, ...langs.filter(Boolean).map((l) => Lt('language', l))); }); }
function setDescription(target, values) { setGeneral(target, (g) => writeLang(g, 'description', values, ['identifier', 'title', 'language'])); }
function setKeywords(target, lang, list) {
  setGeneral(target, (g) => {
    const old = kids(g, 'keyword', LOM); const keepOther = old.map((k) => kids(k, 'string', LOM).filter((s) => (s.attributes.language || '') !== lang)).flat();
    g.children = g.children.filter((c) => !(c.kind === 'element' && c.name === 'keyword'));
    const at = g.children.findIndex((c) => c.kind === 'element' && !['identifier', 'title', 'language', 'description'].includes(c.name));
    const ks = [...list.filter(Boolean).map((v) => L('keyword', [L('string', [tx(v)], lang ? { language: lang } : {})])), ...keepOther.map((s) => L('keyword', [s]))];
    g.children.splice(at < 0 ? g.children.length : at, 0, ...ks);
  });
}
function setAuthor(target, name) {
  const lom = lomOf(target); let lc = lomPart(lom, 'lifeCycle');
  lc.children = lc.children.filter((c) => !(c.kind === 'element' && c.name === 'contribute' && textOf(kid(kid(c, 'role', LOM), 'value', LOM)) === 'author'));
  if (name) lc.children.push(L('contribute', [L('role', [Lt('source', 'LOMv1.0'), Lt('value', 'author')]), Lt('entity', `BEGIN:VCARD\nVERSION:3.0\nFN:${name}\nEND:VCARD`)]));
  if (!lc.children.length) lom.children = lom.children.filter((c) => c !== lc);
}
function setRights(target, copyright, values) {
  const lom = lomOf(target); const r = lomPart(lom, 'rights');
  r.children = [];
  if (copyright) r.children.push(L('copyrightAndOtherRestrictions', [Lt('source', 'LOMv1.0'), Lt('value', copyright)]));
  const strings = Object.entries(values).filter(([, v]) => v).map(([l, v]) => L('string', [tx(v)], l ? { language: l } : {}));
  if (strings.length) r.children.push(L('description', strings));
  if (!r.children.length) lom.children = lom.children.filter((c) => c !== r);
}
function setGoals(target, goals) {
  const { meta } = metaOf(target);
  meta.children = meta.children.filter((c) => !(c.kind === 'element' && c.name === 'curriculumStandardsMetadataSet'));
  if (!goals.length) return;
  const set = C('curriculumStandardsMetadataSet', [C('curriculumStandardsMetadata', [C('setOfGUIDs', goals.map((g) => C('labelledGUID', [...(g.label ? [C('label', [tx(g.label)])] : []), ...(g.uri ? [C('caseItemURI', [tx(g.uri)])] : []), C('GUID', [tx(g.guid)])])))], { providerId: 'CASE' })]);
  // XSD order: (resource) qtiMetadata, csm, lom; (manifest) schema, schemaversion, csm, lom
  const at = meta.children.findIndex((c) => c.kind === 'element' && c.ns === LOM);
  meta.children.splice(at < 0 ? meta.children.length : at, 0, set);
}
// ---------- items: title and language live in the item; LOM follows (PKG-04) ----------
function setItemAttr(d, name, value) { if (value === undefined) delete d.x.root.attributes[name]; else d.x.root.attributes[name] = value; writeDoc(d.path, d.x); }
// the generated part, as the docent sees it (ADR 0015 point 3)
function automatic(d) {
  let md = {}; try { md = T.deriveQtiMetadata(T.parseItem(T.bytesToText(W.pkg.files.get(d.path))).root); } catch { /* not an item */ }
  return md;
}
// ---------- check (Check package / Save as) ----------
const CP_TEXT = {
  'cp.upgraded.schemaversion': (p) => `The package says QTI ${p.from}; it is saved as ${p.to}.`,
  'cp.upgraded.schema-location': () => 'The schema addresses are updated to QTI 3.0.1.',
  'cp.upgraded.resource-type': (p) => `${p.resource}: the kind “${p.from}” is written as “${p.to}”.`,
  'cp.variant-dropped': (p) => `${p.resource} has ${p.count} alternative version (accessibility metadata, AfA). QTI 3.0.1 cannot hold it: it is left out when you save. The files stay.`,
  'cp.file-unreferenced': (p) => `${p.path} is in the zip but not in the list of files.`,
  'cp.file-missing': (p) => `${p.path} is listed but not in the zip.`,
  'cp.dependency-unknown': (p) => `${p.resource} depends on ${p.identifierref}, which does not exist.`,
  'cp.variant-present': (p) => `${p.resource} has an alternative version (AfA).`,
  'cp.resource-type-alias': (p) => `${p.resource}: “${p.type}” is the Implementation Guide spelling; saved as “${p.xsd}”.`,
  'cp.metadata-differs': (p) => `${p.resource}: the stored description (${p.field}) did not match the question; it is generated again.`,
};
const cpText = (m) => (CP_TEXT[m.code] ? CP_TEXT[m.code](m.params) : `${m.code} ${JSON.stringify(m.params)}`);
function checkAll() {
  const out = []; const D = docs();
  const docMap = new Map(); D.forEach((d) => { try { docMap.set(d.path, T.parseDocument(T.bytesToText(W.pkg.files.get(d.path)))); } catch (e) { out.push({ rule: 'XML', sev: 'error', path: d.path, text: String(e.message || e) }); } });
  const entries = ['imsmanifest.xml', ...W.pkg.files.keys()];
  const res = T.validatePackage({ entries, manifest: W.pkg.manifest, documents: docMap });
  for (const [path, list] of res) for (const pr of list) out.push({ rule: pr.ruleId, key: pr.messageKey, sev: pr.severity, params: pr.params, path: path !== 'imsmanifest.xml' || !pr.params ? path : (pr.params.resource && (resources().find((r) => r.identifier === pr.params.resource) || {}).href) || (W.pkg.files.has(pr.params.document) && pr.params.document) || pr.params.path || path, text: T.formatMessage(pr) });
  return out;
}
// export: generated metadata, dependencies completed, CP 3.0.1, zip (ADR 0006, 0015)
function exportZip() {
  const notes = [];
  docs().filter((d) => d.kind === 'question').forEach((d) => { try { notes.push(...T.refreshItemMetadata(W.pkg, d.res.identifier, T.parseItem(T.bytesToText(W.pkg.files.get(d.path))).root, W.manual[d.res.identifier] || {})); } catch { /* reported by the check */ } });
  notes.push(...T.finalizePackage(W.pkg));
  const out = T.writePackage(W.pkg, { pretty: true });
  const zip = T.zipPackage({ files: [...out.files].map(([path, bytes]) => ({ path, bytes })) });
  return { zip, files: out.files, notes: [...notes, ...out.messages] };
}
// open: zip or a single XML file
function openBytes(name, kind, bytes) {
  if (kind === 'xml') {
    const text = T.bytesToText(bytes); const item = T.parseItem(text); const id = item.root.attributes.identifier;
    const pkg = T.createPackage({ identifier: `MAN-${id}` });
    T.addItem(pkg, item, { path: `items/${id}.xml` });
    W = { pkg, name, kind, from: null, loose: true, report: null, kept: new Set(), manual: {} };
    return W;
  }
  const data = T.unzipPackage(bytes); const input = new Map(data.files.map((f) => [f.path, f.bytes]));
  const read = T.readPackage(input); const pkg = read.package;
  const from = T.cpVersionOf(pkg.manifest) || '3.0.1';
  const up = T.upgradeManifest(pkg.manifest);
  W = { pkg, name, kind, from, loose: false, kept: new Set(), manual: {}, report: { read: read.messages, upgrade: up.messages } };
  return W;
}
