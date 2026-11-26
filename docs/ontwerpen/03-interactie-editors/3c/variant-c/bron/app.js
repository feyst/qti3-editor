(function () {
'use strict';
/* Step 3c, variant C: slider, media, drawing, upload, end attempt, custom, PCI.
   Pattern: ADR 0023 (anatomy, key, Properties, Try it) and ADR 0027 (model C for complex objects).
   Own angle: the summary sentence of the footer is a form. */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function svg(id) { return '<svg class="i" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
function byId(id) { return document.getElementById(id); }
var page = $('#page'), win = $('#win');
function say(t) { var l = $('#live'); l.textContent = ''; setTimeout(function () { l.textContent = t; }, 30); }
function status(t) { $('#sb-msg').textContent = t; }
function tell(t) { say(t); status(t); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
var DONE = {}; function done(k) { DONE[k] = 1; $$('#path li').forEach(function (l) { l.classList.toggle('done', !!DONE[l.dataset.s]); }); }

/* ================= what is in the package (drawn or listed here; the prototype has no files) ================= */
var PICS = { 'floorplan.svg': { w: 560, h: 320 } };
var MEDIA = [
  { src: 'media/welcome.mp3', type: 'audio/mpeg', kind: 'audio', len: '1:24' }, { src: 'media/welcome.ogg', type: 'audio/ogg', kind: 'audio', len: '1:24' },
  { src: 'media/rainforest.mp4', type: 'video/mp4', kind: 'video', len: '2:10' }, { src: 'media/rainforest.webm', type: 'video/webm', kind: 'video', len: '2:10' }];
var VTT = [{ src: 'media/welcome.en.vtt', lang: 'en', name: 'English' }, { src: 'media/welcome.nl.vtt', lang: 'nl', name: 'Nederlands' }, { src: 'media/rainforest.en.vtt', lang: 'en', name: 'English' }];
var MODULES = [{ id: 'exampleLikertScale', type: 'urn:fdc:example.com:202308:pci:likertScale', about: 'Likert scale (five steps)' }, { id: 'shadingD', type: 'urn:fdc:hmhco.com:2019:pci:shading_deps', about: 'Shaded grid' }];
var FILETYPES = [['application/pdf', 'PDF document'], ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Word document'], ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Excel workbook'], ['image/png', 'PNG picture'], ['image/jpeg', 'JPEG picture'], ['text/plain', 'Plain text'], ['audio/mpeg', 'MP3 sound']];
var LANGS = [['en', 'English'], ['nl', 'Dutch'], ['de', 'German'], ['fr', 'French']];
var KINDS = [['subtitles', 'Subtitles'], ['captions', 'Captions (also sounds)'], ['descriptions', 'Description of what is seen'], ['chapters', 'Chapters'], ['metadata', 'Data for scripts']];
function floorplan(w, h) {
  var I = '#55524C';
  return '<svg viewBox="0 0 560 320" width="' + w + '" height="' + h + '" aria-hidden="true" focusable="false"><rect width="560" height="320" fill="#FBFAF7"/><path d="M40 40h480v240H40z" fill="#fff" stroke="' + I + '" stroke-width="4"/><path d="M240 40v130M240 210v70M40 170h120M200 170h40M380 170h140M380 170v-60M380 40v30" stroke="' + I + '" stroke-width="3" fill="none"/><path d="M160 170a40 40 0 0 1 40-40M240 170a40 40 0 0 0-40 40M380 70a40 40 0 0 1 0 40" stroke="' + I + '" stroke-width="1.5" fill="none" stroke-dasharray="3 3"/><path d="M300 280v-8M360 280v-8M300 276h60" stroke="' + I + '" stroke-width="2"/><g font-family="sans-serif" font-size="13" fill="' + I + '"><text x="110" y="110">Kitchen</text><text x="100" y="235">Bathroom</text><text x="290" y="235">Living room</text><text x="430" y="110">Bedroom</text><text x="280" y="100">Hall</text></g></svg>';
}
var PCI_SOURCE = '<?xml version="1.0" encoding="UTF-8"?>\n<!-- Example item with a portable custom interaction (after the 1EdTech "shaded grid" example). -->\n<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"\n  xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd"\n  identifier="shaded-grid" title="Saving for a present" adaptive="false" time-dependent="false" xml:lang="en">\n  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">\n    <qti-correct-response>\n      <qti-value>9</qti-value>\n    </qti-correct-response>\n  </qti-response-declaration>\n  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">\n    <qti-default-value>\n      <qti-value>0.0</qti-value>\n    </qti-default-value>\n  </qti-outcome-declaration>\n  <qti-template-declaration identifier="PRICE" cardinality="single" base-type="integer"/>\n  <qti-item-body>\n    <div>\n      <p>Mary saves $5 every week. She wants to buy a present of $45.</p>\n      <!-- each square is five dollars -->\n      <qti-portable-custom-interaction custom-interaction-type-identifier="urn:fdc:hmhco.com:2019:pci:shading_deps"\n          response-identifier="RESPONSE"\n          data-controls="full" data-render="grid" data-selected_color="green"\n          data-unselected_color="white" data-dimension1_initial="3" data-dimension2_initial="3"\n          data-element_diameter="60" data-value="numShaded">\n        <qti-prompt>Shade the part of the chart that Mary has saved after <em>two</em> weeks.</qti-prompt>\n        <qti-interaction-modules>\n          <qti-interaction-module id="eve" primary-path="modules/lib/eve.js"/>\n          <qti-interaction-module id="raphael" primary-path="modules/lib/raphael.js" fallback-path="https://example.org/lib/raphael.js"/>\n          <qti-interaction-module id="shadingD" primary-path="modules/shading_deps.js"/>\n        </qti-interaction-modules>\n        <qti-interaction-markup>\n          <div class="shading-root" data-vendor-note="keep me"><!-- the module draws here --></div>\n        </qti-interaction-markup>\n        <qti-template-variable template-identifier="PRICE"/>\n        <qti-context-variable identifier="QTI_CONTEXT"/>\n      </qti-portable-custom-interaction>\n    </div>\n  </qti-item-body>\n  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>\n</qti-assessment-item>\n';

/* ================= model =================
   D.docs: open documents. A document: {name, blocks, objs, adaptive, n, rid, src?}.
   src = the XML of an opened file: it is kept whole and only the edited parts are changed (lossless). */
var D = { docs: [], cur: 0 };
var M;   /* the current document */
var S = { sel: null, row: null, tries: {}, view: 'page', undo: null, open: { how: true, key: true, look: false, this: true, more: false }, tried: false, lastBlock: null, pciChanged: false, pciSaved: false };
function newDoc(name) { return { name: name, blocks: [], objs: {}, adaptive: false, n: 0, rid: 0, src: null }; }
function uid(p) { M.n++; return p + M.n; }
function nextRid(base) { M.rid++; return (base || 'RESPONSE') + (M.rid === 1 ? '' : '_' + M.rid); }
function snap() { S.undo = JSON.stringify(D); }
var TYPES = {
  slider: { name: 'Slider', icon: 'i-slider', qti: 'qti-slider-interaction', role: 'slider question', hint: 'Students pick a number on a line.' },
  media: { name: 'Audio or video', icon: 'i-media', qti: 'qti-media-interaction', role: 'audio or video', hint: 'Students listen or watch; you can limit how often.' },
  drawing: { name: 'Drawing on a picture', icon: 'i-draw', qti: 'qti-drawing-interaction', role: 'drawing question', hint: 'Students draw on a picture and hand it in.' },
  upload: { name: 'File upload', icon: 'i-upload', qti: 'qti-upload-interaction', role: 'upload question', hint: 'Students hand in a file.' },
  endattempt: { name: 'Button that ends the attempt', icon: 'i-end', qti: 'qti-end-attempt-interaction', role: 'button', hint: 'For example “Show hint” or “I give up”.' },
  pci: { name: 'Custom question (PCI)', icon: 'i-pci', qti: 'qti-portable-custom-interaction', role: 'custom question', hint: 'A question type from a module in the package.' },
  custom: { name: 'Custom question (outdated)', icon: 'i-pci', qti: 'qti-custom-interaction', role: 'outdated custom question', hint: '' }
};
function mk(type) {
  var o = { id: uid('o'), type: type, rid: nextRid(type === 'endattempt' ? 'HINTREQUEST' : 'RESPONSE'), prompt: '', label: '', xid: '', ariaLabel: '', noTts: false };
  if (type === 'slider') Object.assign(o, { lo: 0, hi: 100, step: 1, stepLabel: false, orient: '', reverse: false, num: 'integer', correct: null, counts: 'exact', from: 0, to: 0, start: '' });
  if (type === 'media') Object.assign(o, { kind: 'audio', sources: [], tracks: [], autostart: false, minPlays: 0, maxPlays: 0, loop: false, controls: true, w: 320, h: 180, coords: '', hideControls: false });
  if (type === 'drawing') Object.assign(o, { pic: { src: 'floorplan.svg', alt: '', w: 560, h: 320, as: 'img' }, scored: 'human', points: 1 });
  if (type === 'upload') Object.assign(o, { types: [], scored: 'human', points: 1 });
  if (type === 'endattempt') Object.assign(o, { title: 'Show hint', counts: false, hint: null });
  return o;
}
function obj(id) { return M.objs[id]; }
function objs() { return M.blocks.filter(function (b) { return b.k === 'obj'; }).map(function (b) { return M.objs[b.id]; }); }
function scoredBy(o) { return o.type === 'drawing' || o.type === 'upload' ? o.scored : ''; }
function autoScored(o) { return o.type === 'slider' && o.correct != null; }
/* Where a human or external score lands. If nothing in the item is scored by rules, it is SCORE itself;
   otherwise this question gets its own outcome, so that the rules can keep writing SCORE (step 4 combines them). */
function scoreOutcome(o) { return objs().some(autoScored) || objs().filter(function (x) { return scoredBy(x) && scoredBy(x) !== 'none'; }).length > 1 ? 'SCORE_' + o.rid : 'SCORE'; }
function rowsOf(o) { return o.type === 'media' ? o.tracks : o.type === 'upload' ? o.types : o.type === 'pci' ? pciData(o) : []; }

/* ================= PCI: the element is kept as XML and edited in place ================= */
var QNS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
function parse(x) { return new DOMParser().parseFromString(x, 'application/xml'); }
function ser(n) { return new XMLSerializer().serializeToString(n); }
/* run fn on the PCI element of this object and store the result */
function pciEdit(o, fn) {
  if (M.src) { var d = parse(M.src), el = d.getElementsByTagName('qti-portable-custom-interaction')[0], decl = M.src.match(/^<\?xml[^>]*\?>\s*/); fn(el, d); M.src = (decl ? decl[0] : '') + ser(d).replace(/^<\?xml[^>]*\?>\s*/, '') + '\n'; S.pciChanged = true; S.pciSaved = false; }
  else { var d2 = parse(o.xml); fn(d2.documentElement, d2); o.xml = ser(d2); }
}
function pciEl(o) { return M.src ? parse(M.src).getElementsByTagName('qti-portable-custom-interaction')[0] : parse(o.xml).documentElement; }
function pciData(o) { var el = pciEl(o), out = []; for (var i = 0; i < el.attributes.length; i++) { var a = el.attributes[i]; if (/^data-/.test(a.name)) out.push({ id: a.name, name: a.name.slice(5), value: a.value }); } return out; }
function kids(el, name) { return Array.prototype.filter.call(el.children, function (c) { return c.localName === name; }); }
function pciInfo(o) {
  var el = pciEl(o), mods = kids(el, 'qti-interaction-modules')[0], mk2 = kids(el, 'qti-interaction-markup')[0];
  var markup = mk2 ? ser(mk2).replace(/^<qti-interaction-markup[^>]*?(\/>|>)/, '').replace(/<\/qti-interaction-markup>$/, '') : '';
  return { type: el.getAttribute('custom-interaction-type-identifier') || '', module: el.getAttribute('module') || '', rid: el.getAttribute('response-identifier') || '', cls: el.getAttribute('class') || '',
    prompt: kids(el, 'qti-prompt')[0] ? kids(el, 'qti-prompt')[0].textContent : '', hasMods: !!mods,
    primary: mods ? mods.getAttribute('primary-configuration') || '' : '', secondary: mods ? mods.getAttribute('secondary-configuration') || '' : '', fallbackCfg: mods ? mods.getAttribute('fallback-configuration') : null,
    mods: mods ? kids(mods, 'qti-interaction-module').map(function (m) { return { id: m.getAttribute('id'), primary: m.getAttribute('primary-path') || '', fallback: m.getAttribute('fallback-path') || '' }; }) : [],
    markup: markup.trim(), tvars: kids(el, 'qti-template-variable').map(function (v) { return v.getAttribute('template-identifier'); }), cvars: kids(el, 'qti-context-variable').map(function (v) { return v.getAttribute('identifier'); }),
    sheets: kids(el, 'qti-stylesheet').length, catalog: kids(el, 'qti-catalog-info').length };
}
function pciName(o) { var t = pciInfo(o).type, m = MODULES.filter(function (x) { return x.type === t; })[0]; return m ? m.about : (t.split(':').pop() || 'unknown type'); }
function declsOfDoc() {   /* declarations of an opened file, for PCI-01/02 and the answer storage */
  if (!M.src) return { resp: {}, tvars: ['PRICE', 'SHOW_EXTRA'], cvars: [] };
  var d = parse(M.src), r = {}; Array.prototype.forEach.call(d.getElementsByTagName('qti-response-declaration'), function (x) { r[x.getAttribute('identifier')] = { bt: x.getAttribute('base-type'), card: x.getAttribute('cardinality') }; });
  return { resp: r, tvars: Array.prototype.map.call(d.getElementsByTagName('qti-template-declaration'), function (x) { return x.getAttribute('identifier'); }), cvars: Array.prototype.map.call(d.getElementsByTagName('qti-context-declaration'), function (x) { return x.getAttribute('identifier'); }) };
}

/* ================= rendering ================= */
function focusKey() { var a = document.activeElement; if (!a || a === document.body || !a.id) return null; var k = { id: a.id }; try { k.s = a.selectionStart; k.e = a.selectionEnd; } catch (e) {} return k; }
function restoreFocus(k) { if (!k) return; var el = byId(k.id); if (el && el !== document.activeElement) { el.focus(); if (k.s != null && el.setSelectionRange) try { el.setSelectionRange(k.s, k.e); } catch (e) {} } }
var SH = {};   /* handlers of the fields in the sentences, by id */
function render() {
  var k = focusKey(); SH = {};
  $('#doctabs').innerHTML = D.docs.map(function (d, i) { return '<span class="doctab" role="tab" id="dt-' + i + '" data-doc="' + i + '" aria-selected="' + (i === D.cur) + '" tabindex="' + (i === D.cur ? 0 : -1) + '">' + esc(d.name) + (d.src && S.pciChanged && !S.pciSaved ? ' •' : '') + '</span>'; }).join('');
  page.innerHTML = M.blocks.map(function (b) {
    if (b.k === 'obj') return objHtml(M.objs[b.id]);
    if (b.k === 'fb') return '<div class="obj fb" id="fbo-' + b.id + '" role="group" aria-label="Feedback, shown when the student presses ' + esc(b.button) + '"><span class="otab" aria-hidden="true">Feedback · shown after “' + esc(b.button) + '”</span><div class="fbtext ph" id="fb-' + b.id + '" data-fb="' + b.id + '" contenteditable="true" role="textbox" aria-label="Hint text" data-ph="Type the hint">' + esc(b.text) + '</div><div class="ofoot"><span class="sum">Shown only after the button is pressed. When it shows, and more feedback: step 5.</span></div></div>';
    if (b.k === 'rubric') return '<div class="obj fb" id="rbo-' + b.id + '" role="group" aria-label="Instructions for the scorer"><span class="otab" aria-hidden="true">For the scorer · not shown to students</span><div class="fbtext ph" id="rb-' + b.id + '" data-rb="' + b.id + '" contenteditable="true" role="textbox" aria-label="Instructions for the scorer" data-ph="What earns the points? What does not?">' + esc(b.text) + '</div></div>';
    return '<' + b.k + ' class="blk" id="' + b.id + '" data-b="' + b.id + '"' + (M.src ? '' : ' contenteditable="true"') + (M.src ? ' tabindex="0"' : '') + '>' + b.html + '</' + b.k + '>';
  }).join('');
  renderCtx(); renderProps(); renderProblems(); checkPaths();
  restoreFocus(k);
}
function sN(id, val, label, fn, attrs) { SH[id] = fn; return '<input class="sf" type="number" id="' + id + '" value="' + (val == null ? '' : val) + '" aria-label="' + esc(label) + '"' + (attrs || ' min="0"') + '>'; }
function sT(id, val, label, fn) { SH[id] = fn; return '<input class="sf" type="text" id="' + id + '" value="' + esc(val) + '" aria-label="' + esc(label) + '">'; }
function sS(id, val, opts, label, fn) { SH[id] = fn; return '<select class="sf" id="' + id + '" aria-label="' + esc(label) + '">' + opts.map(function (p) { return '<option value="' + p[0] + '"' + (String(val) === String(p[0]) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'; }
function scoredPart(o) {
  var out = scoreOutcome(o);
  return ' It is scored by ' + sS('s-sc-' + o.id, o.scored, [['human', 'a person'], ['externalMachine', 'another system'], ['none', 'nobody (not scored)']], 'Who scores it', function (v) { o.scored = v; return v === 'none' ? 'Not scored: the answer is only kept.' : 'Scored by ' + (v === 'human' ? 'a person' : 'another system') + '. The score is stored in ' + scoreOutcome(o) + '.'; }) +
    (o.scored !== 'none' ? ', for at most ' + sN('s-pt-' + o.id, o.points, 'Highest score', function (v) { o.points = Math.max(0, +v || 0); }, ' min="0" step="0.5"') + (o.points === 1 ? ' point' : ' points') + '. <span class="fix">(' + out + ')</span>' : '.');
}
function sentence(o) {
  var s = '', n, i = pciInfo;
  if (o.type === 'slider') {
    n = o.num === 'integer' ? 1 : 0.1;
    s = 'A slider from ' + sN('s-lo-' + o.id, o.lo, 'Lowest value', function (v) { return setBound(o, 'lo', v); }, ' min="0" step="' + n + '"') + ' to ' + sN('s-hi-' + o.id, o.hi, 'Highest value', function (v) { return setBound(o, 'hi', v); }, ' min="0" step="' + n + '"') +
      ' in steps of ' + sN('s-st-' + o.id, o.step, 'Step', function (v) { return setStep(o, v); }, ' min="0" step="' + n + '"') + '. The correct value is ' + sN('s-co-' + o.id, o.correct, 'Correct value', function (v) { return setCorrect(o, v === '' ? null : +v); }, ' min="' + o.lo + '" max="' + o.hi + '" step="' + o.step + '"') +
      ', and ' + sS('s-ct-' + o.id, o.counts, [['exact', 'only that value'], ['range', 'a range']], 'What counts as correct', function (v) { o.counts = v; if (v === 'range') { var c = o.correct == null ? o.lo : o.correct; o.from = clamp(c - o.step, o.lo, o.hi); o.to = clamp(c + o.step, o.lo, o.hi); return 'A range counts: ' + o.from + ' to ' + o.to + '. This uses a scoring rule (step 4).'; } }) + ' counts' +
      (o.counts === 'range' ? ': from ' + sN('s-fr-' + o.id, o.from, 'Correct from', function (v) { o.from = clamp(+v || 0, o.lo, o.hi); if (o.to < o.from) o.to = o.from; }, ' min="' + o.lo + '" max="' + o.hi + '" step="' + o.step + '"') + ' to ' + sN('s-to-' + o.id, o.to, 'Correct up to', function (v) { o.to = clamp(+v || 0, o.lo, o.hi); if (o.from > o.to) o.from = o.to; }, ' min="' + o.lo + '" max="' + o.hi + '" step="' + o.step + '"') : '') + '.';
  }
  if (o.type === 'media') {
    s = 'Students can play this ' + sS('s-lim-' + o.id, o.maxPlays === 0 ? 'any' : 'max', [['any', 'as often as they like'], ['max', 'at most']], 'How often', function (v) { o.maxPlays = v === 'any' ? 0 : Math.max(1, o.minPlays, 2); }) +
      (o.maxPlays !== 0 ? ' ' + sN('s-max-' + o.id, o.maxPlays, 'Most plays', function (v) { return setPlays(o, 'max', v); }, ' min="1"') + (o.maxPlays === 1 ? ' time' : ' times') : '') +
      ' and must play it at least ' + sN('s-min-' + o.id, o.minPlays, 'Fewest plays', function (v) { return setPlays(o, 'min', v); }) + (o.minPlays === 1 ? ' time' : ' times') +
      '. It starts ' + sS('s-auto-' + o.id, o.autostart, [[false, 'when they press play'], [true, 'by itself']], 'How it starts', function (v) { o.autostart = v === 'true'; }) +
      ' and at the end it ' + sS('s-loop-' + o.id, o.loop, [[false, 'stops'], [true, 'starts again']], 'At the end', function (v) { o.loop = v === 'true'; }) + '. <span class="fix">The item records how often it was played (' + o.rid + ').</span>';
  }
  if (o.type === 'drawing') s = 'Students draw on this picture with the drawing tools of the test and hand in the result as a picture.' + scoredPart(o);
  if (o.type === 'upload') s = 'Students hand in one file' + (o.types.length ? ' of ' + (o.types.length === 1 ? 'the type' : 'one of the types') + ' listed above' : ' of any type') + '.' + scoredPart(o);
  if (o.type === 'endattempt') {
    s = 'A button with the text ' + sT('s-ti-' + o.id, o.title, 'Text on the button', function (v) { if (!v.trim()) return { err: 'The button needs a text.' }; o.title = v.trim(); M.blocks.forEach(function (b) { if (b.k === 'fb' && b.id === o.hint) b.button = o.title; }); }) +
      '. Pressing it ends the attempt at once, and that ' + sS('s-cn-' + o.id, o.counts, [[false, 'does not count'], [true, 'counts']], 'Counts as an attempt', function (v) { o.counts = v === 'true'; }) + ' as an attempt. After it the student sees ' +
      sS('s-h-' + o.id, o.hint ? 'hint' : 'none', [['none', 'nothing new yet'], ['hint', 'the feedback below']], 'What the student sees after it', function (v) { return setHint(o, v === 'hint'); }) + '.';
  }
  if (o.type === 'pci') {
    var inf = i(o), dd = declsOfDoc().resp[inf.rid] || { bt: o.bt || 'string', card: o.card || 'single' };
    s = 'This question is a <b>' + esc(pciName(o)) + '</b>. ' + (inf.module ? 'It is run by the module ' + sS('s-mod-' + o.id, inf.module, MODULES.map(function (m) { return [m.id, m.id]; }).concat(MODULES.some(function (m) { return m.id === inf.module; }) ? [] : [[inf.module, inf.module]]), 'Module', function (v) { pciEdit(o, function (el) { el.setAttribute('module', v); }); }) : 'It is run by ' + inf.mods.length + ' module' + (inf.mods.length === 1 ? '' : 's') + ' (' + esc(inf.mods.map(function (m) { return m.id; }).join(', ')) + ')') +
      ' and gets the settings above. It hands back <span class="fix">' + (dd.card === 'single' ? 'one ' : 'several ') + ({ identifier: 'name', string: 'text', integer: 'whole number', float: 'number', boolean: 'yes or no', point: 'point', pair: 'pair', directedPair: 'pair' }[dd.bt] || dd.bt) + (dd.card === 'single' ? '' : 's') + ' (' + esc(inf.rid) + ')</span>.';
  }
  return s ? '<p class="sentence" role="group" aria-label="What happens, as a sentence with fields" id="sen-' + o.id + '">' + s + '</p>' : '';
}
function setBound(o, which, v) {
  v = Math.max(0, +v || 0); if (o.num === 'integer') v = Math.round(v);
  var msg = +v < 0 ? '' : '';
  o[which] = v;
  if (o.hi < o.lo) { if (which === 'lo') o.hi = o.lo; else o.lo = o.hi; msg = 'The other end moved along, so the highest value is not below the lowest.'; }
  if (o.correct != null) o.correct = snapVal(o, o.correct); o.from = clamp(o.from, o.lo, o.hi); o.to = clamp(o.to, o.lo, o.hi);
  return msg;
}
function setStep(o, v) { v = +v || 0; if (v <= 0) return { err: 'The step must be more than 0.' }; if (v % 1 && o.num === 'integer') { o.num = 'float'; o.step = v; return 'The step has decimals, so the answer is now stored as a number with decimals.'; } o.step = v; if (o.correct != null) o.correct = snapVal(o, o.correct); }
function snapVal(o, v) { var n = Math.round((clamp(v, o.lo, o.hi) - o.lo) / o.step); v = o.lo + n * o.step; if (v > o.hi) v -= o.step; return +v.toFixed(4); }
function setCorrect(o, v) { if (v == null || isNaN(v)) { o.correct = null; return 'No correct value.'; } var w = snapVal(o, v); o.correct = w; return 'Correct value ' + w + (w !== v ? ' (the nearest step)' : '') + '.'; }
function setPlays(o, which, v) {
  v = Math.max(which === 'max' ? 1 : 0, Math.round(+v || 0));
  if (which === 'max') { o.maxPlays = v; if (o.minPlays > v) { o.minPlays = v; return 'The minimum went down to ' + v + ', so it is not above the maximum.'; } }
  else { o.minPlays = v; if (o.maxPlays !== 0 && o.maxPlays < v) { o.maxPlays = v; return 'The maximum went up to ' + v + ', so it is not below the minimum.'; } }
}
function setHint(o, on) {
  if (on && !o.hint) { var id = uid('f'); o.hint = id; var i = M.blocks.findIndex(function (b) { return b.id === o.id; }); M.blocks.splice(i + 1, 0, { k: 'fb', id: id, text: '', button: o.title, ident: 'HINT_' + o.rid }); return { say: 'Feedback block added below the button. Tab to it and type the hint.', focus: 'fb-' + id }; }
  if (!on && o.hint) { M.blocks = M.blocks.filter(function (b) { return b.id !== o.hint; }); o.hint = null; return 'The feedback block is removed. Ctrl+Z puts it back.'; }
}
function objLabel(o) { return TYPES[o.type].name + (o.type === 'pci' ? ', ' + pciName(o) : '') + (o.prompt ? ', ' + o.prompt : '') + '. ' + summaryPlain(o); }
function summaryPlain(o) {
  if (o.type === 'slider') return 'From ' + o.lo + ' to ' + o.hi + ', step ' + o.step + ', ' + (o.correct == null ? 'no correct value yet' : 'correct value ' + (o.counts === 'range' ? o.from + ' to ' + o.to : o.correct));
  if (o.type === 'media') return (o.sources[0] ? o.sources[0].src.split('/').pop() : 'no file yet') + ', ' + (o.maxPlays ? 'at most ' + o.maxPlays + ' plays' : 'any number of plays') + ', ' + o.tracks.length + ' text track' + (o.tracks.length === 1 ? '' : 's');
  if (o.type === 'drawing' || o.type === 'upload') return o.scored === 'none' ? 'Not scored' : 'Scored by ' + (o.scored === 'human' ? 'a person' : 'another system');
  if (o.type === 'endattempt') return 'Button “' + o.title + '”, ' + (o.counts ? 'counts' : 'does not count') + ' as an attempt';
  if (o.type === 'pci') return pciData(o).length + ' settings';
  return 'Kept exactly as it is';
}
function trackPos(o, v) { var f = (v - o.lo) / ((o.hi - o.lo) || 1); return (o.reverse ? 1 - f : f) * 100; }
function sliderHtml(o, tryVal, id) {
  var ticks = '', n = Math.round((o.hi - o.lo) / o.step), every = n > 20 ? Math.ceil(n / 20) : 1, i;
  if (n > 0 && n <= 400) for (i = 0; i <= n; i += every) { var v = +(o.lo + i * o.step).toFixed(4); ticks += '<span class="tick" style="left:' + trackPos(o, v) + '%"></span>' + (o.stepLabel && (n / every) <= 20 ? '<span class="tlab" style="left:' + trackPos(o, v) + '%">' + v + '</span>' : ''); }
  var val = tryVal !== undefined ? tryVal : o.correct, shown = val == null ? (o.reverse ? o.hi : o.lo) : val, a = o.reverse ? o.hi : o.lo, z = o.reverse ? o.lo : o.hi;
  var band = tryVal === undefined && o.counts === 'range' ? '<span class="band" style="left:' + Math.min(trackPos(o, o.from), trackPos(o, o.to)) + '%;width:' + Math.abs(trackPos(o, o.to) - trackPos(o, o.from)) + '%"></span>' : '';
  return '<div class="sl"><span class="end" aria-hidden="true">' + a + '</span><div class="track" id="' + id + '" data-track="' + o.id + '" role="slider" tabindex="0" aria-orientation="horizontal" aria-valuemin="' + o.lo + '" aria-valuemax="' + o.hi + '" aria-valuenow="' + shown + '" aria-valuetext="' + (val == null ? (tryVal !== undefined ? 'not moved yet' : 'no correct value yet') : val) + '" aria-label="' + (tryVal !== undefined ? esc(o.prompt || 'Slider') : 'Correct value on the slider') + '"><span class="line"></span>' + ticks + band + '<span class="thumb' + (val == null ? ' none' : '') + '" style="left:' + trackPos(o, shown) + '%"></span>' + (val != null ? '<span class="val" style="left:' + trackPos(o, shown) + '%">' + val + '</span>' : '') + '</div><span class="end" aria-hidden="true">' + z + '</span></div>' +
    (o.orient === 'vertical' && tryVal === undefined ? '<div class="keytxt">Shown upright in the test (drawn flat here).</div>' : '');
}
function rowMenuBtn(o, r, name) { return '<button class="kbtn sq quiet" type="button" id="rm-' + cssId(r.id) + '" data-menu="' + esc(r.id) + '" aria-haspopup="menu" aria-label="' + esc('More for ' + name) + '">' + svg('i-more') + '</button>'; }
function cssId(s) { return String(s).replace(/[^A-Za-z0-9_-]/g, '_'); }
function rowsHtml(o) {
  var h = '';
  if (o.type === 'media') {
    h += '<div class="setlabel" id="rl-' + o.id + '">Subtitles and other text tracks</div><ol class="rows" aria-labelledby="rl-' + o.id + '">' + o.tracks.map(function (t, n) {
      return '<li class="row' + (t.def ? ' correct' : '') + (S.row === t.id ? ' focus-row' : '') + '" data-row="' + t.id + '"><span class="gut"><span class="pos" aria-hidden="true">' + (n + 1) + '</span>' + svg('i-cc') + '</span><span style="display:grid"><input class="lab" id="lab-' + t.id + '" data-lab="' + t.id + '" value="' + esc(t.label) + '" placeholder="Name students see in the subtitle menu" aria-label="Name of text track ' + (n + 1) + '" autocomplete="off"><span class="rowinfo muted">' + esc(KINDS.filter(function (k) { return k[0] === t.kind; })[0][1]) + ' · ' + esc(LANGS.filter(function (l) { return l[0] === t.lang; })[0][1]) + ' · <code>' + esc(t.src.split('/').pop()) + '</code></span></span>' +
        '<span class="key"><button class="kbtn ok" type="button" id="def-' + t.id + '" data-def="' + t.id + '" aria-pressed="' + !!t.def + '">' + svg('i-check') + 'Shown by default<span class="sr">, ' + esc(t.label || 'track ' + (n + 1)) + '</span></button>' + rowMenuBtn(o, t, t.label || 'track ' + (n + 1)) + '</span></li>';
    }).join('') + '</ol><button class="kbtn" type="button" id="add-' + o.id + '" data-addtrack="' + o.id + '">' + svg('i-plus') + 'Add subtitles…</button>';
    h += '<div class="setlabel" id="fl-' + o.id + '">Files (the player takes the first one it can play)</div><ol class="rows" aria-labelledby="fl-' + o.id + '">' + o.sources.map(function (f, n) { return '<li class="row"><span class="gut"><span class="pos" aria-hidden="true">' + (n + 1) + '</span>' + svg('i-file') + '</span><span class="rowinfo"><code>' + esc(f.src) + '</code> · ' + esc(f.type) + '</span><span class="key"><button class="kbtn sq quiet" type="button" id="fx-' + o.id + '-' + n + '" data-delsrc="' + n + '" aria-label="Remove ' + esc(f.src.split('/').pop()) + '"' + (o.sources.length === 1 ? ' aria-disabled="true"' : '') + '>×</button></span></li>'; }).join('') + '</ol><button class="kbtn" type="button" id="addf-' + o.id + '" data-addsrc="' + o.id + '">' + svg('i-plus') + 'Add another format…</button>';
  }
  if (o.type === 'upload') {
    h += '<div class="setlabel" id="rl-' + o.id + '">File types students may hand in' + (o.types.length ? '' : ' (none listed: any file)') + '</div><ol class="rows" aria-labelledby="rl-' + o.id + '">' + o.types.map(function (t, n) {
      return '<li class="row' + (S.row === t.id ? ' focus-row' : '') + '" data-row="' + t.id + '"><span class="gut"><span class="pos" aria-hidden="true">' + (n + 1) + '</span>' + svg('i-file') + '</span><span class="rowinfo"><b>' + esc(t.label) + '</b> · <code>' + esc(t.mime) + '</code></span><span class="key"><button class="kbtn sq quiet" type="button" id="tx-' + t.id + '" data-deltype="' + t.id + '" aria-label="Remove ' + esc(t.label) + '">×</button></span></li>';
    }).join('') + '</ol><button class="kbtn" type="button" id="add-' + o.id + '" data-addtype="' + o.id + '" aria-haspopup="menu">' + svg('i-plus') + 'Add a file type</button>';
  }
  if (o.type === 'pci') {
    var data = pciData(o);
    h += '<div class="setlabel" id="rl-' + o.id + '">Settings the module receives</div><ol class="rows" aria-labelledby="rl-' + o.id + '">' + data.map(function (r, n) {
      var c = cssId(r.id);
      return '<li class="row two' + (S.row === r.id ? ' focus-row' : '') + '" data-row="' + r.id + '"><span class="gut"><span class="pos" aria-hidden="true">' + (n + 1) + '</span></span><input class="lab mono" id="dn-' + c + '" data-dname="' + r.id + '" value="' + esc(r.name) + '" aria-label="Name of setting ' + (n + 1) + '" spellcheck="false" autocomplete="off"><input class="lab" id="lab-' + c + '" data-dval="' + r.id + '" value="' + esc(r.value) + '" aria-label="Value of ' + esc(r.name) + '" autocomplete="off"><span class="key">' + rowMenuBtn(o, r, r.name) + '</span></li>';
    }).join('') + '</ol><button class="kbtn" type="button" id="add-' + o.id + '" data-adddata="' + o.id + '">' + svg('i-plus') + 'Add a setting</button>';
  }
  return h;
}
function viewHtml(o) {
  if (o.type === 'slider') return sliderHtml(o, undefined, 'tr-' + o.id);
  if (o.type === 'media') { var f = o.sources[0], m = f ? MEDIA.filter(function (x) { return x.src === f.src; })[0] : null; return '<div class="player" aria-hidden="true">' + (o.kind === 'video' ? '<span class="vid">' + o.w + ' × ' + o.h + '</span>' : '') + svg('i-play') + '<span class="bar"><i style="width:0"></i></span><span>0:00 / ' + (m ? m.len : '–:––') + '</span>' + (o.tracks.length ? svg('i-cc') : '') + '<span class="muted">' + (f ? esc(f.src.split('/').pop()) : 'no file') + '</span></div>'; }
  if (o.type === 'drawing') return '<div class="pic" style="cursor:default" role="img" aria-label="' + esc('Picture students draw on: ' + (o.pic.alt || 'not described yet')) + '">' + floorplan(o.pic.w, o.pic.h) + '</div>';
  if (o.type === 'upload') return '<div class="dropzone" aria-hidden="true">' + svg('i-upload') + ' Choose a file… <span class="muted">(what the student sees)</span></div>';
  if (o.type === 'pci') { var i = pciInfo(o); return '<div class="pcicard">' + '<span class="big">' + svg('i-pci') + '</span><b>' + esc(pciName(o)) + '</b><span>Type <code>' + esc(i.type) + '</code></span><span>' + (i.module ? 'Module <code>' + esc(i.module) + '</code>' : 'Modules <code>' + esc(i.mods.map(function (m) { return m.id; }).join(', ')) + '</code>') + '</span><span class="muted">The editor cannot show this question type itself: the module draws it. Try it loads it in the player.</span></div>'; }
  if (o.type === 'custom') return '<div class="pcicard"><span class="big">' + svg('i-pci') + '</span><b>Outdated custom question</b><span class="muted">QTI 3 replaced this by the portable custom interaction (PCI). The editor keeps it exactly as it is and cannot change or show it.</span></div><pre class="rawxml" tabindex="0" aria-label="The XML that is kept">' + esc(o.xml) + '</pre>';
  return '';
}
function flagHtml(o) { var pr = problemsOf(o).filter(function (p) { return p.sev !== 'h' && p.sev !== 'n'; }), err = pr.some(function (p) { return p.sev === 'e'; }); return pr.length ? '<span class="flag' + (err ? ' err' : '') + '" aria-hidden="true">' + svg(err ? 'i-error' : 'i-warn') + pr.length + (pr.length === 1 ? ' problem' : ' problems') + '</span>' : ''; }
function objHtml(o) {
  if (S.tries[o.id]) return tryHtml(o);
  var t = TYPES[o.type], h, sel = S.sel === o.id;
  if (o.type === 'endattempt') {
    h = '<div class="obj' + (sel ? ' is-sel' : '') + '" id="obj-' + o.id + '" data-obj="' + o.id + '" tabindex="0" role="group" aria-roledescription="' + t.role + '" aria-label="' + esc(objLabel(o)) + '"><span class="otab" aria-hidden="true">' + svg(t.icon) + esc(t.name) + ' · stands in the text</span>' + flagHtml(o) +
      '<p style="margin:0"><span class="eabtn" aria-hidden="true">' + esc(o.title) + '</span></p>' + sentence(o);
    if (!M.adaptive) h += '<div class="offer" role="group" aria-label="This item is not adaptive"><span>Students get one attempt at this item, so a button that ends the attempt ends the item. For a hint they need to be able to try again.</span><button class="kbtn" type="button" id="adapt-' + o.id + '" data-adaptive="1">Let students try again (adaptive item)</button></div>';
    return h + footHtml(o) + '</div>';
  }
  h = '<div class="obj' + (sel ? ' is-sel' : '') + '" id="obj-' + o.id + '" data-obj="' + o.id + '" tabindex="0" role="group" aria-roledescription="' + t.role + '" aria-label="' + esc(objLabel(o)) + '">';
  h += '<span class="otab" aria-hidden="true">' + svg(t.icon) + esc(o.type === 'media' ? (o.kind === 'video' ? 'Video' : 'Audio') : o.type === 'pci' ? 'Custom question (PCI): ' + pciName(o) : t.name) + '</span>' + flagHtml(o);
  if (o.type === 'custom') return h + viewHtml(o) + footHtml(o) + '</div>';
  h += '<div class="prompt ph" id="pr-' + o.id + '" data-prompt="' + o.id + '" contenteditable="true" role="textbox" aria-label="Question or instruction" data-ph="Question or instruction (optional prompt)">' + esc(o.type === 'pci' ? pciInfo(o).prompt : o.prompt) + '</div>';
  h += viewHtml(o) + '<div id="rows-' + o.id + '">' + rowsHtml(o) + '</div>' + sentence(o);
  if (o.type === 'media' && o.autostart && o.minPlays === 0 && o.maxPlays === 0) h += '';
  return h + footHtml(o) + '</div>';
}
function footHtml(o) {
  var b = '';
  if (o.type === 'drawing' || o.type === 'upload') b += (o.scored === 'human' ? '<button class="kbtn" type="button" id="rub-' + o.id + '" data-rubric="' + o.id + '">' + (hasRubric(o) ? 'Go to the scorer instructions' : svg('i-plus') + 'Add scorer instructions') + '</button>' : '') + '<button class="kbtn quiet" type="button" id="sc-' + o.id + '" data-scoring="1">' + svg('i-score') + 'Scoring…</button>';
  if (o.type === 'slider' || o.type === 'media' || o.type === 'pci') b += '<button class="kbtn quiet" type="button" id="sc-' + o.id + '" data-scoring="1">' + svg('i-score') + 'Scoring…</button>';
  if (o.type === 'endattempt') b += '<button class="kbtn quiet" type="button" id="sc-' + o.id + '" data-feedback="1">Feedback… (step 5)</button>';
  return '<div class="ofoot"><span class="sum">' + (o.type === 'custom' ? 'Kept exactly as it is.' : '') + '</span>' + b + (o.type === 'custom' ? '' : '<button class="kbtn" type="button" id="try-' + o.id + '" data-try="' + o.id + '">' + svg('i-play') + 'Try it</button>') + '<button class="kbtn" type="button" id="done-' + o.id + '" data-done="1">Done</button></div>';
}
function hasRubric(o) { return M.blocks.some(function (b) { return b.k === 'rubric' && b.for === o.id; }); }

/* ================= events on the page ================= */
function objOf(el) { var x = el && el.closest && el.closest('[data-obj]'); return x ? M.objs[x.dataset.obj] : null; }
function select(oid, rowId) { if (S.sel === oid && S.row === (rowId || null)) return; S.sel = oid; S.row = rowId || null; $$('.obj[data-obj]', page).forEach(function (el) { el.classList.toggle('is-sel', el.dataset.obj === oid); }); $$('.row[data-row]', page).forEach(function (el) { el.classList.toggle('focus-row', !!rowId && el.dataset.row === rowId); }); renderCtx(); if (!$('.props').contains(document.activeElement)) renderProps(); }
/* run a change: undo point, handler, re-render, keep the focus, say what happened */
function apply(fn, v, el) {
  snap(); S.remap = null; var r = fn(v, el), map = S.remap, mapId = function (id) { return id && map ? id.replace(map[0], map[1]) : id; };
  if (r === false) return;
  if (r && r.err) { if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } tell(r.err); return; }
  var keepHere = el && el.tagName === 'SELECT' && el.closest('.sentence');   /* arrowing through a list must not throw the focus elsewhere */
  var went = S.nextId && Date.now() - S.nextAt < 300 ? { id: mapId(S.nextId) } : null;
  var kf = r && r.focus && !keepHere ? { id: r.focus } : went || focusKey();
  if (kf) kf.id = mapId(kf.id);
  render(); restoreFocus(kf); if (r && r.select && document.activeElement.select) document.activeElement.select();
  /* a change event can fire while the focus is still on its way (Tab): look again when it has landed */
  setTimeout(function () { if (!document.activeElement || document.activeElement === document.body) { var again = S.nextId && Date.now() - S.nextAt < 300 ? byId(mapId(S.nextId)) : null; (again || (kf && byId(kf.id)) || (S.sel && byId('obj-' + S.sel)) || page.firstElementChild).focus(); } }, 0);
  if (!document.activeElement || document.activeElement === document.body) { var f = (S.sel && byId('obj-' + S.sel)) || $('.ptab[aria-selected="true"]'); f.focus(); }
  var msg = typeof r === 'string' ? r : r && r.say; if (msg) tell(msg);
}
page.addEventListener('focusin', function (e) {
  var o = objOf(e.target), t = e.target;
  if (!o) { if (t.dataset && t.dataset.b) S.lastBlock = t.dataset.b; if (S.sel && !t.closest('.fb')) select(null, null); return; }
  var rid = t.dataset.lab || t.dataset.def || t.dataset.menu || t.dataset.dname || t.dataset.dval || t.dataset.deltype;
  select(o.id, rid || (t.closest('.row') ? S.row : null));
});
page.addEventListener('change', function (e) {
  var t = e.target, o = objOf(t); if (!o || S.tries[o.id]) return;
  /* wait until the focus has arrived at the next field (Tab), then change and re-render */
  if (SH[t.id]) { apply(SH[t.id], t.value, t); return; }
  if (t.dataset.dname) { var nm = t.value.trim(); apply(function () { if (!/^[a-z][a-z0-9_.-]*$/.test(nm)) return { err: 'A setting name starts with a small letter and has only small letters, digits, _ . and -. It is stored as data-' + (nm || 'name') + '.' }; if (pciData(o).some(function (r) { return r.id !== t.dataset.dname && r.name === nm; })) return { err: 'There is already a setting with this name.' }; var old = t.dataset.dname; pciEdit(o, function (el) { var v = el.getAttribute(old); var names = []; for (var i = 0; i < el.attributes.length; i++) names.push([el.attributes[i].name, el.attributes[i].value]); names.forEach(function (a) { el.removeAttribute(a[0]); }); names.forEach(function (a) { el.setAttribute(a[0] === old ? 'data-' + nm : a[0], a[0] === old ? v : a[1]); }); }); S.row = 'data-' + nm; S.remap = [cssId(old), cssId('data-' + nm)];   /* the ids of this row change with its name: the focus follows */
      return { say: 'Setting renamed to ' + nm + '.' }; }, null, t); return; }
  if (t.dataset.dval) { var tv = t.value; apply(function () { pciEdit(o, function (el) { el.setAttribute(t.dataset.dval, tv); }); return 'Setting ' + t.dataset.dval.slice(5) + ' is now “' + tv + '”.'; }, null, t); }
});
page.addEventListener('input', function (e) {
  var t = e.target, o = objOf(t); S.dirty = true;
  if (t.dataset.b) { M.blocks.filter(function (b) { return b.id === t.dataset.b; })[0].html = t.innerHTML; return; }
  if (t.dataset.fb || t.dataset.rb) { M.blocks.filter(function (b) { return b.id === (t.dataset.fb || t.dataset.rb); })[0].text = t.textContent; if (!t.textContent) t.innerHTML = ''; renderProblems(); return; }
  if (!o) return;
  if (t.dataset.prompt) { if (o.type === 'pci') pciEdit(o, function (el, d) { var p = kids(el, 'qti-prompt')[0]; if (!p) { p = d.createElementNS(QNS, 'qti-prompt'); el.insertBefore(p, el.firstChild); } p.textContent = t.textContent; }); else o.prompt = t.textContent; if (!t.textContent) t.innerHTML = ''; return; }
  if (t.dataset.lab) { var tr = o.tracks.filter(function (x) { return x.id === t.dataset.lab; })[0]; if (tr) tr.label = t.value; renderProblems(); }
});
function rowById(o, id) { return rowsOf(o).filter(function (r) { return r.id === id; })[0]; }
function moveRow(o, id, d) {
  var list = o.type === 'media' ? o.tracks : o.type === 'upload' ? o.types : null, i, j;
  if (o.type === 'pci') { var data = pciData(o); i = data.findIndex(function (r) { return r.id === id; }); j = i + d; if (j < 0 || j >= data.length) { tell(d < 0 ? 'Already at the top.' : 'Already at the bottom.'); return; } apply(function () { pciEdit(o, function (el) { var all = []; for (var k = 0; k < el.attributes.length; k++) all.push([el.attributes[k].name, el.attributes[k].value]); var a = all.findIndex(function (x) { return x[0] === id; }), b = all.findIndex(function (x) { return x[0] === data[j].id; }), tmp = all[a]; all[a] = all[b]; all[b] = tmp; all.forEach(function (x) { el.removeAttribute(x[0]); }); all.forEach(function (x) { el.setAttribute(x[0], x[1]); }); }); return 'Moved ' + (d < 0 ? 'up' : 'down') + '. The order of settings has no meaning for the module.'; }); return; }
  i = list.findIndex(function (r) { return r.id === id; }); j = i + d; if (j < 0 || j >= list.length) { tell(d < 0 ? 'Already at the top.' : 'Already at the bottom.'); return; }
  apply(function () { var r = list.splice(i, 1)[0]; list.splice(j, 0, r); return 'Moved ' + (d < 0 ? 'up' : 'down') + '. Now ' + (j + 1) + ' of ' + list.length + '.'; });
}
function delRow(o, id) {
  apply(function () {
    var name;
    if (o.type === 'media') { name = (rowById(o, id).label || 'text track'); o.tracks = o.tracks.filter(function (t) { return t.id !== id; }); }
    else if (o.type === 'upload') { name = rowById(o, id).label; o.types = o.types.filter(function (t) { return t.id !== id; }); }
    else { name = 'setting ' + id.slice(5); pciEdit(o, function (el) { el.removeAttribute(id); }); }
    S.row = null; return { say: cap(name) + ' removed. Ctrl+Z puts it back.', focus: 'add-' + o.id };
  });
}
function toggleDefault(o, id) { apply(function () { var t = rowById(o, id), on = !t.def; o.tracks.forEach(function (x) { if (x.kind === t.kind || on) x.def = false; }); t.def = on; return (t.label || 'This track') + (on ? ' is shown by default; students can still switch it off.' : ' is no longer shown by default.'); }); }
page.addEventListener('click', function (e) {
  var o = objOf(e.target); if (!o) return;
  if (S.tries[o.id]) { tryClick(o, e); return; }
  var t = e.target.closest('button'); if (!t) { if (S.sel !== o.id) select(o.id, null); return; }
  var d = t.dataset;
  if (t.getAttribute('aria-disabled') === 'true') { tell('A file is needed: add another format first, then remove this one.'); return; }
  if (d.def) toggleDefault(o, d.def);
  else if (d.menu) rowMenu(o, d.menu, t);
  else if (d.addtrack) trackDialog(o, t);
  else if (d.addsrc) sourceDialog(o, t);
  else if (d.delsrc) apply(function () { o.sources.splice(+d.delsrc, 1); return { say: 'File removed.', focus: 'addf-' + o.id }; });
  else if (d.addtype) typeMenu(o, t);
  else if (d.deltype) delRow(o, d.deltype);
  else if (d.adddata) apply(function () { var n = 1, data = pciData(o); while (data.some(function (r) { return r.name === 'setting' + n; })) n++; pciEdit(o, function (el) { el.setAttribute('data-setting' + n, ''); }); S.row = 'data-setting' + n; return { say: 'Setting added. Type its name, then its value.', focus: 'dn-data-setting' + n, select: true }; });
  else if (d.adaptive) apply(function () { M.adaptive = true; return { say: 'The item is now adaptive: students can try again until the item says it is finished. When that is: step 4 and 5.', focus: 's-ti-' + o.id }; });
  else if (d.rubric) { var rb = M.blocks.filter(function (b) { return b.k === 'rubric' && b.for === o.id; })[0]; if (rb) { byId('rb-' + rb.id).focus(); return; } apply(function () { var id = uid('r'), i = M.blocks.findIndex(function (b) { return b.id === o.id; }); M.blocks.splice(i + 1, 0, { k: 'rubric', id: id, for: o.id, text: '' }); return { say: 'Instructions for the scorer added below the question. Students do not see them.', focus: 'rb-' + id }; }); }
  else if (d.scoring) tell('Points, part marks and own rules are set in Scoring (step 4).' + (scoredBy(o) && o.scored !== 'none' ? ' This question is scored by ' + (o.scored === 'human' ? 'a person' : 'another system') + '; the score lands in ' + scoreOutcome(o) + '.' : ''));
  else if (d.feedback) tell('Feedback blocks and when they show are designed in step 5. The hint below this button is the simplest case.');
  else if (d.try) startTry(o);
  else if (d.done) { byId('obj-' + o.id).focus(); tell('Done. ' + objLabel(o)); }
});
page.addEventListener('keydown', function (e) {
  var t = e.target, o = objOf(t), k = e.key;
  if (!o) return;
  if (S.tries[o.id]) { tryKey(e, o); return; }
  if (t.dataset.track) { sliderKey(e, o, false); return; }
  var rid = t.dataset.lab || t.dataset.def || t.dataset.menu || t.dataset.dname || t.dataset.dval;
  if (rid) {
    var list = rowsOf(o), i = list.findIndex(function (r) { return r.id === rid; });
    if (e.altKey && e.shiftKey && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); moveRow(o, rid, k === 'ArrowUp' ? -1 : 1); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'Enter' && o.type === 'media') { e.preventDefault(); toggleDefault(o, rid); return; }
    if ((e.shiftKey && k === 'F10') || k === 'ContextMenu') { e.preventDefault(); rowMenu(o, rid, t); return; }
    if (k === 'Enter' && t.tagName === 'INPUT') { e.preventDefault(); if (t.dataset.dname) { S.nextId = 'lab-' + cssId(rid); S.nextAt = Date.now(); byId(S.nextId).focus(); return; } t.dispatchEvent(new Event('change', { bubbles: true })); var nx = rowsOf(o)[i + 1]; var el = nx ? byId((o.type === 'pci' ? 'dn-' : 'lab-') + cssId(nx.id)) : byId('add-' + o.id); if (el) el.focus(); return; }
    if (k === 'Delete' && t.tagName === 'BUTTON') { e.preventDefault(); delRow(o, rid); return; }
  }
  if (t.dataset.prompt) { if (k === 'Enter') { e.preventDefault(); var f = $('#obj-' + o.id + ' .track, #obj-' + o.id + ' .lab, #obj-' + o.id + ' .sentence .sf, #obj-' + o.id + ' .kbtn'); if (f) f.focus(); } if (k === 'Escape') { e.preventDefault(); byId('obj-' + o.id).focus(); } return; }
  if (t.id === 'obj-' + o.id) {
    if (k === 'Enter') { e.preventDefault(); (byId('pr-' + o.id) || $('#obj-' + o.id + ' .sf') || byId('done-' + o.id)).focus(); }
    else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); delObj(o); }
    else if ((e.shiftKey && k === 'F10') || k === 'ContextMenu') { e.preventDefault(); objMenu(o, t); }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); var sib = k === 'ArrowUp' ? t.previousElementSibling : t.nextElementSibling; if (sib) sib.focus(); else tell(k === 'ArrowUp' ? 'First block.' : 'Last block.'); }
    return;
  }
  if (k === 'Escape') { e.preventDefault(); byId('obj-' + o.id).focus(); }
});
function sliderKey(e, o, trying) {
  var k = e.key, t = S.tries[o.id], cur = trying ? t.val : o.correct, d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[k], v;
  if (k === 'Escape') { e.preventDefault(); if (trying) stopTry(o); else byId('obj-' + o.id).focus(); return; }
  if (d && o.reverse && (k === 'ArrowRight' || k === 'ArrowLeft')) d = -d;
  if (d) v = (cur == null ? (d > 0 ? o.lo - o.step : o.hi + o.step) : cur) + d * o.step; else if (k === 'Home') v = o.lo; else if (k === 'End') v = o.hi; else if ((k === 'Delete' || k === 'Backspace') && !trying) v = null; else return;
  e.preventDefault(); setSlider(o, v, trying);
}
function setSlider(o, v, trying) {
  var id = (trying ? 'tt-' : 'tr-') + o.id;
  if (trying) { S.tries[o.id].val = snapVal(o, v); S.tries[o.id].msg = ''; redrawObj(o, id); say(String(S.tries[o.id].val)); return; }
  snap(); o.correct = v == null ? null : snapVal(o, v); if (o.counts === 'range' && o.correct != null && (o.correct < o.from || o.correct > o.to)) { o.from = clamp(o.correct - o.step, o.lo, o.hi); o.to = clamp(o.correct + o.step, o.lo, o.hi); }
  redrawObj(o, id); renderProps(); renderProblems(); checkPaths(); say(o.correct == null ? 'No correct value.' : 'Correct value ' + o.correct + '.');
}
function redrawObj(o, focusId) { var el = byId('obj-' + o.id); if (!el) return; el.outerHTML = objHtml(o); var f = byId(focusId); if (f) f.focus(); }
var dragTrack = null;
function trackVal(o, el, e) { var r = el.getBoundingClientRect(), f = clamp((e.clientX - r.left) / r.width, 0, 1); if (o.reverse) f = 1 - f; return o.lo + f * (o.hi - o.lo); }
page.addEventListener('pointerdown', function (e) { var el = e.target.closest('[data-track]'); if (!el) return; var o = M.objs[el.dataset.track]; e.preventDefault(); dragTrack = { o: o.id, trying: !!S.tries[o.id] }; setSlider(o, trackVal(o, el, e), dragTrack.trying); });
document.addEventListener('pointermove', function (e) { if (!dragTrack) return; var o = M.objs[dragTrack.o], el = byId((dragTrack.trying ? 'tt-' : 'tr-') + o.id); if (el) setSlider(o, trackVal(o, el, e), dragTrack.trying); });
document.addEventListener('pointerup', function () { dragTrack = null; });
function delObj(o) { snap(); var i = M.blocks.findIndex(function (b) { return b.id === o.id; }); M.blocks = M.blocks.filter(function (b) { return b.id !== o.id && b.id !== o.hint && !(b.k === 'rubric' && b.for === o.id); }); delete M.objs[o.id]; S.sel = null; S.row = null; render(); var nx = page.children[Math.min(i, page.children.length - 1)]; if (nx) nx.focus(); tell('Question deleted' + (o.hint ? ', with its feedback block' : '') + '. Ctrl+Z restores it.'); }
document.addEventListener('focusin', function () { S.dirty = false; });
/* a change event fires while the focus is on its way to the next field: remember where it was going */
document.addEventListener('focusout', function (e) { S.nextId = e.relatedTarget && e.relatedTarget.id ? e.relatedTarget.id : null; S.nextAt = Date.now(); });
document.addEventListener('keydown', function (e) {
  var k = e.key, o = S.sel && M.objs[S.sel];
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 'F2' && o && o.type !== 'custom') { e.preventDefault(); if (S.tries[o.id]) stopTry(o); else startTry(o); return; }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (k === 's' || k === 'S')) { e.preventDefault(); save(); return; }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (k === 'z' || k === 'Z') && S.undo) {
    var t = e.target; if ((t.isContentEditable || /INPUT|TEXTAREA/.test(t.tagName)) && S.dirty) return;
    e.preventDefault(); var kf = focusKey(); D = JSON.parse(S.undo); M = D.docs[D.cur]; S.undo = null; if (S.sel && !M.objs[S.sel]) S.sel = null; S.tries = {}; render(); restoreFocus(kf);
    if (!document.activeElement || document.activeElement === document.body) { var f = (S.sel && byId('obj-' + S.sel)) || page.firstElementChild; if (f) f.focus(); }
    tell('Undone.');
  }
});
/* Save: ADR 0013, always possible. On an opened file it reports what changed against the file as it was opened. */
function save() {
  if (!M.src) { tell('Saved. ' + (allProblems().filter(function (p) { return p.sev === 'e'; }).length ? 'There are errors: they block export, not saving.' : 'No errors.')); return; }
  var diff = xmlDiff(parse(PCI_SOURCE).documentElement, parse(M.src).documentElement, '');
  S.pciSaved = true; if (S.pciChanged && diff.length) S.lossless = diff;
  render(); tell('Saved ' + M.name + '. Compared with the file as it was opened: ' + (diff.length ? diff.length + (diff.length === 1 ? ' change' : ' changes') + ' (' + diff.join('; ') + '). Everything else is exactly as it was, comments included.' : 'no changes.'));
}
/* compares two XML trees node by node: elements, attributes, text and comments */
function xmlDiff(a, b, path) {
  var out = [], here = path + '/' + a.nodeName, i;
  if (a.nodeName !== b.nodeName) return [here + ' became ' + b.nodeName];
  var an = {}, bn = {}; for (i = 0; i < a.attributes.length; i++) an[a.attributes[i].name] = a.attributes[i].value; for (i = 0; i < b.attributes.length; i++) bn[b.attributes[i].name] = b.attributes[i].value;
  Object.keys(an).forEach(function (k) { if (!(k in bn)) out.push('attribute ' + k + ' removed'); else if (an[k] !== bn[k]) out.push(k + ': “' + an[k] + '” → “' + bn[k] + '”'); });
  Object.keys(bn).forEach(function (k) { if (!(k in an)) out.push('attribute ' + k + '="' + bn[k] + '" added'); });
  if (Object.keys(an).join(' ') !== Object.keys(bn).join(' ') && !out.length) out.push('order of the attributes of ' + a.nodeName);
  var ac = a.childNodes, bc = b.childNodes;
  if (ac.length !== bc.length) { out.push('content of ' + a.nodeName + ' changed'); return out; }
  for (i = 0; i < ac.length; i++) { if (ac[i].nodeType !== bc[i].nodeType) out.push('content of ' + a.nodeName + ' changed'); else if (ac[i].nodeType === 1) out = out.concat(xmlDiff(ac[i], bc[i], here)); else if (ac[i].nodeValue !== bc[i].nodeValue) out.push((ac[i].nodeType === 8 ? 'a comment' : 'text') + ' in ' + a.nodeName + ' changed'); }
  return out;
}

/* ================= menus, dialogs, gallery ================= */
function closeMenu() { var m = byId('menu'); if (m) m.remove(); document.removeEventListener('pointerdown', menuOutside, true); }
function menuOutside(e) { var m = byId('menu'); if (m && !m.contains(e.target)) closeMenu(); }
function menu(anchor, list, label, cls) {
  closeMenu();
  var ul = document.createElement('ul'); ul.className = cls || 'rowmenu'; ul.id = 'menu'; ul.setAttribute('role', 'menu'); ul.setAttribute('aria-label', label);
  ul.innerHTML = list.map(function (it, i) { if (it.sep) return '<li class="sep" role="separator"></li>'; return '<li role="menuitem" tabindex="-1" data-i="' + i + '"' + (it.off ? ' aria-disabled="true"' : '') + '>' + (it.html || '<span>' + it.label + (it.off ? ' <span class="muted">· ' + it.off + '</span>' : '') + '</span><span class="sc">' + (it.sc || '') + '</span>') + '</li>'; }).join('');
  win.appendChild(ul);
  var r = anchor.getBoundingClientRect(), wr = win.getBoundingClientRect();
  ul.style.left = clamp(r.left - wr.left, 4, wr.width - ul.offsetWidth - 4) + 'px'; ul.style.top = clamp(r.bottom - wr.top + 2, 4, wr.height - ul.offsetHeight - 4) + 'px';
  var its = $$('[data-i]', ul);
  function run(li) { var it = list[+li.dataset.i]; if (it.off) { tell(it.label + ': ' + it.off + '.'); return; } closeMenu(); if (anchor.id === 'insq') anchor.setAttribute('aria-expanded', 'false'); if (document.contains(anchor)) anchor.focus(); it.fn(); }
  ul.addEventListener('click', function (e) { var li = e.target.closest('[data-i]'); if (li) run(li); });
  ul.addEventListener('keydown', function (e) {
    var i = its.indexOf(document.activeElement), k = e.key; e.stopPropagation();
    if (k === 'ArrowDown' || k === 'ArrowRight') { e.preventDefault(); its[(i + 1) % its.length].focus(); }
    else if (k === 'ArrowUp' || k === 'ArrowLeft') { e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); }
    else if (k === 'Home') { e.preventDefault(); its[0].focus(); } else if (k === 'End') { e.preventDefault(); its[its.length - 1].focus(); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); run(its[i]); }
    else if (k === 'Escape' || k === 'Tab') { e.preventDefault(); closeMenu(); if (anchor.id === 'insq') anchor.setAttribute('aria-expanded', 'false'); if (document.contains(anchor)) anchor.focus(); }
  });
  its[0].focus();
  setTimeout(function () { document.addEventListener('pointerdown', menuOutside, true); }, 0);
}
function rowMenu(o, id, anchor) {
  var list = rowsOf(o), i = list.findIndex(function (r) { return r.id === id; }), items = [];
  if (o.type === 'media') items.push({ label: list[i].def ? 'Do not show by default' : 'Show by default', sc: 'Ctrl+Enter', fn: function () { toggleDefault(o, id); } }, { label: 'Kind, language and file…', fn: function () { S.row = id; S.open.this = true; renderProps(); byId('f-tkind').focus(); } }, { sep: 1 });
  items.push({ label: 'Move up', sc: 'Alt+Shift+↑', off: i === 0 ? 'already first' : '', fn: function () { moveRow(o, id, -1); } }, { label: 'Move down', sc: 'Alt+Shift+↓', off: i === list.length - 1 ? 'already last' : '', fn: function () { moveRow(o, id, 1); } }, { label: 'Delete', sc: 'Del', fn: function () { delRow(o, id); } });
  menu(anchor, items, 'Actions for this row');
}
function typeMenu(o, anchor) {
  menu(anchor, FILETYPES.map(function (t) { return { label: t[1], sc: t[0].length > 30 ? '' : t[0], off: o.types.some(function (x) { return x.mime === t[0]; }) ? 'already listed' : '', fn: function () { apply(function () { o.types.push({ id: uid('y'), mime: t[0], label: t[1] }); return { say: t[1] + ' added. Students can hand in only the listed types.', focus: 'add-' + o.id }; }); } }; }).concat([{ sep: 1 }, { label: 'Another type…', fn: function () { dialog('Another file type', '<div class="field"><label for="mt">MIME type</label><input class="inp" id="mt" placeholder="for example application/zip" spellcheck="false" aria-describedby="mt-err"><span class="help">The technical name of the file type. Your system administrator or the test platform knows it.</span><span class="err" id="mt-err"></span></div>', 'Add', function () { var v = byId('mt').value.trim(); if (!/^[a-z0-9.+-]+\/[A-Za-z0-9.+*-]+$/.test(v)) { byId('mt').setAttribute('aria-invalid', 'true'); byId('mt-err').textContent = 'A MIME type looks like kind/name, for example application/zip.'; say('Not a MIME type.'); return false; } apply(function () { o.types.push({ id: uid('y'), mime: v, label: 'Other file' }); return { say: v + ' added.', focus: 'add-' + o.id }; }); }, anchor); } }]), 'File type to add');
}
function objMenu(o, anchor) {
  menu(anchor, [{ label: 'Edit', sc: 'Enter', fn: function () { (byId('pr-' + o.id) || $('#obj-' + o.id + ' .sf') || byId('done-' + o.id)).focus(); } }, { label: 'Try it', sc: 'Ctrl+Shift+F2', off: o.type === 'custom' ? 'the editor cannot run it' : '', fn: function () { startTry(o); } }, { label: 'Change question type…', off: 'these types have nothing in common to carry over', fn: function () {} }, { label: 'Scoring…', off: 'step 4', fn: function () {} }, { sep: 1 }, { label: 'Delete', sc: 'Del', fn: function () { delObj(o); } }], 'Actions for this question');
}
function renderCtx() {
  var o = S.sel && M.objs[S.sel], c = $('#ctx');
  if (!o) { c.innerHTML = '<span class="nm">Select a question for its commands</span>'; return; }
  c.innerHTML = '<span class="nm">' + esc(TYPES[o.type].name) + '</span>' + (o.type === 'custom' ? '' : '<button class="tbtn" type="button" tabindex="-1" data-c="try">' + svg('i-play') + 'Try it</button>') + '<button class="tbtn" type="button" tabindex="-1" data-c="props">Properties</button>';
}
$('#ctx').addEventListener('click', function (e) { var b = e.target.closest('[data-c]'), o = S.sel && M.objs[S.sel]; if (!b || !o) return; if (b.dataset.c === 'try') { if (S.tries[o.id]) stopTry(o); else startTry(o); } else { byId('pt-p').click(); var f = $('#pb-p input, #pb-p select, #pb-p button'); if (f) f.focus(); } });
(function () {
  var tb = $('#toolbar'), mb = $('.menubar');
  [tb, mb].forEach(function (bar) { bar.addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; var b = $$('button', bar), i = b.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); b[(i + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length].focus(); }); });
  mb.addEventListener('click', function () { status('The menus are part of the shell (step 1) and are not built in this prototype.'); });
})();
$('#showqn').addEventListener('click', function () { var on = win.classList.toggle('show-qn'); this.setAttribute('aria-pressed', String(on)); status(on ? 'QTI names are shown under each field.' : 'QTI names hidden.'); });
$('#doctabs').addEventListener('click', function (e) { var t = e.target.closest('[data-doc]'); if (t) switchDoc(+t.dataset.doc); });
$('#doctabs').addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); switchDoc((D.cur + (e.key === 'ArrowRight' ? 1 : -1) + D.docs.length) % D.docs.length); } });
function switchDoc(i) { if (i === D.cur) return; D.cur = i; M = D.docs[i]; S.sel = null; S.row = null; S.tries = {}; S.undo = null; setView('page'); render(); byId('dt-' + i).focus(); tell('Document ' + M.name + '.'); }
var scrim = $('#scrim');
function dialog(title, body, okLabel, onOk, returnTo) {
  var back = returnTo || document.activeElement;
  scrim.innerHTML = '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">' + title + '</div><div class="db">' + body + '</div><div class="df"><button class="btn primary" type="button" id="dlg-ok">' + okLabel + '</button><button class="btn" type="button" id="dlg-cancel">Cancel</button></div></div>';
  scrim.hidden = false;
  function close(ok) { if (ok && onOk() === false) return; scrim.hidden = true; scrim.innerHTML = ''; if (!ok && back && document.contains(back)) back.focus(); }
  $('#dlg-ok').onclick = function () { close(true); }; $('#dlg-cancel').onclick = function () { close(false); };
  scrim.onkeydown = function (e) {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(false); }
    if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON') { e.preventDefault(); close(true); }
    if (e.key === 'Tab') { var f = $$('select, input, textarea, button', scrim), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  };
  ($('input[type="radio"]:checked', scrim) || $('input, select, textarea', scrim) || $('#dlg-ok')).focus();
}
function radios(name, list, checked) { return '<div class="pk" style="grid-template-columns:1fr 1fr">' + list.map(function (x) { return '<label><input type="radio" name="' + name + '" value="' + esc(x[0]) + '"' + (x[0] === checked ? ' checked' : '') + '><span>' + esc(x[1]) + '</span><small>' + esc(x[2] || '') + '</small></label>'; }).join('') + '</div>'; }
function insertObj(o, focusId, msg) { M.objs[o.id] = o; var i = M.blocks.findIndex(function (b) { return b.id === S.lastBlock; }); M.blocks.splice(i < 0 ? M.blocks.length : i + 1, 0, { k: 'obj', id: o.id }); S.sel = o.id; S.row = null; render(); var f = byId(focusId) || byId('pr-' + o.id) || byId('obj-' + o.id); f.focus(); byId('obj-' + o.id).scrollIntoView({ block: 'nearest' }); tell(msg); }
function insertFlow(type, anchor) {
  if (M.src) { tell('This prototype only edits the PCI of the opened file. Go to the document “Light and growth” to insert questions.'); return; }
  if (type === 'slider') { snap(); insertObj(mk('slider'), null, 'Slider inserted. Type the question; the sentence under the slider sets its ends, its step and the correct value.'); return; }
  if (type === 'upload') { snap(); insertObj(mk('upload'), null, 'File upload inserted. Type the question, then list the file types students may hand in.'); return; }
  if (type === 'endattempt') { snap(); var e = mk('endattempt'); insertObj(e, 's-ti-' + e.id, 'Button inserted. It stands in the text. Type its text; the sentence says what pressing it does.'); return; }
  if (type === 'media') {
    dialog('Insert: Audio or video', '<fieldset><legend>File from this package</legend>' + radios('mf', MEDIA.filter(function (m) { return /mp3|mp4/.test(m.src); }).map(function (m) { return [m.src, m.src.split('/').pop(), (m.kind === 'video' ? 'Video' : 'Audio') + ' · ' + m.len + ' · ' + m.type]; }), 'media/welcome.mp3') + '<div style="margin-top:6px"><button class="btn" type="button" id="mf-disk">From disk…</button> <span class="muted">MP3, OGG, MP4 or WebM. It is copied into the package.</span></div></fieldset><p class="muted" style="margin:0">Other formats of the same recording in the package are added as extra files. Subtitles you add in the question itself.</p>', 'Insert', function () {
      var src = $('input[name="mf"]:checked', scrim).value, m = MEDIA.filter(function (x) { return x.src === src; })[0]; snap();
      var o = mk('media'); o.kind = m.kind; o.sources = MEDIA.filter(function (x) { return x.src.replace(/\.\w+$/, '') === src.replace(/\.\w+$/, ''); }).map(function (x) { return { src: x.src, type: x.type }; });
      insertObj(o, null, (m.kind === 'video' ? 'Video' : 'Audio') + ' inserted with ' + o.sources.length + ' file formats. Type the instruction; add subtitles; the sentence sets how often it may be played.');
    }, anchor);
    byId('mf-disk').onclick = function () { tell('From disk: the file picker of the platform opens here (shell). Not in this prototype.'); };
  }
  if (type === 'drawing') {
    dialog('Insert: Drawing on a picture', '<fieldset><legend>Picture students draw on</legend>' + radios('df', [['floorplan.svg', 'floorplan.svg', '560 × 320 · floor plan of a flat']], 'floorplan.svg') + '<div style="margin-top:6px"><button class="btn" type="button" id="df-disk">From disk…</button> <span class="muted">PNG, JPEG, GIF or SVG.</span></div></fieldset><div class="field top"><label for="df-alt">Description</label><textarea class="ta" id="df-alt" aria-describedby="df-help df-err"></textarea><span class="help" id="df-help">Describe what the picture shows, not the answer. Students draw on it, so it is never only decoration.</span><span class="err" id="df-err"></span></div>', 'Insert', function () {
      var alt = byId('df-alt').value.trim(); if (!alt) { byId('df-alt').setAttribute('aria-invalid', 'true'); byId('df-err').textContent = 'Describe the picture first. It is read to students who cannot see it.'; byId('df-alt').focus(); say('Describe the picture first.'); return false; }
      snap(); var o = mk('drawing'); o.pic.alt = alt; insertObj(o, null, 'Drawing question inserted. Type the question. It is scored by a person; add instructions for the scorer below.');
    }, anchor);
    byId('df-disk').onclick = function () { tell('From disk: the file picker of the platform opens here (shell). Not in this prototype.'); };
  }
  if (type === 'pci') {
    dialog('Insert: Custom question (PCI)', '<fieldset><legend>Question type from a module in this package</legend>' + radios('pm', MODULES.map(function (m) { return [m.id, m.about, m.id + ' · ' + m.type]; }), MODULES[0].id) + '<div style="margin-top:6px"><button class="btn" type="button" id="pm-add">Add a module to the package…</button></div></fieldset><p class="muted" style="margin:0">A custom question is a small program made by someone else. The editor passes it settings and stores what it hands back; it cannot show or check the question itself.</p>', 'Insert', function () {
      var m = MODULES.filter(function (x) { return x.id === $('input[name="pm"]:checked', scrim).value; })[0]; snap();
      var o = mk('pci'); o.bt = 'string'; o.card = 'single';
      o.xml = '<qti-portable-custom-interaction xmlns="' + QNS + '" response-identifier="' + o.rid + '" module="' + m.id + '" custom-interaction-type-identifier="' + m.type + '"' + (m.id === 'exampleLikertScale' ? ' data-label-min="Very poorly" data-label-max="Very well"' : '') + '><qti-interaction-markup/></qti-portable-custom-interaction>';
      insertObj(o, null, 'Custom question inserted: ' + m.about + '. Type the question; the rows are the settings the module receives.');
    }, anchor);
    byId('pm-add').onclick = function () { tell('Adding a module (its files and its entry in the module configuration) belongs to the package panel, step 10.'); };
  }
}
function trackDialog(o, anchor) {
  var base = o.sources[0] ? o.sources[0].src.replace(/\.\w+$/, '') : '', list = VTT.filter(function (v) { return v.src.indexOf(base) === 0 && !o.tracks.some(function (t) { return t.src === v.src; }); });
  if (!list.length) list = VTT.filter(function (v) { return !o.tracks.some(function (t) { return t.src === v.src; }); });
  if (!list.length) { tell('Every subtitle file in the package is already used here. Add one to the package first.'); return; }
  dialog('Add subtitles or another text track', '<fieldset><legend>File from this package (WebVTT)</legend>' + radios('tf', list.map(function (v) { return [v.src, v.src.split('/').pop(), v.name]; }), list[0].src) + '</fieldset><div class="field"><label for="tk">Kind</label><select class="sel" id="tk">' + KINDS.map(function (k) { return '<option value="' + k[0] + '">' + k[1] + '</option>'; }).join('') + '</select></div><div class="field"><label for="tl">Language</label><select class="sel" id="tl">' + LANGS.map(function (l) { return '<option value="' + l[0] + '">' + l[1] + '</option>'; }).join('') + '</select></div><div class="field"><label for="tn">Name</label><input class="inp" id="tn"><span class="help">What students see in the subtitle menu of the player.</span></div>', 'Add', function () {
    var v = VTT.filter(function (x) { return x.src === $('input[name="tf"]:checked', scrim).value; })[0];
    apply(function () { var t = { id: uid('k'), kind: byId('tk').value, src: v.src, lang: byId('tl').value, label: byId('tn').value.trim(), def: !o.tracks.length }; o.tracks.push(t); S.row = t.id; return { say: 'Text track added' + (t.def ? ' and shown by default' : '') + '.', focus: 'lab-' + t.id }; });
  }, anchor);
  function sync() { var v = VTT.filter(function (x) { return x.src === $('input[name="tf"]:checked', scrim).value; })[0]; byId('tl').value = v.lang; if (!byId('tn').dataset.touched) byId('tn').value = v.name; }
  scrim.onchange = function (e) { if (e.target.name === 'tf') sync(); }; byId('tn').oninput = function () { this.dataset.touched = '1'; }; sync();
}
function sourceDialog(o, anchor) {
  var list = MEDIA.filter(function (m) { return m.kind === o.kind && !o.sources.some(function (s) { return s.src === m.src; }); });
  if (!list.length) { tell('Every ' + o.kind + ' file in the package is already listed. Add one to the package first.'); return; }
  dialog('Add another format of the same recording', '<fieldset><legend>File from this package</legend>' + radios('sf', list.map(function (m) { return [m.src, m.src.split('/').pop(), m.type]; }), list[0].src) + '</fieldset><p class="muted" style="margin:0">Not every browser plays every format. The player takes the first file in the list that it can play.</p>', 'Add', function () { var m = MEDIA.filter(function (x) { return x.src === $('input[name="sf"]:checked', scrim).value; })[0]; apply(function () { o.sources.push({ src: m.src, type: m.type }); return { say: m.src.split('/').pop() + ' added.', focus: 'addf-' + o.id }; }); }, anchor);
}
$('#insq').addEventListener('click', function () {
  if (byId('menu')) { closeMenu(); this.setAttribute('aria-expanded', 'false'); return; }
  var a = this; a.setAttribute('aria-expanded', 'true');
  menu(a, ['slider', 'media', 'drawing', 'upload', 'endattempt', 'pci'].map(function (k) { return { html: svg(TYPES[k].icon) + '<span>' + TYPES[k].name + '</span><small>' + TYPES[k].hint + '</small>', label: TYPES[k].name, fn: function () { insertFlow(k, a); } }; }).concat([{ html: '<span></span><span>Choice, order, pairs, text · On a picture</span><small>Designed in steps 3a and 3b; not repeated in this prototype.</small>', label: 'Other question types', off: 'designed in steps 3a and 3b' }]), 'Insert question', 'gallery');
});

/* ================= properties ================= */
var PH = {};
function sec(id, title, hintText, body) { return '<details class="sec" data-sec="' + id + '"' + (S.open[id] ? ' open' : '') + '><summary id="sum-' + id + '">' + svg('i-chev-r').replace('class="i"', 'class="i chev"') + title + '<span class="hint">' + hintText + '</span></summary><div class="fields">' + body + '</div></details>'; }
function fld(id, label, control, qn, help) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + control + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function inp(id, value, fn, extra) { PH[id] = fn; return '<input class="inp" id="' + id + '" value="' + esc(value) + '"' + (extra || '') + '>'; }
function num(id, value, fn, extra) { PH[id] = fn; return '<input class="num" id="' + id + '" type="number" value="' + (value == null ? '' : value) + '"' + (extra || ' min="0"') + '>'; }
function chk(id, on, label, fn) { PH[id] = fn; return '<label class="chkl"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '>' + label + '</label>'; }
function sel(id, value, opts, fn) { PH[id] = fn; return '<select class="sel" id="' + id + '">' + opts.map(function (p) { return '<option value="' + p[0] + '"' + (String(value) === String(p[0]) ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select>'; }
function btn(id, label, fn) { PH[id] = fn; return '<button class="btn" type="button" id="' + id + '">' + label + '</button>'; }
function row2(label, html, qn, help) { return '<div class="field top"><span>' + label + '</span><div>' + html + '</div>' + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function declOf(o) {
  if (o.type === 'slider') return { bt: o.num, card: 'single', plain: o.num === 'integer' ? 'one whole number' : 'one number with decimals' };
  if (o.type === 'media') return { bt: 'integer', card: 'single', plain: 'a whole number: how often it was played' };
  if (o.type === 'drawing') return { bt: 'file', card: 'single', plain: 'one file: the drawing, in the format of the picture' };
  if (o.type === 'upload') return { bt: 'file', card: 'single', plain: 'one file' };
  if (o.type === 'endattempt') return { bt: 'boolean', card: 'single', plain: 'yes or no: was this button pressed' };
  var i = pciInfo(o), d = declsOfDoc().resp[i.rid] || { bt: o.bt, card: o.card }; return { bt: d.bt, card: d.card, plain: 'what the module hands back; the editor cannot derive it' };
}
function scoringFields(o) {
  var out = scoreOutcome(o);
  return fld('f-sc', 'Scored by', sel('f-sc', o.scored, [['human', 'a person'], ['externalMachine', 'another system'], ['none', 'nobody (not scored)']], function (v) { o.scored = v; }), 'external-scored="human | externalMachine"', o.scored === 'none' ? 'The answer is kept; no score.' : 'The item cannot score this itself. The score is filled in afterwards.') +
    (o.scored !== 'none' ? fld('f-pt', 'Highest score', num('f-pt', o.points, function (v) { o.points = Math.max(0, +v || 0); }, ' min="0" step="0.5"'), 'normal-maximum') +
      row2('Stored in', '<div class="declbox"><b>' + out + '</b>' + (out === 'SCORE' ? ': the score of the item.' : ': a score of its own, because other questions in this item are scored by rules or by someone else. How they add up: Scoring (step 4).') + '</div>', 'qti-outcome-declaration') +
      (o.scored === 'human' ? row2('For the scorer', btn('f-rub', hasRubric(o) ? 'Go to the instructions' : 'Add instructions', function () { byId('rub-' + o.id).click(); return false; }), 'qti-rubric-block use="scoring" view="scorer"', 'What earns the points. Shown to the scorer, not to students.') : '') : '') +
    '<div class="field"><span>Rules</span>' + btn('f-scoring', svg('i-score') + 'Scoring… (step 4)', function () { return 'Scoring (step 4) sets rules, part marks and how scores add up.'; }) + '</div>';
}
function commonMore(o) {
  var d = declOf(o), rid = o.type === 'pci' ? pciInfo(o).rid : o.rid;
  return fld('f-rid', 'Answer name', inp('f-rid', rid, function (v) { v = v.trim(); if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(v)) return { err: 'Start with a letter; use letters, digits, _ . - only.' }; if (v === 'SCORE' || objs().some(function (x) { return x !== o && x.rid === v; })) return { err: 'This name is already used in this item.' }; if (o.type === 'pci') { if (M.src) return { err: 'In this prototype the answer name of an opened file is not renamed: its declaration would have to follow.' }; pciEdit(o, function (el) { el.setAttribute('response-identifier', v); }); } o.rid = v; return 'Answer name changed. Scoring and feedback follow.'; }, ' spellcheck="false" style="font-family:var(--qe-font-mono)"'), 'response-identifier') +
    row2('Answer storage', '<div class="declbox"><b>' + esc(rid) + '</b>: ' + d.plain + '.' + (o.type === 'pci' ? '' : ' Follows from the question type.') + '<br><code>base-type="' + d.bt + '" cardinality="' + d.card + '"</code></div>') +
    (o.type === 'pci' && !M.src ? fld('f-bt', 'It hands back', sel('f-bt', o.bt, [['string', 'text'], ['identifier', 'a name'], ['integer', 'a whole number'], ['float', 'a number'], ['boolean', 'yes or no'], ['point', 'a point'], ['pair', 'a pair'], ['directedPair', 'a pair with a direction'], ['file', 'a file']], function (v) { o.bt = v; }), 'base-type', 'Ask the maker of the module.') + fld('f-card', 'How many', sel('f-card', o.card, [['single', 'one'], ['multiple', 'several'], ['ordered', 'several, in order'], ['record', 'a record (named parts)']], function (v) { o.card = v; }), 'cardinality') : '') +
    '<div class="field"><span></span>' + btn('f-struct', 'Open the answer variable in Structure', function () { return 'Structure view (shell) shows the full declaration, with the starting value.'; }) + '</div>' +
    (o.type === 'pci' && M.src ? '' : fld('f-id', 'ID', inp('f-id', o.xid, function (v) { o.xid = v.trim(); }), 'id', 'Not the same as the answer name.') + fld('f-label', 'Author label', inp('f-label', o.label, function (v) { o.label = v.trim(); if (o.label) return 'Label set. The item now also names this editor and its version, as QTI requires for labels.'; }), 'label · tool-name · tool-version')) +
    '<div class="field"><span>Classes, data</span>' + btn('f-data', 'Classes and data attributes…', function () { return 'The class list and the data-* table of step 2 open here.'; }) + '<span class="qn">class · data-*</span></div>';
}
function propsFor(o) {
  var how = '', key = '', look = '', more = '', t;
  if (o.type === 'slider') {
    how = row2('Runs', '<div class="range"><label>from ' + num('f-lo', o.lo, function (v) { return setBound(o, 'lo', v); }) + '</label><label>to ' + num('f-hi', o.hi, function (v) { return setBound(o, 'hi', v); }) + '</label></div>', 'lower-bound · upper-bound', 'Not below 0: QTI 3 does not allow negative ends (ADR 0011). For −10 to 10, use 0 to 20 and say so in the question.') +
      fld('f-step', 'Step', num('f-step', o.step, function (v) { return setStep(o, v); }, ' min="0" step="any"'), 'step') +
      fld('f-num', 'Answer is', sel('f-num', o.num, [['integer', 'a whole number'], ['float', 'a number with decimals']], function (v) { o.num = v; if (v === 'integer') { o.lo = Math.round(o.lo); o.hi = Math.round(o.hi); o.step = Math.max(1, Math.round(o.step)); if (o.correct != null) o.correct = snapVal(o, o.correct); return 'Whole numbers: ends and step were rounded.'; } }), 'base-type') +
      fld('f-start', 'Starts at', num('f-start', o.start, function (v) { o.start = v === '' ? '' : snapVal(o, +v); }, ' min="' + o.lo + '" max="' + o.hi + '" step="' + o.step + '" placeholder="lowest"'), 'qti-default-value', 'Empty = the player decides (usually the lowest value). Note: a slider that is not touched and one left at its start look the same in the answer.');
    key = fld('f-co', 'Correct value', num('f-co', o.correct, function (v) { return setCorrect(o, v === '' ? null : +v); }, ' min="' + o.lo + '" max="' + o.hi + '" step="' + o.step + '"'), 'qti-correct-response', 'Same as the thumb on the page.') +
      fld('f-ct', 'Counts as correct', sel('f-ct', o.counts, [['exact', 'only that value'], ['range', 'a range']], function (v) { return SH['s-ct-' + o.id](v); })) +
      (o.counts === 'range' ? row2('Range', '<div class="range"><label>from ' + num('f-fr', o.from, function (v) { return SH['s-fr-' + o.id](v); }, ' min="' + o.lo + '" max="' + o.hi + '" step="' + o.step + '"') + '</label><label>to ' + num('f-to', o.to, function (v) { return SH['s-to-' + o.id](v); }, ' min="' + o.lo + '" max="' + o.hi + '" step="' + o.step + '"') + '</label></div>', 'qti-gte · qti-lte in the scoring rule', 'A range is a scoring rule, not part of the slider. Step 4 shows and changes the rule.') : '') +
      '<div class="field"><span>Points</span>' + btn('f-scoring', svg('i-score') + 'Scoring… (step 4)', function () { return '1 point for a correct value. Points, part marks and own rules: Scoring (step 4).'; }) + '</div>';
    look = fld('f-or', 'Direction', sel('f-or', o.orient, [['', 'as the player shows it'], ['horizontal', 'flat (left to right)'], ['vertical', 'upright (bottom to top)']], function (v) { o.orient = v; }), 'orientation') +
      '<div class="field"><span></span>' + chk('f-rev', o.reverse, 'Turn it round (highest value first)', function (v) { o.reverse = v; }) + '<span class="qn">reverse</span></div>' +
      '<div class="field"><span></span>' + chk('f-sl', o.stepLabel, 'Write the value at each step', function (v) { o.stepLabel = v; }) + '<span class="qn">step-label</span></div>';
  }
  if (o.type === 'media') {
    how = row2('Plays', '<div class="range"><label>at least ' + num('f-min', o.minPlays, function (v) { return setPlays(o, 'min', v); }) + '</label><label>at most ' + num('f-max', o.maxPlays, function (v) { v = Math.round(+v || 0); if (v === 0) { o.maxPlays = 0; return 'No limit.'; } return setPlays(o, 'max', v); }) + '</label></div>', 'min-plays · max-plays', '0 at “at most” = as often as they like.') +
      '<div class="field"><span></span>' + chk('f-auto', o.autostart, 'Starts by itself', function (v) { o.autostart = v; }) + '<span class="qn">autostart (always written)</span></div>' +
      '<div class="field"><span></span>' + chk('f-loop', o.loop, 'Starts again at the end', function (v) { o.loop = v; }) + '<span class="qn">loop</span><span class="help">The loop setting of the audio or video element itself is not used; if a file you open has both and they differ, Problems says so.</span></div>';
    key = row2('What it gives', 'How often the student played it, as a whole number. There is no correct answer.', '', 'Use the number in a rule, for example “no points if not listened to”: Scoring (step 4).') + '<div class="field"><span>Rules</span>' + btn('f-scoring', svg('i-score') + 'Scoring… (step 4)', function () { return 'Scoring (step 4) can use the number of plays in a rule.'; }) + '</div>';
    look = fld('f-kind', 'Shown as', sel('f-kind', o.kind, [['audio', 'sound only (audio)'], ['video', 'picture and sound (video)'], ['object', 'object (outdated)']], function (v) { o.kind = v; }), 'audio | video | object') +
      (o.kind === 'video' ? row2('Size', '<div class="range"><label>width ' + num('f-w', o.w, function (v) { o.w = clamp(+v || 320, 80, 616); }) + '</label><label>height ' + num('f-h', o.h, function (v) { o.h = clamp(+v || 180, 60, 600); }) + '</label></div>', 'width · height') : '') +
      '<div class="field"><span></span>' + chk('f-ctl', o.controls, 'Show play, pause and volume', function (v) { o.controls = v; }) + '<span class="qn">controls</span></div>' +
      fld('f-pc', 'Player buttons', sel('f-pc', o.hideControls ? 'hide' : '', [['', 'as the player shows them'], ['hide', 'only play (no pause, no seeking)']], function (v) { o.hideControls = v === 'hide'; }), 'data-qti-media-player-controls (shared vocabulary, marked as uncertain)') +
      fld('f-coords', 'Clickable part', inp('f-coords', o.coords, function (v) { v = v.replace(/\s/g, ''); if (v && !/^\d+%?(,\d+%?){2,}$/.test(v)) return { err: 'Three or more whole numbers with commas, for example 10,10,200,120.' }; o.coords = v; }, ' placeholder="none" spellcheck="false"'), 'coords', 'Rare: the part of the picture that starts playing. Same notation as areas in step 3b.');
    t = o.tracks.filter(function (x) { return x.id === S.row; })[0];
    if (t) more = '';
  }
  if (o.type === 'drawing') {
    how = row2('Students', 'draw on the picture with the tools of the test player and hand in the result.', '', 'QTI has no settings for the tools: the player decides which pens and colours there are.');
    key = scoringFields(o);
    look = row2('Picture', '<code>' + o.pic.src + '</code> · ' + o.pic.w + ' × ' + o.pic.h, 'img | picture | object') + '<div class="field top"><label for="f-alt">Description</label><textarea class="ta" id="f-alt"' + (o.pic.alt ? '' : ' aria-invalid="true"') + '>' + esc(o.pic.alt) + '</textarea><span class="qn">img alt (ALT-01)</span><span class="help">Describe what the picture shows, not the answer.</span></div>' +
      fld('f-as', 'Stored as', sel('f-as', o.pic.as, [['img', 'Picture (img)'], ['picture', 'Picture with versions per screen (picture)'], ['object', 'Object (outdated)']], function (v) { o.pic.as = v; }), '', 'The drawing students hand in has the format of this picture.');
    PH['f-alt'] = function (v) { if (!v.trim()) return { err: 'A picture students draw on needs a description.' }; o.pic.alt = v.trim(); };
  }
  if (o.type === 'upload') {
    how = row2('File types', (o.types.length ? '<ul class="klist">' + o.types.map(function (x) { return '<li>' + esc(x.label) + ' <code>' + esc(x.mime) + '</code></li>'; }).join('') + '</ul>' : 'Any file.') , 'type="' + esc(o.types.map(function (x) { return x.mime; }).join(' ')) + '"', 'Change the list in the rows on the page. It tells the player what to expect; whether other files are refused is up to the player.');
    key = scoringFields(o);
    look = row2('Look', 'The upload button is drawn by the player.', '');
  }
  if (o.type === 'endattempt') {
    how = fld('f-ti', 'Text on the button', inp('f-ti', o.title, function (v) { return SH['s-ti-' + o.id](v); }), 'title (required)') +
      '<div class="field"><span></span>' + chk('f-cn', o.counts, 'Counts as an attempt', function (v) { o.counts = v; }) + '<span class="qn">count-attempt (ADR 0011)</span><span class="help">Off for a hint: asking for help should not use up a try.</span></div>' +
      '<div class="field"><span></span>' + chk('f-ad', M.adaptive, 'Students can try this item again (adaptive)', function (v) { M.adaptive = v; }) + '<span class="qn">adaptive on qti-assessment-item</span><span class="help">A setting of the whole item. When the item is finished: step 4.</span></div>';
    key = row2('What it gives', 'Yes if the student ended the attempt with this button, otherwise no. There is no correct answer; a starting value is ignored.', '') +
      row2('After it', (o.hint ? 'The feedback block below is shown.' : 'Nothing new is shown yet.') + ' ' + btn('f-hint', o.hint ? 'Remove the feedback block' : 'Add a feedback block', function () { return setHint(o, !o.hint); }), 'qti-feedback-block · rule on ' + o.rid, 'More feedback and conditions: step 5.');
    look = row2('Look', 'A button in the line of text. The player draws it.', '');
  }
  if (o.type === 'pci') {
    var i = pciInfo(o), dec = declsOfDoc();
    how = fld('f-type', 'Question type', inp('f-type', i.type, function (v) { v = v.trim(); if (!/^[a-z][a-z0-9+.-]*:\S+$/i.test(v)) return { err: 'This is a URI; a URN is advised, for example urn:fdc:example.com:2024:pci:name.' }; pciEdit(o, function (el) { el.setAttribute('custom-interaction-type-identifier', v); }); }, ' spellcheck="false" style="font-family:var(--qe-font-mono)"'), 'custom-interaction-type-identifier (required)', 'The name by which the module knows this question type.') +
      fld('f-module', 'Module', inp('f-module', i.module, function (v) { v = v.trim(); if (!v && !i.hasMods) return { err: 'A custom question needs a module here or a list of modules below (PCI-03).' }; pciEdit(o, function (el) { if (v) el.setAttribute('module', v); else el.removeAttribute('module'); }); }, ' spellcheck="false" style="font-family:var(--qe-font-mono)" placeholder="none: uses the list below"'), 'module', 'A name from the module configuration of the package.') +
      row2('Settings', pciData(o).length + ' settings, in the rows on the page.', 'data-*', 'Each row is passed to the module as a property.');
    key = row2('Correct answer', 'The editor does not know what a correct answer looks like for this question type.' + (M.src ? ' The opened file has a correct answer; it is kept.' : ''), 'qti-correct-response') + '<div class="field"><span>Rules</span>' + btn('f-scoring', svg('i-score') + 'Scoring… (step 4)', function () { return 'Scoring (step 4) sets the correct answer as a value and the rules.'; }) + '</div>';
    look = fld('f-cls', 'Classes', inp('f-cls', i.cls, function (v) { pciEdit(o, function (el) { if (v.trim()) el.setAttribute('class', v.trim()); else el.removeAttribute('class'); }); }, ' spellcheck="false"'), 'class', 'Passed on to the module; what they do is up to the module.') + row2('Style sheets', i.sheets + ' in this question' + (i.sheets ? ', kept as they are.' : '.'), 'qti-stylesheet');
    more = '<div class="sub">Modules</div>' +
      (i.fallbackCfg != null ? '<div class="offer" role="group" aria-label="Attribute that QTI does not know"><span><b>fallback-configuration</b> is the name from the Implementation Guide; the QTI schema calls it secondary-configuration. With the old name the file is not valid.</span>' + btn('f-fbc', 'Rename it to secondary-configuration', function () { if (i.secondary && i.secondary !== i.fallbackCfg) return { err: 'There is already a different secondary configuration. Choose which one to keep in the fields below.' }; pciEdit(o, function (el) { var m = kids(el, 'qti-interaction-modules')[0]; m.setAttribute('secondary-configuration', m.getAttribute('fallback-configuration')); m.removeAttribute('fallback-configuration'); }); return { say: 'Renamed. The file can be saved as valid QTI again.', focus: 'f-sec' }; }) + '</div>' : '') +
      fld('f-prim', 'Configuration', inp('f-prim', i.primary, function (v) { return setMods(o, 'primary-configuration', v); }, ' spellcheck="false" placeholder="modules/module_resolution.js"'), 'primary-configuration') +
      fld('f-sec', 'Fallback configuration', inp('f-sec', i.secondary, function (v) { return setMods(o, 'secondary-configuration', v); }, ' spellcheck="false" placeholder="modules/fallback_module_resolution.js"'), 'secondary-configuration (ADR 0010)') +
      row2('Module list', '<table class="ctab"><thead><tr><th scope="col">Name</th><th scope="col">Path</th><th scope="col">Fallback path</th><td></td></tr></thead><tbody>' + i.mods.map(function (m, n) {
        PH['f-md' + n] = function () { pciEdit(o, function (el) { var ms = kids(el, 'qti-interaction-modules')[0]; ms.removeChild(kids(ms, 'qti-interaction-module')[n]); if (!kids(ms, 'qti-interaction-module').length) el.removeChild(ms); }); return { say: 'Module ' + m.id + ' removed from the list.', focus: 'f-madd' }; };
        return '<tr><td>' + inp('f-mi' + n, m.id, function (v) { return setMod(o, n, 'id', v); }, ' spellcheck="false" aria-label="Name of module ' + (n + 1) + '"') + '</td><td>' + inp('f-mp' + n, m.primary, function (v) { return setMod(o, n, 'primary-path', v); }, ' spellcheck="false" aria-label="Path of ' + esc(m.id) + '"') + '</td><td>' + inp('f-mf' + n, m.fallback, function (v) { return setMod(o, n, 'fallback-path', v); }, ' spellcheck="false" aria-label="Fallback path of ' + esc(m.id) + '"') + '</td><td><button class="btn sq" type="button" id="f-md' + n + '" aria-label="Remove module ' + esc(m.id) + '">−</button></td></tr>'; }).join('') + '</tbody></table>' +
        btn('f-madd', 'Add a module', function () { if (!i.module && false) return; pciEdit(o, function (el, d) { var ms = kids(el, 'qti-interaction-modules')[0]; if (!ms) { ms = d.createElementNS(QNS, 'qti-interaction-modules'); var before = kids(el, 'qti-interaction-markup')[0]; el.insertBefore(ms, before); } var m = d.createElementNS(QNS, 'qti-interaction-module'); m.setAttribute('id', 'module' + (kids(ms, 'qti-interaction-module').length + 1)); m.setAttribute('primary-path', 'modules/'); ms.appendChild(m); }); return { say: 'Module added to the list. Give it its name and path.', focus: 'f-mi' + i.mods.length }; }), 'qti-interaction-modules · qti-interaction-module (id, primary-path, fallback-path)', i.mods.length || i.module ? '' : 'Needed: a module above or at least one here (PCI-03).') +
      '<div class="sub">What the module gets besides the settings</div>' +
      '<div class="field top"><label for="f-markup">Markup</label><textarea class="ta code" id="f-markup" spellcheck="false">' + esc(i.markup) + '</textarea><span class="qn">qti-interaction-markup (required)</span><span class="help">HTML the module starts from, also HTML templates. Kept exactly as typed.</span></div>' +
      row2('Template variables', (dec.tvars.length ? dec.tvars.map(function (v) { return chk('f-tv-' + v, i.tvars.indexOf(v) >= 0, '<code>' + v + '</code>', function (on) { return setVar(o, 'qti-template-variable', 'template-identifier', v, on); }); }).join('<br>') : 'This item has none.') + i.tvars.filter(function (v) { return dec.tvars.indexOf(v) < 0; }).map(function (v) { return '<br><span class="err"><code>' + esc(v) + '</code> does not exist in this item (PCI-02)</span>'; }).join(''), 'qti-template-variable template-identifier', 'Values that differ per student (step 6).') +
      row2('Context variables', chk('f-cv-QTI_CONTEXT', i.cvars.indexOf('QTI_CONTEXT') >= 0, '<code>QTI_CONTEXT</code> (who, where, which test)', function (on) { return setVar(o, 'qti-context-variable', 'identifier', 'QTI_CONTEXT', on); }) + dec.cvars.map(function (v) { return '<br>' + chk('f-cv-' + v, i.cvars.indexOf(v) >= 0, '<code>' + v + '</code>', function (on) { return setVar(o, 'qti-context-variable', 'identifier', v, on); }); }).join('') + i.cvars.filter(function (v) { return v !== 'QTI_CONTEXT' && dec.cvars.indexOf(v) < 0; }).map(function (v) { return '<br><span class="err"><code>' + esc(v) + '</code> does not exist in this item (PCI-01)</span>'; }).join(''), 'qti-context-variable identifier') +
      row2('Catalog', i.catalog ? 'This question has its own catalog; it is kept. Editing: step 7.' : 'None. Step 7.', 'qti-catalog-info') + '<div class="sub">Answer</div>';
    PH['f-markup'] = function (v) { var probe = parse('<qti-interaction-markup xmlns="' + QNS + '">' + v + '</qti-interaction-markup>'); if (probe.getElementsByTagName('parsererror').length) return { err: 'This is not well-formed XML yet: every tag needs its closing tag. The last valid version is kept.' }; pciEdit(o, function (el, d) { var old = kids(el, 'qti-interaction-markup')[0], neu = d.importNode(probe.documentElement, true); if (old) el.replaceChild(neu, old); else el.appendChild(neu); }); return 'Markup changed.'; };
  }
  if (o.type === 'custom') { how = row2('Kept', 'This outdated question is read, shown as a block and written back unchanged. Make a new custom question (PCI) to replace it.', 'qti-custom-interaction'); key = row2('Correct answer', 'Not known to the editor; the declaration is kept.', ''); look = ''; }
  return { how: how, key: key, look: look, more: more + (o.type === 'custom' ? '' : commonMore(o)) };
}
function setMods(o, attr, v) { v = v.trim(); if (!pciInfo(o).hasMods && v) return { err: 'Add a module to the list first; the configuration belongs to the module list.' }; pciEdit(o, function (el) { var m = kids(el, 'qti-interaction-modules')[0]; if (!m) return; if (v) m.setAttribute(attr, v); else m.removeAttribute(attr); }); }
function setMod(o, n, attr, v) { v = v.trim(); if (attr === 'id' && !v) return { err: 'A module needs a name.' }; pciEdit(o, function (el) { var m = kids(kids(el, 'qti-interaction-modules')[0], 'qti-interaction-module')[n]; if (v) m.setAttribute(attr, v); else m.removeAttribute(attr); }); }
function setVar(o, tag, attr, name, on) { pciEdit(o, function (el, d) { var ex = kids(el, tag).filter(function (x) { return x.getAttribute(attr) === name; })[0]; if (on && !ex) { var n = d.createElementNS(QNS, tag); n.setAttribute(attr, name); var after = tag === 'qti-template-variable' ? kids(el, 'qti-context-variable')[0] || kids(el, 'qti-stylesheet')[0] || kids(el, 'qti-catalog-info')[0] : kids(el, 'qti-stylesheet')[0] || kids(el, 'qti-catalog-info')[0]; el.insertBefore(n, after || null); } if (!on && ex) el.removeChild(ex); }); return name + (on ? ' is passed to the module.' : ' is no longer passed to the module.'); }
function thisFields(o) {
  var t = o.type === 'media' ? o.tracks.filter(function (x) { return x.id === S.row; })[0] : null; if (!t) return '';
  return fld('f-tname', 'Name', inp('f-tname', t.label, function (v) { t.label = v.trim(); }), 'label', 'What students see in the subtitle menu. Here label is the track name, not an author label (ADR 0024).') +
    fld('f-tkind', 'Kind', sel('f-tkind', t.kind, KINDS, function (v) { t.kind = v; }), 'kind') + fld('f-tlang', 'Language', sel('f-tlang', t.lang, LANGS, function (v) { t.lang = v; }), 'srclang') +
    row2('File', '<code>' + esc(t.src) + '</code>', 'src') + '<div class="field"><span></span>' + chk('f-tdef', t.def, 'Shown by default', function () { toggleDefault(o, t.id); return false; }) + '<span class="qn">default</span></div>';
}
function renderProps() {
  var o = S.sel && M.objs[S.sel], pb = $('#pb-p'), pa = $('#pb-a'), k = $('.props').contains(document.activeElement) ? focusKey() : null;
  PH = {};
  if (!o) { pb.innerHTML = '<div class="ptitle" style="padding-top:8px"><b>' + (M.src ? esc(M.name) : 'Text') + '</b><span class="muted">' + (M.src ? 'Opened file. Select the custom question to see its properties.' : 'Select a question to see its properties.') + '</span></div>'; pa.innerHTML = '<div class="fields"><span class="muted">Select a question.</span></div>'; return; }
  var t = TYPES[o.type], p = propsFor(o), th = thisFields(o);
  var h = '<div class="crumbs"><button type="button" id="cr-item">Item</button> › <button type="button" id="cr-obj">' + esc(t.name) + '</button></div><div class="ptitle"><b>' + esc(t.name) + '</b><span class="qn">' + t.qti + '</span></div>';
  h += sec('how', '1 · How students answer', '', p.how) + sec('key', '2 · Correct answer', o.type === 'slider' ? (o.correct == null ? 'none yet' : String(o.correct)) : scoredBy(o) ? (o.scored === 'human' ? 'a person' : o.scored === 'none' ? 'not scored' : 'another system') : '', p.key);
  if (p.look) h += sec('look', '3 · Look', '', p.look);
  if (th) h += sec('this', 'This text track', '', th);
  h += sec('more', '4 · Answer variable and more', '', p.more);
  pb.innerHTML = h;
  var none = o.type === 'slider' ? 'A slider has a name and a value; keyboard and screen reader can use it.' : o.type === 'media' ? (o.tracks.length ? o.tracks.length + ' text track' + (o.tracks.length === 1 ? '' : 's') + '. ' : '<b class="err">No subtitles or transcript.</b> Students who cannot hear ' + (o.kind === 'video' ? 'or see ' : '') + 'it miss the content. ') + 'Add subtitles in the rows; a transcript goes in the text of the item.' : o.type === 'drawing' ? '<b>A student who cannot see or cannot draw cannot answer this question.</b> Give those students another question.' : o.type === 'upload' ? 'Uploading works with keyboard and screen reader; making the file is up to the student.' : o.type === 'endattempt' ? 'The button is read by its text: “' + esc(o.title) + '”.' : 'The editor cannot check a custom question. Ask the maker for its accessibility statement.';
  pa.innerHTML = '<div class="ptitle" style="padding-top:8px"><b>' + esc(t.name) + '</b><span class="muted">Accessibility</span></div><div class="fields"><div class="declbox">' + none + '</div>' + (o.type === 'drawing' || o.type === 'pci' ? btn('f-altq', 'Alternative for this question… (step 7)', function () { return 'Alternative content per student need (catalog and PNP) is designed in step 7.'; }) : '') +
    (o.type === 'custom' || (o.type === 'pci' && M.src) ? '' : fld('a-label', 'Screen reader label', inp('a-label', o.ariaLabel, function (v) { o.ariaLabel = v; }), 'aria-label') + '<div class="field"><span></span>' + chk('a-tts', o.noTts, 'Do not read aloud', function (v) { o.noTts = v; }) + '<span class="qn">data-qti-suppress-tts</span></div>') +
    '<div class="field"><span>More</span>' + btn('a-all', 'Role, pronunciation and all ARIA attributes…', function () { return 'The full list of step 2 and step 7 opens here.'; }) + '<span class="qn">role · aria-* · data-ssml</span></div></div>';
  restoreFocus(k);
}
function propApply(id, v, el) { var fn = PH[id]; if (fn) apply(fn, v, el); }
$('.props').addEventListener('change', function (e) { var t = e.target; if (t.id) propApply(t.id, t.type === 'checkbox' ? t.checked : t.value, t); });
$('.props').addEventListener('click', function (e) {
  var b = e.target.closest('button'); if (!b) return;
  if (b.id === 'cr-obj' || b.id === 'cr-item') { var o = S.sel && M.objs[S.sel]; if (o) byId('obj-' + o.id).focus(); return; }
  if (b.classList.contains('ptab')) return;
  if (PH[b.id]) propApply(b.id, null, b);
});
$('.props').addEventListener('keydown', function (e) { var t = e.target; if (e.key === 'Enter' && t.tagName === 'INPUT' && t.type !== 'checkbox') { e.preventDefault(); propApply(t.id, t.value, t); } if (e.key === 'Escape') { var o = S.sel && M.objs[S.sel]; if (o) { e.preventDefault(); byId('obj-' + o.id).focus(); } } });
$('.props').addEventListener('toggle', function (e) { var d = e.target; if (d.dataset && d.dataset.sec) S.open[d.dataset.sec] = d.open; }, true);
$$('.ptab').forEach(function (b) {
  b.addEventListener('click', function () { $$('.ptab').forEach(function (x) { var on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; byId(x.getAttribute('aria-controls')).hidden = !on; }); });
  b.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); var o = $$('.ptab').filter(function (x) { return x !== b; })[0]; o.focus(); o.click(); } });
});

/* ================= problems ================= */
function problemsOf(o) {
  var p = [], add = function (sev, rule, text, fix) { p.push({ sev: sev, rule: rule, text: text, fix: fix, o: o.id }); }, q = o.prompt && o.prompt.trim() ? '“' + (o.prompt.length > 40 ? o.prompt.slice(0, 40) + '…' : o.prompt) + '”' : 'the ' + TYPES[o.type].name.toLowerCase();
  if (o.type === 'slider') { if (o.correct == null) add('w', 'AUTH-01', 'No correct value set on ' + q + '.', 'tr-' + o.id); if (o.hi === o.lo) add('w', '', q + ' runs from ' + o.lo + ' to ' + o.hi + ': there is nothing to choose.', 's-hi-' + o.id); if ((o.hi - o.lo) / o.step > 400) add('h', '', q + ' has more than 400 steps; a number box may be easier for students.', 's-st-' + o.id); }
  if (o.type === 'media') { if (!o.tracks.length) add('w', '', (o.kind === 'video' ? 'The video' : 'The audio') + ' in ' + q + ' has no subtitles or other text track. Students who cannot hear it miss the content.', 'add-' + o.id); o.tracks.forEach(function (t, n) { if (!t.label.trim()) add('h', '', 'Text track ' + (n + 1) + ' in ' + q + ' has no name; the player shows the language code instead.', 'lab-' + t.id); }); if (o.autostart && o.kind !== 'video') add('h', '', 'The audio in ' + q + ' starts by itself. Sound that starts unasked gets in the way of a screen reader.', 's-auto-' + o.id); }
  if (o.type === 'drawing') { if (!o.pic.alt) add('e', 'ALT-01', 'The picture in ' + q + ' is not described yet. Export is blocked until you describe it.', 'f-alt'); add('h', '', 'Students who cannot see or draw cannot answer ' + q + '. Consider an alternative question (Accessibility).', 'pt-a'); }
  if ((o.type === 'drawing' || o.type === 'upload') && o.scored === 'human' && !hasRubric(o)) add('n', 'AUTH-12', q + ' is scored by a person, but there are no instructions for the scorer.', 'rub-' + o.id);
  if (o.type === 'upload' && !o.types.length) add('h', '', q + ' accepts any file type.', 'add-' + o.id);
  if (o.type === 'endattempt') { if (!M.adaptive) add('w', '', 'The button “' + o.title + '” ends the attempt, but students get only one attempt at this item. Let them try again (adaptive item).', 'adapt-' + o.id); var fb = M.blocks.filter(function (b) { return b.id === o.hint; })[0]; if (fb && !fb.text.trim()) add('w', 'AUTH-08', 'The feedback after “' + o.title + '” is empty.', 'fb-' + fb.id); }
  if (o.type === 'pci') {
    var i = pciInfo(o), dec = declsOfDoc();
    if (i.fallbackCfg != null) add('e', 'XSD', 'The custom question uses fallback-configuration, a name the QTI schema does not know. Rename it to secondary-configuration (Properties).', 'f-fbc');
    if (!i.module && !i.mods.length) add('e', 'PCI-03', 'The custom question has no module.', 'f-module');
    i.tvars.forEach(function (v) { if (dec.tvars.indexOf(v) < 0) add('e', 'PCI-02', 'The custom question passes the template variable ' + v + ', which does not exist in this item.', 'f-madd'); });
    i.cvars.forEach(function (v) { if (v !== 'QTI_CONTEXT' && dec.cvars.indexOf(v) < 0) add('e', 'PCI-01', 'The custom question passes the context variable ' + v + ', which does not exist in this item.', 'f-madd'); });
    if (!/^urn:/i.test(i.type)) add('h', '', 'The question type of the custom question is not a URN; QTI advises one.', 'f-type');
  }
  if (o.type === 'custom') add('n', '', 'This item has an outdated custom question. It is kept as it is; the editor cannot change it.', 'obj-' + o.id);
  return p;
}
function allProblems() { var all = []; M.blocks.forEach(function (b) { if (b.k === 'obj') all = all.concat(problemsOf(M.objs[b.id])); }); var rank = { e: 0, w: 1, n: 2, h: 3 }; return all.sort(function (a, b) { return rank[a.sev] - rank[b.sev]; }); }
function renderProblems() {
  var all = allProblems(), e = all.filter(function (p) { return p.sev === 'e'; }).length, w = all.filter(function (p) { return p.sev === 'w'; }).length, name = { e: 'Error', w: 'Warning', n: 'Note', h: 'Hint' };
  $('#problems').innerHTML = all.length ? all.map(function (p, i) { return '<li><span class="sev sev-' + (p.sev === 'e' || p.sev === 'w' ? p.sev : 'ok') + '">' + svg(p.sev === 'e' ? 'i-error' : p.sev === 'w' ? 'i-warn' : 'i-ok') + name[p.sev] + '</span><button type="button" id="prob-' + i + '" data-prob="' + i + '">' + esc(p.text) + '</button><span class="muted">' + (p.rule || '') + '</span></li>'; }).join('') : '<li><span class="sev sev-ok">' + svg('i-ok') + 'OK</span><span>No problems.</span><span></span></li>';
  $('#sb-probs').innerHTML = (e ? svg('i-error') : w ? svg('i-warn') : svg('i-ok')) + (e + w ? e + (e === 1 ? ' error' : ' errors') + ', ' + w + (w === 1 ? ' warning' : ' warnings') : 'No problems');
}
function goProblem(p) {
  var o = M.objs[p.o]; if (S.tries[o.id]) stopTry(o);
  select(o.id, S.row);
  if (p.fix === 'pt-a') { byId('pt-a').click(); byId('pt-a').focus(); return; }
  if (/^f-/.test(p.fix)) { byId('pt-p').click(); S.open.how = S.open.look = S.open.more = true; renderProps(); }
  var el = byId(p.fix) || byId('obj-' + o.id); el.focus(); if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
}
$('#problems').addEventListener('click', function (e) { var b = e.target.closest('[data-prob]'); if (b) { var p = allProblems()[+b.dataset.prob]; goProblem(p); say(p.text); } });
$('#sb-probs').addEventListener('click', function () { var b = $('#problems button'); if (b) b.focus(); });
document.addEventListener('keydown', function (e) { if (e.key !== 'F8') return; var all = allProblems().filter(function (p) { return p.sev === 'e' || p.sev === 'w'; }); if (!all.length) { tell('No problems.'); return; } e.preventDefault(); S.pi = ((S.pi == null ? -1 : S.pi) + (e.shiftKey ? -1 : 1) + all.length) % all.length; var p = all[S.pi]; goProblem(p); tell((p.sev === 'e' ? 'Error ' : 'Warning ') + (S.pi + 1) + ' of ' + all.length + ': ' + p.text); });
function checkPaths() {
  D.docs.forEach(function (doc) { Object.keys(doc.objs).forEach(function (id) { var o = doc.objs[id];
    if (o.type === 'slider' && o.lo === 0 && o.hi === 100 && o.step === 5 && o.correct != null) done('p1');
    if (o.type === 'media' && o.kind === 'audio' && o.maxPlays === 2 && o.tracks.length) done('p2');
    if (o.type === 'drawing' && o.scored === 'human' && o.pic.alt) done('p3');
    if (o.type === 'upload' && o.types.some(function (t) { return t.mime === 'application/pdf'; })) done('p4');
    if (o.type === 'endattempt' && /hint/i.test(o.title) && doc.adaptive) done('p5');
  }); });
  if (S.lossless) done('p6'); if (S.tried) done('try');
}

/* ================= try it ================= */
function startTry(o) { S.tries[o.id] = { val: null, plays: 0, file: null, pressed: false, msg: '', drawn: 0 }; S.sel = o.id; render(); var f = $('#obj-' + o.id + ' .track, #obj-' + o.id + ' [data-t]'); (f || byId('obj-' + o.id)).focus(); tell('Trying as a student. Esc goes back to editing.'); }
function stopTry(o) { delete S.tries[o.id]; render(); byId('obj-' + o.id).focus(); tell('Back to editing.'); }
function tryHtml(o) {
  var t = S.tries[o.id], h = '<div class="obj try is-sel" id="obj-' + o.id + '" data-obj="' + o.id + '" tabindex="0" role="group" aria-label="' + esc('Trying as a student: ' + TYPES[o.type].name) + '"><span class="otab" aria-hidden="true">' + svg('i-play') + 'Trying as a student</span>', b = '';
  var prompt = o.type === 'pci' ? pciInfo(o).prompt : o.prompt; if (prompt && o.type !== 'endattempt') h += '<p class="prompt">' + esc(prompt) + '</p>';
  if (o.type === 'slider') { h += sliderHtml(o, t.val, 'tt-' + o.id); b = '<button class="kbtn" type="button" id="tc-' + o.id + '" data-t="check">Check answer</button><button class="kbtn" type="button" id="tf-' + o.id + '" data-t="fill">Fill in the correct answer</button>'; }
  if (o.type === 'media') { var left = o.maxPlays ? o.maxPlays - t.plays : null; h += '<div class="player"><button class="kbtn" type="button" id="tp-' + o.id + '" data-t="play"' + (left === 0 ? ' aria-disabled="true"' : '') + '>' + svg('i-play') + 'Play</button><span class="bar"><i style="width:' + (t.plays ? 100 : 0) + '%"></i></span>' + (o.tracks.filter(function (x) { return x.def; })[0] ? '<span>' + svg('i-cc') + ' ' + esc(o.tracks.filter(function (x) { return x.def; })[0].label || 'subtitles') + '</span>' : '') + '</div><p class="tryline">Played ' + t.plays + (o.maxPlays ? ' of ' + o.maxPlays : '') + (t.plays === 1 ? ' time' : ' times') + (o.autostart && !t.plays ? ' · in the test it starts by itself' : '') + '.</p>'; b = '<button class="kbtn" type="button" id="tc-' + o.id + '" data-t="check">Check answer</button>'; }
  if (o.type === 'drawing') { h += '<div style="position:relative;width:fit-content;max-width:100%">' + floorplan(o.pic.w, o.pic.h) + '<canvas class="draw" id="cv-' + o.id + '" data-canvas="' + o.id + '" width="' + o.pic.w + '" height="' + o.pic.h + '" style="position:absolute;inset:0;border:0" aria-label="Drawing area. In this preview drawing needs a mouse or pen; the test player has its own tools."></canvas></div><p class="tryline">' + (t.drawn ? 'Drawn ' + t.drawn + (t.drawn === 1 ? ' line' : ' lines') + '.' : 'Draw with the mouse.') + '</p>'; b = '<button class="kbtn" type="button" id="tc-' + o.id + '" data-t="check">Hand in</button>'; }
  if (o.type === 'upload') { h += '<div class="bank" role="group" aria-label="Pick a sample file to hand in">' + [['report.pdf', 'application/pdf'], ['photo.png', 'image/png'], ['notes.txt', 'text/plain']].map(function (f) { return '<button class="kbtn" type="button" id="tu-' + cssId(f[0]) + '" data-t="file" data-f="' + f[0] + '|' + f[1] + '" aria-pressed="' + (t.file === f[0]) + '">' + svg('i-file') + f[0] + '</button>'; }).join('') + '</div>'; b = '<button class="kbtn" type="button" id="tc-' + o.id + '" data-t="check">Hand in</button>'; }
  if (o.type === 'endattempt') { h += '<p style="margin:0"><button class="eabtn" type="button" id="te-' + o.id + '" data-t="press">' + esc(o.title) + '</button></p>'; var fb = M.blocks.filter(function (x) { return x.id === o.hint; })[0]; if (t.pressed && fb) h += '<div class="offer" style="border-left-color:var(--qe-page-accent);background:#EEF3F3">' + esc(fb.text || '(empty feedback)') + '</div>'; }
  if (o.type === 'pci') { var obj2 = {}; pciData(o).forEach(function (r) { obj2[r.name] = r.value; }); h += '<div class="pcicard"><span class="big">' + svg('i-pci') + '</span><b>' + esc(pciName(o)) + '</b><span class="muted">Here the player loads the module and the module draws the question. This prototype has no player; below is what the module would receive.</span></div><pre class="rawxml" tabindex="0" aria-label="What the module receives">' + esc('properties: ' + JSON.stringify(obj2, null, 2) + '\ntemplate variables: ' + (pciInfo(o).tvars.join(', ') || 'none') + '\ncontext variables: ' + (pciInfo(o).cvars.join(', ') || 'none')) + '</pre>'; }
  return h + '<div class="trybar"><div class="tryres" id="tres-' + o.id + '">' + t.msg + '</div>' + b + '<button class="kbtn" type="button" id="tx-' + o.id + '" data-t="clear">Start again</button><button class="kbtn" type="button" id="tb-' + o.id + '" data-t="back">Back to editing (Esc)</button></div></div>';
}
function human(o) { return o.scored === 'none' ? 'This question is not scored.' : 'It will be scored by ' + (o.scored === 'human' ? 'a person' : 'another system') + ', for at most ' + o.points + (o.points === 1 ? ' point' : ' points') + ' (' + scoreOutcome(o) + ').'; }
function tryClick(o, e) {
  var t = S.tries[o.id], b = e.target.closest('[data-t]'); if (!b) return;
  var k = b.dataset.t, id = b.id;
  if (k === 'back') { stopTry(o); return; }
  if (k === 'clear') { S.tries[o.id] = { val: null, plays: 0, file: null, pressed: false, msg: '', drawn: 0 }; t = S.tries[o.id]; }
  if (k === 'fill') { t.val = o.counts === 'range' ? o.from : o.correct; k = 'check'; }
  if (k === 'play') { if (o.maxPlays && t.plays >= o.maxPlays) { t.msg = 'You have played it ' + o.maxPlays + ' times; that is the limit.'; } else { t.plays++; t.msg = ''; say('Playing. Played ' + t.plays + (o.maxPlays ? ' of ' + o.maxPlays : '') + ' times.'); } }
  if (k === 'file') { var f = b.dataset.f.split('|'); t.file = f[0]; t.mime = f[1]; t.msg = ''; }
  if (k === 'press') { t.pressed = true; t.msg = 'The attempt ended through this button (' + o.rid + ' = true). It ' + (o.counts ? 'counts' : 'does not count') + ' as an attempt.' + (M.adaptive ? ' The student can go on.' : ' <span class="warn-t">The item is not adaptive, so this was the only attempt.</span>'); S.tried = true; }
  if (k === 'check') {
    if (o.type === 'slider') { if (o.correct == null) t.msg = 'No correct value is set yet, so there is no score.'; else if (t.val == null) t.msg = '<span class="err-t">Score 0 of 1 · the slider was not moved.</span>'; else { var ok = o.counts === 'range' ? t.val >= o.from && t.val <= o.to : t.val === o.correct; t.msg = '<span class="' + (ok ? 'ok-t' : 'err-t') + '">Score ' + (ok ? 1 : 0) + ' of 1 · ' + (ok ? 'correct' : 'not correct') + '.</span> ' + t.val + (o.counts === 'range' ? ' is ' + (ok ? 'inside' : 'outside') + ' ' + o.from + ' to ' + o.to + '.' : ok ? '' : ' is not ' + o.correct + '.'); S.tried = true; } }
    if (o.type === 'media') { t.msg = (t.plays < o.minPlays ? '<span class="warn-t">Not played often enough: ' + t.plays + ' of at least ' + o.minPlays + '.</span> ' : '') + 'The answer is ' + t.plays + ' (' + o.rid + '). There is no score for it.'; S.tried = true; }
    if (o.type === 'drawing') { t.msg = (t.drawn ? 'Handed in: a drawing (picture file, ' + o.rid + '). ' : '<span class="warn-t">Nothing drawn.</span> ') + human(o); S.tried = true; }
    if (o.type === 'upload') { if (!t.file) t.msg = '<span class="warn-t">No file chosen.</span>'; else { var fits = !o.types.length || o.types.some(function (x) { return x.mime === t.mime; }); t.msg = (fits ? 'Handed in: ' + t.file + '. ' : '<span class="warn-t">' + t.file + ' is not one of the listed types (' + esc(o.types.map(function (x) { return x.label; }).join(', ')) + '); a player may refuse it.</span> ') + human(o); S.tried = true; } }
  }
  redrawObj(o, id); checkPaths(); if (t.msg) say(t.msg.replace(/<[^>]+>/g, '')); hookCanvas(o);
}
function tryKey(e, o) { if (e.key === 'Escape') { e.preventDefault(); stopTry(o); return; } if (e.target.dataset.track) sliderKey(e, o, true); }
function hookCanvas(o) { var c = byId('cv-' + o.id); if (!c || c.dataset.hooked) return; c.dataset.hooked = '1'; var ctx = c.getContext('2d'), on = false; ctx.strokeStyle = '#A1281D'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  var pt = function (e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * c.width, (e.clientY - r.top) / r.height * c.height]; };
  c.addEventListener('pointerdown', function (e) { on = true; var p = pt(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]); e.preventDefault(); });
  c.addEventListener('pointermove', function (e) { if (!on) return; var p = pt(e); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
  c.addEventListener('pointerup', function () { if (!on) return; on = false; S.tries[o.id].drawn++; var l = $('#obj-' + o.id + ' .tryline'); if (l) l.textContent = 'Drawn ' + S.tries[o.id].drawn + (S.tries[o.id].drawn === 1 ? ' line.' : ' lines.'); });
}
new MutationObserver(function () { Object.keys(S.tries).forEach(function (id) { if (M.objs[id]) hookCanvas(M.objs[id]); }); }).observe(page, { childList: true });

/* ================= XML ================= */
function x(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
function xmlItem() {
  if (M.src) return M.src;
  var decls = [], outs = [], body = [], rp = [], labels = false, list = objs(), anyAuto = list.some(autoScored), needFb = false, I = '    ';
  function common(o) { var a = ''; if (o.xid) a += ' id="' + x(o.xid) + '"'; if (o.label) { a += ' label="' + x(o.label) + '"'; labels = true; } if (o.ariaLabel) a += ' aria-label="' + x(o.ariaLabel) + '"'; if (o.noTts) a += ' data-qti-suppress-tts="all"'; return a; }
  function prompt(o) { return o.prompt.trim() ? I + '  <qti-prompt>' + x(o.prompt.trim()) + '</qti-prompt>\n' : ''; }
  M.blocks.forEach(function (b) {
    if (b.k === 'fb') { body.push(I + '<qti-feedback-block identifier="' + b.ident + '" outcome-identifier="FEEDBACK" show-hide="show">\n' + I + '  <qti-content-body>' + x(b.text.trim()) + '</qti-content-body>\n' + I + '</qti-feedback-block>'); return; }
    if (b.k === 'rubric') { body.push(I + '<qti-rubric-block use="scoring" view="scorer">\n' + I + '  <qti-content-body><p>' + x(b.text.trim()) + '</p></qti-content-body>\n' + I + '</qti-rubric-block>'); return; }
    if (b.k !== 'obj') { var inner = b.html.replace(/<br>/g, '').replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ''); if (inner.trim()) body.push(I + '<' + b.k + '>' + inner + '</' + b.k + '>'); return; }
    var o = M.objs[b.id], d = declOf(o), tag = TYPES[o.type].qti;
    if (o.type === 'slider') {
      decls.push('  <qti-response-declaration identifier="' + o.rid + '" cardinality="single" base-type="' + o.num + '">' + (o.start !== '' ? '\n    <qti-default-value><qti-value>' + o.start + '</qti-value></qti-default-value>' : '') + (o.correct != null ? '\n    <qti-correct-response><qti-value>' + o.correct + '</qti-value></qti-correct-response>' : '') + '\n  </qti-response-declaration>');
      body.push(I + '<' + tag + ' response-identifier="' + o.rid + '" lower-bound="' + o.lo + '" upper-bound="' + o.hi + '"' + (o.step !== 1 ? ' step="' + o.step + '"' : '') + (o.stepLabel ? ' step-label="true"' : '') + (o.orient ? ' orientation="' + o.orient + '"' : '') + (o.reverse ? ' reverse="true"' : '') + common(o) + '>\n' + prompt(o) + I + '</' + tag + '>');
      if (o.correct != null) { var bv = function (v) { return '<qti-base-value base-type="' + o.num + '">' + v + '</qti-base-value>'; }, vr = '<qti-variable identifier="' + o.rid + '"/>';
        rp.push('    <qti-response-condition><qti-response-if>' + (o.counts === 'range' ? '<qti-and><qti-gte>' + vr + bv(o.from) + '</qti-gte><qti-lte>' + vr + bv(o.to) + '</qti-lte></qti-and>' : '<qti-match>' + vr + '<qti-correct identifier="' + o.rid + '"/></qti-match>') + '<qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum></qti-set-outcome-value></qti-response-if></qti-response-condition>'); }
    } else if (o.type === 'media') {
      decls.push('  <qti-response-declaration identifier="' + o.rid + '" cardinality="single" base-type="integer"/>');
      var el = o.kind === 'object' ? '<object data="' + x(o.sources[0].src) + '" type="' + o.sources[0].type + '"/>' : '<' + o.kind + (o.kind === 'video' ? ' width="' + o.w + '" height="' + o.h + '"' : '') + (o.controls ? ' controls="controls"' : '') + '>\n' + o.sources.map(function (s) { return I + '    <source src="' + x(s.src) + '" type="' + s.type + '"/>'; }).join('\n') + (o.tracks.length ? '\n' + o.tracks.map(function (t) { return I + '    <track kind="' + t.kind + '" src="' + x(t.src) + '" srclang="' + t.lang + '"' + (t.label ? ' label="' + x(t.label) + '"' : '') + (t.def ? ' default="default"' : '') + '/>'; }).join('\n') : '') + '\n' + I + '  </' + o.kind + '>';
      body.push(I + '<' + tag + ' response-identifier="' + o.rid + '" autostart="' + o.autostart + '"' + (o.minPlays ? ' min-plays="' + o.minPlays + '"' : '') + (o.maxPlays ? ' max-plays="' + o.maxPlays + '"' : '') + (o.loop ? ' loop="true"' : '') + (o.coords ? ' coords="' + o.coords + '"' : '') + (o.hideControls ? ' data-qti-media-player-controls="false"' : '') + common(o) + '>\n' + prompt(o) + I + '  ' + el + '\n' + I + '</' + tag + '>');
    } else if (o.type === 'drawing' || o.type === 'upload') {
      decls.push('  <qti-response-declaration identifier="' + o.rid + '" cardinality="single" base-type="file"/>');
      if (o.scored !== 'none' && scoreOutcome(o) !== 'SCORE') outs.push('  <qti-outcome-declaration identifier="' + scoreOutcome(o) + '" cardinality="single" base-type="float" external-scored="' + o.scored + '" normal-maximum="' + o.points + '"/>');
      if (o.type === 'drawing') { var img = '<img src="images/' + o.pic.src + '" alt="' + x(o.pic.alt) + '" width="' + o.pic.w + '" height="' + o.pic.h + '"' + (o.pic.alt ? '' : ' data-qte-needs-description="true"') + '/>'; if (o.pic.as === 'picture') img = '<picture><source srcset="images/' + o.pic.src + '" type="image/svg+xml"/>' + img + '</picture>'; if (o.pic.as === 'object') img = '<object data="images/' + o.pic.src + '" type="image/svg+xml" width="' + o.pic.w + '" height="' + o.pic.h + '">' + x(o.pic.alt) + '</object>'; body.push(I + '<' + tag + ' response-identifier="' + o.rid + '"' + common(o) + '>\n' + prompt(o) + I + '  ' + img + '\n' + I + '</' + tag + '>'); }
      else body.push(I + '<' + tag + ' response-identifier="' + o.rid + '"' + (o.types.length ? ' type="' + o.types.map(function (t) { return t.mime; }).join(' ') + '"' : '') + common(o) + '>\n' + prompt(o) + I + '</' + tag + '>');
    } else if (o.type === 'endattempt') {
      decls.push('  <qti-response-declaration identifier="' + o.rid + '" cardinality="single" base-type="boolean"/>');
      body.push(I + '<p><' + tag + ' response-identifier="' + o.rid + '" title="' + x(o.title) + '" count-attempt="' + o.counts + '"' + common(o) + '/></p>');
      if (o.hint) { needFb = true; var fb = M.blocks.filter(function (z) { return z.id === o.hint; })[0]; rp.push('    <qti-response-condition><qti-response-if><qti-variable identifier="' + o.rid + '"/><qti-set-outcome-value identifier="FEEDBACK"><qti-multiple><qti-variable identifier="FEEDBACK"/><qti-base-value base-type="identifier">' + fb.ident + '</qti-base-value></qti-multiple></qti-set-outcome-value></qti-response-if></qti-response-condition>'); }
    } else if (o.type === 'pci') {
      decls.push('  <qti-response-declaration identifier="' + o.rid + '" cardinality="' + o.card + '" base-type="' + o.bt + '"/>');
      body.push(I + o.xml.replace(' xmlns="' + QNS + '"', ''));
    } else { decls.push('  <qti-response-declaration identifier="' + o.rid + '" cardinality="single" base-type="string"/>'); body.push(I + o.xml); }
  });
  var ext = list.filter(function (o) { return scoredBy(o) && o.scored !== 'none' && scoreOutcome(o) === 'SCORE'; })[0];
  var score = '  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"' + (ext ? ' external-scored="' + ext.scored + '" normal-maximum="' + ext.points + '"/>' : '><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="' + QNS + '" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="' + QNS + ' https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="light-growth" title="Light and growth" adaptive="' + M.adaptive + '" time-dependent="false"' + (labels ? ' tool-name="QTI Editor" tool-version="0.1"' : '') + ' xml:lang="en">\n' + decls.join('\n') + (decls.length ? '\n' : '') + score + '\n' + outs.join('\n') + (outs.length ? '\n' : '') + (needFb ? '  <qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/>\n' : '') + '  <qti-item-body>\n' + body.join('\n') + '\n  </qti-item-body>\n' + (rp.length ? '  <qti-response-processing>\n' + rp.join('\n') + '\n  </qti-response-processing>\n' : '') + '</qti-assessment-item>\n';
}
function setView(v) { $$('.views button').forEach(function (y) { y.setAttribute('aria-pressed', String(y.dataset.view === v)); }); page.hidden = v !== 'page'; $('#altview').hidden = v === 'page'; S.view = v; if (v === 'xml') $('#altview').innerHTML = '<pre tabindex="0" role="region" aria-label="Item XML, read-only">' + esc(xmlItem()) + '</pre>'; else $('#altview').innerHTML = ''; }
$$('.views button').forEach(function (b) { b.addEventListener('click', function () { setView(b.dataset.view); if (b.dataset.view === 'xml') $('#altview pre').focus(); else page.firstElementChild.focus(); }); });

/* ================= documents and demo content ================= */
function put(o) { M.objs[o.id] = o; M.blocks.push({ k: 'obj', id: o.id }); return o; }
function fillFive() {
  if (M.src) switchDoc(0);
  snap(); var o, id;
  o = put(mk('slider')); o.prompt = 'How many percent of the light does a green leaf take in? Give an estimate.'; o.step = 5; o.correct = 85; o.counts = 'range'; o.from = 80; o.to = 90; o.stepLabel = true;
  o = put(mk('media')); o.prompt = 'Listen to the explanation. You can play it twice.'; o.sources = [{ src: 'media/welcome.mp3', type: 'audio/mpeg' }, { src: 'media/welcome.ogg', type: 'audio/ogg' }]; o.maxPlays = 2; o.tracks = [{ id: uid('k'), kind: 'subtitles', src: 'media/welcome.en.vtt', lang: 'en', label: 'English', def: true }];
  o = put(mk('drawing')); o.prompt = 'Draw where you would put three plants so that they get the most light.'; o.pic.alt = 'Floor plan of a flat with a kitchen, a bathroom, a hall, a living room and a bedroom. The windows are on the lower wall of the living room.';
  id = uid('r'); M.blocks.push({ k: 'rubric', id: id, for: o.id, text: 'One point for each plant next to a window, at most three.' }); o.points = 3;
  o = put(mk('upload')); o.prompt = 'Hand in your lab report.'; o.types = [{ id: uid('y'), mime: 'application/pdf', label: 'PDF document' }]; o.points = 10;
  o = put(mk('endattempt')); M.adaptive = true; id = uid('f'); o.hint = id; M.blocks.push({ k: 'fb', id: id, text: 'Think of where the windows are.', button: o.title, ident: 'HINT_' + o.rid });
  o = put(mk('custom')); o.rid = 'LEGACY'; o.xml = '<qti-custom-interaction response-identifier="LEGACY" xmlns:acme="http://example.org/acme" acme:mode="map" data-zoom="3"><acme:widget zoom="3"><acme:layer name="rivers"/></acme:widget></qti-custom-interaction>';
  S.sel = null; render(); page.firstElementChild.focus(); tell('Five questions added, and an outdated custom question as it comes in from an old file. Switch to XML in the status bar to check the output.');
}
function openPci() {
  var i = D.docs.findIndex(function (d) { return !!d.src; });
  if (i < 0) { var d = newDoc('shaded-grid.xml'); d.src = PCI_SOURCE; d.blocks = [{ k: 'p', id: 'pp1', html: 'Mary saves $5 every week. She wants to buy a present of $45.' }]; D.docs.push(d); i = D.docs.length - 1; var keep = M; M = d; var o = { id: 'pci1', type: 'pci', rid: 'RESPONSE', prompt: '', label: '', xid: '', ariaLabel: '', noTts: false }; d.objs[o.id] = o; d.blocks.push({ k: 'obj', id: o.id }); M = keep; }
  switchDoc(i); byId('obj-pci1').focus(); tell('Opened shaded-grid.xml. It has one custom question (PCI). Everything the editor does not show is kept as it is.');
}
$('#fill-all').addEventListener('click', fillFive);
$('#open-pci').addEventListener('click', openPci);
D.docs.push(newDoc('Light and growth')); M = D.docs[0];
M.blocks = [{ k: 'h2', id: 'b1', html: 'Light and growth' }, { k: 'p', id: 'b2', html: 'A bean plant needs light, water and air to grow. Answer the questions.' }, { k: 'p', id: 'b3', html: '<br>' }];
S.lastBlock = 'b3';
render(); byId('b3').focus();
window.__qe = { M: function () { return M; }, D: function () { return D; }, S: S, xml: xmlItem, problems: allProblems, source: PCI_SOURCE };
})();
