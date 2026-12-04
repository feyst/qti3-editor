/* The label: what LOM and the curriculum standards (CSM/CASE) say about a package, a question or a file, in plain words.
   One table (LINES) says for every LOM element what it is called, where it sits and how it is written; reading and writing
   are generic. The automatic part (identifier, title, language, format) is the model's `minimalLom`; QTI metadata is the model's
   `refreshItemMetadata`. Whatever arrives and is not in the table is kept as it is and written back. */
var LOM_NS = 'http://ltsc.ieee.org/xsd/LOM', CSM_NS = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscsmd_v1p1', QTIM_NS = 'http://www.imsglobal.org/xsd/imsqti_metadata_v3p0';
var YESNO = ['yes', 'no'], LEVEL = ['very low', 'low', 'medium', 'high', 'very high'];
var ROLES = ['publisher', 'editor', 'validator', 'graphical designer', 'technical implementer', 'content provider', 'technical validator', 'educational validator', 'script writer', 'instructional designer', 'subject matter expert', 'initiator', 'terminator', 'unknown'];
var CATS = [['general', 'About it'], ['lifeCycle', 'Making and versions'], ['metaMetadata', 'About this label'], ['technical', 'Technical'], ['educational', 'Use in class'], ['rights', 'Rights'], ['relation', 'Belongs with'], ['annotation', 'Remarks'], ['classification', 'Subject and level']];
/* k: key · cat: LOM category ('' = the element is a category of its own) · el · label · kind or fields · common: shown on the card ·
   na: not advised by the QTI profile (md §2.7): offered last, with that remark; kept and shown when it arrives */
var LINES = [
  { k: 'description', cat: 'general', el: 'description', label: 'Description', kind: 'lang', common: 1, wide: 1 },
  { k: 'keyword', cat: 'general', el: 'keyword', label: 'Keywords', kind: 'langlist', common: 1, hint: 'Separate them with commas.' },
  { k: 'coverage', cat: 'general', el: 'coverage', label: 'Time, place or culture it is about', kind: 'lang' },
  { k: 'otherId', cat: 'general', el: 'identifier', label: 'Number in another system', fields: [{ k: 'catalog', label: 'System', path: 'catalog', kind: 'text' }, { k: 'entry', label: 'Number', path: 'entry', kind: 'text' }] },
  { k: 'structure', cat: 'general', el: 'structure', label: 'Structure', kind: 'vocab', opts: ['atomic', 'collection', 'networked', 'hierarchical', 'linear'], na: 1 },
  { k: 'aggregationLevel', cat: 'general', el: 'aggregationLevel', label: 'Size of the whole', kind: 'vocab', opts: ['1', '2', '3', '4'], na: 1 },
  { k: 'author', cat: 'lifeCycle', el: 'contribute', label: 'Author', common: 1, fixed: { role: 'author' }, fields: [{ k: 'role', label: 'Role', path: 'role', kind: 'vocab', opts: ['author'], hidden: 1 }, { k: 'name', label: 'Name', path: 'entity', kind: 'vcard' }] },
  { k: 'status', cat: 'lifeCycle', el: 'status', label: 'Status', kind: 'vocab', opts: ['draft', 'final', 'revised', 'unavailable'], common: 1, hint: 'Draft says: not finished yet.' },
  { k: 'version', cat: 'lifeCycle', el: 'version', label: 'Version', kind: 'lang' },
  { k: 'contributor', cat: 'lifeCycle', el: 'contribute', label: 'Also worked on it', fields: [{ k: 'role', label: 'As', path: 'role', kind: 'vocab', opts: ROLES }, { k: 'name', label: 'Name', path: 'entity', kind: 'vcard' }, { k: 'date', label: 'Date', path: 'date', kind: 'date' }] },
  { k: 'metaId', cat: 'metaMetadata', el: 'identifier', label: 'Number of this label', fields: [{ k: 'catalog', label: 'System', path: 'catalog', kind: 'text' }, { k: 'entry', label: 'Number', path: 'entry', kind: 'text' }] },
  { k: 'metaBy', cat: 'metaMetadata', el: 'contribute', label: 'Who filled in this label', fields: [{ k: 'role', label: 'As', path: 'role', kind: 'vocab', opts: ['creator', 'validator'] }, { k: 'name', label: 'Name', path: 'entity', kind: 'vcard' }, { k: 'date', label: 'Date', path: 'date', kind: 'date' }] },
  { k: 'metaSchema', cat: 'metaMetadata', el: 'metadataSchema', label: 'Standard this label follows', kind: 'text' },
  { k: 'metaLang', cat: 'metaMetadata', el: 'language', label: 'Language of this label', kind: 'text' },
  { k: 'size', cat: 'technical', el: 'size', label: 'Size in bytes', kind: 'text' },
  { k: 'location', cat: 'technical', el: 'location', label: 'Web address where it can be found', kind: 'text' },
  { k: 'otherReq', cat: 'technical', el: 'otherPlatformRequirements', label: 'What else is needed to use it', kind: 'lang' },
  { k: 'requirement', cat: 'technical', el: 'requirement', label: 'Needs this software', na: 1, fields: [{ k: 'type', label: 'Kind', path: 'orComposite/type', kind: 'vocab', opts: ['operating system', 'browser'] }, { k: 'name', label: 'Name', path: 'orComposite/name', kind: 'vocab', opts: ['any', 'ms-windows', 'macos', 'unix', 'multi-os', 'none', 'netscape communicator', 'ms-internet explorer', 'opera', 'amaya'] }, { k: 'min', label: 'From version', path: 'orComposite/minimumVersion', kind: 'text' }, { k: 'max', label: 'Up to version', path: 'orComposite/maximumVersion', kind: 'text' }] },
  { k: 'install', cat: 'technical', el: 'installationRemarks', label: 'How to install it', kind: 'lang', na: 1 },
  { k: 'duration', cat: 'technical', el: 'duration', label: 'Playing time', kind: 'dur', na: 1 },
  { k: 'kind', cat: 'educational', el: 'learningResourceType', label: 'Kind', kind: 'vocab', opts: ['exercise', 'questionnaire'], common: 1, hint: 'QTI knows two kinds here: an exercise or a questionnaire.' },
  { k: 'context', cat: 'educational', el: 'context', label: 'Where it is used', kind: 'vocab', opts: ['school', 'higher education', 'training', 'other'] },
  { k: 'time', cat: 'educational', el: 'typicalLearningTime', label: 'Time a student needs', kind: 'dur', hint: 'In minutes.' },
  { k: 'eduDescription', cat: 'educational', el: 'description', label: 'How to use it in class', kind: 'lang' },
  { k: 'eduLanguage', cat: 'educational', el: 'language', label: 'Language of the student', kind: 'text' },
  { k: 'interactivityType', cat: 'educational', el: 'interactivityType', label: 'Doing or reading', kind: 'vocab', opts: ['active', 'expositive', 'mixed'], na: 1 },
  { k: 'interactivityLevel', cat: 'educational', el: 'interactivityLevel', label: 'How much the student does', kind: 'vocab', opts: LEVEL, na: 1 },
  { k: 'semanticDensity', cat: 'educational', el: 'semanticDensity', label: 'How dense the content is', kind: 'vocab', opts: LEVEL, na: 1 },
  { k: 'endUser', cat: 'educational', el: 'intendedEndUserRole', label: 'Meant for', kind: 'vocab', opts: ['teacher', 'author', 'learner', 'manager'], na: 1 },
  { k: 'age', cat: 'educational', el: 'typicalAgeRange', label: 'Age of the students', kind: 'lang', na: 1 },
  { k: 'difficulty', cat: 'educational', el: 'difficulty', label: 'Difficulty', kind: 'vocab', opts: ['very easy', 'easy', 'medium', 'difficult', 'very difficult'], na: 1 },
  { k: 'copyright', cat: 'rights', el: 'copyrightAndOtherRestrictions', label: 'Copyright applies', kind: 'vocab', opts: YESNO, common: 1 },
  { k: 'rights', cat: 'rights', el: 'description', label: 'Rights and licence', kind: 'lang', common: 1 },
  { k: 'cost', cat: 'rights', el: 'cost', label: 'Costs money', kind: 'vocab', opts: YESNO },
  { k: 'relation', cat: '', el: 'relation', label: 'Belongs with something else', fields: [{ k: 'kind', label: 'How', path: 'kind', kind: 'vocab', opts: ['ispartof', 'haspart', 'isversionof', 'hasversion', 'isformatof', 'hasformat', 'references', 'isreferencedby', 'isbasedon', 'isbasisfor', 'requires', 'isrequiredby'] }, { k: 'catalog', label: 'System', path: 'resource/identifier/catalog', kind: 'text' }, { k: 'entry', label: 'Number or identifier', path: 'resource/identifier/entry', kind: 'text' }, { k: 'description', label: 'What it is', path: 'resource/description', kind: 'lang' }] },
  { k: 'annotation', cat: '', el: 'annotation', label: 'Remark', fields: [{ k: 'name', label: 'By', path: 'entity', kind: 'vcard' }, { k: 'date', label: 'Date', path: 'date', kind: 'date' }, { k: 'description', label: 'Remark', path: 'description', kind: 'lang' }] },
  { k: 'classification', cat: '', el: 'classification', label: 'Subject or level in a list', fields: [{ k: 'purpose', label: 'Says something about', path: 'purpose', kind: 'vocab', opts: ['discipline', 'idea', 'prerequisite', 'educational objective', 'accessibility restrictions', 'educational level', 'skill level', 'security level', 'competency'] }, { k: 'source', label: 'Name of the list', path: 'taxonPath/source', kind: 'lang' }, { k: 'id', label: 'Code in the list', path: 'taxonPath/taxon/id', kind: 'text' }, { k: 'entry', label: 'Name in the list', path: 'taxonPath/taxon/entry', kind: 'lang' }, { k: 'description', label: 'Description', path: 'description', kind: 'lang' }, { k: 'keyword', label: 'Keyword', path: 'keyword', kind: 'lang' }] }
];
var LINE = {}; LINES.forEach(function (d) { LINE[d.k] = d; });
var LANGS = [['en', 'English'], ['nl', 'Nederlands'], ['de', 'Deutsch'], ['fr', 'Français'], ['fy', 'Frysk'], ['es', 'Español']];
function langName(c) { if (!c) return 'not stated'; var f = LANGS.filter(function (l) { return l[0] === c; })[0]; return f ? f[1] : c; }

var Label = (function () {
  function el(ns, prefix, name, children, attributes) { return { kind: 'element', name: name, prefix: prefix, ns: ns, namespaces: {}, attributes: attributes || {}, children: children || [] }; }
  function lom(name, children, attributes) { return el(LOM_NS, 'lom', name, children, attributes); }
  function txt(v) { return { kind: 'text', value: String(v) }; }
  function kids(e, name) { return e.children.filter(function (c) { return c.kind === 'element' && (!name || c.name === name); }); }
  function textOf(e) { return e.children.map(function (c) { return c.kind === 'text' ? c.value : ''; }).join('').trim(); }
  function vcard(name) { return 'BEGIN:VCARD\nVERSION:2.1\nFN:' + name + '\nEND:VCARD'; }
  function unvcard(s) { var m = /^FN[^:]*:(.*)$/m.exec(s); return m ? m[1].trim() : s.trim(); }
  function empty() { return { lines: [], goals: [], goalsFor: { label: '', part: '' }, kept: [], langs: [], manual: { vendor: '', human: false, machine: false }, external: null, n: 0 }; }

  /* ---- writing ---- */
  function leaf(name, kind, v, lang) {
    if (kind === 'text') return lom(name, [txt(v)]);
    if (kind === 'lang') return lom(name, [lom('string', [txt(v)], lang ? { language: lang } : {})]);
    if (kind === 'vocab') return lom(name, [lom('source', [txt('LOMv1.0')]), lom('value', [txt(v)])]);
    if (kind === 'vcard') return lom(name, [txt(vcard(v))]);
    if (kind === 'date') return lom(name, [lom('dateTime', [txt(v)])]);
    if (kind === 'dur') return lom(name, [lom('duration', [txt(/^P/.test(v) ? v : 'PT' + (parseInt(v, 10) || 0) + 'M')])]);
    return lom(name, [txt(v)]);
  }
  function lineElements(d, line) {
    if (!d.fields) {
      var v = String(line.v[''] == null ? '' : line.v['']).trim(); if (!v) return [];
      if (d.kind === 'langlist') return v.split(',').map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) { return leaf(d.el, 'lang', s, line.lang); });
      return [leaf(d.el, d.kind, v, line.lang)];
    }
    var top = lom(d.el), any = false;
    d.fields.forEach(function (f) {
      var val = d.fixed && d.fixed[f.k] != null ? d.fixed[f.k] : String(line.v[f.k] == null ? '' : line.v[f.k]).trim(); if (!val) return; if (!(d.fixed && d.fixed[f.k] != null)) any = true;
      var parts = f.path.split('/'), at = top;
      parts.slice(0, -1).forEach(function (p) { var next = kids(at, p)[0]; if (!next) { next = lom(p); at.children.push(next); } at = next; });
      at.children.push(leaf(parts[parts.length - 1], f.kind, val, line.lang));
    });
    return any ? [top] : [];
  }
  /* the LOM record: the automatic part from the model, the lines of the label, and what was kept as it arrived */
  function toLom(label, auto) {
    var rec = QtiRp.minimalLom({ identifier: auto.identifier, title: auto.title, language: auto.language, format: auto.format || 'application/xml' });
    if (!auto.format) rec.children = rec.children.filter(function (c) { return c.name !== 'technical'; });
    var general = kids(rec, 'general')[0], title = kids(general, 'title')[0];
    label.lines.filter(function (l) { return l.d === 'title' && l.lang !== auto.language && String(l.v['']).trim(); }).forEach(function (l) { title.children.push(lom('string', [txt(l.v[''].trim())], { language: l.lang })); });
    /* every language the content uses is named (md§2.7.1.3, rule PKG-06): read from the documents, never guessed */
    var named = auto.language ? [auto.language.toLowerCase()] : []; label.langs.concat(auto.used || []).forEach(function (c) { if (!c || named.indexOf(c.toLowerCase()) >= 0) return; named.push(c.toLowerCase()); general.children.push(lom('language', [txt(c)])); });
    var cat = function (name) { var c = kids(rec, name)[0]; if (!c) { c = lom(name); rec.children.push(c); } return c; };
    CATS.forEach(function (c) {
      LINES.filter(function (d) { return d.cat === c[0] || (d.cat === '' && d.el === c[0]); }).forEach(function (d) {
        var mine = label.lines.filter(function (l) { return l.d === d.k; }), merged = null;
        mine.forEach(function (l) { lineElements(d, l).forEach(function (e) {
          if (d.cat === '') { rec.children.push(e); return; }
          /* one element with a string per language, for a text that is not a list */
          if (d.kind === 'lang') { if (merged) { merged.children.push(e.children[0]); return; } merged = e; }
          cat(d.cat).children.push(e);
        }); });
      });
      label.kept.filter(function (k) { return k.cat === c[0]; }).forEach(function (k) { cat(c[0]).children.push(k.el); });
    });
    label.kept.filter(function (k) { return k.cat === ''; }).forEach(function (k) { rec.children.push(k.el); });
    return rec;
  }
  /* curriculum standards: goals of one provider, region and version share a set */
  function toCsm(label) {
    var goals = label.goals.filter(function (g) { return (g.guid || g.uri || '').trim(); }); if (!goals.length) return null;
    var c = function (name, children, attributes) { return el(CSM_NS, 'csm', name, children, attributes); }, attrs = function (o) { var a = {}; Object.keys(o).forEach(function (k) { if (o[k]) a[k] = o[k]; }); return a; };
    var set = c('curriculumStandardsMetadataSet', [], attrs({ resourceLabel: label.goalsFor.label, resourcePartId: label.goalsFor.part })), providers = {};
    goals.forEach(function (g) {
      var p = providers[g.provider || ''], sk = (g.region || '') + '\u0000' + (g.version || '');
      if (!p) { p = providers[g.provider || ''] = { el: c('curriculumStandardsMetadata', [], attrs({ providerId: g.provider })), sets: {} }; set.children.push(p.el); }
      if (!p.sets[sk]) { p.sets[sk] = c('setOfGUIDs', [], attrs({ region: g.region, version: g.version })); p.el.children.push(p.sets[sk]); }
      var lg = c('labelledGUID'); if (g.label) lg.children.push(c('label', [txt(g.label)])); if (g.uri) lg.children.push(c('caseItemURI', [txt(g.uri)])); lg.children.push(c('GUID', [txt(guidOf(g))])); p.sets[sk].children.push(lg);
    });
    return set;
  }
  /* the code of a goal: what was given, else the last part of its address */
  function guidOf(g) { return (g.guid || '').trim() || String(g.uri || '').replace(/[/#?]+$/, '').split(/[/#=]/).pop(); }

  /* ---- reading ---- */
  function readLeaf(e, kind) {
    var used = [e], sub = function (n) { var k = kids(e, n)[0]; if (k) used.push(k); return k; }, s;
    if (kind === 'text') return { v: textOf(e), used: used };
    if (kind === 'vcard') return { v: unvcard(textOf(e)), used: used };
    if (kind === 'lang') { s = sub('string'); return s ? { v: textOf(s), lang: s.attributes.language, used: used } : null; }
    if (kind === 'vocab') { s = sub('value'); sub('source'); return s ? { v: textOf(s), used: used } : null; }
    if (kind === 'date') { s = sub('dateTime'); return s ? { v: textOf(s), used: used } : null; }
    if (kind === 'dur') { s = sub('duration'); if (!s) return null; var m = /^PT(\d+)M$/.exec(textOf(s)); return { v: m ? m[1] : textOf(s), used: used }; }
    return null;
  }
  function count(e) { var n = 1; kids(e).forEach(function (k) { n += count(k); }); return n; }
  function readLine(d, e, label, fallbackLang) {
    var used = [], line = { d: d.k, v: {}, lang: fallbackLang }, ok = true, r;
    if (!d.fields) {
      if (d.kind === 'lang' || d.kind === 'langlist') {  /* a string per language */
        var strings = kids(e, 'string'); if (strings.length !== kids(e).length || !strings.length) return null;
        return strings.map(function (s) { return { d: d.k, v: { '': textOf(s) }, lang: s.attributes.language || fallbackLang || '' }; });
      }
      r = readLeaf(e, d.kind); if (!r || r.used.length !== count(e)) return null; line.v[''] = r.v; return [line];
    }
    used.push(e);
    d.fields.forEach(function (f) {
      var at = e, parts = f.path.split('/');
      for (var i = 0; i < parts.length && at; i++) { at = kids(at, parts[i])[0]; if (at && i < parts.length - 1 && used.indexOf(at) < 0) used.push(at); }
      if (!at) return; r = readLeaf(at, f.kind); if (!r) { ok = false; return; } used = used.concat(r.used); line.v[f.k] = r.v; if (r.lang) line.lang = r.lang;
    });
    if (!ok || used.length !== count(e)) return null;
    if (d.fixed && Object.keys(d.fixed).some(function (k) { return line.v[k] !== d.fixed[k]; })) return null;
    return [line];
  }
  function fromLom(rec, auto, label) {
    label = label || empty();
    kids(rec).forEach(function (c) {
      var top = LINES.filter(function (d) { return d.cat === '' && d.el === c.name && c.ns === LOM_NS; })[0];
      if (top) { var tl = readLine(top, c, label, auto.language); if (tl) push(label, tl); else label.kept.push({ cat: '', el: c }); return; }
      if (c.ns !== LOM_NS || !CATS.some(function (x) { return x[0] === c.name; })) { label.kept.push({ cat: '', el: c }); return; }
      kids(c).forEach(function (e) {
        if (c.name === 'general' && e.name === 'identifier' && textOf(kids(e, 'entry')[0] || e) === auto.identifier && !kids(e, 'catalog').length) return;
        if (c.name === 'general' && e.name === 'title') { kids(e, 'string').forEach(function (s) { var lg = s.attributes.language || auto.language; if (lg !== auto.language || textOf(s) !== auto.title) push(label, [{ d: 'title', v: { '': textOf(s) }, lang: lg }]); }); return; }
        if (c.name === 'general' && e.name === 'language') { var lg = textOf(e); if (lg !== auto.language && (auto.used || []).indexOf(lg) < 0 && label.langs.indexOf(lg) < 0) label.langs.push(lg); return; }
        if (c.name === 'technical' && e.name === 'format') return;
        var done = LINES.filter(function (d) { return d.cat === c.name && d.el === e.name; }).some(function (d) { var got = e.ns === LOM_NS ? readLine(d, e, label, auto.language) : null; if (got) push(label, got); return !!got; });
        if (!done) label.kept.push({ cat: c.name, el: e });
      });
    });
    return label;
  }
  function push(label, lines) {
    lines.forEach(function (l) {
      var d = LINE[l.d];
      /* keywords of one language are one line */
      if (d && d.kind === 'langlist') { var same = label.lines.filter(function (x) { return x.d === l.d && x.lang === l.lang; })[0]; if (same) { same.v[''] += ', ' + l.v['']; return; } }
      l.id = 'l' + (++label.n); label.lines.push(l); if (l.lang && label.langs.indexOf(l.lang) < 0) label.langs.push(l.lang);
    });
  }
  function fromCsm(set, label) {
    label.goalsFor = { label: set.attributes.resourceLabel || '', part: set.attributes.resourcePartId || '' };
    kids(set, 'curriculumStandardsMetadata').forEach(function (p) { kids(p, 'setOfGUIDs').forEach(function (s) { kids(s, 'labelledGUID').forEach(function (g) {
      var t = function (n) { var k = kids(g, n)[0]; return k ? textOf(k) : ''; };
      label.goals.push({ id: 'g' + (++label.n), label: t('label'), uri: t('caseItemURI'), guid: t('GUID'), provider: p.attributes.providerId || '', region: s.attributes.region || '', version: s.attributes.version || '' });
    }); }); });
  }
  /* the label of a metadata element (of the manifest or of a resource) */
  function read(metadata, auto) {
    var label = empty(); if (!metadata) return label;
    kids(metadata).forEach(function (c) {
      if (c.ns === LOM_NS && c.name === 'lom') fromLom(c, auto, label);
      else if (c.ns === CSM_NS) fromCsm(c, label);
      else if (c.ns === QTIM_NS) { var md = QtiRp.readQtiMetadata(c); label.manual = { vendor: md.toolVendor || '', human: md.scoringMode.indexOf('human') >= 0, machine: md.scoringMode.indexOf('externalmachine') >= 0 }; }
    });
    return label;
  }
  function add(label, key, lang) { var l = { d: key, v: {}, lang: lang, id: 'l' + (++label.n) }; label.lines.push(l); return l; }
  function line(label, key, lang) { var d = LINE[key] || {}, perLang = d.kind === 'lang' || d.kind === 'langlist' || key === 'title'; return label.lines.filter(function (l) { return l.d === key && (!perLang || l.lang === lang); })[0]; }
  function isEmpty(label) { return !label.lines.some(function (l) { return Object.keys(l.v).some(function (k) { return String(l.v[k]).trim(); }); }) && !label.goals.length && !label.kept.length; }
  return { empty: empty, read: read, fromLom: fromLom, toLom: toLom, toCsm: toCsm, guidOf: guidOf, add: add, line: line, isEmpty: isEmpty, kids: kids, textOf: textOf };
})();
