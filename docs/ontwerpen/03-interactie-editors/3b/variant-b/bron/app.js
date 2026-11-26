// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ico = (id, cls = 'i') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ord = (n) => n;
let liveT;
function say(msg) {
  const l = $('#live'); l.textContent = '';
  clearTimeout(liveT); liveT = setTimeout(() => { l.textContent = msg; }, 30);
  $('#sb-msg').textContent = msg;
}

// ---------- types ----------
const T = {
  hotspot: { name: 'Click areas', long: 'Hotspot question', role: 'hotspot question', qti: 'qti-hotspot-interaction', area: 'qti-hotspot-choice', base: 'identifier', icon: 'i-hot', help: 'Students click one or more areas.' },
  selectpoint: { name: 'Mark a point', long: 'Point question', role: 'select point question', qti: 'qti-select-point-interaction', base: 'point', icon: 'i-point', help: 'Students click a point. You decide where it counts.' },
  gorder: { name: 'Put areas in order', long: 'Order on a picture', role: 'graphic order question', qti: 'qti-graphic-order-interaction', area: 'qti-hotspot-choice', base: 'identifier', icon: 'i-order', help: 'Students click the areas in the right order.' },
  gassoc: { name: 'Connect areas in pairs', long: 'Pairs on a picture', role: 'graphic associate question', qti: 'qti-graphic-associate-interaction', area: 'qti-associable-hotspot', base: 'pair', icon: 'i-assoc', help: 'Students join areas that belong together.' },
  ggap: { name: 'Put labels on a picture', long: 'Labels on a picture', role: 'graphic gap match question', qti: 'qti-graphic-gap-match-interaction', area: 'qti-associable-hotspot', base: 'directedPair', icon: 'i-gap', help: 'Students drag labels (pictures or words) onto areas.' },
  posobj: { name: 'Place an object on a picture', long: 'Place an object', role: 'position object question', qti: 'qti-position-object-interaction', base: 'point', icon: 'i-image', help: 'Students move a small picture to the right place.' },
};
const SHAPES = { rect: 'Rectangle', circle: 'Circle', poly: 'Polygon', ellipse: 'Ellipse (old)', default: 'Whole picture' };
const accType = (o) => o.type === 'selectpoint' || o.type === 'posobj';

// ---------- state ----------
let S, UNDO = [];
let qn = 0;
function initState() {
  S = {
    blocks: [
      { t: 'h', text: 'Body and earth' },
      { t: 'p', text: 'Five short questions with a picture. Read each question carefully.' },
      { t: 'pic', key: 'torso', alt: 'Outline of a human upper body with five organs drawn in', w: 360, h: 300 },
      { t: 'p', text: 'Where in the body do these organs sit?' },
    ],
    sel: null, editing: null, tool: 'select', area: null, label: null, drawing: null, xh: { x: 200, y: 140 },
    step: 10, snap: false, zoom: 1, ptEdit: null, trying: false, tr: null, view: 'page', qn: false, done: {}, offer: null, menu: null,
  };
  qn = 0; UNDO = [];
}
const objs = () => S.blocks.filter((b) => b.t === 'obj').map((b) => b.o);
const cur = () => objs().find((o) => o.id === S.editing);
function snap() { UNDO.push(JSON.stringify({ blocks: S.blocks, qn })); if (UNDO.length > 80) UNDO.shift(); }
function undo() {
  const s = UNDO.pop(); if (!s) { say('Nothing to undo.'); return; }
  const d = JSON.parse(s); S.blocks = d.blocks; qn = d.qn;
  if (S.editing && !cur()) S.editing = null;
  S.area = null; S.drawing = null; S.ptEdit = null; render(); say('Undone.');
}

function newObj(type, pic) {
  qn++;
  const o = {
    id: 'q' + qn, n: qn, type, prompt: '', pic, unit: 'px', areas: [], nextArea: 1,
    min: null, max: null, maxAuto: true, labels: [], pairs: [], order: [], cls: { sel: '', unsel: false, pos: '', width: '' },
    msgMin: '', msgMax: '', obj: null, rid: 'RESPONSE_' + qn, idAttr: '', extraClass: '', data: '',
  };
  if (type === 'hotspot') { o.max = 1; o.min = 0; }
  if (type === 'selectpoint') { o.max = 1; o.min = 0; }
  if (type === 'gassoc') { o.max = 1; o.min = 0; }
  if (type === 'ggap') { o.min = 0; }
  if (type === 'posobj') { o.max = 1; }
  return o;
}
function newArea(o, shape, c) {
  const id = (accType(o) ? 'ACCEPT_' : 'AREA_') + o.nextArea++;
  return { id, shape, c, label: '', correct: false, matchMax: 1, matchMin: 0, group: '', tmpl: '', showHide: 'show', value: 1, pt: null, kbd: false };
}
function effMax(o) {
  if (o.type === 'ggap' && o.maxAuto) return Math.max(1, o.areas.length);
  if (o.type === 'gassoc' && o.maxAuto) return Math.max(1, o.pairs.length);
  return o.max;
}

// ---------- geometry ----------
function centroid(a, o) {
  const c = a.c;
  if (a.shape === 'rect') return [Math.round((c[0] + c[2]) / 2), Math.round((c[1] + c[3]) / 2)];
  if (a.shape === 'circle' || a.shape === 'ellipse') return [c[0], c[1]];
  if (a.shape === 'poly') { let x = 0, y = 0; const n = c.length / 2; for (let i = 0; i < c.length; i += 2) { x += c[i]; y += c[i + 1]; } return [Math.round(x / n), Math.round(y / n)]; }
  return [Math.round(o.pic.w / 2), Math.round(o.pic.h / 2)];
}
function inside(a, x, y) {
  const c = a.c;
  switch (a.shape) {
    case 'rect': return x >= c[0] && x <= c[2] && y >= c[1] && y <= c[3];
    case 'circle': return (x - c[0]) ** 2 + (y - c[1]) ** 2 <= c[2] ** 2;
    case 'ellipse': return ((x - c[0]) / c[2]) ** 2 + ((y - c[1]) / c[3]) ** 2 <= 1;
    case 'poly': { let inn = false; for (let i = 0, j = c.length - 2; i < c.length; j = i, i += 2) { const xi = c[i], yi = c[i + 1], xj = c[j], yj = c[j + 1]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inn = !inn; } return inn; }
    default: return true;
  }
}
function bbox(a, o) {
  const c = a.c;
  if (a.shape === 'rect') return [c[0], c[1], c[2], c[3]];
  if (a.shape === 'circle') return [c[0] - c[2], c[1] - c[2], c[0] + c[2], c[1] + c[2]];
  if (a.shape === 'ellipse') return [c[0] - c[2], c[1] - c[3], c[0] + c[2], c[1] + c[3]];
  if (a.shape === 'poly') { const xs = c.filter((_, i) => i % 2 === 0), ys = c.filter((_, i) => i % 2); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
  return [0, 0, o.pic.w, o.pic.h];
}
function moveArea(a, dx, dy) {
  if (a.shape === 'default') return;
  if (a.shape === 'rect') { a.c[0] += dx; a.c[2] += dx; a.c[1] += dy; a.c[3] += dy; }
  else if (a.shape === 'poly') { for (let i = 0; i < a.c.length; i += 2) { a.c[i] += dx; a.c[i + 1] += dy; } }
  else { a.c[0] += dx; a.c[1] += dy; }
  if (a.pt) { a.pt[0] += dx; a.pt[1] += dy; }
}
function convertShape(a, o, to) {
  const b = bbox(a, o); const cx = Math.round((b[0] + b[2]) / 2), cy = Math.round((b[1] + b[3]) / 2);
  const rx = Math.round((b[2] - b[0]) / 2), ry = Math.round((b[3] - b[1]) / 2);
  if (to === 'rect') a.c = b.map(Math.round);
  if (to === 'circle') a.c = [cx, cy, Math.max(4, Math.min(rx, ry))];
  if (to === 'ellipse') a.c = [cx, cy, Math.max(4, rx), Math.max(4, ry)];
  if (to === 'poly') a.c = [b[0], b[1], b[2], b[1], b[2], b[3], b[0], b[3]].map(Math.round);
  if (to === 'default') a.c = [];
  a.shape = to;
}
function coordsStr(a, o) {
  if (a.shape === 'default') return '0,0,100%,100%';
  const c = a.shape === 'poly' ? [...a.c, a.c[0], a.c[1]] : a.c;
  if (o.unit !== 'pct') return c.map(Math.round).join(',');
  const W = o.pic.w, H = o.pic.h;
  return c.map((v, i) => {
    let base = i % 2 ? H : W;
    if (a.shape === 'circle' && i === 2) base = Math.min(W, H);
    return Math.round((v * 100) / base) + '%';
  }).join(',');
}
function shapeDesc(a) {
  const c = a.c;
  if (a.shape === 'rect') return `rectangle ${c[0]}, ${c[1]} to ${c[2]}, ${c[3]}`;
  if (a.shape === 'circle') return `circle around ${c[0]}, ${c[1]}, radius ${c[2]}`;
  if (a.shape === 'ellipse') return `ellipse around ${c[0]}, ${c[1]}`;
  if (a.shape === 'poly') return `polygon with ${c.length / 2} points`;
  return 'the whole picture';
}
function shapeSVG(a, o, cls) {
  const c = a.c;
  switch (a.shape) {
    case 'rect': return `<rect class="${cls}" x="${c[0]}" y="${c[1]}" width="${Math.max(1, c[2] - c[0])}" height="${Math.max(1, c[3] - c[1])}"/>`;
    case 'circle': return `<circle class="${cls}" cx="${c[0]}" cy="${c[1]}" r="${c[2]}"/>`;
    case 'ellipse': return `<ellipse class="${cls}" cx="${c[0]}" cy="${c[1]}" rx="${c[2]}" ry="${c[3]}"/>`;
    case 'poly': { let p = ''; for (let i = 0; i < c.length; i += 2) p += `${c[i]},${c[i + 1]} `; return `<polygon class="${cls}" points="${p.trim()}"/>`; }
    default: return `<rect class="${cls}" x="2" y="2" width="${o.pic.w - 4}" height="${o.pic.h - 4}"/>`;
  }
}
function badgeXY(a, o) {
  const c = a.c;
  if (a.shape === 'rect') return [c[0] + 2, c[1] + 2];
  if (a.shape === 'circle') return [c[0], c[1] - c[2]];
  if (a.shape === 'ellipse') return [c[0], c[1] - c[3]];
  if (a.shape === 'poly') return [c[0], c[1]];
  return [14, 14];
}
function areaName(o, i) { const a = o.areas[i]; return a.label ? `area ${i + 1}, ${a.label}` : `area ${i + 1}`; }

// ---------- overlay used on the sheet ----------
function overlay(o, small) {
  let s = '';
  o.areas.forEach((a, i) => {
    const ok = accType(o) || a.correct || (o.type === 'gorder' && o.order.includes(a.id));
    s += shapeSVG(a, o, 'ov-shape' + (a.shape === 'default' ? ' dflt' : '') + (accType(o) ? ' acc' : ok ? ' ok' : ''));
    const [bx, by] = badgeXY(a, o);
    const lab = o.type === 'gorder' && o.order.includes(a.id) ? o.order.indexOf(a.id) + 1 : i + 1;
    s += `<g class="ov-badge${ok ? ' ok' : ''}"><circle cx="${bx}" cy="${by}" r="9"/><text x="${bx}" y="${by}">${o.type === 'gorder' && o.order.includes(a.id) ? '#' + lab : lab}</text></g>`;
    if (a.pt) s += `<circle cx="${a.pt[0]}" cy="${a.pt[1]}" r="4" fill="#246e3c" stroke="#fff" stroke-width="1.5"/>`;
  });
  return `<svg viewBox="0 0 ${o.pic.w} ${o.pic.h}" width="${o.pic.w}" height="${o.pic.h}" aria-hidden="true" focusable="false">${s}</svg>`;
}

// ---------- summaries ----------
function keySummary(o) {
  const n = o.areas.length;
  switch (o.type) {
    case 'hotspot': { const k = o.areas.filter((a) => a.correct).length; return `${n} area${n === 1 ? '' : 's'} · ${k ? `<b class="ok-t">${k} correct</b>` : '<span class="warn-t">no correct area yet</span>'} · students pick ${o.max === 1 ? 'one' : o.max === 0 ? 'any number' : 'up to ' + o.max}`; }
    case 'selectpoint': return n ? `<b class="ok-t">${n} accepted area${n === 1 ? '' : 's'}</b> · students mark ${o.max === 1 ? 'one point' : o.max === 0 ? 'any number of points' : 'up to ' + o.max + ' points'} · the areas are never shown to students` : '<span class="warn-t">no correct point yet</span> · choose “Correct point” and click the picture';
    case 'gorder': return `${n} areas · ${o.order.length ? `<b class="ok-t">correct order: ${o.order.map((id) => o.areas.findIndex((a) => a.id === id) + 1).join(' → ')}</b>` : '<span class="warn-t">no correct order yet</span>'}${o.order.length && o.order.length < n ? ` <span class="warn-t">(${n - o.order.length} without a position)</span>` : ''}`;
    case 'gassoc': return `${n} areas · ${o.pairs.length ? `<b class="ok-t">${o.pairs.length} correct pair${o.pairs.length === 1 ? '' : 's'}</b>` : '<span class="warn-t">no pairs yet</span>'} · students make up to ${effMax(o)}`;
    case 'ggap': return `${o.labels.length} label${o.labels.length === 1 ? '' : 's'} · ${n} area${n === 1 ? '' : 's'} · ${o.pairs.length ? `<b class="ok-t">${o.pairs.length} correct placement${o.pairs.length === 1 ? '' : 's'}</b>` : '<span class="warn-t">no correct placements yet</span>'}`;
    case 'posobj': return `${o.obj ? 'one object' : 'no object'} · ${n ? `<b class="ok-t">${n} accepted area${n === 1 ? '' : 's'}</b>` : '<span class="warn-t">no correct place yet</span>'} · placed ${o.max === 1 ? 'once' : o.max === 0 ? 'any number of times' : 'up to ' + o.max + ' times'}`;
  }
  return '';
}
const plain = (h) => h.replace(/<[^>]+>/g, '');
function objLabel(o) { return `${T[o.type].long}. ${o.prompt || 'No question text yet'}. ${plain(keySummary(o))}. Enter to edit the picture and areas.`; }

// ---------- problems ----------
function problems() {
  const out = [];
  S.blocks.forEach((b) => { if (b.t === 'pic' && !b.alt) out.push({ sev: 'e', rule: 'ALT-01', text: 'Picture is not described yet.', go: null }); });
  objs().forEach((o) => {
    const nm = `${T[o.type].long} ${o.n}`;
    if (o.pic.needs || !o.pic.alt) out.push({ sev: 'e', rule: 'ALT-01', text: `${nm}: the picture is not described yet. Saved with an empty description; export is blocked.`, o, go: 'pic' });
    const noKey = o.type === 'hotspot' ? !o.areas.some((a) => a.correct) : o.type === 'gorder' ? !o.order.length : (o.type === 'gassoc' || o.type === 'ggap') ? !o.pairs.length : !o.areas.length;
    if (noKey) out.push({ sev: 'w', rule: 'AUTH-01', text: `${nm}: no correct answer yet.`, o });
    if (!accType(o)) o.areas.forEach((a, i) => { if (!a.label.trim()) out.push({ sev: 'w', rule: 'AREA-LABEL (proposal)', text: `${nm}: area ${i + 1} has no description. A screen reader says only “area ${i + 1}”.`, o, i }); });
    o.areas.forEach((a, i) => { if (a.shape === 'ellipse') out.push({ sev: 'w', rule: 'COORDS-01', text: `${nm}: area ${i + 1} is an ellipse, an old shape that some players ignore. Use a circle or polygon.`, o, i }); });
    if (o.type === 'gorder' && o.areas.length < 2) out.push({ sev: 'w', rule: 'AUTH-03', text: `${nm}: fewer than two areas, nothing to order.`, o });
    if (o.type === 'gorder' && o.order.length >= 2 && o.order.length === o.areas.length && o.order.every((id, i) => o.areas[i].id === id))
      out.push({ sev: 'w', rule: 'ORDER-TAB (proposal)', text: `${nm}: keyboard students reach the areas in the correct order, which gives the answer away. Change the legend order.`, o });
    if (o.type === 'ggap' && !o.maxAuto && o.max !== 0 && o.max < o.pairs.length) out.push({ sev: 'e', rule: 'VAL-01', text: `${nm}: students can place ${o.max} labels but the answer has ${o.pairs.length}.`, o });
    if (o.type === 'selectpoint' && o.max !== 0 && o.areas.length > o.max) out.push({ sev: 'w', rule: 'VAL-01', text: `${nm}: ${o.areas.length} accepted areas but students mark only ${o.max} point${o.max === 1 ? '' : 's'}; they can never score all of them.`, o });
    for (let i = 0; i < o.areas.length; i++) for (let j = i + 1; j < o.areas.length; j++) {
      const a = bbox(o.areas[i], o), b = bbox(o.areas[j], o);
      if (o.areas[i].shape !== 'default' && o.areas[j].shape !== 'default' && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3])
        out.push({ sev: 'n', rule: 'note', text: `${nm}: areas ${i + 1} and ${j + 1} overlap. Where they overlap, area ${i + 1} wins (first in the legend).`, o, i });
    }
    o.areas.forEach((a, i) => { const b = bbox(a, o); if (b[0] < 0 || b[1] < 0 || b[2] > o.pic.w || b[3] > o.pic.h) out.push({ sev: 'w', rule: 'COORDS-01', text: `${nm}: area ${i + 1} sticks out of the picture.`, o, i }); });
  });
  return out;
}
function renderProblems() {
  const ps = problems();
  const e = ps.filter((p) => p.sev === 'e').length, w = ps.filter((p) => p.sev === 'w').length;
  $('#sb-probs').innerHTML = !e && !w ? `<span class="sev-ok">${ico('i-ok')} No problems</span>` : `${e ? `<span class="sev-e">${ico('i-error')} ${e} error${e === 1 ? '' : 's'}</span>` : ''} ${w ? `<span class="sev-w">${ico('i-warn')} ${w} warning${w === 1 ? '' : 's'}</span>` : ''}`;
  $('#problems').innerHTML = ps.map((p, k) => `<li tabindex="-1"><span class="sev ${p.sev === 'e' ? 'sev-e' : p.sev === 'w' ? 'sev-w' : 'muted'}">${p.sev === 'e' ? ico('i-error') + ' Error' : p.sev === 'w' ? ico('i-warn') + ' Warning' : '○ Note'}</span><span>${esc(p.text)} <span class="qn">${esc(p.rule)}</span></span>${p.o ? `<button class="btn link" type="button" data-prob="${k}">Go to it</button>` : '<span></span>'}</li>`).join('') || '<li><span class="sev sev-ok">✓</span><span>No problems in this item.</span><span></span></li>';
  $$('#problems [data-prob]').forEach((b) => b.onclick = () => {
    const p = ps[+b.dataset.prob]; openPane(p.o.id); if (p.i != null) { S.area = p.i; render(); focusRowLabel(p.i); } else if (p.go === 'pic') { render(); const f = $('#pp-alt'); f && f.focus(); }
  });
}

// ---------- sheet ----------
function renderSheet() {
  const pg = $('#page');
  pg.setAttribute('contenteditable', 'true');
  pg.innerHTML = S.blocks.map((b, bi) => {
    if (b.t === 'h') return `<h2>${esc(b.text)}</h2>`;
    if (b.t === 'p') return `<p>${esc(b.text)}</p>`;
    if (b.t === 'pic') { const sel = S.sel && S.sel.kind === 'pic' && S.sel.bi === bi; return `<p><span class="picblk${sel ? ' is-sel' : ''}" contenteditable="false" tabindex="0" role="img" aria-label="Picture: ${esc(b.alt || 'not described yet')}. Enter for picture actions." data-bi="${bi}"><img src="${picURL(b.key)}" alt="" width="${b.w}" height="${b.h}"></span></p>`; }
    const o = b.o, sel = S.sel && S.sel.kind === 'obj' && S.sel.id === o.id;
    const pr = problems().filter((p) => p.o === o && p.sev !== 'n');
    const flag = pr.length ? `<span class="flag${pr.some((p) => p.sev === 'e') ? ' err' : ''}" aria-hidden="true">${ico(pr.some((p) => p.sev === 'e') ? 'i-error' : 'i-warn')}${pr.length}</span>` : '';
    let fig;
    if (o.type === 'posobj') fig = `<div class="fig"><img src="${picURL(o.pic.key)}" alt="" width="${o.pic.w}" height="${o.pic.h}">${overlay(o)}</div><div class="gtray">Object students place: ${o.obj ? `<img src="${picURL(o.obj.key)}" alt="" width="${o.obj.w}" height="${o.obj.h}"> ${esc(o.obj.alt)}` : '—'}</div>`;
    else fig = `<div class="fig"><img src="${picURL(o.pic.key)}" alt="" width="${o.pic.w}" height="${o.pic.h}">${overlay(o)}</div>`;
    if (o.type === 'ggap') fig = `<div class="gtray">Labels: ${o.labels.map((l) => l.kind === 'img' ? `<img src="${picURL(l.key)}" alt="" width="28" height="28">` : `<span class="chip">${esc(l.text)}</span>`).join(' ') || '—'}</div>` + fig;
    const legend = accType(o) ? '' : `<ul class="mini-legend" aria-hidden="true">${o.areas.map((a, i) => `<li class="${(a.correct || o.order.includes(a.id)) ? 'ok' : ''}"><b>${i + 1}</b>${a.label ? esc(a.label) : '<span class="nolabel">no description</span>'}${a.correct ? ' <span class="ok-t">✓ correct</span>' : ''}${o.type === 'gorder' && o.order.includes(a.id) ? ` <span class="ok-t">#${o.order.indexOf(a.id) + 1}</span>` : ''}</li>`).join('')}</ul>`;
    return `<div class="obj gobj${sel ? ' is-sel' : ''}" contenteditable="false" tabindex="0" role="group" aria-roledescription="${T[o.type].role}" aria-label="${esc(objLabel(o))}" data-obj="${o.id}">
      <span class="otab" aria-hidden="true">${ico(T[o.type].icon)}${T[o.type].long}</span>${flag}
      <p class="prompt">${o.prompt ? esc(o.prompt) : '<span class="muted" style="font-style:italic">Question text (optional prompt)</span>'}</p>
      ${fig}${legend}
      <div class="ofoot"><span class="sum">${keySummary(o)}</span><button class="kbtn" type="button" data-edit="${o.id}" tabindex="-1">Edit picture and areas</button></div></div>`;
  }).join('') + '<p><br></p>';
  $$('.picblk', pg).forEach((el) => {
    el.onclick = () => { S.sel = { kind: 'pic', bi: +el.dataset.bi }; render(); $(`.picblk[data-bi="${el.dataset.bi}"]`).focus(); };
    el.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); S.sel = { kind: 'pic', bi: +el.dataset.bi }; render(); openMakeMenu($('#mkq')); } };
    el.onfocus = () => { if (!(S.sel && S.sel.kind === 'pic' && S.sel.bi === +el.dataset.bi)) { S.sel = { kind: 'pic', bi: +el.dataset.bi }; renderCtx(); renderProps(); el.classList.add('is-sel'); say('Picture selected. Enter for picture actions: make it a question.'); } };
  });
  $$('.gobj', pg).forEach((el) => {
    const id = el.dataset.obj;
    el.onclick = (e) => { if (e.target.closest('[data-edit]')) return; S.sel = { kind: 'obj', id }; render(); $(`.gobj[data-obj="${id}"]`).focus(); };
    el.ondblclick = () => openPane(id);
    el.onkeydown = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); openPane(id); }
    };
    el.onfocus = () => { if (!(S.sel && S.sel.kind === 'obj' && S.sel.id === id)) { S.sel = { kind: 'obj', id }; renderCtx(); renderProps(); $$('.gobj').forEach((x) => x.classList.toggle('is-sel', x === el)); } };
  });
  $$('[data-edit]', pg).forEach((b) => b.onclick = () => openPane(b.dataset.edit));
}

// ---------- context group & gallery ----------
function renderCtx() {
  const c = $('#ctx');
  if (S.editing) { const o = cur(); c.innerHTML = `<span class="nm">${T[o.type].long}</span><button class="tbtn" type="button" tabindex="-1" data-c="try">${ico('i-play')}${S.trying ? 'Back to editing' : 'Try it'}</button><button class="tbtn" type="button" tabindex="-1" data-c="swap">${ico('i-swap')}Change type…</button><button class="tbtn" type="button" tabindex="-1" data-c="done">Done (Esc)</button>`; }
  else if (S.sel && S.sel.kind === 'pic') c.innerHTML = `<span class="nm">Picture</span><button class="tbtn" type="button" tabindex="-1" id="mkq" aria-haspopup="menu" aria-expanded="false">${ico('i-hot')}Make it a question${ico('i-chev-d')}</button>`;
  else if (S.sel && S.sel.kind === 'obj') c.innerHTML = `<span class="nm">${T[objs().find((o) => o.id === S.sel.id).type].long}</span><button class="tbtn" type="button" tabindex="-1" data-c="edit">Edit picture and areas</button><button class="tbtn" type="button" tabindex="-1" data-c="trysheet">${ico('i-play')}Try it</button>`;
  else c.innerHTML = '<span class="nm">Select a picture to make it a question</span>';
  $$('[data-c]', c).forEach((b) => b.onclick = () => {
    const k = b.dataset.c;
    if (k === 'done') closePane();
    if (k === 'try') toggleTry();
    if (k === 'swap') openSwap();
    if (k === 'edit') openPane(S.sel.id);
    if (k === 'trysheet') openPane(S.sel.id, true);
  });
  const mk = $('#mkq'); if (mk) mk.onclick = () => openMakeMenu(mk);
}
function menuAt(anchor, html, onPick) {
  closeMenu();
  const host = $('#win'); const r = anchor.getBoundingClientRect(), w = host.getBoundingClientRect();
  const m = document.createElement('div'); m.className = 'gallery'; m.setAttribute('role', 'menu'); m.id = 'gal';
  m.style.left = Math.min(r.left - w.left, w.width - 540) + 'px'; m.style.top = (r.bottom - w.top + 2) + 'px';
  const t = /<h4>(.*?)<\/h4>/.exec(html); if (t) m.setAttribute('aria-label', t[1]);
  m.innerHTML = html.replace(/<h4>/g, '<h4 role="presentation" aria-hidden="true">'); host.appendChild(m); anchor.setAttribute('aria-expanded', 'true');
  const items = $$('[role="menuitem"]', m).filter((x) => x.getAttribute('aria-disabled') !== 'true');
  const all = $$('[role="menuitem"]', m);
  all.forEach((x) => x.tabIndex = -1);
  (items[0] || all[0]).focus();
  S.menu = { el: m, anchor };
  m.onkeydown = (e) => {
    const i = all.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const d = e.key === 'ArrowDown' ? 1 : -1; all[(i + d + all.length) % all.length].focus(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(true); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.activeElement.click(); }
    if (e.key === 'Tab') { closeMenu(); }
  };
  all.forEach((x) => x.onclick = () => { if (x.getAttribute('aria-disabled') === 'true') { say(x.dataset.why || 'Not available here.'); return; } closeMenu(); onPick(x.dataset.v); });
}
function closeMenu(refocus) { if (S.menu) { const a = S.menu.anchor; S.menu.el.remove(); a.setAttribute('aria-expanded', 'false'); S.menu = null; if (refocus) a.focus(); } }
const GRAPHIC = ['hotspot', 'selectpoint', 'gorder', 'gassoc', 'ggap', 'posobj'];
function galleryHTML(fromPic) {
  return `<h4>${fromPic ? 'Make this picture a question' : 'On a picture'}</h4>` + GRAPHIC.map((t) => `<div role="menuitem" data-v="${t}">${ico(T[t].icon)}<span>${T[t].name}</span><small>${T[t].help}</small></div>`).join('') +
    (fromPic ? '' : `<h4>Choose and order · Text (step 3a)</h4><div role="menuitem" aria-disabled="true" data-why="See step 3a.">${ico('i-choice')}<span class="muted">Multiple choice, order, match…</span><small>As in step 3a</small></div>`);
}
function openMakeMenu(anchor) { menuAt(anchor, galleryHTML(true), (t) => makeFromPicture(t)); }
function makeFromPicture(type) {
  const bi = S.sel.bi, b = S.blocks[bi];
  snap();
  const o = newObj(type, { key: b.key, alt: b.alt, w: b.w, h: b.h, embed: 'img', needs: !b.alt, follow: true });
  if (type === 'posobj') { openPicDialog(type, (pic, obj) => { o.obj = obj; S.blocks[bi] = { t: 'obj', o }; openPane(o.id); }, { stageKnown: true }); return; }
  S.blocks[bi] = { t: 'obj', o };
  say(`The picture is now a ${T[type].long.toLowerCase()}. Its description stays. Draw the areas: R rectangle, C circle, P polygon.`);
  openPane(o.id);
}

// ---------- picture dialog ----------
let dlgReturn = null;
function openDialog(html, onKey) {
  dlgReturn = document.activeElement;
  const sc = $('#scrim'); sc.innerHTML = html; sc.hidden = false;
  const d = $('.dialog', sc);
  d.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialog(); }
    if (e.key === 'Tab') { const f = $$('button:not([disabled]), input, select, textarea, [tabindex="0"]', d); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    onKey && onKey(e);
  });
  return d;
}
function closeDialog(target) { const sc = $('#scrim'); sc.hidden = true; sc.innerHTML = ''; const t = target || dlgReturn; if (t && document.body.contains(t)) t.focus(); else focusHome(); }
function focusHome() { if (S.editing) { const c = $('svg.cv'); c ? c.focus() : $('#page').focus(); } else { const s = S.sel && S.sel.kind === 'obj' && $(`.gobj[data-obj="${S.sel.id}"]`); (s || $('#page')).focus(); } }
function mediaGrid(keys, name, multi) {
  return `<div class="media" role="group" aria-label="${name}">${keys.map((k) => `<button type="button" aria-pressed="false" data-k="${k}" data-multi="${multi ? 1 : 0}"><img src="${picURL(k)}" alt="">${esc(PICS[k].file)}<span class="muted">${PICS[k].w} × ${PICS[k].h}</span></button>`).join('')}</div>`;
}
function openPicDialog(type, done, opt = {}) {
  const pos = type === 'posobj';
  const html = `<div class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
    <div class="dh" id="dlg-t">${pos && opt.stageKnown ? 'Object students place' : 'Picture for the question'}</div>
    <div class="db">
      ${opt.stageKnown ? '' : `<div>Students answer on this picture. Choose it from the package (Media) or from this computer.</div>
      ${mediaGrid(STAGE_MEDIA, 'Pictures in the package')}
      <div><button class="btn" type="button" id="dlg-file">From this computer…</button> <span class="muted">Copied into the package's Media folder.</span></div>
      <div class="field"><label for="dlg-alt">Description</label><input class="inp" id="dlg-alt" aria-describedby="dlg-alt-h dlg-alt-e"><span class="help" id="dlg-alt-h">What a screen reader says. Describe what the picture shows, <b>not the answer</b>. A question picture is never decorative.</span><span class="err" id="dlg-alt-e" hidden></span></div>
      <div class="field"><span>Size</span><span class="range"><label>Width <input class="num" id="dlg-w" type="number" min="1"></label><label>Height <input class="num" id="dlg-h" type="number" min="1"></label><label class="chkl"><input type="checkbox" id="dlg-keep" checked> Keep proportions</label></span><span class="help" id="dlg-orig">Original size</span></div>`}
      ${pos ? `<div><b>Object students move</b> — a small picture they put in the right place.</div>${mediaGrid(['lighthouse', 'sun', 'cloud'], 'Object pictures')}
      <div class="field"><label for="dlg-oalt">Object description</label><input class="inp" id="dlg-oalt"><span class="help">For example “Lighthouse”.</span></div>` : ''}
    </div>
    <div class="df"><button class="btn" type="button" id="dlg-cancel">Cancel</button><button class="btn primary" type="button" id="dlg-ok">Insert</button></div></div>`;
  const d = openDialog(html);
  let key = null, okey = pos ? 'lighthouse' : null;
  $$('.media button', d).forEach((b) => b.onclick = () => {
    const small = SMALL_MEDIA.includes(b.dataset.k);
    $$('.media button', d).filter((x) => SMALL_MEDIA.includes(x.dataset.k) === small).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (small) okey = b.dataset.k; else { key = b.dataset.k; $('#dlg-w').value = PICS[key].w; $('#dlg-h').value = PICS[key].h; $('#dlg-orig').textContent = `Original size ${PICS[key].w} × ${PICS[key].h} px`; }
  });
  if (pos) $(`.media button[data-k="lighthouse"]`, d).setAttribute('aria-pressed', 'true');
  const f = $('#dlg-file'); if (f) f.onclick = () => say('The file picker is not part of this prototype. Choose a picture from the package.');
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    if (!opt.stageKnown) {
      if (!key) { say('Choose a picture first.'); $('.media button', d).focus(); return; }
      const alt = $('#dlg-alt').value.trim();
      if (!alt) { const e = $('#dlg-alt-e'); e.hidden = false; e.textContent = 'Describe the picture first. Students who cannot see it need this.'; $('#dlg-alt').setAttribute('aria-invalid', 'true'); $('#dlg-alt').focus(); return; }
    }
    const pic = opt.stageKnown ? null : { key, alt: $('#dlg-alt').value.trim(), w: +$('#dlg-w').value || PICS[key].w, h: +$('#dlg-h').value || PICS[key].h, embed: 'img', needs: false, follow: true };
    const obj = pos ? { key: okey, alt: ($('#dlg-oalt').value.trim() || ''), w: PICS[okey].w, h: PICS[okey].h, cp: 'bottom' } : null;
    closeDialog(document.body); done(pic, obj);
  };
  (opt.stageKnown ? $('.media button', d) : $('.media button', d)).focus();
}
function openLabelDialog(o) {
  const html = `<div class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">Picture labels students place</div>
    <div class="db"><div>Choose one or more pictures. Each becomes a label in the tray next to the question.</div>${mediaGrid(SMALL_MEDIA, 'Label pictures', true)}<div id="dlg-descs" class="fields" style="padding:0"></div></div>
    <div class="df"><button class="btn" type="button" id="dlg-cancel">Cancel</button><button class="btn primary" type="button" id="dlg-ok">Add labels</button></div></div>`;
  const d = openDialog(html); const chosen = [];
  const draw = () => { $('#dlg-descs').innerHTML = chosen.map((k) => `<div class="field"><label for="dlg-d-${k}">${esc(PICS[k].file)}</label><input class="inp" id="dlg-d-${k}" data-k="${k}" placeholder="Description, e.g. Sun"></div>`).join(''); };
  $$('.media button', d).forEach((b) => b.onclick = () => { const k = b.dataset.k; const i = chosen.indexOf(k); if (i < 0) chosen.push(k); else chosen.splice(i, 1); b.setAttribute('aria-pressed', String(i < 0)); const vals = {}; $$('#dlg-descs input').forEach((x) => vals[x.dataset.k] = x.value); draw(); $$('#dlg-descs input').forEach((x) => x.value = vals[x.dataset.k] || ''); });
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    const ins = $$('#dlg-descs input');
    const empty = ins.find((x) => !x.value.trim()); if (empty) { empty.setAttribute('aria-invalid', 'true'); say('Describe each label picture.'); empty.focus(); return; }
    snap();
    ins.forEach((x) => { const k = x.dataset.k; o.labels.push({ id: uniqLabelId(o, x.value.trim()), kind: 'img', key: k, alt: x.value.trim(), w: PICS[k].w, h: PICS[k].h, matchMax: 1, matchMin: 0, group: '', objLabel: '', top: '', left: '', tmpl: '', showHide: 'show' }); });
    closeDialog(document.body); render(); say(`${ins.length} label${ins.length === 1 ? '' : 's'} added. Mark where each goes in the grid “Correct placements”.`); const g = $('.pgrid input'); g ? g.focus() : focusHome();
  };
  $('.media button', d).focus();
}
function uniqLabelId(o, t) { let b = t.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'LABEL'; if (/^[0-9]/.test(b)) b = 'L_' + b; let id = b, n = 2; while (o.labels.some((l) => l.id === id) || o.areas.some((a) => a.id === id)) id = b + '_' + n++; return id; }

function insertQuestion(type) {
  openPicDialog(type, (pic, obj) => {
    snap();
    const o = newObj(type, pic); if (obj) o.obj = obj;
    const at = S.sel && S.sel.kind === 'obj' ? S.blocks.findIndex((b) => b.t === 'obj' && b.o.id === S.sel.id) + 1 : S.blocks.length;
    S.blocks.splice(at, 0, { t: 'obj', o });
    say(`${T[type].long} inserted.`);
    openPane(o.id);
  });
}

// ---------- pane ----------
function openPane(id, trying) {
  closeMenu();
  S.editing = id; S.sel = { kind: 'obj', id }; S.area = null; S.label = null; S.drawing = null; S.ptEdit = null; S.trying = false; S.offer = null;
  const o = cur();
  S.tool = accType(o) && !o.areas.length ? 'point' : (o.areas.length ? 'select' : 'rect');
  if (o.type === 'ggap' || o.type === 'gassoc' || o.type === 'gorder' || o.type === 'hotspot') S.tool = o.areas.length ? 'select' : 'rect';
  S.xh = { x: Math.round(o.pic.w / 2 / 10) * 10, y: Math.round(o.pic.h / 2 / 10) * 10 };
  render();
  if (trying) toggleTry();
  else { $('svg.cv').focus(); say(`Picture editor: ${T[o.type].long}. ${o.areas.length} area${o.areas.length === 1 ? '' : 's'}. ${toolHelp()}`); }
}
function closePane() {
  if (!S.editing) return;
  const id = S.editing; S.editing = null; S.trying = false; S.drawing = null; S.ptEdit = null; S.area = null;
  render(); const el = $(`.gobj[data-obj="${id}"]`); el && el.focus();
  say(`Back on the page. ${plain(keySummary(objs().find((o) => o.id === id)))}.`);
}
function toolHelp() {
  const t = S.tool;
  if (t === 'select') return 'Select tool: 1 to 9 selects an area, arrows move it, Alt+arrows resize.';
  if (t === 'point') return 'Correct point: move the crosshair with the arrows and press Enter, or click the picture.';
  if (t === 'poly') return 'Polygon: Enter sets a point, Shift+Enter closes the shape, Backspace removes the last point.';
  if (t === 'circle') return 'Circle: Enter sets the centre, then move to the edge and press Enter.';
  return `${SHAPES[t] || t}: Enter sets the first corner, then move to the opposite corner and press Enter.`;
}
function setTool(t) {
  const o = cur();
  if (t === 'point' && !accType(o)) return;
  if (t === 'default' && o.type === 'ggap') { say('Not possible: labels on a picture cannot have a whole-picture area (HOT-01).'); return; }
  if (t === 'default') { addDefault(); return; }
  S.tool = t; S.drawing = null; S.ptEdit = null; renderPaneParts(); say(toolHelp());
}
function addDefault() {
  const o = cur();
  if (o.areas.some((a) => a.shape === 'default')) { say('There is already a whole-picture area. It is always the last one.'); return; }
  snap(); const a = newArea(o, 'default', []); a.label = 'Anywhere else on the picture'; o.areas.push(a); S.area = o.areas.length - 1;
  render(); say('Whole-picture area added as the last area. It catches clicks outside the other areas.'); focusCanvas();
}
function focusCanvas() { const c = $('svg.cv'); c && c.focus(); }
function focusRowLabel(i) { const f = $(`#lg-l-${i}`); if (f) f.focus(); }

function renderPane() {
  const host = $('#panehost'); const o = cur();
  if (!o) { host.hidden = true; host.innerHTML = ''; return; }
  host.hidden = false;
  const tools = [['select', 'i-select', 'Select', 'V']];
  if (accType(o)) tools.push(['point', 'i-point', 'Correct point', 'T']);
  tools.push(['rect', 'i-rect', 'Rectangle', 'R'], ['circle', 'i-circle', 'Circle', 'C'], ['poly', 'i-poly', 'Polygon', 'P']);
  host.innerHTML = `<section class="pane${S.trying ? ' trying' : ''}" aria-labelledby="pane-t">
    <div class="pane-head"><button class="crumb" type="button" id="pane-back">Item text</button><span aria-hidden="true">›</span><h2 id="pane-t">${T[o.type].long} ${o.n} — picture editor</h2><span class="tag">${esc(T[o.type].help)}</span><span class="grow"></span>
      <button class="btn" type="button" id="pane-try">${ico('i-play')}${S.trying ? 'Back to editing' : 'Try it'}</button><button class="btn primary" type="button" id="pane-done">Done</button></div>
    ${S.trying ? tryBar(o) : ''}
    ${o.type === 'posobj' ? '' : `<div class="pane-prompt"><span id="pp-prompt-l">Question</span><div class="ed ph" id="pp-prompt" contenteditable="${S.trying ? 'false' : 'true'}" role="textbox" aria-labelledby="pp-prompt-l" aria-describedby="pp-prompt-h" data-ph="Type the question (optional prompt)">${esc(o.prompt)}</div><span></span><span class="muted" id="pp-prompt-h" style="font-size:var(--qe-fs-s)">Shown above the picture. Text, formulas and emphasis as on the page; no questions inside it.</span></div>`}
    ${S.trying ? '' : `<div class="ptools" role="toolbar" aria-label="Draw areas" id="ptools">
      ${tools.map(([t, ic, nm, k]) => `<button class="tbtn" type="button" data-tool="${t}" aria-pressed="${S.tool === t}" aria-keyshortcuts="${k}" tabindex="-1">${ico(ic)}${nm} <span class="sc">${k}</span></button>`).join('')}
      <button class="tbtn" type="button" id="more-shapes" aria-haspopup="menu" aria-expanded="false" tabindex="-1">More shapes${ico('i-chev-d')}</button>
      <span class="tb-sep"></span>
      <label><input type="checkbox" id="snapchk" ${S.snap ? 'checked' : ''} tabindex="-1"> Snap to step</label>
      <label>Step <select class="sel" id="stepsel" style="width:64px" tabindex="-1">${[1, 5, 10, 20].map((v) => `<option ${v === S.step ? 'selected' : ''}>${v}</option>`).join('')}</select> px</label>
      <label>Zoom <select class="sel" id="zoomsel" style="width:76px" tabindex="-1">${[1, 1.5, 2].map((v) => `<option value="${v}" ${v === S.zoom ? 'selected' : ''}>${v * 100}%</option>`).join('')}</select></label>
      <span class="readout" id="readout" aria-hidden="true" style="margin-left:auto"></span></div>`}
    <div class="pbodyx"><div class="cvwrap" id="cvwrap"></div><div class="legend" id="legend"></div></div>
    <div class="pane-foot"><span class="sum" id="pane-sum"></span><span class="muted" id="pane-next"></span></div></section>`;
  $('#pane-back').onclick = closePane; $('#pane-done').onclick = closePane; $('#pane-try').onclick = toggleTry;
  const pr = $('#pp-prompt'); if (pr && !S.trying) { pr.oninput = () => { o.prompt = pr.textContent; renderProblems(); }; pr.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); focusCanvas(); } }; }
  const tb = $('#ptools');
  if (tb) {
    const btns = $$('button, input, select', tb); btns[0].tabIndex = 0;
    tb.onkeydown = (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; if (e.target.tagName === 'SELECT') return; const i = btns.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); const n = btns[(i + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length]; btns.forEach((b) => b.tabIndex = -1); n.tabIndex = 0; n.focus(); };
    $$('[data-tool]', tb).forEach((b) => b.onclick = () => { setTool(b.dataset.tool); focusCanvas(); });
    $('#more-shapes').onclick = (e) => menuAt(e.currentTarget, `<h4>More shapes</h4><div role="menuitem" data-v="ellipse">${ico('i-ellipse')}<span>Ellipse</span><small>Old shape; some players ignore it</small></div><div role="menuitem" data-v="default" ${o.type === 'ggap' ? 'aria-disabled="true" data-why="Not possible: labels on a picture cannot use a whole-picture area (HOT-01)."' : ''}>${ico('i-default')}<span>Whole picture</span><small>Everything outside the other areas. Always last.</small></div>`, (v) => { setTool(v); focusCanvas(); });
    $('#snapchk').onchange = (e) => { S.snap = e.target.checked; renderPaneParts(); };
    $('#stepsel').onchange = (e) => { S.step = +e.target.value; say(`Arrow keys move ${S.step} px; Shift+arrows 1 px.`); };
    $('#zoomsel').onchange = (e) => { S.zoom = +e.target.value; renderPaneParts(); };
  }
  renderPaneParts();
}
function renderPaneParts() {
  const o = cur(); if (!o) return;
  $$('#ptools [data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === S.tool)));
  renderCanvas(); renderLegend();
  $('#pane-sum').innerHTML = keySummary(o);
  $('#pane-next').textContent = nextStep(o);
}
function nextStep(o) {
  if (S.trying) return 'Esc goes back to editing.';
  if (!o.areas.length) return accType(o) ? 'Next: choose “Correct point” (T) and click where the answer is.' : 'Next: draw the first area (R, C or P).';
  if (!accType(o) && o.areas.some((a) => !a.label.trim())) return 'Next: describe each area in the legend (F2 on the selected area).';
  if (o.type === 'hotspot' && !o.areas.some((a) => a.correct)) return 'Next: Mark correct on the right area (Ctrl+Enter).';
  if (o.type === 'gorder' && o.order.length < o.areas.length) return 'Next: give each area its position (Ctrl+Enter in order).';
  if (o.type === 'ggap' && !o.labels.length) return 'Next: add the labels students place.';
  if ((o.type === 'ggap' || o.type === 'gassoc') && !o.pairs.length) return 'Next: tick the correct pairs in the grid.';
  return 'Ready. Try it to check the answer key.';
}

// ---------- canvas ----------
function renderCanvas() {
  const o = cur(), W = o.pic.w, H = o.pic.h, z = S.zoom;
  let g = '';
  if (S.snap && !S.trying) { for (let x = S.step; x < W; x += S.step) g += `<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`; for (let y = S.step; y < H; y += S.step) g += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`; g = `<g class="grid">${g}</g>`; }
  let body = `<image href="${picURL(o.pic.key)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>` + g;
  let label, desc = 'cvhelp';
  if (S.trying) { body += tryLayer(o); label = `${o.pic.alt || 'Picture'}. ${o.prompt}`; }
  else {
    o.areas.forEach((a, i) => {
      const ok = a.correct || (o.type === 'gorder' && o.order.includes(a.id));
      body += `<g class="ar${i === S.area ? ' sel' : ''}${ok ? ' ok' : ''}${accType(o) ? ' acc' : ''}${a.shape === 'default' ? ' dflt' : ''}" data-i="${i}">${shapeSVG(a, o, 'sh')}`;
      const [bx, by] = badgeXY(a, o);
      body += `<g class="badge"><circle cx="${bx}" cy="${by}" r="9"/><text x="${bx}" y="${by}">${i + 1}</text></g></g>`;
      if (a.pt) body += `<circle class="cpt" cx="${a.pt[0]}" cy="${a.pt[1]}" r="5" data-i="${i}"/>`;
    });
    if (S.area != null && o.areas[S.area]) body += handles(o.areas[S.area], o);
    if (S.drawing) body += draft(S.drawing);
    if (S.tool !== 'select') { const { x, y } = S.xh; body += `<g class="xhair" aria-hidden="true"><line x1="${x}" y1="0" x2="${x}" y2="${H}"/><line x1="0" y1="${y}" x2="${W}" y2="${y}"/><circle cx="${x}" cy="${y}" r="6"/></g>`; }
    label = `${T[o.type].long} picture: ${o.pic.alt || 'not described'}. ${o.areas.length} area${o.areas.length === 1 ? '' : 's'}.${S.area != null && o.areas[S.area] ? ' Selected: ' + areaName(o, S.area) + ', ' + shapeDesc(o.areas[S.area]) + '.' : ''} Tool: ${SHAPES[S.tool] || (S.tool === 'point' ? 'correct point' : 'select')}.`;
  }
  $('#cvwrap').innerHTML = `<svg class="cv tool-${S.tool}" id="cv" viewBox="0 0 ${W} ${H}" width="${W * z}" height="${H * z}" tabindex="0" role="application" aria-roledescription="drawing area" aria-label="${esc(label)}" aria-describedby="${desc}">${body}</svg>
    ${S.trying ? tryTray(o) : `<p class="cvhint" id="cvhelp">${esc(toolHelp())} Ctrl+Enter marks the selected area. F2 describes it. The legend on the right does everything the picture does.</p>`}`;
  bindCanvas(o);
  updReadout();
}
function handles(a, o) {
  const c = a.c; let h = '';
  if (a.shape === 'rect') h = `<rect class="hdl" data-h="br" x="${c[2] - 4}" y="${c[3] - 4}" width="8" height="8"/><rect class="hdl" data-h="tl" x="${c[0] - 4}" y="${c[1] - 4}" width="8" height="8"/>`;
  if (a.shape === 'circle') h = `<rect class="hdl" data-h="r" x="${c[0] + c[2] - 4}" y="${c[1] - 4}" width="8" height="8"/>`;
  if (a.shape === 'ellipse') h = `<rect class="hdl" data-h="rx" x="${c[0] + c[2] - 4}" y="${c[1] - 4}" width="8" height="8"/><rect class="hdl" data-h="ry" x="${c[0] - 4}" y="${c[1] + c[3] - 4}" width="8" height="8"/>`;
  if (a.shape === 'poly') for (let i = 0; i < c.length; i += 2) h += `<circle class="hdl${S.ptEdit === i / 2 ? ' cur' : ''}" data-h="v${i / 2}" cx="${c[i]}" cy="${c[i + 1]}" r="4.5"/>`;
  return h;
}
function draft(d) {
  if (d.shape === 'poly') { const pts = [...d.pts, d.live || d.pts[d.pts.length - 1]]; return `<polyline class="draft" points="${pts.map((p) => p.x + ',' + p.y).join(' ')}"/>` + d.pts.map((p) => `<circle class="draftpt" cx="${p.x}" cy="${p.y}" r="3.5"/>`).join(''); }
  const a = d.p0, b = d.p1;
  if (d.shape === 'rect') return `<rect class="draft" x="${Math.min(a.x, b.x)}" y="${Math.min(a.y, b.y)}" width="${Math.abs(b.x - a.x)}" height="${Math.abs(b.y - a.y)}"/><circle class="draftpt" cx="${a.x}" cy="${a.y}" r="3.5"/>`;
  if (d.shape === 'circle') return `<circle class="draft" cx="${a.x}" cy="${a.y}" r="${Math.round(Math.hypot(b.x - a.x, b.y - a.y))}"/><circle class="draftpt" cx="${a.x}" cy="${a.y}" r="3.5"/>`;
  if (d.shape === 'ellipse') return `<ellipse class="draft" cx="${a.x}" cy="${a.y}" rx="${Math.abs(b.x - a.x)}" ry="${Math.abs(b.y - a.y)}"/>`;
  return '';
}
function updReadout() {
  const r = $('#readout'); if (!r) return; const o = cur();
  const a = S.area != null ? o.areas[S.area] : null;
  r.textContent = S.tool !== 'select' ? `x ${S.xh.x}  y ${S.xh.y}${o.unit === 'pct' ? `  (${Math.round(S.xh.x * 100 / o.pic.w)}%, ${Math.round(S.xh.y * 100 / o.pic.h)}%)` : ''}` : a ? `${S.area + 1}: ${coordsStr(a, o)}` : `${o.pic.w} × ${o.pic.h} px`;
}
function cvPoint(e) {
  const o = cur(), r = $('#cv').getBoundingClientRect();
  let x = Math.round((e.clientX - r.left) / S.zoom), y = Math.round((e.clientY - r.top) / S.zoom);
  if (S.snap) { x = Math.round(x / S.step) * S.step; y = Math.round(y / S.step) * S.step; }
  return { x: clamp(x, 0, o.pic.w), y: clamp(y, 0, o.pic.h) };
}
let drag = null;
function bindCanvas(o) {
  const cv = $('#cv');
  cv.addEventListener('keydown', cvKey);
  if (S.trying) { bindTry(o, cv); return; }
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const p = cvPoint(e);
    if (S.tool === 'select') {
      const h = e.target.closest('[data-h]'), ar = e.target.closest('[data-i]');
      if (h && S.area != null) { snap(); drag = { kind: 'h', h: h.dataset.h, p }; cv.setPointerCapture(e.pointerId); return; }
      if (ar) { S.area = +ar.dataset.i; S.ptEdit = null; snap(); drag = { kind: 'm', p, moved: false }; cv.setPointerCapture(e.pointerId); renderPaneParts(); renderProps(); $('#cv').focus(); return; }
      S.area = null; renderPaneParts(); renderProps(); $('#cv').focus(); return;
    }
    if (S.tool === 'point') { addAccepted(p); return; }
    if (S.tool === 'poly') {
      if (!S.drawing) S.drawing = { shape: 'poly', pts: [p], kbd: false };
      else { const f = S.drawing.pts[0]; if (S.drawing.pts.length >= 3 && Math.hypot(f.x - p.x, f.y - p.y) < 8) { finishShape(); return; } S.drawing.pts.push(p); }
      renderCanvas(); $('#cv').focus(); return;
    }
    S.drawing = { shape: S.tool, p0: p, p1: p, ptr: true }; cv.setPointerCapture(e.pointerId); renderCanvas();
  });
  cv.addEventListener('pointermove', (e) => {
    const p = cvPoint(e);
    if (S.tool !== 'select') S.xh = p;
    if (drag) {
      const a = o.areas[S.area]; const dx = p.x - drag.p.x, dy = p.y - drag.p.y; if (!dx && !dy) return; drag.p = p; drag.moved = true;
      if (drag.kind === 'm') moveArea(a, dx, dy);
      else resizeBy(a, drag.h, dx, dy, p);
      renderCanvasOnly(); return;
    }
    if (S.drawing) { if (S.drawing.shape === 'poly') S.drawing.live = p; else S.drawing.p1 = p; }
    if (S.tool !== 'select' || S.drawing) renderCanvasOnly(); else updReadout();
  });
  cv.addEventListener('pointerup', () => {
    if (drag) { const moved = drag.moved; drag = null; if (!moved) UNDO.pop(); else { say(`${areaName(o, S.area)}: ${shapeDesc(o.areas[S.area])}.`); } render(); focusCanvas(); return; }
    if (S.drawing && S.drawing.ptr) finishShape();
  });
  cv.addEventListener('dblclick', () => { if (S.drawing && S.drawing.shape === 'poly' && S.drawing.pts.length >= 3) finishShape(); });
}
function renderCanvasOnly() { const had = document.activeElement && document.activeElement.id === 'cv'; renderCanvas(); if (had) $('#cv').focus(); }
function resizeBy(a, h, dx, dy, p) {
  const c = a.c;
  if (h === 'br') { c[2] = Math.max(c[0] + 4, c[2] + dx); c[3] = Math.max(c[1] + 4, c[3] + dy); }
  if (h === 'tl') { c[0] = Math.min(c[2] - 4, c[0] + dx); c[1] = Math.min(c[3] - 4, c[1] + dy); }
  if (h === 'r') c[2] = Math.max(4, c[2] + dx);
  if (h === 'rx') c[2] = Math.max(4, c[2] + dx);
  if (h === 'ry') c[3] = Math.max(4, c[3] + dy);
  if (h && h[0] === 'v') { const k = +h.slice(1) * 2; c[k] = p.x; c[k + 1] = p.y; }
}
function finishShape() {
  const o = cur(), d = S.drawing; if (!d) return;
  let c;
  if (d.shape === 'poly') { if (d.pts.length < 3) { say('A polygon needs at least 3 points.'); return; } c = d.pts.flatMap((p) => [p.x, p.y]); }
  else {
    const a = d.p0, b = d.p1;
    if (d.shape === 'rect') { c = [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y)]; if (c[2] - c[0] < 4 || c[3] - c[1] < 4) { S.drawing = null; renderCanvas(); say('Too small for an area. Drag further, or move the crosshair further before Enter.'); return; } }
    if (d.shape === 'circle') { const r = Math.round(Math.hypot(b.x - a.x, b.y - a.y)); if (r < 4) { S.drawing = null; renderCanvas(); say('Too small for an area.'); return; } c = [a.x, a.y, r]; }
    if (d.shape === 'ellipse') { c = [a.x, a.y, Math.max(4, Math.abs(b.x - a.x)), Math.max(4, Math.abs(b.y - a.y))]; }
  }
  snap();
  const ar = newArea(o, d.shape, c); ar.kbd = !!d.kbd;
  if (accType(o)) ar.pt = centroid(ar, o);
  const di = o.areas.findIndex((x) => x.shape === 'default');
  if (di >= 0) o.areas.splice(di, 0, ar); else o.areas.push(ar);
  S.area = o.areas.indexOf(ar); S.drawing = null; S.tool = 'select';
  if (o.type === 'ggap') syncMax(o);
  render(); focusCanvas();
  say(`Area ${S.area + 1} drawn: ${shapeDesc(ar)}. Press F2 to describe it${o.type === 'hotspot' ? ', Ctrl+Enter to mark it correct' : ''}. Back to the select tool.`);
}
function syncMax(o) { /* ggap/gassoc: max-associations follows until the author sets it (ADR 0020 §2 analogue) */ }
function addAccepted(p) {
  const o = cur(); snap();
  const a = newArea(o, 'circle', [p.x, p.y, 12]); a.pt = [p.x, p.y];
  o.areas.push(a); S.area = o.areas.length - 1;
  if (o.max !== 0 && o.areas.length > o.max && o.type === 'selectpoint') S.offer = { kind: 'max', n: o.areas.length };
  S.tool = 'select'; render(); focusCanvas();
  say(`Correct point at ${p.x}, ${p.y}. Accepted area: circle with radius 12 around it. Alt+arrows change the radius; any shape tool redraws it.`);
}

function cvKey(e) {
  const o = cur(); if (!o) return;
  if (S.trying) { tryKey(e, o); return; }
  const k = e.key, mod = e.ctrlKey || e.metaKey;
  if ((k === 'Enter' && mod)) { e.preventDefault(); if (S.area != null) markKey(o, S.area); else say('Select an area first: press 1 to 9.'); return; }
  if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); undo(); focusCanvas(); return; }
  if (!mod && !e.altKey && /^[vrcpt]$/i.test(k) && !S.drawing) { e.preventDefault(); const map = { v: 'select', r: 'rect', c: 'circle', p: 'poly', t: 'point' }; setTool(map[k.toLowerCase()]); focusCanvas(); return; }
  if (!mod && /^[1-9]$/.test(k) && !S.drawing) { e.preventDefault(); const i = +k - 1; if (o.areas[i]) { S.area = i; S.ptEdit = null; S.tool = 'select'; renderPaneParts(); renderProps(); focusCanvas(); say(`Selected ${areaName(o, i)}: ${shapeDesc(o.areas[i])}.`); } else say(`There is no area ${k}.`); return; }
  if (k === 'F2') { e.preventDefault(); if (S.area != null) focusRowLabel(S.area); return; }
  if (k === 'Escape') {
    e.preventDefault(); e.stopPropagation();
    if (S.drawing) { S.drawing = null; renderCanvasOnly(); say('Drawing cancelled.'); return; }
    if (S.ptEdit != null) { S.ptEdit = null; renderCanvasOnly(); say('Done editing points.'); return; }
    closePane(); return;
  }
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (arrows[k]) {
    e.preventDefault(); const d = e.shiftKey ? 1 : S.step; const [ux, uy] = arrows[k];
    if (S.tool !== 'select') {
      S.xh = { x: clamp(S.xh.x + ux * d, 0, o.pic.w), y: clamp(S.xh.y + uy * d, 0, o.pic.h) };
      if (S.drawing) { if (S.drawing.shape === 'poly') S.drawing.live = { ...S.xh }; else S.drawing.p1 = { ...S.xh }; }
      renderCanvasOnly(); return;
    }
    if (S.area == null) { say('Select an area first: press 1 to 9, or pick a drawing tool.'); return; }
    const a = o.areas[S.area]; if (a.shape === 'default') { say('The whole-picture area cannot move.'); return; }
    if (!S.nudging) { snap(); S.nudging = true; }
    if (S.ptEdit != null) { a.c[S.ptEdit * 2] += ux * d; a.c[S.ptEdit * 2 + 1] += uy * d; }
    else if (e.altKey) { if (a.shape === 'rect') { a.c[2] = Math.max(a.c[0] + 4, a.c[2] + ux * d); a.c[3] = Math.max(a.c[1] + 4, a.c[3] + uy * d); } else if (a.shape === 'circle') a.c[2] = Math.max(4, a.c[2] + (ux || -uy) * d); else if (a.shape === 'ellipse') { a.c[2] = Math.max(4, a.c[2] + ux * d); a.c[3] = Math.max(4, a.c[3] + uy * d); } else say('Polygon: press Enter to edit its points.'); }
    else moveArea(a, ux * d, uy * d);
    renderCanvasOnly(); clearTimeout(S.nudgeT); S.nudgeT = setTimeout(() => { S.nudging = false; render(); focusCanvas(); say(`${areaName(o, S.area)}${S.ptEdit != null ? ', point ' + (S.ptEdit + 1) : ''}: ${coordsStr(a, o)}.`); }, 450);
    return;
  }
  if (k === 'Enter' || (k === ' ' && S.tool !== 'select')) {
    e.preventDefault();
    if (S.tool === 'point') { addAccepted({ ...S.xh }); return; }
    if (S.tool === 'poly') {
      if (e.shiftKey) { if (S.drawing && S.drawing.pts.length >= 3) { finishShape(); } else say('A polygon needs at least 3 points before it can close.'); return; }
      if (!S.drawing) S.drawing = { shape: 'poly', pts: [], kbd: true };
      S.drawing.pts.push({ ...S.xh }); S.drawing.live = { ...S.xh }; renderCanvasOnly();
      const n = S.drawing.pts.length;
      say(`Point ${n} at ${S.xh.x}, ${S.xh.y}. ${n < 3 ? 'Move and press Enter for the next point.' : 'Enter adds a point, Shift+Enter closes the shape.'} Backspace removes the last point.`); return;
    }
    if (['rect', 'circle', 'ellipse'].includes(S.tool)) {
      if (!S.drawing) { S.drawing = { shape: S.tool, p0: { ...S.xh }, p1: { ...S.xh }, kbd: true }; renderCanvasOnly(); say(`${S.tool === 'circle' ? 'Centre' : 'First corner'} at ${S.xh.x}, ${S.xh.y}. Move with the arrows and press Enter for the ${S.tool === 'circle' ? 'edge' : 'opposite corner'}.`); }
      else { S.drawing.p1 = { ...S.xh }; finishShape(); }
      return;
    }
    if (S.area != null && o.areas[S.area].shape === 'poly') { S.ptEdit = S.ptEdit == null ? 0 : null; renderCanvasOnly(); say(S.ptEdit != null ? `Editing points of ${areaName(o, S.area)}. Point 1 of ${o.areas[S.area].c.length / 2}. [ and ] go to the previous or next point, arrows move it, Insert adds a point, Delete removes it, Esc stops.` : 'Done editing points.'); return; }
    if (S.area != null) { focusRowLabel(S.area); }
    return;
  }
  if (k === 'Backspace' && S.drawing && S.drawing.shape === 'poly') { e.preventDefault(); S.drawing.pts.pop(); if (!S.drawing.pts.length) S.drawing = null; renderCanvasOnly(); say(S.drawing ? `Last point removed. ${S.drawing.pts.length} point${S.drawing.pts.length === 1 ? '' : 's'}.` : 'All points removed.'); return; }
  if ((k === '[' || k === ']') && S.ptEdit != null) { e.preventDefault(); const n = o.areas[S.area].c.length / 2; S.ptEdit = (S.ptEdit + (k === ']' ? 1 : -1) + n) % n; renderCanvasOnly(); const c = o.areas[S.area].c; say(`Point ${S.ptEdit + 1} of ${n}: ${c[S.ptEdit * 2]}, ${c[S.ptEdit * 2 + 1]}.`); return; }
  if ((k === 'Insert' || k === '+') && S.ptEdit != null) { e.preventDefault(); addVertex(o, S.area, S.ptEdit); return; }
  if ((k === 'Delete' || k === 'Backspace') && S.area != null && !S.drawing) {
    e.preventDefault();
    if (S.ptEdit != null) { removeVertex(o, S.area, S.ptEdit); return; }
    deleteArea(o, S.area); return;
  }
}
function addVertex(o, ai, vi) {
  const c = o.areas[ai].c, n = c.length / 2, j = (vi + 1) % n; snap();
  const x = Math.round((c[vi * 2] + c[j * 2]) / 2), y = Math.round((c[vi * 2 + 1] + c[j * 2 + 1]) / 2);
  c.splice(vi * 2 + 2, 0, x, y); S.ptEdit = vi + 1; render(); focusCanvas(); say(`Point added between point ${vi + 1} and ${vi + 2 > n ? 1 : vi + 2}: ${x}, ${y}. ${n + 1} points.`);
}
function removeVertex(o, ai, vi) {
  const c = o.areas[ai].c; if (c.length <= 6) { say('Not possible: a polygon needs at least 3 points.'); return; }
  snap(); c.splice(vi * 2, 2); S.ptEdit = vi % (c.length / 2); render(); focusCanvas(); say(`Point removed. ${c.length / 2} points.`);
}
function deleteArea(o, i) {
  snap(); const a = o.areas[i];
  o.areas.splice(i, 1); o.order = o.order.filter((id) => id !== a.id); o.pairs = o.pairs.filter((p) => p[0] !== a.id && p[1] !== a.id);
  S.area = o.areas.length ? Math.min(i, o.areas.length - 1) : null; S.ptEdit = null;
  render(); focusCanvas(); say(`Deleted area ${i + 1}${a.label ? ', ' + a.label : ''}. Ctrl+Z brings it back.`);
}
function markKey(o, i) {
  const a = o.areas[i];
  if (o.type === 'hotspot') {
    if (!a.correct && o.max === 1 && o.areas.some((x) => x.correct)) { S.offer = { kind: 'second', i }; renderPaneParts(); renderProps(); const b = $('#offer-yes'); b && b.focus(); say('Students pick one area, and another area is already correct. Let students pick up to 2, or replace the correct area?'); return; }
    snap(); a.correct = !a.correct; S.offer = null;
    render(); keepFocusAfterKey(i);
    say(a.correct ? `Marked correct: ${areaName(o, i)}. ${o.areas.filter((x) => x.correct).length} correct.` : `No longer correct: ${areaName(o, i)}.`);
    return;
  }
  if (o.type === 'gorder') {
    snap(); const p = o.order.indexOf(a.id);
    if (p >= 0) { o.order.splice(p, 1); say(`Position removed from ${areaName(o, i)}. The areas after it move up.`); }
    else { o.order.push(a.id); say(`${areaName(o, i)} is number ${o.order.length} in the correct order.${o.order.length === o.areas.length ? ' All areas have a position.' : ''}`); }
    render(); keepFocusAfterKey(i); return;
  }
  if (o.type === 'gassoc' || o.type === 'ggap') { say('Pairs are set in the grid below the legend.'); const g = $('.pgrid input'); g && g.focus(); return; }
  say('Every accepted area counts as correct. Change the points per area in Scoring (step 4).');
}
let lastKeyFrom = null;
function keepFocusAfterKey(i) { if (lastKeyFrom === 'row') { const b = $(`#lg-k-${i}`); b ? b.focus() : focusRowLabel(i); } else if (lastKeyFrom === 'label') focusRowLabel(i); else focusCanvas(); lastKeyFrom = null; }

// ---------- legend (the keyboard route next to the canvas) ----------
function renderLegend() {
  const o = cur(); const L = $('#legend');
  if (S.trying) { L.innerHTML = `<h3>Trying as a student</h3><p class="sub">This is what students get. Areas are not outlined unless the player shows them; the descriptions are what a screen reader says.</p><ol class="lrows">${o.areas.map((a, i) => `<li class="lrow"><span class="lgut"><b>${i + 1}</b></span><span>${esc(a.label || (accType(o) ? 'hidden from students' : '—'))}</span><span></span></li>`).join('')}</ol>`; return; }
  const acc = accType(o);
  const head = acc ? `<h3>Where the answer counts</h3><p class="sub">Each accepted area scores (area mapping). Students never see these areas.</p>` : `<h3>Legend: the areas</h3><p class="sub">The order here is the order keyboard students tab through the areas; where areas overlap, the first wins. The description is what a screen reader says (and what many players show on hover).</p>`;
  const rows = o.areas.map((a, i) => {
    const ok = a.correct || (o.type === 'gorder' && o.order.includes(a.id));
    let key = '';
    if (o.type === 'hotspot') key = `<button class="lbtn" type="button" id="lg-k-${i}" data-k="${i}" aria-pressed="${a.correct}" aria-label="Mark correct, area ${i + 1}">${ico('i-check')}Mark correct</button>`;
    if (o.type === 'gorder') { const p = o.order.indexOf(a.id) + 1; key = `<button class="lbtn ord" type="button" id="lg-k-${i}" data-k="${i}" data-pos="${p || ''}" aria-label="Position ${p || 'not set'}, area ${i + 1}">Position ${p || '–'}</button>`; }
    if (o.type === 'ggap' || o.type === 'gassoc') { const n = o.pairs.filter((p) => p.includes(a.id)).length; key = `<span class="muted" style="font-size:var(--qe-fs-s)">${n} pair${n === 1 ? '' : 's'}</span>`; }
    const text = acc ? `<span>${SHAPES[a.shape]} · correct point ${a.pt ? a.pt.join(', ') : '—'} · <span class="muted">${a.value} pt</span></span>`
      : `<input class="inp${a.label.trim() ? '' : ' missing'}" id="lg-l-${i}" data-l="${i}" value="${esc(a.label)}" placeholder="Describe area ${i + 1}" aria-label="Description, area ${i + 1}">`;
    return `<li class="lrow${i === S.area ? ' sel' : ''}${ok ? ' ok' : ''}" data-row="${i}"><span class="lgut"><b>${i + 1}</b>${ico('i-' + a.shape)}</span>${text}<span class="lkey">${key}<button class="lbtn icon" type="button" id="lg-m-${i}" data-m="${i}" aria-haspopup="menu" aria-expanded="false" aria-label="Actions, area ${i + 1}">${ico('i-dots')}</button></span></li>`;
  }).join('');
  let extra = '';
  if (S.offer && S.offer.kind === 'second') extra += `<div class="offer" role="group" aria-label="Second correct area">Another area is already correct. <button class="btn" type="button" id="offer-yes">Let students pick up to 2</button><button class="btn" type="button" id="offer-no">Replace the correct area</button></div>`;
  if (S.offer && S.offer.kind === 'max') extra += `<div class="offer">Students mark one point. <button class="btn" type="button" id="offer-max">Let students mark up to ${S.offer.n}</button><button class="btn" type="button" id="offer-keep">Keep one: any of these areas counts</button></div>`;
  const add = acc ? `<div class="ladd"><button class="btn" type="button" data-add="point">${ico('i-point')}Correct point (T)</button><button class="btn" type="button" data-add="poly">${ico('i-poly')}Accepted area as polygon</button></div>`
    : `<div class="ladd"><button class="btn" type="button" data-add="rect">${ico('i-plus')}Add area</button><button class="btn" type="button" data-add="default" ${o.type === 'ggap' ? 'aria-disabled="true"' : ''}>${ico('i-default')}Whole picture</button></div>`;
  if (o.type === 'gorder') {
    const same = o.order.length >= 2 && o.order.length === o.areas.length && o.order.every((id, i) => o.areas[i].id === id);
    extra += `<p class="lnote">Correct order: ${o.order.length ? o.order.map((id) => { const i = o.areas.findIndex((a) => a.id === id); return `${i + 1} ${esc(o.areas[i].label || '')}`; }).join(' → ') : 'not set — press Ctrl+Enter (or Position) on the areas in the right order.'}</p>`;
    if (same) extra += `<p class="lwarn">${ico('i-warn')}<span>Keyboard students tab through the areas in this legend order — that is the correct order, so it gives the answer away. <button class="btn link" type="button" id="reorder">Use reading order (top to bottom)</button></span></p>`;
  }
  if (o.type === 'ggap') {
    extra += `<h3 style="margin-top:12px">Labels students place</h3><ol class="lrows">${o.labels.map((l, j) => `<li class="lrow${S.label === j ? ' sel' : ''}"><span class="lgut"><b>${String.fromCharCode(65 + j)}</b></span><span style="display:flex;gap:4px;align-items:center">${l.kind === 'img' ? `<img class="thumb" src="${picURL(l.key)}" alt="">` : ''}<input class="inp" id="lb-l-${j}" data-lb="${j}" value="${esc(l.kind === 'img' ? l.alt : l.text)}" aria-label="${l.kind === 'img' ? 'Description' : 'Text'}, label ${String.fromCharCode(65 + j)}"></span><span class="lkey"><button class="lbtn icon" type="button" data-lbsel="${j}" aria-label="Settings, label ${String.fromCharCode(65 + j)}">${ico('i-dots')}</button></span></li>`).join('')}</ol>
      <div class="ladd"><button class="btn" type="button" id="add-plabel">${ico('i-image')}Add picture labels…</button><button class="btn" type="button" id="add-tlabel">${ico('i-plus')}Add a text label</button></div>`;
    extra += pairsGrid(o, o.labels.map((l, j) => ({ id: l.id, name: String.fromCharCode(65 + j) + ' ' + (l.alt || l.text) })), o.areas.map((a, i) => ({ id: a.id, name: (i + 1) + ' ' + (a.label || '') })), 'Correct placements (label → area)');
  }
  if (o.type === 'gassoc') extra += pairsGrid(o, o.areas.map((a, i) => ({ id: a.id, name: (i + 1) + ' ' + (a.label || '') })), o.areas.map((a, i) => ({ id: a.id, name: (i + 1) + ' ' + (a.label || '') })), 'Correct pairs (either way round)', true);
  if (o.type === 'posobj' && o.obj) extra = `<h3>Object students place</h3><div class="lrow"><span class="lgut"><img class="thumb" src="${picURL(o.obj.key)}" alt=""></span><input class="inp" id="obj-alt" value="${esc(o.obj.alt)}" aria-label="Object description"><span></span></div><p class="lnote">The point that counts: <b>${o.obj.cp === 'bottom' ? 'bottom middle' : o.obj.cp === 'centre' ? 'the middle' : 'custom'}</b> of the object (centre-point; change it in Properties › Picture). It must land inside an accepted area.</p>` + extra;
  L.innerHTML = head + `<ol class="lrows" aria-label="${acc ? 'Accepted areas' : 'Areas'}">${rows || `<li class="lnote">${acc ? 'No correct point yet.' : 'No areas yet. Draw one on the picture or use Add area.'}</li>`}</ol>` + add + extra;
  bindLegend(o);
}
function pairsGrid(o, rows, cols, title, sym) {
  if (!rows.length || !cols.length) return `<h3 style="margin-top:12px">${title}</h3><p class="lnote">Add ${o.type === 'ggap' ? 'labels and areas' : 'areas'} first.</p>`;
  let h = `<h3 style="margin-top:12px" id="pg-t">${title}</h3><p class="sub">Arrow keys move, Space ticks.</p><table class="pgrid" aria-labelledby="pg-t"><thead><tr><td></td>${cols.map((c, j) => `<th scope="col" title="${esc(c.name)}">${j + 1}</th>`).join('')}</tr></thead><tbody>`;
  rows.forEach((r, i) => {
    h += `<tr><th scope="row">${esc(r.name)}</th>`;
    cols.forEach((c, j) => {
      if (sym && j <= i) { h += `<td aria-hidden="true"></td>`; return; }
      const on = o.pairs.some((p) => (p[0] === r.id && p[1] === c.id) || (sym && p[0] === c.id && p[1] === r.id));
      h += `<td class="${on ? 'on' : ''}"><input type="checkbox" data-pr="${r.id}" data-pc="${c.id}" data-r="${i}" data-c="${j}" ${on ? 'checked' : ''} tabindex="-1" aria-label="${esc(r.name)} ${sym ? 'with' : 'on'} ${esc(c.name)}"></td>`;
    });
    h += '</tr>';
  });
  return h + '</tbody></table>';
}
function bindLegend(o) {
  const L = $('#legend');
  $$('[data-l]', L).forEach((inp) => {
    const i = +inp.dataset.l;
    inp.onfocus = () => { if (S.area !== i) { S.area = i; S.ptEdit = null; $$('.lrow', L).forEach((r) => r.classList.toggle('sel', r.dataset.row === String(i))); renderCanvasOnly(); renderProps(); } };
    inp.oninput = () => { if (!inp._snapped) { snap(); inp._snapped = true; } o.areas[i].label = inp.value; inp.classList.toggle('missing', !inp.value.trim()); renderProblems(); $('#pane-next').textContent = nextStep(o); const pf = $('#pp-label'); if (pf && document.activeElement !== pf) pf.value = inp.value; };
    inp.onchange = () => { renderSheet(); renderProblems(); renderPath(); };
    inp.onkeydown = (e) => rowKey(e, o, i, 'label');
  });
  $$('[data-k]', L).forEach((b) => { const i = +b.dataset.k; b.onclick = () => { lastKeyFrom = 'row'; markKey(o, i); }; b.onkeydown = (e) => rowKey(e, o, i, 'row'); });
  $$('[data-m]', L).forEach((b) => { const i = +b.dataset.m; b.onclick = () => rowMenu(o, i, b); b.onkeydown = (e) => rowKey(e, o, i, 'row'); });
  $$('[data-add]', L).forEach((b) => b.onclick = () => { const t = b.dataset.add; if (b.getAttribute('aria-disabled') === 'true') { say('Not possible: labels on a picture cannot use a whole-picture area (HOT-01).'); return; } setTool(t === 'rect' ? 'rect' : t); focusCanvas(); });
  const yes = $('#offer-yes'); if (yes) { yes.onclick = () => { snap(); o.max = 2; o.areas[S.offer.i].correct = true; const i = S.offer.i; S.offer = null; render(); focusRowLabel(i); say(`Students now pick up to 2 areas. Marked correct: ${areaName(o, i)}.`); }; $('#offer-no').onclick = () => { snap(); o.areas.forEach((a) => a.correct = false); o.areas[S.offer.i].correct = true; const i = S.offer.i; S.offer = null; render(); focusRowLabel(i); say(`Replaced. Correct: ${areaName(o, i)}.`); }; }
  const om = $('#offer-max'); if (om) { om.onclick = () => { snap(); o.max = S.offer.n; S.offer = null; render(); focusCanvas(); say(`Students now mark up to ${o.max} points.`); }; $('#offer-keep').onclick = () => { S.offer = null; render(); focusCanvas(); say('Kept at one point. Any accepted area gives the point.'); }; }
  const ro = $('#reorder'); if (ro) ro.onclick = () => { snap(); o.areas.sort((a, b) => { const A = bbox(a, o), B = bbox(b, o); return (A[1] - B[1]) || (A[0] - B[0]); }); render(); focusRowLabel(0); say(`Legend sorted top to bottom: ${o.areas.map((a) => a.label).join(', ')}. The correct order is unchanged.`); };
  $$('[data-lb]', L).forEach((inp) => { const j = +inp.dataset.lb; inp.onfocus = () => { if (S.label !== j) { S.label = j; S.area = null; renderProps(); renderCanvasOnly(); } }; inp.oninput = () => { const l = o.labels[j]; if (l.kind === 'img') l.alt = inp.value; else l.text = inp.value; renderProblems(); }; });
  $$('[data-lbsel]', L).forEach((b) => b.onclick = () => { S.label = +b.dataset.lbsel; S.area = null; render(); const f = $('#pp-lmax'); f && f.focus(); });
  const ap = $('#add-plabel'); if (ap) ap.onclick = () => openLabelDialog(o);
  const at = $('#add-tlabel'); if (at) at.onclick = () => { snap(); o.labels.push({ id: uniqLabelId(o, 'WORD'), kind: 'text', text: '', matchMax: 1, matchMin: 0, group: '', tmpl: '', showHide: 'show' }); render(); $(`#lb-l-${o.labels.length - 1}`).focus(); };
  const oa = $('#obj-alt'); if (oa) oa.oninput = () => { o.obj.alt = oa.value; };
  // pairs grid: roving checkboxes
  const cells = $$('.pgrid input', L);
  if (cells.length) {
    (cells.find((c) => c.checked) || cells[0]).tabIndex = 0;
    cells.forEach((c) => {
      c.onchange = () => { snap(); const r = c.dataset.pr, k = c.dataset.pc; if (c.checked) o.pairs.push([r, k]); else o.pairs = o.pairs.filter((p) => !((p[0] === r && p[1] === k) || (o.type === 'gassoc' && p[0] === k && p[1] === r))); const id = `${r}|${k}`; render(); const n = $(`.pgrid input[data-pr="${r}"][data-pc="${k}"]`); if (n) { $$('.pgrid input').forEach((x) => x.tabIndex = -1); n.tabIndex = 0; n.focus(); } say(`${c.checked ? 'Correct' : 'Removed'}: ${c.getAttribute('aria-label')}. ${o.pairs.length} correct ${o.type === 'ggap' ? 'placement' : 'pair'}${o.pairs.length === 1 ? '' : 's'}.`); };
      c.onkeydown = (e) => {
        const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (!d) return; e.preventDefault();
        let r = +c.dataset.r, k = +c.dataset.c; let n;
        for (let s = 0; s < 20 && !n; s++) { r += d[0]; k += d[1]; n = $(`.pgrid input[data-r="${r}"][data-c="${k}"]`); if (!n && ($(`.pgrid input[data-r="${r}"]`) == null && $(`.pgrid input[data-c="${k}"]`) == null)) break; }
        if (n) { cells.forEach((x) => x.tabIndex = -1); n.tabIndex = 0; n.focus(); }
      };
    });
  }
}
function rowKey(e, o, i, from) {
  const mod = e.ctrlKey || e.metaKey;
  if (e.key === 'Enter' && mod) { e.preventDefault(); lastKeyFrom = from; markKey(o, i); return; }
  if (e.key === 'Enter' && from === 'label') { e.preventDefault(); if (o.areas[i + 1]) focusRowLabel(i + 1); else { focusCanvas(); say('Last area. Back in the picture: R, C or P draws the next one.'); } return; }
  if (e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); moveRow(o, i, e.key === 'ArrowUp' ? -1 : 1, from); return; }
  if (e.key === 'F10' && e.shiftKey || e.key === 'ContextMenu') { e.preventDefault(); rowMenu(o, i, $(`#lg-m-${i}`)); return; }
  if (e.key === 'Escape') { e.preventDefault(); closePane(); }
}
function moveRow(o, i, d, from) {
  const j = i + d; const a = o.areas[i];
  if (a.shape === 'default') { say('The whole-picture area always stays last (HOT-01).'); return; }
  if (j < 0 || j >= o.areas.length) { say(d < 0 ? 'Already at the top.' : 'Already at the bottom.'); return; }
  if (o.areas[j].shape === 'default') { say('Not possible: the whole-picture area must stay last (HOT-01).'); return; }
  snap(); o.areas.splice(i, 1); o.areas.splice(j, 0, a); S.area = j; render();
  if (from === 'label') focusRowLabel(j); else { const b = $(`#lg-m-${j}`); b && b.focus(); }
  say(`Moved to position ${j + 1} of ${o.areas.length}. Keyboard students now reach it ${ord(j + 1)}${j === 0 ? 'st' : j === 1 ? 'nd' : j === 2 ? 'rd' : 'th'}.${o.type === 'gorder' ? ' The correct order is unchanged.' : ''}`);
}
function rowMenu(o, i, anchor) {
  const isD = o.areas[i].shape === 'default';
  menuAt(anchor, `<h4>Area ${i + 1}</h4>${o.type === 'hotspot' ? `<div role="menuitem" data-v="mark"><span></span><span>${o.areas[i].correct ? 'Not correct' : 'Mark correct'}</span><small>Ctrl+Enter</small></div>` : ''}${o.type === 'gorder' ? `<div role="menuitem" data-v="mark"><span></span><span>${o.order.includes(o.areas[i].id) ? 'Remove position' : 'Give next position'}</span><small>Ctrl+Enter</small></div>` : ''}
    <div role="menuitem" data-v="up" ${isD ? 'aria-disabled="true" data-why="The whole-picture area stays last."' : ''}><span></span><span>Move up</span><small>Alt+Shift+↑ · earlier in the tab order</small></div>
    <div role="menuitem" data-v="down" ${isD ? 'aria-disabled="true" data-why="The whole-picture area stays last."' : ''}><span></span><span>Move down</span><small>Alt+Shift+↓</small></div>
    <div role="menuitem" data-v="edit"><span></span><span>Coordinates and settings…</span><small>Properties › This area</small></div>
    <div role="menuitem" data-v="del">${ico('i-trash')}<span>Delete area</span><small>Delete in the picture</small></div>`, (v) => {
    if (v === 'mark') { lastKeyFrom = 'row'; markKey(o, i); }
    if (v === 'up' || v === 'down') moveRow(o, i, v === 'up' ? -1 : 1, 'row');
    if (v === 'edit') { S.area = i; render(); const f = $('#pp-shape'); f && f.focus(); }
    if (v === 'del') { deleteArea(o, i); }
  });
}

// ---------- try it ----------
function toggleTry() {
  const o = cur(); if (!o) return;
  S.trying = !S.trying; S.drawing = null; S.ptEdit = null;
  S.tr = { sel: [], seq: [], pairs: [], pts: [], pend: null, lab: null, res: '', xh: { x: Math.round(o.pic.w / 2), y: Math.round(o.pic.h / 2) } };
  renderPane(); renderCtx(); renderProps();
  if (S.trying) { const f = $('.try-hot') || $('#cv'); f.focus(); say(`Trying ${T[o.type].long.toLowerCase()} as a student. Fill in the correct answer checks your answer key. Esc goes back to editing.`); }
  else { focusCanvas(); say('Back to editing.'); }
}
function tryBar(o) {
  return `<div class="trybar" role="group" aria-label="Try it"><b>Trying as a student</b><button class="btn" type="button" id="try-check">Check answer</button><button class="btn" type="button" id="try-fill">Fill in the correct answer</button><button class="btn" type="button" id="try-reset">Reset</button><span class="res" id="try-res">${S.tr && S.tr.res ? S.tr.res : ''}</span></div>`;
}
function tryLayer(o) {
  const t = S.tr; let s = '';
  if (o.type === 'selectpoint' || o.type === 'posobj') {
    if (t.checked) o.areas.forEach((a) => s += shapeSVG(a, o, 'ov-shape acc'));
    t.pts.forEach((p) => { if (o.type === 'posobj' && o.obj) { const cp = cpOf(o.obj); s += `<image href="${picURL(o.obj.key)}" x="${p.x - cp[0]}" y="${p.y - cp[1]}" width="${o.obj.w}" height="${o.obj.h}"/>`; } s += `<circle class="try-pt" cx="${p.x}" cy="${p.y}" r="4"/>`; });
    const { x, y } = t.xh; s += `<g class="xhair"><line x1="${x}" y1="0" x2="${x}" y2="${o.pic.h}"/><line x1="0" y1="${y}" x2="${o.pic.w}" y2="${y}"/><circle cx="${x}" cy="${y}" r="6"/></g>`;
    return s;
  }
  o.areas.forEach((a, i) => {
    const on = t.sel.includes(a.id) || t.seq.includes(a.id) || t.pend === a.id;
    const role = o.type === 'hotspot' ? (o.max === 1 ? 'radio' : 'checkbox') : 'button';
    const lab = a.label || `area ${i + 1}`;
    s += `<g class="try-hot${on ? ' on' : ''}" tabindex="0" role="${role}" ${role !== 'button' ? `aria-checked="${on}"` : ''} aria-label="${esc(lab)}${o.type === 'gorder' && t.seq.includes(a.id) ? ', number ' + (t.seq.indexOf(a.id) + 1) : ''}" data-t="${a.id}">${shapeSVG(a, o, '')}</g>`;
    if (o.type === 'gorder' && t.seq.includes(a.id)) { const [x, y] = centroid(a, o); s += `<circle cx="${x}" cy="${y}" r="11" fill="#fff" stroke="#222"/><text class="try-num" x="${x}" y="${y}">${t.seq.indexOf(a.id) + 1}</text>`; }
  });
  t.pairs.forEach((p) => {
    if (o.type === 'ggap') { const l = o.labels.find((x) => x.id === p[0]), a = o.areas.find((x) => x.id === p[1]); if (l && a) { const b = bbox(a, o); if (l.kind === 'img') s += `<image href="${picURL(l.key)}" x="${b[0] + 2}" y="${b[1] + 2}" width="${Math.min(40, b[2] - b[0] - 4)}" height="${Math.min(40, b[3] - b[1] - 4)}"/>`; else s += `<text x="${b[0] + 4}" y="${b[1] + 16}" font-size="13">${esc(l.text)}</text>`; } }
    else { const A = o.areas.find((x) => x.id === p[0]), B = o.areas.find((x) => x.id === p[1]); if (A && B) { const a = centroid(A, o), b = centroid(B, o); s += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#222" stroke-width="3"/>`; } }
  });
  return s;
}
const cpOf = (ob) => ob.cp === 'bottom' ? [Math.round(ob.w / 2), ob.h] : ob.cp === 'centre' ? [Math.round(ob.w / 2), Math.round(ob.h / 2)] : ob.cp;
function tryTray(o) {
  if (o.type === 'ggap') return `<div class="trylabels" role="group" aria-label="Labels">${o.labels.map((l) => `<button type="button" data-lab="${l.id}" aria-pressed="${S.tr.lab === l.id}" class="${S.tr.pairs.filter((p) => p[0] === l.id).length >= (l.matchMax || 99) ? 'used' : ''}" aria-label="${esc(l.alt || l.text)}">${l.kind === 'img' ? `<img src="${picURL(l.key)}" alt="" width="40" height="40">` : `<span style="padding:4px 8px;display:inline-block;line-height:1.3">${esc(l.text)}</span>`}</button>`).join('')}</div><p class="cvhint">Choose a label, then an area (Enter on each).</p>`;
  if (o.type === 'posobj') return `<p class="cvhint">Students move the object: click the picture, or arrows + Enter. ${o.obj ? `<img src="${picURL(o.obj.key)}" alt="" width="${o.obj.w}" height="${o.obj.h}" style="vertical-align:middle">` : ''}</p>`;
  if (o.type === 'selectpoint') return '<p class="cvhint">Students click a point: mouse, or arrows + Enter.</p>';
  return '<p class="cvhint">Students click areas (Tab goes through them in legend order; Enter or Space chooses).</p>';
}
function bindTry(o, cv) {
  $('#try-check').onclick = () => tryCheck(o);
  $('#try-fill').onclick = () => tryFill(o);
  $('#try-reset').onclick = () => { S.tr = { sel: [], seq: [], pairs: [], pts: [], pend: null, lab: null, res: '', xh: S.tr.xh }; renderPane(); focusCanvas(); say('Reset.'); };
  $$('.try-hot', cv).forEach((g) => { g.onclick = (e) => { e.stopPropagation(); tryPick(o, g.dataset.t); }; g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); tryPick(o, g.dataset.t); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); toggleTry(); } }; });
  $$('[data-lab]').forEach((b) => b.onclick = () => { S.tr.lab = b.dataset.lab; renderCanvas(); const f = $('.try-hot'); f && f.focus(); say(`${b.getAttribute('aria-label')} chosen. Now choose an area.`); });
  if (o.type === 'selectpoint' || o.type === 'posobj') cv.addEventListener('pointerdown', (e) => { const r = cv.getBoundingClientRect(); tryPoint(o, { x: Math.round((e.clientX - r.left) / S.zoom), y: Math.round((e.clientY - r.top) / S.zoom) }); });
}
function tryKey(e, o) {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); toggleTry(); return; }
  if (o.type !== 'selectpoint' && o.type !== 'posobj') return;
  const ar = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (ar) { e.preventDefault(); const d = e.shiftKey ? 1 : 10; S.tr.xh = { x: clamp(S.tr.xh.x + ar[0] * d, 0, o.pic.w), y: clamp(S.tr.xh.y + ar[1] * d, 0, o.pic.h) }; renderCanvas(); focusCanvas(); return; }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tryPoint(o, { ...S.tr.xh }); }
}
function tryPoint(o, p) {
  const t = S.tr; const max = o.max || 99;
  if (t.pts.length >= max) t.pts.shift();
  t.pts.push(p); t.checked = false; t.res = ''; renderPane(); focusCanvas(); say(`${o.type === 'posobj' ? 'Object placed' : 'Point'} at ${p.x}, ${p.y}.`);
}
function tryPick(o, id) {
  const t = S.tr; const i = o.areas.findIndex((a) => a.id === id);
  if (o.type === 'hotspot') { if (t.sel.includes(id)) t.sel = t.sel.filter((x) => x !== id); else { if (o.max === 1) t.sel = []; if (o.max && t.sel.length >= o.max) { say(`You can choose up to ${o.max}.`); return; } t.sel.push(id); } }
  if (o.type === 'gorder') { if (t.seq.includes(id)) t.seq = t.seq.filter((x) => x !== id); else t.seq.push(id); }
  if (o.type === 'gassoc') { if (!t.pend) t.pend = id; else if (t.pend === id) t.pend = null; else { t.pairs.push([t.pend, id]); t.pend = null; } }
  if (o.type === 'ggap') { if (!t.lab) { say('Choose a label first.'); return; } t.pairs = t.pairs.filter((p) => p[1] !== id || o.areas[i].matchMax !== 1); t.pairs.push([t.lab, id]); t.lab = null; }
  t.res = ''; renderPane(); const g = $(`.try-hot[data-t="${id}"]`); g && g.focus();
  say(`${o.areas[i].label || 'Area ' + (i + 1)}${o.type === 'gorder' && t.seq.includes(id) ? ': number ' + (t.seq.indexOf(id) + 1) : t.sel.includes(id) ? ': chosen' : ''}.`);
}
function tryScore(o) {
  const t = S.tr;
  const eqSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  const pk = (p, sym) => sym ? [...p].sort().join(' ') : p.join(' ');
  if (o.type === 'hotspot') { const ok = eqSet(t.sel, o.areas.filter((a) => a.correct).map((a) => a.id)); return [ok ? 1 : 0, 1]; }
  if (o.type === 'gorder') { const ok = t.seq.length === o.order.length && t.seq.every((x, i) => x === o.order[i]); return [ok ? 1 : 0, 1]; }
  if (o.type === 'gassoc' || o.type === 'ggap') { const s = o.type === 'gassoc'; const ok = eqSet(t.pairs.map((p) => pk(p, s)), o.pairs.map((p) => pk(p, s))); return [ok ? 1 : 0, 1]; }
  let sc = 0; o.areas.forEach((a) => { if (t.pts.some((p) => inside(a, p.x, p.y))) sc += a.value; });
  return [sc, o.areas.reduce((s, a) => s + a.value, 0)];
}
function tryCheck(o) {
  const [s, m] = tryScore(o); const t = S.tr; t.checked = true;
  let extra = '';
  if (accType(o)) extra = t.pts.length ? ' · ' + t.pts.map((p) => { const i = o.areas.findIndex((a) => inside(a, p.x, p.y)); return i >= 0 ? `${p.x}, ${p.y} is inside accepted area ${i + 1}` : `${p.x}, ${p.y} is outside every accepted area`; }).join('; ') : ' · no point yet';
  t.res = `Score ${s} of ${m} · ${s === m && m ? 'correct' : s ? 'partly correct' : 'not correct'}${extra}`;
  S.done.try = true; renderPane(); renderPath(); $('#try-check').focus(); say(t.res);
}
function tryFill(o) {
  const t = S.tr;
  if (o.type === 'hotspot') t.sel = o.areas.filter((a) => a.correct).map((a) => a.id);
  if (o.type === 'gorder') t.seq = [...o.order];
  if (o.type === 'gassoc' || o.type === 'ggap') t.pairs = o.pairs.map((p) => [...p]);
  if (accType(o)) t.pts = o.areas.map((a) => ({ x: a.pt[0], y: a.pt[1] }));
  tryCheck(o); $('#try-fill').focus();
}

// ---------- properties ----------
const fld = (id, label, ctl, help, qnm, top) => `<div class="field${top ? ' top' : ''}"><label for="${id}">${label}</label>${ctl}${help ? `<span class="help">${help}</span>` : ''}${qnm ? `<span class="qn">${qnm}</span>` : ''}</div>`;
const sec = (id, title, hint, body, open = true) => `<details class="sec" ${open ? 'open' : ''} id="${id}"><summary>${ico('i-chev-r', 'i chev')}${title}<span class="hint">${hint || ''}</span></summary><div class="fields">${body}</div></details>`;
const segc = (id, label, opts, val, qnm) => `<div class="field"><span id="${id}-l">${label}</span><span class="seg" role="radiogroup" aria-labelledby="${id}-l" id="${id}">${opts.map(([v, t], k) => `<button type="button" role="radio" aria-checked="${String(v) === String(val)}" tabindex="${String(v) === String(val) ? 0 : -1}" data-v="${v}">${t}</button>`).join('')}</span>${qnm ? `<span class="qn">${qnm}</span>` : ''}</div>`;
function renderProps() {
  const P = $('#pb-p'), A = $('#pb-a');
  const openState = {}; $$('details.sec', P).forEach((d) => openState[d.id] = d.open);
  let o = cur() || (S.sel && S.sel.kind === 'obj' ? objs().find((x) => x.id === S.sel.id) : null);
  if (!o) {
    if (S.sel && S.sel.kind === 'pic') { const b = S.blocks[S.sel.bi]; P.innerHTML = `<div class="crumbs">Item text › Picture</div><div class="ptitle"><b>Picture</b><span class="muted">${esc(PICS[b.key].file)}</span></div>` + sec('s-pic', 'Picture', '', fld('pp-palt', 'Description', `<input class="inp" id="pp-palt" value="${esc(b.alt)}">`, 'What a screen reader says.', 'alt') + `<div class="field"><span></span><button class="btn" type="button" id="pp-mk">Make it a question…</button><span class="help">Click areas, mark a point, put areas in order, label it, place an object.</span></div>`); $('#pp-palt').oninput = (e) => { b.alt = e.target.value; renderProblems(); }; $('#pp-mk').onclick = () => openMakeMenu($('#pp-mk')); }
    else P.innerHTML = `<div class="crumbs">Item text</div><div class="ptitle"><b>Text</b><span class="muted">Select a picture or a question to see its properties.</span></div>`;
    A.innerHTML = '<div class="fields"><p class="muted">Select a picture or question.</p></div>'; return;
  }
  const a = cur() && S.area != null ? o.areas[S.area] : null;
  const l = cur() && S.label != null ? o.labels[S.label] : null;
  let h = `<div class="crumbs">Item text › <b>${T[o.type].long} ${o.n}</b>${a ? ` › Area ${S.area + 1}` : ''}${l ? ` › Label ${String.fromCharCode(65 + S.label)}` : ''}</div>
    <div class="ptitle"><b>${T[o.type].long}</b><span class="qn">${T[o.type].qti}</span><div><button class="btn link" type="button" id="pp-swap">Change question type…</button></div></div>`;
  // 1 How students answer
  let how = '';
  const rng = (lab, minv, maxv, qa, qb, minLabel = 'at least') => `<div class="field"><span>${lab}</span><span class="range"><label>${minLabel} <input class="num" type="number" min="0" id="pp-min" value="${minv ?? ''}"></label><label>at most <input class="num" type="number" min="0" id="pp-max" value="${maxv ?? ''}"></label></span><span class="qn">${qa} · ${qb}</span></div>`;
  if (o.type === 'hotspot' || o.type === 'selectpoint') {
    const unit = o.type === 'hotspot' ? 'area' : 'point';
    how += segc('pp-pick', o.type === 'hotspot' ? 'Students pick' : 'Students mark', [['1', `One ${unit}`], ['n', 'Up to…'], ['0', 'Any number']], o.max === 1 ? '1' : o.max === 0 ? '0' : 'n', 'max-choices');
    if (o.max !== 1 && o.max !== 0) how += rng('Range', o.min, o.max, 'min-choices', 'max-choices');
    if (o.type === 'selectpoint') how += `<p class="help muted" style="margin:0">QTI's own default is “any number”; this editor starts with one point, because that is what most questions mean.</p>`;
  }
  if (o.type === 'gorder') { how += segc('pp-ord', 'Students order', [['all', 'All areas'], ['some', 'Some of them']], o.min == null ? 'all' : 'some', 'min-choices'); if (o.min != null) how += rng('Range', o.min, o.max, 'min-choices', 'max-choices'); }
  if (o.type === 'gassoc' || o.type === 'ggap') how += fld('pp-maxa', o.type === 'ggap' ? 'Students place up to' : 'Students make up to', `<span class="range"><input class="num" type="number" min="0" id="pp-maxa" value="${effMax(o)}"> ${o.type === 'ggap' ? 'labels' : 'pairs'}</span>`, o.maxAuto ? (o.type === 'ggap' ? 'Follows the number of areas until you change it. 0 = no limit.' : 'Follows the number of correct pairs until you change it. 0 = no limit.') : 'Set by you. 0 = no limit.', 'max-associations') + fld('pp-mina', 'At least', `<input class="num" type="number" min="0" id="pp-mina" value="${o.min ?? 0}">`, '', 'min-associations');
  if (o.type === 'posobj') { how += segc('pp-pick', 'Students place it', [['1', 'Once'], ['n', 'Up to…'], ['0', 'Any number of times']], o.max === 1 ? '1' : o.max === 0 ? '0' : 'n', 'max-choices'); how += fld('pp-pmin', 'At least', `<input class="num" type="number" min="1" id="pp-pmin" value="${o.min ?? ''}" placeholder="—">`, 'Empty = no minimum. If set, at least 1 (POS-01).', 'min-choices'); }
  h += sec('s-how', '1 How students answer', '', how);
  // 2 Correct answer
  let ca = '';
  if (o.type === 'hotspot') ca = `<div class="field top"><span>Correct</span><span class="alist">${o.areas.map((x, i) => `<label class="chkl"><input type="checkbox" data-cc="${i}" ${x.correct ? 'checked' : ''}> ${i + 1} ${esc(x.label || '(no description)')}</label>`).join('') || '<span class="muted">No areas yet</span>'}</span><span class="help">Same as Mark correct in the legend.</span></div>`;
  if (o.type === 'gorder') ca = `<div class="field top"><span>Correct order</span><span>${o.order.length ? '<ol style="margin:0;padding-left:18px">' + o.order.map((id) => { const i = o.areas.findIndex((x) => x.id === id); return `<li>${i + 1} ${esc(o.areas[i].label)}</li>`; }).join('') + '</ol>' : '<span class="muted">Not set</span>'}</span><span class="help">Ctrl+Enter on the areas in order. Separate from the legend order, which is the tab order.</span></div>`;
  if (o.type === 'gassoc' || o.type === 'ggap') ca = `<div class="field top"><span>${o.type === 'ggap' ? 'Placements' : 'Pairs'}</span><span>${o.pairs.map((p) => { const lb = o.labels.find((x) => x.id === p[0]); const A1 = o.areas.findIndex((x) => x.id === p[0]); const A2 = o.areas.findIndex((x) => x.id === p[1]); return o.type === 'ggap' ? `${esc(lb ? (lb.alt || lb.text) : p[0])} → ${A2 + 1}` : `${A1 + 1} – ${A2 + 1}`; }).join('<br>') || '<span class="muted">None</span>'}</span><span class="help">Tick them in the grid under the legend.</span></div>`;
  if (accType(o)) ca = o.areas.map((x, i) => `<div class="field"><span>Point ${i + 1}</span><span class="range"><label>x <input class="num" type="number" data-ptx="${i}" value="${x.pt[0]}"></label><label>y <input class="num" type="number" data-pty="${i}" value="${x.pt[1]}"></label></span><span class="help">Inside accepted area ${i + 1} (${SHAPES[x.shape].toLowerCase()}).</span></div>`).join('') || '<p class="muted" style="margin:0">No correct point yet.</p>';
  ca += `<div class="field"><span>Points</span><span>1 if fully correct${accType(o) ? ' · 1 per accepted area' : ''} <button class="btn link" type="button" id="pp-scoring">Scoring… (step 4)</button></span>${accType(o) ? '<span class="qn">qti-correct-response · qti-area-mapping</span>' : '<span class="qn">qti-correct-response</span>'}</div>`;
  h += sec('s-ca', '2 Correct answer', '', ca);
  // 3 Look
  let look = '';
  if (o.type !== 'selectpoint' && o.type !== 'posobj') look += segc('pp-selc', 'Chosen areas look', [['', 'Player default'], ['dark', 'Dark'], ['light', 'Light']], o.cls.sel, 'qti-selections-dark | -light');
  if (o.type === 'hotspot' || o.type === 'ggap') look += fld('pp-unsel', 'Outlines', `<label class="chkl"><input type="checkbox" id="pp-unsel" ${o.cls.unsel ? 'checked' : ''}> Hide areas until a student chooses one</label>`, '', 'qti-unselected-hidden');
  if (o.type === 'ggap') look += segc('pp-cpos', 'Labels', [['', 'Default'], ['top', 'Above'], ['bottom', 'Below'], ['left', 'Left'], ['right', 'Right']], o.cls.pos, 'qti-choices-top|bottom|left|right') + fld('pp-cw', 'Label tray width', `<span class="range"><input class="num" type="number" id="pp-cw" value="${o.cls.width}"> px</span>`, '', 'data-choices-container-width');
  look += fld('pp-ocls', 'Other classes', `<input class="inp" id="pp-ocls" value="${esc(o.extraClass)}" placeholder="Search classes…">`, '', 'class');
  h += sec('s-look', '3 Look', '', look, false);
  // Picture
  let pic = fld('pp-alt', 'Description', `<input class="inp" id="pp-alt" value="${esc(o.pic.alt)}" ${o.pic.alt ? '' : 'aria-invalid="true"'} aria-describedby="pp-alt-h">`, `<span id="pp-alt-h">What a screen reader says. Describe the picture, not the answer.</span>`, 'alt');
  pic += `<div class="field"><span>File</span><span>${esc(PICS[o.pic.key].file)} <button class="btn link" type="button" id="pp-chg">Change…</button></span><span class="qn">src</span></div>`;
  pic += fld('pp-emb', 'Embed as', `<select class="sel" id="pp-emb"><option value="img" ${o.pic.embed === 'img' ? 'selected' : ''}>Picture (img, recommended)</option><option value="picture" ${o.pic.embed === 'picture' ? 'selected' : ''}>Picture with alternatives (picture)</option><option value="object" ${o.pic.embed === 'object' ? 'selected' : ''}>Object (old)</option></select>`, '', 'img | picture | object');
  pic += `<div class="field"><span>Size</span><span class="range"><label>W <input class="num" type="number" id="pp-w" value="${o.pic.w}"></label><label>H <input class="num" type="number" id="pp-h" value="${o.pic.h}"></label></span><span class="help">Areas are measured on the picture at this size.</span><span class="qn">width · height</span></div>`;
  pic += fld('pp-fol', 'When resizing', `<label class="chkl"><input type="checkbox" id="pp-fol" ${o.pic.follow ? 'checked' : ''}> Areas move and scale with the picture</label>`, 'QTI does not do this by itself: without it, the areas stay where they are.');
  pic += segc('pp-unit', 'Store positions in', [['px', 'Pixels'], ['pct', 'Percent of the picture']], o.unit, 'coords');
  if (o.type === 'posobj' && o.obj) pic += `<div class="field"><span>Object</span><span>${esc(PICS[o.obj.key].file)} · ${o.obj.w} × ${o.obj.h}</span></div>` + segc('pp-cp', 'Point that counts', [['centre', 'Middle'], ['bottom', 'Bottom middle'], ['custom', 'Custom']], Array.isArray(o.obj.cp) ? 'custom' : o.obj.cp, 'center-point') + (Array.isArray(o.obj.cp) ? `<div class="field"><span></span><span class="range"><label>x <input class="num" type="number" id="pp-cpx" value="${o.obj.cp[0]}"></label><label>y <input class="num" type="number" id="pp-cpy" value="${o.obj.cp[1]}"></label></span></div>` : '');
  h += sec('s-pic', 'Picture', o.pic.alt ? '' : 'not described', pic, !o.pic.alt);
  // This area
  if (a) {
    let ar = fld('pp-shape', 'Shape', `<select class="sel" id="pp-shape">${Object.entries(SHAPES).filter(([k]) => !(k === 'default' && (o.type === 'ggap' || accType(o)))).map(([k, v]) => `<option value="${k}" ${a.shape === k ? 'selected' : ''}>${v}</option>`).join('')}</select>`, '', 'shape');
    const cf = (id, lab, v) => `<label>${lab}</label><input class="num" type="number" id="${id}" value="${v}">`;
    if (a.shape === 'rect') ar += `<div class="field top"><span>Position (px)</span><span class="cgrid">${cf('pc-0', 'Left', a.c[0])}${cf('pc-1', 'Top', a.c[1])}${cf('pc-2', 'Right', a.c[2])}${cf('pc-3', 'Bottom', a.c[3])}</span><span class="qn">coords="${coordsStr(a, o)}"</span></div>`;
    if (a.shape === 'circle') ar += `<div class="field top"><span>Position (px)</span><span class="cgrid">${cf('pc-0', 'Centre x', a.c[0])}${cf('pc-1', 'Centre y', a.c[1])}${cf('pc-2', 'Radius', a.c[2])}</span><span class="qn">coords="${coordsStr(a, o)}"</span></div>`;
    if (a.shape === 'ellipse') ar += `<div class="field top"><span>Position (px)</span><span class="cgrid">${cf('pc-0', 'Centre x', a.c[0])}${cf('pc-1', 'Centre y', a.c[1])}${cf('pc-2', 'Width radius', a.c[2])}${cf('pc-3', 'Height radius', a.c[3])}</span><span class="help warn-t">Old shape; some players ignore it.</span></div>`;
    if (a.shape === 'poly') { ar += `<div class="field top"><span>Points (px)</span><div class="ptsl" role="group" aria-label="Points of the polygon">`; for (let i = 0; i < a.c.length; i += 2) ar += `<div class="pr${S.ptEdit === i / 2 ? ' cur' : ''}"><span class="muted">${i / 2 + 1}</span><input class="num" type="number" id="pc-${i}" value="${a.c[i]}" aria-label="Point ${i / 2 + 1} x"><input class="num" type="number" id="pc-${i + 1}" value="${a.c[i + 1]}" aria-label="Point ${i / 2 + 1} y"><button class="lbtn icon" type="button" data-padd="${i / 2}" aria-label="Add a point after point ${i / 2 + 1}">${ico('i-plus')}</button><button class="lbtn icon" type="button" data-pdel="${i / 2}" aria-label="Remove point ${i / 2 + 1}" ${a.c.length <= 6 ? 'aria-disabled="true"' : ''}>${ico('i-close')}</button></div>`; ar += `</div><span class="help">The first point closes the shape; the editor writes it again at the end.</span><span class="qn">coords="${coordsStr(a, o)}"</span></div>`; }
    if (a.shape === 'default') ar += `<p class="help muted" style="margin:0">Covers the whole picture; always the last area. Written as 0,0,100%,100% (ADR 0011).</p>`;
    if (!accType(o)) ar += fld('pp-label', 'Description', `<input class="inp" id="pp-label" value="${esc(a.label)}">`, 'Same as the legend. What a screen reader says for this area.', 'hotspot-label');
    else ar += fld('pp-val', 'Points', `<input class="num" type="number" id="pp-val" value="${a.value}" disabled>`, 'Set in Scoring (step 4).', 'mapped-value');
    if (o.type === 'gassoc' || o.type === 'ggap') ar += fld('pp-mm', 'Can be used', `<span class="range"><input class="num" type="number" min="0" id="pp-mm" value="${a.matchMax}"> times (0 = no limit)</span>`, '', 'match-max') + fld('pp-mn', 'At least', `<input class="num" type="number" min="0" id="pp-mn" value="${a.matchMin}">`, '', 'match-min') + fld('pp-mg', 'Only with', `<input class="inp" id="pp-mg" value="${esc(a.group)}" placeholder="Any">`, 'Identifiers this area may be paired with.', 'match-group');
    if (!accType(o)) ar += fld('pp-aid', 'Identifier', `<input class="inp" id="pp-aid" value="${esc(a.id)}">`, 'Renaming updates the correct answer.', 'identifier') + `<div class="field"><span>Show only when</span><span class="range"><input class="inp" id="pp-tmpl" value="${esc(a.tmpl)}" placeholder="Template variable (step 6)" style="width:140px"><select class="sel" id="pp-sh" style="width:70px"><option ${a.showHide === 'show' ? 'selected' : ''}>show</option><option ${a.showHide === 'hide' ? 'selected' : ''}>hide</option></select></span><span class="qn">template-identifier · show-hide</span></div>`;
    h += sec('s-area', `This area (${S.area + 1})`, SHAPES[a.shape], ar);
  }
  if (l) {
    let lb = fld('pp-lmax', 'Can be used', `<span class="range"><input class="num" type="number" min="0" id="pp-lmax" value="${l.matchMax}"> times (0 = no limit)</span>`, '', 'match-max') + fld('pp-lmin', 'At least', `<input class="num" type="number" min="0" id="pp-lmin" value="${l.matchMin}">`, '', 'match-min') + fld('pp-lgrp', 'Only on', `<input class="inp" id="pp-lgrp" value="${esc(l.group)}" placeholder="Any area">`, '', 'match-group') + fld('pp-lid', 'Identifier', `<input class="inp" id="pp-lid" value="${esc(l.id)}">`, '', 'identifier');
    if (l.kind === 'img') lb += fld('pp-lol', 'Player label', `<input class="inp" id="pp-lol" value="${esc(l.objLabel)}">`, 'Only for embedded objects.', 'object-label') + `<div class="field"><span>Start position</span><span class="range"><label>top <input class="num" id="pp-ltop" value="${esc(l.top)}"></label><label>left <input class="num" id="pp-lleft" value="${esc(l.left)}"></label></span><span class="qn">top · left</span></div>`;
    lb += `<div class="field"><span>Show only when</span><input class="inp" id="pp-ltmpl" value="${esc(l.tmpl)}" placeholder="Template variable (step 6)"><span class="qn">template-identifier · show-hide</span></div>`;
    h += sec('s-label', `This label (${String.fromCharCode(65 + S.label)})`, l.kind === 'img' ? 'picture' : 'text', lb);
  }
  // 4 Answer variable and more
  const stored = { hotspot: o.max === 1 ? 'one area' : 'several areas', selectpoint: o.max === 1 ? 'one point (x y)' : 'several points', gorder: 'areas in order', gassoc: 'pairs of areas, either way round', ggap: 'a set of placements, label → area', posobj: o.max === 1 ? 'one point on the picture' : 'several points' }[o.type];
  const card = o.type === 'gorder' ? 'ordered' : o.type === 'ggap' ? 'multiple' : o.type === 'gassoc' ? (effMax(o) === 1 ? 'single' : 'multiple') : (o.max === 1 ? 'single' : 'multiple');
  let av = fld('pp-rid', 'Answer name', `<input class="inp" id="pp-rid" value="${esc(o.rid)}">`, 'Renaming updates scoring and feedback.', 'response-identifier');
  av += `<div class="field top"><span>Stored as</span><div class="declbox">${esc(o.rid)}: ${stored}. Follows from the settings above.<br><span class="qn" style="display:inline">base-type <code>${T[o.type].base}</code> · cardinality <code>${card}</code></span></div></div>`;
  const xsdMsg = ['hotspot', 'ggap'].includes(o.type);
  av += fld('pp-mmin', 'Message: too few', `<input class="inp" id="pp-mmin" value="${esc(o.msgMin)}" placeholder="Default message of the player">`, xsdMsg ? '' : 'Stored as a free data- attribute on this type.', 'data-min-selections-message') + fld('pp-mmax', 'Message: too many', `<input class="inp" id="pp-mmax" value="${esc(o.msgMax)}" placeholder="Default message of the player">`, '', 'data-max-selections-message');
  av += fld('pp-id', 'ID', `<input class="inp" id="pp-id" value="${esc(o.idAttr)}">`, '', 'id') + fld('pp-data', 'Data attributes', `<input class="inp" id="pp-data" value="${esc(o.data)}" placeholder="name=value">`, '', 'data-*') + `<div class="field"><span></span><button class="btn link" type="button">Open the answer variable in Structure</button></div>`;
  h += sec('s-av', '4 Answer variable and more', o.rid, av, false);
  P.innerHTML = h;
  $$('details.sec', P).forEach((d) => { if (d.id in openState) d.open = openState[d.id]; });
  bindProps(o, a, l);
  renderA11y(o, a);
}
function bindSeg(id, fn) { const g = $('#' + id); if (!g) return; const bs = $$('button', g); bs.forEach((b, k) => { b.onclick = () => fn(b.dataset.v); b.onkeydown = (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const n = bs[(k + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length]; n.click(); setTimeout(() => { const m = $(`#${id} [data-v="${n.dataset.v}"]`); m && m.focus(); }); } }; }); }
function propChange(fn, focusId) { snap(); fn(); render(); const f = focusId && $('#' + focusId); if (f) f.focus(); }
// text and number fields: commit without rebuilding the panel, so a click elsewhere is never lost
function light() { renderSheet(); const o = cur(); if (o) { renderCanvasOnly(); $('#pane-sum').innerHTML = keySummary(o); $('#pane-next').textContent = nextStep(o); } renderProblems(); renderPath(); if (S.view === 'xml') $('#altview').innerHTML = `<pre id="xmlpre">${esc(itemXML())}</pre>`; }
function propVal(fn) { snap(); fn(); light(); }
const setVal = (id, v) => { const e = $('#' + id); if (e) e.value = v ?? ''; };
function bindProps(o, a, l) {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  on('pp-swap', 'onclick', openSwap);
  on('pp-scoring', 'onclick', () => say('Scoring opens in step 4: points per answer, area mapping and own rules.'));
  bindSeg('pp-pick', (v) => propChange(() => { o.max = v === '1' ? 1 : v === '0' ? 0 : Math.max(2, o.max || 2); if (o.type === 'hotspot' && o.max === 1 && o.areas.filter((x) => x.correct).length > 1) { o.areas.forEach((x, i) => { if (i > o.areas.findIndex((y) => y.correct)) x.correct = false; }); say('One area: only the first correct area stays correct.'); } }, null));
  bindSeg('pp-ord', (v) => propChange(() => { if (v === 'all') { o.min = null; o.max = null; } else { o.min = 1; o.max = o.areas.length; } }));
  on('pp-min', 'onchange', (e) => propVal(() => { let v = Math.max(o.type === 'gorder' ? 1 : 0, +e.target.value || 0); if (o.type === 'gorder') v = Math.min(v, o.areas.length); o.min = v; if (o.max && o.max < v) { o.max = v; say(`Maximum raised to ${v}, because the minimum cannot be higher (MINMAX-01).`); } setVal('pp-min', o.min); setVal('pp-max', o.max); }));
  on('pp-max', 'onchange', (e) => propVal(() => { let v = Math.max(0, +e.target.value || 0); if (o.type === 'gorder') v = clamp(v || o.areas.length, 1, o.areas.length); o.max = v; if (v && o.min > v) { o.min = v; say(`Minimum lowered to ${v} (MINMAX-01).`); } setVal('pp-min', o.min); setVal('pp-max', o.max); }));
  on('pp-maxa', 'onchange', (e) => propVal(() => { o.max = Math.max(0, +e.target.value || 0); o.maxAuto = false; setVal('pp-maxa', o.max); }));
  on('pp-mina', 'onchange', (e) => propVal(() => { o.min = Math.max(0, +e.target.value || 0); const m = effMax(o); if (m && o.min > m) { o.max = o.min; o.maxAuto = false; say(`Maximum raised to ${o.min} (MINMAX-02).`); } setVal('pp-mina', o.min); setVal('pp-maxa', effMax(o)); }));
  on('pp-pmin', 'onchange', (e) => propVal(() => { const v = e.target.value === '' ? null : Math.max(1, +e.target.value); if (e.target.value !== '' && +e.target.value < 1) say('At least 1, or leave it empty (POS-01).'); o.min = v; if (v && o.max && o.max < v) o.max = v; setVal('pp-pmin', o.min); }));
  $$('[data-cc]').forEach((c) => c.onchange = () => { lastKeyFrom = null; markKey(o, +c.dataset.cc); const n = $(`[data-cc="${c.dataset.cc}"]`); n && n.focus(); });
  $$('[data-ptx],[data-pty]').forEach((inp) => inp.onchange = () => propVal(() => { const i = +(inp.dataset.ptx ?? inp.dataset.pty); o.areas[i].pt[inp.dataset.ptx != null ? 0 : 1] = +inp.value; }));
  bindSeg('pp-selc', (v) => propChange(() => { o.cls.sel = v; }));
  on('pp-unsel', 'onchange', (e) => { o.cls.unsel = e.target.checked; renderProblems(); });
  bindSeg('pp-cpos', (v) => propChange(() => { o.cls.pos = v; }));
  on('pp-cw', 'onchange', (e) => { o.cls.width = e.target.value; });
  on('pp-ocls', 'oninput', (e) => { o.extraClass = e.target.value; });
  on('pp-alt', 'oninput', (e) => { o.pic.alt = e.target.value; o.pic.needs = !e.target.value.trim(); e.target.toggleAttribute('aria-invalid', o.pic.needs); renderProblems(); });
  on('pp-alt', 'onchange', () => light());
  on('pp-chg', 'onclick', () => say('Change picture: the same dialog as Insert. Areas stay; if the new picture has another size, they scale with it.'));
  on('pp-emb', 'onchange', (e) => propChange(() => { o.pic.embed = e.target.value; }, 'pp-emb'));
  const resize = (dim) => (e) => propChange(() => { const v = Math.max(1, +e.target.value); const f = dim === 'w' ? v / o.pic.w : v / o.pic.h; if (o.pic.follow) o.areas.forEach((x) => { x.c = x.c.map((n, i) => Math.round(n * (x.shape === 'rect' || x.shape === 'poly' ? (dim === 'w' ? (i % 2 ? 1 : f) : (i % 2 ? f : 1)) : (dim === 'w' ? (i === 1 ? 1 : f) : (i === 0 ? 1 : f))))); if (x.pt) x.pt = [Math.round(x.pt[0] * (dim === 'w' ? f : 1)), Math.round(x.pt[1] * (dim === 'h' ? f : 1))]; }); o.pic[dim] = v; say(o.pic.follow ? 'Picture resized; the areas moved with it.' : 'Picture resized; the areas stayed where they were.'); }, 'pp-' + dim);
  on('pp-w', 'onchange', resize('w')); on('pp-h', 'onchange', resize('h'));
  on('pp-fol', 'onchange', (e) => { o.pic.follow = e.target.checked; });
  bindSeg('pp-unit', (v) => propChange(() => { o.unit = v; say(v === 'pct' ? 'Positions are stored as percentages of the picture. They stay right when a player scales the picture.' : 'Positions are stored in pixels.'); }));
  bindSeg('pp-cp', (v) => propChange(() => { o.obj.cp = v === 'custom' ? cpOf(o.obj) : v; }));
  on('pp-cpx', 'onchange', (e) => propVal(() => { o.obj.cp[0] = +e.target.value; }));
  on('pp-cpy', 'onchange', (e) => propVal(() => { o.obj.cp[1] = +e.target.value; }));
  if (a) {
    on('pp-shape', 'onchange', (e) => propChange(() => { convertShape(a, o, e.target.value); if (e.target.value === 'default') { o.areas.splice(S.area, 1); o.areas.push(a); S.area = o.areas.length - 1; } say(`Area is now a ${SHAPES[a.shape].toLowerCase()}, fitted to the same box.`); }, 'pp-shape'));
    $$('[id^="pc-"]').forEach((inp) => inp.onchange = () => propVal(() => { a.c[+inp.id.slice(3)] = Math.round(+inp.value); }));
    $$('[data-padd]').forEach((b) => b.onclick = () => { addVertex(o, S.area, +b.dataset.padd); const n = $(`[data-padd="${+b.dataset.padd + 1}"]`); n && n.focus(); });
    $$('[data-pdel]').forEach((b) => b.onclick = () => { const k = +b.dataset.pdel; removeVertex(o, S.area, k); const n = $(`[data-pdel="${Math.min(k, a.c.length / 2 - 1)}"]`); n && n.focus(); });
    on('pp-label', 'oninput', (e) => { a.label = e.target.value; renderProblems(); const lf = $(`#lg-l-${S.area}`); if (lf) lf.value = a.label; });
    on('pp-label', 'onchange', () => light());
    on('pp-mm', 'onchange', (e) => propVal(() => { a.matchMax = Math.max(0, +e.target.value); if (a.matchMax && a.matchMin > a.matchMax) a.matchMin = a.matchMax; setVal('pp-mm', a.matchMax); setVal('pp-mn', a.matchMin); }));
    on('pp-mn', 'onchange', (e) => propVal(() => { a.matchMin = Math.max(0, +e.target.value); if (a.matchMax && a.matchMin > a.matchMax) { a.matchMax = a.matchMin; say(`“Can be used” raised to ${a.matchMin} (MINMAX-03).`); } setVal('pp-mm', a.matchMax); setVal('pp-mn', a.matchMin); }));
    on('pp-mg', 'oninput', (e) => { a.group = e.target.value; });
    on('pp-aid', 'onchange', (e) => { const v = e.target.value.trim(); const ok = /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(v) && !o.areas.some((x) => x !== a && x.id === v) && !o.labels.some((x) => x.id === v) && !objs().some((x) => x.rid === v); if (!ok) { e.target.setAttribute('aria-invalid', 'true'); say('Not possible: identifiers start with a letter and are unique in the question (ID-01).'); return; } propChange(() => { const old = a.id; a.id = v; o.order = o.order.map((x) => x === old ? v : x); o.pairs = o.pairs.map((p) => p.map((x) => x === old ? v : x)); }, 'pp-aid'); });
    on('pp-tmpl', 'oninput', (e) => { a.tmpl = e.target.value; });
    on('pp-sh', 'onchange', (e) => { a.showHide = e.target.value; });
  }
  if (l) {
    on('pp-lmax', 'onchange', (e) => propVal(() => { l.matchMax = Math.max(0, +e.target.value); setVal('pp-lmax', l.matchMax); }));
    on('pp-lmin', 'onchange', (e) => propVal(() => { l.matchMin = Math.max(0, +e.target.value); if (l.matchMax && l.matchMin > l.matchMax) l.matchMax = l.matchMin; setVal('pp-lmax', l.matchMax); setVal('pp-lmin', l.matchMin); }));
    on('pp-lgrp', 'oninput', (e) => { l.group = e.target.value; });
    on('pp-lol', 'oninput', (e) => { l.objLabel = e.target.value; });
    on('pp-ltop', 'oninput', (e) => { l.top = e.target.value; });
    on('pp-lleft', 'oninput', (e) => { l.left = e.target.value; });
    on('pp-ltmpl', 'oninput', (e) => { l.tmpl = e.target.value; });
  }
  on('pp-rid', 'onchange', (e) => { const v = e.target.value.trim(); if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(v) || objs().some((x) => x !== o && x.rid === v)) { e.target.setAttribute('aria-invalid', 'true'); say('Not possible: the answer name must be unique and start with a letter (BIND-01).'); return; } propChange(() => { o.rid = v; }, 'pp-rid'); });
  on('pp-mmin', 'oninput', (e) => { o.msgMin = e.target.value; });
  on('pp-mmax', 'oninput', (e) => { o.msgMax = e.target.value; });
  on('pp-id', 'oninput', (e) => { o.idAttr = e.target.value; });
  on('pp-data', 'oninput', (e) => { o.data = e.target.value; });
}
function renderA11y(o, a) {
  const A = $('#pb-a');
  const acc = accType(o);
  const described = o.areas.filter((x) => x.label.trim()).length;
  A.innerHTML = `<div class="fields">
    <h3 style="margin:4px 0 0;font-size:var(--qe-fs-m)">Students who cannot see the picture</h3>
    ${acc ? `<p style="margin:0">A point or position can only be given by looking: QTI has no text route for this question type. What you can do:</p>
      <ul style="margin:0;padding-left:18px"><li>describe the picture in detail in the text and link it (<span class="qn" style="display:inline">aria-describedby</span>) <button class="btn link" type="button">Add a long description…</button></li><li>offer the same question as <b>Click areas</b>, with the places as described areas, for students who need it <button class="btn link" type="button">Make a click-areas version…</button> (alternative content and PNP: step 7)</li></ul>`
      : `<p style="margin:0">Screen reader users tab through the areas in legend order and hear each description. <b>${described} of ${o.areas.length}</b> areas described.</p>${o.type === 'gorder' ? '<p class="help" style="margin:0">Describe what is there, not the step (“grey cloud with rain”, not “step 3”).</p>' : ''}`}
    ${fld('pa-alt', 'Picture description', `<input class="inp" id="pa-alt" value="${esc(o.pic.alt)}">`, 'Same as Properties › Picture.', 'alt')}
    ${a && !acc ? fld('pa-hl', `Area ${S.area + 1} label`, `<input class="inp" id="pa-hl" value="${esc(a.label)}">`, 'Same as the legend description.', 'hotspot-label') : ''}
    ${fld('pa-lab', 'Screen reader label', `<input class="inp" id="pa-lab" placeholder="From the question text">`, '', 'aria-label')}
    ${fld('pa-desc', 'Described by', `<select class="sel" id="pa-desc"><option>—</option><option>Paragraph 2</option></select>`, '', 'aria-describedby')}
    ${fld('pa-tts', 'Reading aloud', `<label class="chkl"><input type="checkbox" id="pa-tts"> Do not read aloud</label>`, '', 'data-qti-suppress-tts')}
    <div class="field"><span></span><button class="btn link" type="button">All ARIA attributes (46)…</button></div></div>`;
  const pa = $('#pa-alt'); pa.oninput = () => { o.pic.alt = pa.value; o.pic.needs = !pa.value.trim(); renderProblems(); };
  const ph = $('#pa-hl'); if (ph) ph.oninput = () => { a.label = ph.value; renderProblems(); };
}

// ---------- change type ----------
function openSwap() {
  const o = cur() || objs().find((x) => x.id === S.sel.id); if (!o) return;
  const fam = ['hotspot', 'gorder', 'gassoc'];
  const targets = GRAPHIC.filter((t) => t !== o.type).concat(['choice']);
  const rows = (t) => {
    if (!fam.includes(o.type) || !(fam.includes(t) || t === 'choice')) return [['Everything', 'not possible', o.type === 'ggap' || t === 'ggap' ? 'Labels on a picture has labels as well as areas; the other types do not.' : 'Points and positions have no areas students can see; the answer is a place, not a choice.']];
    const r = [['Picture and description', 'kept', 'Same picture.'], [`Areas (${o.areas.length})`, t === 'choice' ? 'become answers, using their descriptions' : 'kept, same shapes and descriptions', t === 'choice' ? 'The picture stays above the question as a normal picture.' : 'Same kind of area.']];
    if (o.type === 'hotspot') r.push([`Correct areas (${o.areas.filter((a) => a.correct).length})`, t === 'choice' ? 'kept as correct answers' : 'not kept', t === 'gorder' ? 'Give each area its position with Ctrl+Enter.' : t === 'gassoc' ? 'Pairs are a different answer; tick them in the grid.' : '']);
    if (o.type === 'gorder') r.push([`Correct order (${o.order.length})`, 'not kept', 'An order is not a set of correct areas.']);
    if (o.type === 'gassoc') r.push([`Correct pairs (${o.pairs.length})`, 'not kept', 'Pairs are not single areas.']);
    if (t === 'gassoc') r.push(['How often an area can be used', 'once each (match-max 1)', 'Required for this type; change it per area.']);
    if (t === 'gorder') r.push(['Students pick', 'dropped', 'Students order all areas.']);
    if (o.areas.some((a) => a.shape === 'default') && t === 'gassoc') r.push(['Whole-picture area', 'kept as the last area', '']);
    return r;
  };
  const html = `<div class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">Change question type</div><div class="db">
    <div class="field"><label for="sw-t">Change to</label><select class="sel" id="sw-t">${targets.map((t) => `<option value="${t}">${t === 'choice' ? 'Multiple choice (step 3a)' : T[t].name}</option>`).join('')}</select></div>
    <table class="carry"><thead><tr><th>What</th><th>After the change</th><th>Why</th></tr></thead><tbody id="sw-rows"></tbody></table><p class="muted" style="margin:0">Ctrl+Z puts everything back.</p></div>
    <div class="df"><button class="btn" type="button" id="dlg-cancel">Cancel</button><button class="btn primary" type="button" id="dlg-ok">Change</button></div></div>`;
  openDialog(html);
  const draw = () => { const t = $('#sw-t').value; const r = rows(t); $('#sw-rows').innerHTML = r.map((x) => `<tr><td>${esc(x[0])}</td><td>${esc(x[1])}</td><td>${esc(x[2])}</td></tr>`).join(''); const okb = $('#dlg-ok'); const bad = r[0][1] === 'not possible' || t === 'choice'; okb.disabled = bad; okb.title = t === 'choice' ? 'Shown as a sketch in this prototype' : ''; };
  $('#sw-t').onchange = draw; draw(); $('#sw-t').focus();
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { const t = $('#sw-t').value; snap(); const from = o.type; o.type = t; o.order = []; o.pairs = []; o.areas.forEach((a) => { a.correct = false; a.matchMax = 1; }); if (t === 'gorder') { o.min = null; o.max = null; } else { o.min = 0; o.max = 1; o.maxAuto = true; } closeDialog(document.body); if (!S.editing) openPane(o.id); else render(); focusCanvas(); say(`Changed from ${T[from].long} to ${T[t].long}. ${o.areas.length} areas kept. ${t === 'gorder' ? 'Give the areas their positions with Ctrl+Enter.' : 'Tick the correct pairs in the grid.'}`); };
}

// ---------- XML ----------
function xmlAttr(n, v) { return v === '' || v == null ? '' : ` ${n}="${esc(v)}"`; }
function picXML(p, ind) {
  const needs = p.needs || !p.alt ? ' data-qte-needs-description="true"' : '';
  const src = 'images/' + PICS[p.key].file;
  if (p.embed === 'object') return `${ind}<object type="image/svg+xml" data="${src}" width="${p.w}" height="${p.h}">${esc(p.alt)}</object>`;
  const img = `<img src="${src}" alt="${esc(p.alt)}" width="${p.w}" height="${p.h}"${needs}/>`;
  if (p.embed === 'picture') return `${ind}<picture><source srcset="${src}" type="image/svg+xml"/>${img}</picture>`;
  return ind + img;
}
function clsAttr(o) {
  const c = [];
  if (o.cls.sel) c.push('qti-selections-' + o.cls.sel);
  if (o.cls.unsel) c.push('qti-unselected-hidden');
  if (o.cls.pos) c.push('qti-choices-' + o.cls.pos);
  if (o.extraClass.trim()) c.push(o.extraClass.trim());
  return xmlAttr('class', c.join(' '));
}
function areaXML(o, a, el, ind) {
  const assoc = el === 'qti-associable-hotspot';
  return `${ind}<${el} identifier="${a.id}"${assoc ? ` match-max="${a.matchMax}"` : ''}${assoc && a.matchMin ? ` match-min="${a.matchMin}"` : ''}${assoc ? xmlAttr('match-group', a.group.trim()) : ''} shape="${a.shape}" coords="${coordsStr(a, o)}"${xmlAttr('hotspot-label', a.label.trim())}${a.tmpl ? ` template-identifier="${esc(a.tmpl)}" show-hide="${a.showHide}"` : ''}/>`;
}
function dataAttrs(o) {
  let s = '';
  if (o.msgMin) s += xmlAttr('data-min-selections-message', o.msgMin);
  if (o.msgMax) s += xmlAttr('data-max-selections-message', o.msgMax);
  if (o.type === 'ggap' && o.cls.width) s += xmlAttr('data-choices-container-width', o.cls.width);
  const m = /^([a-z0-9_-]+)=(.*)$/i.exec(o.data.trim()); if (m) s += xmlAttr('data-' + m[1].replace(/^data-/, ''), m[2]);
  return s + xmlAttr('id', o.idAttr);
}
function declXML(o) {
  let card, base = T[o.type].base, vals = [];
  if (o.type === 'hotspot') { card = o.max === 1 ? 'single' : 'multiple'; vals = o.areas.filter((a) => a.correct).map((a) => a.id); }
  if (o.type === 'selectpoint' || o.type === 'posobj') { card = o.max === 1 ? 'single' : 'multiple'; vals = o.areas.map((a) => a.pt.join(' ')); if (card === 'single') vals = vals.slice(0, 1); }
  if (o.type === 'gorder') { card = 'ordered'; vals = o.order; }
  if (o.type === 'gassoc') { card = effMax(o) === 1 ? 'single' : 'multiple'; vals = o.pairs.map((p) => p.join(' ')); if (card === 'single') vals = vals.slice(0, 1); }
  if (o.type === 'ggap') { card = 'multiple'; vals = o.pairs.map((p) => p.join(' ')); }
  let s = `  <qti-response-declaration identifier="${o.rid}" cardinality="${card}" base-type="${base}">`;
  if (vals.length) s += `\n    <qti-correct-response>${vals.map((v) => `\n      <qti-value>${v}</qti-value>`).join('')}\n    </qti-correct-response>`;
  if ((o.type === 'selectpoint' || o.type === 'posobj') && o.areas.length) s += `\n    <qti-area-mapping default-value="0">${o.areas.map((a) => `\n      <qti-area-map-entry shape="${a.shape}" coords="${coordsStr(a, o)}" mapped-value="${a.value}"/>`).join('')}\n    </qti-area-mapping>`;
  return s + (vals.length || accType(o) && o.areas.length ? '\n  ' : '') + '</qti-response-declaration>';
}
function interXML(o) {
  const I = '      ';
  const pr = o.prompt.trim() ? `\n${I}<qti-prompt>${esc(o.prompt.trim())}</qti-prompt>` : '';
  const mm = (n, v) => v == null ? '' : ` ${n}="${v}"`;
  if (o.type === 'posobj') {
    const ob = o.obj; const cp = cpOf(ob); const def = cp[0] === Math.round(ob.w / 2) && cp[1] === Math.round(ob.h / 2) && ob.cp === 'centre';
    return `    <qti-position-object-stage>\n${picXML(o.pic, I)}\n${I}<qti-position-object-interaction response-identifier="${o.rid}"${mm('max-choices', o.max)}${mm('min-choices', o.min)}${def ? '' : ` center-point="${cp[0]} ${cp[1]}"`}${clsAttr(o)}${dataAttrs(o)}>\n${I}  <img src="images/${PICS[ob.key].file}" alt="${esc(ob.alt)}" width="${ob.w}" height="${ob.h}"/>\n${I}</qti-position-object-interaction>\n    </qti-position-object-stage>`;
  }
  const el = T[o.type].qti;
  let at = ` response-identifier="${o.rid}"`;
  if (o.type === 'hotspot' || o.type === 'selectpoint') at += mm('max-choices', o.max) + (o.min ? mm('min-choices', o.min) : '');
  if (o.type === 'gorder') at += mm('min-choices', o.min) + (o.min != null ? mm('max-choices', o.max) : '');
  if (o.type === 'gassoc' || o.type === 'ggap') at += mm('max-associations', effMax(o)) + (o.min ? mm('min-associations', o.min) : '');
  let s = `    <${el}${at}${clsAttr(o)}${dataAttrs(o)}>${pr}\n${picXML(o.pic, I)}`;
  if (o.type === 'ggap') o.labels.forEach((l) => {
    const common = ` identifier="${l.id}" match-max="${l.matchMax}"${l.matchMin ? ` match-min="${l.matchMin}"` : ''}${xmlAttr('match-group', l.group.trim())}${l.tmpl ? ` template-identifier="${esc(l.tmpl)}" show-hide="${l.showHide}"` : ''}`;
    if (l.kind === 'img') s += `\n${I}<qti-gap-img${common}${xmlAttr('object-label', l.objLabel)}${xmlAttr('top', l.top)}${xmlAttr('left', l.left)}>\n${I}  <img src="images/${PICS[l.key].file}" alt="${esc(l.alt)}" width="${l.w}" height="${l.h}"/>\n${I}</qti-gap-img>`;
    else s += `\n${I}<qti-gap-text${common}>${esc(l.text)}</qti-gap-text>`;
  });
  if (T[o.type].area) o.areas.forEach((a) => s += '\n' + areaXML(o, a, T[o.type].area, I));
  return s + `\n    </${el}>`;
}
function rpXML() {
  const rules = objs().map((o) => {
    if (accType(o)) return o.areas.length ? `    <qti-response-condition>\n      <qti-response-if>\n        <qti-not><qti-is-null><qti-variable identifier="${o.rid}"/></qti-is-null></qti-not>\n        <qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-map-response-point identifier="${o.rid}"/></qti-sum></qti-set-outcome-value>\n      </qti-response-if>\n    </qti-response-condition>` : '';
    const has = o.type === 'hotspot' ? o.areas.some((a) => a.correct) : o.type === 'gorder' ? o.order.length : o.pairs.length;
    if (!has) return '';
    return `    <qti-response-condition>\n      <qti-response-if>\n        <qti-match><qti-variable identifier="${o.rid}"/><qti-correct identifier="${o.rid}"/></qti-match>\n        <qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum></qti-set-outcome-value>\n      </qti-response-if>\n    </qti-response-condition>`;
  }).filter(Boolean);
  return rules.length ? `  <qti-response-processing>\n${rules.join('\n')}\n  </qti-response-processing>\n` : '';
}
function itemXML() {
  const body = S.blocks.map((b) => {
    if (b.t === 'h') return `    <h2>${esc(b.text)}</h2>`;
    if (b.t === 'p') return `    <p>${esc(b.text)}</p>`;
    if (b.t === 'pic') return `    <p><img src="images/${PICS[b.key].file}" alt="${esc(b.alt)}" width="${b.w}" height="${b.h}"/></p>`;
    return interXML(b.o);
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="body-and-earth" title="Body and earth" adaptive="false" time-dependent="false" xml:lang="en">
${objs().map(declXML).join('\n')}${objs().length ? '\n' : ''}  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
    <qti-default-value><qti-value>0</qti-value></qti-default-value>
  </qti-outcome-declaration>
  <qti-item-body>
${body}
  </qti-item-body>
${rpXML()}</qti-assessment-item>
`;
}

// ---------- render ----------
function renderPath() {
  const o = objs();
  const d = S.done;
  d.p1 = d.p1 || o.some((x) => x.type === 'hotspot' && x.areas.filter((a) => a.shape === 'rect' || a.shape === 'circle').length >= 3 && x.areas.filter((a) => a.correct).length === 1 && x.areas.every((a) => a.label.trim()));
  d.p2 = d.p2 || o.some((x) => x.type === 'selectpoint' && x.areas.length >= 1 && x.pic.alt);
  d.p3 = d.p3 || o.some((x) => x.type === 'gorder' && x.areas.length === 4 && x.order.length === 4);
  d.p4 = d.p4 || o.some((x) => x.type === 'ggap' && x.labels.filter((l) => l.kind === 'img').length === 3 && x.pairs.length === 3);
  d.p5 = d.p5 || o.some((x) => x.type === 'posobj' && x.obj && x.areas.length >= 1);
  d.p6 = d.p6 || o.some((x) => x.areas.some((a) => a.shape === 'poly' && a.kbd && a.label.trim()));
  $$('#path li').forEach((li) => li.classList.toggle('done', !!d[li.dataset.s]));
}
function render() {
  const act = document.activeElement; const fid = act && act.id; const selStart = act && act.selectionStart;
  renderSheet(); renderCtx();
  const pane = !!S.editing && S.view === 'page';
  $('#page').hidden = !!S.editing || S.view !== 'page';
  $('#desk').classList.toggle('editing', !!S.editing && S.view === 'page');
  if (S.view === 'page') renderPane(); else $('#panehost').hidden = true;
  const av = $('#altview'); av.hidden = S.view !== 'xml'; if (S.view === 'xml') av.innerHTML = `<pre id="xmlpre">${esc(itemXML())}</pre>`;
  renderProps(); renderProblems(); renderPath();
  if (fid && !document.activeElement?.id && $('#' + fid)) { const n = $('#' + fid); n.focus(); if (selStart != null && n.setSelectionRange) try { n.setSelectionRange(selStart, selStart); } catch (e) { } }
  if (fid && !pane && document.activeElement === document.body) $('#page').focus();
}

// ---------- global wiring ----------
function wire() {
  $('#insq').onclick = (e) => menuAt(e.currentTarget, galleryHTML(false), (t) => insertQuestion(t));
  $$('[data-view]').forEach((b) => b.onclick = () => { S.view = b.dataset.view; $$('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); render(); b.focus(); });
  $('[data-cmd="showqn"]').onclick = (e) => { S.qn = !S.qn; $('#win').classList.toggle('show-qn', S.qn); e.currentTarget.setAttribute('aria-pressed', String(S.qn)); };
  $('#sb-probs').onclick = () => { const f = $('#problems li'); f && f.focus(); };
  $$('.ptab').forEach((t) => t.onclick = () => { $$('.ptab').forEach((x) => { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !on; }); });
  $('.ptabs').onkeydown = (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const ts = $$('.ptab'); const i = ts.indexOf(document.activeElement); const n = ts[(i + 1) % 2]; n.click(); n.focus(); } };
  const tb = $('#toolbar');
  tb.onkeydown = (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; const bs = $$('button', tb); const i = bs.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); const n = bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length]; bs.forEach((b) => b.tabIndex = -1); n.tabIndex = 0; n.focus(); };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'F2' && e.ctrlKey && e.shiftKey) { e.preventDefault(); if (S.editing) toggleTry(); else if (S.sel && S.sel.kind === 'obj') openPane(S.sel.id, true); return; }
    if (e.key === 'Escape' && S.menu) { closeMenu(true); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && S.editing && $('#scrim').hidden) {
      const t = e.target; const plainText = (t.tagName === 'INPUT' && !t.dataset.l) || t.isContentEditable || t.tagName === 'TEXTAREA';
      if (!plainText && t.id !== 'cv') { e.preventDefault(); const fid = t.id; undo(); const f = fid && $('#' + fid); f ? f.focus() : focusCanvas(); }
    }
    if (e.key === 'Escape' && S.editing && $('#scrim').hidden && !e.defaultPrevented) {
      const t = e.target; if (t.closest && t.closest('#panehost')) { e.preventDefault(); if (S.trying) toggleTry(); else closePane(); }
    }
    if (e.key === 'Escape' && !S.editing && e.target.closest && e.target.closest('#page') && !e.target.closest('.gobj')) {
      const prev = [...$$('.gobj, .picblk')].pop(); if (prev) { e.preventDefault(); prev.focus(); }
    }
  });
  document.addEventListener('pointerdown', (e) => { if (S.menu && !S.menu.el.contains(e.target) && e.target !== S.menu.anchor) closeMenu(); });
  $('#page').addEventListener('click', (e) => { if (!e.target.closest('.gobj, .picblk') && S.sel) { S.sel = null; renderCtx(); renderProps(); $$('.is-sel', $('#page')).forEach((x) => x.classList.remove('is-sel')); } });
  $('#fillone').onclick = () => { FILL[$('#fillsel').value](); };
  $('#fillall').onclick = () => { ['1', '2', '3', '4', '5', '6'].forEach((k) => FILL[k]()); closePane(); say('All six paths filled in.'); };
}

// ---------- demo fills (use the same functions as the UI) ----------
function quickObj(type, key, alt, prompt) { snap(); const o = newObj(type, { key, alt, w: PICS[key].w, h: PICS[key].h, embed: 'img', needs: false, follow: true }); o.prompt = prompt; S.blocks.push({ t: 'obj', o }); return o; }
function addA(o, shape, c, label, extra = {}) { const a = newArea(o, shape, c); a.label = label; Object.assign(a, extra); o.areas.push(a); return a; }
const FILL = {
  1() {
    let o = objs().find((x) => x.type === 'hotspot');
    if (!o) { const bi = S.blocks.findIndex((b) => b.t === 'pic'); S.sel = { kind: 'pic', bi }; makeFromPicture('hotspot'); o = cur(); }
    o.prompt = o.prompt || 'Click the heart.';
    if (!o.areas.length) { addA(o, 'rect', [104, 92, 152, 196], 'Left lung'); addA(o, 'circle', [186, 164, 24], 'Heart', { correct: true }); addA(o, 'rect', [112, 198, 214, 238], 'Liver'); }
    openPane(o.id);
  },
  2() { const o = quickObj('selectpoint', 'island', 'Map of an island with a river, two hills and three towns', 'The capital lies where the river meets the sea. Mark the capital.'); const a = addA(o, 'circle', [276, 226, 14], ''); a.pt = [276, 226]; openPane(o.id); },
  3() { const o = quickObj('gorder', 'water', 'The water cycle: sea, sun, rising arrows, a white cloud, a grey rain cloud, hills and a river', 'Click the parts of the water cycle in order, starting with evaporation.');
    const a1 = addA(o, 'rect', [70, 115, 150, 195], 'Wavy arrows rising from the sea'), a2 = addA(o, 'circle', [204, 62, 36], 'White cloud'), a3 = addA(o, 'rect', [290, 32, 378, 136], 'Grey cloud with falling drops'), a4 = addA(o, 'rect', [236, 150, 350, 222], 'River running down to the sea');
    o.order = [a1.id, a2.id, a3.id, a4.id]; o.areas.sort((a, b) => { const A = bbox(a, o), B = bbox(b, o); return (A[1] - B[1]) || (A[0] - B[0]); }); openPane(o.id); },
  4() { const o = quickObj('ggap', 'weather', 'Weather map of a country with three towns, Northport, Westbay and Eastfield, each with an empty box', 'Forecast: sunny in Northport, rain in Westbay, clouds over Eastfield. Put the right symbol in each box.');
    const n = addA(o, 'rect', [222, 40, 266, 84], 'Box next to Northport'), w = addA(o, 'rect', [100, 166, 144, 210], 'Box next to Westbay'), e = addA(o, 'rect', [338, 152, 382, 196], 'Box next to Eastfield');
    [['sun', 'Sun'], ['rain', 'Rain cloud'], ['cloud', 'Cloud']].forEach(([k, t]) => o.labels.push({ id: uniqLabelId(o, t), kind: 'img', key: k, alt: t, w: 40, h: 40, matchMax: 1, matchMin: 0, group: '', objLabel: '', top: '', left: '', tmpl: '', showHide: 'show' }));
    o.pairs = [[o.labels[0].id, n.id], [o.labels[1].id, w.id], [o.labels[2].id, e.id]]; openPane(o.id); },
  5() { const o = quickObj('posobj', 'coast', 'Map of a coast with a cape that sticks out into the sea and the town of Kelby', ''); o.obj = { key: 'lighthouse', alt: 'Lighthouse', w: 24, h: 40, cp: 'bottom' }; const a = addA(o, 'circle', [104, 98, 14], ''); a.pt = [104, 98]; openPane(o.id); },
  6() { let o = objs().find((x) => x.type === 'hotspot'); if (!o) { FILL[1](); o = objs().find((x) => x.type === 'hotspot'); } if (!o.areas.some((a) => a.shape === 'poly' && a.kbd)) { snap(); addA(o, 'poly', [220, 204, 256, 210, 260, 240, 236, 258, 214, 250, 222, 226], 'Stomach', { kbd: true }); } openPane(o.id); },
  assoc() { const o = quickObj('gassoc', 'torso', 'Outline of a human upper body with five organs drawn in', 'Connect the organs that work together to get oxygen to the body.'); const a = addA(o, 'rect', [104, 92, 152, 196], 'Left lung', { matchMax: 1 }), b = addA(o, 'circle', [186, 164, 24], 'Heart', { matchMax: 2 }), c = addA(o, 'rect', [112, 198, 214, 238], 'Liver', { matchMax: 1 }); o.pairs = [[a.id, b.id]]; openPane(o.id); },
};

initState(); wire(); render();
