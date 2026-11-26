(function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function svg(id) { return '<svg class="i" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
var page = $('#page'), win = $('#win'), QNS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
function say(t) { var l = $('#live'); l.textContent = ''; setTimeout(function () { l.textContent = t; }, 30); }
function status(t) { $('#sb-msg').textContent = t; }
var DONE = {}; function done(k) { DONE[k] = 1; $$('#path li').forEach(function (l) { l.classList.toggle('done', !!DONE[l.dataset.s]); }); }
function q(t) { return '“' + String(t).trim() + '”'; }
function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function num(v) { return Math.round(v * 1000) / 1000; }

/* ================= documents =================
   Three new items (model → serializer) and, after File › Open, one existing item that is kept as a DOM
   and written back with XMLSerializer, so everything the editor does not touch stays byte for byte. */
var N = 10;
function uid(p) { N++; return p + N; }
var PCI_SAMPLE = /*PCI_SAMPLE*/null;
var DOCS = [
  { id: 'd1', title: 'Plants and light', file: 'plants-light.xml', adaptive: false, external: '', maxPts: '', rid: 0, objs: {},
    blocks: [{ k: 'h2', id: 'b1', html: 'Plants and light' }, { k: 'p', id: 'b2', html: 'A bean plant grew for ten days. Listen to the garden, then answer.' }, { k: 'p', id: 'b3', html: '' }] },
  { id: 'd2', title: 'School garden plan', file: 'garden-plan.xml', adaptive: false, external: '', maxPts: '', rid: 0, objs: {},
    blocks: [{ k: 'h2', id: 'b4', html: 'Our school garden' }, { k: 'p', id: 'b5', html: 'The school wants a new herb bed.' }, { k: 'p', id: 'b6', html: '' }] },
  { id: 'd3', title: 'Who planted it?', file: 'who-planted.xml', adaptive: true, external: '', maxPts: '', rid: 1, objs: {
      o7: { id: 'o7', type: 'choice', rid: 'RESPONSE', prompt: 'Who planted the first potatoes in Europe?', choices: [['A', 'The Romans'], ['B', 'Spanish sailors'], ['C', 'Vikings']], correct: 'B' } },
    blocks: [{ k: 'h2', id: 'b8', html: 'Who planted it?' }, { k: 'obj', id: 'o7' }, { k: 'p', id: 'b9', html: 'Not sure? ' }, { k: 'p', id: 'b10', html: '' }] }
];
var CUR = DOCS[0];
var S = { sel: null, tries: {}, undo: null, saved: {} };
function nextRid(d) { d.rid++; return d.rid === 1 ? 'RESPONSE' : 'RESPONSE_' + d.rid; }
var TYPES = {
  slider: { name: 'Choose a value on a slider', icon: 'i-slider', qti: 'qti-slider-interaction', sub: 'a number between two bounds' },
  media: { name: 'Listen or watch', icon: 'i-media', qti: 'qti-media-interaction', sub: 'audio or video; records how often it was played' },
  drawing: { name: 'Draw on a picture', icon: 'i-draw', qti: 'qti-drawing-interaction', sub: 'students hand in a drawing; scored by a person' },
  upload: { name: 'Upload a file', icon: 'i-upload', qti: 'qti-upload-interaction', sub: 'students hand in a file; scored by a person' },
  endatt: { name: 'Button that ends the attempt', icon: 'i-endatt', qti: 'qti-end-attempt-interaction', sub: 'for example "Show hint"', inline: true },
  pci: { name: 'Custom interaction (PCI)', icon: 'i-pci', qti: 'qti-portable-custom-interaction', sub: 'a module from the package' },
  custom: { name: 'Old custom interaction', icon: 'i-custom', qti: 'qti-custom-interaction' },
  choice: { name: 'Multiple choice', icon: 'i-choice', qti: 'qti-choice-interaction' }
};
var PKG_MEDIA = [{ src: 'media/birds.wav', type: 'audio/wav', kind: 'audio', name: 'birds.wav', info: 'audio, 2 seconds' }];
var PKG_PIC = [{ src: 'media/garden-plan.svg', w: 480, h: 320, name: 'garden-plan.svg' }];
var PKG_TRACK = [{ src: 'media/birds-nl.vtt', lang: 'nl', name: 'birds-nl.vtt' }, { src: 'media/birds-en.vtt', lang: 'en', name: 'birds-en.vtt' }];
var LANGS = { nl: 'Dutch', en: 'English', de: 'German', fr: 'French' };
var KINDS = { subtitles: 'Subtitles', captions: 'Captions (with sounds)', descriptions: 'Audio descriptions', chapters: 'Chapters' };
var UPLOAD_TYPES = [['application/pdf', 'PDF'], ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Word document'], ['image/png image/jpeg', 'Photo (PNG or JPEG)'], ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Spreadsheet'], ['audio/mpeg audio/wav', 'Sound recording']];
var HUMAN = { slider: false, media: false, drawing: true, upload: true, endatt: false, choice: false };

/* ================= create ================= */
function create(d, type, x) {
  var o = { id: uid('o'), type: type, rid: nextRid(d), prompt: '', cls: [] };
  if (type === 'slider') Object.assign(o, { lower: 0, upper: 100, step: 1, stepLabel: false, orient: 'horizontal', reverse: false, bt: 'integer', keyMode: 'value', key: null, lo: null, hi: null, start: null });
  if (type === 'media') Object.assign(o, { media: x, tracks: [], autostart: false, minPlays: 0, maxPlays: 0, loop: false, coords: '', controls: '', pDelay: '', pDur: '', pCount: '', w: 320, h: 180 });
  if (type === 'drawing') Object.assign(o, { img: x });
  if (type === 'upload') Object.assign(o, { types: [] });
  if (type === 'endatt') Object.assign(o, { title: 'Show hint', count: false, does: 'hint', rid: 'HINTREQUEST' });
  d.objs[o.id] = o;
  if (HUMAN[type] && !d.external) d.external = 'human';
  return o;
}

/* ================= declaration: derived where the editor knows the type (BIND-02) ================= */
function decl(o) {
  if (o.type === 'slider') return { bt: o.bt, card: 'single', store: 'one ' + (o.bt === 'integer' ? 'whole number' : 'number') + ' between ' + o.lower + ' and ' + o.upper };
  if (o.type === 'media') return { bt: 'integer', card: 'single', store: 'how often it was played (a whole number)' };
  if (o.type === 'drawing') return { bt: 'file', card: 'single', store: 'the drawing, as a picture file' };
  if (o.type === 'upload') return { bt: 'file', card: 'single', store: 'the uploaded file' };
  if (o.type === 'endatt') return { bt: 'boolean', card: 'single', store: 'whether students pressed the button (true/false)' };
  if (o.type === 'choice') return { bt: 'identifier', card: 'single', store: 'one answer choice' };
}
function keyText(o) { if (o.keyMode === 'range') return o.lo == null ? null : o.lo + ' to ' + o.hi; return o.key == null ? null : String(o.key); }

/* ================= render ================= */
function render() {
  renderTabs();
  if (CUR.opened) { renderOpened(); } else {
    page.innerHTML = CUR.blocks.map(function (b) {
      if (b.k === 'obj') return objHtml(CUR.objs[b.id]);
      if (b.k === 'rubric') return '<div class="blockx blk" data-b="' + b.id + '" role="group" aria-label="Instructions for the scorer. Students do not see this."><span class="otab" aria-hidden="true">' + svg('i-rubric') + 'Instructions for the scorer · students do not see this<span class="qn">qti-rubric-block view="scorer"</span></span><div class="txt ph" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Instructions for the scorer" data-f="rubric" data-b="' + b.id + '" data-ph="What earns the points?">' + b.html + '</div></div>';
      if (b.k === 'feedback') return '<div class="blockx blk" data-b="' + b.id + '" role="group" aria-label="Hint, shown after students press ' + esc(q(b.btn)) + '"><span class="otab" aria-hidden="true">' + svg('i-feedback') + 'Hint · shown after students press ' + esc(q(b.btn)) + '<span class="qn">qti-feedback-block identifier="HINT" outcome FEEDBACK</span></span><div class="txt ph" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Hint text" data-f="fbk" data-b="' + b.id + '" data-ph="Type the hint">' + b.html + '</div></div>';
      var tag = b.k === 'h2' ? 'h2' : 'p';
      return '<' + tag + ' class="blk ph" data-b="' + b.id + '" contenteditable="true" data-ph="Type here, or use Insert question.">' + inlineHtml(b.html) + '</' + tag + '>';
    }).join('');
  }
  $('#wintitle').textContent = CUR.title + ' — Biology unit 3 — QTI Editor';
  renderProps(); renderProblems(); renderCtx();
}
function renderTabs() {
  $('#doctabs').innerHTML = DOCS.map(function (d) { return '<button type="button" role="tab" id="tab-' + d.id + '" aria-selected="' + (d === CUR) + '" tabindex="' + (d === CUR ? 0 : -1) + '" aria-controls="desk" data-doc="' + d.id + '">' + esc(d.title) + (d.opened ? ' (opened)' : '') + '</button>'; }).join('');
  $('#desk').setAttribute('aria-labelledby', 'tab-' + CUR.id);
}
function inlineHtml(h) { return h.replace(/<span data-obj="([^"]+)"><\/span>/g, function (m, id) { var o = CUR.objs[id]; return o ? chipHtml(o) : ''; }); }
function chipHtml(o) { return '<span class="ehint' + (S.sel === o.id ? ' is-sel' : '') + '" contenteditable="false" tabindex="0" role="button" data-obj="' + o.id + '" aria-label="' + esc(o.title || 'Button') + ', button that ends the attempt' + (o.does === 'hint' ? ', shows a hint' : '') + '. Enter to edit.">' + svg('i-endatt') + esc(o.title || 'button text') + '<span class="qn">' + o.rid + '</span></span>'; }
function objEl(id) { return page.querySelector('.obj[data-obj="' + id + '"]'); }
function objOf(el) { var o = el.closest('[data-obj]'); return o ? (CUR.objs || {})[o.dataset.obj] || (CUR.opened ? CUR.opened.objs[o.dataset.obj] : null) : null; }
function summary(o) {
  var warn = function (t) { return '<span class="warn-t">' + svg('i-warn') + ' ' + t + '</span>'; }, ok = function (t) { return '<span class="ok-t">' + svg('i-check') + ' <b>' + t + '</b></span>'; };
  if (o.type === 'slider') return (keyText(o) ? ok('Correct: ' + keyText(o)) : warn('Set the correct value on the slider')) + ' · students choose ' + o.lower + '–' + o.upper + ' in steps of ' + o.step;
  if (o.type === 'media') return '<b>Not scored</b> · records plays · ' + (o.maxPlays ? 'students may play it ' + (o.maxPlays === 1 ? 'once' : o.maxPlays + ' times') : 'no play limit') + (o.minPlays ? ', at least ' + o.minPlays : '') + ' · ' + (o.tracks.length ? o.tracks.length + ' subtitle track' + (o.tracks.length > 1 ? 's' : '') : warn('no subtitles yet'));
  if (o.type === 'drawing' || o.type === 'upload') return '<b>Scored by ' + (CUR.external === 'externalMachine' ? 'another system' : 'a person') + '</b>' + (CUR.maxPts ? ' · up to ' + CUR.maxPts + ' points' : '') + (hasRubric() ? ' · scorer instructions below' : ' · ' + warn('no scorer instructions yet')) + (o.type === 'upload' ? ' · ' + (o.types.length ? typeNames(o).join(', ') : 'any file') : '');
  if (o.type === 'choice') return ok('1 correct') + ' · students pick one';
  return '';
}
function plainSummary(o) { var d = document.createElement('div'); d.innerHTML = summary(o); return d.textContent.replace(/\s+/g, ' ').trim(); }
function hasRubric() { return CUR.blocks && CUR.blocks.some(function (b) { return b.k === 'rubric'; }); }
function typeNames(o) { return o.types.map(function (t) { var p = UPLOAD_TYPES.filter(function (u) { return u[0] === t; })[0]; return p ? p[1] : t; }); }
function flagHtml(o) { var p = problems().filter(function (x) { return x.obj === o.id; })[0]; return p ? '<span class="flag' + (p.s === 'e' ? ' err' : '') + '" aria-hidden="true">' + svg(p.s === 'e' ? 'i-error' : 'i-warn') + ' ' + esc(p.short) + '</span>' : ''; }
function objHtml(o) {
  var t = TYPES[o.type], tr = S.tries[o.id];
  var h = '<div class="obj blk' + (S.sel === o.id ? ' is-sel' : '') + (tr ? ' try' : '') + '" data-obj="' + o.id + '" data-b="' + o.id + '" contenteditable="false" tabindex="0" role="group" aria-roledescription="question" aria-label="' + esc(t.name + ', ' + plainSummary(o)) + '" aria-describedby="obj-help"><span class="otab" aria-hidden="true">' + svg(t.icon) + esc(t.name) + (tr ? ' · trying as a student' : '') + '<span class="qn">' + t.qti + ' · ' + o.rid + '</span></span>' + flagHtml(o);
  if (tr) return h + tryHtml(o) + '</div>';
  if (o.type === 'choice') return h + '<p class="prompt ro">' + esc(o.prompt) + '</p><ul class="rows" aria-label="Answers">' + o.choices.map(function (c) { return '<li class="row' + (c[0] === o.correct ? ' correct' : '') + '"><span class="gut" aria-hidden="true"><span class="ctl radio"></span>' + c[0] + '</span><span class="ro">' + esc(c[1]) + '</span><span class="key">' + (c[0] === o.correct ? '<span class="ok-t">' + svg('i-check') + ' correct</span>' : '') + '</span></li>'; }).join('') + '</ul><p class="ro-note">Edited as in step 3a.</p><div class="ofoot"><span class="sum" aria-hidden="true">' + summary(o) + '</span></div></div>';
  h += '<div class="prompt ph" contenteditable="true" role="textbox" data-f="prompt" data-ph="Question or instruction (optional prompt)" aria-label="Prompt">' + esc(o.prompt) + '</div>';
  h += bodyHtml(o);
  h += '<div class="ofoot"><span class="sum" aria-hidden="true">' + summary(o) + '</span>' + footBtns(o) + '<button class="kbtn" type="button" data-a="try" title="Ctrl+Shift+F2">' + svg('i-play') + ' Try it</button></div></div>';
  return h;
}
function footBtns(o) {
  if (o.type === 'media') return '<button class="kbtn" type="button" data-a="addtrack">' + svg('i-plus') + ' Subtitles…</button>';
  if (o.type === 'drawing' || o.type === 'upload') return '<button class="kbtn" type="button" data-a="rubric">' + svg('i-rubric') + (hasRubric() ? ' Scorer instructions' : ' Add scorer instructions') + '</button><button class="kbtn" type="button" data-a="scoring">' + svg('i-score') + ' Scoring…</button>';
  return '';
}
/* the slider on the page is the answer key: its thumb is the correct value (3a: the answer stands on the page) */
function pct(o, v) { var p = (v - o.lower) / ((o.upper - o.lower) || 1) * 100; return o.reverse ? 100 - p : p; }
function sliderHtml(o) {
  var vert = o.orient === 'vertical', ticks = '', n = Math.round((o.upper - o.lower) / o.step), every = Math.max(1, Math.ceil(n / 10));
  for (var i = 0; i <= n; i++) { var v = num(o.lower + i * o.step), p = pct(o, v); if (!vert) ticks += '<span class="tick" style="left:' + p + '%"></span>' + ((o.stepLabel && i % every === 0) || i === 0 || i === n ? '<span class="tl" style="left:' + p + '%">' + v + '</span>' : ''); }
  var thumb = function (which, v, label) {
    var unset = v == null, vv = unset ? num(o.lower + Math.round(n / 2) * o.step) : v;
    return '<span class="thumb' + (unset ? ' unset' : '') + '" role="slider" tabindex="0" data-th="' + which + '" aria-label="' + label + '" aria-valuemin="' + o.lower + '" aria-valuemax="' + o.upper + '" aria-valuenow="' + vv + '"' + (unset ? ' aria-valuetext="' + vv + ', not set yet. Move it or press Ctrl+Enter to make ' + vv + ' the correct value"' : '') + ' aria-orientation="' + o.orient + '" style="left:' + pct(o, vv) + '%">' + (unset ? '?' : '') + '</span><span class="val" aria-hidden="true" style="left:' + pct(o, vv) + '%">' + (unset ? '' : vv) + '</span>';
  };
  var band = o.keyMode === 'range' && o.lo != null ? '<span class="range" style="left:' + Math.min(pct(o, o.lo), pct(o, o.hi)) + '%;width:' + Math.abs(pct(o, o.hi) - pct(o, o.lo)) + '%"></span>' : '';
  var thumbs = o.keyMode === 'range' ? thumb('lo', o.lo, 'Correct from') + thumb('hi', o.hi, 'Correct to') : thumb('key', o.key, 'Correct value');
  return '<div class="kseg"><span id="ks-' + o.id + '">Correct answer:</span><span class="seg" role="radiogroup" aria-labelledby="ks-' + o.id + '"><button type="button" role="radio" data-a="keymode" data-v="value" aria-checked="' + (o.keyMode === 'value') + '" tabindex="' + (o.keyMode === 'value' ? 0 : -1) + '">One value</button><button type="button" role="radio" data-a="keymode" data-v="range" aria-checked="' + (o.keyMode === 'range') + '" tabindex="' + (o.keyMode === 'range' ? 0 : -1) + '">A range</button></span></div>' +
    '<div class="sl" data-sl="' + o.id + '"><span class="track"></span>' + band + ticks + thumbs + '</div>' + (vert ? '<p class="ro-note">Students see the slider upright (bottom to top). The key above stays horizontal.</p>' : '');
}
function bodyHtml(o) {
  if (o.type === 'slider') return sliderHtml(o);
  if (o.type === 'media') {
    var m = o.media;
    return '<div class="player"><' + m.kind + ' controls preload="metadata" src="' + esc(m.src) + '" aria-label="' + esc('Preview of ' + m.name) + '">' + o.tracks.map(function (t) { return '<track kind="' + t.kind + '" src="' + esc(t.src) + '" srclang="' + t.lang + '"' + (t.def ? ' default' : '') + '>'; }).join('') + '</' + m.kind + '><span>' + esc(m.name) + ' · ' + esc(m.info || m.type) + '</span></div>' +
      '<div class="setlabel" id="tl-' + o.id + '">Subtitles, captions and descriptions</div><ul class="rows" aria-labelledby="tl-' + o.id + '">' + (o.tracks.length ? o.tracks.map(function (t, i) { return '<li class="row"><span class="gut" aria-hidden="true">' + (i + 1) + '</span><span>' + esc(KINDS[t.kind]) + ' · ' + esc(LANGS[t.lang] || t.lang) + ' (' + t.lang + ') · <code>' + esc(t.src) + '</code>' + (t.def ? ' · on by default' : '') + '</span><span class="key"><button class="kbtn quiet" type="button" data-a="deltrack" data-i="' + i + '" aria-label="Remove ' + esc(KINDS[t.kind] + ' ' + (LANGS[t.lang] || t.lang)) + '">' + svg('i-close') + '</button></span></li>'; }).join('') : '<li class="row"><span></span><span class="muted" style="font:12px var(--qe-font-ui)">None yet. Students who cannot hear it need subtitles or a transcript.</span><span></span></li>') + '</ul>';
  }
  if (o.type === 'drawing') return '<div class="drawwrap" style="width:' + Math.min(o.img.w, 560) + 'px"><img src="' + esc(o.img.src) + '" alt="' + esc(o.img.alt) + '" width="' + o.img.w + '" height="' + o.img.h + '"><span class="hint" aria-hidden="true">Students draw on this picture and hand in the drawing.</span></div>';
  if (o.type === 'pcinew') return '<div class="pcicard"><p class="cantrun" style="margin:0">' + svg('i-pci') + ' The editor cannot run this module. Students see what it draws; check it in <b>Preview</b>.</p><dl><dt>Interaction type</dt><dd><code>' + esc(o.urn) + '</code></dd><dt>Module</dt><dd><code>' + esc(o.mod) + '</code> (' + esc(o.path) + ')</dd></dl></div>';
  if (o.type === 'upload') return '<div class="dropz">' + svg('i-upload') + ' Students upload ' + (o.types.length ? 'one file: ' + typeNames(o).map(function (n) { return '<span class="typechip">' + esc(n) + '</span>'; }).join(' ') : '<b>one file of any type</b>') + '</div>';
  return '';
}

/* ================= opened item (lossless) ================= */
function renderOpened() {
  var od = CUR.opened, body = od.dom.getElementsByTagNameNS(QNS, 'qti-item-body')[0], h = '<p class="ro-note" style="margin-top:0">Opened from <code>' + esc(CUR.file) + '</code>, written by another tool. The editor changes only what you change; everything else is saved exactly as it was.</p>';
  Array.prototype.forEach.call(body.children, function (el) {
    var n = el.localName;
    if (n === 'qti-portable-custom-interaction' || n === 'qti-custom-interaction') { h += pciHtml(od.objs[od.byEl.get(el)]); return; }
    if (/^h[1-6]$|^p$|^div$/.test(n)) h += '<' + (n === 'div' ? 'p' : n) + ' class="blk ro" data-b="' + n + '" tabindex="-1">' + esc(el.textContent.trim()) + '</' + (n === 'div' ? 'p' : n) + '>';
    else h += '<p class="ro-note">' + esc(n) + ' (kept unchanged)</p>';
  });
  page.innerHTML = h + '<p class="ro-note">Text in an opened item is edited as on any page (step 2); not in this prototype.</p>';
}
function attr(el, a) { return el.getAttribute(a); }
function kids(el, name) { return Array.prototype.filter.call(el.children, function (c) { return c.localName === name; }); }
function dataAttrs(el) { return Array.prototype.filter.call(el.attributes, function (a) { return /^data-/.test(a.name); }).map(function (a) { return [a.name, a.value]; }); }
function pciHtml(o) {
  var el = o.el, t = TYPES[o.type];
  var h = '<div class="obj blk' + (S.sel === o.id ? ' is-sel' : '') + '" data-obj="' + o.id + '" data-b="' + o.id + '" contenteditable="false" tabindex="0" role="group" aria-roledescription="question" aria-label="' + esc(t.name + ', ' + pciSummary(o)) + '" aria-describedby="obj-help"><span class="otab" aria-hidden="true">' + svg(t.icon) + esc(t.name) + '<span class="qn">' + t.qti + ' · ' + attr(el, 'response-identifier') + '</span></span>' + flagHtml(o);
  if (o.type === 'custom') {
    var ns = Array.prototype.filter.call(el.attributes, function (a) { return a.namespaceURI && a.namespaceURI !== QNS && !/xmlns/.test(a.name); });
    return h + '<div class="pcicard"><p class="cantrun" style="margin:0">An old custom interaction (replaced by PCI in QTI 3). The editor cannot show or check it, so it keeps it <b>exactly as it is</b>.</p><dl><dt>Answer name</dt><dd><code>' + esc(attr(el, 'response-identifier')) + '</code></dd><dt>Own attributes</dt><dd>' + ns.map(function (a) { return '<code>' + esc(a.name + '="' + a.value + '"') + '</code>'; }).join(' ') + '</dd><dt>Content</dt><dd>' + el.children.length + ' element(s) in <code>' + esc(el.children[0] ? el.children[0].namespaceURI : '') + '</code></dd></dl><details><summary class="kbtn quiet" style="display:inline-flex">Show the XML</summary><pre class="xmlbox">' + esc(new XMLSerializer().serializeToString(el)) + '</pre></details></div><div class="ofoot"><span class="sum" aria-hidden="true">Kept unchanged · not scored by the editor</span></div></div>';
  }
  var mods = kids(el, 'qti-interaction-modules')[0], mk = kids(el, 'qti-interaction-markup')[0], data = dataAttrs(el);
  var modList = mods ? kids(mods, 'qti-interaction-module').map(function (m) { return attr(m, 'id') + ' (' + (attr(m, 'primary-path') || '?') + ')'; }) : [];
  var prompt = kids(el, 'qti-prompt')[0];
  h += (prompt ? '<p class="prompt ro">' + esc(prompt.textContent.trim()) + '</p>' : '') + '<div class="pcicard"><p class="cantrun" style="margin:0">' + svg('i-pci') + ' The editor cannot run this module. Students see what the module draws; check it in <b>Preview</b> (the player). Here you see and change what the module gets.</p><dl><dt>Interaction type</dt><dd><code>' + esc(attr(el, 'custom-interaction-type-identifier')) + '</code></dd><dt>Module</dt><dd>' + (attr(el, 'module') ? '<code>' + esc(attr(el, 'module')) + '</code>' : '—') + (modList.length ? ' · loads ' + modList.map(function (m) { return '<code>' + esc(m) + '</code>'; }).join(', ') : '') + '</dd><dt>Settings</dt><dd>' + (data.length ? data.map(function (d) { return '<code>' + esc(d[0].slice(5)) + '</code> ' + esc(d[1]); }).join(' · ') : 'none') + '</dd><dt>Variables passed</dt><dd>' + (kids(el, 'qti-template-variable').map(function (v) { return 'template <code>' + esc(attr(v, 'template-identifier')) + '</code>'; }).concat(kids(el, 'qti-context-variable').map(function (v) { return 'context <code>' + esc(attr(v, 'identifier')) + '</code>'; })).join(', ') || 'none') + '</dd></dl>' +
    '<div class="setlabel">Markup the module receives (shown, not run)</div><div class="markup" aria-label="Markup preview" role="group">' + (mk && mk.textContent.trim() ? esc(mk.textContent.trim().replace(/\s+/g, ' ')) : '<span class="muted">empty: the module draws everything</span>') + '</div></div>' +
    '<div class="ofoot"><span class="sum" aria-hidden="true">' + esc(pciSummary(o)) + '</span><button class="kbtn" type="button" data-a="pcisettings">' + svg('i-pci') + ' Settings…</button><button class="kbtn" type="button" data-a="try" aria-disabled="true" title="The editor cannot run PCI modules: use Preview">' + svg('i-play') + ' Try it</button></div></div>';
  return h;
}
function pciSummary(o) { var el = o.el, d = respDecl(attr(el, 'response-identifier')), cr = d && kids(d, 'qti-correct-response')[0]; return 'answer ' + (d ? attr(d, 'base-type') + ', ' + attr(d, 'cardinality') : 'not declared') + (cr ? ', correct ' + kids(cr, 'qti-value').map(function (v) { return v.textContent; }).join(', ') : ', no correct answer') + ' · ' + dataAttrs(el).length + ' settings'; }
function respDecl(id) { return Array.prototype.filter.call(CUR.opened.dom.documentElement.children, function (c) { return c.localName === 'qti-response-declaration' && attr(c, 'identifier') === id; })[0]; }
function openSample() {
  var existing = DOCS.filter(function (d) { return d.opened; })[0]; if (existing) { switchDoc(existing); return; }
  var dom = new DOMParser().parseFromString(PCI_SAMPLE, 'application/xml'), od = { dom: dom, objs: {}, byEl: new Map(), original: PCI_SAMPLE, changes: [] };
  Array.prototype.forEach.call(dom.getElementsByTagNameNS(QNS, 'qti-item-body')[0].children, function (el) { if (el.localName === 'qti-portable-custom-interaction' || el.localName === 'qti-custom-interaction') { var id = uid('x'); od.objs[id] = { id: id, type: el.localName === 'qti-custom-interaction' ? 'custom' : 'pci', el: el }; od.byEl.set(el, id); } });
  var d = { id: 'd4', title: 'Sharing a pizza', file: 'pizza-shading.xml', opened: od, objs: od.objs, blocks: null };
  DOCS.push(d); CUR = d; S.sel = null; render(); $('#tab-d4').focus();
  var pci = Object.keys(od.objs).map(function (k) { return od.objs[k]; }).filter(function (o) { return o.type === 'pci'; })[0];
  say('Opened pizza-shading.xml. It has a custom interaction (PCI) and an old custom interaction. ' + problems().length + ' problem(s); see the Problems list.');
  return pci;
}
function serializeOpened(d) {
  var s = new XMLSerializer().serializeToString(d.opened.dom).replace(/^<\?xml[^>]*\?>\n?/, ''), m = d.opened.original.match(/^<\?xml[^>]*\?>\n?/);
  return (m ? m[0] : '') + s + (/\n$/.test(d.opened.original) && !/\n$/.test(s) ? '\n' : '');
}
function change(o, what, fn) { S.undo = { doc: CUR.id, xml: serializeOpened(CUR), sel: o.id }; fn(); CUR.opened.changes.push(what); CUR.dirty = true; }

/* ================= insert ================= */
var galleryEl = null, lastCaret = null;
function openGallery(anchor) {
  closeGallery(false);
  var r = anchor.getBoundingClientRect(), wr = win.getBoundingClientRect(), dis = !!CUR.opened;
  galleryEl = document.createElement('div'); galleryEl.className = 'gallery'; galleryEl.setAttribute('role', 'menu'); galleryEl.setAttribute('aria-label', 'Insert question');
  galleryEl.style.left = (r.left - wr.left) + 'px'; galleryEl.style.top = (r.bottom - wr.top + 2) + 'px';
  var item = function (t) { var off = dis ? 'Not in an opened item in this prototype' : t === 'endatt' && !inPara() ? 'Put the cursor in a sentence first: the button sits in the text' : ''; return '<div role="menuitem" tabindex="-1" data-type="' + t + '"' + (off ? ' aria-disabled="true" data-why="' + esc(off) + '"' : '') + '>' + svg(TYPES[t].icon) + '<span>' + TYPES[t].name + '</span><small>' + esc(off || TYPES[t].sub) + '</small></div>'; };
  galleryEl.innerHTML = '<div role="group" aria-label="Other questions" style="display:contents"><div class="gh" aria-hidden="true">Other questions</div>' + ['slider', 'media', 'drawing', 'upload', 'endatt', 'pci'].map(item).join('') + '</div><div role="group" aria-label="Other" style="display:contents"><div class="gh" aria-hidden="true">Choose, order, write; on a picture (steps 3a, 3b)</div><div role="menuitem" tabindex="-1" aria-disabled="true" data-why="Designed in steps 3a and 3b">' + svg('i-choice') + '<span>15 more question types…</span><small>steps 3a, 3b</small></div></div>';
  win.appendChild(galleryEl);
  var items = $$('[role=menuitem]', galleryEl); items[0].focus();
  var pick = function (it) { if (it.getAttribute('aria-disabled') === 'true') { say(it.dataset.why + '.'); return; } closeGallery(false); insert(it.dataset.type); };
  galleryEl.addEventListener('keydown', function (e) { var i = items.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); items[(i + 1) % items.length].focus(); } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); } else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); } else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); } else if (e.key === 'Enter') { e.preventDefault(); pick(document.activeElement); } else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closeGallery(true); } });
  galleryEl.addEventListener('click', function (e) { var it = e.target.closest('[role=menuitem]'); if (it) pick(it); });
}
function closeGallery(back) { if (galleryEl) { galleryEl.remove(); galleryEl = null; if (back) $('#insq').focus(); } }
document.addEventListener('selectionchange', function () { var s = getSelection(); if (s.rangeCount && page.contains(s.anchorNode)) lastCaret = s.getRangeAt(0).cloneRange(); });
function caretBlock() { var n = lastCaret && lastCaret.startContainer; n = n && (n.nodeType === 1 ? n : n.parentElement); return n && page.contains(n) ? n.closest('[data-b]') : null; }
function inPara() { var b = caretBlock(); return !!(b && b.tagName === 'P' && !CUR.opened); }
function curBlockIndex() { var b = caretBlock(); return b ? CUR.blocks.findIndex(function (x) { return x.id === b.dataset.b; }) : CUR.blocks.length - 1; }
function place(o, bi) {
  var b = CUR.blocks[bi];
  if (b && b.k === 'p' && !b.html.replace(/<[^>]+>/g, '').trim()) CUR.blocks.splice(bi, 1, { k: 'obj', id: o.id }); else CUR.blocks.splice(bi + 1, 0, { k: 'obj', id: o.id });
  var oi = CUR.blocks.findIndex(function (x) { return x.id === o.id; }); if (!CUR.blocks[oi + 1] || CUR.blocks[oi + 1].k !== 'p') CUR.blocks.splice(oi + 1, 0, { k: 'p', id: uid('b'), html: '' });
  S.sel = o.id; render(); focusAt(o, 'prompt');
}
function insert(type) {
  var bi = curBlockIndex(), back = caretBlock() || $('#insq');
  if (type === 'slider') { var o = create(CUR, 'slider'); place(o, bi); say('Slider inserted. Type the prompt. Then Tab to the slider: move it to the correct value, or press Ctrl+Enter where it is.'); return; }
  if (type === 'upload') { var u = create(CUR, 'upload'); place(u, bi); say('Upload inserted. Students may upload one file of any type. Choose the allowed types in Properties. Scored by a person.'); return; }
  if (type === 'media') { pickMedia(back, function (m) { var o = create(CUR, 'media', m); place(o, bi); say('Audio inserted: ' + m.name + '. Students may play it as often as they like. Add subtitles with Subtitles…'); }); return; }
  if (type === 'drawing') { pickPicture(back, function (p) { var o = create(CUR, 'drawing', p); place(o, bi); say('Drawing inserted on ' + q(p.alt) + '. Scored by a person; add scorer instructions with the button below it.'); }); return; }
  if (type === 'endatt') { insertEndAttempt(); return; }
  if (type === 'pci') { newPci(back, bi); return; }
}
/* the button sits in the sentence at the cursor; "Show a hint" also adds the hint block, the outcome and the rule in one step */
function insertEndAttempt() {
  var r = lastCaret, host = caretBlock(); if (!host || host.tagName !== 'P') { say('Put the cursor in a sentence first.'); return; }
  snapshot();
  var o = create(CUR, 'endatt'); CUR.rid--; if (CUR.objs && Object.keys(CUR.objs).some(function (k) { return k !== o.id && CUR.objs[k].rid === 'HINTREQUEST'; })) o.rid = uid('HINTREQUEST_');
  var span = document.createElement('span'); span.setAttribute('data-obj', o.id); r.collapse(false); r.insertNode(span);
  var b = CUR.blocks.filter(function (x) { return x.id === host.dataset.b; })[0]; b.html = stripChips(host);
  var bi = CUR.blocks.indexOf(b), wasAdaptive = CUR.adaptive;
  CUR.blocks.splice(bi + 1, 0, { k: 'feedback', id: uid('b'), html: '', btn: o.title, obj: o.id }); CUR.adaptive = true;
  S.sel = o.id; render(); openChipEditor(o);
  say('Button ' + q(o.title) + ' inserted, with an empty hint block after the sentence.' + (wasAdaptive ? ' The item is adaptive, so students can try again after the hint.' : ' The item is now adaptive, so students can try again after the hint.'));
}
function stripChips(el) { var c = el.cloneNode(true); $$('[data-obj]', c).forEach(function (x) { var s = document.createElement('span'); s.setAttribute('data-obj', x.dataset.obj); x.replaceWith(s); }); return c.innerHTML.replace(/<br>$/, ''); }
function focusAt(o, key) { var el = objEl(o.id) || page; var t = key === 'prompt' ? $('.prompt[contenteditable]', el) : key === 'obj' ? el : $(key, el); (t || el).focus(); if (t && t.isContentEditable) { var r = document.createRange(); r.selectNodeContents(t); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); } }

/* ================= dialogs: media, picture, subtitles, new PCI ================= */
var scrim = $('#scrim');
function dialog(title, body, okLabel, onOk, returnTo) {
  var back = returnTo || document.activeElement;
  scrim.innerHTML = '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">' + title + '</div><div class="db">' + body + '</div><div class="df"><button class="btn primary" type="button" id="dlg-ok">' + okLabel + '</button><button class="btn" type="button" id="dlg-cancel">Cancel</button></div></div>';
  scrim.hidden = false;
  function close(ok) { if (ok && onOk() === false) return; scrim.hidden = true; scrim.innerHTML = ''; if ((!ok || document.activeElement === document.body) && back && document.contains(back)) back.focus(); }
  $('#dlg-ok').onclick = function () { close(true); }; $('#dlg-cancel').onclick = function () { close(false); };
  scrim.onkeydown = function (e) { if (e.key === 'Enter' && !/^(BUTTON|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'file') { e.preventDefault(); close(true); return; } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); } if (e.key === 'Tab') { var f = $$('select, input, textarea, button', scrim).filter(function (z) { return !z.disabled; }), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } };
  ($('input[type=radio]:checked', scrim) || $('select, input, textarea', scrim) || $('#dlg-ok')).focus();
}
function pickMedia(back, cb) {
  dialog('Choose audio or video', '<fieldset style="border:0;margin:0;padding:0"><legend class="muted" style="padding:0;margin-bottom:4px">From the package</legend>' + PKG_MEDIA.map(function (m, i) { return '<label class="chkl" style="display:flex"><input type="radio" name="pm" value="' + i + '"' + (i ? '' : ' checked') + '>' + esc(m.name) + ' <span class="muted">(' + esc(m.info) + ')</span></label>'; }).join('') + '</fieldset>' +
    '<div class="field"><label for="pm-file">From disk</label><input id="pm-file" type="file" accept="audio/*,video/*"></div><p class="muted" style="margin:0">Subtitles, captions and a transcript are added after this; the question shows a warning until there are any.</p>', 'Use this file', function () {
    var f = $('#pm-file').files[0];
    if (f) { cb({ src: 'media/' + f.name.replace(/[^\w.-]/g, '_'), type: f.type || 'audio/mpeg', kind: /^video/.test(f.type) ? 'video' : 'audio', name: f.name, info: f.type }); return true; }
    cb(Object.assign({}, PKG_MEDIA[+$('input[name=pm]:checked', scrim).value])); return true;
  }, back);
}
/* ADR 0027 (taken from 3b A): a picture students answer on always has a description; no "decorative" */
function pickPicture(back, cb, cur) {
  cur = cur || {};
  dialog(cur.src ? 'Change the picture' : 'Choose the picture students draw on', '<fieldset style="border:0;margin:0;padding:0"><legend class="muted" style="padding:0;margin-bottom:4px">From the package</legend><ul class="pickl">' + PKG_PIC.map(function (p) { return '<li><label><img src="' + p.src + '" alt=""><span><input type="radio" name="pk" value="' + p.src + '" checked> ' + p.name + '</span><span class="muted">' + p.w + ' × ' + p.h + '</span></label></li>'; }).join('') + '</ul></fieldset>' +
    '<div class="field"><label for="pk-file">From disk</label><input id="pk-file" type="file" accept="image/*"></div>' +
    '<div class="field top"><label for="pk-alt">Description</label><textarea class="ta" id="pk-alt" aria-describedby="pk-alt-help pk-alt-err" aria-required="true">' + esc(cur.alt || '') + '</textarea><span class="err" id="pk-alt-err" role="alert"></span><span class="help" id="pk-alt-help">What students who cannot see the picture need to know. Required: students work on this picture (ALT-01).</span></div>', 'Use picture', function () {
    var alt = $('#pk-alt').value.trim();
    if (!alt) { $('#pk-alt').setAttribute('aria-invalid', 'true'); $('#pk-alt-err').textContent = 'Describe the picture first. Students work on it, so it is never only decoration.'; $('#pk-alt').focus(); return false; }
    var f = $('#pk-file').files[0], p = PKG_PIC[0];
    cb(f ? { src: 'media/' + f.name.replace(/[^\w.-]/g, '_'), alt: alt, w: 480, h: 320 } : { src: p.src, alt: alt, w: p.w, h: p.h }); return true;
  }, back);
}
function addTrack(o, back) {
  dialog('Add subtitles or captions', '<div class="field"><label for="tr-kind">Kind</label><select class="sel" id="tr-kind">' + Object.keys(KINDS).map(function (k) { return '<option value="' + k + '">' + KINDS[k] + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label for="tr-file">File (WebVTT)</label><select class="sel" id="tr-file">' + PKG_TRACK.map(function (t) { return '<option value="' + t.src + '" data-lang="' + t.lang + '">' + t.name + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label for="tr-lang">Language</label><select class="sel" id="tr-lang">' + Object.keys(LANGS).map(function (l) { return '<option value="' + l + '">' + LANGS[l] + ' (' + l + ')</option>'; }).join('') + '</select><span class="help">Players name the track after its kind and language. The editor never uses the track\'s <code>label</code> as its name (ADR 0019).</span></div>' +
    '<div class="field"><span></span><label class="chkl"><input type="checkbox" id="tr-def"' + (o.tracks.length ? '' : ' checked') + '>On by default</label></div>', 'Add', function () {
    o.tracks.push({ kind: $('#tr-kind').value, src: $('#tr-file').value, lang: $('#tr-lang').value, def: $('#tr-def').checked }); rerender(o, '[data-a="addtrack"]');
    var t = o.tracks[o.tracks.length - 1]; say(KINDS[t.kind] + ' in ' + (LANGS[t.lang] || t.lang) + ' added.'); checkPaths(); return true;
  }, back);
  var syncLang = function () { var opt = $('#tr-file').selectedOptions[0]; if (opt) $('#tr-lang').value = opt.dataset.lang; }; $('#tr-file').addEventListener('change', syncLang); syncLang();
}
function newPci(back, bi) {
  dialog('Insert a custom interaction (PCI)', '<p class="muted" style="margin:0">A PCI is a small program in the package. The editor cannot run it; it keeps its settings and shows students\' view in Preview.</p>' +
    '<div class="field"><label for="np-urn">Interaction type</label><input class="inp" id="np-urn" value="urn:example:pci:" spellcheck="false" aria-describedby="np-urn-h"><span class="help" id="np-urn-h">The name the module answers to, usually a URN (custom-interaction-type-identifier).</span></div>' +
    '<div class="field"><label for="np-mod">Module file</label><select class="sel" id="np-mod"><option value="modules/shading.js">modules/shading.js</option><option value="modules/likert.js">modules/likert.js</option></select></div>', 'Insert', function () {
    var urn = $('#np-urn').value.trim(); if (!/^[a-z][\w+.-]*:\S+$/i.test(urn) || /:$/.test(urn)) { $('#np-urn').setAttribute('aria-invalid', 'true'); $('#np-urn').focus(); say('Give the interaction type as a URI, for example urn:example:pci:shading.'); return false; }
    var m = $('#np-mod').value, id = m.replace(/^.*\//, '').replace(/\.js$/, '').replace(/[^\w]/g, '_');
    var o = create(CUR, 'pcinew'); o.type = 'pcinew'; o.urn = urn; o.mod = id; o.path = m; o.data = []; o.bt = 'identifier'; o.card = 'single'; o.correct = '';
    place(o, bi); say('Custom interaction inserted with module ' + id + '. Add its settings in Properties.'); return true;
  }, back);
}
TYPES.pcinew = { name: 'Custom interaction (PCI)', icon: 'i-pci', qti: 'qti-portable-custom-interaction' };
HUMAN.pcinew = false;

/* ================= the slider key ================= */
function setKey(o, which, v, announce) {
  v = num(clamp(Math.round((v - o.lower) / o.step) * o.step + o.lower, o.lower, o.upper));
  if (which === 'key') o.key = v; else if (which === 'lo') { o.lo = v; if (o.hi == null || o.hi < v) o.hi = v; } else { o.hi = v; if (o.lo == null || o.lo > v) o.lo = v; }
  rerender(o, '[data-th="' + which + '"]');
  if (announce !== false) say((which === 'key' ? 'Correct value ' : which === 'lo' ? 'Correct from ' : 'Correct to ') + v + '.' + (o.keyMode === 'range' ? ' Correct: ' + o.lo + ' to ' + o.hi + '.' : ''));
  checkPaths();
}
function thumbVal(o, which) { var v = which === 'key' ? o.key : which === 'lo' ? o.lo : o.hi; return v == null ? num(o.lower + Math.round((o.upper - o.lower) / o.step / 2) * o.step) : v; }
var drag = null;
page.addEventListener('pointerdown', function (e) {
  var th = e.target.closest('.thumb'), sl = e.target.closest('.sl'); if (!sl) return; var o = objOf(sl); if (!o || S.tries[o.id]) return;
  e.preventDefault(); var which = th ? th.dataset.th : (o.keyMode === 'range' ? 'hi' : 'key'); drag = { o: o, which: which, sl: sl };
  moveDrag(e);
});
function moveDrag(e) { var r = drag.sl.getBoundingClientRect(), f = clamp((e.clientX - r.left) / r.width, 0, 1); if (drag.o.reverse) f = 1 - f; setKey(drag.o, drag.which, drag.o.lower + f * (drag.o.upper - drag.o.lower), false); drag.sl = $('.sl', objEl(drag.o.id)); }
document.addEventListener('pointermove', function (e) { if (drag) moveDrag(e); });
document.addEventListener('pointerup', function () { if (drag) { var o = drag.o; say('Correct ' + (o.keyMode === 'range' ? 'range ' + o.lo + ' to ' + o.hi : 'value ' + o.key) + '.'); drag = null; } });

/* ================= keyboard ================= */
page.addEventListener('keydown', function (e) {
  var k = e.key, t = e.target, o = objOf(t), mod = e.ctrlKey || e.metaKey;
  if (e.ctrlKey && e.shiftKey && k === 'F2') { var oo = o || (S.sel && findObj(S.sel)); if (oo) { e.preventDefault(); if (S.tries[oo.id]) endTry(oo); else startTry(oo); } return; }
  if (o && S.tries[o.id]) { tryKeys(o, e); return; }
  if (t.classList.contains('thumb') && o) {
    var which = t.dataset.th, cur = thumbVal(o, which), big = Math.max(o.step, (o.upper - o.lower) / 10), dir = o.reverse ? -1 : 1, v = null;
    if (k === 'ArrowRight' || k === 'ArrowUp') v = cur + o.step * dir; if (k === 'ArrowLeft' || k === 'ArrowDown') v = cur - o.step * dir;
    if (k === 'PageUp') v = cur + big; if (k === 'PageDown') v = cur - big; if (k === 'Home') v = o.lower; if (k === 'End') v = o.upper;
    if (k === 'Enter' && mod) v = cur;
    if (v != null) { e.preventDefault(); setKey(o, which, v); return; }
    if (k === 'Escape') { e.preventDefault(); selectObj(o); return; }
    return;
  }
  if (o && t.classList.contains('obj')) {
    if (k === 'Enter') { e.preventDefault(); S.sel = o.id; if (o.type === 'pci' || o.type === 'custom') { renderProps(); var f = $('#pb-p input, #pb-p select, #pb-p button'); if (f) f.focus(); say('Settings of ' + TYPES[o.type].name + ' in Properties. F6 back to the page.'); } else focusAt(o, 'prompt'); return; }
    if ((e.shiftKey && k === 'F10') || k === 'ContextMenu') { e.preventDefault(); objMenu(o, t); return; }
    if (k === 'Delete' && !CUR.opened) { e.preventDefault(); deleteObj(o); return; }
    return;
  }
  var inField = t.isContentEditable && t !== page;
  if (inField && !o && k === 'Enter' && t.dataset.b && t.tagName === 'P') { e.preventDefault(); splitPara(t); return; }
  if (o && k === 'Escape' && !t.classList.contains('obj')) { e.preventDefault(); selectObj(o); return; }
  if (inField && o && t.dataset.f === 'prompt' && k === 'Enter') { e.preventDefault(); var oe = objEl(o.id), nx = $('.thumb', oe) || $('audio', oe) || $('[data-a]', oe); if (nx) nx.focus(); return; }
  var chip = t.closest && t.closest('.ehint');
  if (chip && (k === 'Enter' || k === ' ')) { e.preventDefault(); S.sel = chip.dataset.obj; renderProps(); openChipEditor(CUR.objs[chip.dataset.obj]); return; }
  if (chip && k === 'Delete') { e.preventDefault(); deleteObj(CUR.objs[chip.dataset.obj]); return; }
});
function findObj(id) { return (CUR.objs || {})[id]; }
function selectObj(o) { S.sel = o.id; renderProps(); var el = objEl(o.id) || page.querySelector('[data-obj="' + o.id + '"]'); if (el) el.focus(); say(TYPES[o.type].name + ' selected. ' + (o.el ? pciSummary(o) : plainSummary(o)) + '. Enter to edit, Shift+F10 for actions.'); }
function splitPara(host) {
  var sel = getSelection(); if (!sel.rangeCount) return; var r = sel.getRangeAt(0); r.deleteContents();
  var tail = document.createRange(); tail.setStart(r.endContainer, r.endOffset); tail.setEnd(host, host.childNodes.length);
  var tmp = document.createElement('div'); tmp.appendChild(tail.extractContents());
  var bi = CUR.blocks.findIndex(function (b) { return b.id === host.dataset.b; }); CUR.blocks[bi].html = stripChips(host);
  var nb = { k: 'p', id: uid('b'), html: stripChips(tmp) }; CUR.blocks.splice(bi + 1, 0, nb); render();
  var el = page.querySelector('[data-b="' + nb.id + '"]'); el.focus(); var c = document.createRange(); c.setStart(el, 0); c.collapse(true); sel.removeAllRanges(); sel.addRange(c);
}
function rerender(o, focusSel) {
  var el = objEl(o.id); if (!el) { render(); } else { var t = document.createElement('div'); t.innerHTML = CUR.opened ? pciHtml(o) : objHtml(o); el.replaceWith(t.firstChild); }
  renderProblems(); renderProps(true); renderCtx(); checkPaths();
  if (focusSel) { var n = objEl(o.id); var f = focusSel === 'obj' ? n : n && $(focusSel, n); (f || n || page).focus(); }
}
function snapshot() { S.undo = { doc: CUR.id, json: JSON.stringify({ blocks: CUR.blocks, objs: CUR.objs, adaptive: CUR.adaptive, external: CUR.external, maxPts: CUR.maxPts, rid: CUR.rid }), sel: S.sel }; }
function deleteObj(o) {
  snapshot(); var inl = TYPES[o.type].inline;
  if (inl) { CUR.blocks.forEach(function (b) { if (b.html) b.html = b.html.replace('<span data-obj="' + o.id + '"></span>', ''); }); CUR.blocks = CUR.blocks.filter(function (b) { return b.obj !== o.id; }); }
  var i = CUR.blocks.findIndex(function (b) { return b.id === o.id; }); if (i >= 0) CUR.blocks.splice(i, 1);
  delete CUR.objs[o.id]; S.sel = null; render(); var nb = CUR.blocks[Math.max(0, Math.min(i < 0 ? 0 : i, CUR.blocks.length - 1))]; (page.querySelector('[data-b="' + nb.id + '"]') || page).focus();
  say(TYPES[o.type].name + ' deleted with its answer variable ' + o.rid + (inl && o.does === 'hint' ? ' and its hint block' : '') + '. Ctrl+Z restores it.');
}

/* ================= inline editor for the end-attempt button ================= */
var pop = null, popFor = null;
function closePop(back) { if (pop) { pop.remove(); pop = null; if (back && popFor) { var c = page.querySelector('[data-obj="' + popFor + '"]'); if (c) c.focus(); } } }
function openChipEditor(o) {
  closePop(false); popFor = o.id; var c = page.querySelector('[data-obj="' + o.id + '"]'), r = c.getBoundingClientRect(), wr = win.getBoundingClientRect();
  pop = document.createElement('div'); pop.className = 'pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Button that ends the attempt');
  pop.style.left = Math.min(r.left - wr.left, wr.width - 360) + 'px'; pop.style.top = (r.bottom - wr.top + 6) + 'px';
  pop.innerHTML = '<h3>Button that ends the attempt</h3><div class="field"><label for="ea-title">Button text</label><input class="inp" id="ea-title" value="' + esc(o.title) + '" aria-describedby="ea-title-h"><span class="help" id="ea-title-h">Students see and hear this (title).</span></div>' +
    '<div class="field"><span></span><label class="chkl"><input type="checkbox" id="ea-count"' + (o.count ? ' checked' : '') + '>Counts as an attempt</label><span class="help">Off: pressing it does not use up one of the student\'s attempts (count-attempt, ADR 0011).</span></div>' +
    '<div class="field top"><span id="ea-does-l">When pressed</span><div role="radiogroup" aria-labelledby="ea-does-l"><label class="chkl" style="display:flex"><input type="radio" name="ea-does" value="hint"' + (o.does === 'hint' ? ' checked' : '') + '>Show a hint (the block after the sentence)</label><label class="chkl" style="display:flex"><input type="radio" name="ea-does" value="none"' + (o.does !== 'hint' ? ' checked' : '') + '>Nothing yet: set it up in Feedback (step 5)</label></div></div>' +
    '<p class="muted" style="margin:4px 0 0">' + (CUR.adaptive ? 'This item is adaptive: after the hint students can answer again.' : 'Not adaptive: pressing the button ends the item.') + ' Answer: <code>' + o.rid + '</code> is true when pressed.</p>' +
    '<div class="tryzone"><span>Try it</span><button class="btn" type="button" data-pa="try">' + esc(o.title) + '</button><span id="ea-res" role="status"></span></div><div class="row2"><button class="btn primary" type="button" data-pa="done">Done</button></div>';
  win.appendChild(pop); $('#ea-title', pop).focus(); $('#ea-title', pop).select();
  pop.addEventListener('input', function (e) { if (e.target.id === 'ea-title') { o.title = e.target.value; CUR.blocks.forEach(function (b) { if (b.obj === o.id) b.btn = o.title; }); refreshChip(o); } });
  pop.addEventListener('change', function (e) {
    if (e.target.id === 'ea-count') { o.count = e.target.checked; say(o.count ? 'Counts as an attempt.' : 'Does not count as an attempt.'); }
    if (e.target.name === 'ea-does') { snapshot(); o.does = e.target.value; var has = CUR.blocks.some(function (b) { return b.obj === o.id; });
      if (o.does === 'hint' && !has) { var bi = CUR.blocks.findIndex(function (b) { return b.html && b.html.indexOf('data-obj="' + o.id + '"') >= 0; }); CUR.blocks.splice(bi + 1, 0, { k: 'feedback', id: uid('b'), html: '', btn: o.title, obj: o.id }); CUR.adaptive = true; }
      if (o.does !== 'hint') CUR.blocks = CUR.blocks.filter(function (b) { return b.obj !== o.id; });
      refreshPage(); say(o.does === 'hint' ? 'Hint block added after the sentence.' : 'Hint block removed. Ctrl+Z brings it back.'); }
  });
  pop.addEventListener('click', function (e) { var b = e.target.closest('[data-pa]'); if (!b) return; if (b.dataset.pa === 'done') { closePop(true); checkPaths(); } if (b.dataset.pa === 'try') { var r2 = 'Attempt ends · ' + o.rid + ' = true' + (o.does === 'hint' ? ' · FEEDBACK = HINT: the hint is shown' + (CUR.adaptive ? ', and the student can answer again' : '') : '') + (o.count ? '' : ' · not counted as an attempt'); $('#ea-res', pop).textContent = r2; say(r2); done('try'); } });
  pop.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePop(true); checkPaths(); } if (e.key === 'Tab') { var fs = $$('input, button', pop), a = fs[0], z = fs[fs.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });
}
function refreshChip(o) { var c = page.querySelector('[data-obj="' + o.id + '"]'); if (c) { var t = document.createElement('span'); t.innerHTML = chipHtml(o); c.replaceWith(t.firstChild); } $$('.blockx[aria-label^="Hint"]', page).forEach(function (bx) { bx.setAttribute('aria-label', 'Hint, shown after students press ' + q(o.title)); var tb = $('.otab', bx); if (tb) tb.firstChild.nextSibling.textContent = 'Hint · shown after students press ' + q(o.title); }); renderProblems(); }
function refreshPage() { var a = document.activeElement, id = a && a.id; render(); if (id && document.getElementById(id)) document.getElementById(id).focus(); }
document.addEventListener('mousedown', function (e) { if (pop && !pop.contains(e.target) && !e.target.closest('.ehint')) closePop(false); if (galleryEl && !galleryEl.contains(e.target) && !e.target.closest('#insq, #menu-insert')) closeGallery(false); });

/* ================= clicks and edits ================= */
page.addEventListener('click', function (e) {
  var btn = e.target.closest('button'); if (btn && page.contains(btn) && document.activeElement !== btn) btn.focus(); // R8
  var a = e.target.closest('[data-a]'), t = e.target.closest('[data-t]'), o = objOf(e.target);
  if (t && o) { tryAction(o, t.dataset.t, t); return; }
  var ch = e.target.closest('.ehint'); if (ch) { S.sel = ch.dataset.obj; renderProps(); openChipEditor(CUR.objs[ch.dataset.obj]); return; }
  if (!a || !o) { if (o && !e.target.closest('[contenteditable="true"], .thumb, audio, summary')) { S.sel = o.id; renderProps(); renderCtx(); $$('.obj', page).forEach(function (x) { x.classList.toggle('is-sel', x.dataset.obj === o.id); }); } return; }
  if (a.getAttribute('aria-disabled') === 'true') { say((a.title || 'Not available') + '.'); return; }
  var act = a.dataset.a;
  if (act === 'try') startTry(o);
  if (act === 'keymode') { o.keyMode = a.dataset.v; if (o.keyMode === 'range' && o.lo == null && o.key != null) { o.lo = o.key; o.hi = o.key; } rerender(o, '[data-a="keymode"][data-v="' + o.keyMode + '"]'); say(o.keyMode === 'range' ? 'Correct answer is a range. Two thumbs: from and to.' : 'Correct answer is one value.'); }
  if (act === 'addtrack') addTrack(o, a);
  if (act === 'deltrack') { snapshot(); var tr = o.tracks.splice(+a.dataset.i, 1)[0]; rerender(o, '[data-a="addtrack"]'); say(KINDS[tr.kind] + ' removed. Ctrl+Z brings it back.'); }
  if (act === 'rubric') addRubric(o);
  if (act === 'scoring') status('Opens Scoring for this item (step 4): points, rubric, who scores.');
  if (act === 'pcisettings') { S.sel = o.id; renderProps(); var f = $('#pb-p input, #pb-p select'); if (f) f.focus(); }
});
page.addEventListener('keydown', function (e) { var a = e.target.closest && e.target.closest('[data-a="keymode"]'); if (!a || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return; e.preventDefault(); var o = objOf(a); a.dataset.v = o.keyMode === 'value' ? 'range' : 'value'; a.click(); });
page.addEventListener('input', function (e) {
  var f = e.target, o = objOf(f);
  if (f.dataset.f === 'rubric' || f.dataset.f === 'fbk') { CUR.blocks.filter(function (b) { return b.id === f.dataset.b; })[0].html = f.innerHTML.replace(/<br>$/, ''); renderProblems(); return; }
  if (!o) { var b = CUR.blocks && CUR.blocks.filter(function (x) { return x.id === f.dataset.b; })[0]; if (b) b.html = stripChips(f); return; }
  if (f.dataset.f === 'prompt') o.prompt = f.textContent;
});
page.addEventListener('focusin', function (e) { var o = objOf(e.target); if (o && S.sel !== o.id && !S.tries[o.id]) { S.sel = o.id; renderProps(true); renderCtx(); $$('.obj', page).forEach(function (x) { x.classList.toggle('is-sel', x.dataset.obj === o.id); }); } });
/* external scoring is one item-level choice: drawing, upload (and extended text in 3a) share it */
function addRubric(o) {
  var ex = CUR.blocks.filter(function (b) { return b.k === 'rubric'; })[0];
  if (!ex) { snapshot(); var i = CUR.blocks.findIndex(function (b) { return b.id === o.id; }); ex = { k: 'rubric', id: uid('b'), html: '' }; CUR.blocks.splice(i + 1, 0, ex); render(); say('Instructions for the scorer added after the question. Students do not see them.'); }
  var t = $('.txt[data-b="' + ex.id + '"]', page); t.focus(); checkPaths();
}
function objMenu(o, el) {
  var items = [['Edit', 'Enter', 'edit'], ['Try it', 'Ctrl+Shift+F2', 'try', o.type === 'pci' || o.type === 'custom']];
  if (!CUR.opened) items.push(['Delete', 'Del', 'del']);
  menuAt(el, TYPES[o.type].name + ' actions', items, function (m) { if (m === 'edit') { el.focus(); el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); } if (m === 'try') startTry(o); if (m === 'del') deleteObj(o); }, function () { el.focus(); });
}
var mpop = null;
function menuAt(anchor, label, items, onAct, back) {
  if (mpop) mpop.remove(); var r = anchor.getBoundingClientRect(), wr = win.getBoundingClientRect();
  mpop = document.createElement('ul'); mpop.className = 'rowmenu'; mpop.setAttribute('role', 'menu'); mpop.setAttribute('aria-label', label);
  mpop.style.left = Math.min(r.left - wr.left + 10, wr.width - 260) + 'px'; mpop.style.top = (Math.min(r.bottom, wr.bottom - 200) - wr.top + 2) + 'px';
  mpop.innerHTML = items.map(function (x) { return '<li role="menuitem" tabindex="-1" data-m="' + x[2] + '"' + (x[3] ? ' aria-disabled="true"' : '') + '><span>' + x[0] + '</span><span class="sc">' + (x[1] || '') + '</span></li>'; }).join('');
  win.appendChild(mpop); var lis = $$('[role=menuitem]', mpop); lis[0].focus();
  var close = function () { if (mpop) { mpop.remove(); mpop = null; } };
  mpop.addEventListener('keydown', function (e) { var i = lis.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); lis[(i + (e.key === 'ArrowDown' ? 1 : -1) + lis.length) % lis.length].focus(); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); lis[e.key === 'Home' ? 0 : lis.length - 1].focus(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); var li = lis[i]; close(); if (li.getAttribute('aria-disabled') === 'true') { back(); say('Not available.'); return; } onAct(li.dataset.m); } else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(); back(); } });
  mpop.addEventListener('click', function (e) { var li = e.target.closest('[role=menuitem]'); if (li) { close(); if (li.getAttribute('aria-disabled') !== 'true') onAct(li.dataset.m); else back(); } });
}

/* ================= Try it ================= */
function startTry(o) {
  if (o.type === 'pci' || o.type === 'custom') { say('The editor cannot run this interaction. Use Preview (the player) to try it.'); return; }
  if (o.type === 'endatt') { openChipEditor(o); var b = $('[data-pa="try"]', pop); if (b) b.focus(); return; }
  S.tries[o.id] = { plays: 0, value: null, file: null }; rerender(o, null); var el = objEl(o.id); ($('[data-tfocus]', el) || $('[data-t="check"]', el)).focus(); say('Trying ' + TYPES[o.type].name + ' as a student. Esc returns to editing.');
}
function endTry(o) { delete S.tries[o.id]; rerender(o, 'obj'); say('Back to editing.'); }
function tryHtml(o) {
  var t = S.tries[o.id], h = '<div style="font:12px var(--qe-font-ui);color:var(--qe-page-muted);margin-bottom:6px">Try it — answer as a student. Esc or Back to editing returns.</div>' + (o.prompt ? '<p class="prompt">' + esc(o.prompt) + '</p>' : '');
  if (o.type === 'slider') { var v = t.value == null ? (o.start != null ? o.start : o.lower) : t.value; h += '<label class="chkl" style="display:flex;gap:10px"><span>Your answer</span><input type="range" data-tfocus="1" data-t="range" min="' + o.lower + '" max="' + o.upper + '" step="' + o.step + '" value="' + v + '" style="flex:1' + (o.reverse ? ';direction:rtl' : '') + '"><output id="tv-' + o.id + '">' + v + '</output></label>'; }
  if (o.type === 'media') h += '<div class="player"><button class="btn" type="button" data-tfocus="1" data-t="play"' + (o.maxPlays && t.plays >= o.maxPlays ? ' disabled' : '') + '>' + svg('i-play') + ' Play ' + esc(o.media.name) + '</button><span role="status">Played ' + t.plays + (o.maxPlays ? ' of ' + o.maxPlays : '') + ' time' + (t.plays === 1 ? '' : 's') + (o.maxPlays && t.plays >= o.maxPlays ? '. No more plays.' : '') + '</span></div>';
  if (o.type === 'drawing') h += '<div class="drawwrap" style="width:' + Math.min(o.img.w, 560) + 'px"><img src="' + esc(o.img.src) + '" alt="' + esc(o.img.alt) + '" width="' + o.img.w + '" height="' + o.img.h + '"><canvas data-tfocus="1" tabindex="0" width="' + o.img.w + '" height="' + o.img.h + '" role="application" aria-roledescription="drawing area" aria-label="Draw on the picture. Mouse: drag. Keyboard: arrows move the pen, Space puts it down or lifts it."></canvas></div>';
  if (o.type === 'upload') h += '<div class="field"><label for="tu-' + o.id + '">Your file</label><input type="file" id="tu-' + o.id + '" data-tfocus="1" data-t="file"' + (o.types.length ? ' accept="' + o.types.join(',').replace(/ /g, ',') + '"' : '') + '></div>';
  h += '<div class="ofoot"><button class="btn primary" type="button" data-t="check">Check answer</button>' + (o.type === 'slider' ? '<button class="btn" type="button" data-t="fill">Fill in the correct answer</button>' : '') + '<span class="tryres" id="tryres-' + o.id + '" role="status">' + (t.res || '') + '</span><span style="flex:1"></span><button class="btn" type="button" data-t="back">Back to editing</button></div>';
  return h;
}
function tryAction(o, a, el) {
  var t = S.tries[o.id], res = function (r) { t.res = r; var x = $('#tryres-' + o.id); if (x) x.textContent = r; say(r); done('try'); };
  if (a === 'back') { endTry(o); return; }
  if (a === 'play') { if (o.maxPlays && t.plays >= o.maxPlays) return; t.plays++; rerender(o, null); var b = $('[data-t="play"]', objEl(o.id)); (b && !b.disabled ? b : $('[data-t="check"]', objEl(o.id))).focus(); say('Playing. Played ' + t.plays + (o.maxPlays ? ' of ' + o.maxPlays : '') + ' times.'); return; }
  if (a === 'fill') { t.value = o.keyMode === 'range' ? o.lo : o.key; rerender(o, '[data-t="fill"]'); a = 'check'; }
  if (a === 'check') {
    if (o.type === 'slider') { var inp = $('input[data-t=range]', objEl(o.id)), v = +inp.value; t.value = v; var ok = o.keyMode === 'range' ? (o.lo != null && v >= o.lo && v <= o.hi) : v === o.key; res('Answer ' + v + ' · Score ' + (ok ? 1 : 0) + ' of 1 · ' + (ok ? 'correct' : 'not correct')); }
    if (o.type === 'media') res('Response: ' + t.plays + ' (number of plays) · not scored');
    if (o.type === 'drawing') res('Response: a picture file of the drawing (' + (t.strokes || 0) + ' line' + (t.strokes === 1 ? '' : 's') + ') · scored by ' + (CUR.external === 'externalMachine' ? 'another system' : 'a person') + ': no automatic score');
    if (o.type === 'upload') { var f = $('input[data-t=file]', objEl(o.id)).files[0]; res(f ? 'Response: ' + f.name + ' (' + (f.type || 'unknown type') + ')' + (o.types.length && o.types.join(' ').split(' ').indexOf(f.type) < 0 ? ' · this type is not allowed' : '') + ' · scored by a person' : 'No file chosen · scored by a person'); }
  }
}
page.addEventListener('input', function (e) { if (e.target.dataset && e.target.dataset.t === 'range') { var o = objOf(e.target); $('#tv-' + o.id).textContent = e.target.value; } });
function tryKeys(o, e) {
  if (e.key === 'Escape') { e.preventDefault(); endTry(o); return; }
  if (e.target.tagName === 'CANVAS') { var t = S.tries[o.id], c = e.target, d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key]; t.pen = t.pen || [c.width / 2, c.height / 2];
    if (e.key === ' ') { e.preventDefault(); t.down = !t.down; if (t.down) t.strokes = (t.strokes || 0) + 1; say(t.down ? 'Pen down at ' + t.pen.map(Math.round).join(', ') : 'Pen up'); return; }
    if (d) { e.preventDefault(); var x = c.getContext('2d'), p0 = t.pen.slice(); t.pen = [clamp(p0[0] + d[0] * (e.shiftKey ? 4 : 1), 0, c.width), clamp(p0[1] + d[1] * (e.shiftKey ? 4 : 1), 0, c.height)]; if (t.down) { x.strokeStyle = '#B3261E'; x.lineWidth = 3; x.beginPath(); x.moveTo(p0[0], p0[1]); x.lineTo(t.pen[0], t.pen[1]); x.stroke(); } } }
}
page.addEventListener('pointerdown', function (e) { if (e.target.tagName !== 'CANVAS') return; var o = objOf(e.target), t = S.tries[o.id], c = e.target, r = c.getBoundingClientRect(), k = c.width / r.width, x = c.getContext('2d'); t.strokes = (t.strokes || 0) + 1; var last = [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; c.setPointerCapture(e.pointerId);
  var mv = function (ev) { var p = [(ev.clientX - r.left) * k, (ev.clientY - r.top) * k]; x.strokeStyle = '#B3261E'; x.lineWidth = 3; x.beginPath(); x.moveTo(last[0], last[1]); x.lineTo(p[0], p[1]); x.stroke(); last = p; };
  var up = function () { c.removeEventListener('pointermove', mv); c.removeEventListener('pointerup', up); }; c.addEventListener('pointermove', mv); c.addEventListener('pointerup', up); });

/* ================= Properties: the same four sections ================= */
function sec(id, title, hint, body, open) { return '<details class="sec" id="' + id + '"' + (open ? ' open' : '') + '><summary>' + svg('i-chev-r').replace('class="i"', 'class="i chev"') + title + '<span class="hint">' + esc(hint) + '</span></summary><div class="fields">' + body + '</div></details>'; }
function fld(id, label, control, qn, help) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + control + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help" id="' + id + '-h">' + help + '</span>' : '') + '</div>'; }
function chk(id, label, on, qn, help) { return '<div class="field"><span></span><label class="chkl"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '>' + label + '</label>' + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function renderProps(soft) {
  var pb = $('#pb-p'), pa = $('#pb-a');
  if (soft && (pb.contains(document.activeElement) || pa.contains(document.activeElement) || S.inProps)) return;
  var o = S.sel && (CUR.objs[S.sel]), open = $$('details[open]', pb).map(function (d) { return d.id; });
  if (!o) { pb.innerHTML = itemProps(); pa.innerHTML = ''; wireItem(); return; }
  var t = TYPES[o.type], h = '<div class="crumbs"><button type="button" data-pc="item">' + esc(CUR.title) + '</button> › <b>' + esc(t.name) + '</b></div><div class="ptitle"><b>' + esc(t.name) + '</b><span class="qn">' + t.qti + '</span></div>';
  if (o.type === 'pci') h += pciProps(o); else if (o.type === 'custom') h += customProps(o); else {
    h += sec('sec-how', 'How students answer', howHint(o), howFields(o), true);
    h += sec('sec-key', 'Correct answer', keyHint(o), keyFields(o), true);
    h += sec('sec-look', 'Look', '', lookFields(o), false);
    h += sec('sec-adv', 'Answer variable and more', o.rid, advFields(o), false);
  }
  pb.innerHTML = h; open.forEach(function (id) { var x = document.getElementById(id); if (x) x.open = true; });
  pa.innerHTML = '<div class="ptitle"><b>' + esc(t.name) + '</b><span class="muted">Accessibility</span></div><div class="fields">' + a11yFields(o) + '</div>';
  wireProps(o);
}
function howHint(o) {
  if (o.type === 'slider') return o.lower + '–' + o.upper + ' step ' + o.step;
  if (o.type === 'media') return o.maxPlays ? 'max ' + o.maxPlays + ' plays' : 'no play limit';
  if (o.type === 'upload') return o.types.length ? typeNames(o).join(', ') : 'any file';
  return { drawing: 'draws', endatt: 'button', pcinew: 'module' }[o.type] || '';
}
function keyHint(o) { if (o.type === 'slider') return keyText(o) || 'not set'; if (HUMAN[o.type]) return CUR.external === 'externalMachine' ? 'another system' : 'a person'; return 'not scored'; }
function howFields(o) {
  if (o.type === 'slider') return '<div class="field"><span>Values from</span><div class="range"><label>lowest <input class="num" type="number" min="0" id="f-lo" value="' + o.lower + '" aria-describedby="f-lo-h"></label><label>highest <input class="num" type="number" min="0" id="f-hi" value="' + o.upper + '"></label></div><span class="help" id="f-lo-h">0 or more: QTI 3.0.1 has no negative bounds (ADR 0011). The highest is never below the lowest (MINMAX-05).</span><span class="qn">lower-bound · upper-bound</span></div>' +
    fld('f-step', 'In steps of', '<input class="num" type="number" min="0" step="any" id="f-step" value="' + o.step + '">', 'step') +
    fld('f-bt', 'Values are', '<select class="sel" id="f-bt"><option value="integer">whole numbers</option><option value="float">decimals</option></select>', 'base-type of ' + o.rid, o.bt === 'integer' && (o.step % 1 || o.lower % 1 || o.upper % 1) ? 'Bounds and step are rounded for whole numbers.' : '') +
    chk('f-sl', 'Show a label at every step', o.stepLabel, 'step-label') +
    fld('f-or', 'Direction', '<select class="sel" id="f-or"><option value="horizontal">left to right</option><option value="vertical">bottom to top</option></select>', 'orientation') +
    chk('f-rev', 'Reverse: highest value first', o.reverse, 'reverse') +
    fld('f-start', 'Starts at', '<input class="num" type="number" id="f-start" value="' + (o.start == null ? '' : o.start) + '" placeholder="player">', 'qti-default-value', 'Careful: a student who leaves the slider untouched cannot be told apart from one who chose this value.');
  if (o.type === 'media') return chk('f-auto', 'Starts by itself', o.autostart, 'autostart (always written)') +
    '<div class="field"><span>Plays</span><div class="range"><label>at least <input class="num" type="number" min="0" id="f-minp" value="' + o.minPlays + '"></label><label>at most <input class="num" type="number" min="0" id="f-maxp" value="' + o.maxPlays + '" aria-describedby="f-maxp-h"></label></div><span class="help" id="f-maxp-h">' + (o.maxPlays ? 'Students may play it ' + o.maxPlays + ' time' + (o.maxPlays > 1 ? 's' : '') + '.' : '0 = no limit.') + ' "At most" never goes below "at least" (MINMAX-04).</span><span class="qn">min-plays · max-plays</span></div>' +
    chk('f-loop', 'Repeat while playing', o.loop, 'loop', 'Repeats count as plays in some players; check in Preview.');
  if (o.type === 'drawing') return '<p class="help" style="margin:0">Students draw on the picture and hand in the drawing as a picture file.</p>' + fld('f-alt', 'Picture description', '<textarea class="ta" id="f-alt">' + esc(o.img.alt) + '</textarea>', 'img alt (ALT-01)') + '<div class="field"><span>Picture</span><button class="btn" type="button" data-pc="picture">Change picture…</button><span class="qn">img (also picture, object)</span></div>';
  if (o.type === 'upload') return '<div class="field top"><span id="f-types-l">Students may upload</span><div role="group" aria-labelledby="f-types-l">' + UPLOAD_TYPES.map(function (u, i) { return '<label class="chkl" style="display:flex"><input type="checkbox" data-ut="' + i + '"' + (o.types.indexOf(u[0]) >= 0 ? ' checked' : '') + '>' + u[1] + '</label>'; }).join('') + '</div><span class="help">None ticked: any file.</span><span class="qn">type (list of MIME types)</span></div>' +
    fld('f-otype', 'Other type', '<input class="inp" id="f-otype" placeholder="for example text/csv" value="' + esc(o.types.filter(function (t) { return !UPLOAD_TYPES.some(function (u) { return u[0] === t; }); }).join(' ')) + '" spellcheck="false" aria-describedby="f-otype-h">', 'MIME types, separated by spaces', '<span id="f-otype-h">Type/subtype, for example <code>text/csv</code>.</span>');
  if (o.type === 'endatt') return '<div class="field"><span>Button</span><button class="btn" type="button" data-pc="chip">Edit the button…</button><span class="help">' + esc(q(o.title)) + (o.count ? ' · counts as an attempt' : ' · does not count as an attempt') + '</span><span class="qn">title · count-attempt</span></div>';
  if (o.type === 'pcinew') return fld('f-urn', 'Interaction type', '<input class="inp" id="f-urn" value="' + esc(o.urn) + '">', 'custom-interaction-type-identifier') + fld('f-mod', 'Module', '<input class="inp" id="f-mod" value="' + esc(o.mod) + '">', 'qti-interaction-module id · primary-path ' + esc(o.path));
  return '';
}
function scoringFields() {
  return '<div class="field top"><span id="f-who-l">Who scores</span><div role="radiogroup" aria-labelledby="f-who-l"><label class="chkl" style="display:flex"><input type="radio" name="f-who" value="human"' + (CUR.external !== 'externalMachine' ? ' checked' : '') + '>A person (a teacher or examiner)</label><label class="chkl" style="display:flex"><input type="radio" name="f-who" value="externalMachine"' + (CUR.external === 'externalMachine' ? ' checked' : '') + '>Another system</label></div><span class="help">For the whole item: its score is set outside the item.</span><span class="qn">SCORE external-scored="human | externalMachine"</span></div>' +
    fld('f-max', 'Maximum points', '<input class="num" type="number" min="0" id="f-max" value="' + esc(CUR.maxPts) + '">', 'SCORE normal-maximum') +
    '<div class="field"><span>Scorer instructions</span><button class="btn" type="button" data-pc="rubric">' + (hasRubric() ? 'Go to the instructions' : 'Add instructions for the scorer') + '</button><span class="qn">qti-rubric-block view="scorer"</span></div>' +
    '<div class="field"><span>Points</span><button class="btn" type="button" data-pc="scoring">' + svg('i-score') + ' Scoring… (step 4)</button></div>';
}
function keyFields(o) {
  if (o.type === 'slider') return '<p class="help" style="margin:0">' + (o.keyMode === 'range' ? 'Any value from ' + (o.lo == null ? '…' : o.lo) + ' to ' + (o.hi == null ? '…' : o.hi) + ' is correct. A range needs its own rule; the editor writes it.' : 'Move the slider on the page to the correct value (or Ctrl+Enter on it).') + '</p><div class="field"><span>Correct</span><span>' + esc(keyText(o) || 'not set') + '</span><span class="qn">' + (o.keyMode === 'range' ? 'response processing: gte/lte (step 4)' : 'qti-correct-response') + '</span></div><div class="field"><span>Points</span><button class="btn" type="button" data-pc="scoring">' + svg('i-score') + ' Scoring… (step 4)</button><span class="help">Partial credit for nearby values belongs in step 4.</span></div>';
  if (o.type === 'media') return '<p class="help" style="margin:0">Records how often students played it. That is information, not an answer: not scored. Use it in Scoring (step 4) if needed.</p>';
  if (o.type === 'endatt') return '<p class="help" style="margin:0">Records whether students pressed the button (true/false). Not scored. ' + (o.does === 'hint' ? 'It shows the hint block after the sentence.' : 'What happens is set up in Feedback (step 5).') + '</p><div class="field"><span>Feedback</span><button class="btn" type="button" data-pc="feedback">Feedback… (step 5)</button></div>';
  if (o.type === 'pcinew') return '<p class="help" style="margin:0">The editor cannot know what this module answers. Set the answer type and the correct value the module reports.</p>' + fld('f-pbt', 'Answer type', '<select class="sel" id="f-pbt">' + ['identifier', 'integer', 'float', 'string', 'boolean', 'point', 'pair', 'directedPair', 'file'].map(function (b) { return '<option' + (o.bt === b ? ' selected' : '') + '>' + b + '</option>'; }).join('') + '</select>', 'base-type') + fld('f-pcr', 'Correct value', '<input class="inp" id="f-pcr" value="' + esc(o.correct) + '">', 'qti-correct-response');
  return scoringFields();
}
function lookFields(o) {
  var h = '';
  if (o.type === 'media') h += fld('f-ctl', 'Player controls', '<input class="inp" id="f-ctl" value="' + esc(o.controls) + '" placeholder="player default">', 'data-qti-media-player-controls (vocab §1.2.11)') +
    '<div class="field"><span>Pauses</span><div class="range"><label>after <input class="num" id="f-pd" value="' + esc(o.pDelay) + '"> s</label><label>for <input class="num" id="f-pdu" value="' + esc(o.pDur) + '"> s</label><label>times <input class="num" id="f-pc" value="' + esc(o.pCount) + '"></label></div><span class="qn">data-qti-media-player-pause-delay · -duration · -count</span></div>' +
    (o.media.kind === 'video' ? '<div class="field"><span>Video size</span><div class="range"><label>width <input class="num" id="f-vw" value="' + o.w + '"></label><label>height <input class="num" id="f-vh" value="' + o.h + '"></label></div></div>' : '') +
    fld('f-coords', 'Place on a picture', '<input class="inp" id="f-coords" value="' + esc(o.coords) + '" placeholder="not used" spellcheck="false">', 'coords (rare)', 'Only for a player that puts the player on a picture; most items leave this empty.');
  return h + '<div class="field"><span>Other classes</span><button class="btn" type="button">All styles and classes…</button><span class="qn">class</span></div>';
}
function advFields(o) {
  var d = decl(o);
  return fld('f-rid', 'Answer name', '<input class="inp" id="f-rid" value="' + esc(o.rid) + '" style="font-family:var(--qe-font-mono)">', 'response-identifier (BIND-01)') +
    (d ? '<div class="field top"><span>Answer storage</span><div class="declbox"><code>' + o.rid + '</code> keeps ' + d.store + '.<span class="qn" style="display:block">base-type="' + d.bt + '" cardinality="' + d.card + '"</span></div></div>' : '') +
    fld('f-id', 'ID', '<input class="inp" id="f-id">', 'id') + '<div class="field"><span>Data attributes</span><button class="btn" type="button">Add data-… attribute</button><span class="qn">data-*</span></div>';
}
function a11yFields(o) {
  if (o.type === 'media') return '<p class="muted" style="margin:0">' + (o.tracks.length ? o.tracks.length + ' track(s): ' + o.tracks.map(function (t) { return KINDS[t.kind] + ' (' + t.lang + ')'; }).join(', ') : 'No subtitles or captions yet.') + '</p><div class="field"><span>Transcript</span><button class="btn" type="button">Add a transcript… (step 7)</button></div>';
  if (o.type === 'drawing') return '<p class="muted" style="margin:0">Picture: ' + esc(o.img.alt) + '</p><p class="muted" style="margin:0">Drawing with the keyboard is the player\'s job; Try it shows one way.</p>';
  return '<div class="field"><label for="a-label">Screen reader label</label><input class="inp" id="a-label"><span class="qn">aria-label</span></div>';
}
function itemProps() {
  return '<div class="ptitle"><b>' + esc(CUR.title) + '</b><span class="muted">Item</span></div><div class="fields">' + (CUR.opened ? '<p class="muted" style="margin:0">Opened from another tool. Changes so far: ' + (CUR.opened.changes.length ? CUR.opened.changes.map(esc).join('; ') : 'none') + '.</p>' :
    chk('i-adapt', 'Adaptive: students may answer again after feedback', CUR.adaptive, 'adaptive', 'Needed for a hint button that lets students try again.') + '<p class="muted" style="margin:0">Select a question to see its settings.</p>') + '</div>';
}
function wireItem() { var a = $('#i-adapt'); if (a) a.addEventListener('change', function () { snapshot(); CUR.adaptive = a.checked; renderProblems(); say(a.checked ? 'Item is adaptive.' : 'Item is not adaptive.'); }); }
function on(id, ev, fn) { var x = document.getElementById(id); if (x) x.addEventListener(ev, fn); }
function wireProps(o) {
  var pb = $('#pb-p'), foot = function () { var el = objEl(o.id); if (el) { var s = $('.ofoot .sum', el); if (s) s.innerHTML = summary(o); el.setAttribute('aria-label', TYPES[o.type].name + ', ' + plainSummary(o)); } renderProblems(); checkPaths(); };
  if (o.type === 'slider') {
    var bounds = function (e) { if (+e.target.value < 0 || e.target.value.trim() === '') { e.target.value = e.target.id === 'f-lo' ? o.lower : o.upper; e.target.setAttribute('aria-invalid', 'false'); say('Bounds are 0 or more: QTI 3.0.1 has no negative slider bounds (ADR 0011). Kept ' + e.target.value + '.'); return; }
      var lo = Math.max(0, +$('#f-lo').value || 0), hi = Math.max(0, +$('#f-hi').value || 0), note = ''; if (hi < lo) { if (e.target.id === 'f-lo') { hi = lo; $('#f-hi').value = hi; note = 'Highest raised to ' + hi + '.'; } else { lo = hi; $('#f-lo').value = lo; note = 'Lowest lowered to ' + lo + '.'; } } o.lower = lo; o.upper = hi; ['key', 'lo', 'hi'].forEach(function (k) { if (o[k] != null) o[k] = clamp(o[k], lo, hi); }); rerender(o); if (note) say(note); };
    on('f-lo', 'change', bounds); on('f-hi', 'change', bounds);
    on('f-step', 'change', function (e) { var v = +e.target.value; if (!(v > 0)) { e.target.value = o.step; say('The step must be more than 0.'); return; } o.step = v; if (v % 1) { o.bt = 'float'; $('#f-bt').value = 'float'; } rerender(o); checkPaths(); });
    var bt = $('#f-bt'); bt.value = o.bt; bt.addEventListener('change', function () { o.bt = bt.value; if (o.bt === 'integer') { o.step = Math.max(1, Math.round(o.step)); o.lower = Math.round(o.lower); o.upper = Math.round(o.upper); } rerender(o); });
    on('f-sl', 'change', function (e) { o.stepLabel = e.target.checked; rerender(o); });
    var or = $('#f-or'); or.value = o.orient; or.addEventListener('change', function () { o.orient = or.value; rerender(o); });
    on('f-rev', 'change', function (e) { o.reverse = e.target.checked; rerender(o); });
    on('f-start', 'change', function (e) { var v = e.target.value.trim(); o.start = v === '' ? null : clamp(+v, o.lower, o.upper); });
  }
  if (o.type === 'media') {
    on('f-auto', 'change', function (e) { o.autostart = e.target.checked; foot(); });
    var plays = function (e) { var mn = Math.max(0, +$('#f-minp').value || 0), mx = Math.max(0, +$('#f-maxp').value || 0); if (mx && mx < mn) { if (e.target.id === 'f-minp') { mx = mn; $('#f-maxp').value = mx; say('At most raised to ' + mx + '.'); } else { mn = mx; $('#f-minp').value = mn; say('At least lowered to ' + mn + '.'); } } o.minPlays = mn; o.maxPlays = mx; $('#f-maxp-h').textContent = (mx ? 'Students may play it ' + mx + ' time' + (mx > 1 ? 's' : '') + '.' : '0 = no limit.') + ' "At most" never goes below "at least" (MINMAX-04).'; foot(); };
    on('f-minp', 'input', plays); on('f-maxp', 'input', plays);
    on('f-loop', 'change', function (e) { o.loop = e.target.checked; });
    on('f-ctl', 'input', function (e) { o.controls = e.target.value.trim(); }); on('f-pd', 'input', function (e) { o.pDelay = e.target.value.trim(); }); on('f-pdu', 'input', function (e) { o.pDur = e.target.value.trim(); }); on('f-pc', 'input', function (e) { o.pCount = e.target.value.trim(); });
    on('f-coords', 'input', function (e) { o.coords = e.target.value.trim(); }); on('f-vw', 'input', function (e) { o.w = +e.target.value || o.w; }); on('f-vh', 'input', function (e) { o.h = +e.target.value || o.h; });
  }
  if (o.type === 'drawing') on('f-alt', 'input', function (e) { o.img.alt = e.target.value; var im = $('img', objEl(o.id)); if (im) im.alt = o.img.alt; renderProblems(); });
  if (o.type === 'upload') {
    $$('[data-ut]', pb).forEach(function (cb) { cb.addEventListener('change', function () { var u = UPLOAD_TYPES[+cb.dataset.ut][0]; o.types = o.types.filter(function (t) { return t !== u; }); if (cb.checked) o.types.push(u); rerender(o); foot(); say(cb.checked ? UPLOAD_TYPES[+cb.dataset.ut][1] + ' allowed.' : UPLOAD_TYPES[+cb.dataset.ut][1] + ' no longer allowed.' + (o.types.length ? '' : ' Any file is allowed now.')); }); });
    on('f-otype', 'change', function (e) { var v = e.target.value.trim().split(/\s+/).filter(Boolean), bad = v.filter(function (t) { return !/^[a-z]+\/[\w.+-]+$/i.test(t); }); if (bad.length) { e.target.setAttribute('aria-invalid', 'true'); say('Not a MIME type: ' + bad.join(', ') + '. Use type/subtype, for example text/csv.'); return; } e.target.setAttribute('aria-invalid', 'false'); o.types = o.types.filter(function (t) { return UPLOAD_TYPES.some(function (u) { return u[0] === t; }); }).concat(v); rerender(o); foot(); });
  }
  if (o.type === 'pcinew') { on('f-urn', 'input', function (e) { o.urn = e.target.value.trim(); }); on('f-mod', 'input', function (e) { o.mod = e.target.value.trim(); }); on('f-pbt', 'change', function (e) { o.bt = e.target.value; }); on('f-pcr', 'input', function (e) { o.correct = e.target.value.trim(); }); }
  $$('input[name=f-who]', pb).forEach(function (r) { r.addEventListener('change', function () { CUR.external = r.value; foot(); Object.keys(CUR.objs).forEach(function (k) { if (HUMAN[CUR.objs[k].type] && k !== o.id) { var el = objEl(k); if (el) $('.ofoot .sum', el).innerHTML = summary(CUR.objs[k]); } }); say('Scored by ' + (r.value === 'human' ? 'a person' : 'another system') + ', for the whole item.'); }); });
  on('f-max', 'input', function (e) { CUR.maxPts = e.target.value.replace(/[^\d.]/g, ''); foot(); });
  on('f-rid', 'change', function (e) { var v = e.target.value.trim(); if (!/^[A-Za-z_][\w.-]*$/.test(v) || Object.keys(CUR.objs).some(function (k) { return k !== o.id && CUR.objs[k].rid === v; })) { e.target.setAttribute('aria-invalid', 'true'); status('Answer names are unique and start with a letter (BIND-04).'); return; } o.rid = v; rerender(o); });
  $$('[data-pc]', pb).forEach(function (b) { b.addEventListener('click', function () { var c = b.dataset.pc;
    if (c === 'item') { S.sel = null; renderProps(); $('#pb-p .ptitle') && $('#pb-p input, #pb-p button') && $('#pb-p input, #pb-p button').focus(); }
    if (c === 'rubric') addRubric(o); if (c === 'scoring') status('Opens Scoring for this item (step 4).'); if (c === 'feedback') status('Opens Feedback (step 5).');
    if (c === 'chip') openChipEditor(o);
    if (c === 'picture') pickPicture(b, function (p) { snapshot(); o.img = p; rerender(o); renderProps(); }, o.img);
  }); });
  wirePci(o);
}

/* ================= PCI and custom interaction: Properties edit the kept DOM ================= */
function pciProps(o) {
  var el = o.el, mods = kids(el, 'qti-interaction-modules')[0], data = dataAttrs(el), d = respDecl(attr(el, 'response-identifier')), cr = d && kids(d, 'qti-correct-response')[0], mk = kids(el, 'qti-interaction-markup')[0];
  var fb = mods && mods.hasAttribute('fallback-configuration');
  var how = fld('p-urn', 'Interaction type', '<input class="inp" id="p-urn" value="' + esc(attr(el, 'custom-interaction-type-identifier')) + '" spellcheck="false">', 'custom-interaction-type-identifier (required, URI)') +
    fld('p-module', 'Module', '<input class="inp" id="p-module" value="' + esc(attr(el, 'module') || '') + '" spellcheck="false" placeholder="none">', 'module (PCI-03: module or modules)') +
    '<div class="field top wide"><span id="p-set-l">Settings</span><div class="kv" role="group" aria-labelledby="p-set-l">' + data.map(function (x, i) { return '<input class="inp" data-dk="' + i + '" value="' + esc(x[0].slice(5)) + '" aria-label="Setting ' + (i + 1) + ' name" spellcheck="false"><input class="inp" data-dv="' + i + '" value="' + esc(x[1]) + '" aria-label="' + esc(x[0].slice(5)) + ' value" spellcheck="false"><button class="btn" type="button" data-dd="' + i + '" aria-label="Remove setting ' + esc(x[0].slice(5)) + '">' + svg('i-close') + '</button>'; }).join('') + '</div><button class="btn" type="button" id="p-addset">' + svg('i-plus') + ' Add setting</button><span class="help">What the module gets as data-… attributes. Names: lower case (EXT-01).</span><span class="qn">data-*</span></div>';
  var key = '<p class="help" style="margin:0">The editor cannot know what this module answers. These come from the answer variable.</p>' +
    fld('p-bt', 'Answer type', '<select class="sel" id="p-bt">' + ['identifier', 'integer', 'float', 'string', 'boolean', 'point', 'pair', 'directedPair', 'duration', 'file', 'uri'].map(function (b) { return '<option' + (d && attr(d, 'base-type') === b ? ' selected' : '') + '>' + b + '</option>'; }).join('') + '</select>', 'base-type') +
    fld('p-card', 'Values', '<select class="sel" id="p-card">' + ['single', 'multiple', 'ordered', 'record'].map(function (b) { return '<option' + (d && attr(d, 'cardinality') === b ? ' selected' : '') + '>' + b + '</option>'; }).join('') + '</select>', 'cardinality') +
    fld('p-cr', 'Correct value', '<input class="inp" id="p-cr" value="' + esc(cr ? kids(cr, 'qti-value').map(function (v) { return v.textContent; }).join(' | ') : '') + '" spellcheck="false">', 'qti-correct-response (values separated by |)') +
    '<div class="field"><span>Points</span><button class="btn" type="button" data-pc="scoring">' + svg('i-score') + ' Scoring… (step 4)</button></div>';
  var look = fld('p-class', 'Classes', '<input class="inp" id="p-class" value="' + esc(attr(el, 'class') || '') + '" spellcheck="false">', 'class') +
    '<div class="field top"><span>Stylesheets</span><div>' + (kids(el, 'qti-stylesheet').map(function (s) { return '<code>' + esc(attr(s, 'href')) + '</code> (' + esc(attr(s, 'type') || '') + ')'; }).join('<br>') || 'none') + '</div><span class="qn">qti-stylesheet</span></div>';
  var adv = fld('p-rid', 'Answer name', '<input class="inp" id="p-rid" value="' + esc(attr(el, 'response-identifier')) + '" readonly aria-describedby="p-rid-h">', 'response-identifier', '<span id="p-rid-h">Renaming in an opened item: in Structure (keeps scoring in step).</span>') +
    '<div class="field top wide"><span>Modules</span><table class="tbl"><thead><tr><th scope="col">id</th><th scope="col">primary-path</th><th scope="col">fallback-path</th></tr></thead><tbody>' + (mods ? kids(mods, 'qti-interaction-module').map(function (m, i) { return '<tr><td><code>' + esc(attr(m, 'id')) + '</code></td><td><input class="inp" data-mp="' + i + '" value="' + esc(attr(m, 'primary-path') || '') + '" aria-label="Primary path of module ' + esc(attr(m, 'id')) + '"></td><td><input class="inp" data-mf="' + i + '" value="' + esc(attr(m, 'fallback-path') || '') + '" aria-label="Fallback path of module ' + esc(attr(m, 'id')) + '"></td></tr>'; }).join('') : '') + '</tbody></table><span class="qn">qti-interaction-modules / qti-interaction-module</span></div>' +
    (mods ? fld('p-pconf', 'Primary configuration', '<input class="inp" id="p-pconf" value="' + esc(attr(mods, 'primary-configuration') || '') + '">', 'primary-configuration') + fld('p-sconf', 'Fallback configuration', '<input class="inp" id="p-sconf" value="' + esc(attr(mods, 'secondary-configuration') || attr(mods, 'fallback-configuration') || '') + '" aria-describedby="p-sconf-h">', 'secondary-configuration (ADR 0010)', '<span id="p-sconf-h">' + (fb ? 'This file uses <code>fallback-configuration</code>, which is not QTI 3.0.1. <button class="btn" type="button" id="p-conv">Change into secondary-configuration</button>' : 'Written as secondary-configuration.') + '</span>') : '') +
    '<div class="field top"><span>Variables passed</span><div>' + (kids(el, 'qti-template-variable').map(function (v) { return 'template <code>' + esc(attr(v, 'template-identifier')) + '</code>' + (varExists('qti-template-declaration', attr(v, 'template-identifier')) ? '' : ' <span class="err-t">not declared (PCI-02)</span>'); }).concat(kids(el, 'qti-context-variable').map(function (v) { return 'context <code>' + esc(attr(v, 'identifier')) + '</code>' + (varExists('qti-context-declaration', attr(v, 'identifier')) ? '' : ' <span class="err-t">not declared (PCI-01)</span>'); })).join('<br>') || 'none') + '</div><span class="qn">qti-template-variable · qti-context-variable</span></div>' +
    '<div class="field top"><label for="p-markup">Markup</label><textarea class="ta code" id="p-markup" spellcheck="false" aria-describedby="p-markup-h">' + esc(mk ? mk.innerHTML : '') + '</textarea><span class="help" id="p-markup-h">XHTML the module receives. Checked when you leave the field; an error keeps the old markup.</span><span class="qn">qti-interaction-markup</span></div>' +
    '<div class="field"><span>Catalog</span><span>' + (kids(el, 'qti-catalog-info').length ? 'kept (step 7)' : 'none') + '</span><span class="qn">qti-catalog-info</span></div>';
  return sec('sec-how', 'How students answer', data.length + ' settings', how, true) + sec('sec-key', 'Correct answer', cr ? 'set' : 'not set', key, false) + sec('sec-look', 'Look', '', look, false) + sec('sec-adv', 'Answer variable and more', attr(el, 'response-identifier'), adv, fb);
}
function varExists(tag, id) { return Array.prototype.some.call(CUR.opened.dom.documentElement.children, function (c) { return c.localName === tag && attr(c, 'identifier') === id; }); }
function customProps(o) { return sec('sec-adv', 'What the editor keeps', '', '<p class="help" style="margin:0">qti-custom-interaction is replaced by PCI in QTI 3. The editor keeps it exactly as it is and does not check its content. Converting it needs the tool that made it.</p><pre class="xmlbox">' + esc(new XMLSerializer().serializeToString(o.el)) + '</pre>', true); }
function wirePci(o) {
  if (o.type !== 'pci') return; var el = o.el, mods = kids(el, 'qti-interaction-modules')[0];
  var setA = function (node, name, v, what) { if ((node.getAttribute(name) || '') === v) return; change(o, what, function () { if (v === '' && name !== 'custom-interaction-type-identifier') node.removeAttribute(name); else node.setAttribute(name, v); }); afterPci(o); };
  on('p-urn', 'change', function (e) { var v = e.target.value.trim(); if (!/^[a-z][\w+.-]*:\S+$/i.test(v)) { e.target.setAttribute('aria-invalid', 'true'); say('The interaction type must be a URI, for example urn:example:pci:shading.'); return; } setA(el, 'custom-interaction-type-identifier', v, 'interaction type'); });
  on('p-module', 'change', function (e) { var v = e.target.value.trim(); if (v && !/^[A-Za-z_][\w.-]*$/.test(v)) { e.target.setAttribute('aria-invalid', 'true'); return; } setA(el, 'module', v, 'module'); });
  on('p-class', 'change', function (e) { setA(el, 'class', e.target.value.trim().replace(/\s+/g, ' '), 'classes'); });
  $$('[data-dv]', $('#pb-p')).forEach(function (inp) { inp.addEventListener('change', function () { var n = dataAttrs(el)[+inp.dataset.dv][0]; setA(el, n, inp.value, 'setting ' + n.slice(5)); say('Setting ' + n.slice(5) + ' is now ' + q(inp.value) + '.'); }); });
  $$('[data-dk]', $('#pb-p')).forEach(function (inp) { inp.addEventListener('change', function () { var old = dataAttrs(el)[+inp.dataset.dk], nn = 'data-' + inp.value.trim(); if (!/^data-[^A-Z\s]+$/.test(nn) || el.hasAttribute(nn)) { inp.setAttribute('aria-invalid', 'true'); say('A setting name is lower case, without spaces, and unique (EXT-01).'); return; } change(o, 'setting name ' + nn.slice(5), function () { el.removeAttribute(old[0]); el.setAttribute(nn, old[1]); }); afterPci(o, '[data-dv="' + inp.dataset.dk + '"]', true); }); });
  $$('[data-dd]', $('#pb-p')).forEach(function (b) { b.addEventListener('click', function () { var n = dataAttrs(el)[+b.dataset.dd][0]; change(o, 'removed setting ' + n.slice(5), function () { el.removeAttribute(n); }); afterPci(o, '#p-addset', true); say('Setting ' + n.slice(5) + ' removed. Ctrl+Z brings it back.'); }); });
  on('p-addset', 'click', function () { var k = 1; while (el.hasAttribute('data-setting-' + k)) k++; change(o, 'new setting', function () { el.setAttribute('data-setting-' + k, ''); }); afterPci(o, '[data-dk="' + (dataAttrs(el).length - 1) + '"]', true); });
  $$('[data-mp], [data-mf]', $('#pb-p')).forEach(function (inp) { inp.addEventListener('change', function () { var m = kids(mods, 'qti-interaction-module')[+(inp.dataset.mp || inp.dataset.mf)]; setA(m, inp.dataset.mp != null ? 'primary-path' : 'fallback-path', inp.value.trim(), 'module path ' + attr(m, 'id')); }); });
  on('p-pconf', 'change', function (e) { setA(mods, 'primary-configuration', e.target.value.trim(), 'primary configuration'); });
  on('p-sconf', 'change', function (e) { var v = e.target.value.trim(); change(o, 'fallback configuration', function () { mods.removeAttribute('fallback-configuration'); if (v) mods.setAttribute('secondary-configuration', v); else mods.removeAttribute('secondary-configuration'); }); afterPci(o, '#p-sconf', true); });
  on('p-conv', 'click', function () { convertFallback(o); });
  var d = respDecl(attr(el, 'response-identifier'));
  on('p-bt', 'change', function (e) { setA(d, 'base-type', e.target.value, 'answer type'); }); on('p-card', 'change', function (e) { setA(d, 'cardinality', e.target.value, 'values'); });
  on('p-cr', 'change', function (e) { var vals = e.target.value.split('|').map(function (v) { return v.trim(); }).filter(Boolean), cr = kids(d, 'qti-correct-response')[0], cur = cr ? kids(cr, 'qti-value').map(function (v) { return v.textContent; }) : []; if (cur.join('|') === vals.join('|')) return;
    change(o, 'correct value', function () { if (!vals.length) { if (cr) cr.remove(); return; } if (!cr) { cr = d.ownerDocument.createElementNS(QNS, 'qti-correct-response'); d.insertBefore(cr, d.firstChild); } var vs = kids(cr, 'qti-value'); if (vs.length === vals.length) vs.forEach(function (v, i) { v.textContent = vals[i]; }); else { while (cr.firstChild) cr.removeChild(cr.firstChild); vals.forEach(function (v) { var n = d.ownerDocument.createElementNS(QNS, 'qti-value'); n.textContent = v; cr.appendChild(n); }); } }); afterPci(o); });
  on('p-markup', 'change', function (e) { var mk = kids(el, 'qti-interaction-markup')[0], src = '<x xmlns="' + QNS + '">' + e.target.value + '</x>', p = new DOMParser().parseFromString(src, 'application/xml');
    if (p.getElementsByTagName('parsererror').length) { e.target.setAttribute('aria-invalid', 'true'); say('The markup is not well-formed XML. The old markup is kept.'); status('Markup not changed: not well-formed.'); return; }
    if (mk.innerHTML === e.target.value) return; e.target.setAttribute('aria-invalid', 'false'); change(o, 'markup', function () { while (mk.firstChild) mk.removeChild(mk.firstChild); Array.prototype.forEach.call(p.documentElement.childNodes, function (n) { mk.appendChild(el.ownerDocument.importNode(n, true)); }); }); afterPci(o); });
}
function afterPci(o, focusSel, rebuild) { rerender(o); if (rebuild) { renderProps(); var f = focusSel && $(focusSel, $('#pb-p')); if (f) f.focus(); } status('Changed: ' + CUR.opened.changes[CUR.opened.changes.length - 1] + '. Ctrl+S saves.'); }
function convertFallback(o) { var mods = kids(o.el, 'qti-interaction-modules')[0], v = mods.getAttribute('fallback-configuration'); if (mods.hasAttribute('secondary-configuration') && mods.getAttribute('secondary-configuration') !== v) { say('There is already a different secondary-configuration. Choose the value in the field.'); return; } change(o, 'fallback-configuration → secondary-configuration (ADR 0010)', function () { mods.removeAttribute('fallback-configuration'); mods.setAttribute('secondary-configuration', v); }); afterPci(o, '#p-sconf', true); say('Changed into secondary-configuration. The file can be saved as valid QTI now.'); }

/* ================= problems ================= */
function problems() {
  var p = [];
  if (CUR.opened) {
    Object.keys(CUR.opened.objs).forEach(function (k) { var o = CUR.opened.objs[k], el = o.el; if (o.type !== 'pci') return; var mods = kids(el, 'qti-interaction-modules')[0];
      if (mods && mods.hasAttribute('fallback-configuration')) p.push({ s: 'e', obj: k, rule: 'ADR 0010', short: 'fallback-configuration', m: 'The PCI uses fallback-configuration, which is not QTI 3.0.1.', why: 'Change it into secondary-configuration (Properties › Answer variable and more), or the file cannot be saved as valid QTI.', fix: 'conv' });
      if (!attr(el, 'module') && !mods) p.push({ s: 'e', obj: k, rule: 'PCI-03', short: 'No module', m: 'The PCI names no module.', why: 'A player cannot load it.' });
      kids(el, 'qti-template-variable').forEach(function (v) { if (!varExists('qti-template-declaration', attr(v, 'template-identifier'))) p.push({ s: 'e', obj: k, rule: 'PCI-02', short: 'Variable missing', m: 'Template variable ' + attr(v, 'template-identifier') + ' is not declared.', why: '' }); });
      kids(el, 'qti-context-variable').forEach(function (v) { if (!varExists('qti-context-declaration', attr(v, 'identifier'))) p.push({ s: 'e', obj: k, rule: 'PCI-01', short: 'Variable missing', m: 'Context variable ' + attr(v, 'identifier') + ' is not declared.', why: '' }); });
      dataAttrs(el).forEach(function (d) { if (!/^data-[^A-Z]+$/.test(d[0])) p.push({ s: 'e', obj: k, rule: 'EXT-01', short: 'Setting name', m: 'Setting ' + d[0] + ' has capitals.', why: '' }); }); });
    p.push({ s: 'n', obj: Object.keys(CUR.opened.objs).filter(function (k) { return CUR.opened.objs[k].type === 'custom'; })[0], rule: 'note', short: 'Kept unchanged', m: 'The old custom interaction is kept unchanged; the editor does not check it.', why: '' });
    return p.filter(function (x) { return x.obj; });
  }
  var objs = Object.keys(CUR.objs).map(function (k) { return CUR.objs[k]; }).filter(function (o) { return CUR.blocks.some(function (b) { return b.id === o.id || (b.html && b.html.indexOf('data-obj="' + o.id + '"') >= 0); }); });
  objs.forEach(function (o) { var n = TYPES[o.type].name + ' (' + o.rid + ')';
    if (o.type === 'slider' && !keyText(o)) p.push({ s: 'w', obj: o.id, rule: 'AUTH-01', short: 'No correct answer', m: n + ' has no correct value.', why: 'Students can never score this point.' });
    if (o.type === 'media' && !o.tracks.length) p.push({ s: 'w', obj: o.id, rule: 'a11y', short: 'No subtitles', m: n + ' has no subtitles, captions or transcript.', why: 'Students who cannot hear it cannot answer.' });
    if (o.type === 'drawing' && !o.img.alt.trim()) p.push({ s: 'e', obj: o.id, rule: 'ALT-01', short: 'Picture not described', m: n + ': the picture has no description.', why: 'Export is blocked until you describe it.' });
    if (HUMAN[o.type] && !hasRubric()) p.push({ s: 'w', obj: o.id, rule: 'scoring', short: 'No scorer instructions', m: n + ' is scored by a person, without instructions for the scorer.', why: 'Scorers may score differently.' });
    if (o.type === 'endatt' && !o.title.trim()) p.push({ s: 'e', obj: o.id, rule: 'title', short: 'Empty button', m: 'The button that ends the attempt has no text.', why: 'Students do not know what it does.' });
    if (o.type === 'endatt' && o.does === 'hint' && !CUR.adaptive) p.push({ s: 'w', obj: o.id, rule: 'adaptive', short: 'Not adaptive', m: 'The hint button is in an item that is not adaptive.', why: 'After the hint the item ends; students cannot use the hint.' });
  });
  var human = objs.some(function (o) { return HUMAN[o.type]; }), auto = objs.filter(function (o) { return o.type === 'slider' || o.type === 'choice'; });
  if (human && auto.length) p.push({ s: 'w', obj: auto[0].id, rule: 'scoring', short: 'Mixed scoring', m: 'This item mixes automatic scoring with scoring by a person.', why: 'Its SCORE is set outside the item; decide in Scoring (step 4) how the parts add up.' });
  return p.filter(function (x) { return x.s === 'e'; }).concat(p.filter(function (x) { return x.s !== 'e'; }));
}
function renderProblems() {
  var p = problems(), e = p.filter(function (x) { return x.s === 'e'; }).length, w = p.filter(function (x) { return x.s === 'w'; }).length;
  $('#sb-probs').innerHTML = (e || w) ? (e ? '<span class="sev-e">' + svg('i-error') + '</span> ' + e + ' error' + (e > 1 ? 's' : '') + ' ' : '') + (w ? '<span class="sev-w">' + svg('i-warn') + '</span> ' + w + ' warning' + (w > 1 ? 's' : '') : '') : '<span class="sev-ok">' + svg('i-ok') + '</span> No problems';
  $('#problems').innerHTML = p.length ? p.map(function (x) { return '<li tabindex="-1"><span class="sev ' + (x.s === 'e' ? 'sev-e">' + svg('i-error') + 'Error' : x.s === 'w' ? 'sev-w">' + svg('i-warn') + 'Warning' : 'sev-ok">' + svg('i-ok') + 'Note') + '</span><span><b>' + esc(x.m) + '</b> ' + esc(x.why) + (x.fix === 'conv' ? ' <button class="btn" type="button" data-fix="conv">Change into secondary-configuration</button>' : '') + '</span><span class="muted">' + esc(x.rule) + '</span></li>'; }).join('') : '<li><span class="sev sev-ok">' + svg('i-ok') + 'OK</span><span>No problems.</span><span></span></li>';
}
$('#problems').addEventListener('click', function (e) { var b = e.target.closest('[data-fix]'); if (!b) return; var o = Object.keys(CUR.opened.objs).map(function (k) { return CUR.opened.objs[k]; }).filter(function (x) { return x.type === 'pci'; })[0]; S.sel = o.id; convertFallback(o); var f = $('#sb-probs'); if (document.activeElement === document.body) f.focus(); });

/* ================= XML for new items (one serializer for save, view and tests) ================= */
function x(s) { return esc(s); }
function xmlDoc(d) {
  if (d.opened) return serializeOpened(d);
  var objs = []; d.blocks.forEach(function (b) { if (b.k === 'obj') objs.push(d.objs[b.id]); if (b.html) (b.html.match(/data-obj="([^"]+)"/g) || []).forEach(function (m) { objs.push(d.objs[m.slice(10, -1)]); }); });
  var decls = [], rp = [], hint = objs.filter(function (o) { return o.type === 'endatt' && o.does === 'hint'; })[0], human = objs.some(function (o) { return HUMAN[o.type]; });
  objs.forEach(function (o) {
    var dd = o.type === 'pcinew' ? { bt: o.bt, card: o.card } : decl(o), cv = o.type === 'slider' && o.keyMode === 'value' && o.key != null ? [o.key] : o.type === 'choice' ? [o.correct] : o.type === 'pcinew' && o.correct ? [o.correct] : [];
    decls.push('  <qti-response-declaration identifier="' + o.rid + '" cardinality="' + dd.card + '" base-type="' + dd.bt + '">' + (cv.length ? '\n    <qti-correct-response>' + cv.map(function (v) { return '<qti-value>' + x(v) + '</qti-value>'; }).join('') + '</qti-correct-response>' : '') + (o.type === 'slider' && o.start != null ? '\n    <qti-default-value><qti-value>' + o.start + '</qti-value></qti-default-value>' : '') + '\n  </qti-response-declaration>');
    var set1 = '<qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum></qti-set-outcome-value>';
    if (cv.length && o.type !== 'pcinew') rp.push('<qti-response-condition><qti-response-if><qti-match><qti-variable identifier="' + o.rid + '"/><qti-correct identifier="' + o.rid + '"/></qti-match>' + set1 + '</qti-response-if></qti-response-condition>');
    if (o.type === 'slider' && o.keyMode === 'range' && o.lo != null) rp.push('<qti-response-condition><qti-response-if><qti-and><qti-gte><qti-variable identifier="' + o.rid + '"/><qti-base-value base-type="' + o.bt + '">' + o.lo + '</qti-base-value></qti-gte><qti-lte><qti-variable identifier="' + o.rid + '"/><qti-base-value base-type="' + o.bt + '">' + o.hi + '</qti-base-value></qti-lte></qti-and>' + set1 + '</qti-response-if></qti-response-condition>');
  });
  // decls must follow the order: response, outcome; the hint rule first in RP (as in the official hint example)
  if (hint) rp.unshift('<qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">NOHINT</qti-base-value></qti-set-outcome-value>', '<qti-response-condition><qti-response-if><qti-variable identifier="' + hint.rid + '"/><qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">HINT</qti-base-value></qti-set-outcome-value></qti-response-if></qti-response-condition>');
  var body = d.blocks.map(function (b) {
    if (b.k === 'obj') return objXml(d.objs[b.id]);
    if (b.k === 'rubric') return '    <qti-rubric-block view="scorer" use="instructions"><qti-content-body><p>' + x(txt(b.html) || 'Instructions for the scorer.') + '</p></qti-content-body></qti-rubric-block>';
    if (b.k === 'feedback') return '    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="HINT" show-hide="show"><qti-content-body><p>' + x(txt(b.html) || 'Hint.') + '</p></qti-content-body></qti-feedback-block>';
    // split on the object markers first: text parts become escaped text, markers become the interaction
    var inner = b.html.split(/(<span data-obj="[^"]+"><\/span>)/).map(function (part) { var m = part.match(/^<span data-obj="([^"]+)"><\/span>$/); if (!m) return x(txt(part)); var o = d.objs[m[1]]; return o ? '<qti-end-attempt-interaction response-identifier="' + o.rid + '" title="' + x(o.title) + '" count-attempt="' + o.count + '"/>' : ''; }).join('');
    return inner.trim() ? '    <' + b.k + '>' + inner + '</' + b.k + '>' : '';
  }).filter(Boolean);
  return '<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="' + d.file.replace(/\.xml$/, '') + '" title="' + x(d.title) + '" adaptive="' + !!d.adaptive + '" time-dependent="false" xml:lang="en">\n' + decls.join('\n') +
    '\n  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"' + (human ? ' external-scored="' + (d.external || 'human') + '"' : '') + (human && d.maxPts ? ' normal-maximum="' + d.maxPts + '"' : '') + '>' + (human ? '' : '<qti-default-value><qti-value>0</qti-value></qti-default-value>') + '</qti-outcome-declaration>' +
    (hint ? '\n  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>' : '') +
    '\n  <qti-item-body>\n' + body.join('\n') + '\n  </qti-item-body>\n' + (rp.length ? '  <qti-response-processing>\n    ' + rp.join('\n    ') + '\n  </qti-response-processing>\n' : '') + '</qti-assessment-item>\n';
}
function txt(h) { var t = document.createElement('div'); t.innerHTML = h; return t.textContent.replace(/ /g, ' '); }
function objXml(o) {
  var pr = o.prompt && o.prompt.trim() ? '\n      <qti-prompt>' + x(o.prompt.trim()) + '</qti-prompt>' : '', t = TYPES[o.type].qti, open = '    <' + t + ' response-identifier="' + o.rid + '"';
  if (o.type === 'slider') return open + ' lower-bound="' + o.lower + '" upper-bound="' + o.upper + '" step="' + o.step + '"' + (o.stepLabel ? ' step-label="true"' : '') + ' orientation="' + o.orient + '"' + (o.reverse ? ' reverse="true"' : '') + '>' + pr + '\n    </' + t + '>';
  if (o.type === 'media') { var m = o.media, data = [['controls', o.controls], ['pause-delay', o.pDelay], ['pause-duration', o.pDur], ['pause-count', o.pCount]].filter(function (p) { return p[1]; }).map(function (p) { return ' data-qti-media-player-' + p[0] + '="' + x(p[1]) + '"'; }).join('');
    return open + ' autostart="' + o.autostart + '"' + (o.minPlays ? ' min-plays="' + o.minPlays + '"' : '') + (o.maxPlays ? ' max-plays="' + o.maxPlays + '"' : '') + (o.loop ? ' loop="true"' : '') + (o.coords ? ' coords="' + x(o.coords) + '"' : '') + data + '>' + pr + '\n      <' + m.kind + ' controls="true"' + (m.kind === 'video' ? ' width="' + o.w + '" height="' + o.h + '"' : '') + '><source src="' + x(m.src) + '" type="' + x(m.type) + '"/>' + o.tracks.map(function (tr) { return '<track kind="' + tr.kind + '" src="' + x(tr.src) + '" srclang="' + tr.lang + '"' + (tr.def ? ' default="true"' : '') + '/>'; }).join('') + '</' + m.kind + '>\n    </' + t + '>'; }
  if (o.type === 'drawing') return open + '>' + pr + '\n      <img src="' + x(o.img.src) + '" alt="' + x(o.img.alt) + '" width="' + o.img.w + '" height="' + o.img.h + '"' + (o.img.alt.trim() ? '' : ' data-qte-needs-description="true"') + '/>\n    </' + t + '>';
  if (o.type === 'upload') return open + (o.types.length ? ' type="' + x(o.types.join(' ')) + '"' : '') + '>' + pr + '\n    </' + t + '>';
  if (o.type === 'choice') return '    <qti-choice-interaction response-identifier="' + o.rid + '" max-choices="1">\n      <qti-prompt>' + x(o.prompt) + '</qti-prompt>\n' + o.choices.map(function (c) { return '      <qti-simple-choice identifier="' + c[0] + '">' + x(c[1]) + '</qti-simple-choice>'; }).join('\n') + '\n    </qti-choice-interaction>';
  if (o.type === 'pcinew') return open + ' custom-interaction-type-identifier="' + x(o.urn) + '"' + o.data.map(function (d) { return ' ' + d[0] + '="' + x(d[1]) + '"'; }).join('') + '>' + pr + '\n      <qti-interaction-modules><qti-interaction-module id="' + x(o.mod) + '" primary-path="' + x(o.path) + '"/></qti-interaction-modules>\n      <qti-interaction-markup/>\n    </' + t + '>';
  return '';
}

/* ================= tabs, toolbar, file menu, F6, undo, save ================= */
function switchDoc(d) { CUR = d; S.sel = null; closePop(false); render(); $('#tab-' + d.id).focus(); say('Document ' + d.title + '.'); checkPaths(); }
$('#doctabs').addEventListener('click', function (e) { var b = e.target.closest('[data-doc]'); if (b) switchDoc(DOCS.filter(function (d) { return d.id === b.dataset.doc; })[0]); });
$('#doctabs').addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return; e.preventDefault(); var i = DOCS.indexOf(CUR), n = e.key === 'Home' ? 0 : e.key === 'End' ? DOCS.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + DOCS.length) % DOCS.length; switchDoc(DOCS[n]); });
function renderCtx() { var o = S.sel && CUR.objs[S.sel]; $('#ctx').innerHTML = o ? '<span class="nm">' + esc(TYPES[o.type].name) + '</span><button class="tbtn" type="button" data-cmd="try"' + (o.type === 'pci' || o.type === 'custom' ? ' aria-disabled="true"' : '') + '>' + svg('i-play') + ' Try it</button>' : '<span class="nm">' + (CUR.opened ? 'Opened item: changes are kept to what you change.' : 'Insert question › Other questions.') + '</span>'; }
$('#toolbar').addEventListener('mousedown', function (e) { if (e.target.closest('[data-cmd], #insq')) e.preventDefault(); });
$('#toolbar').addEventListener('click', function (e) { if (e.target.closest('#insq')) { openGallery($('#insq')); return; } var b = e.target.closest('[data-cmd]'); if (!b) return; var o = S.sel && CUR.objs[S.sel]; if (b.dataset.cmd === 'try' && o) startTry(o); if (b.dataset.cmd === 'showqn') { win.classList.toggle('show-qn'); b.setAttribute('aria-pressed', String(win.classList.contains('show-qn'))); } });
$('#toolbar').addEventListener('keydown', function (e) { var bs = $$('.tbtn', $('#toolbar')), i = bs.indexOf(document.activeElement); if (i < 0) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); var n = bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length]; bs.forEach(function (z) { z.tabIndex = -1; }); n.tabIndex = 0; n.focus(); } });
$('#menu-insert').addEventListener('click', function () { openGallery($('#menu-insert')); });
var fileBtn = $$('.menubar .top')[0];
fileBtn.setAttribute('aria-haspopup', 'true'); fileBtn.id = 'menu-file';
fileBtn.addEventListener('click', function () { menuAt(fileBtn, 'File', [['Open…', 'Ctrl+O', 'open'], ['Save', 'Ctrl+S', 'save']], function (m) { if (m === 'open') openDialog(fileBtn); if (m === 'save') save(); }, function () { fileBtn.focus(); }); });
fileBtn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileBtn.click(); } });
function openDialog(back) {
  dialog('Open', '<fieldset style="border:0;margin:0;padding:0"><legend class="muted" style="padding:0;margin-bottom:4px">Items in the package</legend><label class="chkl" style="display:flex"><input type="radio" name="of" value="pizza" checked>pizza-shading.xml <span class="muted">(made with another tool; has a PCI)</span></label></fieldset>', 'Open', function () { setTimeout(function () { openSample(); }, 0); return true; }, back);
}
function save() {
  if (CUR.opened) { var xml = serializeOpened(CUR); S.saved[CUR.id] = xml; CUR.dirty = false; var c = CUR.opened.changes; status('Saved ' + CUR.file + '. ' + (c.length ? 'Changed: ' + c.join('; ') + '.' : 'Nothing changed: the file is written exactly as it was opened.') + ' Everything else is unchanged.'); say('Saved. ' + (c.length ? c.length + ' change(s); everything else unchanged.' : 'No changes.')); if (c.length && !problems().some(function (p) { return p.s === 'e'; })) done('p6'); return; }
  S.saved[CUR.id] = xmlDoc(CUR); status('Saved ' + CUR.file + '.'); say('Saved.');
}
document.addEventListener('keydown', function (e) {
  var mod = e.ctrlKey || e.metaKey;
  if (mod && !e.shiftKey && (e.key === 's' || e.key === 'S')) { e.preventDefault(); save(); return; }
  if (mod && !e.shiftKey && (e.key === 'o' || e.key === 'O')) { e.preventDefault(); openDialog(document.activeElement); return; }
  if (mod && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && S.undo && S.undo.doc === CUR.id && !e.target.closest('#pb-p, #pb-a, .scrim, .pop')) {
    e.preventDefault(); var u = S.undo; S.undo = null;
    if (CUR.opened) { var od = CUR.opened, dom = new DOMParser().parseFromString(u.xml.replace(/^<\?xml[^>]*\?>\n?/, ''), 'application/xml'); od.dom = dom; od.objs = {}; od.byEl = new Map(); Array.prototype.forEach.call(dom.getElementsByTagNameNS(QNS, 'qti-item-body')[0].children, function (el) { if (/custom-interaction$/.test(el.localName)) { var id = uid('x'); od.objs[id] = { id: id, type: el.localName === 'qti-custom-interaction' ? 'custom' : 'pci', el: el }; od.byEl.set(el, id); } }); CUR.objs = od.objs; od.changes.pop(); S.sel = null; }
    else { var j = JSON.parse(u.json); Object.assign(CUR, j); S.sel = u.sel && CUR.objs[u.sel] ? u.sel : null; }
    closePop(false); render(); var el = (S.sel && (objEl(S.sel) || page.querySelector('[data-obj="' + S.sel + '"]'))) || page.querySelector('[data-b], .obj') || $('#tab-' + CUR.id); el.focus(); say('Undone.');
  }
});
document.addEventListener('keydown', function (e) {
  if (e.key !== 'F6' || !scrim.hidden) return; e.preventDefault();
  var regs = [$('#toolbar'), page, $('aside.props'), $('.statusbar')], ae = document.activeElement, cur = regs.findIndex(function (r) { return r.contains(ae); }); if (cur < 0) cur = 1;
  var next = regs[(cur + (e.shiftKey ? regs.length - 1 : 1)) % regs.length];
  if (next === page) { var o = S.sel && (objEl(S.sel) || page.querySelector('[data-obj="' + S.sel + '"]')); (o || page.querySelector('[data-b], .obj') || page).focus(); return; }
  var t = next === regs[0] ? ($('#ctx button') || $('.tbtn[tabindex="0"]', next)) : next === regs[2] ? ($('#pb-p input, #pb-p select, #pb-p button, #pb-p summary') || $('#pt-p')) : $('#sb-probs');
  if (t) t.focus(); say(next === regs[0] ? 'Toolbar' : next === regs[2] ? 'Properties' : 'Status bar');
}, true);
// Tab out of a changed field fires 'change' before 'focusout', with activeElement already on body.
// So remember that the focus is in Properties until it lands somewhere else, and never rebuild the
// panel under it in that window (it would take the next field, and the focus with it).
document.addEventListener('focusin', function (e) { S.inProps = !!e.target.closest('aside.props'); });
$('#pt-p').addEventListener('click', function () { tabs('p'); }); $('#pt-a').addEventListener('click', function () { tabs('a'); });
function tabs(t) { $('#pt-p').setAttribute('aria-selected', String(t === 'p')); $('#pt-a').setAttribute('aria-selected', String(t === 'a')); $('#pt-p').tabIndex = t === 'p' ? 0 : -1; $('#pt-a').tabIndex = t === 'a' ? 0 : -1; $('#pb-p').hidden = t !== 'p'; $('#pb-a').hidden = t !== 'a'; }
$('.ptabs').addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); var t = $('#pt-p').getAttribute('aria-selected') === 'true' ? 'a' : 'p'; tabs(t); $('#pt-' + t).focus(); } });
$$('.views button').forEach(function (b) { b.addEventListener('click', function () {
  var v = b.dataset.view; $$('.views button').forEach(function (y) { y.setAttribute('aria-pressed', String(y === b)); });
  page.hidden = v !== 'page'; $('#altview').hidden = v === 'page';
  if (v === 'xml') { $('#altview').innerHTML = '<pre tabindex="0" aria-label="Item XML, read-only">' + esc(xmlDoc(CUR)) + '</pre>'; $('#altview pre').focus(); } else (page.querySelector('[data-b], .obj') || page).focus();
}); });

/* ================= paths ================= */
function checkPaths() {
  DOCS.forEach(function (d) { if (d.opened) return; Object.keys(d.objs).forEach(function (k) { var o = d.objs[k];
    if (o.type === 'slider' && o.lower === 0 && o.upper === 100 && o.step === 5 && keyText(o)) done('p1');
    if (o.type === 'media' && o.maxPlays === 2 && o.tracks.length) done('p2');
    if (o.type === 'drawing' && o.img.alt.trim() && d.external && d.blocks.some(function (b) { return b.k === 'rubric'; })) done('p3');
    if (o.type === 'upload' && o.types.length === 1 && o.types[0] === 'application/pdf') done('p4');
    if (o.type === 'endatt' && o.does === 'hint' && d.adaptive && /hint/i.test(o.title) && d.blocks.some(function (b) { return b.obj === o.id && txt(b.html).trim(); })) done('p5');
  }); });
}

render();
page.querySelector('[data-b="b3"]').focus();
window.__qe = { docs: function () { return DOCS; }, cur: function () { return CUR; }, xml: function (id) { return xmlDoc(id ? DOCS.filter(function (d) { return d.id === id; })[0] : CUR); }, saved: function (id) { return S.saved[id]; }, sample: function () { return PCI_SAMPLE; } };
})();
