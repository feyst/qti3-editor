/* Step 7, variant C: "The margin". Alternative content is a note in the margin, next to what it belongs to, like a comment in Word.
   The bar "Read as" turns the page into what one student gets. The check is the validation layer of packages/qti-model (QtiRp.validate,
   QtiRp.checkSerializable) on the XML this editor writes; "Read as" reads the parsed tree of that same XML (QtiRp.parseXml). */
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
  if (a.tagName === 'TEXTAREA') { if (!typing && a.value !== b.textContent) a.value = b.textContent; return; }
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

/* ---------- what exists ---------- */
var PKG = ['speed.xml', 'media/p1-ngt.mp4', 'media/p1-asl.mp4', 'media/speed-audio.mp3', 'images/ribbon.png', 'images/ribbon-contrast.png', 'docs/formula-sheet.pdf', 'docs/tactile-chart.pdf'];
var MIME = { mp4: 'video/mp4', mp3: 'audio/mpeg', png: 'image/png', pdf: 'application/pdf' };
/* the fifteen supports of the catalog: QTI name, plain name, what a note of that kind holds */
var SUP = [['sign-language', 'a sign-language video', 'file', 'mp4'], ['glossary-on-screen', 'a definition (glossary)', 'text'], ['keyword-translation', 'a translation of the word', 'entries'], ['simplified-language-portions', 'the same in simpler words', 'text'], ['audio-description', 'an audio description', 'file', 'mp3'], ['long-description', 'a long description', 'text'], ['transcript', 'a transcript', 'text'], ['additional-directions', 'extra directions', 'text'], ['keyboard-directions', 'directions for the keyboard', 'text'], ['linguistic-guidance', 'help with the language', 'text'], ['spoken', 'other words to read aloud', 'text'], ['braille', 'text for braille', 'text'], ['high-contrast', 'a high-contrast picture', 'file', 'png'], ['simplified-graphics', 'a simpler picture', 'file', 'png'], ['tactile', 'a tactile version', 'file', 'pdf']];
function sup(id) { return SUP.filter(function (s) { return s[0] === id; })[0] || [id, 'the support “' + id.replace(/^ext:/, '') + '”', 'text']; }
var LANGS = [['', 'the language of the item'], ['en', 'English'], ['nl', 'Dutch'], ['de', 'German'], ['fr', 'French'], ['es', 'Spanish'], ['tr', 'Turkish'], ['ar', 'Arabic']];
var TTS = [['', 'read aloud as usual'], ['computer-read-aloud', 'not read by the read-aloud voice'], ['screen-reader', 'not read by a screen reader'], ['all', 'not read aloud at all']];
var SAY = [['sub', 'as these words'], ['characters', 'letter by letter'], ['cardinal', 'as a number'], ['ordinal', 'as a position (1st, 2nd)'], ['date', 'as a date'], ['time', 'as a time'], ['telephone', 'as a phone number'], ['prosody', 'at another speed'], ['phoneme', 'in these sounds (IPA)'], ['', 'as written']];
var BREAKS = [['', 'no pause'], ['weak', 'a short pause'], ['medium', 'a pause'], ['strong', 'a long pause'], ['x-strong', 'a very long pause']];
var TOOLS = { calculator: 'calculator', rule: 'ruler', protractor: 'protractor', digital: 'file', physical: 'thing on the desk' };

/* ---------- model ---------- */
var M, S = { sel: null, pop: null, view: 'page', undo: null, dirty: false, dock: 'check', as: {} }, H = {};
function uid(p) { M.n = (M.n || 0) + 1; return p + M.n; }
function snap() { S.undo = JSON.stringify(M); }
function blk(id) { return M.blocks.filter(function (b) { return b.id === id; })[0]; }
function cat(id) { return M.cats.filter(function (c) { return c.id === id; })[0]; }
function a11y0() { return { cat: '', suppress: '', lang: '', ssml: {}, emph: false, vhidden: false, aria: { label: '', describedby: '', live: '', hidden: false }, role: '', crole: '', xid: '' }; }
/* the thing that is selected: a block, a mark in the text, a note (card), a tool */
function target(sel) { sel = sel || S.sel || ''; var p = sel.split(':'); if (p[0] === 'm') return M.marks[p[1]]; if (p[0] === 'b') return blk(p[1]); return null; }
function markBlock(mid) { return M.blocks.filter(function (b) { return b.html && b.html.indexOf('data-m="' + mid + '"') >= 0; })[0]; }
function markText(mid) { var b = markBlock(mid), m = b && new RegExp('<span data-m="' + mid + '">([^<]*)</span>').exec(b.html); return m ? m[1] : ''; }
function nameOf(sel) { var p = sel.split(':'); if (p[0] === 'm') return '“' + markText(p[1]) + '”'; var b = blk(p[1]); return b.k === 'img' ? 'the picture' : b.k === 'math' ? 'the formula' : 'paragraph ' + (M.blocks.filter(function (x) { return x.k === 'p'; }).indexOf(b) + 1); }
function anchorsOf(cid) { var out = []; M.blocks.forEach(function (b) { if (b.cat === cid) out.push('b:' + b.id); }); Object.keys(M.marks).forEach(function (k) { if (M.marks[k].cat === cid && markBlock(k)) out.push('m:' + k); }); return out; }
function liveCats() { return M.cats.filter(function (c) { return c.cards.length && anchorsOf(c.id).length; }); }

/* ---------- XML ---------- */
function ssmlJson(s) {
  var o = {}; if (s.kind === 'sub' && s.alias) o.sub = { alias: s.alias }; else if (s.kind === 'prosody') o.prosody = { rate: s.rate || 'slow' }; else if (s.kind === 'phoneme' && s.ph) o.phoneme = { ph: s.ph, alphabet: s.alphabet || 'ipa' }; else if (s.kind && s.kind !== 'sub' && s.kind !== 'phoneme') o['say-as'] = { 'interpret-as': s.kind };
  if (s.brk) o['break'] = { strength: s.brk }; return Object.keys(o).length ? JSON.stringify(o) : '';
}
function attrs(o, extra) {
  var a = '', cls = (o.emph ? ['qti-keyword-emphasis'] : []).concat(o.vhidden ? ['qti-visually-hidden'] : []), j = ssmlJson(o.ssml || {});
  if (o.xid) a += ' id="' + xe(o.xid) + '"'; if (cls.length) a += ' class="' + cls.join(' ') + '"'; if (o.lang) a += ' lang="' + o.lang + '"'; if (o.role) a += ' role="' + o.role + '"';
  if (o.aria.label) a += ' aria-label="' + xe(o.aria.label) + '"'; if (o.aria.describedby) a += ' aria-describedby="' + xe(o.aria.describedby) + '"'; if (o.aria.live) a += ' aria-live="' + o.aria.live + '"'; if (o.aria.hidden) a += ' aria-hidden="true"';
  if (o.cat && cat(o.cat) && cat(o.cat).cards.length) a += ' data-catalog-idref="' + o.cat + '"'; if (o.suppress) a += ' data-qti-suppress-tts="' + o.suppress + '"'; if (j) a += ' data-ssml="' + xe(j) + '"'; if (o.crole) a += ' data-qti-a11y-content-role="' + o.crole + '"';
  return a + (extra || '');
}
function inlineXml(html) { return html.replace(/<br>/g, '').replace(/&nbsp;/g, ' ').replace(/<span data-m="(\w+)">/g, function (m, id) { return '\u0001' + id + '\u0002'; }).replace(/<\/span>/g, '\u0003').replace(/<[^>]+>/g, '').replace(/\u0001(\w+)\u0002/g, function (m, id) { return M.marks[id] ? '<span' + attrs(M.marks[id]) + '>' : '<span>'; }).replace(/\u0003/g, '</span>'); }
function toolXml(t, I) {
  var d = '\n' + I + '  <qti-description>' + xe(t.desc) + '</qti-description>', inc = function (tag, v, unit) { return v === '' || v == null ? '' : '\n' + I + '    <' + tag + ' unit="' + unit + '">' + xe(v) + '</' + tag + '>'; }, file = function () { return '\n' + I + '  <qti-file-href>' + xe(t.file) + '</qti-file-href>' + (t.icon ? '\n' + I + '  <qti-resource-icon>' + xe(t.icon) + '</qti-resource-icon>' : ''); }, fa = ' mime-type="' + xe(t.mime || 'application/pdf') + '" label="' + xe(t.label || '') + '"';
  if (t.kind === 'calculator') return I + '<qti-calculator>\n' + I + '  <qti-calculator-type>' + t.type + '</qti-calculator-type>' + d + (t.file ? '\n' + I + '  <qti-calculator-info' + fa + '>' + file().replace(/\n/g, '\n  ') + '\n' + I + '  </qti-calculator-info>' : '') + '\n' + I + '</qti-calculator>';
  if (t.kind === 'rule') return I + '<qti-rule>' + d + '\n' + I + '  <qti-rule-system-' + t.sys + '>' + (t.min === '' || t.min == null ? '' : '\n' + I + '    <qti-minimum-length>' + xe(t.min) + '</qti-minimum-length>') + inc('qti-minor-increment', t.minor, t.unit) + inc('qti-major-increment', t.major, t.unit) + '\n' + I + '  </qti-rule-system-' + t.sys + '>\n' + I + '</qti-rule>';
  if (t.kind === 'protractor') return I + '<qti-protractor>' + d + '\n' + I + '  <qti-increment-' + t.sys + '>' + inc('qti-minor-increment', t.minor, t.unit) + inc('qti-major-increment', t.major, t.unit) + '\n' + I + '  </qti-increment-' + t.sys + '>\n' + I + '</qti-protractor>';
  if (t.kind === 'digital') return I + '<qti-digital-material' + fa + '>' + file() + '\n' + I + '</qti-digital-material>';
  return I + '<qti-physical-material>' + xe(t.text) + '</qti-physical-material>';
}
function xmlItem() {
  var I = '    ', o = '<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="speed" title="' + xe(M.title) + '" adaptive="false" time-dependent="false" xml:lang="' + M.lang + '">\n', order = ['calculator', 'rule', 'protractor', 'digital', 'physical'];
  var tools = M.tools.slice().sort(function (a, b) { return order.indexOf(a.kind) - order.indexOf(b.kind); });
  if (tools.length) o += '  <qti-companion-materials-info>\n' + tools.map(function (t) { return toolXml(t, I); }).join('\n') + '\n  </qti-companion-materials-info>\n';
  o += '  <qti-item-body>\n' + M.blocks.map(function (b) {
    if (b.k === 'p') return I + '<p' + attrs(b) + '>' + inlineXml(b.html) + '</p>';
    if (b.k === 'img') return I + '<p><img src="' + xe(b.src) + '" alt="' + xe(b.decor ? '' : b.alt) + '" width="' + b.w + '" height="' + b.h + '"' + (b.longdesc ? ' longdesc="' + xe(b.longdesc) + '"' : '') + (!b.decor && !b.alt ? ' data-qte-needs-description="true"' : '') + attrs(b, b.decor && !b.role ? ' role="presentation"' : '') + '/></p>';
    return I + '<div' + attrs(b) + '><math xmlns="http://www.w3.org/1998/Math/MathML"><mi>v</mi><mo>=</mo><mfrac><mi>s</mi><mi>t</mi></mfrac></math></div>';
  }).join('\n') + '\n  </qti-item-body>\n';
  var cats = liveCats(); if (cats.length) o += '  <qti-catalog-info>\n' + cats.map(function (c) { return I + '<qti-catalog id="' + c.id + '">\n' + c.cards.map(function (k) { var html = function (t, ind) { return t ? ind + '<qti-html-content>' + xe(t) + '</qti-html-content>\n' : ''; }, file = function (ind) { return k.file ? ind + '<qti-file-href mime-type="' + xe(k.mime || MIME[k.file.split('.').pop()] || 'application/octet-stream') + '">' + xe(k.file) + '</qti-file-href>\n' : ''; }, data = (k.data || '').split(/\n/).map(function (l) { var m = /^\s*(data-[a-z][\w.-]*)\s*=\s*(.*)$/.exec(l); return m ? ' ' + m[1] + '="' + xe(m[2]) + '"' : ''; }).join('');
      return I + '  <qti-card support="' + xe(k.support) + '"' + (k.lang ? ' xml:lang="' + k.lang + '"' : '') + '>\n' + (sup(k.support)[2] === 'entries' ? k.entries.map(function (e) { return I + '    <qti-card-entry' + (e.lang ? ' xml:lang="' + e.lang + '"' : '') + (e.def ? ' default="true"' : '') + data + '>\n' + html(e.text || ' ', I + '      ') + I + '    </qti-card-entry>\n'; }).join('') : html(k.text, I + '    ') + file(I + '    ')) + I + '  </qti-card>'; }).join('\n') + '\n' + I + '</qti-catalog>'; }).join('\n') + '\n  </qti-catalog-info>\n';
  return o + '</qti-assessment-item>\n';
}

/* ---------- the check: the validation layer of packages/qti-model on that XML ---------- */
var CACHE = { xml: null };
function checked() {
  var x = xmlItem(); if (CACHE.xml === x) return CACHE; CACHE = { xml: x, problems: [], doc: null };
  try { CACHE.doc = QtiRp.parseXml(x); var pr = QtiRp.validate(CACHE.doc, { package: { entries: PKG }, documentPath: 'speed.xml' }).concat(QtiRp.checkSerializable(CACHE.doc)); CACHE.problems = pr.map(function (p) { return { sev: p.severity === 'error' ? 'e' : p.severity === 'warning' ? 'w' : 'h', rule: p.ruleId, text: QtiRp.formatMessage(p), path: p.path, sel: selOfPath(p.path) }; }); } catch (e) { CACHE.problems = [{ sev: 'e', rule: 'XML', text: 'The file cannot be read back: ' + (e.message || e), sel: null }]; }
  return CACHE;
}
/* where a problem of the model is on the page: the n-th element of that name in the body, or the n-th catalog */
function selOfPath(path) {
  var m = /qti-item-body\[1\]\/(\w+)\[(\d+)\]/.exec(path), c = /qti-catalog\[(\d+)\](?:\/qti-card\[(\d+)\])?/.exec(path), n = 0, hit = null;
  if (c) { var k = liveCats()[+c[1] - 1]; return k ? 'n:' + k.id + ':' + ((+c[2] || 1) - 1) : null; }
  if (m) M.blocks.forEach(function (b) { if ((b.k === 'math' ? 'div' : 'p') === m[1] && ++n === +m[2]) hit = 'b:' + b.id; }); return hit;
}
/* what the model does not know about but an author wants to hear: notes that are still empty */
function problems() {
  var out = checked().problems.slice();
  M.cats.forEach(function (c) { c.cards.forEach(function (k, i) { var t = sup(k.support)[2], where = anchorsOf(c.id).map(nameOf).join(', '); if (!anchorsOf(c.id).length) return; if (t === 'file' && !k.file) out.push({ sev: 'w', rule: '', text: cap(sup(k.support)[1]) + ' for ' + where + ' has no file yet.', sel: 'n:' + c.id + ':' + i }); if (t === 'text' && !k.text.trim() && !k.file) out.push({ sev: 'w', rule: '', text: cap(sup(k.support)[1]) + ' for ' + where + ' is still empty.', sel: 'n:' + c.id + ':' + i }); if (t === 'entries' && k.entries.some(function (e) { return !e.text.trim(); })) out.push({ sev: 'w', rule: '', text: 'A translation of ' + where + ' is still empty.', sel: 'n:' + c.id + ':' + i }); }); });
  M.tools.forEach(function (t, i) { if (t.kind !== 'physical' && t.kind !== 'digital' && !t.desc.trim()) out.push({ sev: 'e', rule: 'XSD', text: 'The ' + TOOLS[t.kind] + ' needs a description.', sel: 't:' + i }); });
  if (M.blocks.some(function (b) { return b.k === 'img' && !b.decor && b.alt; }) && !liveCats().some(function (c) { return c.cards.some(function (k) { return k.support === 'long-description'; }); }) && M.blocks.some(function (b) { return b.k === 'img' && b.alt.length > 120; })) out.push({ sev: 'h', rule: '', text: 'The description of the picture is long. A note “a long description” keeps the short one short.', sel: null });
  var rank = { e: 0, w: 1, n: 2, h: 3 }; return out.sort(function (a, b) { return rank[a.sev] - rank[b.sev]; });
}

/* ---------- "Read as": what one student gets, read from the parsed XML ---------- */
function kidsEl(el) { return el.children.filter(function (c) { return c.kind === 'element'; }); }
function textOf(el) { return el.children.map(function (c) { return c.kind === 'text' ? c.value : c.kind === 'element' ? textOf(c) : ''; }).join(''); }
function readAs() {
  var doc = checked().doc, out = { blocks: [], changes: [], tools: [] }; if (!doc) return out;
  var root = doc.root, body = kidsEl(root).filter(function (e) { return e.name === 'qti-item-body'; })[0], ci = kidsEl(root).filter(function (e) { return e.name === 'qti-catalog-info'; })[0], cm = kidsEl(root).filter(function (e) { return e.name === 'qti-companion-materials-info'; })[0], cats = {}, mode = S.as.tts ? 'computer-read-aloud' : S.as.sr ? 'screen-reader' : '';
  if (ci) kidsEl(ci).forEach(function (c) { cats[c.attributes.id] = kidsEl(c).map(function (card) { var es = kidsEl(card).filter(function (e) { return e.name === 'qti-card-entry'; }), pick = es.filter(function (e) { return e.attributes['xml:lang'] === S.lang; })[0] || es.filter(function (e) { return e.attributes['default'] === 'true'; })[0] || es[0], src = pick || card, f = kidsEl(src).filter(function (e) { return e.name === 'qti-file-href'; })[0], h = kidsEl(src).filter(function (e) { return e.name === 'qti-html-content'; })[0]; return { support: card.attributes.support, text: h ? textOf(h).trim() : '', file: f ? textOf(f).trim() : '', lang: pick ? pick.attributes['xml:lang'] : '' }; }); });
  if (cm && S.as.calc) kidsEl(cm).forEach(function (t) { if (t.name === 'qti-calculator') out.tools.push(textOf(kidsEl(t)[0]) + ' calculator on screen'); });
  kidsEl(body).forEach(function (el, i) {
    var res = { cards: [], spoken: '', quiet: [] }, name = M.blocks[i] ? nameOf('b:' + M.blocks[i].id) : 'block ' + (i + 1);
    (function walk(e, quiet) {
      var a = e.attributes, sup2 = a['data-qti-suppress-tts'], off = quiet || (mode && (sup2 === 'all' || sup2 === mode)), own = a['data-catalog-idref'] ? (cats[a['data-catalog-idref']] || []).filter(function (k) { return S.as[k.support]; }) : [], word = textOf(e).trim(), spokenCard = mode === 'computer-read-aloud' ? own.filter(function (k) { return k.support === 'spoken'; })[0] : null, s = {};
      own.forEach(function (k) { res.cards.push({ support: k.support, text: k.text, file: k.file, lang: k.lang, on: e === el ? '' : word }); out.changes.push((e === el ? cap(name) : '“' + word + '” in ' + name) + ' gets ' + sup(k.support)[1] + (k.file ? ': ' + k.file : k.text ? ': ' + k.text : '') + '.'); });
      if (S.as.emph && /qti-keyword-emphasis/.test(a['class'] || '')) out.changes.push('“' + word + '” is emphasised.');
      if (!mode) return e.children.forEach(function (c) { if (c.kind === 'element') walk(c, off); });
      if (off && !quiet) { res.quiet.push(e.name === 'div' || e === el ? name : '“' + word + '”'); out.changes.push((e === el || e.name === 'div' ? cap(name) : '“' + word + '” in ' + name) + ' is not read aloud.'); }
      if (off) return;
      if (e.name === 'img') { if (a.alt) res.spoken += ' (picture: ' + a.alt + ') '; else out.changes.push(cap(name) + ' is skipped: it is marked as decoration.'); return; }
      if (spokenCard) { res.spoken += spokenCard.text; out.changes.push('For “' + word + '” the voice reads “' + spokenCard.text + '”.'); return; }
      try { s = a['data-ssml'] ? JSON.parse(a['data-ssml']) : {}; } catch (err) { s = {}; }
      var said = s.sub ? s.sub.alias : s['say-as'] && s['say-as']['interpret-as'] === 'characters' ? word.split('').join(' ') : null;
      if (s.sub || s['say-as'] || s.phoneme || s.prosody) out.changes.push('“' + word + '” is said ' + (s.sub ? 'as “' + s.sub.alias + '”' : s['say-as'] ? SAY.filter(function (z) { return z[0] === s['say-as']['interpret-as']; })[0][1] : s.phoneme ? 'in the sounds /' + s.phoneme.ph + '/' : (s.prosody.rate || '') + ', at another speed') + '.');
      if (said != null) res.spoken += said; else e.children.forEach(function (c) { if (c.kind === 'text') res.spoken += c.value; else if (c.kind === 'element') walk(c, off); });
      if (s['break']) { res.spoken += ' … '; out.changes.push('A pause after “' + word + '”.'); }
    })(el, false);
    res.spoken = res.spoken.replace(/\s+/g, ' ').trim(); out.blocks.push(res);
  });
  out.tools.forEach(function (t) { out.changes.push('The student gets a ' + t + '.'); });
  return out;
}
function asOn() { return Object.keys(S.as).filter(function (k) { return S.as[k]; }); }
function profiles() { var used = {}; M.cats.forEach(function (c) { if (anchorsOf(c.id).length) c.cards.forEach(function (k) { used[k.support] = 1; }); }); var out = [['tts', 'read-aloud voice'], ['sr', 'screen reader']].concat(SUP.filter(function (s) { return used[s[0]] || s[0] === 'sign-language'; }).map(function (s) { return [s[0], s[1].replace(/^an? /, '').replace(' (glossary)', 's')]; })); Object.keys(used).forEach(function (k) { if (/^ext:/.test(k)) out.push([k, k.slice(4)]); }); if (Object.keys(M.marks).some(function (k) { return M.marks[k].emph && markBlock(k); })) out.push(['emph', 'keyword emphasis']); if (M.tools.some(function (t) { return t.kind === 'calculator'; })) out.push(['calc', 'calculator on screen']); return out; }

/* ---------- the page: text on the left, the margin with notes on the right ---------- */
function fS(id, val, opts, label, fn) { H[id] = fn; return '<select class="sf" id="' + id + '" aria-label="' + esc(label) + '">' + opts.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(val) === String(p[0]) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'; }
function fT(id, val, label, fn, cls, ph) { H[id] = fn; return '<input class="sf ' + (cls || '') + '" type="text" id="' + id + '" value="' + esc(val) + '" aria-label="' + esc(label) + '" autocomplete="off"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '>'; }
var SENT = { 'a11y.note.file': 'For students who use {support}: {file}', 'a11y.note.text': 'For students who use {support}:', 'a11y.say': 'Say {words} {how} {value} and then {pause}.', 'a11y.tools': 'With this question the student may use: {tools}', 'a11y.readas': 'Read as a student with: {supports}' };
function fill(key, parts) { return SENT[key].replace(/\{(\w+)\}/g, function (m, n) { return parts[n] == null ? '' : parts[n]; }); }
function files(ext) { return [['', 'choose a file…']].concat(PKG.filter(function (f) { return !ext || f.split('.').pop() === ext; }).map(function (f) { return [f, f]; })); }
function noteHtml(c, i, where) {
  var k = c.cards[i], id = c.id + '-' + i, kind = sup(k.support)[2], sel = S.sel === 'n:' + c.id + ':' + i, body = '';
  var supSel = fS('n-su-' + id, k.support, SUP.map(function (s) { return [s[0], s[1], c.cards.some(function (z, j) { return j !== i && z.support === s[0]; })]; }).filter(function (s) { return !s[2]; }).concat(/^ext:/.test(k.support) ? [[k.support, sup(k.support)[1]]] : []), 'Kind of alternative', function (v) { k.support = v; if (sup(v)[2] === 'entries' && !k.entries.length) k.entries = [{ lang: 'nl', text: '', def: true }]; if (sup(v)[2] === 'file' && !k.file) k.file = (PKG.filter(function (f) { return f.split('.').pop() === sup(v)[3]; })[0] || ''); });
  if (kind === 'file') body = '<p class="nline">' + fill('a11y.note.file', { support: supSel, file: fS('n-fi-' + id, k.file, files(sup(k.support)[3]).concat(k.file && PKG.indexOf(k.file) < 0 ? [[k.file, k.file + ' (not in the package)']] : []), 'File from the package', function (v) { k.file = v; k.mime = ''; }) }) + '</p>';
  else if (kind === 'entries') body = '<p class="nline">' + fill('a11y.note.text', { support: supSel }) + '</p>' + k.entries.map(function (e, j) { return '<p class="nline ent">' + fS('n-el-' + id + '-' + j, e.lang, LANGS.slice(1), 'Language of translation ' + (j + 1), function (v) { e.lang = v; }) + ' ' + fT('n-et-' + id + '-' + j, e.text, 'Translation ' + (j + 1), function (v) { e.text = v; }, 'w', 'the word in that language') + ' <label class="chkl"><input type="radio" name="n-ed-' + id + '" id="n-ed-' + id + '-' + j + '" data-defentry="' + c.id + ':' + i + ':' + j + '"' + (e.def ? ' checked' : '') + '>default<span class="sr"> for translation ' + (j + 1) + '</span></label></p>'; }).join('') + '<p class="nline"><button class="kbtn" type="button" id="n-ea-' + id + '" data-addentry="' + c.id + ':' + i + '">' + svg('i-plus') + 'Language</button></p>';
  else body = '<p class="nline">' + fill('a11y.note.text', { support: supSel }) + '</p><textarea class="ntext" id="n-tx-' + id + '" aria-label="' + esc(cap(sup(k.support)[1]) + ' for ' + where) + '" placeholder="' + (k.support === 'glossary-on-screen' ? 'What the word means' : 'Type the text') + '" rows="2">' + esc(k.text) + '</textarea>';
  H['n-tx-' + id] = function (v) { k.text = v; };
  return '<div class="mnote' + (sel ? ' is-sel' : '') + '" id="nt-' + id + '" data-note="' + c.id + ':' + i + '" role="group" aria-label="' + esc('Alternative for ' + where + ': ' + sup(k.support)[1]) + '"><span class="nwhere" aria-hidden="true">' + esc(where) + '</span>' + body + '<button class="kbtn sq quiet nx" type="button" id="n-x-' + id + '" data-delnote="' + c.id + ':' + i + '" aria-label="' + esc('Remove this alternative for ' + where) + '">×</button></div>';
}
function marksHtml(html, student, ra) { return html.replace(/<span data-m="(\w+)">/g, function (m, id) { var k = M.marks[id]; if (!k) return '<span>'; var tags = (k.cat && cat(k.cat) && cat(k.cat).cards.length ? ' has-note' : '') + (ssmlJson(k.ssml) ? ' has-say' : '') + (k.suppress ? ' quiet' : '') + (k.emph ? ' emph' : ''); return '<span class="mk' + tags + (S.sel === 'm:' + id ? ' is-sel' : '') + (student && S.as.emph && k.emph ? ' emph-on' : '') + '" id="mk-' + id + '" data-m="' + id + '">'; }); }
function sayPop(id) {
  var k = M.marks[id], s = k.ssml, word = markText(id);
  return '<div class="obj inpop is-sel" id="pop-' + id + '" role="dialog" aria-label="' + esc('How “' + word + '” is read aloud') + '"><span class="otab" aria-hidden="true">' + svg('i-say') + 'Read aloud</span><p class="sentence" id="sen-' + id + '">' + fill('a11y.say', { words: '<b>“' + esc(word) + '”</b>', how: fS('y-k-' + id, s.kind || '', SAY, 'How it is said', function (v) { s.kind = v; if (v === 'prosody' && !s.rate) s.rate = 'slow'; }), value: s.kind === 'sub' ? fT('y-a-' + id, s.alias || '', 'The words to say', function (v) { s.alias = v.trim(); }, 'w', 'what the voice should say') : s.kind === 'phoneme' ? fT('y-p-' + id, s.ph || '', 'Sounds in IPA', function (v) { s.ph = v.trim(); }, 'w', 'for example təˈmɑːtəʊ') : s.kind === 'prosody' ? fS('y-r-' + id, s.rate, [['x-slow', 'very slowly'], ['slow', 'slowly'], ['medium', 'at normal speed'], ['fast', 'fast'], ['x-fast', 'very fast']], 'Speed', function (v) { s.rate = v; }) : '', pause: fS('y-b-' + id, s.brk || '', BREAKS, 'Pause after it', function (v) { s.brk = v; }) }) + '</p><div class="ofoot"><span class="sum" id="heard-' + id + '">' + esc(heardLine(id)) + '</span><button class="kbtn" type="button" id="hear-' + id + '" data-hear="m:' + id + '">' + svg('i-play') + 'Listen</button><button class="kbtn" type="button" id="ydone-' + id + '" data-ydone="' + id + '">Done</button></div></div>';
}
function heardLine(id) { var k = M.marks[id], s = k.ssml, w = markText(id); return 'The voice says: ' + (k.suppress === 'all' || k.suppress === 'computer-read-aloud' ? '(nothing)' : s.kind === 'sub' && s.alias ? '“' + s.alias + '”' : s.kind === 'characters' ? '“' + w.split('').join(' ') + '”' : '“' + w + '”' + (s.kind && s.kind !== 'sub' ? ', ' + SAY.filter(function (z) { return z[0] === s.kind; })[0][1] : '')) + (s.brk ? ', then ' + BREAKS.filter(function (z) { return z[0] === s.brk; })[0][1] : ''); }
function renderPage() {
  var on = asOn(), student = on.length > 0, ra = student ? readAs() : null, h = '';
  h += '<div class="prow"><div class="pcol"><p class="sentence tools" id="toolsline" role="group" aria-label="Tools for this question">' + fill('a11y.tools', { tools: (M.tools.map(function (t, i) { return '<button class="tool' + (S.sel === 't:' + i ? ' is-sel' : '') + '" type="button" id="tool-' + i + '" data-tool="' + i + '">' + esc(t.kind === 'calculator' ? 'a ' + t.type + ' calculator' : t.kind === 'physical' ? t.text || 'a thing on the desk' : t.kind === 'digital' ? (t.label || t.file || 'a file') : 'a ' + TOOLS[t.kind]) + '</button>'; }).join(' ') || '<span class="muted">nothing extra</span>') + ' <button class="kbtn" type="button" id="add-tool" aria-haspopup="menu">' + svg('i-plus') + 'Tool</button>' }) + '</p></div><div class="mcol"></div></div>';
  M.blocks.forEach(function (b, bi) {
    var notes = '', r = ra && ra.blocks[bi], sel = S.sel === 'b:' + b.id, where = nameOf('b:' + b.id), inner, pops = '';
    if (!student) { if (b.cat && cat(b.cat)) cat(b.cat).cards.forEach(function (k, i) { notes += noteHtml(cat(b.cat), i, where); }); (b.html || '').replace(/data-m="(\w+)"/g, function (m, id) { var k = M.marks[id]; if (k && k.cat && cat(k.cat)) cat(k.cat).cards.forEach(function (z, i) { notes += noteHtml(cat(k.cat), i, '“' + markText(id) + '”'); }); if (S.pop === id) pops += sayPop(id); }); }
    else if (r) notes = r.cards.map(function (k, i) { return '<div class="mnote shown" id="sn-' + b.id + '-' + i + '"><span class="nwhere">' + esc(sup(k.support)[1].replace(/^an? /, '')) + (k.on ? ' · “' + esc(k.on) + '”' : '') + '</span>' + (k.file ? '<span class="filebox">' + svg(/mp4$/.test(k.file) ? 'i-play' : 'i-file') + esc(k.file) + '</span>' : '') + (k.text ? '<span>' + esc(k.text) + '</span>' : '') + '</div>'; }).join('') + (r.spoken || r.quiet.length ? '<div class="mnote shown spoken" id="sp-' + b.id + '"><span class="nwhere">' + (S.as.tts ? 'the voice reads' : 'the screen reader reads') + '</span><span id="spt-' + b.id + '">' + (r.spoken ? esc(r.spoken) : '<span class="muted">(nothing)</span>') + '</span>' + (r.spoken ? ' <button class="kbtn sq" type="button" id="hear-b-' + b.id + '" data-hear="b:' + b.id + '" aria-label="' + esc('Listen to ' + where) + '">' + svg('i-play') + '</button>' : '') + '</div>' : '');
    var flags = student ? '' : '<span class="bflags" aria-hidden="true">' + (b.suppress ? svg('i-mute') : '') + (b.lang ? esc(b.lang) : '') + (b.aria.label || b.aria.describedby || b.aria.live || b.aria.hidden || b.role ? ' aria' : '') + '</span>';
    if (b.k === 'p') inner = '<p class="blk' + (sel ? ' is-sel' : '') + '" id="' + b.id + '" data-blk="' + b.id + '" contenteditable="true" aria-label="' + esc(cap(where)) + '">' + marksHtml(b.html, student, ra) + '</p>' + flags + pops;
    else if (b.k === 'img') inner = '<div class="obj' + (sel ? ' is-sel' : '') + '" id="' + b.id + '" data-blk="' + b.id + '" tabindex="0" role="group" aria-roledescription="picture" aria-label="' + esc('Picture ' + b.src + ': ' + (b.decor ? 'decoration, skipped by screen readers' : b.alt ? b.alt : 'not described yet')) + '">' + (student ? '' : '<span class="otab" aria-hidden="true">Picture</span>') + '<div class="imgbox" aria-hidden="true">' + svg('i-pic') + esc(b.src) + '</div>' + (student ? '' : '<p class="sentence">' + (b.decor ? 'This picture is decoration: it is skipped when the page is read. ' : 'Described as ' + fT('i-alt-' + b.id, b.alt, 'Description of the picture', function (v) { b.alt = v.trim(); }, 'w2', 'what the picture shows') + ' ') + '<button class="kbtn" type="button" id="i-dec-' + b.id + '" data-decor="' + b.id + '" aria-pressed="' + !!b.decor + '">' + svg('i-check') + 'Decoration</button></p>') + flags + '</div>';
    else inner = '<div class="obj' + (sel ? ' is-sel' : '') + (b.suppress ? ' quiet' : '') + '" id="' + b.id + '" data-blk="' + b.id + '" tabindex="0" role="group" aria-roledescription="formula" aria-label="' + esc('Formula v = s / t' + (b.suppress ? ', ' + TTS.filter(function (z) { return z[0] === b.suppress; })[0][1] : '')) + '">' + (student ? '' : '<span class="otab" aria-hidden="true">Formula</span>') + '<div class="mathbox" aria-hidden="true"><i>v</i> = <span class="frac"><i>s</i><i>t</i></span></div>' + (student || !b.suppress ? '' : '<p class="sentence">' + svg('i-mute') + ' ' + fS('q-su-' + b.id, b.suppress, TTS, 'Read aloud or not', function (v) { b.suppress = v; }) + '</p>') + flags + '</div>';
    h += '<div class="prow" id="row-' + b.id + '"><div class="pcol">' + inner + '</div><div class="mcol" id="mc-' + b.id + '">' + notes + '</div></div>';
  });
  setHtml(page, h);
  setHtml($('#asbar'), '<span class="sb-l" id="as-l">Read as a student with</span>' + profiles().map(function (p) { return '<button class="chip" type="button" id="as-' + p[0].replace(':', '_') + '" data-as="' + p[0] + '" aria-pressed="' + !!S.as[p[0]] + '">' + esc(p[1]) + '</button>'; }).join('') + (liveCats().some(function (c) { return c.cards.some(function (k) { return k.support === 'keyword-translation'; }); }) ? ' ' + fS('as-lang', S.lang || '', [['', 'default translation']].concat(LANGS.slice(1)), 'Language of the student', function (v) { S.lang = v; return false; }) : '') + (student ? '<button class="chip add" type="button" id="as-off">' + 'Everyone (show all notes)</button>' : '') + '<span class="muted" id="as-n">' + (student ? ra.changes.length + (ra.changes.length === 1 ? ' thing changes' : ' things change') : 'pick one or more to see what that student gets') + '</span>');
}

/* ---------- dock: the check, what changes, all alternatives ---------- */
function renderDock() {
  var all = problems(), e = all.filter(function (p) { return p.sev === 'e'; }).length, w = all.filter(function (p) { return p.sev === 'w'; }).length, name = { e: 'Error', w: 'Warning', n: 'Note', h: 'Hint' }, ra = asOn().length ? readAs() : null;
  $$('.dtab').forEach(function (b) { var on = b.dataset.dock === S.dock; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  setHtml(byId('dt-ck'), 'Accessibility check (' + (e + w) + ')'); setHtml(byId('dt-ch'), 'What changes' + (ra ? ' (' + ra.changes.length + ')' : '')); setHtml(byId('dt-al'), 'All alternatives (' + liveCats().reduce(function (n, c) { return n + c.cards.length; }, 0) + ')');
  ['check', 'changes', 'alts'].forEach(function (k) { byId('dp-' + k).hidden = S.dock !== k; });
  setHtml($('#problems'), all.length ? all.map(function (p, i) { return '<li><span class="sev sev-' + (p.sev === 'e' || p.sev === 'w' ? p.sev : 'ok') + '">' + svg(p.sev === 'e' ? 'i-error' : p.sev === 'w' ? 'i-warn' : 'i-ok') + name[p.sev] + '</span><button type="button" id="prob-' + i + '" data-prob="' + i + '">' + esc(p.text) + '</button><span class="muted">' + (p.rule || 'editor') + '</span></li>'; }).join('') : '<li><span class="sev sev-ok">' + svg('i-ok') + 'OK</span><span>No problems. Checked with the rules of the QTI model, on the file as it will be written.</span><span></span></li>');
  setHtml($('#sb-probs'), (e ? svg('i-error') : w ? svg('i-warn') : svg('i-ok')) + (e + w ? e + (e === 1 ? ' error' : ' errors') + ', ' + w + (w === 1 ? ' warning' : ' warnings') : 'No problems'));
  setHtml(byId('dp-changes'), ra ? (ra.changes.length ? '<ul class="chlist" id="chlist">' + ra.changes.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' : '<p class="muted pad">Nothing changes for this student: there is no alternative content for these supports.</p>') : '<p class="muted pad">Choose “Read as a student with …” above the page.</p>');
  /* which content has what: one row per place, one column per support that is used */
  var used = SUP.filter(function (s) { return liveCats().some(function (c) { return c.cards.some(function (k) { return k.support === s[0]; }); }); }), rows = [];
  liveCats().forEach(function (c) { c.cards.forEach(function (k) { if (/^ext:/.test(k.support) && !used.some(function (u) { return u[0] === k.support; })) used.push(sup(k.support)); }); });
  M.blocks.forEach(function (b) { rows.push(['b:' + b.id, b.cat]); (b.html || '').replace(/data-m="(\w+)"/g, function (m, id) { if (M.marks[id] && M.marks[id].cat) rows.push(['m:' + id, M.marks[id].cat]); }); });
  setHtml(byId('dp-alts'), used.length ? '<table class="fbtab" aria-label="Which content has which alternative"><thead><tr><th scope="col">Content</th>' + used.map(function (s) { return '<th scope="col">' + esc(cap(s[1].replace(/^an? /, ''))) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { var c = r[1] && cat(r[1]); return '<tr><th scope="row"><button type="button" class="vname" id="al-' + r[0].replace(':', '-') + '" data-go="' + r[0] + '">' + esc(cap(nameOf(r[0]))) + '</button></th>' + used.map(function (s) { var i = c ? c.cards.findIndex(function (k) { return k.support === s[0]; }) : -1; return '<td>' + (i >= 0 ? '<button type="button" class="vname" id="alc-' + c.id + '-' + i + '" data-go="n:' + c.id + ':' + i + '">' + svg('i-check') + '<span class="sr">' + esc(s[1] + ' for ' + nameOf(r[0])) + '</span></button>' : '<span class="muted" aria-label="none">–</span>') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' : '<p class="muted pad">No alternatives yet. Stand on a paragraph or select a word and choose Add alternative.</p>');
}

/* ---------- properties ---------- */
function fld(id, label, control, qn, help) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + control + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function row2(label, html, qn, help) { return '<div class="field top"><span>' + label + '</span><div>' + html + '</div>' + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function pI(id, val, fn, extra) { H[id] = fn; return '<input class="inp" id="' + id + '" value="' + esc(val == null ? '' : val) + '"' + (extra || '') + ' autocomplete="off">'; }
function pS(id, val, opts, fn) { H[id] = fn; return '<select class="sel" id="' + id + '">' + opts.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(val) === String(p[0]) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'; }
function pC(id, on, label, fn) { H[id] = fn; return '<label class="chkl"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '>' + label + '</label>'; }
function a11yFields(o, sel) {
  var isMark = sel.indexOf('m:') === 0, others = M.blocks.filter(function (b) { return 'b:' + b.id !== sel; }).map(function (b) { return [b.id, cap(nameOf('b:' + b.id))]; }), dby = M.blocks.filter(function (b) { return b.xid && b.xid === o.aria.describedby; })[0];
  return '<div class="sub">1 · Reading aloud</div>' + fld('p-su', 'Read aloud', pS('p-su', o.suppress, TTS, function (v) { o.suppress = v; return v ? 'This is still shown; only the voice skips it. A screen reader follows this only through the test player.' : ''; }), 'data-qti-suppress-tts', 'What is inside follows: a part cannot be read if the whole is not.') +
    (isMark ? row2('Said as', esc(heardLine(sel.slice(2)).replace('The voice says: ', '')) + ' <button class="btn" type="button" id="p-say">Say it differently…</button>', 'data-ssml: sub · say-as · phoneme · prosody · break', 'Written as data-ssml (ADR 0014). Speech marks from an opened file (SSML elements) are kept and shown; editing those is under More options.') : '') +
    fld('p-la', 'Language', pS('p-la', o.lang, LANGS, function (v) { o.lang = v; }), 'lang', 'So the voice uses the right pronunciation. Written as lang, not xml:lang (ADR 0016).') +
    (isMark ? '<div class="field"><span></span>' + pC('p-em', o.emph, 'Emphasise for students with keyword emphasis', function (v) { o.emph = v; }) + '<span class="qn">class="qti-keyword-emphasis"</span></div>' : '') + '<div class="field"><span></span>' + pC('p-vh', o.vhidden, 'Not shown, but read by assistive technology', function (v) { o.vhidden = v; }) + '<span class="qn">class="qti-visually-hidden"</span></div>' +
    '<div class="sub">2 · Alternatives</div>' + row2('Notes', o.cat && cat(o.cat) && cat(o.cat).cards.length ? cat(o.cat).cards.map(function (k, i) { return '<button type="button" class="vname" id="p-n-' + i + '" data-go="n:' + o.cat + ':' + i + '">' + esc(sup(k.support)[1]) + '</button>'; }).join('<br>') + '<br><code>data-catalog-idref="' + o.cat + '"</code>' : 'None. Add alternative (Ctrl+Alt+M).', 'data-catalog-idref → qti-catalog id', 'The editor makes the catalog and its id.') +
    '<div class="sub">3 · For assistive technology (ARIA)</div>' + fld('p-al', 'Name', pI('p-al', o.aria.label, function (v) { o.aria.label = v; }), 'aria-label') + fld('p-ad', 'Described by', pS('p-ad', dby ? dby.id : '', [['', 'nothing']].concat(others), function (v) { if (!v) { o.aria.describedby = ''; return; } var t = blk(v); if (!t.xid) t.xid = 'desc-' + t.id; o.aria.describedby = t.xid; return 'Linked. The other block got the id ' + t.xid + ' for it.'; }), 'aria-describedby (IDREF-01)', 'Choose the block; the editor makes the id.') + fld('p-ali', 'Announce changes', pS('p-ali', o.aria.live, [['', 'no'], ['polite', 'when the reader is ready'], ['assertive', 'at once']], function (v) { o.aria.live = v; }), 'aria-live') + '<div class="field"><span></span>' + pC('p-ah', o.aria.hidden, 'Hide from assistive technology', function (v) { o.aria.hidden = v; return v ? 'Still shown on screen. For a picture that is decoration, use Decoration instead.' : ''; }) + '<span class="qn">aria-hidden</span></div>' +
    fld('p-ro', 'Role', pS('p-ro', o.role, [['', 'as it is'], ['note', 'note'], ['region', 'region'], ['group', 'group'], ['img', 'image'], ['math', 'formula'], ['presentation', 'no meaning (presentation)'], ['heading', 'heading']], function (v) { o.role = v; }), 'role (74 roles; ARIA-01, ARIA-02)') + fld('p-cr', 'Kind of accessibility text', pS('p-cr', o.crole, [['', 'none'], ['screen-reader-orientation', 'orientation for a screen reader'], ['long-description', 'a long description']], function (v) { o.crole = v; }), 'data-qti-a11y-content-role') +
    '<div class="field"><span>More</span><button class="btn" type="button" id="p-all">All ARIA attributes…</button><span class="qn">46 aria-* · data-qti-aria-*</span><span class="help">The general list of step 2: one control per attribute. An attribute QTI does not know on this element is written as data-qti-aria-….</span></div>';
}
function renderProps() {
  var keep = {}; Object.keys(H).forEach(function (k) { if (!/^p-/.test(k)) keep[k] = H[k]; }); H = keep;
  var sel = S.sel || '', p = sel.split(':'), o = target(sel), h;
  if (p[0] === 'n' && cat(p[1]) && cat(p[1]).cards[+p[2]]) { var c = cat(p[1]), k = c.cards[+p[2]], kind = sup(k.support)[2];
    h = '<div class="ptitle"><b>Alternative</b><span class="muted">' + esc(sup(k.support)[1]) + ' for ' + esc(anchorsOf(c.id).map(nameOf).join(', ')) + '</span><span class="qn">qti-card in qti-catalog</span></div><div class="fields">' + fld('p-ks', 'For students who use', pI('p-ks', k.support, function (v) { v = v.trim(); if (!SUP.some(function (s) { return s[0] === v; }) && !/^ext:[\w-]+$/.test(v)) return { err: 'One of the fifteen supports, or one of your own written as ext:name.' }; if (c.cards.some(function (z) { return z !== k && z.support === v; })) return { err: 'This place already has a note for that support (CAT-02).' }; k.support = v; }), 'support', 'The fifteen fixed ones are in the list on the note. Your own: ext:name.') + fld('p-kl', 'Language of the note', pS('p-kl', k.lang, LANGS, function (v) { k.lang = v; }), 'xml:lang') +
      (kind === 'entries' ? row2('Translations', k.entries.length + ' languages, on the note. One is the default.', 'qti-card-entry: xml:lang · default (CAT-02)') : fld('p-kt', 'Text', pI('p-kt', k.text, function (v) { k.text = v; }), 'qti-html-content', 'Text and formulas; no questions, feedback or values that vary.') + fld('p-kf', 'File', pI('p-kf', k.file, function (v) { k.file = v.trim(); }, ' placeholder="a path in the package"'), 'qti-file-href (CAT-03)') + fld('p-km', 'Kind of file', pI('p-km', k.mime || (k.file ? MIME[k.file.split('.').pop()] || '' : ''), function (v) { k.mime = v.trim(); }), 'mime-type')) +
      '<div class="field top"><label for="p-kd">Own data</label><textarea class="ta" id="p-kd" placeholder="data-video-label=Dutch sign language" rows="2">' + esc(k.data || '') + '</textarea><span class="qn">data-* on qti-card-entry (EXT-01)</span><span class="help">One per line, name=value. Only for a note with languages; what a player does with it is up to the player.</span></div>' + row2('In the file', '<code>qti-catalog id="' + c.id + '"</code>, used by ' + esc(anchorsOf(c.id).map(nameOf).join(', ')) + '. Several places can share one catalog: every “speed” in the text can point to the same definition.', '') + '</div>';
    H['p-kd'] = function (v) { k.data = v; };
  } else if (p[0] === 't' && M.tools[+p[1]]) { var t = M.tools[+p[1]], units = t.sys === 'us' ? (t.kind === 'rule' ? ['Inch', 'Foot', 'Yard', 'Mile'] : ['Degree', 'Minute', 'Second']) : (t.kind === 'rule' ? ['Millimeter', 'Centimeter', 'Meter', 'Kilometer'] : ['Radian']), num = function (id, key, label, qn) { return fld(id, label, pI(id, t[key], function (v) { if (v.trim() !== '' && isNaN(+v)) return { err: 'A number.' }; t[key] = v.trim(); }, ' inputmode="decimal"'), qn); };
    h = '<div class="ptitle"><b>' + cap(TOOLS[t.kind]) + '</b><span class="muted">a tool for this question</span><span class="qn">qti-' + { calculator: 'calculator', rule: 'rule', protractor: 'protractor', digital: 'digital-material', physical: 'physical-material' }[t.kind] + '</span></div><div class="fields">' +
      (t.kind === 'calculator' ? fld('p-tt', 'Kind', pS('p-tt', t.type, [['basic', 'basic'], ['standard', 'standard'], ['scientific', 'scientific'], ['graphing', 'graphing']], function (v) { t.type = v; if (/calculator$/.test(t.desc)) t.desc = cap(v) + ' calculator'; }), 'qti-calculator-type') : '') +
      (t.kind === 'physical' ? fld('p-tx', 'What', pI('p-tx', t.text, function (v) { t.text = v.trim(); }), 'qti-physical-material') : t.kind === 'digital' ? '' : fld('p-td', 'Description', pI('p-td', t.desc, function (v) { if (!v.trim()) return { err: 'A description is required.' }; t.desc = v.trim(); }), 'qti-description (required)')) +
      (t.kind === 'rule' || t.kind === 'protractor' ? fld('p-ts', 'Units', pS('p-ts', t.sys, [['si', t.kind === 'rule' ? 'metric (SI)' : 'radians (SI)'], ['us', t.kind === 'rule' ? 'inches and feet (US)' : 'degrees (US)']], function (v) { t.sys = v; t.unit = v === 'us' ? (t.kind === 'rule' ? 'Inch' : 'Degree') : (t.kind === 'rule' ? 'Centimeter' : 'Radian'); }), t.kind === 'rule' ? 'qti-rule-system-si | -us' : 'qti-increment-si | -us') + fld('p-tu', 'Unit', pS('p-tu', t.unit, units.map(function (u) { return [u, u.toLowerCase()]; }), function (v) { t.unit = v; }), 'unit') + (t.kind === 'rule' ? num('p-tm', 'min', 'Shortest length', 'qti-minimum-length (whole number)') : '') + num('p-tn', 'minor', 'Small marks every', 'qti-minor-increment') + num('p-tj', 'major', 'Large marks every', 'qti-major-increment') : '') +
      (t.kind === 'calculator' || t.kind === 'digital' ? fld('p-tf', t.kind === 'digital' ? 'File' : 'Own calculator (file)', pS('p-tf', t.file, files().concat([]), function (v) { t.file = v; t.mime = MIME[v.split('.').pop()] || ''; }), 'qti-file-href (CAT-03)') + fld('p-tl', 'Name students see', pI('p-tl', t.label, function (v) { t.label = v; }), 'label') + fld('p-ti', 'Icon', pS('p-ti', t.icon || '', files('png'), function (v) { t.icon = v; }), 'qti-resource-icon') + fld('p-tmi', 'Kind of file', pI('p-tmi', t.mime, function (v) { t.mime = v.trim(); }), 'mime-type') : '') +
      '<div class="field"><span></span><button class="btn" type="button" id="p-tdel">Remove this tool</button></div>' + row2('Order', 'The file lists calculators first, then rulers, protractors, files and things on the desk; the editor keeps that order.', 'qti-companion-materials-info', 'More about tools: step 9. A shared text (stimulus) has no tools of its own.') + '</div>';
    H['p-tdel'] = function () { M.tools.splice(+p[1], 1); S.sel = null; return { say: cap(TOOLS[t.kind]) + ' removed. Ctrl+Z puts it back.', focus: 'add-tool' }; };
  } else if (o) h = '<div class="ptitle"><b>' + esc(cap(nameOf(sel))) + '</b><span class="muted">Accessibility</span></div><div class="fields">' + (o.k === 'img' ? '<div class="sub">Picture</div>' + fld('p-ia', 'Description', pI('p-ia', o.alt, function (v) { o.alt = v.trim(); if (o.alt) o.decor = false; }, o.decor ? ' disabled' : ''), 'alt (ALT-01)') + '<div class="field"><span></span>' + pC('p-id', o.decor, 'Decoration: skip it when reading', function (v) { o.decor = v; }) + '<span class="qn">alt="" role="presentation"</span></div>' + fld('p-il', 'Long description (web address)', pI('p-il', o.longdesc || '', function (v) { o.longdesc = v.trim(); }), 'longdesc', 'Or add the note “a long description”.') : '') + a11yFields(o, sel) + '</div>';
  else h = '<div class="ptitle"><b>Item</b><span class="muted">' + esc(M.title) + '</span></div><div class="fields">' + fld('p-lg', 'Language of the item', pS('p-lg', M.lang, LANGS.slice(1), function (v) { M.lang = v; }), 'xml:lang') + row2('Tools', M.tools.length + ' (the line above the text)', 'qti-companion-materials-info') + row2('Alternatives', liveCats().length + ' places have notes. Feedback, instructions for the scorer and a shared text have margins of their own.', 'qti-catalog-info') + row2('Not here', 'What a student needs (their profile) is not in the item; the test player has it. Larger text, masking, extra time and the like need nothing from you.', 'PNP') + row2('Package', 'Accessibility facts about the whole package are read and kept: step 10.', 'AfA metadata (ADR 0015)') + '</div>';
  H['p-say'] = function () { openSay(sel.slice(2)); return false; }; H['p-all'] = function () { return 'The general attribute list of step 2 (ADR 0008) opens here, filtered on aria-* and data-qti-aria-*.'; };
  setHtml($('#pb-p'), h);
}
function render() {
  H = {};
  setHtml($('#ctx'), '<button class="tbtn" type="button" tabindex="-1" id="add-alt" aria-haspopup="menu">' + svg('i-note') + 'Add alternative</button><button class="tbtn" type="button" tabindex="-1" id="say-btn">' + svg('i-say') + 'Say it differently</button><button class="tbtn" type="button" tabindex="-1" id="mute-btn">' + svg('i-mute') + 'Do not read aloud</button>');
  renderPage(); renderProps(); renderDock(); checkPaths();
  if (S.view === 'xml') $('#altview').innerHTML = '<pre tabindex="0" role="region" aria-label="Item XML, read-only">' + esc(xmlItem()) + '</pre>';
}

/* ---------- changes ---------- */
function apply(fn, val, el) {
  snap(); var r = fn(val, el); if (r === false) { S.undo = null; return; }
  if (r && r.err) { S.undo = null; if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } tell(r.err); return; }
  S.dirty = false; render();
  if (r && r.focus && !(el && el.tagName === 'SELECT')) { var f = byId(r.focus); if (f) { f.focus(); if (r.select && f.select) f.select(); } }
  if (r && r.mark) selectMark(r.mark);
  setTimeout(function () { if (!document.activeElement || document.activeElement === document.body) { var g = byId(M.blocks[0].id); if (g) g.focus(); } }, 0);
  var msg = typeof r === 'string' ? r : (r && r.say) || ''; if (msg.trim()) tell(msg.trim());
}
/* put the cursor on a marked word again, so that the next command and Properties are about that word */
function selectMark(id) { var mk = byId('mk-' + id); if (!mk) return; mk.closest('p').focus(); var rg = document.createRange(); rg.selectNodeContents(mk); var s = window.getSelection(); s.removeAllRanges(); s.addRange(rg); S.sel = 'm:' + id; renderProps(); }
function htmlOf(el) { return el.innerHTML.replace(/<span class="mk[^"]*" id="mk-(\w+)" data-m="\w+">/g, '<span data-m="$1">').replace(/<span data-mark="1">/, '<span data-m="\u0002">'); }
/* where the command applies: the selected words (they become a mark), the mark the cursor is in, or the block */
function here(needWords) {
  var sel = window.getSelection(), node = sel.rangeCount ? sel.getRangeAt(0).commonAncestorContainer : null, el = node && (node.nodeType === 1 ? node : node.parentNode), p = el && el.closest && el.closest('p[data-blk]'), act = document.activeElement, bo = act && act.closest && act.closest('[data-blk]');
  if (p && document.activeElement === p) {
    var r = sel.getRangeAt(0), mk = el.closest('.mk');
    if (!r.collapsed && r.toString().trim()) { if (mk && mk.textContent === r.toString()) return { sel: 'm:' + mk.dataset.m }; var id = uid('k'), span = document.createElement('span'); span.setAttribute('data-mark', '1'); try { r.surroundContents(span); } catch (e) { return { err: 'Select words inside one piece of text.' }; } M.marks[id] = a11y0(); blk(p.dataset.blk).html = htmlOf(p).replace('\u0002', id); return { sel: 'm:' + id, fresh: true }; }
    if (mk) return { sel: 'm:' + mk.dataset.m };
    return needWords ? { err: 'Select the word or the number first (Shift and the arrow keys).' } : { sel: 'b:' + p.dataset.blk };
  }
  if (bo) return needWords ? { err: 'Select words in a paragraph first.' } : { sel: 'b:' + bo.dataset.blk };
  if (S.sel && /^[bm]:/.test(S.sel) && target()) return needWords && S.sel[0] === 'b' ? { err: 'Select the word or the number first (Shift and the arrow keys).' } : { sel: S.sel };
  return { err: 'Go to a paragraph, a picture or a formula first, or select words.' };
}
function addAlt(support) {
  apply(function () {
    var h = here(false); if (h.err) return { err: h.err }; var o = target(h.sel), c = o.cat && cat(o.cat); if (!c) { c = { id: 'cat' + (M.cats.length + 1), cards: [] }; M.cats.push(c); o.cat = c.id; }
    var i = c.cards.findIndex(function (k) { return k.support === support; }), s = sup(support); if (i < 0) { c.cards.push({ support: support, lang: '', text: '', file: s[2] === 'file' ? (PKG.filter(function (f) { return f.split('.').pop() === s[3]; })[0] || '') : '', mime: '', entries: s[2] === 'entries' ? [{ lang: 'nl', text: '', def: true }] : [], data: '' }); i = c.cards.length - 1; }
    S.sel = 'n:' + c.id + ':' + i; S.as = {}; var id = c.id + '-' + i;
    return { say: 'A note in the margin next to ' + nameOf(h.sel) + ': ' + s[1] + '. Only students who use that support get it' + (s[2] === 'file' ? '; the first fitting file of the package is chosen.' : '.'), focus: s[2] === 'file' ? 'n-fi-' + id : s[2] === 'entries' ? 'n-et-' + id + '-0' : 'n-tx-' + id };
  });
}
function openSay(id) { S.pop = id; S.sel = 'm:' + id; S.as = {}; render(); var f = byId('y-a-' + id) || byId('y-k-' + id); f.focus(); if (f.select) f.select(); }
function sayCmd() { snap(); var h = here(true); if (h.err) { S.undo = null; tell(h.err); return; } var k = M.marks[h.sel.slice(2)]; if (!k.ssml.kind && !k.ssml.brk) { var w = markText(h.sel.slice(2)); k.ssml.kind = /^\d+$/.test(w) ? 'cardinal' : /^[A-Z]{2,5}$/.test(w) ? 'characters' : 'sub'; } openSay(h.sel.slice(2)); tell('How “' + markText(h.sel.slice(2)) + '” is read aloud. ' + (k.ssml.kind === 'sub' ? 'Type what the voice should say.' : 'Proposed: ' + SAY.filter(function (z) { return z[0] === k.ssml.kind; })[0][1] + '.')); }
function muteCmd() { apply(function () { var h = here(false); if (h.err) return { err: h.err }; var o = target(h.sel); o.suppress = o.suppress ? '' : 'computer-read-aloud'; S.sel = h.sel; return { say: o.suppress ? cap(nameOf(h.sel)) + ' is not read by the read-aloud voice. It is still shown, and a screen reader still reads it; change that in the list on it or in Properties.' : cap(nameOf(h.sel)) + ' is read aloud again.', focus: h.sel[0] === 'b' && blk(h.sel.slice(2)).k !== 'p' ? (o.suppress ? 'q-su-' + h.sel.slice(2) : h.sel.slice(2)) : null, mark: h.sel[0] === 'm' ? h.sel.slice(2) : null }; }); }
function listen(sel) { var txt = sel[0] === 'm' ? heardLine(sel.slice(2)).replace(/^The voice says: /, '').replace(/[“”]/g, '').replace(/, then .*$/, '').replace(/, (as|letter|in|at) .*$/, '') : (readAs().blocks[M.blocks.findIndex(function (b) { return 'b:' + b.id === sel; })] || {}).spoken || ''; S.lastSpoken = txt; M.heard = true; try { if (window.speechSynthesis && window.SpeechSynthesisUtterance) { window.speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(txt); u.lang = (target(sel) && target(sel).lang) || M.lang; window.speechSynthesis.speak(u); tell('Speaking with the voice of this computer: ' + txt); } else tell('This browser has no voice. It would say: ' + txt); } catch (e) { tell('It would say: ' + txt); } checkPaths(); }

/* ---------- menus ---------- */
function closeMenu() { var m = byId('menu'); if (m) m.remove(); document.removeEventListener('pointerdown', menuOut, true); }
function menuOut(e) { var m = byId('menu'); if (m && !m.contains(e.target)) closeMenu(); }
function menu(anchor, list, label) {
  closeMenu(); var ul = document.createElement('ul'); ul.className = 'rowmenu'; ul.id = 'menu'; ul.setAttribute('role', 'menu'); ul.setAttribute('aria-label', label);
  ul.innerHTML = list.map(function (it, i) { return it.sep ? '<li class="sep" role="separator"></li>' : '<li role="menuitem" tabindex="-1" data-i="' + i + '"><span>' + it.label + '</span><span class="sc">' + (it.sc || '') + '</span></li>'; }).join('');
  win.appendChild(ul); var r = anchor.getBoundingClientRect(), wr = win.getBoundingClientRect(); ul.style.left = Math.max(4, Math.min(r.left - wr.left, wr.width - ul.offsetWidth - 4)) + 'px'; ul.style.top = Math.max(4, Math.min(r.bottom - wr.top + 2, wr.height - ul.offsetHeight - 4)) + 'px';
  var its = $$('[data-i]', ul), back = S.back, run = function (li) { closeMenu(); restoreSel(back); list[+li.dataset.i].fn(); };
  ul.addEventListener('click', function (e) { var li = e.target.closest('[data-i]'); if (li) run(li); });
  ul.addEventListener('keydown', function (e) { var i = its.indexOf(document.activeElement), k = e.key; e.stopPropagation(); if (k === 'ArrowDown') { e.preventDefault(); its[(i + 1) % its.length].focus(); } else if (k === 'ArrowUp') { e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); } else if (k === 'Enter' || k === ' ') { e.preventDefault(); run(its[i]); } else if (k === 'Escape' || k === 'Tab') { e.preventDefault(); closeMenu(); restoreSel(back); } });
  its[0].focus(); setTimeout(function () { document.addEventListener('pointerdown', menuOut, true); }, 0);
}
/* a menu takes the focus; the place in the text (and the selected words) is put back before the command runs */
function keepSel() { var s = window.getSelection(), a = document.activeElement; S.back = { el: a && a.id ? a.id : null, range: s.rangeCount && a && a.isContentEditable ? s.getRangeAt(0).cloneRange() : null }; }
function restoreSel(b) { if (!b || !b.el || !byId(b.el)) return; byId(b.el).focus(); if (b.range) { var s = window.getSelection(); s.removeAllRanges(); s.addRange(b.range); } }
function altMenu(anchor) { var h = S.back && S.back.range && !S.back.range.collapsed ? 'the selected words' : 'this block'; menu(anchor, SUP.map(function (s) { return { label: cap(s[1]), sc: s[0], fn: function () { addAlt(s[0]); } }; }).concat([{ sep: 1 }, { label: 'A support of your own…', sc: 'ext:name', fn: function () { addAlt('ext:my-support'); } }]), 'Kind of alternative for ' + h); }
function toolMenu(anchor) { var add = function (t, msg) { return function () { apply(function () { M.tools.push(t); S.sel = 't:' + (M.tools.length - 1); return { say: msg + ' Its details are in Properties.', focus: 'tool-' + (M.tools.length - 1) }; }); }; }; menu(anchor, [['basic', 'basic'], ['standard', 'standard'], ['scientific', 'scientific'], ['graphing', 'graphing']].map(function (c) { return { label: 'A ' + c[1] + ' calculator', sc: 'qti-calculator', fn: add({ kind: 'calculator', type: c[0], desc: cap(c[1]) + ' calculator', file: '', mime: '', label: '', icon: '' }, 'The student may use a ' + c[1] + ' calculator with this question.') }; }).concat([{ sep: 1 }, { label: 'A ruler', sc: 'qti-rule', fn: add({ kind: 'rule', desc: 'Ruler of 30 cm', sys: 'si', unit: 'Centimeter', min: '30', minor: '0.1', major: '1' }, 'A ruler of 30 centimetres.') }, { label: 'A protractor', sc: 'qti-protractor', fn: add({ kind: 'protractor', desc: 'Protractor of 180 degrees', sys: 'us', unit: 'Degree', minor: '1', major: '10' }, 'A protractor in degrees.') }, { label: 'A file (for example a formula sheet)', sc: 'qti-digital-material', fn: add({ kind: 'digital', file: 'docs/formula-sheet.pdf', mime: 'application/pdf', label: 'Formula sheet', icon: '' }, 'A file from the package.') }, { label: 'A thing on the desk (for example scrap paper)', sc: 'qti-physical-material', fn: add({ kind: 'physical', text: 'scrap paper' }, 'Scrap paper on the desk.') }]), 'Tool to add'); }

/* ---------- events ---------- */
document.addEventListener('focusin', function () { S.dirty = false; });
document.addEventListener('input', function (e) { S.dirty = true; var t = e.target; if (t.dataset.blk && t.isContentEditable) blk(t.dataset.blk).html = htmlOf(t); });
win.addEventListener('change', function (e) { var t = e.target; if (t.dataset.defentry) { var p = t.dataset.defentry.split(':'); apply(function () { cat(p[0]).cards[+p[1]].entries.forEach(function (z, j) { z.def = j === +p[2]; }); return 'This translation is the default: a student without one of the listed languages gets it.'; }, null, t); return; } if (H[t.id]) apply(H[t.id], t.type === 'checkbox' ? t.checked : t.value, t); });
page.addEventListener('focusin', function (e) { var n = e.target.closest('[data-note]'), pop = e.target.closest('.inpop'), b = e.target.closest('[data-blk]'), tl = e.target.closest('[data-tool]'), id = n ? 'n:' + n.dataset.note : pop ? 'm:' + pop.id.slice(4) : tl ? 't:' + tl.dataset.tool : b ? 'b:' + b.dataset.blk : null; if (id && id !== S.sel && !(b && b.isContentEditable && S.sel && S.sel[0] === 'm' && markBlock(S.sel.slice(2)) === blk(b.dataset.blk))) { S.sel = id; if (S.pop && id !== 'm:' + S.pop) S.pop = null; render(); } });
document.addEventListener('selectionchange', function () { var s = window.getSelection(), n = s.rangeCount ? s.anchorNode : null, el = n && (n.nodeType === 1 ? n : n.parentNode), mk = el && el.closest && el.closest('.mk'), p = el && el.closest && el.closest('p[data-blk]'); if (!p || document.activeElement !== p) return; var id = mk ? 'm:' + mk.dataset.m : 'b:' + p.dataset.blk; if (id !== S.sel && !S.pop) { S.sel = id; renderProps(); $$('.mk', page).forEach(function (m) { m.classList.toggle('is-sel', 'm:' + m.dataset.m === id); }); } });
win.addEventListener('click', function (e) {
  var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
  if (b.id === 'add-alt') altMenu(b); else if (b.id === 'say-btn') { restoreSel(S.back); sayCmd(); } else if (b.id === 'mute-btn') { restoreSel(S.back); muteCmd(); } else if (b.id === 'add-tool') toolMenu(b);
  else if (d.tool) { S.sel = 't:' + d.tool; render(); byId(b.id).focus(); tell(b.textContent + ': its details are in Properties.'); }
  else if (d.as) { S.as[d.as] = !S.as[d.as]; if (S.as.tts && d.as === 'tts') S.as.sr = false; if (S.as.sr && d.as === 'sr') S.as.tts = false; S.pop = null; if (asOn().length) { S.dock = 'changes'; M.simulated = M.simulated || {}; asOn().forEach(function (k) { M.simulated[k] = 1; }); } render(); byId(b.id).focus(); var ra = asOn().length ? readAs() : null; tell(ra ? 'The page now shows what a student with ' + profiles().filter(function (p) { return S.as[p[0]]; }).map(function (p) { return p[1]; }).join(' and ') + ' gets: ' + ra.changes.length + (ra.changes.length === 1 ? ' thing changes.' : ' things change.') + ' The list is under the page.' : 'The page shows everything again, with all notes in the margin.'); }
  else if (b.id === 'as-off') { S.as = {}; render(); (byId('as-tts') || byId('add-alt')).focus(); tell('The page shows everything again, with all notes in the margin.'); }
  else if (d.hear) listen(d.hear);
  else if (d.ydone) { S.pop = null; render(); var bl = markBlock(d.ydone); byId(bl.id).focus(); tell('Done. ' + heardLine(d.ydone)); }
  else if (d.decor) apply(function () { var x = blk(d.decor); x.decor = !x.decor; return { say: x.decor ? 'Marked as decoration: it is skipped when the page is read, and needs no description.' : 'No longer decoration: describe what it shows.', focus: x.decor ? b.id : 'i-alt-' + x.id }; });
  else if (d.delnote) apply(function () { var p = d.delnote.split(':'), c = cat(p[0]), where = anchorsOf(c.id)[0]; c.cards.splice(+p[1], 1); S.sel = where || null; return { say: 'Alternative removed. Ctrl+Z puts it back.', focus: where ? (where[0] === 'b' ? where.slice(2) : markBlock(where.slice(2)).id) : null }; });
  else if (d.addentry) apply(function () { var p = d.addentry.split(':'), k = cat(p[0]).cards[+p[1]], used = k.entries.map(function (z) { return z.lang; }), l = LANGS.slice(1).filter(function (z) { return used.indexOf(z[0]) < 0 && z[0] !== M.lang; })[0]; k.entries.push({ lang: l ? l[0] : 'en', text: '', def: false }); return { say: 'Another language.', focus: 'n-et-' + p[0] + '-' + p[1] + '-' + (k.entries.length - 1) }; });
  else if (d.go) go(d.go); else if (d.prob) { var pr = problems()[+d.prob]; go(pr.sel); sayLive(pr.text); }
  else if (d.view) setView(d.view); else if (d.dock) { S.dock = d.dock; renderDock(); }
  else if (b.id === 'sb-probs') { S.dock = 'check'; renderDock(); var f = $('#problems button'); if (f) f.focus(); }
  else if (H[b.id]) apply(H[b.id], null, b);
});
function go(sel) { if (!sel) return; S.as = {}; S.view = 'page'; syncView(); S.sel = sel; S.pop = null; render(); var p = sel.split(':'), el = p[0] === 'n' ? $('#nt-' + p[1] + '-' + p[2] + ' select, #nt-' + p[1] + '-' + p[2] + ' textarea') : p[0] === 't' ? byId('tool-' + p[1]) : p[0] === 'm' ? byId(markBlock(p[1]).id) : (byId('i-alt-' + p[1]) || byId(p[1])); if (el) { el.focus(); el.scrollIntoView({ block: 'nearest' }); } }
$('#toolbar').addEventListener('mousedown', function (e) { if (e.target.closest('#ctx')) { keepSel(); e.preventDefault(); } });
page.addEventListener('keydown', function (e) {
  var t = e.target, k = e.key;
  if (t.classList.contains('sf') || t.classList.contains('ntext')) { var pop = t.closest('.inpop'), note = t.closest('.mnote'); if (k === 'Escape') { e.preventDefault(); if (pop) { var id = pop.id.slice(4); S.pop = null; render(); byId(markBlock(id).id).focus(); } else if (note) { var a = anchorsOf(note.dataset.note.split(':')[0])[0]; byId(a[0] === 'b' ? a.slice(2) : markBlock(a.slice(2)).id).focus(); } else (t.closest('[data-blk]') || byId('add-tool')).focus(); } if (k === 'Enter' && t.tagName === 'INPUT' && H[t.id]) { e.preventDefault(); apply(H[t.id], t.value, t); } return; }
  var o = t.closest('.obj[data-blk]'); if (o && t === o) { if (k === 'Enter') { e.preventDefault(); var f = $('.sf, .kbtn', o); if (f) f.focus(); } if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); var row = o.closest('.prow'), n = k === 'ArrowDown' ? row.nextElementSibling : row.previousElementSibling, g = n && $('[data-blk]', n); if (g) g.focus(); } }
});
$('.props').addEventListener('keydown', function (e) { var t = e.target; if (e.key === 'Enter' && t.tagName === 'INPUT' && t.type !== 'checkbox' && H[t.id]) { e.preventDefault(); apply(H[t.id], t.value, t); } });
$('#asbar').addEventListener('keydown', function (e) { var b = $$('#asbar button'), i = b.indexOf(document.activeElement); if (i < 0) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); b[(i + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length].focus(); } if (e.key === 'Escape' && asOn().length) { e.preventDefault(); byId('as-off').click(); } });
document.addEventListener('keydown', function (e) {
  var k = e.key, mod = (e.ctrlKey || e.metaKey) && e.altKey;
  if (mod && /^[mM]$/.test(k)) { e.preventDefault(); keepSel(); altMenu(byId('add-alt')); }
  if (mod && /^[pP]$/.test(k)) { e.preventDefault(); sayCmd(); }
  if (mod && /^[rR]$/.test(k)) { e.preventDefault(); muteCmd(); }
  if (k === 'F8') { var all = problems().filter(function (p) { return p.sev === 'e' || p.sev === 'w'; }); if (!all.length) { tell('No problems.'); return; } e.preventDefault(); S.pi = ((S.pi == null ? -1 : S.pi) + (e.shiftKey ? -1 : 1) + all.length) % all.length; go(all[S.pi].sel); tell((all[S.pi].sev === 'e' ? 'Error ' : 'Warning ') + (S.pi + 1) + ' of ' + all.length + ': ' + all[S.pi].text); }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (k === 'z' || k === 'Z') && S.undo) { if ((e.target.isContentEditable || /INPUT|TEXTAREA/.test(e.target.tagName)) && S.dirty) return; e.preventDefault(); M = JSON.parse(S.undo); S.undo = null; S.dirty = false; S.pop = null; S.sel = null; render(); if (!document.activeElement || document.activeElement === document.body || !document.contains(document.activeElement)) byId(M.blocks[0].id).focus(); tell('Undone.'); }
});
function syncView() { $$('.views button').forEach(function (y) { y.setAttribute('aria-pressed', String(y.dataset.view === S.view)); }); $('#pagewrap').hidden = S.view !== 'page'; $('#altview').hidden = S.view !== 'xml'; }
function setView(view) { S.view = view; syncView(); render(); if (view === 'xml') $('#altview pre').focus(); else byId(M.blocks[0].id).focus(); tell(view === 'xml' ? 'The XML of the item, read-only.' : 'The page.'); }
$('#showqn').addEventListener('click', function () { var on = win.classList.toggle('show-qn'); this.setAttribute('aria-pressed', String(on)); tell(on ? 'QTI names are shown under each field.' : 'QTI names hidden.'); });
(function () { [$('#toolbar'), $('.menubar'), $('.dtabs')].forEach(function (bar) { bar.addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; var b = $$('button', bar), i = b.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); var n = b[(i + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length]; n.focus(); if (n.dataset.dock) n.click(); }); }); $('.menubar').addEventListener('click', function () { tell('The menus are part of the shell (step 1) and are not built in this prototype.'); }); })();

function checkPaths() {
  var cards = []; liveCats().forEach(function (c) { c.cards.forEach(function (k) { cards.push([k, anchorsOf(c.id)]); }); });
  if (cards.some(function (x) { return x[0].support === 'sign-language' && x[0].file && x[1].some(function (a) { return a[0] === 'b'; }); })) done('p1');
  if (cards.some(function (x) { return x[0].support === 'glossary-on-screen' && x[0].text.trim() && x[1].some(function (a) { return a[0] === 'm'; }); })) done('p2');
  if (Object.keys(M.marks).some(function (k) { return ssmlJson(M.marks[k].ssml) && markBlock(k); }) && M.heard) done('p3');
  if (M.blocks.some(function (b) { return b.k === 'img' && b.decor; }) && M.blocks.some(function (b) { return b.k === 'math' && b.suppress; })) done('p4');
  if (M.tools.some(function (t) { return t.kind === 'calculator' && t.type === 'basic'; })) done('p5');
  if (M.simulated && M.simulated['sign-language'] && M.simulated.tts) done('p6');
}
function demo() {
  var b = function (o) { return Object.assign(a11y0(), o); };
  M = { title: 'Speed and distance', lang: 'en', n: 10, marks: {}, cats: [], tools: [], blocks: [b({ k: 'p', id: 'b1', html: 'A cyclist rides 50 km in 4 hours. Her average speed is 12.5 km/h.' }), b({ k: 'img', id: 'b2', src: 'images/ribbon.png', alt: '', decor: false, w: 400, h: 24, longdesc: '' }), b({ k: 'math', id: 'b3' }), b({ k: 'p', id: 'b4', html: 'Explain in one sentence what the formula tells you. Be accurate.' })] };
}
demo(); syncView(); render(); byId('b1').focus();
window.__qe = { M: function () { return M; }, S: S, xml: xmlItem, problems: problems, model: function () { return checked().problems; }, readAs: readAs, sentences: SENT };
