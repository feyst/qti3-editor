(function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function svg(id) { return '<svg class="i" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
var page = $('#page'), win = $('#win');
function say(t) { var l = $('#live'); l.textContent = ''; setTimeout(function () { l.textContent = t; }, 30); }
function status(t) { $('#sb-msg').textContent = t; }
var DONE = {}; function done(k) { DONE[k] = 1; $$('#path li').forEach(function (l) { l.classList.toggle('done', !!DONE[l.dataset.s]); }); }
function q(t) { return '“' + String(t).trim() + '”'; }
function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

/* ================= model =================
   An object is one graphic interaction (position object: one stage with its interactions).
   Areas keep pixel coordinates of the picture as it is in the item; "Percent" only changes what is written. */
var M = { blocks: [], objs: {}, n: 10, rid: 0 };
var S = { sel: null, area: null, pt: -1, pmode: false, draw: null, tries: {}, undo: null, undoFocus: null };
function uid(p) { M.n++; return p + M.n; }
function nextRid() { M.rid++; return M.rid === 1 ? 'RESPONSE' : 'RESPONSE_' + M.rid; }
var PKG = [
  { src: 'images/plant.svg', w: 480, h: 320, name: 'plant.svg' },
  { src: 'images/sun.svg', w: 64, h: 64, name: 'sun.svg' },
  { src: 'images/drop.svg', w: 64, h: 64, name: 'drop.svg' },
  { src: 'images/leaf.svg', w: 64, h: 64, name: 'leaf.svg' },
  { src: 'images/pot.svg', w: 64, h: 64, name: 'pot.svg' }
];
var DISK = {}; // src -> object URL, for pictures chosen from disk
function shown(src) { return DISK[src] || src; }
var TYPES = {
  hotspot: { name: 'Click areas on a picture', icon: 'i-hotspot', qti: 'qti-hotspot-interaction', sub: 'hotspot: students click one or more areas' },
  point: { name: 'Click a point on a picture', icon: 'i-point', qti: 'qti-select-point-interaction', sub: 'select point: anywhere, scored by area' },
  gorder: { name: 'Put areas in order', icon: 'i-gorder', qti: 'qti-graphic-order-interaction', sub: 'graphic order' },
  gassoc: { name: 'Connect areas', icon: 'i-gassoc', qti: 'qti-graphic-associate-interaction', sub: 'graphic associate: pairs of areas' },
  ggap: { name: 'Drag pictures onto a picture', icon: 'i-ggap', qti: 'qti-graphic-gap-match-interaction', sub: 'graphic gap match' },
  pos: { name: 'Place objects on a picture', icon: 'i-pos', qti: 'qti-position-object-stage', sub: 'position object' }
};
var SHAPES = { rect: 'Rectangle', circle: 'Circle', poly: 'Polygon', ellipse: 'Ellipse (old)', 'default': 'Whole picture' };
M.blocks = [
  { k: 'h2', id: 'b1', html: 'Plants and light' },
  { k: 'p', id: 'b2', html: 'Look at the picture of the bean plant.' },
  { k: 'p', id: 'b3', html: '' }
];

function mkArea(o, shape) {
  var W = o.img.w, H = o.img.h, a = { id: uid('A'), shape: shape, c: [], label: '', matchMax: 1, matchMin: 0, group: '' };
  var cx = Math.round(W / 2), cy = Math.round(H / 2), off = (o.areas.length % 4) * 18;
  if (shape === 'rect') { var w = Math.round(W / 5), h = Math.round(H / 5); a.c = [cx - w / 2 + off, cy - h / 2 + off, cx + w / 2 + off, cy + h / 2 + off].map(Math.round); }
  if (shape === 'circle') a.c = [cx + off, cy + off, Math.round(Math.min(W, H) / 9)];
  if (shape === 'default') a.c = [];
  return a;
}
function create(type, pic) {
  var o = { id: uid('o'), type: type, rid: type === 'pos' ? null : nextRid(), prompt: '', img: pic, units: 'px', areas: [], readingAuto: true, cls: [], msgMin: '', msgMax: '', moveWith: true };
  if (type === 'hotspot') Object.assign(o, { correct: [], max: 1, min: 0, maxFixed: false, look: '', unselHidden: false });
  if (type === 'point') Object.assign(o, { targets: [], max: 1, min: 0 });
  if (type === 'gorder') Object.assign(o, { key: [], part: false, min: 1, max: 1 });
  if (type === 'gassoc') Object.assign(o, { pairs: [], max: 1, maxAuto: true, min: 0 });
  if (type === 'ggap') Object.assign(o, { choices: [], pairs: [], max: 1, maxAuto: true, min: 0, reuse: false, look: '', where: '' });
  if (type === 'pos') Object.assign(o, { items: [] });
  if (type !== 'point' && type !== 'pos') { var a = mkArea(o, 'rect'); o.areas.push(a); if (type === 'gorder') o.key.push(a.id); }
  if (type === 'ggap') o.choices.push({ id: uid('g'), kind: 'text', text: '', matchMax: 1 });
  followMax(o);
  M.objs[o.id] = o; return o;
}
function mkItem(o, pic) {
  var W = o.img.w, H = o.img.h, it = { id: uid('P'), rid: nextRid(), img: pic, center: null, max: 1, min: null, target: { id: uid('T'), label: '', shape: 'circle', c: [Math.round(W / 2) + o.items.length * 30, Math.round(H / 2), Math.round(Math.min(W, H) / 8)] } };
  o.items.push(it); return it;
}
function followMax(o) {
  if (!o.maxAuto) return;
  // ADR 0026: follow only while every area has match-max 1; graphic gap match always writes the number of areas
  if ((o.type === 'gassoc' || o.type === 'ggap') && o.areas.some(function (a) { return a.matchMax !== 1; })) { o.maxAuto = false; return; }
  if (o.type === 'gassoc') o.max = Math.max(1, Math.floor(o.areas.length / 2));
  if (o.type === 'ggap') o.max = Math.max(1, o.areas.length);
}
/* every graphic interaction is written with its areas in reading order; "by position" sorts top-to-bottom, left-to-right; a whole-picture area is always last (HOT-01) */
function bbox(a, o) {
  var c = a.c;
  if (a.shape === 'rect') return [c[0], c[1], c[2], c[3]];
  if (a.shape === 'circle') return [c[0] - c[2], c[1] - c[2], c[0] + c[2], c[1] + c[2]];
  if (a.shape === 'ellipse') return [c[0] - c[2], c[1] - c[3], c[0] + c[2], c[1] + c[3]];
  if (a.shape === 'poly') { var xs = c.filter(function (v, i) { return i % 2 === 0; }), ys = c.filter(function (v, i) { return i % 2 === 1; }); return [Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys)]; }
  return [0, 0, o.img.w, o.img.h];
}
function centre(a, o) { var b = bbox(a, o); return [Math.round((b[0] + b[2]) / 2), Math.round((b[1] + b[3]) / 2)]; }
function sortReading(o) {
  if (!o.readingAuto || !o.areas) return;
  var band = o.img.h / 6;
  o.areas.sort(function (p, r) { if (p.shape === 'default') return 1; if (r.shape === 'default') return -1; var a = centre(p, o), b = centre(r, o), ra = Math.floor(a[1] / band), rb = Math.floor(b[1] / band); return ra - rb || a[0] - b[0]; });
}
function areaName(o, a) { var l = areaList(o), i = l.indexOf(a); return 'area ' + (i + 1) + ((a.label || '').trim() ? ' ' + q(a.label) : ''); }
function shortName(o, a) { var l = areaList(o); return (a.label || '').trim() || (o.type === 'pos' ? 'Correct place ' : 'Area ') + (l.indexOf(a) + 1); }
function findArea(o, id) { return (o.areas || []).filter(function (a) { return a.id === id; })[0] || (o.targets || []).filter(function (a) { return a.id === id; })[0] || (o.items || []).map(function (it) { return it.target; }).filter(function (a) { return a.id === id; })[0]; }
function areaList(o) { return o.type === 'point' ? o.targets : o.type === 'pos' ? o.items.map(function (it) { return it.target; }) : o.areas; }
function geoText(a) {
  var c = a.c;
  if (a.shape === 'rect') return 'rect ' + c[0] + ',' + c[1] + '–' + c[2] + ',' + c[3];
  if (a.shape === 'circle') return 'circle ' + c[0] + ',' + c[1] + ' r' + c[2];
  if (a.shape === 'ellipse') return 'ellipse ' + c.join(',');
  if (a.shape === 'poly') return 'polygon, ' + c.length / 2 + ' points';
  return 'whole picture';
}
function geoSpoken(a) {
  var c = a.c;
  if (a.shape === 'rect') return 'rectangle from ' + c[0] + ', ' + c[1] + ' to ' + c[2] + ', ' + c[3];
  if (a.shape === 'circle') return 'circle around ' + c[0] + ', ' + c[1] + ', radius ' + c[2];
  if (a.shape === 'poly') return 'polygon with ' + c.length / 2 + ' points';
  if (a.shape === 'ellipse') return 'ellipse (old shape)';
  return 'the whole picture';
}

/* ================= declaration: derived (BIND-02/03, ADR 0020 analogy) ================= */
function decl(o, it) {
  switch (o.type) {
    case 'hotspot': return { id: o.rid, bt: 'identifier', card: o.max === 1 ? 'single' : 'multiple' };
    case 'point': return { id: o.rid, bt: 'point', card: o.max === 1 ? 'single' : 'multiple' };
    case 'gorder': return { id: o.rid, bt: 'identifier', card: 'ordered' };
    case 'gassoc': return { id: o.rid, bt: 'pair', card: 'multiple' }; // as associate, ADR 0026 §1
    case 'ggap': return { id: o.rid, bt: 'directedPair', card: 'multiple' };
    case 'pos': return { id: it.rid, bt: 'point', card: it.max === 1 ? 'single' : 'multiple' };
  }
}
function keyCount(o) {
  if (o.type === 'hotspot') return o.correct.length;
  if (o.type === 'point') return o.targets.length;
  if (o.type === 'gorder') return o.key.length;
  if (o.type === 'gassoc' || o.type === 'ggap') return o.pairs.length;
  if (o.type === 'pos') return o.items.length;
  return 0;
}
function storage(o, d) {
  if (d.bt === 'point') return d.card === 'single' ? 'one point on the picture (x y)' : 'several points on the picture';
  if (d.bt === 'directedPair') return 'a set of pairs, picture or label → area';
  if (d.bt === 'pair') return d.card === 'single' ? 'one pair of areas' : 'a set of pairs of areas (no direction)';
  if (d.card === 'ordered') return 'an ordered list of areas';
  return d.card === 'single' ? 'one area' : 'several areas';
}

/* ================= rendering ================= */
function render() {
  page.innerHTML = M.blocks.map(function (b) {
    if (b.k === 'obj') return objHtml(M.objs[b.id]);
    var tag = b.k === 'h2' ? 'h2' : 'p';
    return '<' + tag + ' class="blk ph" data-b="' + b.id + '" contenteditable="true" data-ph="Type here, or use Insert question.">' + b.html + '</' + tag + '>';
  }).join('');
  renderProps(); renderProblems(); renderCtx();
}
function summary(o) {
  var n = keyCount(o), unnamed = o.areas ? o.areas.filter(function (a) { return !a.label.trim(); }).length : 0;
  var warn = function (t) { return '<span class="warn-t">' + svg('i-warn') + ' ' + t + '</span>'; }, ok = function (t) { return '<span class="ok-t">' + svg('i-check') + ' <b>' + t + '</b></span>'; };
  var tail = unnamed ? ' · ' + warn(unnamed + ' area' + (unnamed > 1 ? 's' : '') + ' without a name') : '';
  switch (o.type) {
    case 'hotspot': return (n ? ok(n + ' correct') : warn('No correct area yet')) + ' · students pick ' + (o.max === 1 ? 'one' : o.max === 0 ? 'any number' : 'up to ' + o.max) + ' · ' + o.areas.length + ' area' + (o.areas.length > 1 ? 's' : '') + tail;
    case 'point': return (n ? ok('Correct: a point inside ' + (n === 1 ? 'the green area' : 'one of the ' + n + ' green areas')) : warn('Draw where students should click')) + ' · students click ' + (o.max === 1 ? 'one point' : o.max === 0 ? 'any number of points' : 'up to ' + o.max + ' points');
    case 'gorder': return ok('Correct order: ' + gkey(o).map(function (id) { return shortName(o, findArea(o, id)); }).join(', ')) + (revealsOrder(o) ? ' · ' + warn('reading order gives the answer away') : '') + tail;
    case 'gassoc': return (n ? ok(n + ' correct pair' + (n > 1 ? 's' : '')) : warn('Mark the correct pairs in the grid')) + ' · students make up to ' + o.max + ' pair' + (o.max > 1 ? 's' : '') + tail;
    case 'ggap': var imgs = o.choices.filter(function (c) { return c.kind === 'img'; }).length; return (n ? ok(n + ' correct placement' + (n > 1 ? 's' : '')) : warn('Mark where each picture goes in the grid')) + ' · ' + imgs + ' picture' + (imgs === 1 ? '' : 's') + ', ' + (o.choices.length - imgs) + ' label' + (o.choices.length - imgs === 1 ? '' : 's') + ', ' + o.areas.length + ' area' + (o.areas.length > 1 ? 's' : '') + tail;
    case 'pos': return ok(o.items.length + ' object' + (o.items.length > 1 ? 's' : '') + ' with a correct place') + ' · each object is its own question';
  }
  return '';
}
function plainSummary(o) { var d = document.createElement('div'); d.innerHTML = summary(o); return d.textContent.replace(/\s+/g, ' ').trim(); }
function gkey(o) { return o.part ? o.key.slice(0, o.max) : o.key.slice(); }
function revealsOrder(o) { if (o.type !== 'gorder' || o.key.length < 2) return false; return o.key.every(function (id, i) { return o.areas[i] && o.areas[i].id === id; }); }
function objHtml(o) {
  var t = TYPES[o.type], sel = S.sel === o.id, tr = S.tries[o.id];
  var h = '<div class="obj blk' + (sel ? ' is-sel' : '') + (tr ? ' try' : '') + '" data-obj="' + o.id + '" data-b="' + o.id + '" contenteditable="false" tabindex="0" role="group" aria-roledescription="question on a picture" aria-label="' + esc(t.name + ', ' + plainSummary(o)) + '" aria-describedby="obj-help">' +
    '<span class="otab" aria-hidden="true">' + svg(t.icon) + esc(t.name) + (tr ? ' · trying as a student' : '') + '<span class="qn">' + t.qti + (o.rid ? ' · ' + o.rid : '') + '</span></span>' + flagHtml(o);
  if (tr) return h + tryHtml(o) + '</div>';
  h += o.type === 'pos' ? '<p class="gridhelp" style="margin:0 0 4px">A position object has no question text of its own: write the instruction in the text above.</p>' : '<div class="prompt ph" contenteditable="true" role="textbox" data-f="prompt" data-ph="Question or instruction (optional prompt)" aria-label="Prompt">' + esc(o.prompt) + '</div>';
  h += toolsHtml(o);
  h += '<div class="gwrap"><div>' + picHtml(o) + '<p class="status-bubble" aria-hidden="true">' + esc(bubble(o)) + '</p></div><div>' + listHtml(o) + '</div></div>';
  h += keyHtml(o);
  if (o.offer) { var n1 = o.correct.length + 1; h += '<div class="offer">' + svg('i-warn') + ' ' + n1 + ' correct areas need students to pick ' + (o.max === 1 ? 'more than one' : 'up to ' + n1) + '. <button class="btn primary" type="button" data-a="several">Let students pick up to ' + n1 + '</button><button class="btn" type="button" data-a="replace">' + (o.max === 1 ? 'No, replace the correct area' : 'No, keep ' + o.correct.length + ' correct') + '</button></div>'; }
  h += '<div class="ofoot"><span class="sum" aria-hidden="true">' + summary(o) + '</span>' + footBtns(o) + '<button class="kbtn" type="button" data-a="try" title="Ctrl+Shift+F2">' + svg('i-play') + ' Try it</button></div></div>';
  return h;
}
function toolsHtml(o) {
  if (o.type === 'pos') return '<div class="gtools" role="toolbar" aria-label="Picture tools"><button class="kbtn" type="button" data-a="additem">' + svg('i-plus') + ' Object to place…</button><span class="sep"></span><button class="kbtn" type="button" data-a="picture">' + svg('i-image') + ' Change picture…</button></div>';
  var lbl = o.type === 'point' ? 'Add a correct area:' : 'Add an area:';
  var noWhole = o.type === 'ggap' || o.areas.some(function (a) { return a.shape === 'default'; });
  return '<div class="gtools" role="toolbar" aria-label="Picture tools"><span class="lbl" aria-hidden="true">' + lbl + '</span>' +
    '<button class="kbtn" type="button" data-a="add" data-shape="rect" aria-label="' + lbl.replace(':', '') + ': rectangle">' + svg('i-rect') + ' Rectangle</button>' +
    '<button class="kbtn" type="button" data-a="add" data-shape="circle" aria-label="' + lbl.replace(':', '') + ': circle">' + svg('i-circle') + ' Circle</button>' +
    '<button class="kbtn" type="button" data-a="add" data-shape="poly" aria-pressed="' + !!(S.draw && S.draw.oid === o.id) + '" aria-label="' + lbl.replace(':', '') + ': polygon">' + svg('i-poly') + ' Polygon</button>' +
    (o.type === 'point' ? '' : '<button class="kbtn" type="button" data-a="add" data-shape="default" aria-label="' + lbl.replace(':', '') + ': whole picture"' + (noWhole ? ' aria-disabled="true" title="' + (o.type === 'ggap' ? 'Not in this question: a picture cannot be dropped on the whole picture (HOT-01)' : 'There is already a whole-picture area') + '"' : '') + '>' + svg('i-whole') + ' Whole picture</button>') +
    '<span class="sep"></span><button class="kbtn" type="button" data-a="picture">' + svg('i-image') + ' Change picture…</button></div>';
}
function bubble(o) {
  if (S.draw && S.draw.oid === o.id) return 'Drawing a polygon: ' + S.draw.pts.length / 2 + ' point(s). Cross at ' + S.draw.x + ', ' + S.draw.y + '. Click or Space sets a point; Enter or a double click closes; Esc cancels.';
  var a = S.sel === o.id && S.area ? findArea(o, S.area) : null;
  if (!a) return 'Tab to the picture, then [ and ] choose an area. Drag an area to move it, drag a handle to change its size.';
  if (S.pmode && a.shape === 'poly') return 'Points of ' + shortName(o, a) + ': point ' + (S.pt + 1) + ' of ' + a.c.length / 2 + ' at ' + a.c[S.pt * 2] + ', ' + a.c[S.pt * 2 + 1] + '. Arrows move it, Insert adds, Delete removes, Esc stops.';
  return shortName(o, a) + ': ' + geoSpoken(a) + '. Arrows move, Alt+arrows resize' + (a.shape === 'poly' ? ', P edits points' : '') + '.';
}
function picHtml(o) {
  var W = o.img.w, H = o.img.h, dw = Math.min(W, 560), list = areaList(o);
  var curA = S.sel === o.id && S.area ? findArea(o, S.area) : null;
  return '<div class="pic" data-pic="' + o.id + '" tabindex="0" role="application" aria-roledescription="picture with areas" aria-label="' + esc('Picture: ' + (o.img.alt || 'not described yet') + '. ' + list.length + ' area' + (list.length === 1 ? '' : 's') + '.' + (curA ? ' Selected: ' + shortName(o, curA) + ', ' + geoSpoken(curA) + '.' : '')) + '" aria-describedby="obj-help" style="width:' + dw + 'px">' +
    '<img src="' + esc(shown(o.img.src)) + '" alt="" draggable="false" width="' + W + '" height="' + H + '"><svg class="ov" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + overlay(o) + '</svg></div>';
}
function shapeSvg(a, o, cls, extra) {
  var c = a.c, at = ' class="' + cls + '" data-area="' + a.id + '"' + (extra || '');
  if (a.shape === 'rect') return '<rect x="' + c[0] + '" y="' + c[1] + '" width="' + (c[2] - c[0]) + '" height="' + (c[3] - c[1]) + '"' + at + '/>';
  if (a.shape === 'circle') return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '"' + at + '/>';
  if (a.shape === 'ellipse') return '<ellipse cx="' + c[0] + '" cy="' + c[1] + '" rx="' + c[2] + '" ry="' + c[3] + '"' + at + '/>';
  if (a.shape === 'poly') return '<polygon points="' + c.join(' ') + '"' + at + '/>';
  return '<rect x="2" y="2" width="' + (o.img.w - 4) + '" height="' + (o.img.h - 4) + '"' + at + ' style="fill:none;stroke-dasharray:8 4"/>';
}
function overlay(o) {
  var h = '', list = areaList(o), curA = S.sel === o.id ? S.area : null;
  list.forEach(function (a, i) {
    var cor = (o.type === 'hotspot' && o.correct.indexOf(a.id) >= 0), tgt = o.type === 'point' || o.type === 'pos';
    h += shapeSvg(a, o, 'ar' + (cor ? ' cor' : '') + (tgt ? ' tgt' : '') + (a.id === curA ? ' cursel' : ''));
    var b = bbox(a, o), nx = a.shape === 'default' ? 14 : clamp(b[0] + 12, 10, o.img.w - 10), ny = a.shape === 'default' ? 14 : clamp(b[1] + 12, 10, o.img.h - 10);
    var lab = o.type === 'gorder' ? (o.key.indexOf(a.id) + 1) : o.type === 'pos' ? '' : (i + 1);
    if (o.type === 'pos') { var it = o.items[i]; h += '<image href="' + esc(shown(it.img.src)) + '" x="' + (a.c[0] - it.img.w / 2) + '" y="' + (a.c[1] - it.img.h / 2) + '" width="' + it.img.w + '" height="' + it.img.h + '" class="ghost" pointer-events="none"/>'; lab = i + 1; }
    h += '<circle class="numbg' + (cor ? ' cor' : '') + '" cx="' + nx + '" cy="' + ny + '" r="10" pointer-events="none"/><text class="num" x="' + nx + '" y="' + (ny + 4.5) + '" text-anchor="middle" pointer-events="none">' + lab + '</text>';
  });
  var a = curA && findArea(o, curA);
  if (a) {
    var c = a.c;
    if (a.shape === 'rect') [[c[0], c[1]], [c[2], c[1]], [c[2], c[3]], [c[0], c[3]]].forEach(function (p, k) { h += '<circle class="hdl" cx="' + p[0] + '" cy="' + p[1] + '" r="5" data-h="' + k + '"/>'; });
    if (a.shape === 'circle') h += '<circle class="hdl" cx="' + (c[0] + c[2]) + '" cy="' + c[1] + '" r="5" data-h="r"/>';
    if (a.shape === 'poly') for (var k = 0; k < c.length / 2; k++) h += '<circle class="hdl' + (S.pmode && S.pt === k ? ' cur' : '') + '" cx="' + c[k * 2] + '" cy="' + c[k * 2 + 1] + '" r="' + (S.pmode && S.pt === k ? 7 : 5) + '" data-h="' + k + '"/>';
  }
  if (S.draw && S.draw.oid === o.id) {
    var d = S.draw; if (d.pts.length) h += '<polyline class="draft" points="' + d.pts.concat([d.x, d.y]).join(' ') + '"/>';
    for (var j = 0; j < d.pts.length / 2; j++) h += '<circle class="mark" cx="' + d.pts[j * 2] + '" cy="' + d.pts[j * 2 + 1] + '" r="4"/>';
    h += '<path class="cross" d="M' + (d.x - 9) + ' ' + d.y + 'h18M' + d.x + ' ' + (d.y - 9) + 'v18"/>';
  }
  return h;
}
function listHtml(o) {
  if (o.type === 'point') return '<div class="setlabel" id="ll-' + o.id + '">Correct areas: students score when their point is inside one (not shown to students)</div><ul class="rows alist" aria-labelledby="ll-' + o.id + '">' + (o.targets.length ? o.targets.map(function (a, i) {
    return '<li class="row' + (S.area === a.id ? ' cur' : '') + '" data-area="' + a.id + '"><span class="gut" aria-hidden="true">' + svg(a.shape === 'circle' ? 'i-circle' : a.shape === 'poly' ? 'i-poly' : 'i-rect') + (i + 1) + '</span><button class="kbtn quiet" type="button" data-a="pick" data-area="' + a.id + '" style="justify-self:start" aria-label="' + esc(geoText(a)) + ': correct area ' + (i + 1) + ', ' + esc(geoSpoken(a)) + '. Show on the picture">' + esc(geoText(a)) + '</button><span class="key"><span class="geo">1 point</span></span></li>'; }).join('') : '<li class="row"><span></span><span class="muted" style="font:12px var(--qe-font-ui)">None yet. Add a correct area with the buttons above the picture.</span><span></span></li>') + '</ul>';
  if (o.type === 'pos') return '<div class="setlabel" id="ll-' + o.id + '">Objects students place (each is its own question)</div><ul class="rows alist" aria-labelledby="ll-' + o.id + '">' + o.items.map(function (it, i) {
    return '<li class="row' + (S.area === it.target.id ? ' cur' : '') + '" data-area="' + it.target.id + '"><span class="gut" aria-hidden="true"><img class="thumb" src="' + esc(shown(it.img.src)) + '" alt="">' + (i + 1) + '</span><span class="rt ph" contenteditable="true" role="textbox" data-f="itemalt" data-item="' + it.id + '" data-ph="Describe the object" aria-label="Object ' + (i + 1) + ', description">' + esc(it.img.alt) + '</span><span class="key"><span class="geo" aria-hidden="true">correct place: ' + esc(geoText(it.target)) + '</span><button class="kbtn" type="button" data-a="pick" data-area="' + it.target.id + '" aria-label="Correct place of object ' + (i + 1) + ', on the picture">Correct place</button></span></li>'; }).join('') + '</ul>';
  var lastOne = o.areas.length === 1;
  return '<div class="setlabel" id="ll-' + o.id + '">Areas, in reading order' + (o.readingAuto ? ' (by position on the picture)' : '') + '</div><ul class="rows alist" aria-labelledby="ll-' + o.id + '">' + o.areas.map(function (a, i) {
    var cor = o.type === 'hotspot' && o.correct.indexOf(a.id) >= 0, key = '<span class="geo" aria-hidden="true">' + esc(geoText(a)) + '</span>';
    if (o.type === 'hotspot') key += '<button class="kbtn ok" type="button" tabindex="-1" data-a="correct" data-area="' + a.id + '" aria-pressed="' + cor + '" aria-label="Mark correct, area ' + (i + 1) + '" title="Ctrl+Enter (⌘↩) in the name or on the picture">' + (cor ? svg('i-check') + ' ' : '') + 'Mark correct</button>';
    return '<li class="row' + (cor ? ' correct' : '') + (S.sel === o.id && S.area === a.id ? ' cur' : '') + '" data-area="' + a.id + '"><span class="gut" aria-hidden="true">' + svg(a.shape === 'circle' ? 'i-circle' : a.shape === 'poly' ? 'i-poly' : a.shape === 'default' ? 'i-whole' : 'i-rect') + (i + 1) + '<span class="qn">' + a.id + '</span></span><span class="rt ph" contenteditable="true" role="textbox" data-f="label" data-area="' + a.id + '" data-ph="Name this area (students hear it)" aria-label="Area ' + (i + 1) + ', name' + (cor ? ', correct' : '') + '">' + esc(a.label) + '</span><span class="key">' + key + '</span></li>'; }).join('') + '</ul>' + (lastOne ? '<span class="sr">The last area cannot be removed.</span>' : '');
}
function keyHtml(o) {
  if (o.type === 'gorder') return '<div class="setlabel" id="ko-' + o.id + '">Correct order (students click the areas in this order)</div><ol class="korder" role="listbox" aria-labelledby="ko-' + o.id + '" aria-describedby="koh-' + o.id + '">' + o.key.map(function (id, i) { var a = findArea(o, id); return '<li role="option" tabindex="' + (i === (o.kcur || 0) ? 0 : -1) + '" aria-selected="' + (i === (o.kcur || 0)) + '" data-k="' + id + '"><b aria-hidden="true">' + (i + 1) + '</b><span>' + esc(shortName(o, a)) + '</span></li>'; }).join('') + '</ol><p class="gridhelp" id="koh-' + o.id + '">Alt+Shift+↑/↓ moves an area in the correct order. This list is the answer; the list above is the reading order.' + (o.part ? ' Students order ' + o.min + ' to ' + o.max + ' areas: the first ' + o.max + ' here are the correct answer.' : '') + '</p>';
  if (o.type === 'gassoc') return '<div class="setlabel" style="margin-top:8px">Correct pairs</div>' + gridHtml(o);
  if (o.type === 'ggap') {
    return '<div class="setlabel" id="gc-' + o.id + '">Pictures and labels students drag (word bank)</div><ul class="gchips" style="list-style:none;margin:0;padding:0" aria-labelledby="gc-' + o.id + '">' + o.choices.map(function (c, i) {
      var last = o.choices.length === 1;
      return '<li class="gchip" data-choice="' + c.id + '">' + (c.kind === 'img' ? '<img class="thumb" src="' + esc(shown(c.img.src)) + '" alt=""><span class="rt ph" contenteditable="true" role="textbox" data-f="choicealt" data-choice="' + c.id + '" data-ph="Describe the picture" aria-label="Picture ' + (i + 1) + ', description">' + esc(c.img.alt) + '</span>' : '<span class="rt ph" contenteditable="true" role="textbox" data-f="choicetext" data-choice="' + c.id + '" data-ph="label" aria-label="Label ' + (i + 1) + '">' + esc(c.text) + '</span>') + '<button type="button" class="x" style="border:0;background:none;padding:0;line-height:0" data-a="delchoice" data-choice="' + c.id + '" aria-label="Remove ' + esc(choiceName(o, c)) + '"' + (last ? ' aria-disabled="true" title="This question needs at least one picture or label"' : '') + '>' + svg('i-close') + '</button></li>'; }).join('') + '</ul><div class="setlabel" style="margin-top:8px">Correct places</div>' + gridHtml(o);
  }
  return '';
}
function choiceName(o, c) { var i = o.choices.indexOf(c); return c.kind === 'img' ? (c.img.alt.trim() ? 'picture ' + q(c.img.alt) : 'picture ' + (i + 1)) : (c.text.trim() ? 'label ' + q(c.text) : 'label ' + (i + 1)); }
function choiceShort(o, c) { var i = o.choices.indexOf(c); return c.kind === 'img' ? (c.img.alt.trim() || 'Picture ' + (i + 1)) : (c.text.trim() || 'Label ' + (i + 1)); }
function pairKey(o, a, b) { if (o.type === 'gassoc' && o.areas.indexOf(findArea(o, a)) > o.areas.indexOf(findArea(o, b))) return b + ' ' + a; return a + ' ' + b; }
function pairLabel(o, k) {
  var p = k.split(' ');
  if (o.type === 'ggap') { var c = o.choices.filter(function (x) { return x.id === p[0]; })[0], a = findArea(o, p[1]); return c && a ? choiceShort(o, c) + ' goes on ' + shortName(o, a) : k; }
  var x = findArea(o, p[0]), y = findArea(o, p[1]); return x && y ? shortName(o, x) + ' and ' + shortName(o, y) + ' are a pair' : k;
}
function gridHtml(o) {
  var dir = o.type === 'ggap', rows = dir ? o.choices : o.areas.slice(0, -1), cols = dir ? o.areas : o.areas.slice(1), gid = 'gh-' + o.id, keys = [];
  if (!cols.length) return '<p class="gridhelp">Add a second area to make pairs.</p>';
  rows.forEach(function (r) { cols.forEach(function (c) { if (dir || o.areas.indexOf(c) > o.areas.indexOf(r)) keys.push(pairKey(o, r.id, c.id)); }); });
  var cur = keys.indexOf(o.gridKey) >= 0 ? o.gridKey : keys[0];
  var rn = function (r) { return dir ? choiceShort(o, r) : shortName(o, r); };
  return '<table class="grid" aria-describedby="' + gid + '"><caption class="sr">' + (dir ? 'Correct places' : 'Correct pairs') + '</caption><thead><tr><td></td>' + cols.map(function (c) { return '<th scope="col">' + (o.areas.indexOf(c) + 1) + ' ' + esc(shortName(o, c).slice(0, 14)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    rows.map(function (r) { return '<tr><th scope="row">' + (dir && r.kind === 'img' ? '<img class="thumb" src="' + esc(shown(r.img.src)) + '" alt=""> ' : '') + esc(rn(r).slice(0, 18)) + '</th>' + cols.map(function (c) {
      if (!dir && o.areas.indexOf(c) <= o.areas.indexOf(r)) return '<td class="none"></td>';
      var k = pairKey(o, r.id, c.id), on = o.pairs.indexOf(k) >= 0;
      return '<td class="pcell' + (on ? ' on' : '') + '"><input type="checkbox" class="pc" data-p="' + k + '" tabindex="' + (k === cur ? 0 : -1) + '"' + (on ? ' checked' : '') + ' aria-label="' + esc(pairLabel(o, k)) + '"></td>'; }).join('') + '</tr>'; }).join('') +
    '</tbody></table><p class="gridhelp" id="' + gid + '">' + (dir ? 'Rows are what students drag, columns are the areas.' : 'Each pair appears once.') + ' Arrows move, Space marks.</p>';
}
function footBtns(o) {
  if (o.type === 'ggap') return '<button class="kbtn" type="button" data-a="addpic">' + svg('i-plus') + ' Picture…</button><button class="kbtn" type="button" data-a="addlabel">' + svg('i-plus') + ' Label</button>';
  if (o.type === 'pos') return '<button class="kbtn" type="button" data-a="additem">' + svg('i-plus') + ' Object…</button>';
  return '';
}
function flagHtml(o) {
  var p = problems().filter(function (x) { return x.obj === o.id; })[0];
  if (!p) return '';
  return '<span class="flag' + (p.s === 'e' ? ' err' : '') + '" aria-hidden="true">' + svg(p.s === 'e' ? 'i-error' : 'i-warn') + ' ' + esc(p.short) + '</span>';
}
function objEl(id) { return page.querySelector('.obj[data-obj="' + id + '"]'); }
function objOf(el) { var o = el.closest('[data-obj]'); return o ? M.objs[o.dataset.obj] : null; }
/* redraw only the picture overlay (while dragging or nudging): the DOM node with focus stays */
function redrawPic(o) {
  var el = objEl(o.id); if (!el || S.tries[o.id]) return;
  var p = $('.pic', el); if (p) { $('svg.ov', p).innerHTML = overlay(o); var list = areaList(o), curA = S.area && findArea(o, S.area); p.setAttribute('aria-label', 'Picture: ' + (o.img.alt || 'not described yet') + '. ' + list.length + ' area' + (list.length === 1 ? '' : 's') + '.' + (curA ? ' Selected: ' + shortName(o, curA) + ', ' + geoSpoken(curA) + '.' : '')); }
  var b = $('.status-bubble', el); if (b) b.textContent = bubble(o);
  $$('.alist .row', el).forEach(function (r) { r.classList.toggle('cur', r.dataset.area === S.area); var a = findArea(o, r.dataset.area), g = $('.geo', r); if (a && g && o.type !== 'point' && o.type !== 'pos') g.textContent = geoText(a); });
}
function focusSel(o) {
  var el = objEl(o.id), ae = document.activeElement; if (!el || !el.contains(ae)) return null;
  if (ae === el) return 'obj'; if (ae.classList.contains('pic')) return 'pic';
  if (ae.dataset.t) return 'sel:[data-t="' + ae.dataset.t + '"]'; if (ae.dataset.a) return 'sel:[data-a="' + ae.dataset.a + '"]' + (ae.dataset.area ? '[data-area="' + ae.dataset.area + '"]' : '');
  if (ae.dataset.tarea) return 'sel:[data-tarea="' + ae.dataset.tarea + '"]'; if (ae.dataset.f === 'label') return 'label:' + ae.dataset.area;
  return 'obj';
}
function rerender(o, focusKey) {
  if (focusKey === undefined) focusKey = focusSel(o);
  var el = objEl(o.id); if (!el) { render(); } else { var t = document.createElement('div'); t.innerHTML = objHtml(o); el.replaceWith(t.firstChild); }
  renderProblems(); renderProps(true); renderCtx(); checkPaths();
  if (focusKey) focusAt(o, focusKey);
}
function focusAt(o, key) {
  var el = objEl(o.id) || page, t = null;
  if (key === 'obj') t = el; else if (key === 'pic') t = $('.pic', el); else if (key === 'prompt') t = $('.prompt', el);
  else if (key.indexOf('label:') === 0) t = $('[data-f="label"][data-area="' + key.slice(6) + '"]', el);
  else if (key.indexOf('sel:') === 0) t = $(key.slice(4), el);
  (t || el).focus();
  if (t && t.isContentEditable) placeCaretEnd(t);
}
function placeCaretEnd(el) { var r = document.createRange(); r.selectNodeContents(el); r.collapse(false); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
function snapshot(fid) { S.undo = JSON.stringify(M); S.undoFocus = fid; }

/* ================= picture dialog (ALT-01: never closes without a description) ================= */
function pickPicture(opts, cb) {
  var cur = opts.current || {}, chosen = cur.src || opts.def || PKG[0].src;
  var list = PKG.filter(function (p) { return opts.small ? p.w <= 64 : p.w > 64; }).concat(PKG.filter(function (p) { return opts.small ? p.w > 64 : p.w <= 64; }));
  var body = '<fieldset style="border:0;margin:0;padding:0"><legend class="muted" style="padding:0;margin-bottom:4px">From the package</legend><ul class="pickl">' + list.map(function (p) { return '<li><label><img src="' + p.src + '" alt=""><span><input type="radio" name="pk" value="' + p.src + '"' + (p.src === chosen ? ' checked' : '') + '> ' + p.name + '</span><span class="muted">' + p.w + ' × ' + p.h + '</span></label></li>'; }).join('') + '</ul></fieldset>' +
    '<div class="field"><label for="pk-file">From disk</label><input id="pk-file" type="file" accept="image/png,image/jpeg,image/gif,image/svg+xml,image/webp"></div>' +
    '<div class="field top"><label for="pk-alt">Description</label><textarea class="ta" id="pk-alt" aria-describedby="pk-alt-help pk-alt-err" aria-required="true">' + esc(cur.alt || '') + '</textarea><span class="err" id="pk-alt-err" role="alert"></span><span class="help" id="pk-alt-help">' + esc(opts.help || 'What students who cannot see the picture need to know. Required.') + '</span></div>' +
    '<div class="field"><span>Size on the page</span><div class="range"><label>width <input class="num" id="pk-w" type="number" min="1" value="' + (cur.w || '') + '"></label><label>height <input class="num" id="pk-h" type="number" min="1" value="' + (cur.h || '') + '"></label></div><span class="help">Pixels; the proportions are kept. The areas use these pixels.</span></div>' +
    (opts.changing ? '<div class="field"><span></span><label class="chkl"><input type="checkbox" id="pk-move" checked>Areas move and scale with the picture</label></div>' : '');
  dialog(opts.title, body, opts.ok || 'Use picture', function () {
    var r = $('input[name=pk]:checked', scrim), alt = $('#pk-alt').value.trim();
    if (!alt) { var e = $('#pk-alt-err'); $('#pk-alt').setAttribute('aria-invalid', 'true'); e.textContent = 'Describe the picture first. Students answer on it, so it is never only decoration.'; $('#pk-alt').focus(); return false; }
    var src = scrim.dataset.disk || (r ? r.value : chosen), base = PKG.filter(function (p) { return p.src === src; })[0] || { w: +scrim.dataset.w || 480, h: +scrim.dataset.h || 320 };
    var w = +$('#pk-w').value || base.w, h = +$('#pk-h').value || Math.round(w * base.h / base.w);
    cb({ src: src, alt: alt, w: w, h: h }, opts.changing ? $('#pk-move').checked : false); return true;
  }, opts.back);
  var sync = function () { var r = $('input[name=pk]:checked', scrim); var p = r && PKG.filter(function (x) { return x.src === r.value; })[0]; if (p && !cur.src) { $('#pk-w').value = p.w; $('#pk-h').value = p.h; } };
  $$('input[name=pk]', scrim).forEach(function (x) { x.addEventListener('change', function () { delete scrim.dataset.disk; cur = {}; sync(); }); });
  $('#pk-w').addEventListener('input', function () { var r = $('input[name=pk]:checked', scrim), p = r && PKG.filter(function (x) { return x.src === r.value; })[0]; if (p) $('#pk-h').value = Math.round(+this.value * p.h / p.w); });
  $('#pk-file').addEventListener('change', function () { var f = this.files[0]; if (!f) return; var src = 'images/' + f.name.replace(/[^\w.-]/g, '_'); DISK[src] = URL.createObjectURL(f); scrim.dataset.disk = src; var im = new Image(); im.onload = function () { scrim.dataset.w = im.naturalWidth || 480; scrim.dataset.h = im.naturalHeight || 320; $('#pk-w').value = scrim.dataset.w; $('#pk-h').value = scrim.dataset.h; }; im.src = DISK[src]; say('Picture from disk: ' + f.name + '. It is added to the package as ' + src + '.'); });
  sync();
}

/* ================= insert ================= */
var galleryEl = null, lastCaret = null;
function openGallery(anchor) {
  closeGallery(false);
  var r = anchor.getBoundingClientRect(), wr = win.getBoundingClientRect();
  galleryEl = document.createElement('div'); galleryEl.className = 'gallery'; galleryEl.setAttribute('role', 'menu'); galleryEl.setAttribute('aria-label', 'Insert question');
  galleryEl.style.left = (r.left - wr.left) + 'px'; galleryEl.style.top = (r.bottom - wr.top + 2) + 'px';
  var groups = [['On a picture', ['hotspot', 'point', 'gorder', 'gassoc', 'ggap', 'pos']]];
  galleryEl.innerHTML = groups.map(function (g) { return '<div role="group" aria-label="' + g[0] + '" style="display:contents"><div class="gh" aria-hidden="true">' + g[0] + '</div>' + g[1].map(function (t) { return '<div role="menuitem" tabindex="-1" data-type="' + t + '">' + svg(TYPES[t].icon) + '<span>' + TYPES[t].name + '</span><small>' + TYPES[t].sub + '</small></div>'; }).join('') + '</div>'; }).join('') +
    '<div role="group" aria-label="Other" style="display:contents"><div class="gh" aria-hidden="true">Choose, order, match, write (step 3a)</div><div role="menuitem" tabindex="-1" aria-disabled="true" data-why="Designed in step 3a; not in this prototype">' + svg('i-choice') + '<span>Multiple choice and 8 more…</span><small>step 3a</small></div></div>';
  win.appendChild(galleryEl);
  var items = $$('[role=menuitem]', galleryEl); items[0].focus();
  var pick = function (it) { if (it.getAttribute('aria-disabled') === 'true') { say(it.dataset.why + '.'); return; } closeGallery(false); insert(it.dataset.type); };
  galleryEl.addEventListener('keydown', function (e) { var i = items.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); items[(i + 1) % items.length].focus(); } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); } else if (e.key === 'Enter') { e.preventDefault(); pick(document.activeElement); } else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closeGallery(true); } });
  galleryEl.addEventListener('click', function (e) { var it = e.target.closest('[role=menuitem]'); if (it) pick(it); });
}
function closeGallery(back) { if (galleryEl) { galleryEl.remove(); galleryEl = null; if (back) $('#insq').focus(); } }
document.addEventListener('selectionchange', function () { var s = getSelection(); if (s.rangeCount && page.contains(s.anchorNode)) lastCaret = s.getRangeAt(0).cloneRange(); });
function curBlockIndex() { var n = lastCaret && lastCaret.startContainer; n = n && (n.nodeType === 1 ? n : n.parentElement); var b = n && n.closest('[data-b]'); return b ? M.blocks.findIndex(function (x) { return x.id === b.dataset.b; }) : M.blocks.length - 1; }
/* a picture question never exists without its picture: the dialog comes first, Cancel inserts nothing */
function insert(type) {
  var bi = curBlockIndex(), backEl = (M.blocks[bi] && page.querySelector('[data-b="' + M.blocks[bi].id + '"]')) || $('#insq');
  pickPicture({ title: type === 'pos' ? 'Step 1 of 2: the picture objects are placed on' : 'Choose the picture students answer on', back: backEl, def: 'images/plant.svg' }, function (pic) {
    var finish = function (o) {
      var b = M.blocks[bi];
      if (b && b.k === 'p' && !b.html.replace(/<[^>]+>/g, '').trim()) M.blocks.splice(bi, 1, { k: 'obj', id: o.id }); else M.blocks.splice(bi + 1, 0, { k: 'obj', id: o.id });
      var oi = M.blocks.findIndex(function (x) { return x.id === o.id; }); if (!M.blocks[oi + 1] || M.blocks[oi + 1].k === 'obj') M.blocks.splice(oi + 1, 0, { k: 'p', id: uid('b'), html: '' });
      S.sel = o.id; S.area = areaList(o)[0] ? areaList(o)[0].id : null; render(); focusAt(o, type === 'pos' ? 'pic' : 'prompt');
      say(TYPES[type].name + ' inserted. ' + (type === 'point' ? 'Type the prompt, then add the area where students should click.' : type === 'pos' ? 'Drag the object’s correct place on the picture, or Tab to the picture and use the arrows.' : 'It starts with one area in the middle of the picture. Type the prompt, then Tab to the picture to move it, or add more areas.'));
    };
    if (type !== 'pos') { finish(create(type, pic)); return; }
    setTimeout(function () {
      pickPicture({ title: 'Step 2 of 2: the object students place', small: true, def: 'images/pot.svg', help: 'What the object is, for students who cannot see it. Required.', back: backEl }, function (op) { var o = create('pos', pic); mkItem(o, op); finish(o); });
    }, 0);
  });
}

/* ================= problems (ALT-01, AUTH-01, AUTH-09, AUTH-10, HOT-01 prevented) ================= */
function problems() {
  var p = [];
  Object.keys(M.objs).forEach(function (k) {
    var o = M.objs[k]; if (!M.blocks.some(function (b) { return b.id === k; })) return;
    var n = TYPES[o.type].name + (o.rid ? ' (' + o.rid + ')' : '');
    if (!o.img.alt.trim()) p.push({ s: 'e', obj: k, rule: 'ALT-01', short: 'Picture not described', m: n + ': the picture has no description.', why: 'Export is blocked until you describe it.' });
    if (o.type === 'ggap') o.choices.forEach(function (c) { if (c.kind === 'img' && !c.img.alt.trim()) p.push({ s: 'e', obj: k, rule: 'ALT-01', short: 'Picture not described', m: n + ': a picture to drag has no description.', why: 'Export is blocked until you describe it.' }); });
    if (o.type === 'pos') o.items.forEach(function (it, i) { if (!it.img.alt.trim()) p.push({ s: 'e', obj: k, rule: 'ALT-01', short: 'Object not described', m: n + ': object ' + (i + 1) + ' has no description.', why: 'Export is blocked until you describe it.' }); });
    if (o.type !== 'pos' && !keyCount(o)) p.push({ s: 'w', obj: k, rule: 'AUTH-01', short: 'No correct answer', m: n + ' has no correct answer.', why: 'Students can never score this point.' });
    if (o.areas) { var un = o.areas.filter(function (a) { return !a.label.trim(); }).length; if (un) p.push({ s: 'w', obj: k, rule: 'AUTH-09', short: 'Area without a name', m: n + ': ' + un + ' area' + (un > 1 ? 's have' : ' has') + ' no name.', why: 'Screen readers announce an unnamed area.' }); }
    if (revealsOrder(o)) p.push({ s: 'w', obj: k, rule: 'AUTH-10', short: 'Order given away', m: n + ': the reading order of the areas is the correct order.', why: 'Keyboard and screen-reader students meet the areas in the correct order.' });
    var a11 = auth11(o); if (a11) p.push({ s: 'e', obj: k, rule: 'AUTH-11', short: 'Answer not possible', m: n + ': ' + a11 + '.', why: 'Students cannot give this answer, so nobody can get it right. Export is blocked.' });
    if (o.areas && o.areas.some(function (a) { return a.shape === 'ellipse'; })) p.push({ s: 'w', obj: k, rule: 'COORDS-01', short: 'Old shape', m: n + ' has an ellipse.', why: 'Ellipse is deprecated; change it into a circle or polygon.' });
  });
  return p.filter(function (x) { return x.s === 'e'; }).concat(p.filter(function (x) { return x.s !== 'e'; }));
}
/* AUTH-11 (ADR 0026 §2): the key must be an answer students can give */
function auth11(o) {
  if (o.type === 'hotspot') { var n = o.correct.length; if (!n) return null; if (o.max !== 0 && n > o.max) return n + ' correct areas, but students pick at most ' + o.max; if (o.min && n < o.min) return n + ' correct area' + (n > 1 ? 's' : '') + ', but students must pick at least ' + o.min; }
  if (o.type === 'gassoc' || o.type === 'ggap') {
    var m = o.pairs.length, bad = null; if (!m) return null;
    if (o.max !== 0 && m > o.max) return 'the correct answer has ' + m + (o.type === 'ggap' ? ' placements' : ' pairs') + ', but students may make ' + o.max;
    if (o.min && m < o.min) return 'the correct answer has ' + m + ', but students must make at least ' + o.min;
    o.areas.concat(o.type === 'ggap' ? o.choices : []).forEach(function (it) { if (bad || !it.matchMax) return; var c = o.pairs.filter(function (p) { return p.split(' ').indexOf(it.id) >= 0; }).length; if (c > it.matchMax) bad = (it.kind ? choiceShort(o, it) : shortName(o, it)) + ' is used ' + c + ' times in the correct answer, but can be used ' + it.matchMax + ' time' + (it.matchMax > 1 ? 's' : ''); });
    return bad;
  }
  return null;
}
function renderProblems() {
  var p = problems(), e = p.filter(function (x) { return x.s === 'e'; }).length, w = p.length - e;
  $('#sb-probs').innerHTML = p.length ? (e ? '<span class="sev-e">' + svg('i-error') + '</span> ' + e + ' error' + (e > 1 ? 's' : '') + ' ' : '') + (w ? '<span class="sev-w">' + svg('i-warn') + '</span> ' + w + ' warning' + (w > 1 ? 's' : '') : '') : '<span class="sev-ok">' + svg('i-ok') + '</span> No problems';
  $('#problems').innerHTML = p.length ? p.map(function (x) { return '<li tabindex="-1"><span class="sev ' + (x.s === 'e' ? 'sev-e">' + svg('i-error') + 'Error' : 'sev-w">' + svg('i-warn') + 'Warning') + '</span><span><b>' + esc(x.m) + '</b> ' + esc(x.why) + '</span><span class="muted">' + x.rule + '</span></li>'; }).join('') : '<li><span class="sev sev-ok">' + svg('i-ok') + 'OK</span><span>No problems.</span><span></span></li>';
}

/* ================= geometry edits ================= */
function moveArea(o, a, dx, dy) {
  var W = o.img.w, H = o.img.h, b = bbox(a, o); if (a.shape === 'default') return;
  dx = clamp(dx, -b[0], W - b[2]); dy = clamp(dy, -b[1], H - b[3]);
  if (a.shape === 'rect') a.c = [a.c[0] + dx, a.c[1] + dy, a.c[2] + dx, a.c[3] + dy];
  else if (a.shape === 'circle' || a.shape === 'ellipse') { a.c[0] += dx; a.c[1] += dy; }
  else a.c = a.c.map(function (v, i) { return v + (i % 2 ? dy : dx); });
}
function resizeArea(o, a, dx, dy) {
  var W = o.img.w, H = o.img.h;
  if (a.shape === 'rect') { a.c[2] = clamp(a.c[2] + dx, a.c[0] + 4, W); a.c[3] = clamp(a.c[3] + dy, a.c[1] + 4, H); return true; }
  if (a.shape === 'circle') { a.c[2] = clamp(a.c[2] + (dx || dy), 4, Math.max(4, Math.min(a.c[0], a.c[1], W - a.c[0], H - a.c[1]))); return true; }
  return false;
}
function afterGeo(o, a) { if (o.readingAuto && o.areas && o.areas.indexOf(a) >= 0) { var before = o.areas.map(function (x) { return x.id; }).join(); sortReading(o); if (before !== o.areas.map(function (x) { return x.id; }).join()) return true; } return false; }
function addArea(o, shape) {
  if (shape === 'poly') { startDraw(o); return; }
  if (shape === 'default' && (o.type === 'ggap' || o.areas.some(function (a) { return a.shape === 'default'; }))) { var why = o.type === 'ggap' ? 'Not in this question: a picture cannot be dropped on the whole picture (HOT-01).' : 'There is already a whole-picture area.'; say(why); status(why); return; }
  var a = mkArea(o, shape);
  if (o.type === 'point') { a.c = shape === 'rect' ? a.c : a.c; o.targets.push(a); }
  else { o.areas.push(a); if (o.type === 'gorder') o.key.push(a.id); sortReading(o); followMax(o); }
  S.sel = o.id; S.area = a.id; S.pmode = false;
  rerender(o, 'pic');
  say(SHAPES[shape] + ' added' + (o.type === 'point' ? ' as correct area ' + o.targets.length : ' as ' + areaName(o, a)) + ', ' + geoSpoken(a) + '. Arrows move it, Alt+arrows change its size, Enter goes to its name.');
  checkPaths();
}
function startDraw(o) {
  S.sel = o.id; S.area = null; S.pmode = false;
  S.draw = { oid: o.id, pts: [], x: Math.round(o.img.w / 2), y: Math.round(o.img.h / 2), keys: true };
  rerender(o, 'pic');
  say('Drawing a polygon. The cross is in the middle of the picture. Arrows move the cross, Shift+arrows by 10. Space sets a point, Backspace removes the last, Enter closes the shape, Esc cancels. With the mouse: click the points, double-click to close.');
}
function closeDraw(o, viaKeys) {
  var d = S.draw; if (!d) return;
  if (d.pts.length < 6) { say('A polygon needs at least 3 points; it has ' + d.pts.length / 2 + '.'); return; }
  var a = { id: uid('A'), shape: 'poly', c: d.pts.slice(), label: '', matchMax: 1, matchMin: 0, group: '' };
  S.draw = null;
  if (o.type === 'point') o.targets.push(a); else { o.areas.push(a); if (o.type === 'gorder') o.key.push(a.id); sortReading(o); followMax(o); }
  S.area = a.id; rerender(o, 'pic');
  say('Polygon closed with ' + a.c.length / 2 + ' points' + (o.type === 'point' ? '.' : ' as ' + areaName(o, a) + '. Enter goes to its name; P edits its points.'));
  if (d.keys && viaKeys) done('p6');
  checkPaths();
}
function deleteArea(o, a) {
  var list = areaList(o);
  if (o.type !== 'point' && o.type !== 'pos' && o.areas.length === 1) { say('This question needs at least one area. Add another area first.'); status('The last area cannot be removed.'); return; }
  if (o.type === 'pos') { say('Every object needs a correct place. Remove the object instead.'); return; }
  snapshot(o.id);
  var i = list.indexOf(a), nm = o.type === 'point' ? 'Correct area ' + (i + 1) : cap(areaName(o, a));
  list.splice(i, 1);
  if (o.correct) o.correct = o.correct.filter(function (x) { return x !== a.id; });
  if (o.key) o.key = o.key.filter(function (x) { return x !== a.id; });
  if (o.pairs) o.pairs = o.pairs.filter(function (p) { return p.split(' ').indexOf(a.id) < 0; });
  followMax(o); S.area = list[Math.max(0, i - 1)] ? list[Math.max(0, i - 1)].id : null; S.pmode = false;
  rerender(o, 'pic'); say(nm + ' removed. Ctrl+Z brings it back.');
}
function markCorrect(o, id, force) {
  var a = findArea(o, id), i = o.correct.indexOf(id);
  if (i >= 0) { o.correct.splice(i, 1); say(cap(areaName(o, a)) + ' is no longer correct. ' + o.correct.length + ' correct.'); return true; }
  if (!force && o.max !== 0 && o.correct.length >= o.max) {
    if (o.maxFixed) { say('Not marked: students pick at most ' + o.max + ', which you set. Unmark another area first, or raise "at most" in Properties.'); return false; }
    o.offer = id; say((o.correct.length + 1) + ' correct areas need students to pick ' + (o.max === 1 ? 'more than one' : 'up to ' + (o.correct.length + 1)) + '. Let students pick up to ' + (o.correct.length + 1) + ', or ' + (o.max === 1 ? 'replace the correct area.' : 'keep ' + o.correct.length + '.')); return 'offer';
  }
  o.correct.push(id); say(cap(areaName(o, a)) + ' is correct. ' + o.correct.length + ' correct.'); return true;
}
/* scale areas when the picture size changes ("Areas move and scale with the picture") */
function scaleAreas(o, fx, fy) {
  areaList(o).forEach(function (a) {
    if (a.shape === 'rect' || a.shape === 'poly') a.c = a.c.map(function (v, i) { return Math.round(v * (i % 2 ? fy : fx)); });
    if (a.shape === 'circle') a.c = [Math.round(a.c[0] * fx), Math.round(a.c[1] * fy), Math.round(a.c[2] * Math.min(fx, fy))];
  });
}

/* ================= pointer: draw, move, resize ================= */
var drag = null;
function toImg(o, ev) { var p = $('.pic', objEl(o.id)), r = p.getBoundingClientRect(); return [Math.round(clamp((ev.clientX - r.left) * o.img.w / r.width, 0, o.img.w)), Math.round(clamp((ev.clientY - r.top) * o.img.h / r.height, 0, o.img.h))]; }
page.addEventListener('pointerdown', function (e) {
  var p = e.target.closest('.pic'); if (!p) return; var o = objOf(p); if (!o) return;
  if (S.tries[o.id]) return; // try mode has its own handlers
  e.preventDefault(); p.focus();
  var xy = toImg(o, e);
  if (S.draw && S.draw.oid === o.id) {
    var d = S.draw, now = Date.now(); d.keys = false;
    // the overlay is redrawn on every click, so the browser sends no dblclick: recognise it here
    if (d.lastT && now - d.lastT < 450 && Math.hypot(xy[0] - d.lastXY[0], xy[1] - d.lastXY[1]) < 6) { d.lastT = 0; closeDraw(o, false); return; }
    d.lastT = now; d.lastXY = xy;
    if (d.pts.length >= 6 && Math.hypot(xy[0] - d.pts[0], xy[1] - d.pts[1]) < 8) { closeDraw(o, false); return; }
    d.pts.push(xy[0], xy[1]); d.x = xy[0]; d.y = xy[1]; redrawPic(o); say('Point ' + d.pts.length / 2 + ' at ' + xy[0] + ', ' + xy[1] + '.'); return;
  }
  var h = e.target.closest('.hdl'), ar = e.target.closest('[data-area]');
  if (h && S.area) { drag = { o: o, a: findArea(o, S.area), h: h.dataset.h, xy: xy }; return; }
  if (ar) { S.sel = o.id; S.area = ar.dataset.area; S.pmode = false; drag = { o: o, a: findArea(o, S.area), h: null, xy: xy, moved: false }; redrawPic(o); renderProps(); return; }
  S.sel = o.id; S.area = null; redrawPic(o); renderProps();
});
document.addEventListener('pointermove', function (e) {
  if (!drag) return; var o = drag.o, a = drag.a, xy = toImg(o, e), dx = xy[0] - drag.xy[0], dy = xy[1] - drag.xy[1]; if (!dx && !dy) return;
  if (drag.h === null) moveArea(o, a, dx, dy);
  else if (a.shape === 'rect') { var k = +drag.h; if (k === 0 || k === 3) a.c[0] = clamp(xy[0], 0, a.c[2] - 4); else a.c[2] = clamp(xy[0], a.c[0] + 4, o.img.w); if (k < 2) a.c[1] = clamp(xy[1], 0, a.c[3] - 4); else a.c[3] = clamp(xy[1], a.c[1] + 4, o.img.h); }
  else if (a.shape === 'circle') a.c[2] = Math.max(4, Math.round(Math.hypot(xy[0] - a.c[0], xy[1] - a.c[1])));
  else if (a.shape === 'poly') { var j = +drag.h; a.c[j * 2] = xy[0]; a.c[j * 2 + 1] = xy[1]; }
  drag.xy = xy; drag.moved = true; redrawPic(o);
});
document.addEventListener('pointerup', function () { if (!drag) return; var o = drag.o, a = drag.a, moved = drag.moved || drag.h !== null; drag = null; if (moved) { var re = afterGeo(o, a); if (re) rerender(o, 'pic'); else { redrawPic(o); renderProps(true); } say(cap(o.type === 'point' ? 'correct area' : areaName(o, a)) + ': ' + geoSpoken(a) + '.'); } });

/* ================= keyboard ================= */
page.addEventListener('keydown', function (e) {
  var k = e.key, t = e.target, o = objOf(t), mod = e.ctrlKey || e.metaKey;
  if (e.ctrlKey && e.shiftKey && k === 'F2') { var oo = o || M.objs[S.sel]; if (oo) { e.preventDefault(); if (S.tries[oo.id]) endTry(oo); else startTry(oo); } return; }
  if (o && S.tries[o.id]) { tryKeys(o, e); return; }
  if (t.classList.contains('pic') && o) { picKeys(o, e); return; }
  if (o && t.classList.contains('obj')) {
    if (k === 'Enter') { e.preventDefault(); S.sel = o.id; focusAt(o, o.type === 'pos' ? 'pic' : 'prompt'); return; }
    if (e.altKey && e.shiftKey && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); moveBlock(o.id, k === 'ArrowUp' ? -1 : 1); return; }
    if ((e.shiftKey && k === 'F10') || k === 'ContextMenu') { e.preventDefault(); objMenu(o, t); return; }
    if (k === 'Delete') { e.preventDefault(); deleteObj(o); return; }
    return;
  }
  var inField = t.isContentEditable && t !== page;
  if (inField && !o && k === 'Enter' && t.dataset.b) { e.preventDefault(); splitPara(t); return; }
  if (o && k === 'Escape' && !(t.classList.contains('obj'))) { e.preventDefault(); selectObj(o); return; }
  if (inField && o && t.dataset.f === 'prompt' && k === 'Enter') { e.preventDefault(); var pc = $('.pic', objEl(o.id)); if (pc) pc.focus(); return; }
  if (inField && o && t.dataset.f === 'label') {
    var a = findArea(o, t.dataset.area), i = o.areas.indexOf(a);
    if (k === 'Enter' && !mod && !e.altKey) { e.preventDefault(); var nx = o.areas[i + 1]; if (nx) focusAt(o, 'label:' + nx.id); else { $('.pic', objEl(o.id)).focus(); say('Last area. Back on the picture; add an area with the buttons above it.'); } return; }
    if (k === 'Enter' && mod && o.type === 'hotspot') { e.preventDefault(); var r1 = markCorrect(o, a.id); rerender(o, r1 === 'offer' ? 'sel:.offer .btn.primary' : 'label:' + a.id); return; }
    if (e.altKey && e.shiftKey && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); var j = i + (k === 'ArrowUp' ? -1 : 1); if (j < 0 || j >= o.areas.length || o.areas[j].shape === 'default' || a.shape === 'default') { say(j < 0 ? 'Already first.' : 'Already last' + (a.shape === 'default' || (o.areas[j] && o.areas[j].shape === 'default') ? ': a whole-picture area is always last (HOT-01).' : '.')); return; } o.areas[i] = o.areas[j]; o.areas[j] = a; o.readingAuto = false; rerender(o, 'label:' + a.id); say(cap(areaName(o, a)) + ' moved to position ' + (j + 1) + ' of ' + o.areas.length + ' in the reading order. Reading order is now as listed.'); return; }
    if ((e.shiftKey && k === 'F10') || k === 'ContextMenu') { e.preventDefault(); areaMenu(o, a, t); return; }
  }
  if (t.classList && t.classList.contains('pc')) {
    if (/^Arrow/.test(k)) { e.preventDefault(); gridMove(t, k); return; }
    if (k === 'Enter') { e.preventDefault(); t.checked = !t.checked; togglePair(o, t.dataset.p); return; }
    return;
  }
  if (t.getAttribute && t.getAttribute('role') === 'option' && t.closest('.korder')) {
    var lis = $$('li', t.parentElement), ii = lis.indexOf(t);
    if (e.altKey && e.shiftKey && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); var jj = ii + (k === 'ArrowUp' ? -1 : 1); if (jj < 0 || jj >= o.key.length) { say(jj < 0 ? 'Already first.' : 'Already last.'); return; } var x = o.key[ii]; o.key[ii] = o.key[jj]; o.key[jj] = x; o.kcur = jj; rerender(o, 'sel:.korder li[data-k="' + x + '"]'); say(cap(shortName(o, findArea(o, x))) + ' is now number ' + (jj + 1) + ' of ' + o.key.length + ' in the correct order.' + (revealsOrder(o) ? ' Warning: the reading order now gives the answer away.' : '')); return; }
    if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); var nn = clamp(ii + (k === 'ArrowUp' ? -1 : 1), 0, lis.length - 1); lis.forEach(function (l, z) { l.tabIndex = z === nn ? 0 : -1; l.setAttribute('aria-selected', String(z === nn)); }); o.kcur = nn; lis[nn].focus(); return; }
  }
});
function selectObj(o) { S.sel = o.id; S.pmode = false; renderProps(); var el = objEl(o.id); if (el) el.focus(); say(TYPES[o.type].name + ' selected. ' + plainSummary(o) + '. Enter to edit, Shift+F10 for actions, Ctrl+Shift+F2 to try it.'); }
function picKeys(o, e) {
  var k = e.key, step = e.shiftKey ? 10 : 1, mod = e.ctrlKey || e.metaKey, arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  S.sel = o.id;
  if (S.draw && S.draw.oid === o.id) {
    var d = S.draw;
    if (arrows[k]) { e.preventDefault(); d.x = clamp(d.x + arrows[k][0] * step, 0, o.img.w); d.y = clamp(d.y + arrows[k][1] * step, 0, o.img.h); redrawPic(o); say('Cross at ' + d.x + ', ' + d.y + '.'); return; }
    if (k === ' ') { e.preventDefault(); d.pts.push(d.x, d.y); redrawPic(o); say('Point ' + d.pts.length / 2 + ' set at ' + d.x + ', ' + d.y + '.' + (d.pts.length >= 6 ? ' Enter closes the shape.' : '')); return; }
    if (k === 'Backspace') { e.preventDefault(); if (d.pts.length) { d.pts.splice(-2, 2); redrawPic(o); say('Last point removed. ' + d.pts.length / 2 + ' points.'); } return; }
    if (k === 'Enter') { e.preventDefault(); closeDraw(o, true); return; }
    if (k === 'Escape') { e.preventDefault(); S.draw = null; rerender(o, 'pic'); say('Polygon cancelled.'); return; }
    return;
  }
  var list = areaList(o), a = S.area && findArea(o, S.area);
  if (k === '[' || k === ']') {
    e.preventDefault();
    if (S.pmode && a && a.shape === 'poly') { var np = a.c.length / 2; S.pt = (S.pt + (k === ']' ? 1 : -1) + np) % np; redrawPic(o); say('Point ' + (S.pt + 1) + ' of ' + np + ' at ' + a.c[S.pt * 2] + ', ' + a.c[S.pt * 2 + 1] + '.'); return; }
    if (!list.length) { say('No areas yet.'); return; }
    var i = a ? list.indexOf(a) : -1, n = (i + (k === ']' ? 1 : -1) + list.length) % list.length; if (i < 0 && k === ']') n = 0;
    S.area = list[n].id; S.pmode = false; redrawPic(o); renderProps(true);
    var b = list[n]; say((o.type === 'point' ? 'Correct area ' + (n + 1) : o.type === 'pos' ? 'Correct place of object ' + (n + 1) + ' ' + q(o.items[n].img.alt) : cap(areaName(o, b))) + ' of ' + list.length + ', ' + geoSpoken(b) + (o.type === 'hotspot' && o.correct.indexOf(b.id) >= 0 ? ', correct' : '') + '.'); return;
  }
  if (!a) { if (arrows[k] || k === 'Delete' || k === 'Enter') { e.preventDefault(); say('No area selected. Press ] to choose the first area.'); } else if (k === 'Escape') { e.preventDefault(); selectObj(o); } return; }
  if (S.pmode && a.shape === 'poly') {
    if (arrows[k]) { e.preventDefault(); a.c[S.pt * 2] = clamp(a.c[S.pt * 2] + arrows[k][0] * step, 0, o.img.w); a.c[S.pt * 2 + 1] = clamp(a.c[S.pt * 2 + 1] + arrows[k][1] * step, 0, o.img.h); redrawPic(o); say('Point ' + (S.pt + 1) + ' at ' + a.c[S.pt * 2] + ', ' + a.c[S.pt * 2 + 1] + '.'); return; }
    if (k === 'Insert' || k === '+') { e.preventDefault(); var np2 = a.c.length / 2, nx = (S.pt + 1) % np2, mx = Math.round((a.c[S.pt * 2] + a.c[nx * 2]) / 2), my = Math.round((a.c[S.pt * 2 + 1] + a.c[nx * 2 + 1]) / 2); a.c.splice(S.pt * 2 + 2, 0, mx, my); S.pt++; redrawPic(o); say('Point added after point ' + S.pt + ', at ' + mx + ', ' + my + '. ' + a.c.length / 2 + ' points.'); return; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); if (a.c.length <= 6) { say('A polygon needs at least 3 points.'); return; } a.c.splice(S.pt * 2, 2); S.pt = S.pt % (a.c.length / 2); redrawPic(o); say('Point removed. ' + a.c.length / 2 + ' points.'); return; }
    if (k === 'Escape' || k === 'p' || k === 'P' || k === 'Enter') { e.preventDefault(); S.pmode = false; redrawPic(o); renderProps(true); say('Done editing points. ' + cap(areaName(o, a)) + ', ' + geoSpoken(a) + '.'); return; }
  }
  if (arrows[k] && e.altKey) { e.preventDefault(); if (!resizeArea(o, a, arrows[k][0] * step, arrows[k][1] * step)) { say(a.shape === 'poly' ? 'Press P to change the points of a polygon.' : 'This area always covers the whole picture.'); return; } redrawPic(o); say('Size: ' + geoSpoken(a) + '.'); return; }
  if (arrows[k]) { e.preventDefault(); moveArea(o, a, arrows[k][0] * step, arrows[k][1] * step); if (afterGeo(o, a)) { rerender(o, 'pic'); } else redrawPic(o); say('Moved: ' + geoSpoken(a) + '.'); return; }
  if ((k === 'p' || k === 'P') && a.shape === 'poly') { e.preventDefault(); S.pmode = true; S.pt = 0; redrawPic(o); say('Editing points of ' + areaName(o, a) + '. Point 1 of ' + a.c.length / 2 + ' at ' + a.c[0] + ', ' + a.c[1] + '. [ and ] choose a point, arrows move it, Insert adds one, Delete removes one, Esc stops.'); return; }
  if (k === 'Enter' && mod && o.type === 'hotspot') { e.preventDefault(); var r2 = markCorrect(o, a.id); rerender(o, r2 === 'offer' ? 'sel:.offer .btn.primary' : 'pic'); return; }
  if (k === 'Enter') { e.preventDefault(); if (o.type === 'pos') { var it = o.items.filter(function (x) { return x.target.id === a.id; })[0]; focusAt(o, 'sel:[data-item="' + it.id + '"]'); } else if (o.type === 'point') renderProps(true); else focusAt(o, 'label:' + a.id); return; }
  if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); deleteArea(o, a); return; }
  if (k === 'Escape') { e.preventDefault(); selectObj(o); return; }
  if ((e.shiftKey && k === 'F10') || k === 'ContextMenu') { e.preventDefault(); areaMenu(o, a, e.target); return; }
}
function gridMove(cb, k) {
  var tbl = cb.closest('table'), rows = $$('tbody tr', tbl), td = cb.closest('td'), tr = td.parentElement, ri = rows.indexOf(tr), ci = $$('td', tr).indexOf(td);
  var dr = k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0, dc = k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0;
  for (var r = ri + dr, c = ci + dc; r >= 0 && r < rows.length; r += dr, c += dc) { var cell = $$('td', rows[r])[c]; if (!cell) break; var n = $('input.pc', cell); if (n) { $$('input.pc', tbl).forEach(function (x) { x.tabIndex = -1; }); n.tabIndex = 0; n.focus(); objOf(n).gridKey = n.dataset.p; return; } if (!dr && !dc) break; }
  say(dr ? (dr < 0 ? 'First row.' : 'Last row.') : (dc < 0 ? 'First column.' : 'Last column.'));
}
function togglePair(o, p) {
  var i = o.pairs.indexOf(p); if (i >= 0) o.pairs.splice(i, 1); else o.pairs.push(p);
  var raised = '';
  if (i < 0) p.split(' ').forEach(function (id, side) {
    var it = o.type === 'ggap' && side === 0 ? o.choices.filter(function (c) { return c.id === id; })[0] : findArea(o, id); if (!it) return;
    var cnt = o.pairs.filter(function (x) { return x.split(' ')[side === 0 || o.type === 'gassoc' ? (x.split(' ')[0] === id ? 0 : 1) : 1] === id; }).length;
    if (o.type === 'gassoc') cnt = o.pairs.filter(function (x) { return x.split(' ').indexOf(id) >= 0; }).length;
    if (it.matchMax && it.matchMax < cnt) { it.matchMax = cnt; raised = ' ' + (it.kind ? choiceShort(o, it) : shortName(o, it)) + ' can now be used ' + cnt + ' times.'; }
  });
  if (raised && o.maxAuto) { o.maxAuto = false; if (o.max !== 0 && o.pairs.length > o.max) { o.max = o.pairs.length; raised += ' Students may now make up to ' + o.max + '.'; } }
  o.gridKey = p; rerender(o, 'sel:input.pc[data-p="' + p + '"]');
  say((i >= 0 ? 'Removed: ' : 'Correct: ') + pairLabel(o, p) + '. ' + o.pairs.length + (o.type === 'ggap' ? ' correct placement' : ' pair') + (o.pairs.length === 1 ? '' : 's') + '.' + raised);
}
function moveBlock(id, dir) { var i = M.blocks.findIndex(function (b) { return b.id === id; }), j = i + dir; if (j < 0 || j >= M.blocks.length) { say(dir < 0 ? 'Already at the top.' : 'Already at the bottom.'); return; } var x = M.blocks[i]; M.blocks[i] = M.blocks[j]; M.blocks[j] = x; render(); objEl(id).focus(); say('Moved ' + (dir < 0 ? 'up' : 'down') + '.'); }
function splitPara(host) {
  var sel = getSelection(); if (!sel.rangeCount) return; var r = sel.getRangeAt(0); r.deleteContents();
  var tail = document.createRange(); tail.setStart(r.endContainer, r.endOffset); tail.setEnd(host, host.childNodes.length);
  var tmp = document.createElement('div'); tmp.appendChild(tail.extractContents());
  var bi = M.blocks.findIndex(function (b) { return b.id === host.dataset.b; }); M.blocks[bi].html = host.innerHTML.replace(/<br>$/, '');
  var nb = { k: 'p', id: uid('b'), html: tmp.innerHTML.replace(/<br>$/, '') }; M.blocks.splice(bi + 1, 0, nb); render();
  var el = page.querySelector('[data-b="' + nb.id + '"]'); el.focus(); var c = document.createRange(); c.setStart(el, 0); c.collapse(true); sel.removeAllRanges(); sel.addRange(c);
}
function deleteObj(o) {
  snapshot(null); var i = M.blocks.findIndex(function (b) { return b.id === o.id; });
  M.blocks.splice(i, 1); delete M.objs[o.id]; S.sel = null; S.area = null; render();
  var nb = M.blocks[Math.min(i, M.blocks.length - 1)]; page.querySelector('[data-b="' + nb.id + '"]').focus();
  say(TYPES[o.type].name + ' deleted with its answer variable' + (o.type === 'pos' ? 's' : ' ' + o.rid) + '. Ctrl+Z restores it.');
}

/* ================= field edits ================= */
page.addEventListener('input', function (e) {
  var f = e.target, o = objOf(f);
  if (!o) { var b = M.blocks.filter(function (x) { return x.id === f.dataset.b; })[0]; if (b) b.html = f.innerHTML; return; }
  var k = f.dataset.f;
  if (k === 'prompt') o.prompt = f.textContent;
  if (k === 'label') findArea(o, f.dataset.area).label = f.textContent;
  if (k === 'itemalt') o.items.filter(function (x) { return x.id === f.dataset.item; })[0].img.alt = f.textContent;
  if (k === 'choicealt') o.choices.filter(function (x) { return x.id === f.dataset.choice; })[0].img.alt = f.textContent;
  if (k === 'choicetext') o.choices.filter(function (x) { return x.id === f.dataset.choice; })[0].text = f.textContent;
  clearTimeout(rt); rt = setTimeout(function () { refreshFoot(o); renderProblems(); renderProps(true); checkPaths(); }, 200);
});
var rt;
function refreshFoot(o) {
  var el = objEl(o.id); if (!el) return; var s = $('.ofoot .sum', el); if (s) s.innerHTML = summary(o);
  var fl = $('.flag', el); if (fl) fl.remove(); el.insertAdjacentHTML('beforeend', flagHtml(o)); el.setAttribute('aria-label', TYPES[o.type].name + ', ' + plainSummary(o));
  // names in grids and order lists follow the typed names without stealing focus
  $$('.korder li', el).forEach(function (li) { var a = findArea(o, li.dataset.k); if (a) $('span', li).textContent = shortName(o, a); });
  $$('input.pc', el).forEach(function (c) { c.setAttribute('aria-label', pairLabel(o, c.dataset.p)); });
}
page.addEventListener('focusin', function (e) {
  var t = e.target, o = objOf(t); if (!o) { if (S.sel) { S.sel = null; S.area = null; renderProps(); } return; }
  if (S.tries[o.id]) return;
  var aid = t.dataset.area || (t.dataset.item && o.items.filter(function (x) { return x.id === t.dataset.item; })[0].target.id);
  var changed = S.sel !== o.id || (aid && S.area !== aid);
  S.sel = o.id; if (aid) S.area = aid;
  $$('.obj', page).forEach(function (x) { x.classList.toggle('is-sel', x.dataset.obj === o.id); });
  if (changed) { redrawPic(o); renderProps(true); renderCtx(); }
});
page.addEventListener('click', function (e) {
  var a = e.target.closest('[data-a]'), t = e.target.closest('[data-t]'), o = objOf(e.target);
  var btn = e.target.closest('button'); if (btn && page.contains(btn) && document.activeElement !== btn) btn.focus(); // R8
  if (t && o) { tryAction(o, t.dataset.t, t); return; }
  if (!a || !o || S.tries[o.id]) return;
  action(o, a.dataset.a, a);
});
page.addEventListener('change', function (e) { var o = objOf(e.target); if (!o || S.tries[o.id]) return; if (e.target.classList.contains('pc')) togglePair(o, e.target.dataset.p); });
function action(o, a, btn) {
  if (btn.getAttribute('aria-disabled') === 'true') { say((btn.title || 'Not available') + '.'); return; }
  if (a === 'add') { addArea(o, btn.dataset.shape); return; }
  if (a === 'correct') { var r0 = markCorrect(o, btn.dataset.area); rerender(o, r0 === 'offer' ? 'sel:.offer .btn.primary' : 'sel:[data-a=correct][data-area="' + btn.dataset.area + '"]'); return; }
  if (a === 'several') { var id1 = o.offer; o.offer = null; o.max = o.correct.length + 1; o.correct.push(id1); rerender(o, 'pic'); S.area = id1; say('Students can now pick up to ' + o.max + '. ' + cap(areaName(o, findArea(o, id1))) + ' is also correct. ' + o.correct.length + ' correct.'); return; }
  if (a === 'replace') { var id2 = o.offer; o.offer = null; if (o.max === 1) { o.correct = [id2]; say('Correct area replaced: ' + areaName(o, findArea(o, id2)) + '.'); } else say('Kept ' + o.correct.length + ' correct areas.'); rerender(o, 'pic'); return; }
  if (a === 'pick') { S.sel = o.id; S.area = btn.dataset.area; S.pmode = false; rerender(o, 'pic'); var ar = findArea(o, S.area); say('Selected on the picture: ' + geoSpoken(ar) + '. Arrows move it, Alt+arrows change its size.'); return; }
  if (a === 'try') { startTry(o); return; }
  if (a === 'picture') { changePicture(o, btn); return; }
  if (a === 'addlabel') { var c = { id: uid('g'), kind: 'text', text: '', matchMax: 1 }; o.choices.push(c); rerender(o, 'sel:[data-choice="' + c.id + '"][data-f]'); say('New label ' + o.choices.length + ': type it.'); return; }
  if (a === 'addpic') { pickPicture({ title: 'A picture students drag', small: true, def: 'images/sun.svg', back: btn, help: 'What the picture shows, for students who cannot see it. Required.' }, function (pic) { var c = { id: uid('g'), kind: 'img', img: pic, matchMax: 1 }; o.choices.push(c); rerender(o, 'sel:[data-a="addpic"]'); say('Picture ' + q(pic.alt) + ' added. Mark where it goes in the grid.'); checkPaths(); }); return; }
  if (a === 'delchoice') { var ch = o.choices.filter(function (x) { return x.id === btn.dataset.choice; })[0], nm = choiceName(o, ch); snapshot(o.id); o.choices = o.choices.filter(function (x) { return x !== ch; }); o.pairs = o.pairs.filter(function (p) { return p.split(' ')[0] !== ch.id; }); rerender(o, 'obj'); say(cap(nm) + ' removed. Ctrl+Z brings it back.'); return; }
  if (a === 'additem') { pickPicture({ title: 'An object students place', small: true, def: 'images/pot.svg', back: btn, help: 'What the object is, for students who cannot see it. Required.' }, function (pic) { var it = mkItem(o, pic); S.area = it.target.id; rerender(o, 'pic'); say('Object ' + q(pic.alt) + ' added with its own answer variable ' + it.rid + '. Its correct place is the circle in the middle: arrows move it.'); }); return; }
}
function changePicture(o, back) {
  pickPicture({ title: 'Change the picture', changing: true, current: o.img, back: back }, function (pic, move) {
    snapshot(o.id); var fx = pic.w / o.img.w, fy = pic.h / o.img.h;
    if (move && (fx !== 1 || fy !== 1)) scaleAreas(o, fx, fy);
    o.img = pic; rerender(o, 'pic'); say('Picture changed.' + (move && (fx !== 1 || fy !== 1) ? ' The areas were scaled with it.' : ' The areas stayed where they were; check them.') + ' Ctrl+Z undoes.');
  });
}

/* ================= menus ================= */
var pop = null;
function closePop() { if (pop) { pop.remove(); pop = null; } }
function menuAt(anchor, label, items, onAct, back) {
  closePop(); var r = anchor.getBoundingClientRect(), wr = win.getBoundingClientRect();
  pop = document.createElement('ul'); pop.className = 'rowmenu'; pop.setAttribute('role', 'menu'); pop.setAttribute('aria-label', label);
  pop.style.left = Math.min(r.left - wr.left + 20, wr.width - 260) + 'px'; pop.style.top = (Math.min(r.top + 30, wr.bottom - 240) - wr.top) + 'px';
  pop.innerHTML = items.map(function (x) { return '<li role="menuitem" tabindex="-1" data-m="' + x[2] + '"' + (x[3] ? ' aria-disabled="true"' : '') + '><span>' + x[0] + '</span><span class="sc">' + (x[1] || '') + '</span></li>'; }).join('');
  win.appendChild(pop); var lis = $$('[role=menuitem]', pop); lis[0].focus();
  pop.addEventListener('keydown', function (e) { var i = lis.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); lis[(i + (e.key === 'ArrowDown' ? 1 : -1) + lis.length) % lis.length].focus(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); var li = lis[i]; closePop(); if (li.getAttribute('aria-disabled') === 'true') { back(); say('Not available.'); return; } onAct(li.dataset.m); } else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closePop(); back(); } });
  pop.addEventListener('click', function (e) { var li = e.target.closest('[role=menuitem]'); if (li) { closePop(); onAct(li.dataset.m); } });
}
function areaMenu(o, a, el) {
  var items = [];
  if (o.type === 'hotspot') items.push([o.correct.indexOf(a.id) >= 0 ? 'Not correct' : 'Mark correct', 'Ctrl+Enter', 'correct']);
  items.push(['Name this area', 'Enter', 'name'], ['Edit on the picture', '', 'pic']);
  if (a.shape === 'poly') items.push(['Edit the points', 'P', 'points']);
  items.push(['Exact position…', '', 'props'], ['Delete area', 'Delete', 'del', o.type !== 'point' && o.areas.length === 1]);
  menuAt(el, 'Actions for ' + areaName(o, a), items, function (m) {
    if (m === 'correct') { var r3 = markCorrect(o, a.id); rerender(o, r3 === 'offer' ? 'sel:.offer .btn.primary' : el.classList.contains('pic') ? 'pic' : 'label:' + a.id); }
    if (m === 'name') focusAt(o, 'label:' + a.id);
    if (m === 'pic') { S.area = a.id; rerender(o, 'pic'); }
    if (m === 'points') { S.area = a.id; S.pmode = true; S.pt = 0; rerender(o, 'pic'); say('Editing points. [ and ] choose a point, arrows move it.'); }
    if (m === 'props') { S.area = a.id; renderProps(); var d = $('#sec-area'); if (d) { d.open = true; $('input, select', d).focus(); } }
    if (m === 'del') deleteArea(o, a);
  }, function () { el.focus(); });
}
function objMenu(o, el) {
  menuAt(el, TYPES[o.type].name + ' actions', [['Edit', 'Enter', 'edit'], ['Try it', 'Ctrl+Shift+F2', 'try'], ['Change question type…', '', 'change', !CHANGE[o.type].length], ['Change picture…', '', 'picture'], ['Move up', 'Alt+Shift+↑', 'up'], ['Move down', 'Alt+Shift+↓', 'down'], ['Scoring… (step 4)', '', 'scoring'], ['Delete', 'Del', 'del']], function (m) {
    if (m === 'edit') focusAt(o, o.type === 'pos' ? 'pic' : 'prompt'); if (m === 'try') startTry(o); if (m === 'change') changeTypeDialog(o); if (m === 'picture') changePicture(o, el);
    if (m === 'up' || m === 'down') moveBlock(o.id, m === 'up' ? -1 : 1); if (m === 'scoring') { status('Opens Scoring for this question (step 4): points, area mapping.'); el.focus(); } if (m === 'del') deleteObj(o);
  }, function () { el.focus(); });
}

/* ================= change type (What / After the change / Why, ADR 0023 point 4) ================= */
var CHANGE = { hotspot: ['gorder', 'gassoc', 'ggap'], gorder: ['hotspot', 'gassoc'], gassoc: ['hotspot', 'gorder', 'ggap'], ggap: ['gassoc', 'hotspot'], point: ['hotspot'], pos: [] };
function carryOver(o, to) {
  var rows = [], na = (o.areas || o.targets || []).length, hasDefault = (o.areas || []).some(function (a) { return a.shape === 'default'; });
  if (to === 'ggap' && hasDefault) return { np: 'There is a whole-picture area; pictures cannot be dropped on the whole picture (HOT-01). Delete that area first.' };
  rows.push(['Prompt and picture', 'kept', '']);
  if (o.type === 'point') { rows.push(['Correct areas (' + na + ')', 'become areas students click, all correct', 'They were where students should click.']); rows.push(['Students click ' + (o.max === 1 ? 'one point' : 'up to ' + o.max), 'students pick ' + (o.max === 1 ? 'one area' : 'up to ' + o.max), '']); rows.push(['Area mapping', '<b>dropped</b>', 'A hotspot is scored on the areas themselves.']); }
  else rows.push(['Areas (' + na + ') with names and shapes', 'kept, same reading order', 'Identifiers stay.']);
  if (o.type === 'hotspot') rows.push(['Correct areas (' + o.correct.length + ')', to === 'gorder' ? '<b>not kept</b>' : '<b>not kept</b>', to === 'gorder' ? 'The current reading order becomes the correct order: check it.' : 'Pairs are a different kind of answer.']);
  if (o.type === 'gorder') rows.push(['Correct order', '<b>not kept</b>', to === 'hotspot' ? 'Mark the correct areas after the change.' : 'Mark pairs after the change.']);
  if (o.type === 'gassoc') rows.push(['Correct pairs (' + o.pairs.length + ')', '<b>not kept</b>', to === 'ggap' ? 'Pairs of areas do not carry over to pictures on areas.' : 'A different kind of answer.']);
  if (o.type === 'ggap') { rows.push(['Pictures and labels (' + o.choices.length + ')', '<b>dropped</b>', 'Ctrl+Z brings them back.']); rows.push(['Correct places (' + o.pairs.length + ')', '<b>not kept</b>', '']); }
  if (to === 'ggap') rows.push(['Pictures to drag', 'one empty label to start', 'Add pictures after the change.']);
  if (to === 'gassoc' || to === 'ggap') rows.push(['Each area', 'can be used once (match-max 1)', '']);
  rows.push(['Answer variable ' + (o.rid || ''), 'kept, now ' + storage(o, decl(Object.assign({}, o, { type: to }))), 'base-type and cardinality follow (BIND-02/03)']);
  return { rows: rows };
}
function changeTypeDialog(o) {
  var opts = CHANGE[o.type] || [];
  dialog('Change question type', '<div class="field"><label for="ct-to">Change ' + esc(TYPES[o.type].name) + ' into</label><select class="sel" id="ct-to">' + opts.map(function (t) { return '<option value="' + t + '">' + TYPES[t].name + (carryOver(o, t).np ? ' (not possible)' : '') + '</option>'; }).join('') + '</select></div><div id="ct-carry" aria-live="polite"></div><p class="muted" style="margin:0">Nothing is lost for good: Ctrl+Z undoes the change. A hotspot can also become multiple choice in the full editor (area names become answers, the picture moves into the prompt).</p>', 'Change', function () { var to = $('#ct-to').value; if (carryOver(o, to).np) return false; convert(o, to); return true; }, objEl(o.id));
  var show = function () { var to = $('#ct-to').value, r = carryOver(o, to); $('#ct-carry').innerHTML = '<table class="carry"><thead><tr><th>What</th><th>After the change</th><th>Why</th></tr></thead><tbody>' + (r.np ? '<tr><td>' + TYPES[to].name + '</td><td class="np">Not possible</td><td>' + r.np + '</td></tr>' : r.rows.map(function (x) { return '<tr><td>' + x[0] + '</td><td>' + x[1] + '</td><td>' + x[2] + '</td></tr>'; }).join('')) + '</tbody></table>'; $('#dlg-ok').disabled = !!r.np; };
  $('#ct-to').addEventListener('change', show); show();
}
function convert(o, to) {
  snapshot(o.id);
  var n = { id: o.id, type: to, rid: o.rid, prompt: o.prompt, img: o.img, units: o.units, readingAuto: o.readingAuto, cls: [], msgMin: '', msgMax: '', moveWith: true };
  var areas = (o.areas || o.targets).map(function (a) { return Object.assign({}, a, { label: a.label || '', matchMax: 1, matchMin: 0, group: '' }); });
  n.areas = areas;
  if (to === 'hotspot') Object.assign(n, { correct: o.type === 'point' ? areas.map(function (a) { return a.id; }) : [], max: o.type === 'point' ? o.max : 1, min: 0, maxFixed: false, look: '', unselHidden: false });
  if (to === 'gorder') Object.assign(n, { key: areas.map(function (a) { return a.id; }), part: false, min: 1, max: 1 });
  if (to === 'gassoc') Object.assign(n, { pairs: [], max: 1, maxAuto: true, min: 0 });
  if (to === 'ggap') Object.assign(n, { choices: [{ id: uid('g'), kind: 'text', text: '', matchMax: 1 }], pairs: [], max: 1, maxAuto: true, min: 0, reuse: false, look: '', where: '' });
  followMax(n); M.objs[o.id] = n; S.sel = o.id; S.area = null;
  var focus = to === 'hotspot' ? 'sel:[data-a=correct]' : to === 'gorder' ? 'sel:.korder li' : 'sel:input.pc';
  rerender(n, focus);
  say(TYPES[o.type].name + ' changed into ' + TYPES[to].name + '. ' + (to === 'gorder' ? 'The reading order is now the correct order: check it, Alt+Shift+arrows move.' : to === 'hotspot' ? (n.correct.length ? n.correct.length + ' correct areas.' : 'Mark the correct areas.') : 'Mark the correct ' + (to === 'ggap' ? 'places' : 'pairs') + ' in the grid.') + ' Ctrl+Z undoes.');
}

/* ================= Try it: only this object, as the student sees it ================= */
function inside(a, o, x, y) {
  var c = a.c;
  if (a.shape === 'rect') return x >= c[0] && x <= c[2] && y >= c[1] && y <= c[3];
  if (a.shape === 'circle') return Math.hypot(x - c[0], y - c[1]) <= c[2];
  if (a.shape === 'ellipse') return Math.pow((x - c[0]) / c[2], 2) + Math.pow((y - c[1]) / c[3], 2) <= 1;
  if (a.shape === 'poly') { var ins = false, n = c.length / 2; for (var i = 0, j = n - 1; i < n; j = i++) { var xi = c[i * 2], yi = c[i * 2 + 1], xj = c[j * 2], yj = c[j * 2 + 1]; if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) ins = !ins; } return ins; }
  return true;
}
function startTry(o) { S.tries[o.id] = { sel: [], pts: [], seq: [], pairs: [], place: {}, cross: [Math.round(o.img.w / 2), Math.round(o.img.h / 2)], cur: o.type === 'pos' ? 0 : null, seen: {} }; S.draw = null; rerender(o, null); var el = objEl(o.id); ($('[data-tfocus]', el) || $('[data-tarea]', el) || $('select', el) || $('[data-t="check"]', el)).focus(); say('Trying ' + TYPES[o.type].name + ' as a student. Esc returns to editing.'); }
function endTry(o) { delete S.tries[o.id]; rerender(o, 'obj'); say('Back to editing.'); }
function tryHtml(o) {
  var t = S.tries[o.id], W = o.img.w, H = o.img.h, dw = Math.min(W, 560), h = '<div style="font:12px var(--qe-font-ui);color:var(--qe-page-muted);margin-bottom:6px">Try it — answer as a student. Esc or Back to editing returns.</div>';
  if (o.prompt) h += '<p class="prompt">' + esc(o.prompt) + '</p>';
  var shapes = '';
  if (o.type === 'hotspot' || o.type === 'gorder') shapes = o.areas.map(function (a) { var on = o.type === 'hotspot' ? t.sel.indexOf(a.id) >= 0 : t.seq.indexOf(a.id) >= 0; return shapeSvg(a, o, 'tryar' + (on ? ' on' : ''), ' tabindex="0" role="' + (o.type === 'hotspot' ? 'checkbox' : 'button') + '"' + (o.type === 'hotspot' ? ' aria-checked="' + on + '"' : '') + ' aria-label="' + esc(a.label || 'Area') + (o.type === 'gorder' && on ? ', number ' + (t.seq.indexOf(a.id) + 1) : '') + '" data-tarea="' + a.id + '"'); }).join('') + (o.type === 'gorder' ? t.seq.map(function (id, i) { var c = centre(findArea(o, id), o); return '<circle class="numbg" cx="' + c[0] + '" cy="' + c[1] + '" r="11" pointer-events="none"/><text class="num" x="' + c[0] + '" y="' + (c[1] + 4.5) + '" text-anchor="middle" pointer-events="none">' + (i + 1) + '</text>'; }).join('') : '');
  if (o.type === 'point') shapes = t.pts.map(function (p) { return '<circle class="mark" cx="' + p[0] + '" cy="' + p[1] + '" r="6"/>'; }).join('') + '<path class="cross" d="M' + (t.cross[0] - 9) + ' ' + t.cross[1] + 'h18M' + t.cross[0] + ' ' + (t.cross[1] - 9) + 'v18"/>';
  if (o.type === 'pos') shapes = o.items.map(function (it) { var p = t.place[it.id]; return p ? '<image href="' + esc(shown(it.img.src)) + '" x="' + (p[0] - it.img.w / 2) + '" y="' + (p[1] - it.img.h / 2) + '" width="' + it.img.w + '" height="' + it.img.h + '"/>' : ''; }).join('') + '<path class="cross" d="M' + (t.cross[0] - 9) + ' ' + t.cross[1] + 'h18M' + t.cross[0] + ' ' + (t.cross[1] - 9) + 'v18"/>';
  var app = o.type === 'point' || o.type === 'pos';
  h += '<div class="pic"' + (app ? ' tabindex="0" data-tfocus="1" role="application" aria-roledescription="picture" aria-label="' + esc('Picture: ' + o.img.alt + '. Click or use the arrows and Space to ' + (o.type === 'point' ? 'set a point.' : 'place ' + (o.items[t.cur] ? o.items[t.cur].img.alt : 'the object') + '.')) + '"' : '') + ' data-trypic="1" style="width:' + dw + 'px"><img src="' + esc(shown(o.img.src)) + '" alt="' + esc(app ? '' : o.img.alt) + '" draggable="false" width="' + W + '" height="' + H + '"><svg class="ov" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"' + (app ? ' aria-hidden="true"' : ' role="group" aria-label="Areas"') + '>' + shapes + '</svg></div>';
  if (o.type === 'gorder') h += '<p style="font:12px var(--qe-font-ui)">Click the areas in order. <button class="btn" type="button" data-t="clear">Start again</button></p>';
  if (o.type === 'pos') h += '<p style="font:12px var(--qe-font-ui)">Place: ' + o.items.map(function (it, i) { return '<label class="chkl"><input type="radio" name="tp' + o.id + '" data-t="cur" value="' + i + '"' + (t.cur === i ? ' checked' : '') + '> ' + esc(it.img.alt || 'object ' + (i + 1)) + '</label>'; }).join(' ') + '</p>';
  if (o.type === 'gassoc') h += '<p style="font:12px var(--qe-font-ui)" class="range"><label>Connect <select class="sel" style="width:auto" id="ta1-' + o.id + '">' + o.areas.map(function (a) { return '<option value="' + a.id + '">' + esc(shortName(o, a)) + '</option>'; }).join('') + '</select></label><label>with <select class="sel" style="width:auto" id="ta2-' + o.id + '">' + o.areas.map(function (a, i) { return '<option value="' + a.id + '"' + (i === 1 ? ' selected' : '') + '>' + esc(shortName(o, a)) + '</option>'; }).join('') + '</select></label><button class="btn" type="button" data-t="pair">Connect</button> ' + t.pairs.map(function (p) { return esc(pairLabel(o, p)); }).join('; ') + '</p>';
  if (o.type === 'ggap') h += '<div class="fields" style="padding:4px 0">' + o.choices.map(function (c) { return '<div class="field"><label for="tg-' + c.id + '">' + esc(choiceShort(o, c)) + ' goes on</label><select class="sel" id="tg-' + c.id + '" data-t="gap" data-choice="' + c.id + '"><option value="">(not placed)</option>' + o.areas.map(function (a) { return '<option value="' + a.id + '"' + (t.pairs.indexOf(c.id + ' ' + a.id) >= 0 ? ' selected' : '') + '>' + esc(shortName(o, a)) + '</option>'; }).join('') + '</select></div>'; }).join('') + '<p class="muted" style="margin:0;font:12px var(--qe-font-ui)">Players let students drag; the prototype uses lists.</p></div>';
  h += '<div class="ofoot"><button class="btn primary" type="button" data-t="check">Check answer</button><button class="btn" type="button" data-t="fill">Fill in the correct answer</button><span class="tryres" id="tryres-' + o.id + '" role="status">' + (t.res || '') + '</span><span style="flex:1"></span><button class="btn" type="button" data-t="back">Back to editing</button></div>';
  return h;
}
function tryScore(o) {
  var t = S.tries[o.id], same = function (a, b) { return JSON.stringify(a.slice().sort()) === JSON.stringify(b.slice().sort()); };
  if (o.type === 'hotspot') { var ok = same(t.sel, o.correct) && o.correct.length > 0; return { s: ok ? 1 : 0, max: 1 }; }
  if (o.type === 'gorder') return { s: JSON.stringify(t.seq) === JSON.stringify(gkey(o)) ? 1 : 0, max: 1 };
  if (o.type === 'gassoc' || o.type === 'ggap') return { s: o.pairs.length && same(t.pairs, o.pairs) ? 1 : 0, max: 1 };
  if (o.type === 'point') { // area mapping: 1 point when inside a correct area, at most 1
    var hit = t.pts.map(function (p) { var i = -1; o.targets.forEach(function (a, k) { if (i < 0 && inside(a, o, p[0], p[1])) i = k; }); return i; });
    var s = Math.min(1, hit.filter(function (i) { return i >= 0; }).length); if (t.pts.length) t.seen[hit[hit.length - 1] >= 0 ? 'in' : 'out'] = 1; if (t.seen.in && t.seen.out) done('try');
    return { s: s, max: 1, txt: t.pts.length ? 'Point at ' + t.pts[t.pts.length - 1].join(', ') + ': ' + (hit[hit.length - 1] >= 0 ? 'inside correct area ' + (hit[hit.length - 1] + 1) : 'outside every correct area') + '. ' : 'No point set. ' };
  }
  if (o.type === 'pos') { var sc = 0; o.items.forEach(function (it) { var p = t.place[it.id]; if (p && inside(it.target, o, p[0], p[1])) sc++; }); return { s: sc, max: o.items.length, txt: o.items.map(function (it) { var p = t.place[it.id]; return q(it.img.alt) + (p ? (inside(it.target, o, p[0], p[1]) ? ' inside its correct place' : ' outside its correct place') : ' not placed'); }).join('; ') + '. ' }; }
}
function tryAction(o, a, el) {
  var t = S.tries[o.id];
  if (a === 'back') { endTry(o); return; }
  if (a === 'clear') { t.seq = []; rerender(o); $('[data-t=clear]', objEl(o.id)).focus(); return; }
  if (a === 'cur') { t.cur = +el.value; return; }
  if (a === 'pair') { var x = $('#ta1-' + o.id).value, y = $('#ta2-' + o.id).value; if (x !== y) { var k = pairKey(o, x, y); if (t.pairs.indexOf(k) < 0) t.pairs.push(k); } rerender(o); $('[data-t=pair]', objEl(o.id)).focus(); say('Connected: ' + pairLabel(o, pairKey(o, x, y)) + '.'); return; }
  if (a === 'fill') {
    if (o.type === 'hotspot') t.sel = o.correct.slice(); if (o.type === 'gorder') t.seq = gkey(o); if (o.type === 'gassoc' || o.type === 'ggap') t.pairs = o.pairs.slice();
    if (o.type === 'point' && o.targets[0]) t.pts = [centre(o.targets[0], o)];
    if (o.type === 'pos') o.items.forEach(function (it) { t.place[it.id] = centre(it.target, o); });
    rerender(o, 'sel:[data-t="fill"]'); a = 'check';
  }
  if (a === 'check') {
    if (o.type === 'ggap') { t.pairs = []; $$('select[data-t=gap]', objEl(o.id)).forEach(function (s) { if (s.value) t.pairs.push(s.dataset.choice + ' ' + s.value); }); }
    var r = tryScore(o); t.res = (r.txt || '') + 'Score ' + r.s + ' of ' + r.max + (r.s === r.max ? ' · correct' : ' · not correct');
    var res = $('#tryres-' + o.id); if (res) res.textContent = t.res; say(t.res);
  }
}
page.addEventListener('pointerdown', function (e) {
  var p = e.target.closest('[data-trypic]'); if (!p) return; var o = objOf(p); if (!o || !S.tries[o.id]) return; var t = S.tries[o.id], xy = toImg(o, e);
  if (o.type === 'point') { e.preventDefault(); if (o.max === 1) t.pts = []; t.pts.push(xy); t.cross = xy; rerender(o); $('[data-tfocus]', objEl(o.id)).focus(); tryAction(o, 'check', $('[data-tfocus]', objEl(o.id))); return; }
  if (o.type === 'pos') { e.preventDefault(); var it = o.items[t.cur]; if (it) { t.place[it.id] = xy; t.cross = xy; rerender(o); $('[data-tfocus]', objEl(o.id)).focus(); say(q(it.img.alt) + ' placed at ' + xy.join(', ') + '.'); } return; }
  var ar = e.target.closest('[data-tarea]'); if (ar) { e.preventDefault(); tryToggle(o, ar.dataset.tarea); }
});
function tryToggle(o, id) {
  var t = S.tries[o.id];
  if (o.type === 'hotspot') { var i = t.sel.indexOf(id); if (i >= 0) t.sel.splice(i, 1); else { if (o.max === 1) t.sel = []; t.sel.push(id); } }
  if (o.type === 'gorder') { if (t.seq.indexOf(id) < 0) t.seq.push(id); }
  rerender(o); var el = $('[data-tarea="' + id + '"]', objEl(o.id)); if (el) el.focus();
  var a = findArea(o, id); say(o.type === 'hotspot' ? shortName(o, a) + (t.sel.indexOf(id) >= 0 ? ' chosen.' : ' not chosen.') : shortName(o, a) + ' is number ' + (t.seq.indexOf(id) + 1) + '.');
}
function tryKeys(o, e) {
  var k = e.key, t = S.tries[o.id], el = e.target;
  if (k === 'Escape') { e.preventDefault(); endTry(o); return; }
  if (el.dataset && el.dataset.tarea && (k === ' ' || k === 'Enter')) { e.preventDefault(); tryToggle(o, el.dataset.tarea); return; }
  if (el.dataset && el.dataset.tfocus) {
    var ar = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k], st = e.shiftKey ? 10 : 1;
    if (ar) { e.preventDefault(); t.cross = [clamp(t.cross[0] + ar[0] * st * 5, 0, o.img.w), clamp(t.cross[1] + ar[1] * st * 5, 0, o.img.h)]; rerender(o); $('[data-tfocus]', objEl(o.id)).focus(); say('Cross at ' + t.cross.join(', ') + '.'); return; }
    if (k === ' ' || k === 'Enter') { e.preventDefault(); if (o.type === 'point') { if (o.max === 1) t.pts = []; t.pts.push(t.cross.slice()); rerender(o); $('[data-tfocus]', objEl(o.id)).focus(); tryAction(o, 'check', el); } else { var it = o.items[t.cur]; t.place[it.id] = t.cross.slice(); rerender(o); $('[data-tfocus]', objEl(o.id)).focus(); say(q(it.img.alt) + ' placed at ' + t.cross.join(', ') + '.'); } return; }
  }
}

/* ================= Properties: same four sections as 3a ================= */
function sec(id, title, hint, body, open) { return '<details class="sec" id="' + id + '"' + (open ? ' open' : '') + '><summary>' + svg('i-chev-r').replace('class="i"', 'class="i chev"') + title + '<span class="hint">' + esc(hint) + '</span></summary><div class="fields">' + body + '</div></details>'; }
function fld(id, label, control, qn, help) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + control + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function segc(id, val, opts, lbl) { return '<span class="seg" role="radiogroup" aria-labelledby="' + lbl + '" id="' + id + '">' + opts.map(function (x) { return '<button type="button" role="radio" data-v="' + x[0] + '" aria-checked="' + (String(val) === String(x[0])) + '" tabindex="' + (String(val) === String(x[0]) ? 0 : -1) + '">' + x[1] + '</button>'; }).join('') + '</span>'; }
function renderProps(soft) {
  var pb = $('#pb-p'), pa = $('#pb-a');
  if (soft && (pb.contains(document.activeElement) || pa.contains(document.activeElement))) return;
  var o = S.sel ? M.objs[S.sel] : null, open = $$('details[open]', pb).map(function (d) { return d.id; });
  if (!o) { pb.innerHTML = '<div class="ptitle"><b>Item text</b></div><div class="fields"><p class="muted" style="margin:0">Select a question to see its settings: How students answer · Correct answer · Look · Answer variable and more.</p></div>'; pa.innerHTML = ''; return; }
  var t = TYPES[o.type], a = S.area && findArea(o, S.area), it = o.type === 'pos' && a ? o.items.filter(function (x) { return x.target.id === a.id; })[0] : null;
  var h = '<div class="crumbs"><button type="button" data-pc="item">Item text</button> › <b>' + esc(t.name) + '</b></div><div class="ptitle"><b>' + esc(t.name) + '</b><span class="qn">' + t.qti + '</span>' + (CHANGE[o.type].length ? '<div><button class="btn" type="button" data-pc="change">' + svg('i-swap') + ' Change question type…</button></div>' : '') + '</div>';
  h += sec('sec-how', 'How students answer', howHint(o), howFields(o, it), true);
  h += sec('sec-key', 'Correct answer', keyCount(o) ? keyCount(o) + ' set' : 'not set', keyFields(o), true);
  h += sec('sec-look', 'Look', o.img.w + ' × ' + o.img.h + ' · ' + (o.units === 'px' ? 'pixels' : 'percent'), lookFields(o), false);
  if (a) h += sec('sec-area', o.type === 'pos' ? 'This object' : o.type === 'point' ? 'This correct area' : 'This area', a.id, areaFields(o, a, it), open.indexOf('sec-area') >= 0);
  h += sec('sec-adv', 'Answer variable and more', it ? it.rid : o.rid || '', advFields(o, it), false);
  pb.innerHTML = h; open.forEach(function (id) { var x = document.getElementById(id); if (x) x.open = true; });
  var named = o.areas ? o.areas.filter(function (x) { return x.label.trim(); }).length : 0;
  pa.innerHTML = '<div class="ptitle"><b>' + esc(t.name) + '</b><span class="muted">Accessibility</span></div><div class="fields">' +
    fld('a-alt', 'Picture description', '<textarea class="ta" id="a-alt">' + esc(o.img.alt) + '</textarea>', 'img alt (ALT-01)', 'Same field as Look › Description.') +
    fld('a-long', 'Long description', '<button class="btn" type="button" id="a-long">Add a long description… (step 7)</button>', 'aria-describedby / catalog') +
    (o.areas ? '<div class="field top"><span id="a-ro-l">Reading order</span>' + segc('f-ro', o.readingAuto ? 'auto' : 'list', [['auto', 'By position'], ['list', 'As listed']], 'a-ro-l') + '<span class="help">The order in which keyboard and screen-reader students meet the areas. By position = top to bottom, left to right. A whole-picture area is always last.</span><span class="qn">document order of the hotspots (HOT-01, AUTH-10)</span></div><div class="field"><span>Names</span><span>' + named + ' of ' + o.areas.length + ' areas have a name</span><span class="qn">hotspot-label (AUTH-09)</span></div>' : '') +
    '<p class="muted" style="margin:0">Students without the picture use the area names, in reading order. A question where the place does not matter works better as multiple choice.</p></div>';
  wireProps(o, a, it);
}
function howHint(o) { if (o.type === 'hotspot') return o.max === 1 ? 'one area' : o.max === 0 ? 'any number' : 'up to ' + o.max; if (o.type === 'point') return o.max === 1 ? 'one point' : o.max === 0 ? 'any number' : 'up to ' + o.max; if (o.type === 'gorder') return o.part ? 'some, in order' : 'all, in order'; if (o.type === 'pos') return o.items.length + ' object(s)'; return 'up to ' + o.max; }
function howFields(o, it) {
  var h = '';
  if (o.type === 'hotspot' || o.type === 'point') {
    var mode = o.max === 1 ? 'one' : o.max === 0 ? 'any' : 'upto', u = o.type === 'point' ? 'point' : 'area';
    h += '<div class="field top"><span id="lb-pick">Students ' + (o.type === 'point' ? 'click' : 'pick') + '</span><div>' + segc('f-pick', mode, [['one', 'One ' + u], ['upto', 'Up to…'], ['any', 'Any number']], 'lb-pick') + '</div><span class="qn">max-choices · cardinality ' + decl(o).card + (o.type === 'point' ? ' (spec default 0; we start at 1)' : '') + '</span></div>';
    if (mode !== 'one') h += '<div class="field"><span>Range</span><div class="range"><label>at least <input class="num" id="f-min" type="number" min="0" value="' + o.min + '"></label>' + (mode === 'upto' ? '<label>at most <input class="num" id="f-max" type="number" min="1" value="' + o.max + '"></label>' : '') + '</div><span class="qn">min-choices · max-choices (MINMAX-01)</span></div>';
  }
  if (o.type === 'gorder') { h += '<div class="field top"><span id="lb-part">Students order</span>' + segc('f-part', o.part ? 'some' : 'all', [['all', 'All areas'], ['some', 'Only some…']], 'lb-part') + '<span class="qn">min-choices / max-choices (ORDER-01)</span></div>'; if (o.part) h += '<div class="field"><span>How many</span><div class="range"><label>from <input class="num" id="f-min" type="number" min="1" value="' + o.min + '"></label><label>to <input class="num" id="f-max" type="number" min="1" value="' + o.max + '"></label></div></div>'; }
  if (o.type === 'gassoc' || o.type === 'ggap') {
    h += '<div class="field"><span>' + (o.type === 'ggap' ? 'Pictures students place' : 'Pairs students may make') + '</span><div class="range"><label>at least <input class="num" id="f-min" type="number" min="0" value="' + o.min + '"></label><label>at most <input class="num" id="f-max" type="number" min="0" value="' + o.max + '"></label></div><span class="help">' + (o.maxAuto ? 'Up to ' + o.max + (o.type === 'ggap' ? ' (one per area). Follows the areas' : ' (every area in one pair). Follows the areas') + ' until you change it.' : 'You set this.') + '</span><span class="qn">min-associations · max-associations (MINMAX-02, BIND-03)</span></div>';
    if (o.type === 'ggap') h += '<div class="field"><span></span><label class="chkl"><input type="checkbox" id="f-reuse"' + (o.reuse ? ' checked' : '') + '>A picture can be placed more than once</label><span class="qn">match-max on qti-gap-img / qti-gap-text</span></div>';
    h += fld('f-amax', 'Each area takes', '<select class="sel" id="f-amax"><option value="1">one ' + (o.type === 'ggap' ? 'picture' : 'pair') + '</option><option value="0">any number</option></select>', 'match-max on qti-associable-hotspot (MINMAX-03)');
  }
  if (o.type === 'pos') {
    h += '<p class="help" style="margin:0">Each object is its own question with its own answer variable. Select an object to set how students place it.</p>';
    if (it) h += fld('f-pmax', 'Students place it', '<select class="sel" id="f-pmax"><option value="1">once</option><option value="2">up to 2 times</option><option value="3">up to 3 times</option><option value="0">any number of times</option></select>', 'max-choices (cardinality single/multiple)') + fld('f-pmin', 'At least', '<input class="num" id="f-pmin" type="number" min="1" placeholder="—" value="' + (it.min || '') + '">', 'min-choices (POS-01: 1 or more when set)') + fld('f-anchor', 'Anchor point', '<select class="sel" id="f-anchor"><option value="">Middle of the object</option><option value="custom">Custom…</option></select>', 'center-point', 'The point of the object that counts as its position.');
  }
  return h;
}
function keyFields(o) {
  var h = '';
  if (o.type === 'hotspot') h += '<div class="field top"><span>Correct</span><div>' + o.areas.map(function (a, i) { return '<label class="chkl" style="display:flex"><input type="checkbox" data-key="' + a.id + '"' + (o.correct.indexOf(a.id) >= 0 ? ' checked' : '') + '>' + (i + 1) + ' — ' + esc(a.label || '(no name)') + '</label>'; }).join('') + '</div><span class="help">Same as Mark correct on the page (Ctrl+Enter on the area or its name).</span><span class="qn">qti-correct-response</span></div>';
  if (o.type === 'point') h += '<p class="help" style="margin:0">A point inside a green area is correct. The areas are part of the scoring (area mapping, step 4) and are never shown to students. The centre of area 1 is stored as the correct point.</p>';
  if (o.type === 'gorder') h += '<p class="help" style="margin:0">The "Correct order" list on the page. Alt+Shift+↑/↓ moves an area in it.</p>';
  if (o.type === 'gassoc' || o.type === 'ggap') h += '<div class="field top"><span>Correct</span><div>' + (o.pairs.length ? o.pairs.map(function (p) { return '<div>' + esc(pairLabel(o, p)) + '</div>'; }).join('') : '<span class="muted">none yet</span>') + '</div><span class="qn">qti-correct-response (' + (o.type === 'ggap' ? 'directedPair' : 'pair') + ')</span></div>';
  if (o.type === 'pos') h += '<p class="help" style="margin:0">Each object has a correct place on the picture (green). Inside it scores (area mapping, step 4); its centre is stored as the correct point.</p>';
  h += '<div class="field"><span>Points</span><button class="btn" type="button" data-pc="scoring">' + svg('i-score') + ' Scoring… (step 4)</button><span class="help">' + (o.type === 'point' || o.type === 'pos' ? 'Points per area, tolerance, more areas.' : 'Points per answer, partial credit.') + '</span></div>';
  return h;
}
function lookFields(o) {
  var h = '<div class="field top"><span>Picture</span><div><img src="' + esc(shown(o.img.src)) + '" alt="" style="width:120px;border:1px solid var(--qe-rule)"><div><button class="btn" type="button" data-pc="picture">' + svg('i-image') + ' Change picture…</button></div></div><span class="qn">img src (also picture, object)</span></div>' +
    fld('f-alt', 'Description', '<textarea class="ta" id="f-alt" aria-invalid="' + !o.img.alt.trim() + '">' + esc(o.img.alt) + '</textarea>', 'img alt (ALT-01)', o.img.alt.trim() ? '' : 'Required: students answer on this picture.') +
    '<div class="field"><span>Size</span><div class="range"><label>width <input class="num" id="f-w" type="number" min="1" value="' + o.img.w + '"></label><label>height <input class="num" id="f-h" type="number" min="1" value="' + o.img.h + '"></label></div><span class="help">The areas use these pixels.</span><span class="qn">img width · height</span></div>' +
    '<div class="field"><span></span><label class="chkl"><input type="checkbox" id="f-move"' + (o.moveWith ? ' checked' : '') + '>Areas move and scale with the picture</label><span class="help">Off: areas keep their numbers when the size changes.</span></div>' +
    '<div class="field top"><span id="lb-units">Coordinates in</span>' + segc('f-units', o.units, [['px', 'Pixels'], ['%', 'Percent']], 'lb-units') + '<span class="help">Percent keeps areas in place when a player scales the picture.</span><span class="qn">coords: integers or percentages (COORDS-01)</span></div>';
  if (o.type === 'hotspot' || o.type === 'ggap') h += fld('f-look', 'Chosen areas look', '<select class="sel" id="f-look"><option value="">player default</option><option value="dark">dark</option><option value="light">light</option></select>', 'qti-selections-dark | -light') + '<div class="field"><span></span><label class="chkl"><input type="checkbox" id="f-unsel"' + (o.unselHidden ? ' checked' : '') + '>Hide areas until chosen</label><span class="qn">qti-unselected-hidden</span></div>';
  if (o.type === 'ggap') h += fld('f-where', 'Pictures to drag appear', '<select class="sel" id="f-where"><option value="">player default</option><option value="top">above</option><option value="bottom">below</option><option value="left">left</option><option value="right">right</option></select>', 'qti-choices-top|bottom|left|right');
  h += '<div class="field"><span>Other classes</span><button class="btn" type="button">All styles and classes…</button><span class="qn">class</span></div>';
  return h;
}
function areaFields(o, a, it) {
  var c = a.c, h = '';
  if (it) h += fld('f-ialt', 'Object description', '<input class="inp" id="f-ialt" value="' + esc(it.img.alt) + '">', 'img alt in the interaction (ALT-01)') + '<div class="field"><span>Object</span><span><img class="thumb" src="' + esc(shown(it.img.src)) + '" alt=""> ' + it.img.w + ' × ' + it.img.h + '</span></div>';
  if (o.type !== 'pos' && o.type !== 'point') h += fld('f-aid', 'Identifier', '<input class="inp" id="f-aid" value="' + esc(a.id) + '" spellcheck="false" style="font-family:var(--qe-font-mono)">', 'identifier (ID-01)', 'Renaming updates the correct answer.') + fld('f-alabel', 'Name', '<input class="inp" id="f-alabel" value="' + esc(a.label) + '">', 'hotspot-label (AUTH-09)', 'Read to students who cannot see the picture; players may show it on hover.');
  var shapes = o.type === 'point' || o.type === 'pos' ? ['rect', 'circle', 'poly'] : ['rect', 'circle', 'poly'].concat(o.type === 'ggap' ? [] : ['default']).concat(a.shape === 'ellipse' ? ['ellipse'] : []);
  h += fld('f-shape', 'Shape', '<select class="sel" id="f-shape">' + shapes.map(function (s) { return '<option value="' + s + '"' + (a.shape === s ? ' selected' : '') + '>' + SHAPES[s] + '</option>'; }).join('') + '</select>', 'shape');
  var num = function (id, lab, v) { return '<label>' + lab + ' <input class="num" type="number" data-ci="' + id + '" value="' + v + '"></label>'; };
  if (a.shape === 'rect') h += '<div class="field"><span>Position</span><div class="range">' + num(0, 'left', c[0]) + num(1, 'top', c[1]) + num(2, 'right', c[2]) + num(3, 'bottom', c[3]) + '</div><span class="qn">coords left,top,right,bottom</span></div>';
  if (a.shape === 'circle') h += '<div class="field"><span>Position</span><div class="range">' + num(0, 'centre x', c[0]) + num(1, 'centre y', c[1]) + num(2, 'radius', c[2]) + '</div><span class="qn">coords x,y,r</span></div>';
  if (a.shape === 'ellipse') h += '<div class="field"><span>Position</span><span>' + c.join(', ') + '</span><span class="help">Ellipse is an old shape. Choose Circle or Polygon to convert it.</span></div>';
  if (a.shape === 'poly') h += '<div class="field top"><span>Points</span><div>' + (function () { var s = ''; for (var k = 0; k < c.length / 2; k++) s += '<div class="range">' + num(k * 2, (k + 1) + ': x', c[k * 2]) + num(k * 2 + 1, 'y', c[k * 2 + 1]) + '</div>'; return s; })() + '</div><span class="qn">coords x1,y1,…,xn,yn,x1,y1 (first point repeated on save)</span></div>';
  if (a.shape === 'default') h += '<div class="field"><span>Position</span><span>The whole picture; always the last area.</span><span class="qn">coords 0,0,100%,100% (ADR 0011, HOT-01)</span></div>';
  if (o.type === 'gassoc' || o.type === 'ggap') h += fld('f-amm', 'Can be used', '<input class="num" id="f-amm" type="number" min="0" value="' + a.matchMax + '">', 'match-max (0 = no limit)', 'times') + fld('f-amn', 'Must be used', '<input class="num" id="f-amn" type="number" min="0" value="' + (a.matchMin || 0) + '">', 'match-min', 'times') + fld('f-agrp', 'Only with', '<input class="inp" id="f-agrp" value="' + esc(a.group || '') + '" placeholder="any" style="font-family:var(--qe-font-mono)">', 'match-group');
  if (o.type !== 'point' && o.type !== 'pos') h += fld('f-tvar', 'Show only when', '<select class="sel" id="f-tvar"><option>always</option><option>template variable… (step 6)</option></select>', 'template-identifier · show-hide');
  if (o.type === 'point' || o.type === 'pos') h += '<div class="field"><span>Points</span><span>1 inside, 0 outside</span><span class="qn">qti-area-map-entry mapped-value (step 4)</span></div>';
  return h;
}
function advFields(o, it) {
  var d = decl(o, it);
  return fld('f-rid', 'Answer name', '<input class="inp" id="f-rid" value="' + esc(d.id) + '" style="font-family:var(--qe-font-mono)">', 'response-identifier (BIND-01)', 'Used by scoring and feedback.') +
    '<div class="field top"><span>Answer storage</span><div class="declbox"><code>' + d.id + '</code> keeps ' + storage(o, d) + '.<br>Follows from the question type and How students answer.<span class="qn" style="display:block">base-type="' + d.bt + '" cardinality="' + d.card + '"' + (d.bt === 'point' ? ' + qti-area-mapping' : '') + '</span></div></div>' +
    (o.type === 'hotspot' || o.type === 'ggap' ? fld('f-msgmin', 'Message: too few', '<input class="inp" id="f-msgmin" placeholder="Default message of the player" value="' + esc(o.msgMin) + '">', 'data-min-selections-message') + fld('f-msgmax', 'Message: too many', '<input class="inp" id="f-msgmax" placeholder="Default message of the player" value="' + esc(o.msgMax) + '">', 'data-max-selections-message') : '') +
    (o.type === 'ggap' ? fld('f-cw', 'Width of the drag area', '<input class="num" id="f-cw" placeholder="px">', 'data-choices-container-width') : '') +
    (o.type === 'gorder' ? fld('f-default', 'Starting order', '<button class="btn" type="button">Set a starting order…</button>', 'qti-default-value') : '') +
    fld('f-id', 'ID', '<input class="inp" id="f-id">', 'id') + '<div class="field"><span>Data attributes</span><button class="btn" type="button">Add data-… attribute</button><span class="qn">data-*</span></div>' +
    '<div class="field"><span></span><button class="btn link" type="button" data-pc="structure">Open the answer variable in Structure</button></div>';
}
function wireProps(o, a, it) {
  var pb = $('#pb-p'), on = function (id, ev, fn) { var x = document.getElementById(id); if (x) x.addEventListener(ev, fn); };
  $$('.seg', document.querySelector('aside.props')).forEach(function (sg) {
    var set = function (v) { segSet(o, sg.id, v); };
    sg.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) set(b.dataset.v); });
    sg.addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); var bs = $$('button', sg), i = bs.indexOf(document.activeElement); set(bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length].dataset.v); });
  });
  var range = function (e) { var mn = $('#f-min'), mx = $('#f-max'), vmin = mn ? Math.max(0, +mn.value || 0) : o.min, vmax = mx ? Math.max(0, +mx.value || 0) : o.max; if (vmax && vmin > vmax) { if (e.target === mn) { vmax = vmin; if (mx) mx.value = vmax; } else { vmin = vmax; if (mn) mn.value = vmin; } } if (mx && e.target === mx) { if (o.type === 'hotspot') o.maxFixed = true; else o.maxAuto = false; } o.min = vmin; o.max = vmax; refreshFoot(o); renderProblems(); };
  on('f-min', 'input', range); on('f-max', 'input', range);
  $$('[data-key]', pb).forEach(function (cb) { cb.addEventListener('change', function () { var r4 = markCorrect(o, cb.dataset.key); rerender(o, r4 === 'offer' ? 'sel:.offer .btn.primary' : null); if (r4 !== 'offer') { renderProps(); var x = $('[data-key="' + cb.dataset.key + '"]'); if (x) x.focus(); } }); });
  on('f-alt', 'input', function (e) { o.img.alt = e.target.value; e.target.setAttribute('aria-invalid', String(!o.img.alt.trim())); refreshFoot(o); renderProblems(); });
  on('a-alt', 'input', function (e) { o.img.alt = e.target.value; refreshFoot(o); renderProblems(); });
  var size = function (e) { var w = Math.max(1, +$('#f-w').value || o.img.w), h = Math.max(1, +$('#f-h').value || o.img.h); if (e.target.id === 'f-w') { h = Math.round(w * o.img.h / o.img.w); $('#f-h').value = h; } else { w = Math.round(h * o.img.w / o.img.h); $('#f-w').value = w; } if (o.moveWith) scaleAreas(o, w / o.img.w, h / o.img.h); o.img.w = w; o.img.h = h; rerender(o); };
  on('f-w', 'change', size); on('f-h', 'change', size);
  on('f-move', 'change', function (e) { o.moveWith = e.target.checked; });
  on('f-look', 'change', function (e) { o.look = e.target.value; }); var lk = $('#f-look'); if (lk) lk.value = o.look;
  on('f-unsel', 'change', function (e) { o.unselHidden = e.target.checked; });
  on('f-where', 'change', function (e) { o.where = e.target.value; }); var wh = $('#f-where'); if (wh) wh.value = o.where;
  on('f-reuse', 'change', function (e) { o.reuse = e.target.checked; o.choices.forEach(function (c) { c.matchMax = o.reuse ? 0 : 1; }); });
  on('f-amax', 'change', function (e) { o.areas.forEach(function (x) { x.matchMax = +e.target.value; }); followMax(o); refreshFoot(o); renderProblems(); }); var am = $('#f-amax'); if (am) am.value = String(o.areas[0] && o.areas[0].matchMax === 0 ? 0 : 1);
  on('f-msgmin', 'input', function (e) { o.msgMin = e.target.value; }); on('f-msgmax', 'input', function (e) { o.msgMax = e.target.value; });
  if (it) { on('f-pmax', 'change', function (e) { it.max = +e.target.value; renderProps(); $('#f-pmax').focus(); }); var pm = $('#f-pmax'); if (pm) pm.value = String(it.max); on('f-pmin', 'input', function (e) { var v = parseInt(e.target.value, 10); it.min = v >= 1 ? v : null; }); on('f-ialt', 'input', function (e) { it.img.alt = e.target.value; refreshFoot(o); renderProblems(); }); on('f-anchor', 'change', function (e) { it.center = e.target.value ? [Math.round(it.img.w / 2), Math.round(it.img.h / 2)] : null; }); var an = $('#f-anchor'); if (an) an.value = it.center ? 'custom' : ''; }
  if (a) {
    on('f-alabel', 'input', function (e) { a.label = e.target.value; refreshFoot(o); var f = $('[data-f=label][data-area="' + a.id + '"]', objEl(o.id)); if (f) f.textContent = a.label; renderProblems(); });
    on('f-shape', 'change', function (e) { var s = e.target.value, b = bbox(a, o); if (s === 'default' && o.areas.some(function (x) { return x.shape === 'default' && x !== a; })) { status('There is already a whole-picture area.'); return; } a.shape = s; if (s === 'rect') a.c = b.slice(); if (s === 'circle') a.c = [Math.round((b[0] + b[2]) / 2), Math.round((b[1] + b[3]) / 2), Math.round(Math.min(b[2] - b[0], b[3] - b[1]) / 2)]; if (s === 'poly') a.c = [b[0], b[1], b[2], b[1], Math.round((b[0] + b[2]) / 2), b[3]]; if (s === 'default') a.c = []; sortReading(o); rerender(o); renderProps(); $('#f-shape').focus(); say('Shape: ' + SHAPES[s] + '.'); });
    $$('[data-ci]', pb).forEach(function (inp) { inp.addEventListener('change', function () { a.c[+inp.dataset.ci] = Math.max(0, parseInt(inp.value, 10) || 0); if (a.shape === 'rect') { if (a.c[2] <= a.c[0]) a.c[2] = a.c[0] + 4; if (a.c[3] <= a.c[1]) a.c[3] = a.c[1] + 4; } redrawPic(o); refreshFoot(o); }); });
    on('f-amm', 'input', function (e) { a.matchMax = Math.max(0, parseInt(e.target.value, 10) || 0); followMax(o); refreshFoot(o); renderProblems(); }); on('f-amn', 'input', function (e) { a.matchMin = Math.max(0, parseInt(e.target.value, 10) || 0); }); on('f-agrp', 'input', function (e) { a.group = e.target.value.trim(); });
    on('f-aid', 'change', function (e) { var v = e.target.value.trim(), old = a.id; if (!/^[A-Za-z_][\w.-]*$/.test(v) || (v !== old && findArea(o, v))) { e.target.setAttribute('aria-invalid', 'true'); status('Identifier must be unique and start with a letter (ID-01).'); return; } a.id = v; ['correct', 'key'].forEach(function (k) { if (o[k]) o[k] = o[k].map(function (x) { return x === old ? v : x; }); }); if (o.pairs) o.pairs = o.pairs.map(function (p) { return p.split(' ').map(function (x) { return x === old ? v : x; }).join(' '); }); S.area = v; rerender(o); status('Identifier renamed; the correct answer follows.'); });
  }
  on('f-rid', 'change', function (e) { var v = e.target.value.trim(); if (!/^[A-Za-z_][\w.-]*$/.test(v)) { e.target.setAttribute('aria-invalid', 'true'); return; } if (it) it.rid = v; else o.rid = v; refreshFoot(o); });
  $$('[data-pc]', pb).forEach(function (b) { b.addEventListener('click', function () { var c = b.dataset.pc; if (c === 'change') changeTypeDialog(o); if (c === 'picture') changePicture(o, b); if (c === 'scoring') status('Opens Scoring (step 4): points, area mapping, tolerance.'); if (c === 'structure') status('Structure › Variables › ' + (it ? it.rid : o.rid) + '.'); if (c === 'item') { S.sel = null; S.area = null; render(); } }); });
}
function segSet(o, id, v) {
  if (id === 'f-pick') { o.max = v === 'one' ? 1 : v === 'any' ? 0 : Math.max(2, (o.correct || []).length); o.maxFixed = false; if (v === 'one' && o.correct && o.correct.length > 1) { o.correct = o.correct.slice(0, 1); say('Only one area can be correct now; the first stays.'); } }
  if (id === 'f-part') { o.part = v === 'some'; o.min = 1; o.max = o.areas.length; }
  if (id === 'f-units') { o.units = v; say('Coordinates are written in ' + (v === 'px' ? 'pixels' : 'percent of the picture') + '.'); }
  if (id === 'f-ro') { o.readingAuto = v === 'auto'; sortReading(o); }
  rerender(o); renderProps(); var b = $('#' + id + ' [aria-checked=true]'); if (b) b.focus();
}
$('#pt-p').addEventListener('click', function () { tabs('p'); }); $('#pt-a').addEventListener('click', function () { tabs('a'); });
function tabs(t) { $('#pt-p').setAttribute('aria-selected', String(t === 'p')); $('#pt-a').setAttribute('aria-selected', String(t === 'a')); $('#pt-p').tabIndex = t === 'p' ? 0 : -1; $('#pt-a').tabIndex = t === 'a' ? 0 : -1; $('#pb-p').hidden = t !== 'p'; $('#pb-a').hidden = t !== 'a'; }
$('.ptabs').addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); var t = $('#pt-p').getAttribute('aria-selected') === 'true' ? 'a' : 'p'; tabs(t); $('#pt-' + t).focus(); } });

/* ================= toolbar, context group, F6 ================= */
function renderCtx() {
  var c = $('#ctx'), o = S.sel && M.objs[S.sel];
  c.innerHTML = o ? '<span class="nm">' + esc(TYPES[o.type].name) + '</span><button class="tbtn" type="button" data-cmd="try">' + svg('i-play') + ' Try it</button>' + (CHANGE[o.type].length ? '<button class="tbtn" type="button" data-cmd="change">' + svg('i-swap') + ' Change type…</button>' : '') + '<button class="tbtn" type="button" data-cmd="picture">' + svg('i-image') + ' Change picture…</button>' : '<span class="nm">Insert question › On a picture.</span>';
}
$('#toolbar').addEventListener('mousedown', function (e) { if (e.target.closest('[data-cmd], #insq')) e.preventDefault(); });
$('#toolbar').addEventListener('click', function (e) {
  if (e.target.closest('#insq')) { openGallery($('#insq')); return; }
  var b = e.target.closest('[data-cmd]'); if (!b) return; var o = S.sel && M.objs[S.sel];
  if (b.dataset.cmd === 'try' && o) startTry(o); if (b.dataset.cmd === 'change' && o) changeTypeDialog(o); if (b.dataset.cmd === 'picture' && o) changePicture(o, b);
  if (b.dataset.cmd === 'showqn') { win.classList.toggle('show-qn'); b.setAttribute('aria-pressed', String(win.classList.contains('show-qn'))); }
});
$('#menu-insert').addEventListener('click', function () { openGallery($('#menu-insert')); });
$('#toolbar').addEventListener('keydown', function (e) { var bs = $$('.tbtn', $('#toolbar')), i = bs.indexOf(document.activeElement); if (i < 0) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); var n = bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length]; bs.forEach(function (x) { x.tabIndex = -1; }); n.tabIndex = 0; n.focus(); } });
document.addEventListener('keydown', function (e) {
  if (e.key !== 'F6' || !scrim.hidden) return; e.preventDefault();
  var regs = [$('#toolbar'), page, $('aside.props'), $('.statusbar')], ae = document.activeElement, cur = regs.findIndex(function (r) { return r.contains(ae); }); if (cur < 0) cur = 1;
  var next = regs[(cur + (e.shiftKey ? regs.length - 1 : 1)) % regs.length];
  if (next === page) { var o = S.sel && objEl(S.sel); (o || page.querySelector('[data-b]')).focus(); return; }
  var t = next === regs[0] ? ($('#ctx button') || $('.tbtn[tabindex="0"]', next)) : next === regs[2] ? ($('#pb-p button, #pb-p input, #pb-p select, #pb-p summary') || $('#pt-p')) : $('#sb-probs');
  if (t) t.focus(); say(next === regs[0] ? 'Toolbar' : next === regs[2] ? 'Properties' : 'Status bar');
}, true);

/* ================= XML (one serializer for save, XML view and tests) ================= */
function x(s) { return esc(s); }
function coordStr(o, a) {
  if (a.shape === 'default') return '0,0,100%,100%';
  var c = a.shape === 'poly' ? a.c.concat([a.c[0], a.c[1]]) : a.c;
  if (o.units === 'px') return c.join(',');
  return c.map(function (v, i) { var base = a.shape === 'circle' && i === 2 ? Math.min(o.img.w, o.img.h) : (i % 2 ? o.img.h : o.img.w); return Math.round(v * 100 / base) + '%'; }).join(',');
}
function imgXml(img) { return '<img src="' + x(img.src) + '" alt="' + x(img.alt) + '" width="' + img.w + '" height="' + img.h + '"' + (img.alt.trim() ? '' : ' data-qte-needs-description="true"') + '/>'; }
function cls(list) { list = list.filter(Boolean); return list.length ? ' class="' + list.join(' ') + '"' : ''; }
function hotspotXml(o, a, tag) { return '<' + tag + ' identifier="' + a.id + '" shape="' + (a.shape === 'default' ? 'default' : a.shape) + '" coords="' + coordStr(o, a) + '"' + (tag === 'qti-associable-hotspot' ? ' match-max="' + a.matchMax + '"' + (a.matchMin ? ' match-min="' + a.matchMin + '"' : '') + (a.group ? ' match-group="' + x(a.group) + '"' : '') : '') + (a.label.trim() ? ' hotspot-label="' + x(a.label.trim()) + '"' : '') + '/>'; }
function areaMapXml(o, list) { return '\n    <qti-area-mapping default-value="0" upper-bound="1">' + list.map(function (a) { return '<qti-area-map-entry shape="' + a.shape + '" coords="' + coordStr(o, a) + '" mapped-value="1"/>'; }).join('') + '</qti-area-mapping>'; }
function xmlItem() {
  var decls = [], body = [], rp = [];
  var rule = function (rid, map) { rp.push('    <qti-response-condition><qti-response-if>' + (map ? '<qti-not><qti-is-null><qti-variable identifier="' + rid + '"/></qti-is-null></qti-not><qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-map-response-point identifier="' + rid + '"/></qti-sum></qti-set-outcome-value>' : '<qti-match><qti-variable identifier="' + rid + '"/><qti-correct identifier="' + rid + '"/></qti-match><qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum></qti-set-outcome-value>') + '</qti-response-if></qti-response-condition>'); };
  M.blocks.forEach(function (b) {
    if (b.k !== 'obj') { var inner = b.html.replace(/&nbsp;/g, ' ').replace(/<br>/g, '').replace(/<(?!\/?(strong|em|b|i)>)[^>]*>/g, ''); if (inner.trim()) body.push('    <' + b.k + '>' + inner + '</' + b.k + '>'); return; }
    var o = M.objs[b.id], t = TYPES[o.type].qti, pr = o.prompt.trim() ? '      <qti-prompt>' + x(o.prompt) + '</qti-prompt>\n' : '';
    if (o.type === 'pos') {
      body.push('    <qti-position-object-stage>\n      ' + imgXml(o.img) + '\n' + o.items.map(function (it) { return '      <qti-position-object-interaction response-identifier="' + it.rid + '" max-choices="' + it.max + '"' + (it.min ? ' min-choices="' + it.min + '"' : '') + (it.center ? ' center-point="' + it.center.join(' ') + '"' : '') + '>' + imgXml(it.img) + '</qti-position-object-interaction>'; }).join('\n') + '\n    </qti-position-object-stage>');
      o.items.forEach(function (it) { var d = decl(o, it), cp = centre(it.target, o); decls.push('  <qti-response-declaration identifier="' + d.id + '" cardinality="' + d.card + '" base-type="point">\n    <qti-correct-response><qti-value>' + cp.join(' ') + '</qti-value></qti-correct-response>' + areaMapXml(o, [it.target]) + '\n  </qti-response-declaration>'); rule(d.id, true); });
      return;
    }
    var d = decl(o), dx = '  <qti-response-declaration identifier="' + d.id + '" cardinality="' + d.card + '" base-type="' + d.bt + '">', vals = [];
    if (o.type === 'hotspot') vals = o.correct.slice();
    if (o.type === 'gorder') vals = gkey(o);
    if (o.type === 'gassoc' || o.type === 'ggap') vals = o.pairs.slice();
    if (o.type === 'point' && o.targets.length) vals = [centre(o.targets[0], o).join(' ')];
    if (vals.length) dx += '\n    <qti-correct-response>' + vals.map(function (v) { return '<qti-value>' + v + '</qti-value>'; }).join('') + '</qti-correct-response>';
    if (o.type === 'point' && o.targets.length) dx += areaMapXml(o, o.targets);
    decls.push(dx + '\n  </qti-response-declaration>');
    if (vals.length) rule(d.id, o.type === 'point');
    var open = '    <' + t + ' response-identifier="' + o.rid + '"', inner = '';
    if (o.type === 'hotspot') { open += ' max-choices="' + o.max + '"' + (o.min ? ' min-choices="' + o.min + '"' : '') + cls([o.look ? 'qti-selections-' + o.look : '', o.unselHidden ? 'qti-unselected-hidden' : '']) + (o.msgMin ? ' data-min-selections-message="' + x(o.msgMin) + '"' : '') + (o.msgMax ? ' data-max-selections-message="' + x(o.msgMax) + '"' : ''); inner = o.areas.map(function (a) { return '      ' + hotspotXml(o, a, 'qti-hotspot-choice'); }).join('\n'); }
    if (o.type === 'point') open += ' max-choices="' + o.max + '"' + (o.min ? ' min-choices="' + o.min + '"' : '');
    if (o.type === 'gorder') { open += o.part ? ' min-choices="' + o.min + '" max-choices="' + o.max + '"' : ''; inner = o.areas.map(function (a) { return '      ' + hotspotXml(o, a, 'qti-hotspot-choice'); }).join('\n'); }
    if (o.type === 'gassoc') { open += ' max-associations="' + o.max + '"' + (o.min ? ' min-associations="' + o.min + '"' : ''); inner = o.areas.map(function (a) { return '      ' + hotspotXml(o, a, 'qti-associable-hotspot'); }).join('\n'); }
    if (o.type === 'ggap') { open += ' max-associations="' + o.max + '"' + (o.min ? ' min-associations="' + o.min + '"' : '') + cls([o.look ? 'qti-selections-' + o.look : '', o.unselHidden ? 'qti-unselected-hidden' : '', o.where ? 'qti-choices-' + o.where : '']); inner = o.choices.map(function (c) { return c.kind === 'img' ? '      <qti-gap-img identifier="' + c.id + '" match-max="' + c.matchMax + '">' + imgXml(c.img) + '</qti-gap-img>' : '      <qti-gap-text identifier="' + c.id + '" match-max="' + c.matchMax + '">' + x(c.text) + '</qti-gap-text>'; }).join('\n') + '\n' + o.areas.map(function (a) { return '      ' + hotspotXml(o, a, 'qti-associable-hotspot'); }).join('\n'); }
    body.push(open + '>\n' + pr + '      ' + imgXml(o.img) + (inner ? '\n' + inner : '') + '\n    </' + t + '>');
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="plant-picture" title="Plants and light" time-dependent="false" xml:lang="en">\n' + decls.join('\n') + '\n  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>\n  <qti-item-body>\n' + body.join('\n') + '\n  </qti-item-body>\n' + (rp.length ? '  <qti-response-processing>\n' + rp.join('\n') + '\n  </qti-response-processing>\n' : '') + '</qti-assessment-item>\n';
}
$$('.views button').forEach(function (b) { b.addEventListener('click', function () {
  var v = b.dataset.view; $$('.views button').forEach(function (y) { y.setAttribute('aria-pressed', String(y === b)); });
  page.hidden = v !== 'page'; $('#altview').hidden = v === 'page';
  if (v === 'xml') { $('#altview').innerHTML = '<pre tabindex="0" aria-label="Item XML, read-only">' + esc(xmlItem()) + '</pre>'; $('#altview pre').focus(); } else page.querySelector('[data-b]').focus();
}); });

/* ================= paths ================= */
function checkPaths() {
  Object.keys(M.objs).forEach(function (k) {
    var o = M.objs[k]; if (!M.blocks.some(function (b) { return b.id === k; })) return;
    if (o.type === 'hotspot' && o.areas.length >= 3 && o.areas.every(function (a) { return a.shape === 'rect' || a.shape === 'circle'; }) && o.correct.length === 1) done('p1');
    if (o.type === 'point' && o.targets.length >= 1) done('p2');
    if (o.type === 'gorder' && o.areas.length >= 4) done('p3');
    if (o.type === 'ggap' && o.choices.filter(function (c) { return c.kind === 'img'; }).length >= 3 && o.pairs.length >= 3) done('p4');
    if (o.type === 'pos' && o.items.length >= 1) done('p5');
  });
}

/* ================= dialog ================= */
var scrim = $('#scrim');
function dialog(title, body, okLabel, onOk, returnTo) {
  var back = returnTo || document.activeElement;
  scrim.innerHTML = '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">' + title + '</div><div class="db">' + body + '</div><div class="df"><button class="btn primary" type="button" id="dlg-ok">' + okLabel + '</button><button class="btn" type="button" id="dlg-cancel">Cancel</button></div></div>';
  scrim.hidden = false; delete scrim.dataset.disk;
  function close(ok) { if (ok && onOk() === false) return; var restore = !ok; scrim.hidden = true; scrim.innerHTML = ''; if (restore && back && document.contains(back)) back.focus(); else if (!scrim.innerHTML && document.activeElement === document.body && back && document.contains(back)) back.focus(); }
  $('#dlg-ok').onclick = function () { close(true); }; $('#dlg-cancel').onclick = function () { close(false); };
  scrim.onkeydown = function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); } if (e.key === 'Tab') { var f = $$('select, input, textarea, button', scrim).filter(function (z) { return !z.disabled; }), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } };
  ($('input[type=radio]:checked', scrim) || $('select, input, textarea', scrim) || $('#dlg-ok')).focus();
}
document.addEventListener('keydown', function (e) {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && S.undo && !e.target.closest('#pb-p, #pb-a, .scrim')) {
    e.preventDefault(); M = JSON.parse(S.undo); S.undo = null; S.tries = {}; S.draw = null; var fid = S.undoFocus; S.sel = fid && M.objs[fid] ? fid : null; S.area = null; render();
    var el = (fid && objEl(fid)) || page.querySelector('[data-b]'); el.focus(); say('Undone.'); status('Undone.');
  }
});

render();
page.querySelector('[data-b="b3"]').focus();
window.__qe = { M: function () { return M; }, S: function () { return S; }, xml: xmlItem };
})();
