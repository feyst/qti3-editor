/* Step 10, variant C: "The packing list". State, the index over the package, the changes and the check.
   The package is the model's QtiPackage (manifest tree + files). Reading, upgrading, completing, writing and checking are done by
   packages/qti-model (QtiRp); the label by label.js. */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function svg(id) { return '<svg class="i" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
function plural(n, w, ws) { return n + ' ' + (n === 1 ? w : ws || w + 's'); }
function base(p) { return p.split('/').pop(); }
function dir(p) { return p.indexOf('/') < 0 ? '' : p.slice(0, p.lastIndexOf('/')); }
function ext(p) { var m = /\.([A-Za-z0-9]+)$/.exec(p); return m ? m[1].toLowerCase() : ''; }
function q(s) { return '“' + s + '”'; }
var CP_NS = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1';
var MEDIA = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm', vtt: 'text/vtt' };
var MIME = Object.assign({ css: 'text/css', pdf: 'application/pdf', xml: 'application/xml', js: 'text/javascript', json: 'application/json' }, MEDIA);
var GROUPS = [['items', 'Questions', 'question'], ['tests', 'Tests', 'test'], ['stims', 'Shared texts', 'shared text'], ['media', 'Pictures, sound and video', 'media file'], ['other', 'Other files', 'other file']];
var RESOURCE_TYPES = [['webcontent', 'Web content (pictures, sound, video, pages)'], ['css3', 'Style sheet (CSS 3)'], ['css2', 'Style sheet (CSS 2)'], ['pls', 'Pronunciation list'], ['controlfile', 'Control file (a schema)'], ['resourcemetadata/xml', 'Label in a file of its own'], ['resourceextmetadata/xml', 'Label of another kind in a file of its own'], ['qtiusagedata/xml', 'Results of earlier use'], ['associatedcontent/learning-application-resource', 'Material that goes with it'], ['imslti_xmlv1p1', 'Link to an outside tool (LTI 1.1)'], ['imsltia_xmlv1p0', 'Link to an outside tool (LTI 1.3)'], ['extension', 'Something else'],
  ['imsqti_item_xmlv3p0', 'Question'], ['imsqti_test_xmlv3p0', 'Test'], ['imsqti_section_xmlv3p0', 'Section of a test'], ['imsqti_stimulus_xmlv3p0', 'Shared text'], ['imsqti_resprocessing_xmlv3p0', 'Scoring rules'], ['imsqti_rptemplate_xmlv3p0', 'Scoring template'], ['imsqti_outcomes_xmlv3p0', 'Outcome declarations'], ['imsqti_fragment_xmlv3p0', 'Part of a question']];
var INTERACTION = { choiceInteraction: 'Multiple choice', textEntryInteraction: 'Fill in a word or number', extendedTextInteraction: 'Open answer', inlineChoiceInteraction: 'Choose in the sentence', matchInteraction: 'Match', orderInteraction: 'Put in order', hotspotInteraction: 'Click in the picture' };
var SCHEMAS = ['QTI Package', 'QTI Item Bank', 'QTI Test Bank', 'QTI Object Bank', 'QTI Test', 'QTI Section', 'QTI Item'];

/* ---------- state ---------- */
var S, H = {}, IDX = null, PROBS = null;
function fresh() { return { pkg: null, name: '', loose: null, labels: {}, pkgMeta: { title: '', lang: '' }, report: null, tabs: [{ t: 'list' }], cur: 0, open: {}, more: {}, ids: {}, nid: 0, filter: '', show: 'all', fold: {}, tick: {}, row: null, col: 'name', view: 'page', lang: {}, saved: null, changed: false, undo: null, rev: 0, added: {}, rename: null, confirm: null, langAuto: {}, navFilter: '', arr: {}, glm: {}, done: {}, solved: {}, limit: {}, exported: null, msg: '' }; }
S = fresh();
var QN = false, DONE = {};
function done(k) { DONE[k] = 1; $$('#path li').forEach(function (l) { l.classList.toggle('done', !!DONE[l.dataset.s]); }); }
function rid(p) { if (!S.ids[p]) S.ids[p] = 'r' + (++S.nid); return S.ids[p]; }
function pathOf(id) { return Object.keys(S.ids).filter(function (p) { return S.ids[p] === id; })[0]; }
function files() { return S.pkg ? S.pkg.files : S.loose ? S.loose.files : new Map(); }
function text(p) { var b = files().get(p); return b ? QtiRp.bytesToText(b) : ''; }
function toMap(obj) { var m = new Map(); Object.keys(obj).forEach(function (p) { var v = obj[p]; m.set(p, typeof v === 'string' ? QtiRp.textToBytes(v) : Uint8Array.from(atob(v.b64), function (c) { return c.charCodeAt(0); })); }); return m; }
function walk(el, fn) { fn(el); el.children.forEach(function (c) { if (c.kind === 'element') walk(c, fn); }); }
function kidsOf(el, name) { return el.children.filter(function (c) { return c.kind === 'element' && (!name || c.name === name); }); }
function textOf(el) { return el.children.map(function (c) { return c.kind === 'text' ? c.value : ''; }).join('').trim(); }

/* ---------- the index: what every file is, what it uses and who uses it ---------- */
var PARSED = new WeakMap();
function parsed(bytes) { if (!PARSED.has(bytes)) { var d = null; try { d = QtiRp.parseXml(QtiRp.bytesToText(bytes)); } catch (e) { d = null; } PARSED.set(bytes, d); } return PARSED.get(bytes); }
function hrefPath(r) { return r.href === undefined ? undefined : QtiRp.resourceFilePaths(S.pkg.manifest.root, Object.assign({}, r, { files: [r.href] }))[0]; }
var ROOTKIND = { 'qti-assessment-item': 'item', 'qti-assessment-test': 'test', 'qti-assessment-stimulus': 'stim', lom: 'labelfile', usageData: 'results' };
function kindOf(p, bytes) { var e = ext(p); if (e === 'xml') { var d = parsed(bytes); return d ? ROOTKIND[d.root.name] || 'other' : 'other'; } return MEDIA[e] ? 'media' : e === 'css' ? 'style' : 'other'; }
function idx() {
  if (IDX && IDX.rev === S.rev && IDX.pkg === S.pkg) return IDX;
  var pkg = S.pkg, root = pkg.manifest.root, res = QtiRp.getResources(root), byId = {};
  var I = IDX = { rev: S.rev, pkg: pkg, res: res, byId: byId, docs: new Map(), kind: {}, title: {}, ident: {}, lang: {}, uses: {}, usedBy: {}, listed: {}, owner: {}, missing: [], listedMissing: [], variantOf: {}, paths: [] };
  var link = function (from, to) { (I.uses[from] = I.uses[from] || []).indexOf(to) < 0 && I.uses[from].push(to); (I.usedBy[to] = I.usedBy[to] || []).indexOf(from) < 0 && I.usedBy[to].push(from); };
  pkg.files.forEach(function (bytes, p) {
    I.paths.push(p); var k = I.kind[p] = kindOf(p, bytes), d;
    if (k === 'item' || k === 'test' || k === 'stim') { d = parsed(bytes); I.docs.set(p, d); I.title[p] = d.root.attributes.title || base(p); I.ident[p] = d.root.attributes.identifier || ''; I.lang[p] = d.root.attributes['xml:lang'] || ''; }
    else I.title[p] = base(p);
  });
  res.forEach(function (r) { byId[r.identifier] = r; var hp = hrefPath(r); if (hp) I.owner[hp] = r; QtiRp.resourceFilePaths(root, r).forEach(function (p) { (I.listed[p] = I.listed[p] || []).push(r); if (!pkg.files.has(p)) I.listedMissing.push({ res: r, path: p }); }); });
  I.docs.forEach(function (d, p) { var refs = QtiRp.documentReferences(d, p); refs.documents.concat(refs.media).forEach(function (t) { link(p, t); if (!pkg.files.has(t)) I.missing.push({ doc: p, path: t }); }); });
  /* what the list of the package says beyond that: a label file, a file the editor cannot look into */
  res.forEach(function (r) { var from = hrefPath(r); if (!from) return; r.dependencies.forEach(function (dep) { var t = byId[dep], tp = t && hrefPath(t); if (tp && !I.docs.has(tp)) link(from, tp); });
    r.variants.forEach(function (v) { var t = byId[v.attributes.identifierref], tp = t && hrefPath(t); if (tp) I.variantOf[tp] = from; }); });
  return I;
}
function group(p) { var k = idx().kind[p]; return k === 'item' ? 'items' : k === 'test' ? 'tests' : k === 'stim' ? 'stims' : k === 'media' ? 'media' : 'other'; }
function titleOf(p) { return idx().title[p] || base(p); }
function users(p) { return idx().usedBy[p] || []; }
function nameList(paths, max) { var t = paths.slice(0, max || 4).map(titleOf).join(', '); return paths.length > (max || 4) ? t + ' and ' + (paths.length - (max || 4)) + ' more' : t; }
function isStray(p) { return !idx().listed[p]; }

/* ---------- problems: the model's validation, in the words of the packing list ---------- */
function mapProblems(val, docs, title) {
  var out = [], seen = {}, langs = [];
  val.forEach(function (list, path) {
    list.concat(docs.get(path) ? QtiRp.checkSerializable(docs.get(path)) : []).forEach(function (p) {
      var key = p.messageKey.replace('validation.', ''), o = { sev: p.severity === 'error' ? 'e' : p.severity === 'warning' ? 'w' : 'n', rule: p.ruleId, key: key, text: QtiRp.formatMessage(p), at: path === 'imsmanifest.xml' ? null : path, type: 'doc' }, pr = p.params || {};
      if (key === 'PKG-01.file-not-in-resource') { o.type = 'stray'; o.path = String(pr.path); o.text = q(base(o.path)) + ' is in the package, but nothing uses it and it is not on the list.'; }
      else if (key === 'PKG-01.referenced-file-missing') { o.type = 'missing'; o.at = pr.document !== undefined ? String(pr.document) : path; o.path = String(pr.path); o.text = q(title(o.at)) + ' shows ' + q(base(o.path)) + ', which is not in the package.'; }
      else if (key === 'PKG-01.file-missing') { o.type = 'listed'; o.path = String(pr.href); o.text = q(base(o.path)) + ' is on the list of the package, but the file is not there.'; }
      else if (/^(STIM-01|TEST-07|CAT-03)\.file-missing$/.test(key)) { o.type = 'missing'; o.path = QtiRp.resolvePackagePath(path, String(pr.href)) || String(pr.href); o.text = q(title(path)) + ' uses ' + q(base(o.path)) + ', which is not in the package.'; }
      else if (p.ruleId === 'PKG-06') { o.type = 'langs'; o.at = null; String(pr.languages || '').split(/\s+/).forEach(function (l) { if (l && langs.indexOf(l) < 0) langs.push(l); }); o.langs = langs; o.text = 'The labels in the list of the package do not name every language the questions use.'; }
      else if (key === 'AUTH-11.unknown-or-reversed' && o.at) o.text = q(title(o.at)) + ': the right answer is set to ' + q(String(pr.value)) + ', and there is no such choice. No student can get it right.';
      else if (o.at) o.text = q(title(o.at)) + ': ' + o.text;
      var k = o.type + '|' + (o.path || '') + '|' + (o.at || '') + '|' + (o.type === 'doc' ? o.text : ''); if (seen[k]) return; seen[k] = 1; out.push(o);
    });
  });
  /* a missing file that a question shows is one thing to solve, not two */
  out = out.filter(function (o) { return !(o.type === 'listed' && out.some(function (m) { return m.type === 'missing' && m.path === o.path; })); });
  /* errors first; within a severity the files of the package before what is inside a document. The order does not depend on the order the model reports in. */
  var rank = { e: 0, w: 1, n: 2 }, kind = { missing: 0, listed: 1, stray: 2, langs: 3, doc: 4 }; out.forEach(function (o, i) { o.n = i; });
  return out.sort(function (a, b) { return rank[a.sev] - rank[b.sev] || kind[a.type] - kind[b.type] || a.n - b.n; });
}
function probs() {
  if (PROBS && PROBS.rev === S.rev && PROBS.pkg === S.pkg) return PROBS.list;
  var I = idx(), man = QtiRp.upgradeManifest(S.pkg.manifest).document, list;
  try { list = mapProblems(QtiRp.validatePackage({ entries: ['imsmanifest.xml'].concat(I.paths), manifest: man, documents: I.docs }), I.docs, titleOf); }
  catch (e) { list = [{ sev: 'e', rule: 'package', key: 'x', type: 'doc', text: 'The package cannot be checked: ' + (e.message || e) }]; }
  PROBS = { rev: S.rev, pkg: S.pkg, list: list }; return list;
}
function attention() { return probs().filter(function (p) { return p.sev !== 'n'; }); }
function probsAt(p) { return attention().filter(function (x) { return x.at === p || (x.type !== 'doc' && x.path === p); }); }

/* ---------- labels and the manifest ---------- */
function autoOf(p) {
  var I = idx(), k = I.kind[p], r = I.owner[p];
  if (k === 'item' || k === 'test' || k === 'stim') return { identifier: I.ident[p], title: I.title[p], language: I.lang[p] || undefined, used: usedLangs([p]), format: k === 'item' ? 'text/x-imsqti-item-xml' : k === 'test' ? 'text/x-imsqti-test-xml' : 'application/xml' };
  return { identifier: r ? r.identifier : base(p), title: base(p), language: undefined, format: MIME[ext(p)] || 'application/octet-stream' };
}
/* the languages a document uses: every xml:lang in it, as written */
function usedLangs(paths) { var I = idx(), out = []; paths.forEach(function (p) { var d = I.docs.get(p); if (d) walk(d.root, function (e) { var v = (e.attributes['xml:lang'] || '').trim(); if (v && out.indexOf(v) < 0) out.push(v); }); }); return out; }
function pkgAuto() { return { identifier: S.pkg.manifest.root.attributes.identifier, title: S.pkgMeta.title, language: S.pkgMeta.lang || undefined, used: usedLangs(Array.from(idx().docs.keys())) }; }
/* the language of a package that does not state one: what its questions say (xml:lang), never a guess (ADR 0038, 0041) */
function itemsLang() { var I = idx(), n = {}, best = ''; I.docs.forEach(function (d, p) { var l = I.lang[p]; if (l) { n[l] = (n[l] || 0) + 1; if (!best || n[l] > n[best]) best = l; } }); return best; }
function labelOf(p) { if (!S.labels[p]) S.labels[p] = Label.empty(); return S.labels[p]; }
function metaEl(el, create) {
  var m = kidsOf(el, 'metadata')[0];
  if (!m && create) { m = { kind: 'element', name: 'metadata', prefix: el.prefix, ns: el.ns, namespaces: {}, attributes: {}, children: [] }; el.children.unshift(m); }
  return m;
}
function setMeta(el, label, auto, always) {
  var csm = Label.toCsm(label), lom = always || !Label.isEmpty(label) || label.hadLom ? Label.toLom(label, auto) : null, m = metaEl(el, !!(csm || lom)); if (!m) return;
  var ns = S.pkg.manifest.root.namespaces; if (lom) ns.lom = ns.lom || LOM_NS; if (csm) ns.csm = ns.csm || CSM_NS;
  m.children = m.children.filter(function (c) { return !(c.kind === 'element' && (c.ns === LOM_NS || c.ns === CSM_NS)); });
  if (csm) m.children.push(csm); if (lom) m.children.push(lom);
  if (!m.children.some(function (c) { return c.kind === 'element'; })) el.children = el.children.filter(function (c) { return c !== m; });
}
function manualOf(L) { var modes = []; if (L.manual.human) modes.push('human'); if (L.manual.machine) modes.push('externalmachine'); var o = { scoringMode: modes }; if (L.manual.vendor.trim()) o.toolVendor = L.manual.vendor.trim(); return o; }
/* A label that came in with the package gets the languages of the content only when the author asks for it (the solution of
   PKG-06, or setting the language); from then on the editor keeps the list. A label the editor made itself gets them at once
   (ADR 0038, addition of 2026-12-04; ADR 0041). */
function langsOf(key, auto) { var L = labelOf(key); if (L.hadLom && !S.langAuto.all && !S.langAuto[key]) { auto = Object.assign({}, auto); delete auto.used; } return auto; }
/* the labels are written into the manifest: QTI metadata by the model (from the question), LOM and curriculum standards from the label */
function syncLabels() {
  var I = idx(), root = S.pkg.manifest.root;
  setMeta(root, labelOf(''), langsOf('', pkgAuto()), !!S.pkgMeta.title);
  I.res.forEach(function (r) {
    var p = hrefPath(r), k = I.kind[p]; if (!p || !S.pkg.files.has(p)) return; var L = labelOf(p);
    if (k === 'item') {
      /* the model keeps a scoring mode a person once gave; to let the label take one away, the old record goes first (see rationale.md) */
      var m = metaEl(r.element); if (m) m.children = m.children.filter(function (c) { return !(c.kind === 'element' && c.ns === QTIM_NS); });
      QtiRp.refreshItemMetadata(S.pkg, r.identifier, I.docs.get(p).root, manualOf(L));
    }
    setMeta(r.element, L, langsOf(p, autoOf(p)), k === 'item' || k === 'test');
  });
}
function snap() { S.undo = { manifest: structuredClone(S.pkg.manifest), files: new Map(S.pkg.files), labels: structuredClone(S.labels), pkgMeta: Object.assign({}, S.pkgMeta), ids: Object.assign({}, S.ids), tick: Object.assign({}, S.tick), tabs: S.tabs.slice(), cur: S.cur, solved: Object.assign({}, S.solved), added: Object.assign({}, S.added) }; }
function undo() { var u = S.undo; if (!u || !S.pkg) return false; S.pkg.manifest = u.manifest; S.pkg.files = u.files; S.labels = u.labels; S.pkgMeta = u.pkgMeta; S.ids = u.ids; S.tick = u.tick; S.tabs = u.tabs; S.cur = u.cur; S.solved = u.solved; S.added = u.added; S.undo = null; S.rename = S.confirm = null; S.rev++; S.changed = true; return true; }
function commit() { S.rev++; syncLabels(); QtiRp.finalizePackage(S.pkg); S.rev++; S.changed = true; S.exported = null; }
function change(fn) { snap(); var r = fn(); commit(); return r; }

/* ---------- changes ---------- */
function setDoc(p, fn) { var d = QtiRp.parseXml(text(p)); fn(d.root, d); files().set(p, QtiRp.textToBytes(QtiRp.serializeXml(d))); }
function movePath(from, to) {
  var r = QtiRp.renameFile(S.pkg, from, to);
  ['labels', 'ids', 'open', 'tick', 'added', 'lang', 'more'].forEach(function (k) { if (S[k][from] !== undefined) { S[k][to] = S[k][from]; delete S[k][from]; } });
  S.tabs.forEach(function (t) { if (t.path === from) t.path = to; }); if (S.row === from) S.row = to;
  return r.documents;
}
function forget(p) { ['labels', 'open', 'tick', 'added'].forEach(function (k) { delete S[k][p]; }); S.tabs = S.tabs.filter(function (t) { return t.path !== p; }); S.cur = Math.min(S.cur, S.tabs.length - 1); }
/* take every reference to a file out of the documents that use it: a picture leaves the paragraph it stood in, a question leaves the test */
function unlink(p) {
  users(p).slice().forEach(function (u) { if (!idx().docs.has(u)) return; setDoc(u, function (root) { walk(root, function (el) {
    el.children = el.children.filter(function (c) { if (c.kind !== 'element') return true; var hit = ['src', 'data', 'href'].some(function (a) { return c.attributes[a] !== undefined && QtiRp.resolvePackagePath(u, c.attributes[a]) === p; }); if (hit) return false;
      /* a paragraph that held only that picture goes with it */
      var only = c.name === 'p' && kidsOf(c).length === 1 && !textOf(c) && ['src', 'data'].some(function (a) { var k = kidsOf(c)[0]; return k.attributes[a] !== undefined && QtiRp.resolvePackagePath(u, k.attributes[a]) === p; }); return !only; });
  }); }); });
}
/* what an AfA DRD record in a variant says, as name = value; 3.0.1 cannot store it (ADR 0015, addition of 2026-12-04) */
function afaOf(v) { var a = []; walk(v, function (e) { if (/accessForAllResource/.test(e.name)) kidsOf(e).forEach(function (c) { a.push(c.name + ' = ' + textOf(c)); }); }); return a; }
function removePath(p, withRefs) { if (withRefs) unlink(p); QtiRp.removeFile(S.pkg, p); forget(p); }
function listFile(p) {
  var used = {}; QtiRp.getResources(S.pkg.manifest.root).forEach(function (r) { used[r.identifier] = 1; }); used[S.pkg.manifest.root.attributes.identifier] = 1;
  var b = 'RES-' + base(p).replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9._-]/g, '_'), id = b, n = 1; while (used[id]) id = b + '-' + (++n);
  QtiRp.addResource(S.pkg.manifest.root, { identifier: id, type: ext(p) === 'css' ? 'css3' : 'webcontent', href: p, files: [p] });
}
function addFiles(list) { list.forEach(function (f) { var p = (MEDIA[ext(f.name)] ? (/^(audio|video)/.test(MEDIA[ext(f.name)]) ? 'media/' : 'images/') : 'files/') + f.name, n = 1, stem = p.replace(/\.[^.]*$/, ''); while (S.pkg.files.has(p)) p = stem + '-' + (++n) + '.' + ext(f.name); QtiRp.addFile(S.pkg, p, f.bytes); listFile(p); S.added[p] = 1; f.path = p; }); return list; }
/* a reference to a file that is not there: point every document that has it at a file that is there */
function repoint(missing, to) {
  var I = idx(), us = (I.usedBy[missing] || []).filter(function (u) { return I.docs.has(u); });
  us.forEach(function (u) { setDoc(u, function (root) { walk(root, function (el) { ['src', 'data', 'href'].forEach(function (a) { if (el.attributes[a] !== undefined && QtiRp.resolvePackagePath(u, el.attributes[a]) === missing) el.attributes[a] = relTo(u, to); }); }); }); });
  QtiRp.removeFile(S.pkg, missing);
}
function relTo(from, to) { var a = from.split('/').slice(0, -1), b = to.split('/'), i = 0; while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++; return a.slice(i).map(function () { return '..'; }).concat(b.slice(i)).join('/'); }
function validName(name, p) {
  if (!name.trim()) return 'A file needs a name.';
  if (/[\\/:*?"<>|]/.test(name)) return 'A file name cannot contain / \\ : * ? " < > or |.';
  if (/\s/.test(name) || /[^\x21-\x7E]/.test(name)) return 'Use letters, digits, - and _ only. Test players read a space or an accent in a file name in different ways.';
  var to = (dir(p) ? dir(p) + '/' : '') + name + (ext(p) ? '.' + ext(p) : ''), clash = idx().paths.filter(function (x) { return x !== p && x.toLowerCase() === to.toLowerCase(); })[0];
  if (clash) return clash === to ? 'There is already a file with this name in this folder.' : 'There is already a file named ' + q(base(clash)) + '. On Windows and macOS that is the same name.';
  return '';
}

/* ---------- opening ---------- */
var REPORT = {
  'cp.upgraded.schemaversion': function (m) { return ['The package says it follows QTI ' + m.from + '. From now on it says 3.0.1.', 'imscp:schemaversion']; },
  'cp.upgraded.schema-location': function () { return ['The address of the rules the package follows now points to 3.0.1.', 'manifest/@xsi:schemaLocation']; },
  'cp.upgraded.resource-type': function (m, f) { return [q(f) + ' was listed under an old name for its kind. It gets the name that is used now.', m.from + ' → ' + m.to]; },
  'cp.variant-dropped': function (m, f, extra) { return [q(f) + ' has another version: ' + extra + ' (a language or accessibility variant, AfA DRD). QTI 3.0.1 cannot store that; it is lost when you save. Both files stay in the package, and nothing is lost before you save.', 'cpext:variant · afa:accessForAllResource (ADR 0009, 0015)']; },
  'cp.dependency-added': function (m, f, extra) { return [q(f) + ' uses ' + extra + '. The list of the package did not say so; it does now.', 'imscp:dependency']; },
  'cp.file-added': function (m, f) { return [q(f) + ' uses ' + q(base(m.path)) + '. The list of the package did not say so; it does now.', 'imscp:file']; },
  'cp.shared-media-resource': function (m) { return [q(base(m.path)) + ' is used by more than one question. It gets a line of its own on the list.', 'imscp:resource type="webcontent"']; }
};
function openPackage(name, map) {
  var r = QtiRp.readPackage(map); S = fresh(); IDX = PROBS = null;
  if (!r.package) return { error: r.messages.map(function (m) { return m.code; }).join(', ') };
  S.pkg = r.package; S.name = name;
  var pkg = S.pkg, root = pkg.manifest.root, rep = S.report = { name: name, version: QtiRp.cpVersionOf(pkg.manifest) || 'not stated', adapted: [], kept: [], skipped: [] }, I = idx();
  var fileOf = function (id) { var res = I.byId[id]; return res ? titleOf(hrefPath(res)) : id; }, add = function (list, pair) { list.push({ text: pair[0], qn: pair[1] }); };
  r.messages.forEach(function (m) { if (m.code === 'cp.unsafe-path') add(rep.skipped, ['A file with an unsafe place in the zip was skipped: ' + m.params.path, 'PKG-05']); if (m.code === 'cp.case-conflict') add(rep.skipped, [q(m.params.path) + ' and ' + q(m.params.other) + ' differ only in capitals. On Windows and macOS they are one file.', 'PKG-05']); if (m.code === 'cp.nested-manifest') add(rep.skipped, ['There is a second package list inside the package (' + m.params.path + '). It is kept as a file and not read.', 'PKG-01']); });
  QtiRp.upgradeManifest(pkg.manifest).messages.forEach(function (m) { var f = REPORT[m.code]; if (!f) return; var extra = ''; if (m.code === 'cp.variant-dropped') extra = I.byId[m.params.resource].variants.map(function (v) { var a = afaOf(v); return q(fileOf(v.attributes.identifierref)) + (a.length ? ', described as ' + a.join('; ') : ''); }).join(', '); add(rep.adapted, f(m.params, fileOf(m.params.resource), extra)); });
  var old = 0; I.docs.forEach(function (d) { if (QtiRp.asiVersionOf(d) === '3.0.0') old++; });
  if (old) add(rep.adapted, [plural(old, 'file says', 'files say') + ' QTI 3.0.0 (questions, tests, shared texts). They will say 3.0.1. Nothing else in them changes.', 'xsi:schemaLocation → imsqti_asiv3p0p1_v1p0.xsd (ADR 0006)']);
  /* the label of the package and of every line */
  var lomOf = function (el) { var m = metaEl(el); return m ? m.children.filter(function (c) { return c.kind === 'element' && c.ns === LOM_NS; })[0] : null; }, plom = lomOf(root), gen = plom && Label.kids(plom, 'general')[0], t = gen && Label.kids(gen, 'title')[0], s = t && Label.kids(t, 'string')[0], lg = gen && Label.kids(gen, 'language')[0];
  S.pkgMeta = { title: s ? Label.textOf(s) : name.replace(/\.zip$/i, ''), lang: lg ? Label.textOf(lg) : (s && s.attributes.language) || itemsLang() };
  S.labels[''] = Label.read(metaEl(root), pkgAuto()); S.labels[''].hadLom = !!lomOf(root);
  var keptOf = function (L, f) { L.kept.forEach(function (k) { add(rep.kept, [q(f) + ': a label line from another program (' + (k.el.prefix ? k.el.prefix + ':' : '') + k.el.name + (Label.textOf(k.el) ? ' = ' + Label.textOf(k.el) : '') + ').', 'lom extension']); }); };
  keptOf(S.labels[''], 'The package');
  I.res.forEach(function (res) {
    var p = hrefPath(res); if (!p) return; var m = metaEl(res.element), L = S.labels[p] = Label.read(m, autoOf(p)); L.hadLom = !!lomOf(res.element); keptOf(L, titleOf(p));
    if (I.kind[p] === 'item' && m && m.children.some(function (c) { return c.kind === 'element' && c.ns === QTIM_NS; })) {
      var diffs = QtiRp.refreshItemMetadata(pkg, res.identifier, I.docs.get(p).root, manualOf(L)).filter(function (d) { return d.code === 'cp.metadata-differs'; });
      if (diffs.length) add(rep.adapted, ['The label of ' + q(titleOf(p)) + ' said things about the question that the question itself does not say (' + diffs.map(function (d) { return FIELD[d.params.field] || d.params.field; }).join(', ') + '). The label now follows the question.', 'qtim:qtiMetadata: ' + diffs.map(function (d) { return d.params.field + ' ' + d.params.found + ' → ' + (d.params.item || 'not in the item'); }).join('; ')]);
    }
    res.dependencies.forEach(function (dep) { var tr = I.byId[dep], tp = tr && hrefPath(tr); if (!tp || QtiRp.canonicalResourceType(tr.type) !== 'resourcemetadata/xml' || !pkg.files.has(tp)) return; var d = parsed(pkg.files.get(tp)); if (!d || d.root.name !== 'lom') return;
      L.external = { path: tp, label: Label.fromLom(d.root, autoOf(p)) }; add(rep.kept, ['Part of the label of ' + q(titleOf(p)) + ' is in a file of its own (' + base(tp) + '). It is read and shown, and it stays in that file until you bring it into the label.', 'resource type="resourcemetadata/xml"']); });
    Label.kids(res.element, 'file').forEach(function (f) { var fm = metaEl(f); if (fm && kidsOf(fm).length) add(rep.kept, [q(base(f.attributes.href)) + ': a note on the file from another program (' + kidsOf(fm).map(function (c) { return (c.prefix ? c.prefix + ':' : '') + c.name; }).join(', ') + ').', 'imscp:file/imscp:metadata']); });
    var ct = QtiRp.canonicalResourceType(res.type); if (ct === 'qtiusagedata/xml') add(rep.kept, [q(base(p)) + ': results of earlier use. Kept as it is; this editor does not open it.', 'resource type="qtiusagedata/xml"']);
    if (res.element.attributes['xml:base'] !== undefined) add(rep.kept, [q(titleOf(p)) + ': its files are listed from a folder of their own. Kept as it is.', 'resource/@xml:base']);
  });
  QtiRp.finalizePackage(pkg).forEach(function (m) { var f = REPORT[m.code]; if (!f || m.severity !== 'info') return; add(rep.adapted, f(m.params, fileOf(m.params.resource), m.params.on ? q(fileOf(m.params.on)) : '')); });
  S.rev++; syncLabels(); S.rev++;
  rep.problems = attention().length; S.changed = false; S.arr = { open: true };
  return {};
}
var FIELD = { interactionType: 'the kind of question', toolName: 'the program it was made with', toolVersion: 'the version of that program', solutionAvailable: 'whether the right answer is known', feedbackType: 'the feedback', timeDependent: 'whether time counts', composite: 'whether it holds several questions', itemTemplate: 'whether it has varying values', scoringMode: 'who scores it' };
function openLoose(name, map) { S = fresh(); IDX = PROBS = null; S.loose = { name: name, files: map }; S.name = name; S.tabs = [{ t: 'doc', path: name }]; S.cur = 0; }
/* a package around a loose question: built with the content-packaging functions of the model */
function packLoose(title) {
  var L = S.loose, pkg = QtiRp.createPackage({ identifier: slug(title) || 'package' }), main = L.name, moved = [];
  QtiRp.addItem(pkg, QtiRp.parseItem(QtiRp.bytesToText(L.files.get(main))), { path: main });
  L.files.forEach(function (b, p) { if (p !== main) QtiRp.addFile(pkg, p, b); });
  S = fresh(); IDX = PROBS = null; S.pkg = pkg; S.name = slug(title) + '.zip'; S.pkgMeta = { title: title, lang: '' }; S.labels[''] = Label.empty();
  QtiRp.finalizePackage(pkg);
  /* the editor's own places: questions in items/, pictures in images/; the references move along */
  Array.from(pkg.files.keys()).forEach(function (p) { var to = (p === main ? 'items/' : MEDIA[ext(p)] ? 'images/' : 'files/') + p; QtiRp.renameFile(pkg, p, to); moved.push(to); });
  S.pkgMeta.lang = idx().lang['items/' + main] || ''; QtiRp.getResources(pkg.manifest.root).forEach(function (r) { var p = hrefPath(r); S.labels[p] = Label.read(metaEl(r.element), autoOf(p)); });
  commit(); S.tabs = [{ t: 'list' }, { t: 'doc', path: 'items/' + main }]; S.cur = 0; return moved;
}
function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
/* the large example is not read from a zip: it is built with createPackage, addItem, addStimulus, addFile and finalizePackage */
function bigPackage() {
  var pkg = QtiRp.createPackage({ identifier: 'year-bank' }), png = Uint8Array.from(atob(FIX.PNG), function (c) { return c.charCodeAt(0); }), i, t;
  for (i = 1; i <= 10; i++) QtiRp.addStimulus(pkg, QtiRp.parseStimulus(FIX.tides['stimuli/the-tide.xml'].replace(/identifier="the-tide" title="The tide"/, 'identifier="text-' + i + '" title="' + FIX.topics[i - 1] + ': reading text"').replace(/\s*<qti-stylesheet[^>]*>/, '')), { path: 'stimuli/text-' + i + '.xml' });
  for (i = 1; i <= 150; i++) QtiRp.addFile(pkg, (i % 15 === 0 ? 'media/clip-' : 'images/figure-') + ('00' + i).slice(-3) + (i % 15 === 0 ? '.mp4' : i % 4 === 0 ? '.svg' : '.png'), i % 4 === 0 && i % 15 ? QtiRp.textToBytes(FIX.dike) : png);
  var media = Array.from(pkg.files.keys()).filter(function (p) { return !/\.xml$/.test(p) && !/\.mp4$/.test(p); });
  for (i = 1; i <= 200; i++) { t = FIX.topics[(i - 1) % 10]; var n = ('00' + i).slice(-3), img = i % 3 === 0 ? null : i === 77 ? '../../images/figure-lost.png' : '../../' + media[(i * 7) % 132];
    QtiRp.addItem(pkg, QtiRp.parseItem(FIX.item({ id: 'q' + n, title: t + ' ' + Math.ceil(i / 10) + '.' + ((i - 1) % 10 + 1), stim: i % 20 < 3 ? ['text-' + ((i % 10) + 1), '../../stimuli/text-' + ((i % 10) + 1) + '.xml', 'Reading text'] : null, img: img ? [img, 'Figure with question ' + i] : null, prompt: 'Question ' + i + ' about ' + t.toLowerCase() + '.', choices: ['First answer', 'Second answer', 'Third answer', 'Fourth answer'], correct: 'ABCD'[i % 4] }, FIX.ASI301)), { path: 'items/' + t.toLowerCase() + '/q' + n + '.xml' }); }
  QtiRp.finalizePackage(pkg);
  /* media no question uses yet are kept on the list, as the editor does when you add a file */
  S = fresh(); IDX = PROBS = null; S.pkg = pkg; S.name = 'Year-bank.zip'; S.pkgMeta = { title: 'Geography, year bank', lang: '' }; S.labels[''] = Label.empty();
  Array.from(pkg.files.keys()).forEach(function (p) { if (isStray(p) && !/00[1-2]\./.test(p)) listFile(p); }); S.rev++;
  QtiRp.getResources(pkg.manifest.root).forEach(function (r) { var p = hrefPath(r); S.labels[p] = Label.read(metaEl(r.element), autoOf(p)); });
  S.pkgMeta.lang = itemsLang();
  S.rev++; syncLabels(); S.rev++; S.changed = false; S.saved = 'Year-bank.zip';
}

/* ---------- the check before saving, and the zip ---------- */
function buildExport() {
  var w = QtiRp.writePackage(S.pkg, { pretty: true }), I = idx(), out = new Map(), docs = new Map();
  w.files.forEach(function (b, p) { if (I.docs.has(p)) { var x = QtiRp.serializeItem(QtiRp.parseXml(QtiRp.bytesToText(b))); out.set(p, QtiRp.textToBytes(x)); docs.set(p, QtiRp.parseXml(x)); } else out.set(p, b); });
  var man = QtiRp.parseXml(QtiRp.bytesToText(out.get('imsmanifest.xml')));
  var list = mapProblems(QtiRp.validatePackage({ entries: Array.from(out.keys()), manifest: man, documents: docs }), docs, titleOf);
  var notWritten = w.messages.filter(function (m) { return m.code === 'cp.variant-dropped'; }).map(function (m) { var r = I.byId[m.params.resource], fo = function (id) { var t = I.byId[id]; return t ? hrefPath(t) : id; }; return { file: fo(m.params.resource), variants: r.variants.map(function (v) { return { file: fo(v.attributes.identifierref), fields: afaOf(v) }; }) }; });
  return { files: out, docs: docs.size, problems: list, errors: list.filter(function (p) { return p.sev === 'e'; }), warnings: list.filter(function (p) { return p.sev === 'w'; }), notWritten: notWritten };
}
var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return function (b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }; })();
/* a zip without compression: enough for a prototype, and every unzip program reads it */
function zip(map) {
  var parts = [], central = [], off = 0, enc = new TextEncoder(), u16 = function (v) { return [v & 255, (v >> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255]; };
  map.forEach(function (b, p) { var name = enc.encode(p), crc = CRC(b), head = [].concat([0x50, 0x4b, 3, 4], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(b.length), u32(b.length), u16(name.length), u16(0));
    parts.push(new Uint8Array(head), name, b); central.push(new Uint8Array([].concat([0x50, 0x4b, 1, 2], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(b.length), u32(b.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), name); off += head.length + name.length + b.length; });
  var size = central.reduce(function (a, c) { return a + c.length; }, 0);
  return new Blob(parts.concat(central, [new Uint8Array([].concat([0x50, 0x4b, 5, 6], u16(0), u16(0), u16(map.size), u16(map.size), u32(size), u32(off), u16(0)))]), { type: 'application/zip' });
}
function stamp() { var d = new Date(), z = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()); }
