/* Step 9, variant C: "Shared text like a header". A stimulus stands in the question as a shared region, the way a header stands on a
   page in Word: you see it with the question, you step into it to edit it, and a band says which questions it changes.
   The package is built with the content-packaging functions of packages/qti-model and checked with its validation layer (QtiRp). */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function xe(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
function svg(id) { return '<svg class="i" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
function byId(id) { return document.getElementById(id); }
var win = $('#win'), page = $('#page');
function sayLive(t) { var l = $('#live'); l.textContent = ''; setTimeout(function () { l.textContent = t; }, 30); }
function tell(t) { sayLive(t); $('#sb-msg').textContent = t; }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
var DONE = {}; function done(k) { DONE[k] = 1; $$('#path li').forEach(function (l) { l.classList.toggle('done', !!DONE[l.dataset.s]); }); }

/* ---------- updating in place ---------- */
function nodeKey(n) { return n.nodeType === 1 ? (n.id || '') : ''; }
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.parentNode.replaceChild(b, a); return; }
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  var i, n; for (i = a.attributes.length - 1; i >= 0; i--) { n = a.attributes[i].name; if (!b.hasAttribute(n)) a.removeAttribute(n); }
  for (i = 0; i < b.attributes.length; i++) if (a.getAttribute(b.attributes[i].name) !== b.attributes[i].value) a.setAttribute(b.attributes[i].name, b.attributes[i].value);
  var typing = a === document.activeElement && S.dirty;
  if (a.tagName === 'INPUT') { if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.hasAttribute('checked'); else if (!typing && a.value !== (b.getAttribute('value') || '')) a.value = b.getAttribute('value') || ''; return; }
  if (a.isContentEditable && typing) return;
  morphKids(a, b);
  if (a.tagName === 'SELECT') { var so = $('option[selected]', b); a.value = so ? so.value : a.options[0] ? a.options[0].value : ''; }
}
function morphKids(a, b) {
  var list = Array.prototype.slice.call(b.childNodes), need = {}; list.forEach(function (n) { var k = nodeKey(n); if (k) need[k] = 1; });
  var same = function (x, y) { return x.nodeType === y.nodeType && x.nodeName === y.nodeName && nodeKey(x) === nodeKey(y); };
  list.forEach(function (bc, i) { var ac = a.childNodes[i], k = nodeKey(bc), m = null, j;
    while (ac && !same(ac, bc) && !(nodeKey(ac) && need[nodeKey(ac)])) { a.removeChild(ac); ac = a.childNodes[i]; }
    if (ac && same(ac, bc)) m = ac; else if (k) { for (j = i + 1; j < a.childNodes.length; j++) if (same(a.childNodes[j], bc)) { m = a.childNodes[j]; break; } if (m) while (a.childNodes[i] !== m) a.appendChild(a.childNodes[i]); }
    if (m) morph(m, bc); else a.insertBefore(bc, ac || null); if (k) delete need[k]; });
  while (a.childNodes.length > list.length) a.removeChild(a.lastChild);
}
function setHtml(root, html) { var t = document.createElement(root.tagName); t.innerHTML = html; morphKids(root, t); }

/* ---------- model ---------- */
var QNS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
var M, S = { doc: { t: 'item', id: 'q1' }, edit: null, warned: false, pick: {}, anchor: null, blkSel: [], view: 'page', undo: null, dirty: false }, H = {};
function uid(p) { M.n = (M.n || 0) + 1; return p + M.n; }
function snap() { S.undo = JSON.stringify(M); }
function item(id) { return M.items.filter(function (x) { return x.id === id; })[0]; }
function stim(id) { return M.stims.filter(function (x) { return x.id === id; })[0]; }
function stimOf(ref) { return M.stims.filter(function (s) { return '../' + s.href === ref.href; })[0]; }
function users(st) { return M.items.filter(function (it) { return it.refs.some(function (r) { return r.href === '../' + st.href; }); }); }
function cur() { return S.doc.t === 'item' ? item(S.doc.id) : S.doc.t === 'stim' ? stim(S.doc.id) : null; }
function slotOf(it, rid) { return it.blocks.filter(function (b) { return b.k === 'slot' && b.rid === rid; })[0]; }
function picked() { return M.items.filter(function (it) { return S.pick[it.id]; }); }
var CALC = [['', 'none'], ['basic', 'basic'], ['standard', 'standard'], ['scientific', 'scientific'], ['graphing', 'graphing']];
var PLACES = [['', 'where the test player decides'], ['here', 'here, above what follows'], ['left', 'to the left of the question'], ['right', 'to the right of the question']];
/* ADR 0040: the two columns are twelve together; the first number is the shared text */
var WIDTHS = [['4', 'a third, the question two thirds'], ['5', 'a little narrower than the question'], ['6', 'half, the question the other half'], ['7', 'a little wider than the question'], ['8', 'two thirds, the question a third']];
function sided(it) { return it.blocks.filter(function (b) { return b.k === 'slot' && b.side !== 'here' && it.refs.some(function (r) { return r.rid === b.rid; }); }).sort(function (a, b) { var ix = function (x) { return it.refs.findIndex(function (r) { return r.rid === x.rid; }); }; return ix(a) - ix(b); }); };

/* ---------- XML ---------- */
function toolsXml(t) {
  var o = '';
  if (t.calc) o += '    <qti-calculator>\n      <qti-calculator-type>' + t.calc + '</qti-calculator-type>\n      <qti-description>' + cap(t.calc) + ' calculator</qti-description>\n    </qti-calculator>\n';
  if (t.ruler) o += '    <qti-rule>\n      <qti-description>Ruler of 30 cm</qti-description>\n      <qti-rule-system-si>\n        <qti-minimum-length>30</qti-minimum-length>\n        <qti-minor-increment unit="Centimeter">0.1</qti-minor-increment>\n        <qti-major-increment unit="Centimeter">1</qti-major-increment>\n      </qti-rule-system-si>\n    </qti-rule>\n';
  if (t.prot) o += '    <qti-protractor>\n      <qti-description>Protractor of 180 degrees</qti-description>\n      <qti-increment-us>\n        <qti-minor-increment unit="Degree">1</qti-minor-increment>\n        <qti-major-increment unit="Degree">10</qti-major-increment>\n      </qti-increment-us>\n    </qti-protractor>\n';
  if (t.sheet) o += '    <qti-digital-material mime-type="application/pdf" label="Formula sheet">\n      <qti-file-href>../docs/formula-sheet.pdf</qti-file-href>\n    </qti-digital-material>\n';
  if (t.desk.trim()) o += '    <qti-physical-material>' + xe(t.desk.trim()) + '</qti-physical-material>\n';
  return o ? '  <qti-companion-materials-info>\n' + o + '  </qti-companion-materials-info>\n' : '';
}
function blocksXml(blocks, ind) {
  return blocks.map(function (b) {
    if (b.k === 'p') return ind + '<p>' + xe(b.text) + '</p>\n';
    if (b.k === 'table') return ind + '<table>\n' + (b.caption ? ind + '  <caption>' + xe(b.caption) + '</caption>\n' : '') + ind + '  <tbody>\n' + b.rows.map(function (r, i) { return ind + '    <tr>' + r.map(function (c) { return i ? '<td>' + xe(c) + '</td>' : '<th scope="col">' + xe(c) + '</th>'; }).join('') + '</tr>\n'; }).join('') + ind + '  </tbody>\n' + ind + '</table>\n';
    if (b.k === 'q') return ind + '<qti-choice-interaction response-identifier="RESPONSE" max-choices="1">\n' + ind + '  <qti-prompt>' + xe(b.label) + '</qti-prompt>\n' + b.choices.map(function (c, i) { return ind + '  <qti-simple-choice identifier="' + 'ABCD'[i] + '">' + xe(c) + '</qti-simple-choice>\n'; }).join('') + ind + '</qti-choice-interaction>\n';
    return '';
  }).join('');
}
function itemXml(it) {
  var o = '<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="' + QNS + '" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="' + QNS + ' https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="' + it.id + '" title="' + xe(it.title) + '" adaptive="false" time-dependent="false" xml:lang="en">\n  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">\n    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>\n  </qti-response-declaration>\n  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>\n';
  it.refs.forEach(function (r) { var st = stimOf(r); o += '  <qti-assessment-stimulus-ref identifier="' + r.rid + '" href="' + xe(r.href) + '"' + (st ? ' title="' + xe(st.title) + '"' : '') + '/>\n'; });
  o += toolsXml(it.tools) + '  <qti-item-body>\n';
  /* a placed shared text is an empty div that says which one comes here. Left or right is the form of the Implementation Guide §3.7.7
     (ADR 0040): one layout row, the docking div inside its own column, the whole rest of the item body in the other column */
  var sd = sided(it), dock = function (b, ind) { return ind + '<div class="qti-shared-stimulus" data-stimulus-idref="' + b.rid + '"></div>\n'; },
    flow = function (blocks, ind) { return blocks.map(function (b) { return b.k === 'slot' ? dock(b, ind) : blocksXml([b], ind); }).join(''); };
  if (!sd.length) o += flow(it.blocks, '    ');
  else { var w = +(it.w || 6), sc = '      <div class="qti-layout-col' + w + '">\n' + sd.map(function (b) { return dock(b, '        '); }).join('') + '      </div>\n', qc = '      <div class="qti-layout-col' + (12 - w) + '">\n' + flow(it.blocks.filter(function (b) { return sd.indexOf(b) < 0; }), '        ') + '      </div>\n';
    o += '    <div class="qti-layout-row">\n' + (sd[0].side === 'left' ? sc + qc : qc + sc) + '    </div>\n'; }
  return o + '  </qti-item-body>\n  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>\n</qti-assessment-item>\n';
}
function stimXml(st) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-stimulus xmlns="' + QNS + '" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="' + QNS + ' https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="' + st.id + '" title="' + xe(st.title) + '" xml:lang="' + st.lang + '"' + (st.label ? ' label="' + xe(st.label) + '" tool-name="QTI Editor" tool-version="0.1"' : '') + '>\n' + (st.sheet ? '  <qti-stylesheet href="../' + st.sheet + '" type="text/css"/>\n' : '') + '  <qti-stimulus-body' + (st.sign ? ' data-catalog-idref="cat-' + st.id + '"' : '') + '>\n' + blocksXml(st.blocks, '    ') + '  </qti-stimulus-body>\n' + (st.sign ? '  <qti-catalog-info>\n    <qti-catalog id="cat-' + st.id + '">\n      <qti-card support="sign-language">\n        <qti-file-href mime-type="video/mp4">../' + st.sign + '</qti-file-href>\n      </qti-card>\n    </qti-catalog>\n  </qti-catalog-info>\n' : '') + '</qti-assessment-stimulus>\n';
}

/* ---------- the package and the check: built and checked by packages/qti-model ---------- */
var FILES = ['styles/reading.css', 'media/tide-ngt.mp4', 'docs/formula-sheet.pdf'], CACHE = { key: null };
function pack() {
  var key = JSON.stringify(M); if (CACHE.key === key) return CACHE; CACHE = { key: key, problems: [], manifest: '', xml: {} };
  try {
    var pkg = QtiRp.createPackage({ identifier: 'tides-package' }), docs = new Map(), enc = new TextEncoder();
    /* a file is put into the package when something uses it (a file nobody uses is an error of its own, PKG-01) */
    FILES.forEach(function (f) { if (M.stims.some(function (z) { return z.sheet === f || z.sign === f; }) || (f === 'docs/formula-sheet.pdf' && M.items.some(function (z) { return z.tools.sheet; }))) QtiRp.addFile(pkg, f, enc.encode(f)); });
    M.stims.forEach(function (s) { var x = stimXml(s); CACHE.xml[s.href] = x; QtiRp.addStimulus(pkg, QtiRp.parseStimulus(x), { path: s.href }); docs.set(s.href, QtiRp.parseXml(x)); });
    M.items.forEach(function (it) { var x = itemXml(it), p = 'items/' + it.id + '.xml'; CACHE.xml[p] = x; QtiRp.addItem(pkg, QtiRp.parseItem(x), { path: p }); docs.set(p, QtiRp.parseXml(x)); });
    /* the editor keeps the list of the package right (dependencies, shared files); a question from an opened package can lack them */
    QtiRp.finalizePackage(pkg);
    M.items.forEach(function (it) { if (!it.noDeps) return; var r = QtiRp.getResources(pkg.manifest.root).filter(function (z) { return z.href === 'items/' + it.id + '.xml'; })[0]; if (r) r.element.children = r.element.children.filter(function (c) { return !(c.kind === 'element' && c.name === 'dependency'); }); });
    CACHE.manifest = QtiRp.writeManifest(pkg.manifest).xml; CACHE.xml['imsmanifest.xml'] = CACHE.manifest;
    var entries = ['imsmanifest.xml']; pkg.files.forEach(function (v, k) { entries.push(k); });
    var res = QtiRp.validatePackage({ entries: entries, manifest: pkg.manifest, documents: docs }), seen = {};
    res.forEach(function (list, path) { list.concat(docs.get(path) ? QtiRp.checkSerializable(docs.get(path)) : []).forEach(function (p) { var text = QtiRp.formatMessage(p), k = path + p.ruleId + text; if (seen[k]) return; seen[k] = 1; CACHE.problems.push({ sev: p.severity === 'error' ? 'e' : p.severity === 'warning' ? 'w' : 'h', rule: p.ruleId, text: text, path: path, params: p.params || {} }); }); });
  } catch (e) { CACHE.problems = [{ sev: 'e', rule: 'package', text: 'The package cannot be built: ' + (e.message || e), path: '', params: {} }]; }
  return CACHE;
}
/* which question a problem is about, and whether the editor can repair it */
function problems() {
  var out = pack().problems.map(function (p) {
    var q = { sev: p.sev, rule: p.rule, text: p.text, path: p.path, doc: null, fix: null }, m = /^items\/(\w+)\.xml$/.exec(p.path), href = String(p.params.href || p.params.document || '');
    if (m) q.doc = { t: 'item', id: m[1] }; M.stims.forEach(function (s) { if (p.path === s.href) q.doc = { t: 'stim', id: s.id }; });
    if (p.path === 'imsmanifest.xml') { var hit = M.items.filter(function (it) { return (p.text.indexOf('items/' + it.id + '.xml') >= 0 || p.text.indexOf('RES-' + it.id + '"') >= 0); })[0]; if (hit) q.doc = { t: 'item', id: hit.id }; }
    var it = q.doc && q.doc.t === 'item' ? item(q.doc.id) : null, broken = it && it.refs.filter(function (r) { return !stimOf(r); })[0];
    if (broken && (p.rule === 'STIM-01' || p.rule === 'PKG-01' || p.rule === 'TEST-07')) q.fix = { kind: 'relink', id: it.id, rid: broken.rid, label: 'Choose the shared text…' };
    else if (p.rule === 'PKG-03' && it && it.noDeps) q.fix = { kind: 'deps', id: it.id, label: 'Add it to the list of the package' };
    return q;
  }), rank = { e: 0, w: 1, n: 2, h: 3 };
  return out.sort(function (a, b) { return rank[a.sev] - rank[b.sev]; });
}

/* ---------- the page ---------- */
function fS(id, v, opts, label, fn) { H[id] = fn; return '<select class="sf" id="' + id + '" aria-label="' + esc(label) + '">' + opts.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(v) === String(p[0]) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'; }
var SENT = { 'stim.place': 'Shown {place}.', 'stim.band': 'You are in the shared text {title}. It is used by {count}: {list}. What you change here changes in all of them.', 'stim.broken': 'This question points to a shared text that is not in the package: {href}. Use {choice} instead, or {remove}.', 'tools.all': 'Give all {count} questions: {calculator} {ruler} {protractor} {sheet}' };
function fill(key, parts) { return SENT[key].replace(/\{(\w+)\}/g, function (m, n) { return parts[n] == null ? '' : parts[n]; }); }
function names(list) { return list.map(function (it) { return it.title; }).join(', '); }
function blockHtml(b, editable, pre) {
  if (b.k === 'table') return '<table class="stab" id="' + pre + b.id + '">' + (b.caption ? '<caption>' + esc(b.caption) + '</caption>' : '') + '<tbody>' + b.rows.map(function (r, i) { return '<tr>' + r.map(function (c) { return i ? '<td>' + esc(c) + '</td>' : '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  return '<p class="blk' + (editable ? '' : ' ro') + '" id="' + pre + b.id + '"' + (editable ? ' contenteditable="true" data-sblk="' + pre + b.id + '"' : '') + '>' + esc(b.text) + '</p>';
}
function sharedHtml(it, ref) {
  var st = stimOf(ref), slot = slotOf(it, ref.rid), rid = ref.rid, editing = S.edit === it.id + ':' + rid;
  if (!st) return '<section class="shared broken" id="sh-' + rid + '" data-ref="' + rid + '" tabindex="0" role="group" aria-label="' + esc('Shared text that cannot be found: ' + ref.href) + '"><span class="otab" aria-hidden="true">' + svg('i-warn') + 'Shared text · not found</span><p class="sentence" id="sen-' + rid + '">' + fill('stim.broken', { href: '<code>' + esc(ref.href.replace('../', '')) + '</code>', choice: '<select class="sf" id="sh-fix-' + rid + '" aria-label="Shared text to use instead"><option value="">choose…</option>' + M.stims.map(function (s) { return '<option value="' + s.id + '">' + esc(s.title) + '</option>'; }).join('') + '</select> <button class="kbtn" type="button" id="sh-fixgo-' + rid + '">Use it</button>' + (H['sh-fixgo-' + rid] = function () { var v = byId('sh-fix-' + rid).value; if (!v) return { err: 'Choose a shared text in the list first.' }; var s = stim(v); if (it.refs.some(function (z) { return z !== ref && z.href === '../' + s.href; })) return { err: 'This question already uses ' + s.title + '.' }; ref.href = '../' + s.href; it.noDeps = false; M.repaired = true; return { say: 'Repaired: ' + it.title + ' now uses “' + s.title + '”, like ' + plural(users(s).length - 1, 'other question') + '. The package list follows.', focus: 'sh-' + rid }; }, ''), remove: '<button class="kbtn" type="button" id="sh-rm-' + rid + '" data-unref="' + rid + '">remove the link</button>' }) + '</p></section>';
  var us = users(st), n = us.length;
  return '<section class="shared' + (editing ? ' editing' : '') + '" id="sh-' + rid + '" data-ref="' + rid + '" tabindex="0" role="group" aria-roledescription="shared text" aria-label="' + esc('Shared text “' + st.title + '”, used by ' + plural(n, 'question') + ': ' + names(us) + '. Shown ' + PLACES.filter(function (p) { return p[0] === (slot ? slot.side : ''); })[0][1] + '. ' + (editing ? 'You are editing it for all of them.' : 'Enter to edit it for all of them.')) + '"><span class="otab" aria-hidden="true">' + svg('i-link') + 'Shared text · ' + esc(st.title) + ' · used by ' + plural(n, 'question') + '</span>' +
    (editing ? '<div class="band" id="band" role="note">' + fill('stim.band', { title: '<b>“' + esc(st.title) + '”</b>', count: '<b>' + plural(n, 'question') + '</b>', list: esc(names(us)) }) + ' <button class="kbtn" type="button" id="sh-close-' + rid + '" data-close="1">Close the shared text (Esc)</button></div>' : '<p class="sentence" id="sen-' + rid + '">' + fill('stim.place', { place: fS('sh-pl-' + rid, slot ? slot.side : '', PLACES, 'Where the shared text is shown in this question', function (v) { return place(it, ref, v); }) }) + ' <button class="kbtn" type="button" id="sh-ed-' + rid + '" data-edit="' + rid + '">' + (n > 1 ? 'Edit for all ' + n + ' questions' : 'Edit') + '</button><button class="kbtn" type="button" id="sh-more-' + rid + '" data-more="' + st.id + '">Use in more questions…</button><button class="kbtn quiet" type="button" id="sh-open-' + rid + '" data-open="stim:' + st.id + '">Open on its own</button><button class="kbtn quiet" type="button" id="sh-rm-' + rid + '" data-unref="' + rid + '">Remove from this question</button></p>') +
    '<div class="sbody' + (st.sheet ? ' styled' : '') + '">' + st.blocks.map(function (b) { return blockHtml(b, editing, 's-' + st.id + '-'); }).join('') + '</div></section>';
}
function place(it, ref, v) { var slot = slotOf(it, ref.rid), i; if (!v) { if (slot) it.blocks.splice(it.blocks.indexOf(slot), 1); return 'The test player decides where the shared text comes. Nothing about its place is written in the question.'; } if (!slot) { slot = { k: 'slot', id: uid('s'), rid: ref.rid, side: v }; i = it.blocks.findIndex(function (b) { return b.k === 'q'; }); it.blocks.splice(i < 0 ? 0 : i, 0, slot); } slot.side = v; if (v !== 'here') { M.sided = true; sided(it).forEach(function (b) { b.side = v; }); } return v === 'here' ? 'The shared text comes here in the question.' : 'The shared text comes ' + (v === 'left' ? 'to the left' : 'to the right') + ' of the question, the whole question beside it. Without the layout of the player it comes ' + (v === 'left' ? 'above' : 'below') + ' the question.'; }
function ownBlock(b, it, dim) {
  if (b.k === 'p') return '<p class="blk' + (S.blkSel.indexOf(b.id) >= 0 ? ' picked' : '') + (dim ? ' dim' : '') + '" id="' + b.id + '" data-blk="' + b.id + '"' + (dim ? ' aria-disabled="true"' : ' contenteditable="true"') + '>' + esc(b.text) + '</p>';
  return '<div class="obj' + (dim ? ' dim' : '') + '" id="' + b.id + '" data-blk="' + b.id + '" tabindex="0" role="group" aria-roledescription="question" aria-label="' + esc('Choice question: ' + b.label) + '"><span class="otab" aria-hidden="true">Choice</span><p class="prompt">' + esc(b.label) + '</p><ol class="clist">' + b.choices.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ol></div>';
}
function renderPage() {
  var d = S.doc, h = '';
  if (d.t === 'item') {
    var it = item(d.id), dim = !!S.edit, loose = it.refs.filter(function (r) { return !slotOf(it, r.rid); }), tl = toolWords(it.tools);
    h += '<p class="docline"><b>Question</b> · ' + esc(it.title) + ' <code>items/' + it.id + '.xml</code> · tools: ' + (tl ? esc(tl) : 'none') + '</p>';
    loose.forEach(function (r) { h += sharedHtml(it, r); });
    var sd = sided(it), refOf = function (b) { return it.refs.filter(function (z) { return z.rid === b.rid; })[0]; }, flow = function (blocks) { return blocks.map(function (b) { if (b.k !== 'slot') return ownBlock(b, it, dim); var r = refOf(b); return r ? sharedHtml(it, r) : ''; }).join(''); };
    if (!sd.length) h += flow(it.blocks);
    else { var w = +(it.w || 6), sh = '<div class="col">' + sd.map(function (b) { return sharedHtml(it, refOf(b)); }).join('') + '</div>', rest = '<div class="col">' + flow(it.blocks.filter(function (b) { return sd.indexOf(b) < 0; })) + '</div>'; h += '<div class="cols" style="grid-template-columns:' + (sd[0].side === 'left' ? w + 'fr ' + (12 - w) + 'fr' : (12 - w) + 'fr ' + w + 'fr') + '">' + (sd[0].side === 'left' ? sh + rest : rest + sh) + '</div>'; }
  } else if (d.t === 'stim') {
    var st = stim(d.id), us = users(st);
    h += '<div class="band" id="band" role="note"><b>Shared text</b> · ' + esc(st.title) + ' <code>' + st.href + '</code> · ' + (us.length ? 'used by <b>' + plural(us.length, 'question') + '</b>: ' + us.map(function (u) { return '<button class="vname" type="button" id="use-' + u.id + '" data-open="item:' + u.id + '">' + esc(u.title) + '</button>'; }).join(' ') + '. What you change here changes in all of them.' : 'not used by any question yet.') + ' <button class="kbtn" type="button" id="st-more" data-more="' + st.id + '">Use in questions…</button></div><section class="shared editing own" id="sh-own"><div class="sbody' + (st.sheet ? ' styled' : '') + '">' + st.blocks.map(function (b) { return blockHtml(b, true, 's-' + st.id + '-'); }).join('') + '</div></section><p class="muted note2">A shared text has text, pictures, tables, sound, video and formulas. No questions and no scoring: those belong to the questions that use it.</p>';
  } else h += toolsHtml();
  setHtml(page, h);
}
function toolWords(t) { return [t.calc ? 'a ' + t.calc + ' calculator' : '', t.ruler ? 'a ruler' : '', t.prot ? 'a protractor' : '', t.sheet ? 'the formula sheet' : '', t.desk.trim()].filter(Boolean).join(', '); }

/* ---------- tools over several questions: one row per question, one column per tool ---------- */
var TCOLS = [['calc', 'Calculator'], ['ruler', 'Ruler'], ['prot', 'Protractor'], ['sheet', 'Formula sheet'], ['desk', 'On the desk']];
function toolRows() { var p = picked(); return p.length > 1 ? p : M.items; }
function usual(rows, k) { var count = {}, best = null; rows.forEach(function (it) { var v = String(it.tools[k]); count[v] = (count[v] || 0) + 1; }); Object.keys(count).forEach(function (v) { if (best == null || count[v] > count[best]) best = v; }); return best; }
function toolsHtml() {
  var rows = toolRows(), diff = 0, cell = function (it, k) { var v = it.tools[k], u = usual(rows, k), off = String(v) !== u, id = 'tc-' + k + '-' + it.id; if (off) diff++; H[id] = function (nv) { it.tools[k] = k === 'calc' || k === 'desk' ? nv : !!nv; };
    return '<td class="' + (off ? 'differs' : '') + '">' + (k === 'calc' ? '<select class="sf" id="' + id + '" aria-label="Calculator of ' + esc(it.title) + '">' + CALC.map(function (c) { return '<option value="' + c[0] + '"' + (v === c[0] ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select>' : k === 'desk' ? '<input class="sf" type="text" id="' + id + '" value="' + esc(v) + '" aria-label="On the desk for ' + esc(it.title) + '" placeholder="–">' : '<input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + ' aria-label="' + esc(TCOLS.filter(function (c) { return c[0] === k; })[0][1] + ' for ' + it.title) + '">') + (off ? ' <button class="kbtn" type="button" id="ts-' + k + '-' + it.id + '" data-same="' + k + ':' + it.id + '">Make the same<span class="sr"> as the others: ' + esc(TCOLS.filter(function (c) { return c[0] === k; })[0][1] + ' of ' + it.title) + '</span></button><span class="sr"> differs from the others</span>' : '') + '</td>'; };
  var body = rows.map(function (it) { return '<tr id="tr-' + it.id + '"><th scope="row">' + esc(it.title) + '</th>' + TCOLS.map(function (c) { return cell(it, c[0]); }).join('') + '</tr>'; }).join('');
  H['ta-calc-go'] = function () { var v = byId('ta-calc').value; if (!v) return { err: 'Choose the kind of calculator in the list first.' }; var n = 0, kept = []; rows.forEach(function (it) { if (!it.tools.calc) { it.tools.calc = v; n++; } else if (it.tools.calc !== v) kept.push(it.title + ' keeps its ' + it.tools.calc + ' calculator'); }); M.gaveAll = v; return { say: plural(n, 'question') + ' now ' + (n === 1 ? 'has' : 'have') + ' a ' + v + ' calculator.' + (kept.length ? ' ' + kept.join('; ') + ': nothing is overwritten without you. Use “Make the same” on that row.' : ''), focus: 'ta-calc' }; }; var unusedOld = function (n, v, kept) { return '' + (kept.length ? ' ' + kept.join('; ') + ': nothing is overwritten without you. Use “Make the same” on that row.' : ''); };
  ['ruler', 'prot', 'sheet'].forEach(function (k) { H['ta-' + k] = function () { rows.forEach(function (it) { it.tools[k] = true; }); return 'All ' + rows.length + ' questions now have ' + { ruler: 'a ruler', prot: 'a protractor', sheet: 'the formula sheet' }[k] + '.'; }; });
  return '<p class="docline"><b>Tools for ' + (picked().length > 1 ? 'the ' + rows.length + ' selected questions' : 'all ' + rows.length + ' questions') + '</b> · every question carries its own tools in its file; this table keeps them the same.</p><p class="sentence" id="sen-all">' + fill('tools.all', { count: rows.length, calculator: '<select class="sf" id="ta-calc" aria-label="Calculator for all of them"><option value="">a calculator…</option>' + CALC.slice(1).map(function (c) { return '<option value="' + c[0] + '">a ' + c[1] + ' calculator</option>'; }).join('') + '</select> <button class="kbtn" type="button" id="ta-calc-go">Give it</button> ·', ruler: '<button class="kbtn" type="button" id="ta-ruler">a ruler</button>', protractor: '<button class="kbtn" type="button" id="ta-prot">a protractor</button>', sheet: '<button class="kbtn" type="button" id="ta-sheet">the formula sheet</button>' }) + '</p><table class="ttab" id="ttab" aria-label="Tools per question"><thead><tr><th scope="col">Question</th>' + TCOLS.map(function (c) { return '<th scope="col">' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' + body + '</tbody></table><p class="' + (diff ? 'warn-t' : 'ok-t') + '" id="tdiff">' + (diff ? svg('i-warn') + plural(diff, 'cell') + ' differ' + (diff === 1 ? 's' : '') + ' from the other questions. <button class="kbtn" type="button" id="same-all">Make them all the same</button>' : svg('i-ok') + 'All ' + rows.length + ' questions have the same tools.') + '</p><p class="muted note2">QTI has no tools for a whole test (ADR 0015): the test builder uses this same table for the questions of a test. The details of a tool (kind of ruler, own calculator file) are set per question, as in step 7.</p>';
}

/* ---------- package panel, dock, properties ---------- */
function renderPkg() {
  var f = (S.filter || '').toLowerCase(), row = function (t, id, title, sub, pickable) { if (f && title.toLowerCase().indexOf(f) < 0) return ''; var on = S.doc.t === t && S.doc.id === id; return '<li role="option" id="pk-' + t + '-' + id + '" data-pk="' + t + ':' + id + '" aria-selected="' + (pickable ? !!S.pick[id] : on) + '" class="' + (on ? 'open' : '') + '" tabindex="' + ((S.pkFocus || 'item:q1') === t + ':' + id ? 0 : -1) + '">' + (pickable ? '<span class="tick" aria-hidden="true">' + (S.pick[id] ? '☑' : '☐') + '</span>' : '<span class="tick" aria-hidden="true">' + svg('i-link') + '</span>') + '<span>' + esc(title) + '<small>' + sub + '</small></span></li>'; };
  setHtml($('#pkglist'), M.items.map(function (it) { var n = it.refs.length; return row('item', it.id, it.title, (n ? plural(n, 'shared text') : 'no shared text') + (toolWords(it.tools) ? ' · ' + esc(toolWords(it.tools)) : ''), true); }).join('') + '<li class="pkhead" role="presentation">Shared texts</li>' + M.stims.map(function (s) { return row('stim', s.id, s.title, 'used by ' + plural(users(s).length, 'question'), false); }).join(''));
  var n = picked().length; setHtml($('#pkgsel'), n ? plural(n, 'question') + ' selected' : 'Space selects a question, Shift+↓ more');
}
function renderDock() {
  var all = problems(), e = all.filter(function (p) { return p.sev === 'e'; }).length, w = all.filter(function (p) { return p.sev === 'w'; }).length, name = { e: 'Error', w: 'Warning', n: 'Note', h: 'Hint' }, where = function (p) { return p.doc ? (p.doc.t === 'item' ? item(p.doc.id).title : stim(p.doc.id).title) + ': ' : p.path ? p.path + ': ' : ''; };
  setHtml($('#problems'), all.length ? all.map(function (p, i) { return '<li><span class="sev sev-' + (p.sev === 'e' || p.sev === 'w' ? p.sev : 'ok') + '">' + svg(p.sev === 'e' ? 'i-error' : p.sev === 'w' ? 'i-warn' : 'i-ok') + name[p.sev] + '</span><span><button type="button" id="prob-' + i + '" data-prob="' + i + '">' + esc(where(p) + p.text) + '</button>' + (p.fix ? ' <button class="kbtn" type="button" id="fix-' + i + '" data-fix="' + i + '">' + esc(p.fix.label) + '</button>' : '') + '</span><span class="muted">' + p.rule + '</span></li>'; }).join('') : '<li><span class="sev sev-ok">' + svg('i-ok') + 'OK</span><span>No problems. The package was built and checked with the QTI model: every question, every shared text and the list of the package.</span><span></span></li>');
  setHtml($('#sb-probs'), (e ? svg('i-error') : w ? svg('i-warn') : svg('i-ok')) + (e + w ? e + (e === 1 ? ' error' : ' errors') + ', ' + w + (w === 1 ? ' warning' : ' warnings') : 'No problems'));
}
function fld(id, label, control, qn, help) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + control + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function row2(label, html, qn, help) { return '<div class="field top"><span>' + label + '</span><div>' + html + '</div>' + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function pI(id, v, fn, extra) { H[id] = fn; return '<input class="inp" id="' + id + '" value="' + esc(v == null ? '' : v) + '"' + (extra || '') + ' autocomplete="off">'; }
function pS(id, v, opts, fn) { H[id] = fn; return '<select class="sel" id="' + id + '">' + opts.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(v) === String(p[0]) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'; }
function renderProps() {
  var keep = {}; Object.keys(H).forEach(function (k) { if (!/^q-/.test(k)) keep[k] = H[k]; }); H = keep;
  var d = S.doc, h, it = d.t === 'item' ? item(d.id) : null, st = d.t === 'stim' ? stim(d.id) : S.edit && it ? stimOf(it.refs.filter(function (r) { return it.id + ':' + r.rid === S.edit; })[0]) : null;
  if (st) { var us = users(st);
    h = '<div class="ptitle"><b>Shared text</b><span class="muted">' + esc(st.title) + '</span><span class="qn">qti-assessment-stimulus</span></div><div class="fields">' + fld('q-ti', 'Title', pI('q-ti', st.title, function (v) { if (!v.trim()) return { err: 'A shared text needs a title.' }; st.title = v.trim(); }), 'title (required)') + fld('q-id', 'Identifier', pI('q-id', st.id, function (v) { v = v.trim(); if (!/^[A-Za-z_][\w-]*$/.test(v)) return { err: 'Start with a letter; letters, digits, _ and - only.' }; if (v !== st.id && (stim(v) || item(v))) return { err: 'This identifier is already used in the package.' }; if (S.doc.t === 'stim') S.doc.id = v; st.id = v; }, ' spellcheck="false"'), 'identifier (required)') + fld('q-la', 'Language', pS('q-la', st.lang, [['en', 'English'], ['nl', 'Dutch'], ['de', 'German'], ['fr', 'French']], function (v) { st.lang = v; }), 'xml:lang') + fld('q-lb', 'Author label', pI('q-lb', st.label, function (v) { st.label = v.trim(); }), 'label · tool-name · tool-version') + row2('File', '<code>' + st.href + '</code>, a resource of its own in the package', 'imsqti_stimulus_xmlv3p0') +
      '<div class="sub">Used by</div>' + row2('Questions', us.length ? us.map(function (u) { return '<button class="vname" type="button" id="q-u-' + u.id + '" data-open="item:' + u.id + '">' + esc(u.title) + '</button>'; }).join('<br>') : 'None yet.', 'qti-assessment-stimulus-ref in each question', 'In a test, keep these questions together in one section (step 8).') +
      '<div class="sub">Only for this text</div>' + fld('q-ss', 'Style sheet', pS('q-ss', st.sheet, [['', 'none'], ['styles/reading.css', 'styles/reading.css']], function (v) { st.sheet = v; return v ? 'The style sheet applies to this shared text only, not to the questions that use it.' : ''; }), 'qti-stylesheet', 'It does not touch the questions, and the style sheet of a question does not touch this text.') + fld('q-sg', 'Sign-language video', pS('q-sg', st.sign, [['', 'none'], ['media/tide-ngt.mp4', 'media/tide-ngt.mp4']], function (v) { st.sign = v; return v ? 'The video belongs to the shared text, so every question that uses the text has it.' : ''; }), 'qti-catalog-info › qti-card support="sign-language" (CAT-01, CAT-03)', 'All alternatives of step 7 work in a shared text the same way: its notes are stored in the shared text, not in the questions.') +
      row2('Not in a shared text', 'Questions, feedback, values that vary, instructions for the scorer and tools. They belong to the questions.', 'qti-stimulus-body (ADR 0015)') + row2('Classes, ARIA, data', '<button class="btn" type="button" id="q-attrs">Attributes of the text as a whole…</button>', 'id · class · aria-* · data-* on qti-stimulus-body (new in 3.0.1)') + '</div>';
    H['q-attrs'] = function () { return 'The general attribute list of step 2 opens here, for the body of the shared text.'; };
  } else if (it) h = '<div class="ptitle"><b>Question</b><span class="muted">' + esc(it.title) + '</span><span class="qn">qti-assessment-item</span></div><div class="fields"><div class="sub">Shared texts</div>' + (it.refs.map(function (r, i) { var s2 = stimOf(r), sl = slotOf(it, r.rid); return row2(s2 ? esc(s2.title) : 'Not found', '<code>' + esc(r.href) + '</code><br>' + (s2 ? 'shown ' + PLACES.filter(function (p) { return p[0] === (sl ? sl.side : ''); })[0][1] : '<span class="err">not in the package</span>'), 'qti-assessment-stimulus-ref identifier="' + r.rid + '" href · title' + (sl ? ' · div class="qti-shared-stimulus" data-stimulus-idref' + (sl.side === 'here' ? '' : ' · qti-layout-row · qti-layout-col' + (it.w || 6)) : ''), i ? '' : 'The place is set on the shared text in the page. A place is a hint: a player may still show it elsewhere.'); }).join('') + (sided(it).length ? '<div class="field top"><label for="pr-width">Width of the shared text</label><div>' + fS('pr-width', it.w || 6, WIDTHS, 'Width of the shared text', function (v) { it.w = +v; return 'The shared text takes ' + v + ' of twelve columns, the question ' + (12 - v) + '.'; }) + '</div><span class="qn">qti-layout-col' + (it.w || 6) + ' · qti-layout-col' + (12 - (it.w || 6)) + '</span><span class="help">A player without the layout of QTI shows the shared text ' + (sided(it)[0].side === 'left' ? 'above' : 'below') + ' the question.</span></div>' : '') || row2('None', 'Select paragraphs and choose Make shared text, or Insert shared text.', 'qti-assessment-stimulus-ref')) + '<div class="sub">Tools</div>' + row2('For this question', esc(toolWords(it.tools)) || 'None.', 'qti-companion-materials-info', 'Set per question in step 7; kept the same over questions with Tools for these questions.') + (it.noDeps ? row2('Package list', '<span class="err">This question came from another package; what it uses is not listed yet.</span>', 'dependency (PKG-03)') : row2('Package list', 'The editor lists what this question uses: ' + (it.refs.filter(stimOf).length ? plural(it.refs.filter(stimOf).length, 'shared text') : 'nothing extra') + '.', 'resource › dependency (PKG-03)')) + '</div>';
  else h = '<div class="ptitle"><b>Tools</b><span class="muted">over several questions</span><span class="qn">qti-companion-materials-info</span></div><div class="fields">' + row2('Order in the file', 'calculators, rulers, protractors, files, things on the desk', '', 'The editor writes them in this order.') + row2('Files', 'A file such as the formula sheet is added to the package once; every question that uses it depends on it.', 'qti-file-href (CAT-03)') + row2('And the student', 'Whether a student gets a calculator on screen is in their own profile; the question says which calculator.', 'PNP calculator-on-screen') + '</div>';
  setHtml($('#pb-p'), h);
}
function render() {
  H = {}; var d = S.doc, title = d.t === 'item' ? item(d.id).title : d.t === 'stim' ? stim(d.id).title : 'Tools';
  setHtml($('#doctabs'), '<span class="doctab" role="tab" id="dt-0" aria-selected="true" tabindex="0">' + esc(title) + '</span>');
  setHtml($('#ctx'), '<button class="tbtn" type="button" tabindex="-1" id="mk-shared">' + svg('i-link') + 'Make shared text</button><button class="tbtn" type="button" tabindex="-1" id="ins-shared" aria-haspopup="menu">' + svg('i-plus') + 'Insert shared text</button><button class="tbtn" type="button" tabindex="-1" id="tools-btn">' + svg('i-score') + 'Tools for these questions</button>');
  renderPkg(); renderPage(); renderProps(); renderDock(); checkPaths();
  if (S.view === 'xml') $('#altview').innerHTML = '<pre tabindex="0" role="region" aria-label="XML, read-only">' + esc(d.t === 'item' ? pack().xml['items/' + d.id + '.xml'] : d.t === 'stim' ? pack().xml[stim(d.id).href] : pack().manifest) + '</pre>';
}

/* ---------- changes ---------- */
function apply(fn, v, el) {
  snap(); var r = fn(v, el); if (r === false) { S.undo = null; return; }
  if (r && r.err) { S.undo = null; if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } tell(r.err); return; }
  S.dirty = false; render();
  if (r && r.focus && !(el && el.tagName === 'SELECT' && !r.force)) { var f = byId(r.focus); if (f) f.focus(); }
  setTimeout(function () { if (!document.activeElement || document.activeElement === document.body) { var g = $('#page [tabindex="0"], #page [contenteditable="true"]') || byId('mk-shared'); if (g) g.focus(); } }, 0);
  var msg = typeof r === 'string' ? r : (r && r.say) || ''; if (msg.trim()) tell(msg.trim());
}
function openDoc(t, id, focus) { S.doc = { t: t, id: id }; S.edit = null; S.blkSel = []; S.view = 'page'; syncView(); render(); if (focus !== false) { var f = $('#page [tabindex="0"], #page [contenteditable="true"], #page select'); if (f) f.focus(); } tell(t === 'item' ? 'Question ' + item(id).title + '.' : t === 'stim' ? 'Shared text ' + stim(id).title + ', used by ' + plural(users(stim(id)).length, 'question') + '.' : 'Tools for ' + toolRows().length + ' questions.'); }
/* the selected paragraphs of a question become a shared text; the question keeps showing it at the same place */
function makeShared() {
  var it = S.doc.t === 'item' && item(S.doc.id); if (!it) { tell('Open a question and select the paragraphs that should become a shared text.'); return; }
  var a = document.activeElement, ids = S.blkSel.length ? S.blkSel.slice() : a && a.dataset.blk ? [a.dataset.blk] : [], blocks = it.blocks.filter(function (b) { return ids.indexOf(b.id) >= 0 && b.k === 'p'; });
  if (!blocks.length) { tell('Put the cursor in the text that should be shared; Shift+↓ takes the next paragraph along.'); return; }
  var guess = blocks[0].text.split(' ').slice(0, 3).join(' ');
  dialog('Make shared text', '<p style="margin:0">' + plural(blocks.length, 'paragraph') + ' of this question become a text of their own, which other questions can use too. The question keeps showing it at the same place.</p><div class="field"><label for="ms-t">Title</label><input class="inp" id="ms-t" value="' + esc(guess) + '" aria-describedby="ms-h"><span class="help" id="ms-h">For you, in the package; students do not see it.</span></div>', 'Make it', function () {
    var title = byId('ms-t').value.trim(); if (!title) { byId('ms-t').setAttribute('aria-invalid', 'true'); sayLive('Give it a title.'); return false; }
    apply(function () { var id = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'text', n = 2, base = id; while (stim(id) || item(id)) id = base + '-' + n++; var st = { id: id, title: title, href: 'stimuli/' + id + '.xml', lang: 'en', label: '', sheet: '', sign: '', blocks: blocks.map(function (b) { return { k: 'p', id: b.id, text: b.text }; }) }, at = it.blocks.indexOf(blocks[0]); M.stims.push(st); it.blocks = it.blocks.filter(function (b) { return blocks.indexOf(b) < 0; }); it.refs.push({ rid: id, href: '../' + st.href }); it.blocks.splice(at, 0, { k: 'slot', id: uid('s'), rid: id, side: 'here' }); S.blkSel = []; M.made = id;
      return { say: '“' + title + '” is now a shared text in the package, and this question shows it where the paragraphs stood. Use it in more questions with the button on it.', focus: 'sh-' + id }; });
  });
}
function moreDialog(sid) {
  var st = stim(sid), us = users(st), free = M.items.filter(function (it) { return us.indexOf(it) < 0; }); if (!free.length) { tell('Every question in the package already uses ' + st.title + '.'); return; }
  dialog('Use “' + esc(st.title) + '” in more questions', '<p style="margin:0">Now used by ' + (us.length ? esc(names(us)) : 'no question') + '. Tick the questions that should show it too. Where it comes is first left to the test player; set a place per question afterwards.</p><div class="picklist" id="mq-list" role="group" aria-label="Questions of the package">' + free.map(function (it) { return '<label class="chkl"><input type="checkbox" value="' + it.id + '"' + (S.pick[it.id] ? ' checked' : '') + '>' + esc(it.title) + (it.refs.length ? ' <span class="muted">· already has ' + plural(it.refs.length, 'shared text') + '</span>' : '') + '</label>'; }).join('') + '</div>', 'Use it there', function () {
    var ids = $$('#mq-list input:checked').map(function (c) { return c.value; }); if (!ids.length) { sayLive('Tick at least one question.'); return false; }
    apply(function () { ids.forEach(function (id) { item(id).refs.push({ rid: st.id, href: '../' + st.href }); }); return { say: '“' + st.title + '” is now used by ' + plural(users(st).length, 'question') + ': ' + names(users(st)) + '.', focus: byId('sh-more-' + st.id) ? 'sh-more-' + st.id : 'st-more' }; });
  });
}
function insertMenu(anchor) {
  var it = S.doc.t === 'item' && item(S.doc.id); if (!it) { tell('Open a question first.'); return; } var a = S.lastBlk, list = M.stims.filter(function (s) { return !it.refs.some(function (r) { return r.href === '../' + s.href; }); });
  if (!list.length) { tell('This question already uses every shared text of the package. Make a new one from paragraphs with Make shared text.'); return; }
  menu(anchor, list.map(function (s) { return { label: esc(s.title) + ' <span class="muted">· used by ' + plural(users(s).length, 'question') + '</span>', fn: function () { apply(function () { it.refs.push({ rid: s.id, href: '../' + s.href }); var i = it.blocks.findIndex(function (b) { return b.id === a; }); it.blocks.splice(i < 0 ? it.blocks.findIndex(function (b) { return b.k === 'q'; }) : i + 1, 0, { k: 'slot', id: uid('s'), rid: s.id, side: 'here' }); return { say: '“' + s.title + '” is added to this question, here. The question now has ' + plural(it.refs.length, 'shared text') + '.', focus: 'sh-' + s.id }; }); } }; }), 'Shared text to insert');
}

/* ---------- menu, dialog ---------- */
function closeMenu() { var m = byId('menu'); if (m) m.remove(); document.removeEventListener('pointerdown', menuOut, true); }
function menuOut(e) { var m = byId('menu'); if (m && !m.contains(e.target)) closeMenu(); }
function menu(anchor, list, label) {
  closeMenu(); var ul = document.createElement('ul'); ul.className = 'rowmenu'; ul.id = 'menu'; ul.setAttribute('role', 'menu'); ul.setAttribute('aria-label', label);
  ul.innerHTML = list.map(function (it, i) { return '<li role="menuitem" tabindex="-1" data-i="' + i + '"><span>' + it.label + '</span><span class="sc"></span></li>'; }).join('');
  win.appendChild(ul); var r = anchor.getBoundingClientRect(), wr = win.getBoundingClientRect(); ul.style.left = Math.max(4, Math.min(r.left - wr.left, wr.width - ul.offsetWidth - 4)) + 'px'; ul.style.top = Math.max(4, Math.min(r.bottom - wr.top + 2, wr.height - ul.offsetHeight - 4)) + 'px';
  var its = $$('[data-i]', ul), run = function (li) { closeMenu(); if (document.contains(anchor)) anchor.focus(); list[+li.dataset.i].fn(); };
  ul.addEventListener('click', function (e) { var li = e.target.closest('[data-i]'); if (li) run(li); });
  ul.addEventListener('keydown', function (e) { var i = its.indexOf(document.activeElement), k = e.key; e.stopPropagation(); if (k === 'ArrowDown') { e.preventDefault(); its[(i + 1) % its.length].focus(); } else if (k === 'ArrowUp') { e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); } else if (k === 'Enter' || k === ' ') { e.preventDefault(); run(its[i]); } else if (k === 'Escape' || k === 'Tab') { e.preventDefault(); closeMenu(); if (document.contains(anchor)) anchor.focus(); } });
  its[0].focus(); setTimeout(function () { document.addEventListener('pointerdown', menuOut, true); }, 0);
}
var scrim = $('#scrim');
function dialog(title, body, okLabel, onOk) {
  var back = document.activeElement; scrim.innerHTML = '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">' + title + '</div><div class="db">' + body + '</div><div class="df"><button class="btn primary" type="button" id="dlg-ok">' + okLabel + '</button><button class="btn" type="button" id="dlg-cancel">Cancel</button></div></div>'; scrim.hidden = false;
  function close(ok) { if (ok && onOk() === false) return; scrim.hidden = true; scrim.innerHTML = ''; if (!ok && back && document.contains(back)) back.focus(); }
  $('#dlg-ok').onclick = function () { close(true); }; $('#dlg-cancel').onclick = function () { close(false); };
  scrim.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(false); } if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); close(true); } if (e.key === 'Tab') { var f = $$('select, input, button', scrim), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } };
  var first = $('input, select', scrim) || $('#dlg-ok'); first.focus(); if (first.select && first.type === 'text') first.select();
}

/* ---------- events ---------- */
document.addEventListener('focusin', function () { S.dirty = false; });
document.addEventListener('input', function (e) { var t = e.target; if (!t.closest('#win') || t.closest('#scrim')) return; S.dirty = true;
  if (t.id === 'pkg-filter') { S.filter = t.value; renderPkg(); return; }
  if (t.dataset.sblk) { var p = /^s-(.+)-([^-]+)$/.exec(t.dataset.sblk), st = stim(p[1]), b = st.blocks.filter(function (z) { return z.id === p[2]; })[0]; if (!S.undoStim) { snap(); S.undoStim = 1; } b.text = t.textContent; M.editedShared = users(st).length; if (!S.warned) { S.warned = true; tell('You are changing “' + st.title + '” for ' + plural(users(st).length, 'question') + ': ' + names(users(st)) + '.'); } renderPkg(); renderDock(); checkPaths(); return; }
  if (t.dataset.blk && t.isContentEditable) { item(S.doc.id).blocks.filter(function (z) { return z.id === t.dataset.blk; })[0].text = t.textContent; } });
win.addEventListener('change', function (e) { var t = e.target; if (t.closest('#scrim')) return; if (H[t.id]) apply(H[t.id], t.type === 'checkbox' ? t.checked : t.value, t); });
function enterShared(it, rid) { S.edit = it.id + ':' + rid; S.warned = false; S.undoStim = 0; S.blkSel = []; render(); var f = $('#sh-' + rid + ' [contenteditable="true"]') || byId('sh-close-' + rid); f.focus(); var st = stimOf(it.refs.filter(function (r) { return r.rid === rid; })[0]), us = users(st); tell('You are in the shared text “' + st.title + '”. It is used by ' + plural(us.length, 'question') + ': ' + names(us) + '. What you change here changes in all of them. Esc closes it.'); M.entered = us.length; checkPaths(); }
function leaveShared() { var rid = S.edit.split(':')[1]; S.edit = null; render(); byId('sh-' + rid).focus(); tell('Back in the question.'); }
win.addEventListener('click', function (e) {
  var b = e.target.closest('button, [data-pk]'); if (!b || b.closest('#scrim')) return; var d = b.dataset, it = S.doc.t === 'item' ? item(S.doc.id) : null;
  if (d.pk) { var p = d.pk.split(':'); S.pkFocus = d.pk; openDoc(p[0], p[1], false); byId('pk-' + p[0] + '-' + p[1]).focus(); }
  else if (b.id === 'mk-shared') makeShared(); else if (b.id === 'ins-shared') insertMenu(b); else if (b.id === 'tools-btn') openDoc('tools', '');
  else if (d.edit) enterShared(it, d.edit); else if (d.close) leaveShared(); else if (d.more) moreDialog(d.more);
  else if (d.open) { var o = d.open.split(':'); openDoc(o[0], o[1]); }
  else if (d.unref) apply(function () { var r = it.refs.filter(function (z) { return z.rid === d.unref; })[0], st = stimOf(r), sl = slotOf(it, d.unref); it.refs.splice(it.refs.indexOf(r), 1); if (sl) it.blocks.splice(it.blocks.indexOf(sl), 1); return { say: (st ? '“' + st.title + '” is no longer used by this question; it stays in the package' + (users(st).length ? ' for ' + plural(users(st).length, 'other question') : ', unused') + '.' : 'The link is removed.') + ' Ctrl+Z puts it back.', focus: (it.blocks[0] || {}).id }; });
  else if (d.same) apply(function () { var p2 = d.same.split(':'), rows = toolRows(), u = usual(rows, p2[0]), x = item(p2[1]), was = x.tools[p2[0]]; x.tools[p2[0]] = p2[0] === 'calc' || p2[0] === 'desk' ? u : u === 'true'; M.levelled = true; return { say: x.title + ' now has ' + (p2[0] === 'calc' ? (u ? 'a ' + u + ' calculator' : 'no calculator') + (was ? ' instead of a ' + was + ' one' : '') : 'the same as the others') + '.', focus: 'tc-' + p2[0] + '-' + p2[1] }; });
  else if (b.id === 'same-all') apply(function () { var rows = toolRows(); TCOLS.forEach(function (c) { var u = usual(rows, c[0]); rows.forEach(function (x) { x.tools[c[0]] = c[0] === 'calc' || c[0] === 'desk' ? u : u === 'true'; }); }); M.levelled = true; return { say: 'All ' + rows.length + ' questions now have the same tools.', focus: 'ta-calc' }; });
  else if (d.fix) { var pr = problems()[+d.fix]; if (pr.fix.kind === 'deps') apply(function () { item(pr.fix.id).noDeps = false; return { say: 'Added: the package now lists what ' + item(pr.fix.id).title + ' uses.', focus: 'sb-probs' }; }); else { openDoc('item', pr.fix.id); byId('sh-fix-' + pr.fix.rid).focus(); tell('Choose the shared text that ' + item(pr.fix.id).title + ' should use.'); } }
  else if (d.prob) { var q = problems()[+d.prob]; if (q.doc) { openDoc(q.doc.t, q.doc.id); var br = $('#page .shared.broken select'); if (br) br.focus(); } sayLive(q.text); }
  else if (d.view) setView(d.view);
  else if (b.id === 'sb-probs') { var f1 = $('#problems button'); if (f1) f1.focus(); }
  else if (H[b.id]) apply(H[b.id], null, b);
});
page.addEventListener('focusin', function (e) { var bl = e.target.closest('[data-blk]'); if (bl) S.lastBlk = bl.dataset.blk; });
page.addEventListener('keydown', function (e) {
  var t = e.target, k = e.key, it = S.doc.t === 'item' ? item(S.doc.id) : null, sh = t.closest('.shared');
  if (k === 'Escape' && S.edit) { e.preventDefault(); leaveShared(); return; }
  if (sh && t === sh && it) { if (k === 'Enter') { e.preventDefault(); if (sh.classList.contains('broken')) $('select', sh).focus(); else enterShared(it, sh.dataset.ref); } if (k === 'Delete') { e.preventDefault(); byId('sh-rm-' + sh.dataset.ref).click(); } return; }
  if (t.classList.contains('sf') && k === 'Escape' && sh) { e.preventDefault(); sh.focus(); return; }
  /* Shift+arrow takes whole paragraphs along, for "Make shared text" */
  if (it && t.dataset.blk && t.isContentEditable && e.shiftKey && (k === 'ArrowDown' || k === 'ArrowUp')) { var ps = it.blocks.filter(function (b) { return b.k === 'p'; }), i = ps.findIndex(function (b) { return b.id === t.dataset.blk; }), sel = S.blkSel.length ? S.blkSel.slice() : [t.dataset.blk], edge = k === 'ArrowDown' ? ps[ps.findIndex(function (b) { return b.id === sel[sel.length - 1]; }) + 1] : ps[ps.findIndex(function (b) { return b.id === sel[0]; }) - 1]; e.preventDefault(); if (edge) { if (k === 'ArrowDown') sel.push(edge.id); else sel.unshift(edge.id); } S.blkSel = sel; renderPage(); tell(plural(sel.length, 'paragraph') + ' selected.'); return; }
  if (t.dataset.blk && S.blkSel.length && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && k.length === 1) { S.blkSel = []; renderPage(); }
});
/* the package panel: a list where Space ticks and Shift+arrow ticks a run */
$('#pkglist').addEventListener('keydown', function (e) {
  var li = e.target.closest('[data-pk]'), k = e.key; if (!li) return; var all = $$('#pkglist [data-pk]'), i = all.indexOf(li), p = li.dataset.pk.split(':'), go = function (j) { if (!all[j]) return; e.preventDefault(); var q = all[j].dataset.pk.split(':'); if (e.shiftKey && p[0] === 'item' && q[0] === 'item') { S.pick[p[1]] = true; S.pick[q[1]] = true; } S.pkFocus = all[j].dataset.pk; renderPkg(); byId('pk-' + q[0] + '-' + q[1]).focus(); if (e.shiftKey) tell(plural(picked().length, 'question') + ' selected.'); };
  if (k === 'ArrowDown') go(i + 1); else if (k === 'ArrowUp') go(i - 1);
  else if (k === ' ' && p[0] === 'item') { e.preventDefault(); S.pick[p[1]] = !S.pick[p[1]]; renderPkg(); tell(item(p[1]).title + (S.pick[p[1]] ? ' selected. ' : ' no longer selected. ') + plural(picked().length, 'question') + ' selected.'); }
  else if (k === 'Enter') { e.preventDefault(); openDoc(p[0], p[1]); }
});
$('.props').addEventListener('keydown', function (e) { var t = e.target; if (e.key === 'Enter' && t.tagName === 'INPUT' && t.type !== 'checkbox' && H[t.id]) { e.preventDefault(); apply(H[t.id], t.value, t); } });
page.addEventListener('keydown', function (e) { var t = e.target; if (e.key === 'Enter' && t.tagName === 'INPUT' && t.type === 'text' && H[t.id]) { e.preventDefault(); apply(H[t.id], t.value, t); } });
document.addEventListener('keydown', function (e) {
  var k = e.key, mod = (e.ctrlKey || e.metaKey) && e.altKey;
  if (mod && /^[hH]$/.test(k)) { e.preventDefault(); makeShared(); }
  if (mod && /^[iI]$/.test(k)) { e.preventDefault(); insertMenu(byId('ins-shared')); }
  if (mod && /^[tT]$/.test(k)) { e.preventDefault(); openDoc('tools', ''); }
  if (k === 'F8') { var all = problems().filter(function (p) { return p.sev === 'e' || p.sev === 'w'; }); if (!all.length) { tell('No problems.'); return; } e.preventDefault(); S.pi = ((S.pi == null ? -1 : S.pi) + (e.shiftKey ? -1 : 1) + all.length) % all.length; var q = all[S.pi]; if (q.doc) { openDoc(q.doc.t, q.doc.id); var br = $('#page .shared.broken select'); if (br) br.focus(); } tell((q.sev === 'e' ? 'Error ' : 'Warning ') + (S.pi + 1) + ' of ' + all.length + ': ' + q.text + (q.fix ? ' ' + q.fix.label.replace('…', '') + ' here.' : '')); }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (k === 'z' || k === 'Z') && S.undo) { if (e.target.isContentEditable && S.dirty && !e.target.dataset.sblk) return; e.preventDefault(); M = JSON.parse(S.undo); S.undo = null; S.undoStim = 0; S.dirty = false; S.edit = null; if (!cur() && S.doc.t !== 'tools') S.doc = { t: 'item', id: M.items[0].id }; render(); var f = $('#page [tabindex="0"], #page [contenteditable="true"], #page select'); if (f) f.focus(); tell('Undone.'); }
});
function syncView() { $$('.views button').forEach(function (y) { y.setAttribute('aria-pressed', String(y.dataset.view === S.view)); }); $('#pagewrap').hidden = S.view !== 'page'; $('#altview').hidden = S.view !== 'xml'; }
function setView(v) { S.view = v; syncView(); render(); if (v === 'xml') $('#altview pre').focus(); else { var f = $('#page [tabindex="0"], #page [contenteditable="true"], #page select'); if (f) f.focus(); } tell(v === 'xml' ? (S.doc.t === 'tools' ? 'The list of the package (imsmanifest.xml), as the QTI model writes it.' : 'The XML of this file, read-only.') : 'The page.'); }
$('#showqn').addEventListener('click', function () { var on = win.classList.toggle('show-qn'); this.setAttribute('aria-pressed', String(on)); tell(on ? 'QTI names are shown under each field.' : 'QTI names hidden.'); });
(function () { [$('#toolbar'), $('.menubar')].forEach(function (bar) { bar.addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; var b = $$('button', bar), i = b.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); b[(i + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length].focus(); }); }); $('.menubar').addEventListener('click', function () { tell('The menus are part of the shell (step 1) and are not built in this prototype.'); }); })();

function checkPaths() {
  var made = M.made && stim(M.made);
  if (made && users(made).length >= 4) done('p1'); if (M.sided) done('p2'); if (M.editedShared >= 4) done('p3');
  if (M.items.some(function (it) { return it.refs.filter(stimOf).length >= 2; })) done('p4');
  if (M.items.slice(0, 5).every(function (it) { return it.tools.calc === 'scientific'; }) && M.levelled) done('p5');
  if (M.repaired) done('p6');
}
function demo() {
  var q = function (id, title, label, choices, pre) { return { id: id, title: title, refs: [], noDeps: false, tools: { calc: '', ruler: false, prot: false, sheet: false, desk: '' }, blocks: (pre || []).concat([{ k: 'q', id: id + 'q', label: label, choices: choices }]) }; };
  M = { n: 0, stims: [{ id: 'tide-table', title: 'Tide table', href: 'stimuli/tide-table.xml', lang: 'en', label: '', sheet: '', sign: '', blocks: [{ k: 'table', id: 't1', caption: 'High and low water at the harbour, 4 May', rows: [['Time', 'Water', 'Height'], ['04:10', 'high', '2.1 m'], ['10:25', 'low', '0.3 m'], ['16:35', 'high', '2.3 m'], ['22:50', 'low', '0.2 m']] }] }],
    items: [q('q1', 'Tide 1: the cause', 'What is the main cause of the tide?', ['The pull of the moon', 'The wind', 'The rain'], [{ k: 'p', id: 'b1', text: 'Twice a day the sea rises and falls. This is called the tide.' }, { k: 'p', id: 'b2', text: 'The pull of the moon is the main cause. At full moon and at new moon the difference is largest: spring tide.' }, { k: 'p', id: 'b3', text: 'Read the text and answer the question.' }]), q('q2', 'Tide 2: how often', 'How often is it high water in one day?', ['Twice', 'Once', 'Four times']), q('q3', 'Tide 3: spring tide', 'When is it spring tide?', ['At full moon and at new moon', 'Every Monday', 'In spring only']), q('q4', 'Tide 4: the word', 'What is the tide?', ['The rising and falling of the sea', 'A kind of wave', 'A sea wind']), q('q5', 'Tide 5: the difference', 'How much higher is the water at 16:35 than at 10:25?', ['2.0 m', '2.3 m', '0.3 m']), q('q6', 'Tide 6: from the old package', 'Which moon gives the lowest low water?', ['Full moon and new moon', 'Half moon', 'No moon'])] };
  M.items[4].tools.calc = 'graphing'; M.items[5].refs.push({ rid: 'old-text', href: '../stimuli/tides-old.xml' });
}
demo(); syncView(); render(); byId('b1').focus();
window.__qe = { M: function () { return M; }, S: S, xml: function (p) { return pack().xml[p]; }, problems: problems, model: function () { return pack().problems; }, manifest: function () { return pack().manifest; }, sentences: SENT };
