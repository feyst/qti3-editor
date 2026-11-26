(function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function svg(id) { return '<svg class="i" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
function byId(id) { return document.getElementById(id); }
var page = $('#page'), win = $('#win');
var LAST = { t: '', at: 0 };
function say(t) { LAST.t = t; LAST.at = Date.now(); var l = $('#live'); l.textContent = ''; setTimeout(function () { l.textContent = t; }, 30); }
function status(t) { $('#sb-msg').textContent = t; }
function tell(t) { say(t); status(t); }
var DONE = {}; function done(k) { DONE[k] = 1; $$('#path li').forEach(function (l) { l.classList.toggle('done', !!DONE[l.dataset.s]); }); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

/* ================= pictures in the package (drawn here so the prototype has no external files) ================= */
var PKG = {
  'plant.svg': { w: 600, h: 380, kind: 'bg', about: 'Drawing of a whole plant' },
  'germination.svg': { w: 600, h: 220, kind: 'bg', about: 'Four drawings of a bean' },
  'room.svg': { w: 600, h: 340, kind: 'bg', about: 'Drawing of a room' },
  'sun.svg': { w: 48, h: 48, kind: 'piece', about: 'Small picture' },
  'drop.svg': { w: 48, h: 48, kind: 'piece', about: 'Small picture' },
  'air.svg': { w: 48, h: 48, kind: 'piece', about: 'Small picture' },
  'potplant.svg': { w: 60, h: 80, kind: 'piece', about: 'Small picture' }
};
var INK = '#55524C', GRN = '#3F6B35', LEAF = '#BFD3A8', SOIL = '#E4D9C6', SUN = '#EBCB6B', BRN = '#6B5B45';
function plantArt(x, base, top, flower) {
  var s = '<path d="M' + x + ' ' + base + 'V' + top + '" stroke="' + GRN + '" stroke-width="4" fill="none"/>';
  var m = (base + top) / 2;
  s += '<path d="M' + x + ' ' + (m + 14) + 'c-18-22-46-24-62-16c16 16 42 22 62 16zM' + x + ' ' + (m - 6) + 'c18-22 46-24 62-16c-16 16-42 22-62 16z" fill="' + LEAF + '" stroke="' + GRN + '" stroke-width="2"/>';
  if (flower) { for (var i = 0; i < 6; i++) s += '<circle cx="' + (x + 15 * Math.cos(i * 1.047)).toFixed(1) + '" cy="' + (top - 14 + 15 * Math.sin(i * 1.047)).toFixed(1) + '" r="10" fill="#F1E3A0" stroke="#8A6D1F" stroke-width="1.5"/>'; s += '<circle cx="' + x + '" cy="' + (top - 14) + '" r="8" fill="#E8A33D" stroke="#8A6D1F" stroke-width="1.5"/>'; }
  return s;
}
function rootsArt(x, y, k) { return '<path d="M' + x + ' ' + y + 'c-4 ' + 28 * k + '-30 ' + 38 * k + '-52 ' + 70 * k + 'M' + x + ' ' + y + 'c2 ' + 38 * k + ' 0 ' + 58 * k + ' 4 ' + 88 * k + 'M' + x + ' ' + y + 'c8 ' + 28 * k + ' 34 ' + 38 * k + ' 56 ' + 68 * k + '" stroke="' + BRN + '" stroke-width="2.5" fill="none"/>'; }
function sunArt(cx, cy, r) { var s = '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + SUN + '" stroke="#8A6D1F" stroke-width="2"/>'; for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; s += '<path d="M' + (cx + (r + 5) * Math.cos(a)).toFixed(1) + ' ' + (cy + (r + 5) * Math.sin(a)).toFixed(1) + 'L' + (cx + (r + 15) * Math.cos(a)).toFixed(1) + ' ' + (cy + (r + 15) * Math.sin(a)).toFixed(1) + '" stroke="#8A6D1F" stroke-width="2"/>'; } return s; }
function art(src) {
  if (src === 'plant.svg') return '<rect width="600" height="380" fill="#FBFAF7"/><rect y="262" width="600" height="118" fill="' + SOIL + '"/><path d="M0 262h600" stroke="' + BRN + '" stroke-width="2"/>' + sunArt(520, 62, 26) + '<path d="M300 262C298 220 302 170 300 118" stroke="' + GRN + '" stroke-width="5" fill="none"/><path d="M299 205C270 170 225 165 196 178C222 205 265 215 299 205z" fill="' + LEAF + '" stroke="' + GRN + '" stroke-width="2"/><path d="M301 180C330 145 380 140 408 152C382 180 338 192 301 180z" fill="' + LEAF + '" stroke="' + GRN + '" stroke-width="2"/>' + plantArt(300, 118, 118, true).replace(/<path[^>]*\/><path[^>]*\/>/, '') + rootsArt(300, 262, 1);
  if (src === 'germination.svg') return '<rect width="600" height="220" fill="#FBFAF7"/><rect y="130" width="600" height="90" fill="' + SOIL + '"/><path d="M0 130h600M150 0v220M300 0v220M450 0v220" stroke="' + BRN + '" stroke-width="1.5"/>' +
    plantArt(75, 150, 70, false) + rootsArt(75, 150, .5) +
    '<ellipse cx="225" cy="165" rx="17" ry="11" fill="#C9A77A" stroke="' + BRN + '" stroke-width="2"/>' +
    plantArt(375, 150, 60, true) + rootsArt(375, 150, .7) +
    '<ellipse cx="525" cy="160" rx="17" ry="11" fill="#C9A77A" stroke="' + BRN + '" stroke-width="2"/><path d="M525 171c2 12-4 20 0 32" stroke="' + BRN + '" stroke-width="2.5" fill="none"/>';
  if (src === 'room.svg') return '<rect width="600" height="340" fill="#FBFAF7"/><rect y="280" width="600" height="60" fill="' + SOIL + '"/><path d="M0 280h600" stroke="' + BRN + '" stroke-width="2"/><rect x="60" y="50" width="170" height="140" fill="#DCE9F2" stroke="' + INK + '" stroke-width="3"/><path d="M145 50v140M60 120h170" stroke="' + INK + '" stroke-width="2"/>' + sunArt(103, 86, 12) + '<rect x="46" y="190" width="198" height="12" fill="#CFC9BE" stroke="' + INK + '" stroke-width="2"/><rect x="290" y="214" width="124" height="10" fill="#CFC9BE" stroke="' + INK + '" stroke-width="2"/><path d="M300 224v56M404 224v56" stroke="' + INK + '" stroke-width="3"/><rect x="452" y="96" width="112" height="184" fill="#9C968A" stroke="' + INK + '" stroke-width="2"/><path d="M508 96v184M498 190h-6M518 190h6" stroke="' + INK + '" stroke-width="2"/>';
  if (src === 'sun.svg') return '<rect width="48" height="48" fill="#fff"/>' + sunArt(24, 24, 8).replace(/stroke-width="2"/g, 'stroke-width="1.5"');
  if (src === 'drop.svg') return '<rect width="48" height="48" fill="#fff"/><path d="M24 6C14 20 10 26 10 32a14 14 0 0 0 28 0C38 26 34 20 24 6z" fill="#A9C4D9" stroke="#3D5F78" stroke-width="2"/>';
  if (src === 'air.svg') return '<rect width="48" height="48" fill="#fff"/><path d="M12 34a8 8 0 0 1 2-15a10 10 0 0 1 19-2a9 9 0 0 1 3 17z" fill="#ECE9E2" stroke="' + INK + '" stroke-width="2"/><text x="24" y="30" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="600" fill="' + INK + '">CO₂</text>';
  if (src === 'potplant.svg') return '<path d="M14 52h32l-5 26H19z" fill="#C9805A" stroke="' + BRN + '" stroke-width="2"/><path d="M30 52V20" stroke="' + GRN + '" stroke-width="3"/><path d="M30 40c-10-10-20-8-24-4c8 6 16 8 24 4zM30 30c10-10 20-8 24-4c-8 6-16 8-24 4zM30 20c-6-8-4-14 0-18c4 4 6 10 0 18z" fill="' + LEAF + '" stroke="' + GRN + '" stroke-width="1.5"/>';
  return '';
}
function artSvg(src, x, y, w, h) { var p = PKG[src]; return '<svg class="art" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" viewBox="0 0 ' + p.w + ' ' + p.h + '" preserveAspectRatio="none">' + art(src) + '</svg>'; }
function thumb(src, w, h) { var p = PKG[src]; return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + p.w + ' ' + p.h + '" aria-hidden="true" focusable="false">' + art(src) + '</svg>'; }

/* ================= model =================
   M.blocks: ordered body: {k:'h2'|'p', id, html} or {k:'obj', id}.  M.objs[id]: one interaction.
   An area: {id, label, shape, pts:[[x,y]..], r, rx, ry, unit:'px'|'pct', placed, correct, matchMax, matchMin}.
   Geometry is kept in pixels of the picture as shown in the item; the unit only decides how coords are written. */
var M = { blocks: [], objs: {}, n: 0, rid: 0 };
var S = { sel: null, row: null, pen: null, penFocus: false, tries: {}, view: 'page', step: 10, grid: false, snap: false, zoom: 1, undo: null, drag: null, kbPoly: false, tried: false, lastBlock: null };
function uid(p) { M.n++; return p + M.n; }
function nextRid() { M.rid++; return M.rid === 1 ? 'RESPONSE' : 'RESPONSE_' + M.rid; }
function snap() { S.undo = JSON.stringify(M); }
var TYPES = {
  hotspot: { name: 'Click areas on a picture', icon: 'i-hotspot', qti: 'qti-hotspot-interaction', role: 'hotspot question', hint: 'Students click one or more areas.' },
  point: { name: 'Click a point on a picture', icon: 'i-point', qti: 'qti-select-point-interaction', role: 'click a point question', hint: 'Students click anywhere; you draw what counts as correct.' },
  gorder: { name: 'Put areas of a picture in order', icon: 'i-gorder', qti: 'qti-graphic-order-interaction', role: 'picture order question', hint: 'Students number the areas.' },
  gassoc: { name: 'Connect areas of a picture', icon: 'i-gassoc', qti: 'qti-graphic-associate-interaction', role: 'connect areas question', hint: 'Students draw lines between areas.' },
  ggap: { name: 'Drag pictures onto a picture', icon: 'i-ggap', qti: 'qti-graphic-gap-match-interaction', role: 'drag pictures question', hint: 'Students drag small pictures or labels to areas.' },
  pos: { name: 'Place an object on a picture', icon: 'i-pos', qti: 'qti-position-object-stage', role: 'place an object question', hint: 'Students drag one picture to the right spot.' }
};
var SHAPES = {
  rect: { name: 'Rectangle', icon: 'i-rect' }, circle: { name: 'Circle', icon: 'i-circle' }, poly: { name: 'Free shape', icon: 'i-poly' },
  default: { name: 'Whole picture', icon: 'i-default' }, ellipse: { name: 'Oval (outdated)', icon: 'i-ellipse' }
};
function isAreaType(o) { return o.type !== 'pos'; }
function hasNames(o) { return o.type !== 'point' && o.type !== 'pos'; }
function mkObj(type, src, alt, w) {
  var p = PKG[src];
  var o = { id: uid('o'), type: type, rid: type === 'pos' ? '' : nextRid(), prompt: '', pic: { src: src, alt: alt || '', w: w || p.w, h: Math.round((w || p.w) * p.h / p.w), as: 'img', lock: true },
    areas: [], pieces: [], objects: [], pairs: [], min: 0, max: 1, pick: 'one', part: false, maxSet: false, order: type === 'gorder' ? 'position' : 'listed', custom: [], keep10: false, w10: false, scale: true, unit: 'px',
    selLook: '', unselHidden: false, where: '', msgMin: '', msgMax: '', label: '', offer: null };
  if (type === 'gassoc' || type === 'ggap') { o.pick = 'pairs'; }
  return o;
}
function mkArea(o, placed) {
  var w = o.pic.w, h = o.pic.h, n = o.areas.length, off = (n % 4) * 20;
  M.an = (M.an || 0) + 1;
  return { id: 'A' + M.an, label: '', shape: 'rect', pts: [[Math.round(w * .4) + off, Math.round(h * .38) + off], [Math.round(w * .6) + off, Math.round(h * .62) + off]], r: 30, rx: 40, ry: 25,
    unit: o.unit, placed: !!placed, correct: false, matchMax: 1, matchMin: 0, group: [], tid: '', showhide: 'show', cp: null };
}
function addAreaObj(o, a) { var d = o.areas.filter(function (x) { return x.shape === 'default'; })[0]; if (d) o.areas.splice(o.areas.indexOf(d), 0, a); else o.areas.push(a); followMax(o); return a; }
function mkPiece(src) { M.pn = (M.pn || 0) + 1; return { id: 'P' + M.pn, kind: src ? 'img' : 'text', src: src || '', alt: '', text: src ? '' : 'Label', w: src ? PKG[src].w : 0, h: src ? PKG[src].h : 0, matchMax: 1, matchMin: 0, group: [], tid: '', showhide: 'show', objectLabel: '' }; }
function mkThing(o, src) { var p = PKG[src]; return { id: uid('t'), rid: nextRid(), src: src, alt: '', w: p.w, h: p.h, pos: [Math.round(o.pic.w / 2), Math.round(o.pic.h / 2)], tol: 30, placed: false, max: 1, min: 0, pick: 'one', anchor: null }; }
function items(o) { return o.type === 'pos' ? o.objects : o.areas; }
function item(o, id) { return items(o).filter(function (a) { return a.id === id; })[0]; }
function selItem(o) { return S.sel === o.id && S.row ? item(o, S.row) : null; }
/* ADR 0026 (with its correction) and ADR 0027 point 2: the limit follows until the author sets it. */
function followMax(o) {
  if (o.maxSet) return;
  if (o.type === 'ggap') o.max = o.areas.some(function (a) { return a.matchMax === 0; }) ? 0 : Math.max(1, o.areas.reduce(function (s, a) { return s + a.matchMax; }, 0));
  if (o.type === 'gassoc' && o.areas.every(function (a) { return a.matchMax === 1; })) o.max = Math.max(1, Math.floor(o.areas.length / 2));
}
function nameOf(o, a) { var i = items(o).indexOf(a) + 1; if (o.type === 'pos') return a.alt ? '“' + a.alt + '”' : 'object ' + i; if (o.type === 'point') return 'correct point ' + i; return a.label.trim() ? '“' + a.label.trim() + '”' : 'area ' + i; }

/* ================= geometry ================= */
function bbox(a, o) {
  if (a.shape === 'default') return [0, 0, o.pic.w, o.pic.h];
  if (a.shape === 'circle') return [a.pts[0][0] - a.r, a.pts[0][1] - a.r, a.pts[0][0] + a.r, a.pts[0][1] + a.r];
  if (a.shape === 'ellipse') return [a.pts[0][0] - a.rx, a.pts[0][1] - a.ry, a.pts[0][0] + a.rx, a.pts[0][1] + a.ry];
  var xs = a.pts.map(function (p) { return p[0]; }), ys = a.pts.map(function (p) { return p[1]; });
  return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
}
function centre(a, o) { if (a.pos) return a.pos; var b = bbox(a, o); if (a.shape === 'poly') { var sx = 0, sy = 0; a.pts.forEach(function (p) { sx += p[0]; sy += p[1]; }); return [Math.round(sx / a.pts.length), Math.round(sy / a.pts.length)]; } return [Math.round((b[0] + b[2]) / 2), Math.round((b[1] + b[3]) / 2)]; }
/* the points a person can move: rectangle = 2 corners, circle = centre + a point on the edge, free shape = its corners */
function apts(a) {
  var p = [];
  if (a.shape === 'rect' || a.shape === 'poly') p = a.pts.slice();
  else if (a.shape === 'circle') p = [a.pts[0], [a.pts[0][0] + a.r, a.pts[0][1]]];
  else if (a.shape === 'ellipse') p = [a.pts[0], [a.pts[0][0] + a.rx, a.pts[0][1]], [a.pts[0][0], a.pts[0][1] + a.ry]];
  if (a.cp) p.push(a.cp);   /* select point: the correct point is one more point you can move */
  return p;
}
function isCp(a, i) { return !!a.cp && i === apts(a).length - 1; }
function ptName(a, i) { if (isCp(a, i)) return 'correct point'; if (a.shape === 'rect') return i ? 'second corner' : 'first corner'; if (a.shape === 'circle') return i ? 'edge' : 'centre'; if (a.shape === 'ellipse') return ['centre', 'width', 'height'][i]; return 'point ' + (i + 1) + ' of ' + a.pts.length; }
function setPt(a, o, i, x, y) {
  x = clamp(Math.round(x), 0, o.pic.w); y = clamp(Math.round(y), 0, o.pic.h);
  if (isCp(a, i)) { a.cp = [x, y]; return; }
  if (a.shape === 'circle' && i === 1) { a.r = clamp(Math.round(Math.hypot(x - a.pts[0][0], y - a.pts[0][1])), 3, Math.max(o.pic.w, o.pic.h)); return; }
  if (a.shape === 'ellipse' && i === 1) { a.rx = Math.max(3, Math.abs(x - a.pts[0][0])); return; }
  if (a.shape === 'ellipse' && i === 2) { a.ry = Math.max(3, Math.abs(y - a.pts[0][1])); return; }
  a.pts[i] = [x, y];
}
function moveArea(a, o, dx, dy) {
  if (a.pos) { a.pos = [clamp(a.pos[0] + dx, 0, o.pic.w), clamp(a.pos[1] + dy, 0, o.pic.h)]; return; }
  if (a.shape === 'default') return;
  var b = bbox(a, o); dx = clamp(dx, -b[0], o.pic.w - b[2]); dy = clamp(dy, -b[1], o.pic.h - b[3]);
  a.pts = a.pts.map(function (p) { return [p[0] + dx, p[1] + dy]; });
  if (a.cp) a.cp = [a.cp[0] + dx, a.cp[1] + dy];
}
function resizeArea(a, o, dx, dy) {
  if (a.pos) { a.tol = clamp(a.tol + (dx || -dy), 3, 300); return true; }
  if (a.shape === 'rect') { var b = bbox(a, o); a.pts = [[b[0], b[1]], [clamp(b[2] + dx, b[0] + 4, o.pic.w), clamp(b[3] + dy, b[1] + 4, o.pic.h)]]; return true; }
  if (a.shape === 'circle') { a.r = clamp(a.r + (dx || -dy), 3, Math.max(o.pic.w, o.pic.h)); return true; }
  if (a.shape === 'ellipse') { a.rx = Math.max(3, a.rx + dx); a.ry = Math.max(3, a.ry + dy); return true; }
  return false;
}
function pct(v, total) { return Math.round(v / total * 100); }
function snapUnit(a, o) { if (a.unit !== 'pct' || a.pos) return; var w = o.pic.w, h = o.pic.h, m = Math.min(w, h); a.pts = a.pts.map(function (p) { return [Math.round(pct(p[0], w) * w / 100), Math.round(pct(p[1], h) * h / 100)]; }); a.r = Math.max(1, pct(a.r, m)) * m / 100; a.rx = Math.max(1, pct(a.rx, w)) * w / 100; a.ry = Math.max(1, pct(a.ry, h)) * h / 100; }
function coords(a, o) {
  var w = o.pic.w, h = o.pic.h, u = a.unit === 'pct';
  var X = function (v) { return u ? pct(v, w) + '%' : String(Math.round(v)); }, Y = function (v) { return u ? pct(v, h) + '%' : String(Math.round(v)); }, R = function (v) { return u ? Math.max(1, pct(v, Math.min(w, h))) + '%' : String(Math.round(v)); };
  if (a.shape === 'default') return '0,0,100%,100%';   /* ADR 0011, COORDS-01 */
  if (a.shape === 'circle') return [X(a.pts[0][0]), Y(a.pts[0][1]), R(a.r)].join(',');
  if (a.shape === 'ellipse') return [X(a.pts[0][0]), Y(a.pts[0][1]), u ? Math.max(1, pct(a.rx, w)) + '%' : Math.round(a.rx), u ? Math.max(1, pct(a.ry, h)) + '%' : Math.round(a.ry)].join(',');
  if (a.shape === 'rect') { var b = bbox(a, o); return [X(b[0]), Y(b[1]), X(b[2]), Y(b[3])].join(','); }
  return a.pts.concat([a.pts[0]]).map(function (p) { return X(p[0]) + ',' + Y(p[1]); }).join(',');   /* poly: first point repeated as last */
}
function describe(a, o) {
  if (a.pos) return a.placed ? 'Correct place ' + a.pos[0] + ', ' + a.pos[1] + ' · within ' + a.tol + ' px' : 'Not placed yet';
  var b = bbox(a, o), t;
  if (a.shape === 'default') t = 'Whole picture';
  else if (a.shape === 'circle') t = 'Circle around ' + a.pts[0][0] + ', ' + a.pts[0][1] + ' · radius ' + Math.round(a.r);
  else if (a.shape === 'ellipse') t = 'Oval around ' + a.pts[0][0] + ', ' + a.pts[0][1] + ' · ' + Math.round(a.rx * 2) + ' wide, ' + Math.round(a.ry * 2) + ' high';
  else if (a.shape === 'rect') t = 'Rectangle from ' + b[0] + ', ' + b[1] + ' · ' + (b[2] - b[0]) + ' wide, ' + (b[3] - b[1]) + ' high';
  else t = 'Free shape with ' + a.pts.length + ' points, from ' + b[0] + ', ' + b[1] + ' to ' + b[2] + ', ' + b[3];
  if (!a.placed) return 'Not drawn yet';
  return t + (a.cp ? ' · correct point ' + a.cp[0] + ', ' + a.cp[1] : '');
}
function hit(a, o, x, y) {
  if (a.shape === 'default') return true;
  if (a.shape === 'circle') return Math.hypot(x - a.pts[0][0], y - a.pts[0][1]) <= a.r;
  if (a.shape === 'ellipse') return Math.pow((x - a.pts[0][0]) / a.rx, 2) + Math.pow((y - a.pts[0][1]) / a.ry, 2) <= 1;
  if (a.shape === 'rect') { var b = bbox(a, o); return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]; }
  var inside = false, p = a.pts;
  for (var i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
  return inside;
}
function convert(a, o, shape) {
  var b = bbox(a, o), cx = Math.round((b[0] + b[2]) / 2), cy = Math.round((b[1] + b[3]) / 2), bw = b[2] - b[0], bh = b[3] - b[1];
  if (a.shape === 'default') { b = [Math.round(o.pic.w * .3), Math.round(o.pic.h * .3), Math.round(o.pic.w * .7), Math.round(o.pic.h * .7)]; cx = Math.round(o.pic.w / 2); cy = Math.round(o.pic.h / 2); bw = b[2] - b[0]; bh = b[3] - b[1]; }
  if (shape === 'rect') a.pts = [[b[0], b[1]], [b[2], b[3]]];
  else if (shape === 'circle') { a.pts = [[cx, cy]]; a.r = Math.max(5, Math.round(Math.min(bw, bh) / 2)); }
  else if (shape === 'ellipse') { a.pts = [[cx, cy]]; a.rx = Math.max(5, Math.round(bw / 2)); a.ry = Math.max(5, Math.round(bh / 2)); }
  else if (shape === 'poly') {
    if (a.shape === 'circle' || a.shape === 'ellipse') { var rx = a.shape === 'circle' ? a.r : a.rx, ry = a.shape === 'circle' ? a.r : a.ry; a.pts = [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return [clamp(Math.round(cx + rx * Math.cos(i * Math.PI / 4)), 0, o.pic.w), clamp(Math.round(cy + ry * Math.sin(i * Math.PI / 4)), 0, o.pic.h)]; }); }
    else if (a.shape !== 'poly') a.pts = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]];
  }
  a.shape = shape; a.placed = true;
  if (shape === 'default') { o.areas.splice(o.areas.indexOf(a), 1); o.areas.push(a); }   /* HOT-01: always last */
  snapUnit(a, o);
  if (a.cp && !hit(a, o, a.cp[0], a.cp[1])) a.cp = interior(a, o);
}
/* a point that is certainly inside the area (the middle of a concave free shape can lie outside it) */
function interior(a, o) {
  var c = centre(a, o); if (hit(a, o, c[0], c[1])) return c;
  var b = bbox(a, o), best = null, bd = 1e9;
  for (var x = b[0]; x <= b[2]; x += 4) for (var y = b[1]; y <= b[3]; y += 4) if (hit(a, o, x, y)) { var d = Math.hypot(x - c[0], y - c[1]); if (d < bd) { bd = d; best = [Math.round(x), Math.round(y)]; } }
  return best || c;
}
/* ADR 0027 point 5: areas, correct points and objects follow the picture. A circle scales with the smaller factor;
   when width and height change differently it becomes a free shape (never an oval, which is outdated). */
function scaleAll(o, kx, ky) {
  var free = Math.abs(kx - ky) > 0.005, k = Math.min(kx, ky), turned = 0;
  o.areas.forEach(function (a) {
    if (free && a.shape === 'circle') { convert(a, o, 'poly'); turned++; }
    a.pts = a.pts.map(function (q) { return [Math.round(q[0] * kx), Math.round(q[1] * ky)]; });
    a.r = Math.max(3, Math.round(a.r * k)); a.rx = Math.max(3, Math.round(a.rx * kx)); a.ry = Math.max(3, Math.round(a.ry * ky));
    if (a.cp) a.cp = [Math.round(a.cp[0] * kx), Math.round(a.cp[1] * ky)];
  });
  o.objects.forEach(function (t) { t.pos = [Math.round(t.pos[0] * kx), Math.round(t.pos[1] * ky)]; t.tol = Math.max(3, Math.round(t.tol * k)); });
  return turned;
}
function shapeEl(a, o, cls, extra) {
  var at = ' class="' + cls + '"' + (extra || '');
  if (a.shape === 'default') return '<rect x="3" y="3" width="' + (o.pic.w - 6) + '" height="' + (o.pic.h - 6) + '"' + at + '/>';
  if (a.shape === 'circle') return '<circle cx="' + a.pts[0][0] + '" cy="' + a.pts[0][1] + '" r="' + a.r + '"' + at + '/>';
  if (a.shape === 'ellipse') return '<ellipse cx="' + a.pts[0][0] + '" cy="' + a.pts[0][1] + '" rx="' + a.rx + '" ry="' + a.ry + '"' + at + '/>';
  if (a.shape === 'rect') { var b = bbox(a, o); return '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + (b[2] - b[0]) + '" height="' + (b[3] - b[1]) + '"' + at + '/>'; }
  return '<polygon points="' + a.pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' ') + '"' + at + '/>';
}
/* the order the areas are written in the item = the order a keyboard user tabs through them */
/* The order in which the areas are written = the order a keyboard or screen-reader student meets them.
   'position': rows of the picture from top to bottom, inside a row from left to right. Two areas are in the same
   row when their middles differ less in height than the tolerance (half the average area height, at least 10 px).
   Ties: the order of the list. "Whole picture" is always written last (HOT-01). */
function posSort(o) {
  var list = o.areas.filter(function (a) { return a.shape !== 'default'; }), hs = list.map(function (a) { var b = bbox(a, o); return b[3] - b[1]; });
  var tol = Math.max(10, hs.reduce(function (t, v) { return t + v; }, 0) / (hs.length || 1) / 2);
  var es = list.map(function (a, i) { return { a: a, c: centre(a, o), i: i }; }).sort(function (p, q) { return p.c[1] - q.c[1] || p.c[0] - q.c[0] || p.i - q.i; });
  var bands = [], cur = null, out = [];
  es.forEach(function (e) { if (!cur || e.c[1] - cur.y > tol) { cur = { y: e.c[1], es: [] }; bands.push(cur); } cur.es.push(e); });
  bands.forEach(function (b) { b.es.sort(function (p, q) { return p.c[0] - q.c[0] || p.i - q.i; }).forEach(function (e) { out.push(e.a); }); });
  return out;
}
function docOrder(o) {
  var real = o.areas.filter(function (a) { return a.shape !== 'default'; }), list;
  if (o.order === 'position') list = posSort(o);
  else if (o.order === 'custom') { list = o.custom.map(function (id) { return real.filter(function (a) { return a.id === id; })[0]; }).filter(Boolean); real.forEach(function (a) { if (list.indexOf(a) < 0) list.push(a); }); }
  else list = real;
  return list.concat(o.areas.filter(function (a) { return a.shape === 'default'; }));
}
/* graphic order: the correct order is the order of the rows; with "Only some" the first max rows */
function keyOf(o) { var ids = o.areas.map(function (a) { return a.id; }); return o.part ? ids.slice(0, o.max) : ids; }
/* AUTH-10: the written order starts with the correct order */
function auth10(o) { if (o.type !== 'gorder' || o.keep10) return false; var k = keyOf(o), d = docOrder(o); return k.length >= 2 && k.every(function (id, i) { return d[i] && d[i].id === id; }); }
/* a fixed mixed order that never starts like the key: rows 2, 4, 6 … then 1, 3, 5 … */
function mixOrder(o) { var k = o.areas.filter(function (a) { return a.shape !== 'default'; }).map(function (a) { return a.id; }), m = [], i; for (i = 1; i < k.length; i += 2) m.push(k[i]); for (i = 0; i < k.length; i += 2) m.push(k[i]); o.custom = m; o.order = 'custom'; }
var W10 = 'Warning: students who use the keyboard or a screen reader now meet the areas in the correct order. Open Accessibility and choose Mix the order.';
function flag10(o) {
  var now = auth10(o);
  if (now && !o.w10) setTimeout(function () { var cur = M.objs[o.id]; if (!cur || !auth10(cur)) return; var base = Date.now() - LAST.at < 500 && LAST.t.indexOf('Warning: students who') < 0 ? LAST.t + ' ' : ''; tell(base + W10); }, 70);
  o.w10 = now;
}
function shapeFor(n) { return n === 1 ? 'circle' : n === 2 ? 'rectangle' : 'free shape with ' + n + ' corners'; }

/* ================= rendering: page ================= */
function focusKey() { var a = document.activeElement; if (!a || a === document.body || !a.id) return null; var k = { id: a.id }; try { k.s = a.selectionStart; k.e = a.selectionEnd; } catch (e) {} return k; }
function restoreFocus(k) { if (!k) return; var el = byId(k.id); if (el && el !== document.activeElement) { S.keepPen = true; el.focus(); S.keepPen = false; if (k.s != null && el.setSelectionRange) try { el.setSelectionRange(k.s, k.e); } catch (e) {} } }
function render() {
  var k = focusKey();
  page.innerHTML = M.blocks.map(function (b) {
    if (b.k === 'obj') return objHtml(M.objs[b.id]);
    return '<' + b.k + ' class="blk" id="' + b.id + '" data-b="' + b.id + '" contenteditable="true">' + b.html + '</' + b.k + '>';
  }).join('');
  renderCtx(); renderProps(); renderProblems(); checkPaths();
  restoreFocus(k);
  Object.keys(M.objs).forEach(function (id) { flag10(M.objs[id]); });
}
function objLabel(o) {
  var t = TYPES[o.type], n = items(o).length;
  return t.name + ', picture: ' + (o.pic.alt || 'not described yet') + ', ' + n + (o.type === 'pos' ? ' object' : o.type === 'point' ? ' correct area' : ' area') + (n === 1 ? '' : 's') + ', ' + keySummaryPlain(o);
}
function objHtml(o) {
  if (S.tries[o.id]) return tryHtml(o);
  var t = TYPES[o.type], pr = problemsOf(o).filter(function (p) { return p.sev !== 'h'; }), err = pr.some(function (p) { return p.sev === 'e'; }), z = S.zoom;
  var h = '<div class="obj' + (S.sel === o.id ? ' is-sel' : '') + '" id="obj-' + o.id + '" data-obj="' + o.id + '" tabindex="0" role="group" aria-roledescription="' + t.role + '" aria-label="' + esc(objLabel(o)) + '">';
  h += '<span class="otab" aria-hidden="true">' + svg(t.icon) + esc(t.name) + '</span>';
  if (pr.length) h += '<span class="flag' + (err ? ' err' : '') + '" aria-hidden="true">' + svg(err ? 'i-error' : 'i-warn') + pr.length + (pr.length === 1 ? ' problem' : ' problems') + '</span>';
  if (o.type !== 'pos') h += '<div class="prompt ph" id="pr-' + o.id + '" data-prompt="' + o.id + '" contenteditable="true" role="textbox" aria-label="Question or instruction" data-ph="Question or instruction (optional prompt)">' + esc(o.prompt) + '</div>';
  h += '<div class="pic' + (z > 1 ? ' zoomed' : '') + '" id="pic-' + o.id + '" data-pic="' + o.id + '" tabindex="0" role="application" aria-roledescription="picture with a pen" aria-label="' + esc('Picture: ' + (o.pic.alt || o.pic.src) + '. Pen.') + '" aria-describedby="hint-' + o.id + '"><svg viewBox="0 0 ' + o.pic.w + ' ' + o.pic.h + '" width="' + Math.round(o.pic.w * z) + '" height="' + Math.round(o.pic.h * z) + '" aria-hidden="true" focusable="false">' + picInner(o) + '</svg></div>';
  h += '<div class="penbar"><span class="pos" id="pp-' + o.id + '">' + penPos(o) + '</span><span class="hint" id="hint-' + o.id + '">' + hint(o) + '</span>' +
    '<label>Step <select id="step-' + o.id + '" data-step="1">' + [20, 10, 5, 1].map(function (v) { return '<option value="' + v + '"' + (S.step === v ? ' selected' : '') + '>' + v + ' px</option>'; }).join('') + '</select></label>' +
    '<label><input type="checkbox" id="snap-' + o.id + '" data-snaptoggle="1"' + (S.snap ? ' checked' : '') + '>Snap to step</label>' +
    '<label><input type="checkbox" id="grid-' + o.id + '" data-gridtoggle="1"' + (S.grid ? ' checked' : '') + '>Grid</label>' +
    '<label>Zoom <select id="zoom-' + o.id + '" data-zoom="1">' + [1, 1.5, 2].map(function (v) { return '<option value="' + v + '"' + (S.zoom === v ? ' selected' : '') + '>' + v * 100 + '%</option>'; }).join('') + '</select></label></div>';
  h += '<div id="rows-' + o.id + '">' + rowsHtml(o) + '</div>';
  h += '<div id="foot-' + o.id + '">' + footHtml(o) + '</div>';
  return h + '</div>';
}
function penPos(o) { var p = S.pen && S.pen.o === o.id ? S.pen : null; return p ? p.x + ', ' + p.y : '– , –'; }
function hint(o) {
  var pen = S.pen && S.pen.o === o.id ? S.pen : null, a = selItem(o);
  if (pen && pen.mode === 'draw') { var n = pen.pts.length; return '<b>' + n + (n === 1 ? ' point' : ' points') + '.</b> Enter (or double-click) now makes a <b>' + shapeFor(n) + '</b>. Space or a click adds a point · Backspace takes one back · Esc cancels.'; }
  if (pen && pen.mode === 'point' && a) return '<b>' + esc(nameOf(o, a)) + ', ' + ptName(a, pen.pi) + '.</b> Arrows move this point' + (a.shape === 'poly' && !isCp(a, pen.pi) ? ' · Insert adds a point after it · Delete removes it' : '') + ' · Home: the whole area · Enter when done.';
  if (pen && pen.mode === 'area' && a) return '<b>' + esc(nameOf(o, a)) + '.</b> Arrows move it · Shift+arrows ' + (a.pos ? 'change how close counts as correct' : a.shape === 'poly' ? 'do nothing on a free shape' : 'resize it') + (a.pos ? '' : ' · Page Down steps through its points' + (a.cp ? ' · T: its correct point' : '')) + ' · Enter when done.';
  if (o.type === 'pos') return 'Drag the object to its correct place, or press F2 in its row: arrows move it, Shift+arrows change how close counts as correct. On the picture, T puts it at the pen.';
  if (o.type === 'point') return 'Double-click (or T) = the correct point with a circle around it · drag = rectangle · click corner by corner = free shape. Keyboard: arrows move the pen, T puts the correct point, 1–9 picks an area.';
  return 'Drag = rectangle · click corner by corner = free shape · double-click = circle. Keyboard: arrows move the pen (Shift = 5 steps, Ctrl = 1 pixel), Space puts a point, Enter finishes, 1–9 picks an area.';
}
function picInner(o) {
  var w = o.pic.w, h = o.pic.h, s = artSvg(o.pic.src, 0, 0, w, h), pen = S.pen && S.pen.o === o.id ? S.pen : null, sel = selItem(o), i;
  var shown = function (a) { return a.placed || o.areas.length === 1; };   /* only the placeholder of a new question is shown before it is drawn */
  if (S.grid) { var g = '', gs = S.step < 10 ? 10 : S.step; for (i = gs; i < w; i += gs) g += 'M' + i + ' 0V' + h; for (i = gs; i < h; i += gs) g += 'M0 ' + i + 'H' + w; s += '<path class="gridl" d="' + g + '"/>'; }
  if (o.type === 'pos') {
    o.objects.forEach(function (t, n) {
      var ax = t.anchor ? t.anchor[0] : Math.round(t.w / 2), ay = t.anchor ? t.anchor[1] : Math.round(t.h / 2);
      if (t.placed) s += '<circle class="tol" cx="' + t.pos[0] + '" cy="' + t.pos[1] + '" r="' + t.tol + '"/>';
      s += '<g class="pobj' + (sel === t ? ' cur' : '') + '" data-ob="' + t.id + '">' + artSvg(t.src, t.pos[0] - ax, t.pos[1] - ay, t.w, t.h) + '<rect class="pfr" x="' + (t.pos[0] - ax) + '" y="' + (t.pos[1] - ay) + '" width="' + t.w + '" height="' + t.h + '"/></g>';
      if (t.placed) s += cross(t.pos[0], t.pos[1]);
      s += badge(t.pos[0] - ax, t.pos[1] - ay, n + 1, t.placed ? 'ok' : 'unplaced');
    });
  } else {
    o.areas.slice().reverse().forEach(function (a) {   /* first in the list lies on top: the first area wins where areas overlap */
      if (!shown(a)) return;
      var cls = 'ar' + (a.correct && o.type === 'hotspot' ? ' ok' : '') + (sel === a ? ' cur' : '') + (!a.placed ? ' unplaced' : '') + (o.type === 'point' ? ' map ok' : '') + (a.shape === 'default' ? ' whole' : '');
      s += shapeEl(a, o, cls, ' data-a="' + a.id + '"');
    });
    if (o.areas.length === 1 && !o.areas[0].placed) { var c0 = centre(o.areas[0], o); s += '<text class="phtxt" x="' + c0[0] + '" y="' + (c0[1] + 4) + '" text-anchor="middle">not drawn yet: draw it anywhere</text>'; }
    if (o.type === 'gassoc') o.pairs.forEach(function (p) { var a = item(o, p[0]), b = item(o, p[1]); if (a && b) { var ca = centre(a, o), cb = centre(b, o); s += '<line class="pairl" x1="' + ca[0] + '" y1="' + ca[1] + '" x2="' + cb[0] + '" y2="' + cb[1] + '"/>'; } });
    if (o.type === 'ggap') o.areas.forEach(function (a) { var ps = o.pairs.filter(function (p) { return p[1] === a.id; }); ps.forEach(function (p, k) { var pc = o.pieces.filter(function (x) { return x.id === p[0]; })[0], c = centre(a, o); if (pc && pc.kind === 'img') s += '<g opacity=".8" pointer-events="none">' + artSvg(pc.src, c[0] - 14 + k * 10, c[1] - 14, 28, 28) + '</g>'; else if (pc) s += '<text pointer-events="none" x="' + c[0] + '" y="' + (c[1] + 4 + k * 12) + '" text-anchor="middle" font-size="12" font-family="sans-serif" fill="#2B6631">' + esc(pc.text) + '</text>'; }); });
    o.areas.forEach(function (a, n) { if (!shown(a)) return; var b = bbox(a, o), c = a.shape === 'poly' ? a.pts[0] : a.shape === 'circle' || a.shape === 'ellipse' ? [a.pts[0][0] - 9, b[1]] : [b[0], b[1]]; s += badge(clamp(c[0], 0, w - 18), clamp(c[1], 0, h - 16), n + 1, a.correct && o.type === 'hotspot' ? 'ok' : !a.placed ? 'unplaced' : ''); if (a.cp && a.placed) s += cross(a.cp[0], a.cp[1]); });
    if (sel && sel.placed && pen && (pen.mode === 'area' || pen.mode === 'point')) {
      if (sel.shape === 'poly') sel.pts.forEach(function (p, n) { var q = sel.pts[(n + 1) % sel.pts.length]; s += '<circle class="mid" data-m="' + n + '" cx="' + (p[0] + q[0]) / 2 + '" cy="' + (p[1] + q[1]) / 2 + '" r="4"/>'; });
      apts(sel).forEach(function (p, n) { var on = pen.mode === 'point' && pen.pi === n; s += isCp(sel, n) ? '<circle class="hd cph' + (on ? ' on' : '') + '" data-h="' + n + '" cx="' + p[0] + '" cy="' + p[1] + '" r="7"/>' : '<rect class="hd' + (on ? ' on' : '') + '" data-h="' + n + '" x="' + (p[0] - 5) + '" y="' + (p[1] - 5) + '" width="10" height="10"/>'; });
    }
  }
  if (pen && pen.mode === 'draw') {
    var pts = pen.pts.concat([[pen.x, pen.y]]);
    if (pen.pts.length === 1) s += '<rect class="rub" x="' + Math.min(pts[0][0], pts[1][0]) + '" y="' + Math.min(pts[0][1], pts[1][1]) + '" width="' + Math.abs(pts[1][0] - pts[0][0]) + '" height="' + Math.abs(pts[1][1] - pts[0][1]) + '"/>';
    else if (pen.pts.length > 1) s += '<polygon class="rub" points="' + pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' ') + '"/>';
    pen.pts.forEach(function (p) { s += '<circle class="rubpt" cx="' + p[0] + '" cy="' + p[1] + '" r="3.5"/>'; });
  }
  if (S.drag && S.drag.kind === 'new' && S.drag.moved && S.drag.o === o.id) { var d = S.drag; s += '<rect class="rub" x="' + Math.min(d.start[0], d.cur[0]) + '" y="' + Math.min(d.start[1], d.cur[1]) + '" width="' + Math.abs(d.cur[0] - d.start[0]) + '" height="' + Math.abs(d.cur[1] - d.start[1]) + '"/>'; }
  if (pen && S.penFocus && (pen.mode === 'free' || pen.mode === 'draw')) s += '<g class="pen"><line x1="' + pen.x + '" y1="0" x2="' + pen.x + '" y2="' + h + '"/><line x1="0" y1="' + pen.y + '" x2="' + w + '" y2="' + pen.y + '"/><circle cx="' + pen.x + '" cy="' + pen.y + '" r="5"/></g>';
  return s;
}
function cross(x, y) { return '<g class="cpt"><circle cx="' + x + '" cy="' + y + '" r="4"/><path d="M' + (x - 8) + ' ' + y + 'h16M' + x + ' ' + (y - 8) + 'v16"/></g>'; }
function badge(x, y, n, cls) { return '<g class="bdg ' + cls + '"><rect x="' + x + '" y="' + y + '" width="18" height="16"/><text x="' + (x + 9) + '" y="' + (y + 12) + '" text-anchor="middle">' + n + '</text></g>'; }
function updPic(o) { var pe = byId('pic-' + o.id), el = pe && pe.firstElementChild; if (!el || S.tries[o.id]) return; el.innerHTML = picInner(o); var hp = byId('hint-' + o.id); if (hp) hp.innerHTML = hint(o); var pp = byId('pp-' + o.id); if (pp) pp.textContent = penPos(o); }
function penScroll(o, x, y) { var pe = byId('pic-' + o.id); if (!pe || S.zoom === 1) return; x *= S.zoom; y *= S.zoom; if (x < pe.scrollLeft + 20 || x > pe.scrollLeft + pe.clientWidth - 20) pe.scrollLeft = x - pe.clientWidth / 2; if (y < pe.scrollTop + 20 || y > pe.scrollTop + pe.clientHeight - 20) pe.scrollTop = y - pe.clientHeight / 2; }
function updFoot(o) { var f = byId('foot-' + o.id); if (f && !S.tries[o.id]) f.innerHTML = footHtml(o); }
function updRows(o) { var r = byId('rows-' + o.id); if (r && !S.tries[o.id]) { var k = focusKey(); r.innerHTML = rowsHtml(o); restoreFocus(k); } }
function light(o) { flag10(o); updPic(o); updFoot(o); renderProblems(); checkPaths(); var ob = byId('obj-' + o.id); if (ob) ob.setAttribute('aria-label', objLabel(o)); $$('#rows-' + o.id + ' [data-info]').forEach(function (el) { var a = item(o, el.dataset.info); if (a) el.textContent = describe(a, o); }); if (!$('.props').contains(document.activeElement)) renderProps(); }

function rowBtns(o, a, n) {
  return '<button class="kbtn sq" type="button" id="pl-' + a.id + '" data-place="' + a.id + '" aria-label="' + esc((o.type === 'pos' ? 'Place ' : 'Shape ') + nameOf(o, a) + ' on the picture (F2)') + '">' + svg('i-pen') + '</button>' +
    '<button class="kbtn sq quiet" type="button" id="rm-' + a.id + '" data-menu="' + a.id + '" aria-haspopup="menu" aria-label="' + esc('More for ' + nameOf(o, a)) + '">' + svg('i-more') + '</button>';
}
function rowsHtml(o) {
  var h = '', sel = selItem(o);
  if (o.type === 'ggap') {
    h += '<div class="setlabel" id="pl-l-' + o.id + '">Pictures and labels students drag</div><ol class="rows" aria-labelledby="pl-l-' + o.id + '">' + o.pieces.map(function (p, n) {
      return '<li class="row" data-prow="' + p.id + '"><span class="gut">' + (p.kind === 'img' ? '<span class="thumb">' + thumb(p.src, 28, 28) + '</span>' : '<span class="pos" style="background:#6F6A60">T</span>') + '</span>' +
        '<input class="lab" id="plab-' + p.id + '" data-plab="' + p.id + '" value="' + esc(p.kind === 'img' ? p.alt : p.text) + '" placeholder="' + (p.kind === 'img' ? 'Describe this picture' : 'Label text') + '" aria-label="' + (p.kind === 'img' ? 'Description of picture ' + (n + 1) + ', ' + esc(p.src) : 'Text of label ' + (n + 1)) + '">' +
        '<span class="key"><button class="kbtn sq quiet" type="button" id="prm-' + p.id + '" data-pmenu="' + p.id + '" aria-haspopup="menu" aria-label="More for ' + esc(p.alt || p.text || 'picture ' + (n + 1)) + '">' + svg('i-more') + '</button></span></li>';
    }).join('') + '</ol><button class="kbtn" type="button" id="addp-' + o.id + '" data-addpiece="' + o.id + '">' + svg('i-plus') + 'Add picture…</button> <button class="kbtn" type="button" id="addt-' + o.id + '" data-addtext="' + o.id + '">' + svg('i-plus') + 'Add text label</button>';
  }
  var title = { hotspot: 'Areas students can click', point: 'Correct points, each with the area around it that counts (students never see the areas)', gorder: 'Areas, in the correct order', gassoc: 'Areas students can connect', ggap: 'Drop areas', pos: 'Objects students place' }[o.type];
  h += '<div class="setlabel" id="rl-' + o.id + '">' + title + '</div><ol class="rows" aria-labelledby="rl-' + o.id + '">';
  items(o).forEach(function (a, n) {
    var cls = 'row' + (a.correct && o.type === 'hotspot' ? ' correct' : '') + (sel === a ? ' focus-row' : '') + (!a.placed ? ' unplaced' : '');
    h += '<li class="' + cls + '" data-row="' + a.id + '"><span class="gut">';
    if (o.type === 'pos') h += '<span class="thumb">' + thumb(a.src, 21, 28) + '</span>';
    else h += '<span class="pos" aria-hidden="true">' + (n + 1) + '</span><button class="kbtn sq" type="button" id="sh-' + a.id + '" data-shape="' + a.id + '" aria-haspopup="menu" aria-label="' + esc('Shape of ' + nameOf(o, a) + ': ' + SHAPES[a.shape].name + (a.placed ? '' : ', not placed yet') + '. Change shape') + '">' + svg(SHAPES[a.shape].icon) + '</button>';
    h += '</span>';
    if (hasNames(o)) h += '<input class="lab" id="lab-' + a.id + '" data-lab="' + a.id + '" value="' + esc(a.label) + '" placeholder="Name this area (read to students who cannot see it)" aria-label="Name of area ' + (n + 1) + (o.type === 'gorder' ? ', position ' + (n + 1) + ' in the correct order' : '') + '" autocomplete="off">';
    else if (o.type === 'pos') h += '<span style="display:grid"><input class="lab" id="lab-' + a.id + '" data-lab="' + a.id + '" value="' + esc(a.alt) + '" placeholder="Describe this picture" aria-label="Description of object ' + (n + 1) + ', ' + esc(a.src) + '" autocomplete="off"><span class="rowinfo muted" data-info="' + a.id + '">' + describe(a, o) + '</span></span>';
    else h += '<span class="rowinfo" data-info="' + a.id + '">' + describe(a, o) + '</span>';
    h += '<span class="key">';
    if (!a.placed && o.type !== 'pos') h += '<span class="keytxt warn-t">not drawn yet</span>';
    if (o.type === 'hotspot') h += '<button class="kbtn ok" type="button" id="mc-' + a.id + '" data-mc="' + a.id + '" aria-pressed="' + !!a.correct + '">' + svg('i-check') + 'Mark correct<span class="sr">, ' + esc(nameOf(o, a)) + '</span></button>';
    if (o.type === 'point' && a.placed) h += '<span class="keytxt">counts as correct</span>';
    h += rowBtns(o, a, n) + '</span></li>';
  });
  h += '</ol>';
  if (o.offer) h += '<div class="offer" role="group" aria-label="More than one correct area"><span>Students can pick only one area, and “' + esc((item(o, o.offer) || {}).label || 'this area') + '” would be a second correct one.</span><button class="kbtn" type="button" id="of1-' + o.id + '" data-offer="more">Let students pick up to ' + (o.areas.filter(function (a) { return a.correct; }).length + 1) + '</button><button class="kbtn" type="button" id="of2-' + o.id + '" data-offer="replace">No, replace the correct area</button></div>';
  if (o.type === 'pos') h += '<button class="kbtn" type="button" id="add-' + o.id + '" data-addobj="' + o.id + '">' + svg('i-plus') + 'Add object…</button>';
  else h += '<button class="kbtn" type="button" id="add-' + o.id + '" data-add="' + o.id + '">' + svg('i-plus') + (o.type === 'point' ? 'Add a correct point' : 'Add area') + '</button>';
  if (o.type === 'gassoc' || o.type === 'ggap') h += gridHtml(o);
  return h;
}
function hasPair(o, a, b) { return o.pairs.some(function (p) { return (p[0] === a && p[1] === b) || (o.type === 'gassoc' && p[0] === b && p[1] === a); }); }
function gridHtml(o) {
  var rows = o.type === 'ggap' ? o.pieces : o.areas.slice(0, -1), cols = o.type === 'ggap' ? o.areas : o.areas.slice(1);
  if (!rows.length || !cols.length) return '';
  var nm = function (x, n, piece) { return piece ? (x.kind === 'img' ? x.alt : x.text) || 'picture ' + (n + 1) : x.label.trim() || 'area ' + (n + 1); };
  var first = true;
  var h = '<table class="grid" data-pgrid="' + o.id + '"><caption>Correct pairs' + (o.type === 'ggap' ? ' (what goes where)' : '') + '</caption><thead><tr><td></td>' + cols.map(function (c, n) { return '<th scope="col">' + esc(nm(c, o.type === 'ggap' ? n : n + 1)) + '</th>'; }).join('') + '</tr></thead><tbody>';
  rows.forEach(function (r, i) {
    h += '<tr><th scope="row">' + (o.type === 'ggap' && r.kind === 'img' ? thumb(r.src, 16, 16) + ' ' : '') + esc(nm(r, i, o.type === 'ggap')) + '</th>';
    cols.forEach(function (c, j) {
      if (o.type === 'gassoc' && j < i) { h += '<td class="na"></td>'; return; }
      var on = hasPair(o, r.id, c.id);
      h += '<td' + (on ? ' class="on"' : '') + '><input type="checkbox" id="pg-' + o.id + '-' + r.id + '-' + c.id + '" data-pair="' + r.id + '|' + c.id + '" data-rc="' + i + ',' + j + '"' + (on ? ' checked' : '') + ' tabindex="' + (first ? 0 : -1) + '" aria-label="' + esc(nm(r, i, o.type === 'ggap') + (o.type === 'ggap' ? ' goes on ' : ' connects with ') + nm(c, o.type === 'ggap' ? j : j + 1)) + '"></td>';
      first = false;
    });
    h += '</tr>';
  });
  return h + '</tbody></table>';
}
function pickText(o, what) { return o.pick === 'one' ? 'one ' + what : o.max === 0 ? 'any number of ' + what + 's' : (o.min ? o.min + ' to ' : 'up to ') + o.max + ' ' + what + 's'; }
function keySummaryPlain(o) { return keySummary(o).replace(/<[^>]+>/g, ''); }
function keySummary(o) {
  var n = o.areas.length, c = o.areas.filter(function (a) { return a.correct; }).length, un = o.areas.filter(function (a) { return !a.label.trim(); }).length;
  var names = hasNames(o) && un ? ' · <span class="warn-t">' + un + ' without a name</span>' : '';
  if (o.type === 'hotspot') return (c ? '<b>' + c + ' correct</b>' : '<span class="warn-t">No correct area yet</span>') + ' · students pick ' + pickText(o, 'area') + ' · ' + n + (n === 1 ? ' area' : ' areas') + names;
  if (o.type === 'point') return (n ? '<b>' + n + ' correct ' + (n === 1 ? 'point' : 'points') + '</b>, each with its area (not shown to students)' : '<span class="warn-t">No correct point yet: put it on the picture</span>') + ' · students click ' + pickText(o, 'point');
  if (o.type === 'gorder') return '<b>Correct order: ' + (o.part ? 'the first ' + o.max + ' rows' : 'as listed') + '</b> · students order ' + (o.part ? o.min + ' to ' + o.max + ' of the ' : 'all ') + n + ' areas' + (auth10(o) ? ' · <span class="warn-t">the keyboard order gives the answer away</span>' : '') + names;
  if (o.type === 'gassoc' || o.type === 'ggap') return (o.pairs.length ? '<b>' + o.pairs.length + ' correct ' + (o.pairs.length === 1 ? 'pair' : 'pairs') + '</b>' : '<span class="warn-t">No correct pairs yet: tick them in the grid</span>') + (o.type === 'ggap' ? ' · ' + o.pieces.length + ' to drag, ' + n + ' drop ' + (n === 1 ? 'area' : 'areas') : ' · ' + n + ' areas') + ' · students make ' + (o.max === 0 ? 'any number of pairs' : 'up to ' + o.max + (o.max === 1 ? ' pair' : ' pairs')) + names;
  var pl = o.objects.filter(function (t) { return t.placed; }).length;
  return (pl === o.objects.length ? '<b>Correct place set</b>' : '<span class="warn-t">' + (o.objects.length - pl) + ' not placed yet</span>') + ' · ' + o.objects.length + (o.objects.length === 1 ? ' object' : ' objects') + ' · close enough counts (the dotted ring)';
}
function footHtml(o) {
  return '<div class="ofoot"><span class="sum">' + keySummary(o) + '</span>' +
    (o.type === 'point' || o.type === 'pos' ? '<button class="kbtn quiet" type="button" id="sc-' + o.id + '" data-scoring="' + o.id + '">' + svg('i-score') + 'Points per area…</button>' : '') +
    '<button class="kbtn" type="button" id="try-' + o.id + '" data-try="' + o.id + '">' + svg('i-play') + 'Try it</button><button class="kbtn" type="button" id="done-' + o.id + '" data-done="' + o.id + '">Done</button></div>';
}
/* ================= selection ================= */
function objOf(el) { var x = el && el.closest && el.closest('[data-obj]'); return x ? M.objs[x.dataset.obj] : null; }
function select(oid, rowId) {
  if (S.sel === oid && S.row === rowId) return;
  var prev = S.sel; S.sel = oid; S.row = rowId || null;
  $$('.obj', page).forEach(function (el) { el.classList.toggle('is-sel', el.dataset.obj === oid); });
  $$('.row[data-row]', page).forEach(function (el) { el.classList.toggle('focus-row', !!rowId && el.dataset.row === rowId); });
  [prev, oid].forEach(function (id) { if (id && M.objs[id]) updPic(M.objs[id]); });
  renderCtx(); if (!$('.props').contains(document.activeElement)) renderProps();
}
function rowEl(a) { return byId('lab-' + a.id) || byId('pl-' + a.id); }
function focusRow(o, a) { select(o.id, a.id); var el = rowEl(a); if (el) el.focus(); }

/* ================= the pen ================= */
function penOf(o) { if (!S.pen || S.pen.o !== o.id) S.pen = { o: o.id, x: Math.round(o.pic.w / 2 / 10) * 10, y: Math.round(o.pic.h / 2 / 10) * 10, mode: 'free', pts: [], pi: -1 }; return S.pen; }
function focusPic(o) { S.keepPen = true; byId('pic-' + o.id).focus(); S.keepPen = false; S.penFocus = true; updPic(o); }
function toPen(o, a) {
  var pen = penOf(o); select(o.id, a.id); snap();
  if (!a.placed && !a.pos) { pen.mode = 'draw'; pen.pts = []; tell('Draw ' + nameOf(o, a) + ': arrows move the pen, Space puts a point, Enter finishes. 1 point makes a circle, 2 a rectangle, 3 or more a free shape.'); }
  else { pen.mode = 'area'; pen.pi = -1; tell(nameOf(o, a) + ': ' + describe(a, o) + '. Arrows move it' + (a.pos ? ', Shift+arrows change how close counts' : ', Shift+arrows resize it, Page Down steps through its points') + '. Enter when done.'); }
  focusPic(o);
}
function toDraw(o) { var pen = penOf(o); select(o.id, null); pen.mode = 'free'; pen.pts = []; focusPic(o); tell('Pen on the picture at ' + pen.x + ', ' + pen.y + '. Arrows move it, Space puts a point, Enter finishes: 1 point makes a circle, 2 a rectangle, 3 or more a free shape.'); }
function dropPoint(o, x, y, kb) {
  var pen = penOf(o);
  if (!kb && S.snap) { x = clamp(Math.round(x / S.step) * S.step, 0, o.pic.w); y = clamp(Math.round(y / S.step) * S.step, 0, o.pic.h); }
  if (o.type === 'pos') { var t = selItem(o) || o.objects[0]; if (!t) return; snap(); t.pos = [x, y]; t.placed = true; select(o.id, t.id); pen.mode = 'area'; light(o); tell(nameOf(o, t) + ' placed at ' + x + ', ' + y + '. This is its correct place.'); return; }
  var last = pen.pts[pen.pts.length - 1];
  if (last && Math.abs(last[0] - x) < 4 && Math.abs(last[1] - y) < 4) { if (kb) tell('There is already a point here. Move the pen first, or press Enter to finish.'); return; }
  if (!kb && pen.pts.length >= 3 && Math.hypot(pen.pts[0][0] - x, pen.pts[0][1] - y) < 8) { finishDraw(o, false); return; }
  if (pen.mode !== 'draw') { pen.mode = 'draw'; pen.pts = []; }
  pen.pts.push([x, y]); pen.x = x; pen.y = y; updPic(o);
  var n = pen.pts.length; say('Point ' + n + ' at ' + x + ', ' + y + '. Enter makes a ' + shapeFor(n) + '.');
}
function finishDraw(o, kb) {
  var pen = penOf(o), pts = pen.pts, n = pts.length; if (!n) return;
  snap();
  var a = selItem(o); if (!a || a.placed) a = o.areas.filter(function (x) { return !x.placed; })[0];
  var isNew = !a; if (isNew) a = addAreaObj(o, mkArea(o, true));
  if (n === 1) { a.shape = 'circle'; a.pts = [pts[0]]; a.r = Math.min(30, pts[0][0] || 30, pts[0][1] || 30) || 30; }
  else if (n === 2) { a.shape = 'rect'; a.pts = pts.slice(); if (Math.abs(pts[0][0] - pts[1][0]) < 4 || Math.abs(pts[0][1] - pts[1][1]) < 4) { a.pts = [[Math.min(pts[0][0], pts[1][0]), Math.min(pts[0][1], pts[1][1])], [Math.max(pts[0][0], pts[1][0]) + 4, Math.max(pts[0][1], pts[1][1]) + 4]]; } }
  else { a.shape = 'poly'; a.pts = pts.slice(); if (kb) S.kbPoly = true; }
  a.placed = true; snapUnit(a, o);
  if (o.type === 'point') a.cp = n === 1 ? pts[0].slice() : interior(a, o);
  pen.pts = []; pen.mode = 'free'; S.sel = o.id; S.row = a.id;
  render();
  var el = rowEl(a); if (el) el.focus();
  tell(SHAPES[a.shape].name + ' ' + (isNew ? 'added as ' : 'set for ') + (o.type === 'point' ? 'correct point ' : 'area ') + (o.areas.indexOf(a) + 1) + (o.type === 'point' ? ', at ' + a.cp[0] + ', ' + a.cp[1] + '.' : hasNames(o) && !a.label ? '. Type its name.' : '.') + overlapNote(o, a));
}
function overlapNote(o, a) { var i = o.areas.indexOf(a), b = bbox(a, o); for (var j = 0; j < i; j++) { var c = bbox(o.areas[j], o); if (o.areas[j].placed && c[0] <= b[0] && c[1] <= b[1] && c[2] >= b[2] && c[3] >= b[3]) return ' It lies under ' + nameOf(o, o.areas[j]) + ', which is higher in the list and wins.'; } return ''; }
function addArea(o) {
  if (o.type === 'point') { toDraw(o); return; }
  snap(); var a = addAreaObj(o, mkArea(o, false)); S.sel = o.id; S.row = a.id; render(); byId('lab-' + a.id).focus();
  tell('Area ' + (o.areas.indexOf(a) + 1) + ' added. Type its name, then draw it on the picture: drag, or press F2.');
}
function delArea(o, a) {
  var list = items(o), i = list.indexOf(a), was = cap(nameOf(o, a));
  if (o.type !== 'point' && list.length === 1) { tell(o.type === 'pos' ? 'The picture needs at least one object to place.' : 'This question needs at least one area. Change this one, or delete the whole question.'); return; }
  snap(); list.splice(i, 1); o.pairs = o.pairs.filter(function (p) { return p[0] !== a.id && p[1] !== a.id; }); if (o.offer === a.id) o.offer = null; o.custom = o.custom.filter(function (id) { return id !== a.id; }); o.areas.concat(o.pieces).forEach(function (x) { x.group = (x.group || []).filter(function (id) { return id !== a.id; }); }); followMax(o);
  var nx = list[Math.min(i, list.length - 1)]; S.row = nx ? nx.id : null; if (S.pen) S.pen.mode = 'free';
  render(); var el = nx ? rowEl(nx) : byId('add-' + o.id); if (el) el.focus();
  tell(was + ' deleted. Ctrl+Z puts it back.');
}
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function moveRow(o, a, d) {
  var list = items(o), i = list.indexOf(a), j = i + d;
  if (j < 0 || j >= list.length) { tell(d < 0 ? 'Already at the top.' : 'Already at the bottom.'); return; }
  if (a.shape === 'default' || list[j].shape === 'default') { tell('“Whole picture” always stays last: it catches every click outside the other areas.'); return; }
  snap(); list.splice(i, 1); list.splice(j, 0, a);
  var was = o.order; if (o.type !== 'gorder' && o.type !== 'pos' && o.type !== 'point' && o.order !== 'listed') o.order = 'listed';
  var k = focusKey(); render(); restoreFocus(k);
  tell('Moved ' + (d < 0 ? 'up' : 'down') + '. ' + cap(nameOf(o, a)) + ' is now ' + (j + 1) + ' of ' + list.length + '.' + (o.type === 'gorder' ? ' This is also its place in the correct order.' : o.type === 'point' ? ' Where areas overlap, the higher one counts.' : o.type === 'pos' ? '' : ' Students with a keyboard reach it in that order.' + (was !== 'listed' ? ' The reading order is now “As listed”.' : '')));
}
function toggleCorrect(o, a) {
  if (o.type !== 'hotspot') { tell(o.type === 'gorder' ? 'In this question the order of the list is the correct answer. Move areas with Alt+Shift+Up or Down.' : 'Mark correct does not apply here.'); return; }
  snap(); o.offer = null;
  var others = o.areas.filter(function (x) { return x.correct && x !== a; });
  if (!a.correct && others.length && o.pick === 'one') { o.offer = a.id; render(); byId('of1-' + o.id).focus(); tell('Students can pick only one area. Let them pick up to 2, or replace the correct area?'); return; }
  if (!a.correct && o.pick === 'upto' && o.maxSet && others.length >= o.max) { tell('Not marked: students can pick at most ' + o.max + ' areas. Raise the maximum in Properties first.'); return; }
  a.correct = !a.correct; if (a.correct && o.pick === 'upto' && others.length + 1 > o.max) o.max = others.length + 1;
  render(); tell(cap(nameOf(o, a)) + (a.correct ? ' is marked correct. ' : ' is no longer correct. ') + o.areas.filter(function (x) { return x.correct; }).length + ' correct.');
}
function setShape(o, a, shape) {
  if (shape === 'default' && o.type === 'ggap') return;
  if (shape === 'default' && o.areas.some(function (x) { return x.shape === 'default' && x !== a; })) { tell('There is already a “Whole picture” area.'); return; }
  snap(); convert(a, o, shape); render(); tell(cap(nameOf(o, a)) + ' is now a ' + SHAPES[shape].name.toLowerCase() + '. ' + describe(a, o) + '.' + (shape === 'default' ? ' It moved to the end of the list: it only catches clicks outside the other areas.' : ''));
}
function stepOf() { return S.step; }
function putCorrect(o, x, y) {
  var a = o.areas.filter(function (q) { return q.placed && hit(q, o, x, y); })[0];
  snap();
  if (a) { a.cp = [x, y]; select(o.id, a.id); light(o); updRows(o); tell(cap(nameOf(o, a)) + ' is now at ' + x + ', ' + y + '.'); return; }
  var pen = penOf(o); pen.pts = [[x, y]]; pen.mode = 'draw'; finishDraw(o, true);
}
function penKey(e, o) {
  var pen = penOf(o), k = e.key, a = selItem(o), fine = e.ctrlKey || e.metaKey, d = fine ? 1 : stepOf();
  var AR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if ((pen.mode === 'area' || pen.mode === 'point') && !a) pen.mode = 'free';
  if (AR[k]) {
    e.preventDefault();
    if (e.altKey && e.shiftKey) { if (a && AR[k][1]) { moveRow(o, a, AR[k][1]); focusPic(o); } return; }
    var dx = AR[k][0] * d, dy = AR[k][1] * d;
    if (pen.mode === 'free' || pen.mode === 'draw') { if (e.shiftKey) { dx *= 5; dy *= 5; } pen.x = clamp(pen.x + dx, 0, o.pic.w); pen.y = clamp(pen.y + dy, 0, o.pic.h); updPic(o); penScroll(o, pen.x, pen.y); say(pen.x + ', ' + pen.y); return; }
    if (a.shape === 'default') { tell('“Whole picture” has no place or size to change.'); return; }
    if (pen.mode === 'point') { var p = apts(a)[pen.pi]; setPt(a, o, pen.pi, p[0] + dx, p[1] + dy); p = apts(a)[pen.pi]; say(cap(ptName(a, pen.pi)) + ': ' + p[0] + ', ' + p[1] + (a.cp && !hit(a, o, a.cp[0], a.cp[1]) ? '. The correct point is now outside its area.' : '')); }
    else if (e.shiftKey) { if (!resizeArea(a, o, dx, dy)) { tell('A free shape is resized point by point: Page Down selects a point.'); return; } say(a.pos ? 'Within ' + a.tol + ' pixels counts as correct.' : describe(a, o)); }
    else { moveArea(a, o, dx, dy); var b = a.pos || bbox(a, o); say(a.pos ? 'At ' + b[0] + ', ' + b[1] : 'Left ' + b[0] + ', top ' + b[1]); }
    a.placed = true; light(o); var cc = a.pos || centre(a, o); penScroll(o, cc[0], cc[1]); return;
  }
  if (/^[1-9]$/.test(k) && !fine && !e.altKey && pen.mode !== 'draw') {
    var t = items(o)[+k - 1]; e.preventDefault();
    if (!t) { tell('There is no ' + (o.type === 'pos' ? 'object ' : 'area ') + k + '.'); return; }
    select(o.id, t.id); if (t.placed || t.pos) { pen.mode = 'area'; pen.pi = -1; } else { pen.mode = 'draw'; pen.pts = []; }
    updPic(o); tell(cap(nameOf(o, t)) + ': ' + describe(t, o) + '.' + (t.placed || t.pos ? ' Arrows move it.' : ' Space puts its first point.')); return;
  }
  if ((k === 't' || k === 'T') && !fine && !e.altKey && pen.mode !== 'draw') {
    e.preventDefault();
    if (o.type === 'pos') { if (pen.mode === 'free') dropPoint(o, pen.x, pen.y, true); else tell('Arrows move the object; this is its correct place.'); return; }
    if (o.type !== 'point') { tell('T puts a correct point in “Click a point” and “Place an object” questions. Here, mark an area correct with Ctrl+Enter.'); return; }
    if (pen.mode === 'free') { putCorrect(o, pen.x, pen.y); return; }
    pen.mode = 'point'; pen.pi = apts(a).length - 1; updPic(o); tell(cap(nameOf(o, a)) + ' at ' + a.cp[0] + ', ' + a.cp[1] + '. Arrows move it.'); return;
  }
  if (k === ' ') { e.preventDefault(); if (pen.mode === 'free' || pen.mode === 'draw') dropPoint(o, pen.x, pen.y, true); return; }
  if (k === 'Enter') {
    e.preventDefault();
    if (fine && a && pen.mode !== 'draw') { toggleCorrect(o, a); return; }
    if (pen.mode === 'draw') { if (pen.pts.length) finishDraw(o, true); else tell('Put a point first with Space.'); return; }
    if (a) { a.placed = true; pen.mode = 'free'; render(); focusRow(o, a); tell(cap(nameOf(o, a)) + ': ' + describe(a, o) + '.'); } else tell('Space puts a point here. Enter finishes the shape.');
    return;
  }
  if (k === 'F2' && a && pen.mode !== 'draw') { e.preventDefault(); pen.mode = 'free'; render(); focusRow(o, a); return; }
  if (k === 'Backspace' && pen.mode === 'draw') { e.preventDefault(); pen.pts.pop(); if (pen.pts.length) { var l = pen.pts[pen.pts.length - 1]; pen.x = l[0]; pen.y = l[1]; } else if (!a || a.placed) pen.mode = 'free'; updPic(o); tell(pen.pts.length ? 'Point removed. ' + pen.pts.length + ' left.' : 'No points left.'); return; }
  if (k === 'Escape') {
    e.preventDefault(); e.stopPropagation();
    if (pen.mode === 'draw' && pen.pts.length) { pen.pts = []; if (!a || a.placed) pen.mode = 'free'; updPic(o); tell('Drawing cancelled.'); return; }
    if (pen.mode === 'point') { pen.mode = 'area'; pen.pi = -1; updPic(o); tell('The whole area. Esc again goes back to its row.'); return; }
    if (a) { pen.mode = 'free'; render(); focusRow(o, a); return; }
    byId('obj-' + o.id).focus(); return;
  }
  if ((k === 'PageDown' || k === 'PageUp') && a && pen.mode !== 'draw' && !a.pos) {
    e.preventDefault(); var n = apts(a).length; if (!n) return;
    pen.pi = pen.mode === 'point' ? (pen.pi + (k === 'PageDown' ? 1 : -1) + n) % n : (k === 'PageDown' ? 0 : n - 1); pen.mode = 'point';
    var q = apts(a)[pen.pi]; updPic(o); tell(cap(ptName(a, pen.pi)) + ' of ' + nameOf(o, a) + ' at ' + q[0] + ', ' + q[1] + '. Arrows move it.'); return;
  }
  if (k === 'Home' && pen.mode === 'point') { e.preventDefault(); pen.mode = 'area'; pen.pi = -1; updPic(o); tell('The whole area. Arrows move it.'); return; }
  if ((k === 'Insert' || k === '+') && pen.mode === 'point' && a.shape === 'poly' && !isCp(a, pen.pi)) { e.preventDefault(); var p1 = a.pts[pen.pi], p2 = a.pts[(pen.pi + 1) % a.pts.length]; a.pts.splice(pen.pi + 1, 0, [Math.round((p1[0] + p2[0]) / 2), Math.round((p1[1] + p2[1]) / 2)]); pen.pi++; light(o); tell('Point added. ' + cap(ptName(a, pen.pi)) + '. Arrows move it.'); return; }
  if ((k === 'Delete' || k === 'Backspace') && a && pen.mode !== 'draw') {
    e.preventDefault();
    if (pen.mode === 'point') { if (isCp(a, pen.pi)) { tell('The correct point cannot be removed; move it, or delete the whole row.'); return; } if (a.shape !== 'poly') { tell('A ' + SHAPES[a.shape].name.toLowerCase() + ' keeps its points. Change the shape in the list to add or remove points.'); return; } if (a.pts.length <= 3) { tell('A free shape needs at least 3 points.'); return; } a.pts.splice(pen.pi, 1); pen.pi = pen.pi % a.pts.length; light(o); tell('Point removed. ' + a.pts.length + ' points left.'); return; }
    if (k === 'Delete') delArea(o, a);
    return;
  }
  if ((e.shiftKey && k === 'F10') || k === 'ContextMenu') { if (a) { e.preventDefault(); rowMenu(o, a, byId('pic-' + o.id)); } }
}
function evPt(o, e) { var r = byId('pic-' + o.id).firstElementChild.getBoundingClientRect(); return [clamp(Math.round((e.clientX - r.left) / r.width * o.pic.w), 0, o.pic.w), clamp(Math.round((e.clientY - r.top) / r.height * o.pic.h), 0, o.pic.h)]; }
page.addEventListener('pointerdown', function (e) {
  var pe = e.target.closest('.pic'); if (!pe || e.button) return;
  var o = M.objs[pe.dataset.pic]; if (S.tries[o.id]) return;
  e.preventDefault();
  var pen = penOf(o), pt = evPt(o, e), t = e.target;
  S.keepPen = true; pe.focus(); S.keepPen = false; S.penFocus = true;
  if (pen.mode !== 'draw') {
    if (t.dataset.h != null && selItem(o)) { snap(); pen.mode = 'point'; pen.pi = +t.dataset.h; S.drag = { kind: 'pt', o: o.id }; updPic(o); return; }
    if (t.dataset.m != null && selItem(o)) { snap(); var a0 = selItem(o); a0.pts.splice(+t.dataset.m + 1, 0, pt); pen.mode = 'point'; pen.pi = +t.dataset.m + 1; S.drag = { kind: 'pt', o: o.id }; light(o); return; }
    var ob = t.closest('[data-ob]'), ar = t.dataset.a;
    if (ob || ar) { var a = item(o, ob ? ob.dataset.ob : ar); snap(); select(o.id, a.id); pen.mode = 'area'; pen.pi = -1; S.drag = { kind: 'area', o: o.id, last: pt, moved: false }; updPic(o); return; }
  }
  S.drag = { kind: 'new', o: o.id, start: pt, cur: pt, moved: false };
});
document.addEventListener('pointermove', function (e) {
  var d = S.drag, o;
  if (!d) { var pe = e.target.closest && e.target.closest('.pic'); if (pe && S.pen && S.pen.o === pe.dataset.pic && S.pen.mode === 'draw' && !S.tries[pe.dataset.pic]) { o = M.objs[pe.dataset.pic]; var q = evPt(o, e); S.pen.x = q[0]; S.pen.y = q[1]; updPic(o); } return; }
  o = M.objs[d.o]; var pt = evPt(o, e), pen = penOf(o), a = selItem(o);
  if (d.kind === 'new') { d.cur = pt; if (Math.hypot(pt[0] - d.start[0], pt[1] - d.start[1]) > 5) d.moved = true; if (d.moved && pen.mode !== 'draw') updPic(o); return; }
  if (!a) return;
  if (d.kind === 'pt') setPt(a, o, pen.pi, pt[0], pt[1]);
  if (d.kind === 'area') { if (pt[0] !== d.last[0] || pt[1] !== d.last[1]) d.moved = true; moveArea(a, o, pt[0] - d.last[0], pt[1] - d.last[1]); d.last = pt; }
  updPic(o);
});
document.addEventListener('pointerup', function (e) {
  var d = S.drag; if (!d) return; S.drag = null;
  var o = M.objs[d.o], pen = penOf(o), a = selItem(o);
  if (d.kind === 'new') {
    var pt = evPt(o, e);
    if (d.moved && pen.mode !== 'draw' && o.type !== 'pos') { pen.pts = [d.start, pt]; pen.mode = 'draw'; finishDraw(o, false); return; }
    dropPoint(o, pt[0], pt[1], false); return;
  }
  if (a) { if (d.kind === 'pt' || d.moved) { a.placed = true; snapUnit(a, o); } light(o); updRows(o); if (d.kind === 'pt' || d.moved) status(cap(nameOf(o, a)) + ': ' + describe(a, o) + '.'); }
});
page.addEventListener('dblclick', function (e) { var pe = e.target.closest('.pic'); if (!pe) return; var o = M.objs[pe.dataset.pic]; if (!S.tries[o.id] && S.pen && S.pen.o === o.id && S.pen.mode === 'draw') finishDraw(o, false); });
page.addEventListener('focusin', function (e) {
  var o = objOf(e.target), t = e.target; if (!o) { if (t.dataset && t.dataset.b) S.lastBlock = t.dataset.b; if (S.sel) select(null, null); return; }
  if (t.dataset.lab || t.dataset.mc || t.dataset.place || t.dataset.menu || t.dataset.shape) { S.piece = null; select(o.id, t.dataset.lab || t.dataset.mc || t.dataset.place || t.dataset.menu || t.dataset.shape); }
  else if (t.dataset.plab || t.dataset.pmenu) { var pid = t.dataset.plab || t.dataset.pmenu; if (S.piece !== pid || S.row) { S.piece = pid; S.sel = null; select(o.id, null); } }
  else if (t.classList.contains('pic')) { if (S.sel !== o.id) select(o.id, null); var pen = penOf(o); if (!S.keepPen && pen.mode !== 'draw') pen.mode = 'free'; S.penFocus = true; updPic(o); }
  else if (S.sel !== o.id) select(o.id, null);
});
page.addEventListener('focusout', function (e) {
  if (!e.target.classList || !e.target.classList.contains('pic')) return;
  var o = M.objs[e.target.dataset.pic]; S.penFocus = false;
  if (S.pen && S.pen.o === o.id && S.pen.mode === 'draw' && S.pen.pts.length < 2 && !S.keepPen) { S.pen.mode = 'free'; S.pen.pts = []; }
  setTimeout(function () { if (!S.penFocus) updPic(o); }, 0);
});
