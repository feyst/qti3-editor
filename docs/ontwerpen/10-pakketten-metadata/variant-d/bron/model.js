// ===== Step 10, variant D "The register": the package as a workspace =====
// A workspace W holds one package of packages/qti-model (`QtiRp`): { manifest, files: Map<path, bytes> }, plus what
// only the session knows (the name of the zip, the import report, what QTI 3.0.1 cannot store, what is new).
// Nothing here writes or repairs a manifest by hand: reading, upgrading, renaming, removing, resources,
// dependencies, generated metadata, LOM, curriculum standards, writing and validating are calls to the engine.
const E = QtiRp;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fileOf = (p) => p.slice(p.lastIndexOf('/') + 1);
const dirOf = (p) => p.slice(0, p.lastIndexOf('/') + 1);
const extOf = (p) => (/\.([a-z0-9]+)$/i.exec(p) || [])[1]?.toLowerCase() || '';
const els = (el, name) => (el ? el.children.filter((c) => c.kind === 'element' && (!name || c.name === name)) : []);
const el1 = (el, name) => els(el, name)[0];
const textOf = (el) => (el ? el.children.map((c) => (c.kind === 'text' ? c.value : c.kind === 'element' ? textOf(c) : '')).join('').trim() : '');
/** An xs:ID from a file name: no spaces, does not start with a digit, unique among the resources. */
function resourceId(pkg, path) { const base = fileOf(path).replace(/\.[a-z0-9]+$/i, '').replace(/[^A-Za-z0-9_.-]+/g, '-').replace(/^([^A-Za-z_])/, 'r-$1') || 'file'; const ids = new Set(E.getResources(pkg.manifest.root).map((r) => r.identifier)); let id = base; for (let n = 2; ids.has(id); n++) id = `${base}-${n}`; return id; }

// a 1 × 1 PNG: the bytes of every picture in the samples (the prototype never shows them)
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
const KINDS = { item: 'Item', test: 'Test', stim: 'Shared text', pic: 'Picture', sound: 'Sound', video: 'Video', style: 'Stylesheet', data: 'Data', other: 'Other file', pkg: 'Package' };
const MEDIA_KIND = { png: 'pic', jpg: 'pic', jpeg: 'pic', gif: 'pic', svg: 'pic', webp: 'pic', mp3: 'sound', wav: 'sound', ogg: 'sound', mp4: 'video', webm: 'video', css: 'style' };

// --- documents: every XML file parsed once per version of its bytes ---------------------------------------------
const docMemo = new WeakMap();
function docOf(W, path) { const b = W.pkg.files.get(path); if (!b || !/\.xml$/i.test(path)) return null; if (!docMemo.has(b)) { let d = null; try { d = E.parseXml(E.bytesToText(b)); } catch { d = null; } docMemo.set(b, d); } return docMemo.get(b); }
const rootKind = (doc) => (!doc ? 'other' : { 'qti-assessment-item': 'item', 'qti-assessment-test': 'test', 'qti-assessment-stimulus': 'stim' }[doc.root.name] || 'data');
const kindOf = (W, path) => (/\.xml$/i.test(path) ? rootKind(docOf(W, path)) : MEDIA_KIND[extOf(path)] || 'other');
const resOfPath = (W, path) => E.getResources(W.pkg.manifest.root).find((r) => E.resourceFilePaths(W.pkg.manifest.root, r)[0] === path && r.href !== undefined) || null;
const resListing = (W, path) => E.getResources(W.pkg.manifest.root).filter((r) => E.resourceFilePaths(W.pkg.manifest.root, r).includes(path));

/** Who points at what: for every document the files it refers to, and the other way round. */
function references(W) {
  const uses = new Map(); const usedBy = new Map();
  for (const path of W.pkg.files.keys()) {
    const doc = docOf(W, path); if (!doc) continue;
    const r = E.documentReferences(doc, path); const all = [...new Set([...r.documents, ...r.media])];
    uses.set(path, all); for (const t of all) { if (!usedBy.has(t)) usedBy.set(t, []); usedBy.get(t).push(path); }
  }
  return { uses, usedBy };
}

/** The rows of the register: the package itself, every file, and every file that is referred to but is not there. */
function rowsOf(W) {
  const { usedBy } = references(W); const rows = [];
  const lomM = E.readLomRecords(W.pkg, 'manifest')[0]?.fields;
  rows.push({ path: '', kind: 'pkg', name: W.name, title: lomM ? pick(lomM.title, lomM.languages[0]) : '', lang: lomM ? lomM.languages.join(', ') : '', owner: 'manifest', usedBy: [], state: 'ok' });
  for (const path of W.pkg.files.keys()) {
    const kind = kindOf(W, path); const doc = docOf(W, path); const res = resOfPath(W, path);
    const row = { path, kind, name: fileOf(path), folder: dirOf(path), res, owner: res ? { resource: res.identifier } : null, usedBy: usedBy.get(path) || [], state: 'ok', isNew: W.isNew.has(path) };
    if (doc && (kind === 'item' || kind === 'stim' || kind === 'test')) { row.id = doc.root.attributes.identifier || ''; row.title = doc.root.attributes.title || ''; row.lang = doc.root.attributes['xml:lang'] || ''; }
    const needsUser = kind !== 'item' && kind !== 'test' && kind !== 'data' && kind !== 'other';
    if (needsUser && row.usedBy.length === 0) row.state = 'unused';
    rows.push(row);
  }
  for (const [path, by] of usedBy) if (!W.pkg.files.has(path)) rows.push({ path, kind: MEDIA_KIND[extOf(path)] || (/\.xml$/i.test(path) ? 'stim' : 'other'), name: fileOf(path), folder: dirOf(path), res: null, owner: null, usedBy: by, state: 'missing' });
  return rows;
}
const pick = (loc, lang) => (loc ? loc[lang] ?? loc[''] ?? Object.values(loc)[0] ?? '' : '');

// --- metadata -------------------------------------------------------------------------------------------------
const LOM_UI = { general: ['identifier', 'title', 'language', 'description', 'keyword'], lifeCycle: ['version', 'status', 'contribute'], technical: ['format'], educational: ['learningResourceType'], rights: ['copyrightAndOtherRestrictions', 'description'] };
/** What the metadata of an owner holds that no field of the editor shows: it is kept as it is (spec brief §7). */
function keptOf(W, owner) {
  const el = owner === 'manifest' ? W.pkg.manifest.root : E.getResources(W.pkg.manifest.root).find((r) => r.identifier === owner.resource)?.element;
  const md = el1(el, 'metadata'); const out = [];
  for (const c of els(md)) {
    if (c.name === 'lom') { for (const cat of els(c)) { if (!LOM_UI[cat.name]) out.push(`LOM ${cat.name}`); else for (const f of els(cat)) if (!LOM_UI[cat.name].includes(f.name)) out.push(`LOM ${cat.name} › ${f.name}`); } }
    else if (!['schema', 'schemaversion', 'qtiMetadata', 'curriculumStandardsMetadataSet'].includes(c.name)) out.push(`${c.prefix ? c.prefix + ':' : ''}${c.name}`);
  }
  return [...new Set(out)];
}
const lomOf = (W, owner) => E.readLomRecords(W.pkg, owner);
const goalsOf = (W, owner) => E.readCurriculumStandards(W.pkg, owner)?.goals || [];
function qtiMetaOf(W, row) { const md = el1(row.res?.element, 'metadata'); const q = el1(md, 'qtiMetadata'); return q ? E.readQtiMetadata(q) : null; }
/** What the item itself says (ADR 0015: the editor generates qtiMetadata; a person gives only vendor and extra scoring modes). */
function derivedOf(W, row) { const doc = docOf(W, row.path); return doc && row.kind === 'item' ? E.deriveQtiMetadata(doc.root) : null; }
const FORMAT = { item: 'text/x-imsqti-item-xml', test: 'text/x-imsqti-test-xml', stim: 'application/xml' };
/** The automatic part of the label of an item, test or shared text: identifier, title, language, format follow the file (PKG-04). */
function syncAutomatic(W, path, prevLang) {
  const doc = docOf(W, path); const res = resOfPath(W, path); const kind = rootKind(doc); if (!doc || !res || !FORMAT[kind]) return;
  const owner = { resource: res.identifier }; const a = doc.root.attributes; const lang = a['xml:lang'] || '';
  const recs = E.readLomRecords(W.pkg, owner); if (recs.length && recs[0].source !== 'manifest') return; // ADR 0041 §3: external records stay as they are
  // the title in the language of the file is the title of the file; texts in other languages are translations and stay
  const old = recs[0]?.fields; const title = { ...(old?.title || {}) }; let langs = [...(old?.languages || [])];
  const was = prevLang !== undefined ? prevLang : lang; const own = lang || (was ? was : langs[0] || '');
  for (const k of [was, '', lang]) if (k !== own) delete title[k];
  if (prevLang !== undefined && prevLang !== lang) langs = langs.filter((l) => l !== prevLang);
  title[own] = a.title || '';
  E.setLom(W.pkg, owner, { identifiers: [{ entry: a.identifier || '' }], title, languages: [...new Set([lang, ...langs].filter(Boolean))], format: FORMAT[kind] });
  if (kind === 'item') E.refreshItemMetadata(W.pkg, res.identifier, doc.root);
}
/** `general/language` of the package: one value per language its files use (md§2.7.1.3). Automatic. */
function syncPackageLanguages(W) {
  const f = E.readLomRecords(W.pkg, 'manifest')[0]?.fields; const langs = [...(f?.languages || [])];
  for (const p of W.pkg.files.keys()) { const l = docOf(W, p)?.root.attributes['xml:lang']; if (l && !langs.includes(l)) langs.push(l); }
  if (langs.length !== (f?.languages || []).length) E.setLom(W.pkg, 'manifest', { languages: langs });
}
/** Title or language of an item, test or shared text: an attribute of the file; the label follows. */
function setDocAttr(W, path, name, value) {
  const doc = structuredClone(docOf(W, path)); const prev = doc.root.attributes['xml:lang'] || ''; if (value) doc.root.attributes[name] = value; else delete doc.root.attributes[name];
  W.pkg.files.set(path, E.textToBytes(E.serializeXml(doc))); syncAutomatic(W, path, name === 'xml:lang' ? prev : undefined);
}

// --- opening ----------------------------------------------------------------------------------------------------
function newWorkspace(pkg, name) { return { pkg, name, saved: false, isNew: new Set(), lost: [], report: null }; }
/** Opens the files of a zip. The report says what was brought up to date, what is kept without a screen and what cannot be stored. */
function openPackage(files, name) {
  const read = E.readPackage(files); if (!read.package) return { W: null, messages: read.messages };
  const pkg = read.package; const from = E.cpVersionOf(pkg.manifest) || 'unknown';
  // what QTI 3.0.1 cannot store (ADR 0015, addition 2026-12-04): read it before the upgrade drops it from the manifest
  const lost = [];
  for (const r of E.getResources(pkg.manifest.root)) for (const v of r.variants) {
    const drd = el1(el1(v, 'metadata'), 'accessForAllResource');
    lost.push({ resource: r.identifier, path: E.resourceFilePaths(pkg.manifest.root, r)[0], variantOf: v.attributes.identifierref || '', fields: els(drd).map((f) => [f.name, textOf(f)]) });
  }
  const up = E.upgradeManifest(pkg.manifest); pkg.manifest = up.document;
  const W = newWorkspace(pkg, name); W.saved = true; W.lost = lost;
  const updated = up.messages.filter((m) => m.code.startsWith('cp.upgraded')).map((m) => m.code === 'cp.upgraded.schemaversion' ? `The package said version ${m.params.from}; it is now ${m.params.to}.` : m.code === 'cp.upgraded.schema-location' ? 'The addresses of the schemas point at the 3.0.1 schemas.' : `“${m.params.resource}” had the type name of the Implementation Guide (${m.params.from}); it is now the name of the schema (${m.params.to}).`);
  let asi = 0; const differs = []; const kept = [];
  for (const r of E.getResources(pkg.manifest.root)) {
    const path = E.resourceFilePaths(pkg.manifest.root, r)[0]; const doc = path && docOf(W, path); const kind = rootKind(doc);
    if (doc && (kind === 'item' || kind === 'stim')) {
      if (E.asiVersionOf(doc) === '3.0.0') { asi++; pkg.files.set(path, E.textToBytes(kind === 'item' ? E.serializeItem(doc) : E.serializeStimulus(doc))); }
      const q = el1(el1(r.element, 'metadata'), 'qtiMetadata');
      if (q && kind === 'item') for (const m of E.checkQtiMetadata(E.readQtiMetadata(q), E.deriveQtiMetadata(doc.root), r.identifier)) differs.push({ path, field: m.params.field, found: String(m.params.found ?? m.params.metadata ?? ''), item: String(m.params.derived ?? m.params.item ?? ''), raw: m.params });
    }
    if (E.canonicalResourceType(r.type) === 'qtiusagedata/xml') kept.push(`${path}: usage data. The editor does not show or change it.`);
    for (const k of keptOf(W, { resource: r.identifier })) kept.push(`${fileOf(path || r.identifier)}: ${k}`);
  }
  for (const k of keptOf(W, 'manifest')) kept.push(`The package: ${k}`);
  if (asi) updated.push(`${asi} ${asi === 1 ? 'file' : 'files'} (items and shared texts) pointed at the 3.0.0 schema; they now point at 3.0.1. Nothing else in them changed.`);
  W.report = { kind: 'open', name, from, updated, kept, lost, differs, read: read.messages.filter((m) => m.code === 'cp.unsafe-path' || m.code === 'cp.nested-manifest' || m.code === 'cp.case-conflict' || m.code === 'cp.doctype-present') };
  return { W, messages: read.messages };
}
/** A single item file opened without a package: a new, unsaved package with that one item (spec brief §7). */
function openLooseItem(xml, fileName) {
  const pkg = E.createPackage({ identifier: 'package' }); const W = newWorkspace(pkg, 'Untitled package');
  const doc = E.parseItem(xml); E.addItem(pkg, doc, { path: fileName });
  W.loose = fileName; W.report = { kind: 'loose', name: fileName, from: E.asiVersionOf(doc) || '', updated: [], kept: [], lost: [], differs: [], read: [] };
  return W;
}

// --- problems -----------------------------------------------------------------------------------------------------
function packageProblems(W, pkg = W.pkg) {
  const documents = new Map(); const tmp = { pkg };
  for (const path of pkg.files.keys()) { const d = docOf(tmp, path); if (d) documents.set(path, d); }
  const out = [];
  for (const [path, ps] of E.validatePackage({ entries: [E.MANIFEST_PATH, ...pkg.files.keys()], manifest: pkg.manifest, documents })) for (const p of ps) out.push({ path, id: p.ruleId, sev: p.severity, variant: p.messageKey.split('.').pop(), msg: E.formatMessage(p), params: p.params, spec: p.specRef.join(', ') });
  return out;
}

// --- changes to the package (all through the engine) ----------------------------------------------------------------
/** A file from the computer. A picture, sound or stylesheet gets its own entry in the package list right away,
 * so that "added, not used yet" is a state and not a problem. An item gets its resource and generated label. */
function addLocalFile(W, path, bytes) {
  const p = E.normalisePackagePath(path); if (p === undefined) throw new Error('unsafe');
  if (/\.xml$/i.test(p)) { let doc; try { doc = E.parseXml(E.bytesToText(bytes)); } catch { doc = null; } const kind = rootKind(doc); if (kind === 'item') { E.addItem(W.pkg, doc, { path: p }); W.isNew.add(p); return; } if (kind === 'stim') { E.addStimulus(W.pkg, doc, { path: p }); W.isNew.add(p); return; } }
  E.addFile(W.pkg, p, bytes); E.addResource(W.pkg.manifest.root, { identifier: resourceId(W.pkg, p), type: 'webcontent', href: p, files: [p] }); W.isNew.add(p);
}
/** Keep a file nothing lists: it gets its own entry in the package list. */
function listFile(W, path) { E.addResource(W.pkg.manifest.root, { identifier: resourceId(W.pkg, path), type: 'webcontent', href: path, files: [path] }); }
/** Points every reference to `from` in the documents of `users` at `to` (a file of the package). */
function repoint(W, users, from, to) {
  for (const u of users) {
    const doc = structuredClone(docOf(W, u)); let n = 0;
    (function walk(el) { for (const [a, v] of Object.entries(el.attributes)) if (typeof v === 'string' && !/^[a-z]+:/i.test(v) && E.resolvePackagePath(u, v.replace(/[?#].*$/, '')) === from) { el.attributes[a] = relPath(u, to); n++; } for (const c of el.children) if (c.kind === 'element') walk(c); })(doc.root);
    if (n) W.pkg.files.set(u, E.textToBytes(E.serializeXml(doc)));
  }
}
function relPath(from, to) { const a = dirOf(from).split('/').filter(Boolean); const b = to.split('/'); let i = 0; while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++; return '../'.repeat(a.length - i) + b.slice(i).join('/'); }
/** Takes every element that refers to `target` out of the documents of `users` (an img, or the paragraph that holds only it). */
function dropReferences(W, users, target) {
  for (const u of users) {
    const doc = structuredClone(docOf(W, u));
    (function walk(el) { el.children = el.children.filter((c) => { if (c.kind !== 'element') return true; const hit = Object.values(c.attributes).some((v) => typeof v === 'string' && !/^[a-z]+:/i.test(v) && E.resolvePackagePath(u, v) === target); const only = c.name === 'p' && els(c).length === 1 && !textOf({ children: c.children.filter((x) => x.kind === 'text') }) && Object.values(els(c)[0].attributes).some((v) => typeof v === 'string' && E.resolvePackagePath(u, v) === target); if (hit || only) return false; walk(c); return true; }); })(doc.root);
    W.pkg.files.set(u, E.textToBytes(E.serializeXml(doc)));
  }
}

// --- saving -----------------------------------------------------------------------------------------------------
const clonePkg = (pkg) => ({ manifest: structuredClone(pkg.manifest), files: new Map(pkg.files) });
/** What saving as a zip would write, on a copy: resources and dependencies completed, labels regenerated, CP 3.0.1,
 * then the rule catalog over every file. Nothing in the workspace changes until the author decides. */
function prepareSave(W) {
  const pkg = clonePkg(W.pkg); const tmp = { ...W, pkg };
  const done = E.finalizePackage(pkg);
  for (const r of E.getResources(pkg.manifest.root)) { const p = E.resourceFilePaths(pkg.manifest.root, r)[0]; if (p && pkg.files.has(p)) syncAutomatic(tmp, p); }
  syncPackageLanguages(tmp);
  const written = E.writePackage(pkg, { pretty: true });
  const check = { pkg: { manifest: E.parseManifest(E.bytesToText(written.files.get(E.MANIFEST_PATH))), files: new Map([...written.files].filter(([p]) => p !== E.MANIFEST_PATH)) } };
  const problems = packageProblems(check, check.pkg);
  return { pkg, files: written.files, done, messages: written.messages, problems };
}
