
/* ================= page events ================= */
function forAll(fn) { Object.keys(M.objs).forEach(function (id) { if (byId('obj-' + id)) fn(M.objs[id]); }); }
page.addEventListener('click', function (e) {
  var o = objOf(e.target); if (!o) return;
  if (S.tries[o.id]) { tryClick(o, e); return; }
  var t = e.target.closest('button, input[type="checkbox"]');
  if (!t) { if (S.sel !== o.id) select(o.id, null); return; }
  var d = t.dataset;
  if (d.mc) toggleCorrect(o, item(o, d.mc));
  else if (d.place) toPen(o, item(o, d.place));
  else if (d.menu) rowMenu(o, item(o, d.menu), t);
  else if (d.shape) shapeMenu(o, item(o, d.shape), t);
  else if (d.add) addArea(o);
  else if (d.addpiece) pieceDialog(o, t);
  else if (d.addtext) { snap(); var p = mkPiece(''); o.pieces.push(p); render(); var el = byId('plab-' + p.id); el.focus(); el.select(); tell('Text label added. Type its text.'); }
  else if (d.addobj) thingDialog(o, t);
  else if (d.pmenu) pieceMenu(o, d.pmenu, t);
  else if (d.offer) { var a = item(o, o.offer); o.offer = null; if (a) { if (d.offer === 'more') { o.pick = 'upto'; o.max = o.areas.filter(function (x) { return x.correct; }).length + 1; a.correct = true; } else { o.areas.forEach(function (x) { x.correct = x === a; }); } } render(); if (a) byId('mc-' + a.id).focus(); tell(d.offer === 'more' ? 'Students may now pick up to ' + o.max + ' areas. ' + o.max + ' correct.' : 'Correct area replaced.'); }
  else if (d.try) startTry(o);
  else if (d.scoring) tell('Points per area, part marks and own rules are set in Scoring (step 4). It uses the same pen and the areas you drew here.');
  else if (d.done) { byId('obj-' + o.id).focus(); tell('Done. ' + objLabel(o) + '.'); }
  else if (d.snaptoggle) { S.snap = t.checked; forAll(function (x) { var g = byId('snap-' + x.id); if (g) g.checked = S.snap; }); status(S.snap ? 'Points you put with the mouse now land on the step grid.' : 'Snap is off.'); }
  else if (d.gridtoggle) { S.grid = t.checked; forAll(function (x) { updPic(x); var g = byId('grid-' + x.id); if (g) g.checked = S.grid; }); }
});
page.addEventListener('change', function (e) {
  var t = e.target, o = objOf(t); if (!o || S.tries[o.id]) return;
  if (t.dataset.step) { S.step = +t.value; forAll(function (x) { var s = byId('step-' + x.id); if (s) s.value = S.step; updPic(x); }); status('The pen now moves ' + S.step + ' pixels per arrow key. Ctrl+arrows always move 1 pixel.'); }
  if (t.dataset.zoom) { S.zoom = +t.value; render(); tell('Zoom ' + S.zoom * 100 + ' percent.'); }
  if (t.dataset.pair) { var p = t.dataset.pair.split('|'); togglePair(o, p[0], p[1], t.checked); }
});
function pieceOf(o, id) { return o.pieces.filter(function (p) { return p.id === id; })[0]; }
function pairName(o, id) { var a = item(o, id), p = pieceOf(o, id); if (p) return (p.kind === 'img' ? p.alt : p.text) || 'picture ' + (o.pieces.indexOf(p) + 1); return a ? a.label.trim() || 'area ' + (o.areas.indexOf(a) + 1) : id; }
function togglePair(o, r, c, on) {
  snap(); o.pairs = o.pairs.filter(function (p) { return !((p[0] === r && p[1] === c) || (o.type === 'gassoc' && p[0] === c && p[1] === r)); });
  var note = '';
  if (on) {
    o.pairs.push([r, c]);
    [r, c].forEach(function (id) { var x = item(o, id) || pieceOf(o, id), n = o.pairs.filter(function (p) { return p[0] === id || p[1] === id; }).length; if (x && x.matchMax !== 0 && n > x.matchMax) { x.matchMax = n; note += ' ' + cap(pairName(o, id)) + ' can now be used ' + n + ' times.'; } });
    followMax(o);
    if (o.max !== 0 && o.pairs.length > o.max) { if (!o.maxSet) o.max = o.pairs.length; else note += ' Error: that is more pairs than students may make (' + o.max + '). Raise the limit in Properties.'; }
  }
  updRows(o); light(o);
  tell((on ? 'Correct pair: ' : 'Pair removed: ') + pairName(o, r) + (o.type === 'ggap' ? ' goes on ' : ' with ') + pairName(o, c) + '. ' + o.pairs.length + (o.pairs.length === 1 ? ' correct pair.' : ' correct pairs.') + note);
}
page.addEventListener('input', function (e) {
  var t = e.target, o = objOf(t); S.dirtyInput = true;
  if (!o) { if (t.dataset.b) M.blocks.filter(function (b) { return b.id === t.dataset.b; })[0].html = t.innerHTML; return; }
  if (t.dataset.prompt) { o.prompt = t.textContent; if (!o.prompt) t.innerHTML = ''; return; }
  if (t.dataset.lab) { var a = item(o, t.dataset.lab); if (o.type === 'pos') a.alt = t.value; else a.label = t.value; var f = byId('f-name'); if (f) f.value = t.value; }
  if (t.dataset.plab) { var p = pieceOf(o, t.dataset.plab); if (p.kind === 'img') p.alt = t.value; else p.text = t.value; }
  updFoot(o); renderProblems(); checkPaths();
});
function rowCommon(e, o, a, t) {
  var k = e.key;
  if (k === 'F2') { e.preventDefault(); toPen(o, a); return true; }
  if (e.altKey && e.shiftKey && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); moveRow(o, a, k === 'ArrowUp' ? -1 : 1); return true; }
  if ((e.ctrlKey || e.metaKey) && k === 'Enter') { e.preventDefault(); toggleCorrect(o, a); return true; }
  if ((e.shiftKey && k === 'F10') || k === 'ContextMenu') { e.preventDefault(); rowMenu(o, a, t); return true; }
  if (k === 'Escape') { e.preventDefault(); byId('obj-' + o.id).focus(); return true; }
  return false;
}
page.addEventListener('keydown', function (e) {
  var t = e.target, o = objOf(t), k = e.key;
  if (!o) return;
  if (S.tries[o.id]) { tryKey(e, o); return; }
  if (t.classList.contains('pic')) { penKey(e, o); return; }
  var list = items(o), a, i;
  if (t.dataset.lab) {
    a = item(o, t.dataset.lab); i = list.indexOf(a);
    if (rowCommon(e, o, a, t)) return;
    if (k === 'Enter') { e.preventDefault(); if (list[i + 1]) rowEl(list[i + 1]).focus(); else if (o.type === 'pos') byId('add-' + o.id).focus(); else addArea(o); return; }
    if (k === 'ArrowDown' && !e.altKey) { e.preventDefault(); if (list[i + 1]) rowEl(list[i + 1]).focus(); else byId('add-' + o.id).focus(); return; }
    if (k === 'ArrowUp' && !e.altKey) { e.preventDefault(); if (list[i - 1]) rowEl(list[i - 1]).focus(); else tell('First ' + (o.type === 'pos' ? 'object.' : 'area.')); return; }
    if (k === 'Backspace' && !t.value && !a.placed && list.length > 1) { e.preventDefault(); delArea(o, a); return; }
    return;
  }
  var rid = t.dataset.mc || t.dataset.place || t.dataset.menu || t.dataset.shape;
  if (rid) { a = item(o, rid); if (rowCommon(e, o, a, t)) return; if (k === 'Delete') { e.preventDefault(); delArea(o, a); } return; }
  if (t.dataset.pair) { gridKey(e, o, t); return; }
  if (t.dataset.prompt) {
    if (k === 'Enter') { e.preventDefault(); (list[0] ? rowEl(list[0]) : byId('pic-' + o.id)).focus(); }
    if (k === 'Escape') { e.preventDefault(); byId('obj-' + o.id).focus(); }
    return;
  }
  if (t.id === 'obj-' + o.id) {
    if (k === 'Enter') { e.preventDefault(); (byId('pr-' + o.id) || rowEl(list[0])).focus(); }
    else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); delObj(o); }
    else if ((e.shiftKey && k === 'F10') || k === 'ContextMenu') { e.preventDefault(); objMenu(o, t); }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); var sib = k === 'ArrowUp' ? t.previousElementSibling : t.nextElementSibling; if (sib) sib.focus(); else tell(k === 'ArrowUp' ? 'First block.' : 'Last block.'); }
    return;
  }
  if (k === 'Escape') { e.preventDefault(); byId('obj-' + o.id).focus(); }
});
function gridKey(e, o, t) {
  var AR = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
  if (e.key === 'Escape') { e.preventDefault(); byId('obj-' + o.id).focus(); return; }
  if (!AR) return; e.preventDefault();
  var rc = t.dataset.rc.split(',').map(Number), g = t.closest('table'), n;
  for (var s = 1; s < 30; s++) { n = $('[data-rc="' + (rc[0] + AR[0] * s) + ',' + (rc[1] + AR[1] * s) + '"]', g); if (n) break; }
  if (n) { $$('input', g).forEach(function (x) { x.tabIndex = -1; }); n.tabIndex = 0; n.focus(); }
}
function delObj(o) { snap(); var i = M.blocks.findIndex(function (b) { return b.id === o.id; }); M.blocks.splice(i, 1); delete M.objs[o.id]; S.sel = null; S.row = null; render(); var nx = page.children[Math.min(i, page.children.length - 1)]; if (nx) nx.focus(); tell('Question deleted. Ctrl+Z restores it.'); }
document.addEventListener('focusin', function () { S.dirtyInput = false; });
document.addEventListener('keydown', function (e) {
  var k = e.key, o = S.sel && M.objs[S.sel];
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 'F2' && o) { e.preventDefault(); if (S.tries[o.id]) stopTry(o); else startTry(o); return; }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (k === 'z' || k === 'Z') && S.undo) {
    var t = e.target; if ((t.isContentEditable || /INPUT|TEXTAREA/.test(t.tagName)) && S.dirtyInput) return;
    e.preventDefault(); var kf = focusKey(); M = JSON.parse(S.undo); S.undo = null; if (S.pen) { S.pen.mode = 'free'; S.pen.pts = []; } if (S.sel && !M.objs[S.sel]) S.sel = null; S.tries = {}; render(); restoreFocus(kf);
    if (!document.activeElement || document.activeElement === document.body) { var f = (S.sel && byId('obj-' + S.sel)) || page.firstElementChild; if (f) f.focus(); }
    tell('Undone.');
  }
});

/* ================= menus ================= */
function closeMenu() { var m = byId('menu'); if (m) m.remove(); document.removeEventListener('pointerdown', menuOutside, true); }
function menuOutside(e) { var m = byId('menu'); if (m && !m.contains(e.target)) closeMenu(); }
function menu(anchor, list, label) {
  closeMenu();
  var ul = document.createElement('ul'); ul.className = 'rowmenu'; ul.id = 'menu'; ul.setAttribute('role', 'menu'); ul.setAttribute('aria-label', label);
  ul.innerHTML = list.map(function (it, i) {
    if (it.sep) return '<li class="sep" role="separator"></li>';
    return '<li role="' + (it.radio != null ? 'menuitemradio' : 'menuitem') + '" tabindex="-1" data-i="' + i + '"' + (it.radio != null ? ' aria-checked="' + it.radio + '"' : '') + (it.off ? ' aria-disabled="true"' : '') + '><span>' + (it.radio ? '● ' : it.radio === false ? '○ ' : '') + it.label + (it.off ? ' <span class="muted">· ' + it.off + '</span>' : '') + '</span><span class="sc">' + (it.sc || '') + '</span></li>';
  }).join('');
  win.appendChild(ul);
  var r = anchor.getBoundingClientRect(), wr = win.getBoundingClientRect();
  ul.style.left = clamp(r.left - wr.left, 4, wr.width - ul.offsetWidth - 4) + 'px'; ul.style.top = clamp(r.bottom - wr.top + 2, 4, wr.height - ul.offsetHeight - 4) + 'px';
  var its = $$('[data-i]', ul);
  function run(li) { var it = list[+li.dataset.i]; if (it.off) { tell(it.label + ': ' + it.off + '.'); return; } closeMenu(); if (document.contains(anchor)) anchor.focus(); it.fn(); }
  ul.addEventListener('click', function (e) { var li = e.target.closest('[data-i]'); if (li) run(li); });
  ul.addEventListener('keydown', function (e) {
    var i = its.indexOf(document.activeElement), k = e.key; e.stopPropagation();
    if (k === 'ArrowDown') { e.preventDefault(); its[(i + 1) % its.length].focus(); }
    else if (k === 'ArrowUp') { e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); }
    else if (k === 'Home') { e.preventDefault(); its[0].focus(); } else if (k === 'End') { e.preventDefault(); its[its.length - 1].focus(); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); run(its[i]); }
    else if (k === 'Escape' || k === 'Tab') { e.preventDefault(); closeMenu(); if (document.contains(anchor)) anchor.focus(); }
  });
  its[0].focus();
  setTimeout(function () { document.addEventListener('pointerdown', menuOutside, true); }, 0);
}
function shapeItems(o, a, radio) {
  return ['rect', 'circle', 'poly', 'default', 'ellipse'].map(function (s) {
    var it = { label: (radio ? '' : 'Make it ' + (s === 'default' ? 'the ' : s === 'ellipse' ? 'an ' : 'a ')) + (radio ? SHAPES[s].name : SHAPES[s].name.toLowerCase()), fn: function () { if (a.shape !== s) setShape(o, a, s); } };
    if (radio) it.radio = a.shape === s;
    if (s === 'default' && o.type === 'ggap') it.off = 'pictures need a real place to land on';
    if (s === 'ellipse') it.label += radio ? '' : '';
    return it;
  }).filter(function (it, i) { return radio || ['rect', 'circle', 'poly', 'default', 'ellipse'][i] !== a.shape; });
}
function shapeMenu(o, a, anchor) { menu(anchor, shapeItems(o, a, true).concat([{ sep: 1 }, { label: 'Shape it on the picture', sc: 'F2', fn: function () { toPen(o, a); } }, { label: 'Exact coordinates…', fn: function () { toCoords(o, a); } }]), 'Shape of ' + nameOf(o, a)); }
function toCoords(o, a) { select(o.id, a.id); S.open.this = true; renderProps(); var f = byId('f-c0') || byId('f-px') || byId('f-shape'); if (f) { f.focus(); if (f.select) f.select(); } tell('Coordinates of ' + nameOf(o, a) + ' in Properties.'); }
function rowMenu(o, a, anchor) {
  var list = [], i = items(o).indexOf(a), n = items(o).length;
  if (o.type === 'hotspot') list.push({ label: a.correct ? 'Unmark correct' : 'Mark correct', sc: 'Ctrl+Enter', fn: function () { toggleCorrect(o, a); } });
  list.push({ label: o.type === 'pos' ? 'Place it on the picture' : a.placed ? 'Shape it on the picture' : 'Draw it on the picture', sc: 'F2', fn: function () { toPen(o, a); } });
  list.push({ label: 'Exact coordinates…', fn: function () { toCoords(o, a); } });
  if (o.type !== 'pos') list = list.concat([{ sep: 1 }], shapeItems(o, a, false));
  list.push({ sep: 1 });
  list.push({ label: 'Move up', sc: 'Alt+Shift+↑', off: i === 0 ? 'already first' : '', fn: function () { moveRow(o, a, -1); } });
  list.push({ label: 'Move down', sc: 'Alt+Shift+↓', off: i === n - 1 ? 'already last' : '', fn: function () { moveRow(o, a, 1); } });
  if (o.type !== 'pos') list.push({ label: 'Duplicate', fn: function () { snap(); var c = JSON.parse(JSON.stringify(a)); M.an++; c.id = 'A' + M.an; c.correct = false; c.label = a.label ? a.label + ' (copy)' : ''; if (c.shape !== 'default') { c.pts = c.pts.map(function (p) { return [clamp(p[0] + 20, 0, o.pic.w), clamp(p[1] + 20, 0, o.pic.h)]; }); } else c.shape = 'rect'; o.areas.splice(i + 1, 0, c); followMax(o); S.row = c.id; render(); rowEl(c).focus(); tell('Copy added below, shifted 20 pixels.'); } });
  list.push({ label: 'Delete', sc: 'Del', off: o.type !== 'point' && n === 1 ? 'the question needs at least one' : '', fn: function () { delArea(o, a); } });
  menu(anchor, list, 'Actions for ' + nameOf(o, a));
}
function pieceMenu(o, pid, anchor) {
  var p = pieceOf(o, pid), i = o.pieces.indexOf(p);
  function mv(d) { snap(); o.pieces.splice(i, 1); o.pieces.splice(i + d, 0, p); render(); byId('prm-' + p.id).focus(); tell('Moved ' + (d < 0 ? 'up.' : 'down.')); }
  menu(anchor, [
    { label: 'Properties of this ' + (p.kind === 'img' ? 'picture' : 'label'), fn: function () { S.piece = pid; S.row = null; S.open.this = true; renderProps(); var f = byId('f-pmm'); if (f) f.focus(); } },
    { label: 'Move up', off: i === 0 ? 'already first' : '', fn: function () { mv(-1); } }, { label: 'Move down', off: i === o.pieces.length - 1 ? 'already last' : '', fn: function () { mv(1); } },
    { label: 'Delete', off: o.pieces.length === 1 ? 'students need at least one thing to drag' : '', fn: function () { snap(); o.pieces.splice(i, 1); o.pairs = o.pairs.filter(function (x) { return x[0] !== pid; }); render(); var nx = o.pieces[Math.min(i, o.pieces.length - 1)]; byId('plab-' + nx.id).focus(); tell('Deleted. Ctrl+Z puts it back.'); } }
  ], 'Actions for this ' + (p.kind === 'img' ? 'picture' : 'label'));
}
function objMenu(o, anchor) {
  menu(anchor, [
    { label: 'Edit', sc: 'Enter', fn: function () { (byId('pr-' + o.id) || rowEl(items(o)[0])).focus(); } },
    { label: 'Try it', sc: 'Ctrl+Shift+F2', fn: function () { startTry(o); } },
    { label: 'Change question type…', fn: function () { changeType(o); } },
    { label: 'Change picture…', fn: function () { picDialog(o.type, o, byId('obj-' + o.id)); } },
    { label: 'Scoring…', off: 'step 4', fn: function () {} },
    { sep: 1 }, { label: 'Delete', sc: 'Del', fn: function () { delObj(o); } }
  ], 'Actions for this question');
}
function renderCtx() {
  var o = S.sel && M.objs[S.sel], c = $('#ctx');
  if (!o) { c.innerHTML = '<span class="nm">Select a question for its commands</span>'; return; }
  c.innerHTML = '<span class="nm">' + esc(TYPES[o.type].name) + '</span><button class="tbtn" type="button" tabindex="-1" data-c="add">' + svg('i-plus') + (o.type === 'pos' ? 'Add object' : o.type === 'point' ? 'Draw correct area' : 'Add area') + '</button><button class="tbtn" type="button" tabindex="-1" data-c="try">' + svg('i-play') + 'Try it</button><button class="tbtn" type="button" tabindex="-1" data-c="type">' + svg('i-swap') + 'Change type…</button><button class="tbtn" type="button" tabindex="-1" data-c="pic">Change picture…</button>';
}
$('#ctx').addEventListener('click', function (e) {
  var b = e.target.closest('[data-c]'), o = S.sel && M.objs[S.sel]; if (!b || !o) return;
  if (S.tries[o.id] && b.dataset.c !== 'try') stopTry(o);
  if (b.dataset.c === 'add') { if (o.type === 'pos') thingDialog(o, b); else addArea(o); }
  if (b.dataset.c === 'try') { if (S.tries[o.id]) stopTry(o); else startTry(o); }
  if (b.dataset.c === 'type') changeType(o);
  if (b.dataset.c === 'pic') picDialog(o.type, o, b);
});
(function () {  /* toolbar: one tab stop, arrows inside (shell) */
  var tb = $('#toolbar');
  tb.addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; var b = $$('button', tb), i = b.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); b[(i + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length].focus(); });
  var mb = $('.menubar');
  mb.addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; var b = $$('button', mb), i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length].focus(); });
  mb.addEventListener('click', function () { status('The menus are part of the shell (step 1) and are not built in this prototype.'); });
})();
$('#showqn').addEventListener('click', function () { var on = win.classList.toggle('show-qn'); this.setAttribute('aria-pressed', String(on)); status(on ? 'QTI names are shown under each field.' : 'QTI names hidden.'); });

/* ================= dialogs ================= */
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
function pkList(name, kind, type, checked) {
  return '<div class="pk">' + Object.keys(PKG).filter(function (s) { return PKG[s].kind === kind; }).map(function (s, i) {
    var p = PKG[s], sc = Math.min(120 / p.w, 50 / p.h);
    return '<label><span class="th">' + thumb(s, Math.round(p.w * sc), Math.round(p.h * sc)) + '</span><input type="' + type + '" name="' + name + '" value="' + s + '"' + (checked === s || (checked === true && i === 0) ? ' checked' : '') + '><span>' + s + '</span><small>' + p.w + ' × ' + p.h + ' · ' + p.about + '</small></label>';
  }).join('') + '</div>';
}
/* ALT-01, ADR 0027: a picture students answer on always has a description; there is no "decorative". */
function altFields(id, alt) {
  return '<div class="field top"><label for="' + id + '-alt">Description</label><textarea class="ta" id="' + id + '-alt" aria-describedby="' + id + '-help ' + id + '-err">' + esc(alt || '') + '</textarea><span class="help" id="' + id + '-help">Describe what the picture shows, not the answer. Students answer on it, so it is never only decoration.</span><span class="err" id="' + id + '-err"></span></div>';
}
function readAlt(id) { var alt = byId(id + '-alt').value.trim(); if (!alt) { byId(id + '-alt').setAttribute('aria-invalid', 'true'); byId(id + '-err').textContent = 'Describe the picture first. It is read to students who cannot see it.'; byId(id + '-alt').focus(); say('Describe the picture first.'); return null; } return { alt: alt }; }
function resizePic(o, src, w, hgt, scale) {
  var kx = w / o.pic.w, ky = hgt / o.pic.h, turned = 0, same = kx === 1 && ky === 1;
  if (scale && !same) turned = scaleAll(o, kx, ky);
  o.pic.src = src; o.pic.w = w; o.pic.h = hgt; S.pen = null;
  return 'Picture is now ' + w + ' × ' + hgt + '.' + (same ? '' : scale ? ' Areas' + (o.type === 'point' || o.type === 'pos' ? ' and correct points' : '') + ' in pixels were scaled with it; areas in percent stay as they are.' + (turned ? ' ' + turned + (turned === 1 ? ' circle became a free shape' : ' circles became free shapes') + ', because width and height changed differently.' : '') : ' The areas were not changed. Check that they still lie on the right parts.');
}
function picDialog(type, o, returnTo) {
  var t = TYPES[type];
  var body = '<fieldset><legend>Picture' + (type === 'pos' ? ' students place the object on' : '') + '</legend><div class="muted" style="margin-bottom:4px">From this package</div>' + pkList('bg', 'bg', 'radio', o ? o.pic.src : type === 'gorder' || type === 'gassoc' ? 'germination.svg' : type === 'pos' ? 'room.svg' : 'plant.svg') +
    '<div style="margin-top:6px"><button class="btn" type="button" id="bg-disk">From disk…</button> <span class="muted">PNG, JPEG, GIF or SVG. It is copied into the package.</span></div></fieldset>' +
    altFields('bg', o ? o.pic.alt : '') +
    '<div class="field"><label for="bg-w">Width</label><span class="range"><input class="num" id="bg-w" type="number" min="100" max="616" step="10" value="' + (o ? o.pic.w : 600) + '"> px <span class="muted" id="bg-h"></span></span><span class="help">Height follows. The page is 616 px wide; a wider picture is scaled down.</span></div>';
  if (o) body += '<fieldset><legend>Areas you already drew</legend><label class="chkl"><input type="radio" name="sc" value="scale"' + (o.scale ? ' checked' : '') + '>Scale the areas to the new picture</label><br><label class="chkl"><input type="radio" name="sc" value="keep"' + (o.scale ? '' : ' checked') + '>Keep them where they are</label></fieldset>';
  if (!o && type === 'ggap') body += '<fieldset><legend>Pictures students drag</legend>' + pkList('pc', 'piece', 'checkbox', null) + '<div class="help muted" style="margin-top:4px">Pick at least one, or leave all empty to start with a text label. You describe each one in its row.</div></fieldset>';
  if (!o && type === 'pos') body += '<fieldset><legend>Object students place</legend>' + pkList('ob', 'piece', 'radio', 'potplant.svg') + '</fieldset>';
  dialog(o ? 'Change picture' : 'Insert: ' + t.name, body, o ? 'Change picture' : 'Insert', function () {
    var src = ($('input[name="bg"]:checked', scrim) || {}).value, d = readAlt('bg'); if (!d) return false;
    var w = clamp(+byId('bg-w').value || 600, 100, 616), p = PKG[src];
    snap();
    if (o) {
      var msg = resizePic(o, src, w, Math.round(w * p.h / p.w), $('input[name="sc"]:checked', scrim).value === 'scale'); o.pic.alt = d.alt; o.pic.lock = true;
      render(); byId('obj-' + o.id).focus(); tell(msg); return;
    }
    o = mkObj(type, src, d.alt, w);
    if (type === 'pos') o.objects.push(mkThing(o, ($('input[name="ob"]:checked', scrim) || {}).value || 'potplant.svg'));
    else if (type !== 'point') addAreaObj(o, mkArea(o, false));
    if (type === 'ggap') { $$('input[name="pc"]:checked', scrim).forEach(function (c) { o.pieces.push(mkPiece(c.value)); }); if (!o.pieces.length) o.pieces.push(mkPiece('')); }
    M.objs[o.id] = o; var i = M.blocks.findIndex(function (b) { return b.id === S.lastBlock; }); M.blocks.splice(i < 0 ? M.blocks.length : i + 1, 0, { k: 'obj', id: o.id });
    S.sel = o.id; S.row = null; render();
    var f = byId('pr-' + o.id) || rowEl(o.objects[0]); f.focus(); byId('obj-' + o.id).scrollIntoView({ block: 'nearest' });
    tell(t.name + ' inserted. ' + (type === 'pos' ? 'Describe the object, then press F2 to put it in its correct place.' : type === 'point' ? 'Type the question, then put the correct point on the picture: double-click, or T on the picture.' : 'Type the question; Enter goes to the first area. Name it, then draw it on the picture: drag, or press F2.'));
  }, returnTo);
  function upd() { var q = ($('input[name="bg"]:checked', scrim) || {}).value, p = PKG[q]; if (p) byId('bg-h').textContent = '× ' + Math.round((+byId('bg-w').value || 600) * p.h / p.w) + ' px high (original ' + p.w + ' × ' + p.h + ')'; }
  scrim.oninput = upd; scrim.onchange = upd; upd();
  byId('bg-disk').onclick = function () { tell('From disk: the file picker of the platform opens here (shell, step 1). Not in this prototype.'); };
}
function pieceDialog(o, returnTo) {
  dialog('Add a picture students drag', '<fieldset><legend>Picture</legend>' + pkList('pc1', 'piece', 'radio', true) + '</fieldset>' + altFields('pc1', ''), 'Add picture', function () {
    var d = readAlt('pc1'); if (!d) return false; snap();
    var p = mkPiece($('input[name="pc1"]:checked', scrim).value); p.alt = d.alt; o.pieces.push(p); followMax(o); render(); byId('plab-' + p.id).focus(); tell('Picture added. Tick where it goes in the grid Correct pairs.');
  }, returnTo);
}
function thingDialog(o, returnTo) {
  dialog('Add an object students place', '<fieldset><legend>Picture of the object</legend>' + pkList('ob1', 'piece', 'radio', true) + '</fieldset>' + altFields('ob1', '') + '<p class="muted" style="margin:0">Each object is its own question with its own answer and score; they share the picture.</p>', 'Add object', function () {
    var d = readAlt('ob1'); if (!d) return false; snap();
    var t = mkThing(o, $('input[name="ob1"]:checked', scrim).value); t.alt = d.alt; t.pos = [clamp(t.pos[0] + o.objects.length * 30, 0, o.pic.w), t.pos[1]]; o.objects.push(t); S.row = t.id; render(); byId('lab-' + t.id).focus(); tell('Object added. Press F2 to put it in its correct place.');
  }, returnTo);
}
var CONV = {
  'hotspot>gorder': [['Areas (n)', 'kept, with their names and shapes', 'Both question types use the same areas'], ['Correct areas (c)', 'not kept. The order of the list becomes the correct order: check it', 'An order question has no single correct area'], ['Students pick…', 'dropped: students order all areas', 'Ordering has its own limits'], ['Answer storage', 'becomes an ordered list of areas', 'Follows from the question type']],
  'hotspot>gassoc': [['Areas (n)', 'kept; each can be connected once', 'Same areas, now with “can be used n times”'], ['Correct areas (c)', 'not kept: tick the correct pairs in the grid', 'The answer is now pairs of areas'], ['Students pick…', 'becomes “pairs students may make”', ''], ['Answer storage', 'becomes a set of pairs', 'Follows from the question type']],
  'hotspot>point': [['Areas marked correct (c)', 'become what counts as correct (students do not see them)', 'Students click anywhere on the picture'], ['Other areas', 'removed, with their names', 'A click question has no visible areas or names'], ['Students pick…', 'kept as “students click…”', ''], ['Answer storage', 'becomes a point', 'Follows from the question type']],
  'gorder>hotspot': [['Areas (n)', 'kept', ''], ['Correct order', 'not kept: no area is marked correct yet', 'A hotspot question has correct areas, not an order'], ['Answer storage', 'becomes one area', '']],
  'gorder>gassoc': [['Areas (n)', 'kept; each can be connected once', ''], ['Correct order', 'not kept: tick the correct pairs in the grid', ''], ['Answer storage', 'becomes a set of pairs', '']],
  'gassoc>hotspot': [['Areas (n)', 'kept; “can be used n times” is dropped', ''], ['Correct pairs', 'not kept: no area is marked correct yet', ''], ['Answer storage', 'becomes one area', '']],
  'gassoc>gorder': [['Areas (n)', 'kept; “can be used n times” is dropped', ''], ['Correct pairs', 'not kept. The order of the list becomes the correct order: check it', ''], ['Answer storage', 'becomes an ordered list of areas', '']]
};
function changeType(o) {
  var opts = Object.keys(TYPES).filter(function (k) { return k !== o.type; });
  function table(to) {
    var rows = CONV[o.type + '>' + to], c = o.areas.filter(function (a) { return a.correct; }).length;
    if (!rows) return '<p class="err-t" id="ct-no" style="margin:0"><b>Not possible.</b> ' + (to === 'ggap' || o.type === 'ggap' ? 'A drag question also has pictures to drag; the two do not map onto each other.' : to === 'pos' || o.type === 'pos' ? 'Placing an object uses a second picture and has no areas students see.' : 'A click question has no areas students see, so there is nothing to carry over.') + ' Insert a new question instead; you can use the same picture.</p>';
    return '<table class="carry"><thead><tr><th scope="col">What</th><th scope="col">After the change</th><th scope="col">Why</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td>' + r[0].replace('(n)', '(' + o.areas.length + ')').replace('(c)', '(' + c + ')') + '</td><td>' + r[1] + '</td><td class="muted">' + r[2] + '</td></tr>'; }).join('') + '<tr><td>Picture, question text</td><td>kept</td><td class="muted"></td></tr></tbody></table><p class="muted" style="margin:0">Ctrl+Z puts everything back.</p>';
  }
  dialog('Change question type', '<div class="field"><label for="ct-to">Change “' + esc(TYPES[o.type].name) + '” into</label><select class="sel" id="ct-to">' + opts.map(function (k) { return '<option value="' + k + '">' + TYPES[k].name + (CONV[o.type + '>' + k] ? '' : ' (not possible)') + '</option>'; }).join('') + '</select></div><div id="ct-tab">' + table(opts[0]) + '</div>', 'Change', function () {
    var to = byId('ct-to').value; if (!CONV[o.type + '>' + to]) { say('Not possible. Choose another type or cancel.'); return false; }
    snap();
    if (to === 'point') { o.areas = o.areas.filter(function (a) { return a.correct && a.placed; }); o.areas.forEach(function (a) { a.cp = interior(a, o); a.unit = 'px'; }); } else o.areas.forEach(function (a) { a.cp = null; });
    o.order = to === 'gorder' ? 'position' : 'listed'; o.custom = []; o.keep10 = false;
    o.areas.forEach(function (a) { a.correct = false; a.matchMax = 1; }); o.pairs = []; o.offer = null; o.part = false; o.maxSet = false;
    if (to === 'hotspot') { o.pick = 'one'; o.max = 1; o.min = 0; } else if (to === 'gassoc') { o.pick = 'pairs'; o.min = 0; } else if (to === 'gorder') { o.min = 0; }
    o.type = to; followMax(o); S.row = null; render();
    var f = o.areas[0] ? rowEl(o.areas[0]) : byId('add-' + o.id); f.focus();
    tell('Changed into ' + TYPES[to].name + '. ' + (to === 'gorder' ? 'Check the correct order: it is the order of the list.' : to === 'gassoc' ? 'Tick the correct pairs in the grid.' : to === 'point' ? o.areas.length + ' correct area(s) kept.' : 'Mark the correct area.'));
  });
  byId('ct-to').onchange = function () { byId('ct-tab').innerHTML = table(this.value); say(CONV[o.type + '>' + this.value] ? 'Possible. The table below says what is kept.' : 'Not possible. The reason is below.'); };
}

/* ================= gallery ================= */
function openGallery(anchor) {
  closeMenu();
  var g = document.createElement('div'); g.className = 'gallery'; g.id = 'menu'; g.setAttribute('role', 'menu'); g.setAttribute('aria-label', 'Insert question');
  g.innerHTML = '<div role="group" aria-label="On a picture" style="display:contents"><span class="gh" aria-hidden="true">On a picture</span>' + Object.keys(TYPES).map(function (k) { return '<div role="menuitem" tabindex="-1" data-g="' + k + '">' + svg(TYPES[k].icon) + '<span>' + TYPES[k].name + '</span><small>' + TYPES[k].hint + '</small></div>'; }).join('') +
    '</div><div role="group" aria-label="Choice, order, pairs and text" style="display:contents"><span class="gh" aria-hidden="true">Choice, order, pairs and text (step 3a)</span><div role="menuitem" tabindex="-1" aria-disabled="true" style="grid-column:1/-1"><span></span><span>Multiple choice · Put in order · Match two lists · Gaps, dropdowns and answer boxes · Long answer</span><small>Designed in step 3a; not repeated in this prototype.</small></div></div>';
  win.appendChild(g);
  var r = anchor.getBoundingClientRect(), wr = win.getBoundingClientRect(); g.style.left = (r.left - wr.left) + 'px'; g.style.top = (r.bottom - wr.top + 2) + 'px';
  anchor.setAttribute('aria-expanded', 'true');
  var its = $$('[role="menuitem"]', g);
  function close(back) { closeMenu(); anchor.setAttribute('aria-expanded', 'false'); if (back) anchor.focus(); }
  function run(el) { if (el.getAttribute('aria-disabled')) { tell('These question types are designed in step 3a.'); return; } close(false); picDialog(el.dataset.g, null, anchor); }
  g.addEventListener('click', function (e) { var el = e.target.closest('[role="menuitem"]'); if (el) run(el); });
  g.addEventListener('keydown', function (e) {
    var i = its.indexOf(document.activeElement), k = e.key; e.stopPropagation();
    if (k === 'ArrowDown' || k === 'ArrowRight') { e.preventDefault(); its[(i + 1) % its.length].focus(); }
    else if (k === 'ArrowUp' || k === 'ArrowLeft') { e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); }
    else if (k === 'Home') { e.preventDefault(); its[0].focus(); } else if (k === 'End') { e.preventDefault(); its[its.length - 1].focus(); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); run(its[i]); }
    else if (k === 'Escape' || k === 'Tab') { e.preventDefault(); close(true); }
  });
  its[0].focus();
  setTimeout(function () { document.addEventListener('pointerdown', menuOutside, true); }, 0);
}
$('#insq').addEventListener('click', function () { if (byId('menu')) { closeMenu(); this.setAttribute('aria-expanded', 'false'); } else openGallery(this); });

/* ================= properties ================= */
S.open = { how: true, key: true, look: false, this: true, more: false };
var PH = {};
function sec(id, title, hintText, body) { return '<details class="sec" data-sec="' + id + '"' + (S.open[id] ? ' open' : '') + '><summary id="sum-' + id + '">' + svg('i-chev-r').replace('class="i"', 'class="i chev"') + title + '<span class="hint">' + hintText + '</span></summary><div class="fields">' + body + '</div></details>'; }
function fld(id, label, control, qn, help) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + control + (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function inp(id, value, fn, extra) { PH[id] = fn; return '<input class="inp" id="' + id + '" value="' + esc(value) + '"' + (extra || '') + '>'; }
function num(id, value, fn, extra) { PH[id] = fn; return '<input class="num" id="' + id + '" type="number" value="' + value + '"' + (extra || ' min="0"') + '>'; }
function chk(id, on, label, fn) { PH[id] = fn; return '<label class="chkl"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '>' + label + '</label>'; }
function sel(id, value, opts, fn) { PH[id] = fn; return '<select class="sel" id="' + id + '">' + opts.map(function (p) { return '<option value="' + p[0] + '"' + (String(value) === String(p[0]) ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select>'; }
function seg(id, value, opts, label, fn) { PH[id] = fn; return '<div class="field top"><span id="lb-' + id + '">' + label + '</span><div><div class="seg" role="radiogroup" aria-labelledby="lb-' + id + '">' + opts.map(function (p) { return '<button type="button" role="radio" id="' + id + '-' + p[0] + '" data-seg="' + id + '" data-v="' + p[0] + '" aria-checked="' + (value === p[0]) + '" tabindex="' + (value === p[0] ? 0 : -1) + '">' + p[1] + '</button>'; }).join('') + '</div></div>'; }
function segEnd(qn, help) { return (qn ? '<span class="qn">' + qn + '</span>' : '') + (help ? '<span class="help">' + help + '</span>' : '') + '</div>'; }
function btn(id, label, fn) { PH[id] = fn; return '<button class="btn" type="button" id="' + id + '">' + label + '</button>'; }
function declOf(o, t) {
  if (o.type === 'hotspot') return { bt: 'identifier', card: o.max === 1 ? 'single' : 'multiple', plain: o.max === 1 ? 'one area' : 'a set of areas' };
  if (o.type === 'point') return { bt: 'point', card: o.max === 1 ? 'single' : 'multiple', plain: o.max === 1 ? 'one point (x y)' : 'a set of points' };
  if (o.type === 'gorder') return { bt: 'identifier', card: 'ordered', plain: 'a list of areas in order' };
  if (o.type === 'gassoc') return { bt: 'pair', card: 'multiple', plain: 'a set of pairs of areas (always a set, also with one pair)' };
  if (o.type === 'ggap') return { bt: 'directedPair', card: 'multiple', plain: 'a set of pairs, picture → area (always a set, also with one area)' };
  return { bt: 'point', card: t && t.max !== 1 ? 'multiple' : 'single', plain: t && t.max !== 1 ? 'a set of points' : 'one point (x y)' };
}
function pickFields(o, x, what, qn) {
  var h = seg('f-pick', x.pick, [['one', 'One'], ['upto', 'Up to…'], ['any', 'Any number']], what, function (v) {
    x.pick = v; if (v === 'one') { x.max = 1; x.min = Math.min(x.min, 1); } else if (v === 'upto') { x.max = Math.max(2, x.max, o.type === 'hotspot' ? o.areas.filter(function (a) { return a.correct; }).length : 0); x.maxSet = false; } else x.max = 0; o.offer = null;
  }) + segEnd(qn, 'How the answer is stored follows from this.');
  if (x.pick !== 'one') h += '<div class="field"><span>Range</span><div class="range"><label>at least ' + num('f-min', x.min, function (v) { x.min = Math.max(o.type === 'pos' && v ? 1 : 0, v | 0); if (x.max !== 0 && x.min > x.max) { x.max = x.min; return 'Maximum raised to ' + x.max + ', so it is not below the minimum.'; } }) + '</label>' + (x.pick === 'upto' ? '<label>at most ' + num('f-max', x.max, function (v) { x.max = Math.max(2, v | 0); x.maxSet = true; if (x.min > x.max) { x.min = x.max; return 'Minimum lowered to ' + x.min + ', so it is not above the maximum.'; } }, ' min="2"') + '</label>' : '') + '</div></div>';
  else h += '<div class="field"><span></span>' + chk('f-req', x.min === 1, 'An answer is required', function (v) { x.min = v ? 1 : 0; }) + '<span class="qn">min-choices</span></div>';
  return h;
}
function howFields(o) {
  var h = '', n = o.areas.length, t;
  var order = '<div class="field"><span>Keyboard order</span><span class="help" style="grid-column:2">' + ({ position: 'By position in the picture.', listed: 'As listed.', custom: 'Own order.' }[o.order]) + ' Change it under Accessibility.</span></div>';
  if (o.type === 'hotspot') h = pickFields(o, o, 'Students pick', 'max-choices · min-choices') + order;
  if (o.type === 'point') h = pickFields(o, o, 'Students click', 'max-choices · min-choices');
  if (o.type === 'gorder') {
    h = seg('f-part', o.part ? 'some' : 'all', [['all', 'All areas'], ['some', 'Only some…']], 'Students order', function (v) { o.part = v === 'some'; if (o.part) { o.min = clamp(o.min || 1, 1, n); o.max = clamp(o.max || n, o.min, n); } }) + segEnd('min-choices · max-choices', o.part ? 'The first ' + o.max + ' rows of the list are the correct order; the rows below are extra areas.' : 'Nothing is written: students must order every area.');
    if (o.part) h += '<div class="field"><span>How many</span><div class="range"><label>from ' + num('f-min', o.min, function (v) { o.min = clamp(v | 0, 1, n); if (o.max < o.min) o.max = o.min; }, ' min="1" max="' + n + '"') + '</label><label>to ' + num('f-max', o.max, function (v) { o.max = clamp(v | 0, 1, n); if (o.min > o.max) o.min = o.max; }, ' min="1" max="' + n + '"') + '</label> of ' + n + '</div></div>';
    h += order;
  }
  if (o.type === 'gassoc' || o.type === 'ggap') {
    h = '<div class="field top"><span>Pairs students may make</span><div class="range"><label>at least ' + num('f-min', o.min, function (v) { o.min = Math.max(0, v | 0); if (o.max !== 0 && o.min > o.max) { o.max = o.min; o.maxSet = true; return 'Maximum raised to ' + o.max + '.'; } }) + '</label><label>at most ' + num('f-max', o.max, function (v) { o.max = Math.max(0, v | 0); o.maxSet = true; if (o.max !== 0 && o.min > o.max) o.min = o.max; }) + '</label></div><span class="qn">min-associations · max-associations</span><span class="help">0 = no limit. ' + (o.maxSet ? 'Set by you. ' : (o.type === 'ggap' ? 'Follows what the drop areas can take together' : 'Follows half the number of areas (each area in one pair)') + ' until you change it.') + '</span></div>';
    if (o.maxSet) h += '<div class="field"><span></span>' + btn('f-follow', 'Let it follow the areas again', function () { o.maxSet = false; followMax(o); return { say: 'The limit follows the areas again: ' + (o.max || 'no limit') + '.', focus: 'f-max' }; }) + '</div>';
    if (o.type === 'ggap') h += fld('f-reuse', 'Each picture', sel('f-reuse', o.pieces.every(function (p) { return p.matchMax === 0; }) ? 0 : o.pieces.every(function (p) { return p.matchMax === 1; }) ? 1 : 'x', [[1, 'can be used once'], [0, 'can be used any number of times'], ['x', 'set per picture']], function (v) { if (v !== 'x') o.pieces.forEach(function (p) { p.matchMax = +v; }); }), 'match-max on qti-gap-img / qti-gap-text') +
      fld('f-take', 'Each drop area', sel('f-take', o.areas.every(function (p) { return p.matchMax === 0; }) ? 0 : o.areas.every(function (p) { return p.matchMax === 1; }) ? 1 : 'x', [[1, 'takes one picture'], [0, 'takes any number of pictures'], ['x', 'set per area']], function (v) { if (v !== 'x') o.areas.forEach(function (p) { p.matchMax = +v; }); followMax(o); }), 'match-max on qti-associable-hotspot');
    else h += '<div class="field"><span></span><span class="help">How often one area can be used: select the area, then “This area”.</span></div>';
    h += order;
  }
  if (o.type === 'pos') { t = selItem(o) || o.objects[0]; h = '<div class="field"><span></span><span class="help">For ' + esc(nameOf(o, t)) + (o.objects.length > 1 ? ' (select another object in the list for its settings)' : '') + '.</span></div>' + pickFields(o, t, 'Students place it', 'max-choices · min-choices').replace('>One<', '>Once<'); }
  return h;
}
function keyFields(o) {
  var h = '', t;
  if (o.type === 'hotspot') h = '<div class="field top"><span id="lb-k">Correct areas</span><div role="group" aria-labelledby="lb-k" style="display:grid;gap:3px">' + o.areas.map(function (a, n) { return chk('f-k-' + a.id, a.correct, esc(a.label.trim() || 'Area ' + (n + 1)), function (v) { if (v && o.pick === 'one') o.areas.forEach(function (x) { x.correct = false; }); a.correct = v; }); }).join('') + '</div><span class="help">Same as Mark correct on the page.</span></div>';
  if (o.type === 'point') h = '<div class="field top"><span>Correct points</span><div>' + (o.areas.length ? '<ol class="klist">' + o.areas.map(function (a) { return '<li>' + describe(a, o) + '</li>'; }).join('') + '</ol>' : '<span class="muted">Nothing drawn yet.</span>') + '</div><span class="qn">qti-area-mapping · qti-area-map-entry</span><span class="qn">qti-correct-response</span><span class="help">A click inside an area counts. Where areas overlap, the higher one in the list wins. The solution shown to students is the correct point of each row' + (o.max > 0 && o.areas.length > o.max ? '; only the first ' + o.max + ', because students click at most ' + o.max : '') + '.</span></div>';
  if (o.type === 'gorder') h = '<div class="field top"><span>Correct order</span><div><ol class="klist">' + (o.part ? o.areas.slice(0, o.max) : o.areas).map(function (a, n) { return '<li>' + esc(a.label.trim() || 'Area ' + (n + 1)) + '</li>'; }).join('') + '</ol></div><span class="help">The order of the list on the page. Move an area with Alt+Shift+↑/↓.</span></div>';
  if (o.type === 'gassoc' || o.type === 'ggap') h = '<div class="field top"><span>Correct pairs</span><div>' + (o.pairs.length ? '<ul class="klist">' + o.pairs.map(function (p) { return '<li>' + esc(pairName(o, p[0])) + (o.type === 'ggap' ? ' → ' : ' — ') + esc(pairName(o, p[1])) + '</li>'; }).join('') + '</ul>' : '<span class="muted">None yet.</span>') + '</div><span class="help">Tick them in the grid on the page (arrow keys and Space).</span></div>';
  if (o.type === 'pos') {
    t = selItem(o) || o.objects[0];
    h = '<div class="field"><span>Correct place</span><div class="range"><label>x ' + num('f-px', t.pos[0], function (v) { t.pos[0] = clamp(v | 0, 0, o.pic.w); t.placed = true; }, ' min="0" max="' + o.pic.w + '"') + '</label><label>y ' + num('f-py', t.pos[1], function (v) { t.pos[1] = clamp(v | 0, 0, o.pic.h); t.placed = true; }, ' min="0" max="' + o.pic.h + '"') + '</label></div><span class="qn">qti-correct-response (point)</span><span class="help">' + (t.placed ? '' : 'Not placed yet. ') + 'Pixels from the top left of the picture.</span></div>' +
      fld('f-tol', 'Close enough', '<span class="range">within ' + num('f-tol', t.tol, function (v) { t.tol = clamp(v | 0, 3, 300); }, ' min="3" max="300"') + ' px</span>', 'qti-area-map-entry shape="circle"', 'The dotted ring on the picture. Other shapes: Scoring (step 4).');
  }
  return h + '<div class="field"><span>Points</span>' + btn('f-scoring', svg('i-score') + 'Scoring… (step 4)', function () { return '1 point for a fully correct answer. Points per area, part marks and own rules are set in Scoring (step 4).'; }) + '</div>';
}
function lookFields(o) {
  var p = PKG[o.pic.src];
  var h = '<div class="sub">Picture</div>' +
    '<div class="field"><span>File</span><div class="range"><code>' + o.pic.src + '</code>' + btn('f-chg', 'Change…', function () { picDialog(o.type, o, byId('f-chg')); return false; }) + '</div></div>' +
    '<div class="field top"><label for="f-alt">Description</label><textarea class="ta" id="f-alt"' + (!o.pic.alt ? ' aria-invalid="true"' : '') + '>' + esc(o.pic.alt) + '</textarea><span class="qn">img alt</span><span class="help">Describe what the picture shows, not the answer.</span></div>' +
    '<div class="field top"><label for="f-w">Size</label><div class="range"><label>width ' + num('f-w', o.pic.w, function (v) { var w = clamp(v | 0, 100, 616); return resizePic(o, o.pic.src, w, o.pic.lock ? Math.round(w * p.h / p.w) : o.pic.h, o.scale); }, ' min="100" max="616" step="10"') + '</label>' +
      (o.pic.lock ? '<span>× ' + o.pic.h + ' px</span>' : '<label>height ' + num('f-h', o.pic.h, function (v) { return resizePic(o, o.pic.src, o.pic.w, clamp(v | 0, 40, 900), o.scale); }, ' min="40" max="900" step="10"') + '</label>') + '</div><span class="qn">width · height</span><span class="help">Original ' + p.w + ' × ' + p.h + '.</span></div>' +
    '<div class="field"><span></span>' + chk('f-lock', o.pic.lock, 'Keep the proportions of the picture', function (v) { o.pic.lock = v; if (v) return resizePic(o, o.pic.src, o.pic.w, Math.round(o.pic.w * p.h / p.w), o.scale); return 'You can now set the height yourself. Circles become free shapes when width and height change differently.'; }) + '</div>' +
    '<div class="field"><span></span>' + chk('f-scale', o.scale, 'Areas move and scale with the picture', function (v) { o.scale = v; return v ? 'Areas will follow the size of the picture.' : 'Areas will stay where they are when the picture changes size. QTI itself never moves them.'; }) + '</div>' +
    fld('f-as', 'Stored as', sel('f-as', o.pic.as, [['img', 'Picture (img)'], ['picture', 'Picture with versions per screen (picture)'], ['object', 'Object (outdated)']], function (v) { o.pic.as = v; }), 'img | picture | object');
  PH['f-alt'] = function (v) { if (!v.trim()) return { err: 'A picture students answer on needs a description.' }; o.pic.alt = v.trim(); };
  if (o.type !== 'pos') {
    h += '<div class="sub">Areas</div>';
    if (o.type !== 'point') h += seg('f-unit', o.unit, [['px', 'Pixels'], ['pct', 'Percent']], 'New areas use', function (v) { o.unit = v; }) + segEnd('coords', 'Per area in “This area”. Percent is whole percents of the picture.');
    if (o.type === 'hotspot' || o.type === 'ggap') h += fld('f-sel', 'Selected areas', sel('f-sel', o.selLook, [['', 'as the player shows them'], ['dark', 'dark outline'], ['light', 'light outline']], function (v) { o.selLook = v; }), 'qti-selections-dark | qti-selections-light') + '<div class="field"><span></span>' + chk('f-unsel', o.unselHidden, 'Hide areas until they are selected', function (v) { o.unselHidden = v; }) + '<span class="qn">qti-unselected-hidden</span></div>';
    if (o.type === 'ggap') h += fld('f-where', 'Pictures to drag', sel('f-where', o.where, [['', 'where the player puts them'], ['top', 'above the picture'], ['bottom', 'below the picture'], ['left', 'left of the picture'], ['right', 'right of the picture']], function (v) { o.where = v; }), 'qti-choices-top | -bottom | -left | -right');
  }
  return h + '<div class="field"><span>Other classes</span>' + btn('f-cls', 'All classes…', function () { return 'The full class list of step 2 (vlak.md §9) opens here.'; }) + '</div>';
}
function coordFields(o, a) {
  var w = o.pic.w, hgt = o.pic.h, u = a.unit === 'pct', m = Math.min(w, hgt);
  var X = function (v) { return u ? pct(v, w) : Math.round(v); }, Y = function (v) { return u ? pct(v, hgt) : Math.round(v); };
  var ux = function (v) { return clamp(Math.round(u ? v * w / 100 : v), 0, w); }, uy = function (v) { return clamp(Math.round(u ? v * hgt / 100 : v), 0, hgt); };
  var lim = u ? ' min="0" max="100"' : ' min="0"', b = bbox(a, o), h = '', un = u ? '%' : 'px';
  function cell(id, label, val, fn) { return '<label>' + label + ' ' + num(id, val, function (v) { fn(+v || 0); a.placed = true; }, lim) + '</label>'; }
  if (a.shape === 'default') return '<div class="field"><span>Coordinates</span><span>Covers the whole picture.</span><span class="qn">coords="0,0,100%,100%" (ADR 0011)</span><span class="help">Always last in the list: it catches clicks outside every other area.</span></div>';
  if (a.shape === 'rect') h = cell('f-c0', 'Left', X(b[0]), function (v) { a.pts = [[Math.min(ux(v), b[2] - 1), b[1]], [b[2], b[3]]]; }) + cell('f-c1', 'Top', Y(b[1]), function (v) { a.pts = [[b[0], Math.min(uy(v), b[3] - 1)], [b[2], b[3]]]; }) + cell('f-c2', 'Right', X(b[2]), function (v) { a.pts = [[b[0], b[1]], [Math.max(ux(v), b[0] + 1), b[3]]]; }) + cell('f-c3', 'Bottom', Y(b[3]), function (v) { a.pts = [[b[0], b[1]], [b[2], Math.max(uy(v), b[1] + 1)]]; });
  if (a.shape === 'circle') h = cell('f-c0', 'Centre x', X(a.pts[0][0]), function (v) { a.pts[0][0] = ux(v); }) + cell('f-c1', 'Centre y', Y(a.pts[0][1]), function (v) { a.pts[0][1] = uy(v); }) + cell('f-c2', 'Radius', u ? Math.max(1, pct(a.r, m)) : Math.round(a.r), function (v) { a.r = Math.max(1, u ? v * m / 100 : v); });
  if (a.shape === 'ellipse') h = cell('f-c0', 'Centre x', X(a.pts[0][0]), function (v) { a.pts[0][0] = ux(v); }) + cell('f-c1', 'Centre y', Y(a.pts[0][1]), function (v) { a.pts[0][1] = uy(v); }) + cell('f-c2', 'Half width', u ? pct(a.rx, w) : Math.round(a.rx), function (v) { a.rx = Math.max(1, u ? v * w / 100 : v); }) + cell('f-c3', 'Half height', u ? pct(a.ry, hgt) : Math.round(a.ry), function (v) { a.ry = Math.max(1, u ? v * hgt / 100 : v); });
  if (a.shape !== 'poly') return '<div class="field top"><span>Coordinates (' + un + ')</span><div class="range">' + h + '</div><span class="qn">coords="' + coords(a, o) + '"</span>' + (a.shape === 'circle' && u ? '<span class="help">The radius is a percentage of the shorter side of the picture.</span>' : '') + (a.shape === 'ellipse' ? '<span class="help">QTI marks the oval as outdated. Use a circle or a free shape for new questions.</span>' : '') + '</div>';
  h = '<table class="ctab"><thead><tr><th scope="col">Point</th><th scope="col">x</th><th scope="col">y</th><td></td></tr></thead><tbody>' + a.pts.map(function (p, i) {
    PH['f-pa' + i] = function () { var q = a.pts[(i + 1) % a.pts.length]; a.pts.splice(i + 1, 0, [Math.round((p[0] + q[0]) / 2), Math.round((p[1] + q[1]) / 2)]); return { say: 'Point ' + (i + 2) + ' added halfway to the next point.', focus: 'f-x' + (i + 1) }; };
    PH['f-pd' + i] = function () { if (a.pts.length <= 3) return 'A free shape needs at least 3 points.'; a.pts.splice(i, 1); return { say: 'Point ' + (i + 1) + ' removed.', focus: 'f-x' + Math.min(i, a.pts.length - 1) }; };
    return '<tr><th scope="row">' + (i + 1) + '</th><td>' + num('f-x' + i, X(p[0]), function (v) { a.pts[i] = [ux(+v || 0), a.pts[i][1]]; }, lim + ' aria-label="Point ' + (i + 1) + ', x"') + '</td><td>' + num('f-y' + i, Y(p[1]), function (v) { a.pts[i] = [a.pts[i][0], uy(+v || 0)]; }, lim + ' aria-label="Point ' + (i + 1) + ', y"') + '</td><td><button class="btn sq" type="button" id="f-pa' + i + '" aria-label="Add a point after point ' + (i + 1) + '">+</button> <button class="btn sq" type="button" id="f-pd' + i + '" aria-label="Remove point ' + (i + 1) + '">−</button></td></tr>';
  }).join('') + '</tbody></table>';
  return '<div class="field top"><span>Points (' + un + ')</span><div>' + h + '</div><span class="qn">coords="' + coords(a, o) + '"</span><span class="help">The shape closes itself: the first point is written again as the last.</span></div>';
}
/* match-group: which partners this one may be paired with; nothing ticked = any */
function groupField(o, x, cands, id, what) {
  return '<div class="field top"><span id="lb-' + id + '">Only pairs with</span><div role="group" aria-labelledby="lb-' + id + '" style="display:grid;gap:3px">' + cands.map(function (c) { return chk(id + '-' + c.id, x.group.indexOf(c.id) >= 0, esc(pairName(o, c.id)), function (v) { x.group = x.group.filter(function (g) { return g !== c.id; }); if (v) x.group.push(c.id); }); }).join('') + '</div><span class="qn">match-group' + (x.group.length ? '="' + x.group.join(' ') + '"' : '') + '</span><span class="help">' + (x.group.length ? 'Students can pair it only with the ticked ' + what + '.' : 'Nothing ticked: any ' + what.replace(/s$/, '') + ' is allowed.') + '</span></div>';
}
/* template-identifier + show-hide: the variable itself is made in step 6; this item has one example variable */
function showField(x, id) {
  return fld(id, 'Show only when', sel(id, x.tid ? x.showhide : '', [['', 'always shown'], ['show', 'shown only when SHOW_EXTRA names it'], ['hide', 'hidden when SHOW_EXTRA names it']], function (v) { x.tid = v ? 'SHOW_EXTRA' : ''; x.showhide = v || 'show'; }), 'template-identifier · show-hide', 'SHOW_EXTRA is a template variable of this item. Making and filling variables: step 6.');
}
function thisFields(o, a) {
  var h = '';
  if (o.type === 'pos') {
    return fld('f-name', 'Description', inp('f-name', a.alt, function (v) { a.alt = v.trim(); }), 'img alt', 'Of the object students drag. Not the answer.') +
      '<div class="field"><span>File</span><code>' + a.src + ' · ' + a.w + ' × ' + a.h + '</code></div>' +
      '<div class="field"><span>Holding point</span><div class="range">' + chk('f-anc', !a.anchor, 'the middle of the object', function (v) { a.anchor = v ? null : [Math.round(a.w / 2), a.h]; if (!v) return 'Holding point set to the bottom middle; change x and y if needed.'; }) + (a.anchor ? '<label>x ' + num('f-ax', a.anchor[0], function (v) { a.anchor[0] = clamp(v | 0, 0, a.w); }) + '</label><label>y ' + num('f-ay', a.anchor[1], function (v) { a.anchor[1] = clamp(v | 0, 0, a.h); }) + '</label>' : '') + '</div><span class="qn">center-point</span><span class="help">The point of the object that has to land on the correct place, for example the foot of a flag. The middle is the QTI default and is not written.</span></div>' +
      fld('f-aid', 'Answer name', inp('f-aid', a.rid, function (v) { return setRid(o, a, v); }, ' spellcheck="false" style="font-family:var(--qe-font-mono)"'), 'response-identifier', 'Each object has its own answer.');
  }
  if (hasNames(o)) h += fld('f-name', 'Name', inp('f-name', a.label, function (v) { a.label = v; }), 'hotspot-label', 'Read aloud in place of the area, and shown when students point at it. Do not give the answer away.');
  h += fld('f-shape', 'Shape', sel('f-shape', a.shape, ['rect', 'circle', 'poly', 'default', 'ellipse'].filter(function (q) { return !(q === 'default' && o.type === 'ggap'); }).map(function (q) { return [q, SHAPES[q].name]; }), function (v) { if (v === 'default' && o.areas.some(function (x) { return x.shape === 'default' && x !== a; })) return 'There is already a “Whole picture” area.'; convert(a, o, v); return 'Shape changed to ' + SHAPES[v].name.toLowerCase() + '. ' + describe(a, o) + '.'; }), 'shape="' + a.shape + '"');
  if (o.type === 'point') h += '<div class="field"><span>Measured in</span><span>Pixels of the picture</span><span class="help">A click is stored in pixels, so these areas are too.</span></div>';
  else if (a.shape !== 'default') h += seg('f-aunit', a.unit, [['px', 'Pixels'], ['pct', 'Percent']], 'Measured in', function (v) { a.unit = v; snapUnit(a, o); if (v === 'pct') return 'Now in whole percents of the picture; the area moved to the nearest percent.'; }) + segEnd('', a.unit === 'pct' ? 'Whole percents only (QTI). The area stays in place when the picture is shown at another size.' : 'Exact, but tied to this size of the picture.');
  h += coordFields(o, a);
  if (o.type === 'point' && a.cp) {
    var inside = hit(a, o, a.cp[0], a.cp[1]);
    h += '<div class="field top"><span>Correct point</span><div class="range"><label>x ' + num('f-cpx', a.cp[0], function (v) { a.cp[0] = clamp(v | 0, 0, o.pic.w); }, ' min="0" max="' + o.pic.w + '"') + '</label><label>y ' + num('f-cpy', a.cp[1], function (v) { a.cp[1] = clamp(v | 0, 0, o.pic.h); }, ' min="0" max="' + o.pic.h + '"') + '</label></div><span class="qn">qti-correct-response · qti-value</span>' + (inside ? '<span class="help">The answer shown to students. It lies inside the area.</span>' : '<span class="err">The point lies outside its area, so the shown answer would score 0.</span><span class="help">' + btn('f-cpin', 'Move the point inside', function () { a.cp = interior(a, o); return { say: 'Correct point moved to ' + a.cp[0] + ', ' + a.cp[1] + ', inside the area.', focus: 'f-cpx' }; }) + '</span>') + '</div>';
  }
  if (o.type === 'gassoc' || o.type === 'ggap') h += '<div class="field"><span>' + (o.type === 'ggap' ? 'Takes' : 'Can be used') + '</span><div class="range"><label>at most ' + num('f-mm', a.matchMax, function (v) { a.matchMax = Math.max(0, v | 0); if (a.matchMax && a.matchMin > a.matchMax) a.matchMin = a.matchMax; followMax(o); }) + '</label><label>at least ' + num('f-mmin', a.matchMin, function (v) { a.matchMin = Math.max(0, v | 0); if (a.matchMax && a.matchMin > a.matchMax) { a.matchMax = a.matchMin; followMax(o); return 'Maximum raised to ' + a.matchMax + '.'; } }) + '</label></div><span class="qn">match-max · match-min</span><span class="help">0 at “at most” = no limit.</span></div>' +
    groupField(o, a, o.type === 'ggap' ? o.pieces : o.areas.filter(function (x) { return x !== a; }), 'f-mg', o.type === 'ggap' ? 'pictures' : 'areas');
  if (o.type !== 'point') h += fld('f-aid', 'Identifier', inp('f-aid', a.id, function (v) { v = v.trim(); if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(v)) return { err: 'Start with a letter; use letters, digits, _ . - only.' }; if (o.areas.concat(o.pieces).some(function (x) { return x !== a && x.id === v; })) return { err: 'Already used in this question.' }; renameId(o, a.id, v); a.id = v; }, ' spellcheck="false" style="font-family:var(--qe-font-mono)" aria-describedby="f-aid-err"'), 'identifier', '<span class="err" id="f-aid-err"></span>Renaming keeps the correct answer and the scoring in step.') + showField(a, 'f-tvar');
  else h += '<div class="field"><span>Points</span><span>1 · ' + 'change in Scoring (step 4)</span><span class="qn">mapped-value</span></div>';
  return h;
}
function renameId(o, from, to) { o.pairs.forEach(function (p) { if (p[0] === from) p[0] = to; if (p[1] === from) p[1] = to; }); o.custom = o.custom.map(function (id) { return id === from ? to : id; }); o.areas.concat(o.pieces).forEach(function (x) { x.group = x.group.map(function (id) { return id === from ? to : id; }); }); if (S.row === from) S.row = to; if (S.piece === from) S.piece = to; if (o.offer === from) o.offer = to; }
function pieceFields(o, p) {
  return (p.kind === 'img' ? fld('f-pname', 'Description', inp('f-pname', p.alt, function (v) { p.alt = v.trim(); }), 'img alt', 'What the picture shows, not where it goes.') + fld('f-pol', 'Spoken label', inp('f-pol', p.objectLabel, function (v) { p.objectLabel = v; }), 'object-label', 'Optional: a shorter name read aloud while dragging.') : fld('f-pname', 'Text', inp('f-pname', p.text, function (v) { p.text = v; }), 'qti-gap-text')) +
    '<div class="field"><span>Can be used</span><div class="range"><label>at most ' + num('f-pmm', p.matchMax, function (v) { p.matchMax = Math.max(0, v | 0); }) + '</label><label>at least ' + num('f-pmmin', p.matchMin, function (v) { p.matchMin = Math.max(0, v | 0); }) + '</label></div><span class="qn">match-max · match-min</span><span class="help">0 at “at most” = no limit.</span></div>' +
    groupField(o, p, o.areas, 'f-pmg', 'drop areas') +
    (p.kind === 'img' ? '<div class="field"><span>Starts at</span><div class="range"><label>top ' + num('f-ptop', p.top == null ? '' : p.top, function (v) { p.top = v === '' ? null : v | 0; }) + '</label><label>left ' + num('f-pleft', p.left == null ? '' : p.left, function (v) { p.left = v === '' ? null : v | 0; }) + '</label></div><span class="qn">top · left</span><span class="help">Empty = the player places it.</span></div>' : '') +
    fld('f-pid', 'Identifier', inp('f-pid', p.id, function (v) { v = v.trim(); if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(v) || o.areas.concat(o.pieces).some(function (x) { return x !== p && x.id === v; })) return { err: 'Not a free, valid name.' }; renameId(o, p.id, v); p.id = v; }, ' spellcheck="false" style="font-family:var(--qe-font-mono)"'), 'identifier') + showField(p, 'f-ptvar');
}
function allRids() { var r = []; Object.keys(M.objs).forEach(function (k) { var x = M.objs[k]; if (x.type === 'pos') x.objects.forEach(function (t) { r.push([t, t.rid]); }); else r.push([x, x.rid]); }); return r; }
function setRid(o, holder, v) { v = v.trim(); if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(v)) return { err: 'Start with a letter; use letters, digits, _ . - only.' }; if (v === 'SCORE' || allRids().some(function (r) { return r[0] !== holder && r[1] === v; })) return { err: 'This name is already used in this item.' }; holder.rid = v; return 'Answer name changed. Scoring and feedback follow.'; }
function moreFields(o) {
  var t = o.type === 'pos' ? selItem(o) || o.objects[0] : null, d = declOf(o, t), rid = t ? t.rid : o.rid, h = '';
  h += fld('f-rid', 'Answer name', inp('f-rid', rid, function (v) { return setRid(o, t || o, v); }, ' spellcheck="false" style="font-family:var(--qe-font-mono)" aria-describedby="f-rid-err"'), 'response-identifier', '<span class="err" id="f-rid-err"></span>');
  h += '<div class="field top"><span>Answer storage</span><div class="declbox"><b>' + esc(rid) + '</b>: ' + d.plain + '. Follows from the settings above.<br><code>base-type="' + d.bt + '" cardinality="' + d.card + '"</code></div></div>';
  h += '<div class="field"><span></span>' + btn('f-struct', 'Open the answer variable in Structure', function () { return 'Structure view (shell) shows the full declaration, with the starting value.'; }) + '</div>';
  if (o.type === 'hotspot' || o.type === 'ggap') h += fld('f-msgmin', 'Message: too few', inp('f-msgmin', o.msgMin, function (v) { o.msgMin = v; }, ' placeholder="Default message of the player"'), 'data-min-selections-message') + fld('f-msgmax', 'Message: too many', inp('f-msgmax', o.msgMax, function (v) { o.msgMax = v; }, ' placeholder="Default message of the player"'), 'data-max-selections-message');
  else h += '<div class="field"><span>Messages</span><span class="help" style="grid-column:2">QTI defines no too-few / too-many message for this question type. Add one under Data attributes if your player reads it.</span></div>';
  if (o.type === 'ggap') h += fld('f-cw', 'Width of the pictures box', '<span class="range">' + num('f-cw', o.cw || '', function (v) { o.cw = v === '' ? null : Math.max(0, v | 0); }) + ' px</span>', 'data-choices-container-width');
  h += fld('f-id', 'ID', inp('f-id', o.xid || '', function (v) { o.xid = v.trim(); }), 'id', 'Not the same as the answer name.') + fld('f-label', 'Author label', inp('f-label', o.label, function (v) { o.label = v.trim(); if (o.label) return 'Label set. The item now also names this editor and its version, as QTI requires for labels.'; }), 'label · tool-name · tool-version', 'A note for authoring tools, not shown to students. With a label QTI requires the tool name and version on the item (LABEL-01); the editor writes them.') +
    '<div class="field"><span>Data attributes</span>' + btn('f-data', 'Edit… (0)', function () { return 'The data-* table of step 2 opens here.'; }) + '<span class="qn">data-*</span></div>';
  return h;
}
function renderProps() {
  var o = S.sel && M.objs[S.sel], pb = $('#pb-p'), pa = $('#pb-a'), k = $('.props').contains(document.activeElement) ? focusKey() : null;
  PH = {};
  if (!o) { pb.innerHTML = '<div class="ptitle" style="padding-top:8px"><b>Text</b><span class="muted">Select a question to see its properties.</span></div>'; pa.innerHTML = '<div class="fields"><span class="muted">Select a question.</span></div>'; return; }
  var a = selItem(o), p = !a && S.piece ? pieceOf(o, S.piece) : null, t = TYPES[o.type];
  var h = '<div class="crumbs"><button type="button" id="cr-item">Item</button> › <button type="button" id="cr-obj">' + esc(t.name) + '</button>' + (a ? ' › ' + esc(cap(nameOf(o, a))) : p ? ' › ' + esc((p.kind === 'img' ? p.alt : p.text) || 'picture') : '') + '</div>';
  h += '<div class="ptitle"><b>' + esc(t.name) + '</b><span class="qn">' + t.qti + (o.type === 'pos' ? ' · qti-position-object-interaction' : '') + '</span> ' + btn('f-ctype', svg('i-swap') + 'Change question type…', function () { changeType(o); return false; }) + '</div>';
  h += sec('how', '1 · How students answer', '', howFields(o));
  h += sec('key', '2 · Correct answer', keySummaryPlain(o).split(' · ')[0], keyFields(o));
  h += sec('look', '3 · Look', o.pic.src + ' · ' + o.pic.w + ' × ' + o.pic.h, lookFields(o));
  if (a) h += sec('this', o.type === 'pos' ? 'This object' : o.type === 'point' ? 'This correct area' : 'This area', esc(nameOf(o, a)), thisFields(o, a));
  if (p) h += sec('this', p.kind === 'img' ? 'This picture' : 'This label', '', pieceFields(o, p));
  h += sec('more', '4 · Answer variable and more', o.type === 'pos' ? '' : o.rid, moreFields(o));
  pb.innerHTML = h;
  pa.innerHTML = a11yHtml(o);
  restoreFocus(k);
}
function a11yHtml(o) {
  var t = TYPES[o.type], order = docOrder(o), named = o.areas.filter(function (x) { return x.label.trim(); }).length, h;
  h = '<div class="ptitle" style="padding-top:8px"><b>' + esc(t.name) + '</b><span class="muted">Accessibility</span></div><div class="fields"><div class="sub" style="border:0;padding:0">Students who cannot see the picture</div>';
  if (hasNames(o)) {
    var pd = o.pieces.filter(function (x) { return x.kind !== 'img' || x.alt; }).length;
    h += '<div class="field"><span>Names</span><span><b class="' + (named === o.areas.length ? '' : 'err') + '">' + named + ' of ' + o.areas.length + ' areas described</b>' + (o.type === 'ggap' ? ' · ' + pd + ' of ' + o.pieces.length + ' pictures described' : '') + '</span><span class="qn">hotspot-label (AUTH-09)' + (o.type === 'ggap' ? ' · img alt (ALT-01)' : '') + '</span><span class="help">Describe what the picture shows, not the answer.</span></div>';
    h += seg('f-ro', o.order, [['position', 'By position'], ['listed', 'As listed']].concat(o.order === 'custom' ? [['custom', 'Own order']] : []), 'Reading order', function (v) { o.order = v; return v === 'position' ? 'Reading order: by position in the picture, top to bottom, left to right.' : v === 'listed' ? 'Reading order: as listed on the page.' : ''; }) +
      segEnd('order of the areas in the item (HOT-01, AUTH-10)', 'The order in which keyboard and screen-reader students meet the areas. By position = rows of the picture from top to bottom, inside a row from left to right. “Whole picture” is always last.' + (o.type === 'gorder' ? ' In this question the list on the page is the correct order, so “As listed” gives the answer away.' : ''));
    if (auth10(o)) h += '<div class="offer" role="group" aria-label="The reading order gives the answer away"><span><b>The reading order is the correct order.</b> Students who use the keyboard or a screen reader meet the areas in the right order. <span class="qn" style="display:inline">AUTH-10</span></span>' + btn('f-mix', 'Mix the order', function () { mixOrder(o); return { say: 'The areas are now written in a fixed mixed order: ' + docOrder(o).map(function (x) { return x.label.trim() || 'unnamed'; }).join(', ') + '. Reading order is “Own order”.', focus: 'f-ro-custom' }; }) + btn('f-keep', 'Keep it', function () { o.keep10 = true; return { say: 'Kept. This item no longer warns about the reading order.', focus: 'f-unkeep' }; }) + '</div>';
    if (o.keep10) h += '<div class="field"><span></span><span>You chose to keep a reading order that equals the answer. ' + btn('f-unkeep', 'Warn me again', function () { o.keep10 = false; return { say: 'The warning is back.', focus: 'f-ro-' + o.order }; }) + '</span></div>';
    h += '<div>They hear the description of the picture and then these names, in this order:</div><div class="declbox"><i>' + esc(o.pic.alt || '(no description yet)') + '</i><ol class="klist">' + order.map(function (x, n) { return '<li>' + (x.label.trim() ? esc(x.label) : '<span class="err">no name: cannot be told apart</span>') + (o.order === 'custom' && n > 0 && x.shape !== 'default' ? ' ' + btnUp(o, x) : '') + '</li>'; }).join('') + '</ol>' + (o.type === 'ggap' ? 'To drag: ' + o.pieces.map(function (x) { return esc((x.kind === 'img' ? x.objectLabel || x.alt : x.text) || 'no description'); }).join(', ') : '') + '</div><div class="help muted">Try it › “As a screen reader hears it” lets you answer the question this way.</div>';
  } else {
    h += '<div class="declbox">QTI stores this answer as a place in the picture (x y) and has no names to read aloud. <b>A student who cannot see the picture cannot answer this question.</b> Give those students another question.</div>' + btn('f-altq', 'Alternative for this question… (step 7)', function () { return 'Alternative content per student need (catalog and PNP) is designed in step 7.'; }) + btn('f-altv', 'Make a click-areas version… (step 7)', function () { return 'Step 7 makes a copy of this question as “Click areas on a picture”, with the same picture and the correct areas as named areas, and offers it to students who need it.'; });
  }
  return h + '<div class="sub">For the whole question</div>' +
    fld('a-label', 'Screen reader label', inp('a-label', o.ariaLabel || '', function (v) { o.ariaLabel = v; }), 'aria-label') +
    fld('a-desc', 'Described by', sel('a-desc', '', [['', 'nothing'], ['x', 'choose a text in the item…']], function () {}), 'aria-describedby') +
    '<div class="field"><span></span>' + chk('a-tts', !!o.noTts, 'Do not read aloud', function (v) { o.noTts = v; }) + '<span class="qn">data-qti-suppress-tts</span></div>' +
    '<div class="field"><span>Pronunciation</span>' + btn('a-ssml', 'Set… (step 7)', function () { return 'Pronunciation (data-ssml) is designed in step 7.'; }) + '<span class="qn">data-ssml</span></div>' +
    '<div class="field"><span>More</span>' + btn('a-all', 'Role and all ARIA attributes (46)…', function () { return 'The full ARIA list of step 2 opens here.'; }) + '<span class="qn">role · aria-*</span></div></div>';
}
function btnUp(o, x) { var id = 'f-up-' + x.id; PH[id] = function () { var c = docOrder(o).filter(function (q) { return q.shape !== 'default'; }).map(function (q) { return q.id; }), i = c.indexOf(x.id); c.splice(i, 1); c.splice(i - 1, 0, x.id); o.custom = c; return { say: (x.label.trim() || 'Area') + ' is now number ' + i + ' in the reading order.', focus: i > 1 ? id : 'f-ro-custom' }; }; return '<button class="btn sq" type="button" id="' + id + '" aria-label="Move ' + esc(x.label.trim() || 'this area') + ' earlier in the reading order">↑</button>'; }
function propApply(id, v, el) {
  var fn = PH[id]; if (!fn) return;
  var o = S.sel && M.objs[S.sel]; snap();
  var r = fn(v, el);
  if (r === false) return;
  if (r && r.err) { el.setAttribute('aria-invalid', 'true'); var er = byId(id + '-err'); if (er) er.textContent = r.err + ' '; tell(r.err); el.focus(); return; }
  var kf = r && r.focus ? { id: r.focus } : focusKey();
  render(); restoreFocus(kf);
  if (!document.activeElement || document.activeElement === document.body) $('.ptab[aria-selected="true"]').focus();   /* the control is gone: never leave the focus on body */
  if (o) o = M.objs[o.id];
  var msg = typeof r === 'string' ? r : r && r.say; if (msg) tell(msg);
}
$('.props').addEventListener('change', function (e) { var t = e.target; if (!t.id) return; propApply(t.id, t.type === 'checkbox' ? t.checked : t.value, t); });
$('.props').addEventListener('click', function (e) {
  var b = e.target.closest('button'); if (!b) return;
  if (b.dataset.seg) { propApply(b.dataset.seg, b.dataset.v, b); var n = byId(b.dataset.seg + '-' + b.dataset.v); if (n) n.focus(); return; }
  if (b.id === 'cr-obj' || b.id === 'cr-item') { var o = S.sel && M.objs[S.sel]; if (o) { S.piece = null; byId('obj-' + o.id).focus(); select(o.id, null); renderProps(); } return; }
  if (b.classList.contains('ptab')) return;
  if (PH[b.id]) propApply(b.id, null, b);
});
$('.props').addEventListener('keydown', function (e) {
  var t = e.target;
  if (t.dataset.seg && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); var bs = $$('[data-seg="' + t.dataset.seg + '"]'), i = bs.indexOf(t); bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length].click(); }
  if (e.key === 'Enter' && t.tagName === 'INPUT' && t.type !== 'checkbox') { e.preventDefault(); propApply(t.id, t.value, t); }
  if (e.key === 'Escape') { var o = S.sel && M.objs[S.sel]; if (o) { e.preventDefault(); var a = selItem(o); (a ? rowEl(a) : byId('obj-' + o.id)).focus(); } }
});
$('.props').addEventListener('toggle', function (e) { var d = e.target; if (d.dataset && d.dataset.sec) S.open[d.dataset.sec] = d.open; }, true);
$('.props').addEventListener('input', function (e) { if (e.target.id === 'f-name') { var o = S.sel && M.objs[S.sel], a = o && selItem(o); if (a) { if (o.type === 'pos') a.alt = e.target.value; else a.label = e.target.value; var l = byId('lab-' + a.id); if (l) l.value = e.target.value; updFoot(o); } } });
$$('.ptab').forEach(function (b) {
  b.addEventListener('click', function () { $$('.ptab').forEach(function (x) { var on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; byId(x.getAttribute('aria-controls')).hidden = !on; }); });
  b.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); var o = $$('.ptab').filter(function (x) { return x !== b; })[0]; o.focus(); o.click(); } });
});

/* ================= problems ================= */
function problemsOf(o) {
  var p = [], add = function (sev, rule, text, fix) { p.push({ sev: sev, rule: rule, text: text, fix: fix, o: o.id }); }, q = o.prompt.trim() ? '“' + (o.prompt.length > 40 ? o.prompt.slice(0, 40) + '…' : o.prompt) + '”' : TYPES[o.type].name.toLowerCase();
  if (!o.pic.alt) add('e', 'ALT-01', 'The picture ' + o.pic.src + ' in ' + q + ' is not described yet. It is saved with an empty description; export is blocked until you describe it.', 'f-alt');
  o.areas.forEach(function (a, n) {
    if (!a.placed) add('e', '', cap(nameOf(o, a)) + ' in ' + q + ' is not drawn yet. It is saved as a placeholder in the middle of the picture; export is blocked until you draw it.', 'pl-' + a.id);
    if (hasNames(o) && !a.label.trim()) add('w', 'AUTH-09', 'Area ' + (n + 1) + ' in ' + q + ' has no name. Students who cannot see the picture cannot tell it apart.', 'lab-' + a.id);
    var ov = a.placed ? overlapNote(o, a) : ''; if (ov) add('w', '', cap(nameOf(o, a)) + ' in ' + q + ' cannot be reached:' + ov.replace(' It lies', ' it lies'), rowEl(a) ? rowEl(a).id : '');
    var b = bbox(a, o); if (a.placed && (b[0] < 0 || b[1] < 0 || b[2] > o.pic.w || b[3] > o.pic.h)) add('w', '', cap(nameOf(o, a)) + ' in ' + q + ' lies partly outside the picture.', 'pl-' + a.id);
    if (a.cp && a.placed && !hit(a, o, a.cp[0], a.cp[1])) add('w', '', 'The ' + nameOf(o, a) + ' in ' + q + ' lies outside its area, so the shown answer would score 0.', 'cpfix:' + a.id);
    var used = o.pairs.filter(function (x) { return x[0] === a.id || x[1] === a.id; }).length; if ((o.type === 'gassoc' || o.type === 'ggap') && a.matchMax !== 0 && used > a.matchMax) add('e', 'AUTH-11', cap(nameOf(o, a)) + ' in ' + q + ' is in ' + used + ' correct pairs, but can be used only ' + a.matchMax + (a.matchMax === 1 ? ' time.' : ' times.') + ' No student can give the correct answer.', 'lab-' + a.id);
  });
  var c = o.areas.filter(function (a) { return a.correct; }).length;
  if (o.type === 'hotspot') {
    if (!c) add('w', 'AUTH-01', 'No correct area marked in ' + q + '.', o.areas[0] ? 'mc-' + o.areas[0].id : 'add-' + o.id);
    if (o.max !== 0 && c > o.max) add('e', 'AUTH-11', q + ' has ' + c + ' correct areas, but students can pick only ' + o.max + '. No student can give the correct answer.', 'f-pick-' + o.pick);
    if (c && c < o.min) add('e', 'AUTH-11', q + ' has ' + c + ' correct ' + (c === 1 ? 'area' : 'areas') + ', but students must pick at least ' + o.min + '.', 'f-min');
    if (o.areas.length === 1) add('h', 'AUTH-04', q + ' has only one area to click.', 'add-' + o.id);
  }
  if (o.type === 'point' && !o.areas.length) add('w', 'AUTH-01', 'No correct point yet in ' + q + '. Put it on the picture.', 'add-' + o.id);
  if (o.type === 'gorder') { if (o.areas.length < 2) add('w', 'AUTH-03', q + ' needs at least two areas to put in order.', 'add-' + o.id); if (auth10(o)) add('w', 'AUTH-10', 'In ' + q + ' keyboard and screen-reader students meet the areas in the correct order. Mix the order (Accessibility).', 'a11y:f-mix'); }
  if (o.type === 'gassoc' || o.type === 'ggap') {
    if (!o.pairs.length) add('w', 'AUTH-01', 'No correct pairs in ' + q + '. Tick them in the grid.', 'grid');
    if (o.max !== 0 && o.pairs.length > o.max) add('e', 'AUTH-11', q + ' has ' + o.pairs.length + ' correct pairs, but students may make only ' + o.max + '. No student can give the correct answer.', 'f-max');
    if (o.pairs.length && o.pairs.length < o.min) add('e', 'AUTH-11', q + ' has ' + o.pairs.length + ' correct pairs, but students must make at least ' + o.min + '.', 'f-min');
  }
  o.pieces.forEach(function (x, n) {
    if (x.kind === 'img' && !x.alt) add('e', 'ALT-01', 'The picture ' + x.src + ' that students drag in ' + q + ' is not described yet. Export is blocked until you describe it.', 'plab-' + x.id);
    if (x.kind === 'text' && !x.text.trim()) add('w', 'AUTH-02', 'Label ' + (n + 1) + ' in ' + q + ' is empty.', 'plab-' + x.id);
    var used = o.pairs.filter(function (y) { return y[0] === x.id; }).length; if (x.matchMax !== 0 && used > x.matchMax) add('e', 'AUTH-11', cap(pairName(o, x.id)) + ' in ' + q + ' is in ' + used + ' correct pairs, but can be used only ' + x.matchMax + (x.matchMax === 1 ? ' time.' : ' times.'), 'plab-' + x.id);
  });
  o.objects.forEach(function (x) { if (!x.alt) add('e', 'ALT-01', 'The object ' + x.src + ' is not described yet. Export is blocked until you describe it.', 'lab-' + x.id); if (!x.placed) add('w', 'AUTH-01', 'The object ' + x.src + ' has no correct place yet. Put it where it belongs (F2).', 'pl-' + x.id); });
  if (o.type === 'point' || o.type === 'pos') add('h', '', 'Students who cannot see the picture cannot answer ' + q + '. Consider an alternative question (Accessibility).', 'pt-a');
  return p.filter(function (x) { return x.sev !== 'h'; }).concat(p.filter(function (x) { return x.sev === 'h'; }));
}
function allProblems() { var all = []; M.blocks.forEach(function (b) { if (b.k === 'obj') all = all.concat(problemsOf(M.objs[b.id])); }); return all; }
function renderProblems() {
  var all = allProblems(), e = all.filter(function (p) { return p.sev === 'e'; }).length, w = all.filter(function (p) { return p.sev === 'w'; }).length;
  $('#problems').innerHTML = all.length ? all.map(function (p, i) { return '<li><span class="sev sev-' + (p.sev === 'h' ? 'ok' : p.sev) + '">' + svg(p.sev === 'e' ? 'i-error' : p.sev === 'w' ? 'i-warn' : 'i-ok') + (p.sev === 'e' ? 'Error' : p.sev === 'w' ? 'Warning' : 'Hint') + '</span><button type="button" id="prob-' + i + '" data-prob="' + i + '">' + esc(p.text) + '</button><span class="muted">' + (p.rule || '') + '</span></li>'; }).join('') : '<li><span class="sev sev-ok">' + svg('i-ok') + 'OK</span><span>No problems.</span><span></span></li>';
  $('#sb-probs').innerHTML = (e ? svg('i-error') : w ? svg('i-warn') : svg('i-ok')) + (e + w ? e + (e === 1 ? ' error' : ' errors') + ', ' + w + (w === 1 ? ' warning' : ' warnings') : 'No problems');
  Object.keys(M.objs).forEach(function (id) { var ob = byId('obj-' + id); if (!ob || S.tries[id]) return; var pr = problemsOf(M.objs[id]).filter(function (p) { return p.sev !== 'h'; }), f = $('.flag', ob); if (!pr.length) { if (f) f.remove(); return; } var er = pr.some(function (p) { return p.sev === 'e'; }); if (!f) { f = document.createElement('span'); f.setAttribute('aria-hidden', 'true'); ob.insertBefore(f, ob.children[1]); } f.className = 'flag' + (er ? ' err' : ''); f.innerHTML = svg(er ? 'i-error' : 'i-warn') + pr.length + (pr.length === 1 ? ' problem' : ' problems'); });
}
function goProblem(p) {
  var o = M.objs[p.o]; if (S.tries[o.id]) stopTry(o);
  select(o.id, S.row);
  if (p.fix === 'grid') { var g = $('#rows-' + o.id + ' table input[tabindex="0"]') || byId('add-' + o.id); g.focus(); return; }
  if (p.fix === 'pt-a') { byId('pt-a').click(); byId('pt-a').focus(); return; }
  if (/^a11y:/.test(p.fix)) { byId('pt-a').click(); (byId(p.fix.slice(5)) || byId('pt-a')).focus(); return; }
  if (/^cpfix:/.test(p.fix)) { byId('pt-p').click(); S.row = p.fix.slice(6); S.sel = o.id; S.open.this = true; render(); (byId('f-cpin') || byId('f-cpx')).focus(); return; }
  if (/^f-/.test(p.fix)) { byId('pt-p').click(); S.open.how = S.open.look = true; renderProps(); }
  var el = byId(p.fix); if (el) { el.focus(); if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }
}
$('#problems').addEventListener('click', function (e) { var b = e.target.closest('[data-prob]'); if (b) { var p = allProblems()[+b.dataset.prob]; goProblem(p); say(p.text); } });
$('#sb-probs').addEventListener('click', function () { var b = $('#problems button'); if (b) b.focus(); });
document.addEventListener('keydown', function (e) { if (e.key !== 'F8') return; var all = allProblems().filter(function (p) { return p.sev !== 'h'; }); if (!all.length) { tell('No problems.'); return; } e.preventDefault(); S.pi = ((S.pi == null ? -1 : S.pi) + (e.shiftKey ? -1 : 1) + all.length) % all.length; var p = all[S.pi]; goProblem(p); tell((p.sev === 'e' ? 'Error ' : 'Warning ') + (S.pi + 1) + ' of ' + all.length + ': ' + p.text); });
function checkPaths() {
  Object.keys(M.objs).forEach(function (id) {
    var o = M.objs[id], pl = o.areas.filter(function (a) { return a.placed; });
    if (o.type === 'hotspot' && pl.length >= 3 && pl.every(function (a) { return a.shape === 'rect' || a.shape === 'circle'; }) && o.areas.filter(function (a) { return a.correct; }).length === 1) done('p1');
    if (o.type === 'point' && pl.length >= 1) done('p2');
    if (o.type === 'gorder' && pl.length >= 4) done('p3');
    if (o.type === 'ggap' && o.pieces.filter(function (p) { return p.kind === 'img'; }).length >= 3 && o.pairs.length) done('p4');
    if (o.type === 'pos' && o.objects.some(function (t) { return t.placed; })) done('p5');
  });
  if (S.kbPoly) done('p6'); if (S.tried) done('try');
}

/* ================= try it: this object as the student sees it, in place ================= */
function startTry(o) {
  if (S.pen) { S.pen.mode = 'free'; S.pen.pts = []; }
  S.tries[o.id] = { resp: [], pairs: [], pts: {}, cur: [Math.round(o.pic.w / 2), Math.round(o.pic.h / 2)], first: null, piece: null, thing: o.objects[0] ? o.objects[0].id : null, msg: '', showAreas: false, list: false };
  S.sel = o.id; render(); tryFocus(o);
  tell('Trying as a student. ' + ({ hotspot: 'Click an area, or Tab to it and press Space.', point: 'Click the picture, or use the arrow keys and Space.', gorder: 'Click the areas in order.', gassoc: 'Click two areas to connect them.', ggap: 'Choose a picture, then the area it goes on.', pos: 'Click where the object goes, or use the arrow keys and Space.' }[o.type]) + ' Esc goes back to editing.');
}
function stopTry(o) { delete S.tries[o.id]; render(); byId('obj-' + o.id).focus(); tell('Back to editing.'); }
function tryFocus(o) { var el = $('#obj-' + o.id + ' .piece, #obj-' + o.id + ' [data-hs], #obj-' + o.id + ' .pic[tabindex]') || byId('obj-' + o.id); el.focus(); }
function tryRedraw(o, focusId) { var k = focusId ? { id: focusId } : focusKey(), el = byId('obj-' + o.id); el.outerHTML = tryHtml(o); restoreFocus(k); if (document.activeElement === document.body || !document.activeElement) byId('obj-' + o.id).focus(); }
function tryHtml(o) {
  var t = S.tries[o.id], w = o.pic.w, hgt = o.pic.h, free = o.type === 'point' || o.type === 'pos', order = docOrder(o), s, h;
  h = '<div class="obj try is-sel" id="obj-' + o.id + '" data-obj="' + o.id + '" tabindex="0" role="group" aria-label="' + esc('Trying as a student: ' + TYPES[o.type].name) + '"><span class="otab" aria-hidden="true">' + svg('i-play') + 'Trying as a student</span>';
  if (o.prompt) h += '<p class="prompt">' + esc(o.prompt) + '</p>';
  if (o.type === 'ggap') h += '<div class="bank" role="group" aria-label="Pictures to drag">' + o.pieces.map(function (p) { var used = p.matchMax !== 0 && t.pairs.filter(function (x) { return x[0] === p.id; }).length >= p.matchMax; return '<button type="button" class="piece' + (used ? ' used' : '') + '" id="tp-' + p.id + '" data-tp="' + p.id + '" aria-pressed="' + (t.piece === p.id) + '"' + (p.kind === 'img' ? ' aria-label="' + esc((p.objectLabel || p.alt || p.src) + (used ? ', used' : '')) + '">' + thumb(p.src, 40, 40) : '><span style="font:13px/38px var(--qe-font-ui);padding:0 8px">' + esc(p.text) + '</span>' + (used ? '<span class="sr">, used</span>' : '')) + '</button>'; }).join('') + '</div>';
  if (o.type === 'pos' && o.objects.length > 1) h += '<div class="bank" role="group" aria-label="Object to place">' + o.objects.map(function (p) { return '<button type="button" class="piece" id="tp-' + p.id + '" data-tt="' + p.id + '" aria-pressed="' + (t.thing === p.id) + '" aria-label="' + esc(p.alt || p.src) + '">' + thumb(p.src, 30, 40) + '</button>'; }).join('') + '</div>';
  s = artSvg(o.pic.src, 0, 0, w, hgt).replace('<svg ', '<svg aria-hidden="true" ');
  if (free) {
    if (t.showAreas) { o.areas.forEach(function (a) { s += shapeEl(a, o, 'ar map ok', ''); }); o.objects.forEach(function (x) { if (x.placed) s += '<circle class="tol" cx="' + x.pos[0] + '" cy="' + x.pos[1] + '" r="' + x.tol + '"/>'; }); }
    if (o.type === 'point') t.resp.forEach(function (p, n) { s += '<circle class="rpt" cx="' + p[0] + '" cy="' + p[1] + '" r="6"/>' + (t.resp.length > 1 ? '<text x="' + (p[0] + 9) + '" y="' + (p[1] + 4) + '" font-size="12" font-family="sans-serif">' + (n + 1) + '</text>' : ''); });
    else o.objects.forEach(function (x) { (t.pts[x.id] || []).forEach(function (p) { var ax = x.anchor ? x.anchor[0] : x.w / 2, ay = x.anchor ? x.anchor[1] : x.h / 2; s += artSvg(x.src, p[0] - ax, p[1] - ay, x.w, x.h); }); });
    if (S.tryFocus === o.id) s += '<g class="pen"><line x1="' + t.cur[0] + '" y1="' + (t.cur[1] - 12) + '" x2="' + t.cur[0] + '" y2="' + (t.cur[1] + 12) + '"/><line x1="' + (t.cur[0] - 12) + '" y1="' + t.cur[1] + '" x2="' + (t.cur[0] + 12) + '" y2="' + t.cur[1] + '"/></g>';
  } else if (!t.list) {
    order.forEach(function (a, n) {
      var on = o.type === 'hotspot' || o.type === 'gorder' ? t.resp.indexOf(a.id) >= 0 : o.type === 'gassoc' ? t.first === a.id : false, nm = a.label.trim() || 'Area ' + (n + 1) + ' (no name)';
      var extra = o.type === 'gorder' && on ? ', number ' + (t.resp.indexOf(a.id) + 1) : o.type === 'ggap' ? ', holds ' + (t.pairs.filter(function (x) { return x[1] === a.id; }).map(function (x) { return pairName(o, x[0]); }).join(' and ') || 'nothing') : o.type === 'gassoc' ? ', connected with ' + (t.pairs.filter(function (x) { return x[0] === a.id || x[1] === a.id; }).map(function (x) { return pairName(o, x[0] === a.id ? x[1] : x[0]); }).join(' and ') || 'nothing') : '';
      s += shapeEl(a, o, 'hs' + (on ? ' on' : ''), ' id="hs-' + a.id + '" data-hs="' + a.id + '" tabindex="0" role="button" aria-label="' + esc(nm + extra) + '"' + (o.type === 'hotspot' || o.type === 'gassoc' ? ' aria-pressed="' + on + '"' : ''));
    });
    if (o.type === 'gorder') t.resp.forEach(function (id, n) { var c = centre(item(o, id), o); s += badge(c[0] - 9, c[1] - 8, n + 1, ''); });
    if (o.type === 'gassoc') t.pairs.forEach(function (p) { var ca = centre(item(o, p[0]), o), cb = centre(item(o, p[1]), o); s += '<line class="pairl" x1="' + ca[0] + '" y1="' + ca[1] + '" x2="' + cb[0] + '" y2="' + cb[1] + '"/>'; });
    if (o.type === 'ggap') o.areas.forEach(function (a) { t.pairs.filter(function (x) { return x[1] === a.id; }).forEach(function (x, k) { var pc = pieceOf(o, x[0]), c = centre(a, o); s += pc.kind === 'img' ? '<g pointer-events="none">' + artSvg(pc.src, c[0] - 18 + k * 12, c[1] - 18, 36, 36) + '</g>' : '<text pointer-events="none" x="' + c[0] + '" y="' + (c[1] + 4 + k * 13) + '" text-anchor="middle" font-size="13" font-family="sans-serif">' + esc(pc.text) + '</text>'; }); });
  }
  h += '<div class="pic" id="pic-' + o.id + '" data-pic="' + o.id + '"' + (free ? ' tabindex="0" role="application" aria-label="' + esc((o.pic.alt || 'Picture') + '. Arrow keys move the pointer, Space ' + (o.type === 'pos' ? 'puts the object down.' : 'marks the point.')) + '"' : '') + '><svg viewBox="0 0 ' + w + ' ' + hgt + '" width="' + w + '" height="' + hgt + '"' + (free ? ' aria-hidden="true"' : ' role="group" aria-label="' + esc(o.pic.alt || 'Picture') + '"') + ' focusable="false">' + s + '</svg></div>';
  if (t.list && !free) h += '<div class="srlist" role="group" aria-label="The question without the picture"><div><i>' + esc(o.pic.alt || '(no description of the picture)') + '</i></div><ol>' + order.map(function (a, n) { var on = t.resp.indexOf(a.id) >= 0 || t.first === a.id; return '<li><button type="button" class="kbtn' + (on ? ' ok' : '') + '" id="hs-' + a.id + '" data-hs="' + a.id + '" aria-pressed="' + on + '">' + (a.label.trim() ? esc(a.label) : '<span class="err-t">(no name)</span>') + (o.type === 'gorder' && on ? ' · ' + (t.resp.indexOf(a.id) + 1) : '') + (o.type === 'ggap' ? ' · holds ' + esc(t.pairs.filter(function (x) { return x[1] === a.id; }).map(function (x) { return pairName(o, x[0]); }).join(', ') || 'nothing') : '') + '</button></li>'; }).join('') + '</ol></div>';
  h += '<div class="trybar"><div class="tryres" id="tres-' + o.id + '">' + t.msg + '</div><button class="kbtn" type="button" id="tc-' + o.id + '" data-t="check">Check answer</button><button class="kbtn" type="button" id="tf-' + o.id + '" data-t="fill">Fill in the correct answer</button><button class="kbtn" type="button" id="tx-' + o.id + '" data-t="clear">Start again</button>' +
    (free ? '<label class="chkl"><input type="checkbox" id="ta-' + o.id + '" data-t="areas"' + (t.showAreas ? ' checked' : '') + '>Show what counts as correct</label>' : '<label class="chkl"><input type="checkbox" id="tl-' + o.id + '" data-t="list"' + (t.list ? ' checked' : '') + '>As a screen reader hears it</label>') +
    '<button class="kbtn" type="button" id="tb-' + o.id + '" data-t="back">Back to editing (Esc)</button></div>';
  return h + '</div>';
}
function sameSet(a, b) { return a.length === b.length && a.every(function (x) { return b.indexOf(x) >= 0; }); }
function pairKey(o, p) { return o.type === 'gassoc' ? p.slice().sort().join(' ') : p.join(' '); }
function tryScore(o) {
  var t = S.tries[o.id], lines = [], got = 0, of = 1, key;
  if (o.type === 'hotspot') { key = o.areas.filter(function (a) { return a.correct; }).map(function (a) { return a.id; }); if (!key.length) return 'No correct area is marked yet, so there is no score.'; got = sameSet(t.resp, key) ? 1 : 0; }
  else if (o.type === 'gorder') { got = t.resp.join(' ') === keyOf(o).join(' ') ? 1 : 0; }
  else if (o.type === 'gassoc' || o.type === 'ggap') { if (!o.pairs.length) return 'No correct pairs are set yet, so there is no score.'; got = sameSet(t.pairs.map(function (p) { return pairKey(o, p); }), o.pairs.map(function (p) { return pairKey(o, p); })) ? 1 : 0; }
  else if (o.type === 'point') {
    if (!o.areas.length) return 'Nothing counts as correct yet, so there is no score.';
    var used = []; of = o.max === 1 ? 1 : o.max === 0 ? o.areas.length : Math.min(o.max, o.areas.length);
    t.resp.forEach(function (p, n) { var a = o.areas.filter(function (x) { return hit(x, o, p[0], p[1]); })[0]; if (a && used.indexOf(a) < 0) { used.push(a); got++; } lines.push('Point ' + (t.resp.length > 1 ? (n + 1) + ' ' : '') + '(' + p[0] + ', ' + p[1] + ') is ' + (a ? 'inside correct area ' + (o.areas.indexOf(a) + 1) : 'outside every correct area') + '.'); });
    if (!t.resp.length) lines.push('No point clicked.');
  } else {
    of = 0;
    o.objects.forEach(function (x) { if (!x.placed) return; of++; var ps = t.pts[x.id] || [], ok = ps.some(function (p) { return Math.hypot(p[0] - x.pos[0], p[1] - x.pos[1]) <= x.tol; }); if (ok) got++; lines.push(ps.length ? cap(nameOf(o, x)) + ' at ' + ps[0][0] + ', ' + ps[0][1] + ' is ' + (ok ? 'close enough' : Math.round(Math.hypot(ps[0][0] - x.pos[0], ps[0][1] - x.pos[1])) + ' px from the correct place (allowed: ' + x.tol + ')') + '.' : cap(nameOf(o, x)) + ' is not placed.'); });
    if (!of) return 'No object has a correct place yet, so there is no score.';
  }
  S.tried = true; checkPaths();
  return '<span class="' + (got === of ? 'ok-t' : got ? 'warn-t' : 'err-t') + '">Score ' + got + ' of ' + of + ' · ' + (got === of ? 'correct' : got ? 'partly correct' : 'not correct') + '.</span> ' + lines.join(' ');
}
function tryPoint(o, x, y) {
  var t = S.tries[o.id];
  if (o.type === 'point') { if (o.max === 1) t.resp = [[x, y]]; else if (o.max !== 0 && t.resp.length >= o.max) { t.msg = 'You can mark at most ' + o.max + ' points.'; return; } else t.resp.push([x, y]); t.msg = ''; say('Point at ' + x + ', ' + y + '.'); }
  else { var th = item(o, t.thing); if (!th) return; var l = t.pts[th.id] || (t.pts[th.id] = []); if (th.max === 1) l.length = 0; if (th.max !== 0 && l.length >= th.max) { t.msg = 'You can place it at most ' + th.max + ' times.'; return; } l.push([x, y]); t.msg = ''; say('Placed at ' + x + ', ' + y + '.'); }
}
function tryArea(o, id) {
  var t = S.tries[o.id], a = item(o, id), i = t.resp.indexOf(id), nm = a.label.trim() || 'area';
  t.msg = '';
  if (o.type === 'hotspot') { if (i >= 0) t.resp.splice(i, 1); else if (o.max === 1) t.resp = [id]; else if (o.max !== 0 && t.resp.length >= o.max) { t.msg = o.msgMax || 'You can pick at most ' + o.max + ' areas.'; say(t.msg); return; } else t.resp.push(id); say(nm + (t.resp.indexOf(id) >= 0 ? ' selected.' : ' not selected.')); }
  if (o.type === 'gorder') { if (i >= 0) t.resp.splice(i, 1); else t.resp.push(id); say(nm + (i >= 0 ? ' removed from the order.' : ' is number ' + t.resp.length + '.')); }
  if (o.type === 'gassoc') { if (!t.first) { t.first = id; say(nm + ' chosen. Now choose the area to connect it with.'); } else if (t.first === id) { t.first = null; } else { var k = pairKey(o, [t.first, id]), ex = t.pairs.filter(function (p) { return pairKey(o, p) === k; })[0]; if (ex) t.pairs.splice(t.pairs.indexOf(ex), 1); else if (o.max !== 0 && t.pairs.length >= o.max) { t.msg = 'You can make at most ' + o.max + (o.max === 1 ? ' pair.' : ' pairs.'); } else t.pairs.push([t.first, id]); say(ex ? 'Connection removed.' : 'Connected.'); t.first = null; } }
  if (o.type === 'ggap') {
    var here = t.pairs.filter(function (p) { return p[1] === id; });
    if (!t.piece) { if (here.length) { t.pairs.splice(t.pairs.indexOf(here[here.length - 1]), 1); say('Taken off ' + nm + '.'); } else { t.msg = 'Choose a picture first, then the area.'; say(t.msg); } return; }
    if (a.matchMax !== 0 && here.length >= a.matchMax) { if (a.matchMax === 1) t.pairs.splice(t.pairs.indexOf(here[0]), 1); else { t.msg = 'This area is full.'; return; } }
    if (o.max !== 0 && t.pairs.length >= o.max) { t.msg = o.msgMax || 'You can place at most ' + o.max + '.'; return; }
    t.pairs.push([t.piece, id]); say(pairName(o, t.piece) + ' placed on ' + nm + '.'); t.piece = null;
  }
}
function tryClick(o, e) {
  var t = S.tries[o.id], b = e.target.closest('[data-t], [data-hs], [data-tp], [data-tt]'), d = b && b.dataset;
  if (!b) { var pe = e.target.closest('.pic'); if (pe && (o.type === 'point' || o.type === 'pos')) { var p = evPt(o, e); t.cur = p; tryPoint(o, p[0], p[1]); tryRedraw(o, 'pic-' + o.id); } return; }
  if (d.hs) { tryArea(o, d.hs); tryRedraw(o, 'hs-' + d.hs); return; }
  if (d.tp) { var pc = pieceOf(o, d.tp); if (pc.matchMax !== 0 && t.pairs.filter(function (x) { return x[0] === pc.id; }).length >= pc.matchMax) { var old = t.pairs.filter(function (x) { return x[0] === pc.id; })[0]; t.pairs.splice(t.pairs.indexOf(old), 1); } t.piece = t.piece === d.tp ? null : d.tp; t.msg = ''; say(t.piece ? pairName(o, d.tp) + ' picked up. Now choose an area.' : 'Put back.'); tryRedraw(o, 'tp-' + d.tp); return; }
  if (d.tt) { t.thing = d.tt; tryRedraw(o, 'tp-' + d.tt); return; }
  if (d.t === 'back') { stopTry(o); return; }
  if (d.t === 'areas') { t.showAreas = b.checked; tryRedraw(o); return; }
  if (d.t === 'list') { t.list = b.checked; tryRedraw(o); say(t.list ? 'The picture is replaced by the list of area names, as a screen reader gives them.' : 'Picture shown again.'); return; }
  if (d.t === 'clear') { t.resp = []; t.pairs = []; t.pts = {}; t.first = t.piece = null; t.msg = ''; }
  if (d.t === 'fill') {
    if (o.type === 'hotspot') t.resp = o.areas.filter(function (a) { return a.correct; }).map(function (a) { return a.id; });
    if (o.type === 'gorder') t.resp = keyOf(o);
    if (o.type === 'gassoc' || o.type === 'ggap') t.pairs = o.pairs.map(function (p) { return p.slice(); });
    if (o.type === 'point') t.resp = o.areas.filter(function (a) { return a.placed; }).slice(0, o.max === 0 ? o.areas.length : o.max).map(function (a) { return a.cp.slice(); });
    if (o.type === 'pos') o.objects.forEach(function (x) { if (x.placed) t.pts[x.id] = [x.pos.slice()]; });
    t.msg = tryScore(o);
  }
  if (d.t === 'check') t.msg = tryScore(o);
  tryRedraw(o); if (d.t === 'check' || d.t === 'fill') say(t.msg.replace(/<[^>]+>/g, ''));
}
function tryKey(e, o) {
  var t = S.tries[o.id], k = e.key, el = e.target;
  if (k === 'Escape') { e.preventDefault(); stopTry(o); return; }
  if (el.dataset.hs && el.tagName !== 'BUTTON' && (k === 'Enter' || k === ' ')) { e.preventDefault(); tryArea(o, el.dataset.hs); tryRedraw(o, 'hs-' + el.dataset.hs); return; }
  if (el.classList.contains('pic')) {
    var AR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k], d = e.ctrlKey || e.metaKey ? 1 : 10;
    if (AR) { e.preventDefault(); t.cur = [clamp(t.cur[0] + AR[0] * d, 0, o.pic.w), clamp(t.cur[1] + AR[1] * d, 0, o.pic.h)]; S.tryFocus = o.id; tryRedraw(o, 'pic-' + o.id); say(t.cur[0] + ', ' + t.cur[1]); }
    if (k === ' ' || k === 'Enter') { e.preventDefault(); tryPoint(o, t.cur[0], t.cur[1]); S.tryFocus = o.id; tryRedraw(o, 'pic-' + o.id); }
  }
}
page.addEventListener('focusin', function (e) { if (e.target.classList.contains('pic')) { var id = e.target.dataset.pic; if (S.tries[id] && S.tryFocus !== id) { S.tryFocus = id; tryRedraw(M.objs[id], 'pic-' + id); } } });

/* ================= XML ================= */
function x(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
function imgXml(src, alt, deco, w, h, as) {
  var need = !alt && !deco ? ' data-qte-needs-description="true"' : '';   /* ALT-01: saved with an empty description, export blocked */
  if (as === 'object') return '<object data="images/' + src + '" type="image/svg+xml" width="' + w + '" height="' + h + '">' + x(alt) + '</object>';
  var img = '<img src="images/' + src + '" alt="' + x(alt) + '" width="' + w + '" height="' + h + '"' + need + '/>';
  return as === 'picture' ? '<picture><source srcset="images/' + src + '" type="image/svg+xml"/>' + img + '</picture>' : img;
}
function visXml(x) { return x.tid ? ' template-identifier="' + x.tid + '" show-hide="' + x.showhide + '"' : ''; }
function matchXml(x) { return ' match-max="' + x.matchMax + '"' + (x.matchMin ? ' match-min="' + x.matchMin + '"' : '') + (x.group && x.group.length ? ' match-group="' + x.group.join(' ') + '"' : ''); }
function hotspotXml(o, a, tag, ind) { return ind + '<' + tag + ' identifier="' + a.id + '"' + visXml(a) + (tag === 'qti-associable-hotspot' ? matchXml(a) : '') + ' shape="' + a.shape + '" coords="' + coords(a, o) + '"' + (a.label.trim() ? ' hotspot-label="' + x(a.label.trim()) + '"' : '') + '/>'; }
function xmlItem() {
  var decls = [], body = [], rp = [], labels = false, tvar = false;
  function decl(id, d, values, mapping) { decls.push('  <qti-response-declaration identifier="' + id + '" cardinality="' + d.card + '" base-type="' + d.bt + '">' + (values.length ? '\n    <qti-correct-response>' + values.map(function (v) { return '<qti-value>' + x(v) + '</qti-value>'; }).join('') + '</qti-correct-response>' : '') + (mapping || '') + '\n  </qti-response-declaration>'); }
  function rule(id, map) { rp.push('    <qti-response-condition><qti-response-if>' + (map ? '<qti-not><qti-is-null><qti-variable identifier="' + id + '"/></qti-is-null></qti-not><qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-map-response-point identifier="' + id + '"/></qti-sum></qti-set-outcome-value>' : '<qti-match><qti-variable identifier="' + id + '"/><qti-correct identifier="' + id + '"/></qti-match><qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum></qti-set-outcome-value>') + '</qti-response-if></qti-response-condition>'); }
  M.blocks.forEach(function (b) {
    if (b.k !== 'obj') { var inner = b.html.replace(/<br>/g, '').replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ''); if (inner.trim()) body.push('    <' + b.k + '>' + inner + '</' + b.k + '>'); return; }
    var o = M.objs[b.id], t = TYPES[o.type].qti, ind = '    ', d = declOf(o), cls = [], at = '', pic = ind + '  ' + imgXml(o.pic.src, o.pic.alt, false, o.pic.w, o.pic.h, o.pic.as);
    var prompt = o.prompt.trim() ? ind + '  <qti-prompt>' + x(o.prompt.trim()) + '</qti-prompt>\n' : '';
    if (o.selLook) cls.push('qti-selections-' + o.selLook); if (o.unselHidden) cls.push('qti-unselected-hidden'); if (o.where) cls.push('qti-choices-' + o.where);
    if (o.xid) at += ' id="' + x(o.xid) + '"'; if (cls.length) at += ' class="' + cls.join(' ') + '"'; if (o.label) { at += ' label="' + x(o.label) + '"'; labels = true; } if (o.ariaLabel) at += ' aria-label="' + x(o.ariaLabel) + '"'; if (o.noTts) at += ' data-qti-suppress-tts="all"';
    if (o.areas.concat(o.pieces).some(function (q) { return q.tid; })) tvar = true;
    var msgs = (o.msgMin ? ' data-min-selections-message="' + x(o.msgMin) + '"' : '') + (o.msgMax ? ' data-max-selections-message="' + x(o.msgMax) + '"' : '');
    if (o.type === 'hotspot') {
      decl(o.rid, d, o.areas.filter(function (a) { return a.correct; }).slice(0, d.card === 'single' ? 1 : 99).map(function (a) { return a.id; }));
      body.push(ind + '<' + t + ' response-identifier="' + o.rid + '" max-choices="' + o.max + '"' + (o.min ? ' min-choices="' + o.min + '"' : '') + at + msgs + '>\n' + prompt + pic + '\n' + docOrder(o).map(function (a) { return hotspotXml(o, a, 'qti-hotspot-choice', ind + '  '); }).join('\n') + '\n' + ind + '</' + t + '>');
      if (o.areas.some(function (a) { return a.correct; })) rule(o.rid);
    } else if (o.type === 'gorder') {
      decl(o.rid, d, keyOf(o));   /* the key is the order of the rows; the areas are written in reading order (ADR 0027 point 1) */
      body.push(ind + '<' + t + ' response-identifier="' + o.rid + '"' + (o.part ? ' min-choices="' + o.min + '" max-choices="' + o.max + '"' : '') + at + '>\n' + prompt + pic + '\n' + docOrder(o).map(function (a) { return hotspotXml(o, a, 'qti-hotspot-choice', ind + '  '); }).join('\n') + '\n' + ind + '</' + t + '>');
      rule(o.rid);
    } else if (o.type === 'gassoc' || o.type === 'ggap') {
      decl(o.rid, d, o.pairs.map(function (p) { return p.join(' '); }));
      var pieces = o.type === 'ggap' ? o.pieces.map(function (p) { var pa = ' identifier="' + p.id + '"' + visXml(p) + matchXml(p); return p.kind === 'img' ? ind + '  <qti-gap-img' + pa + (p.objectLabel ? ' object-label="' + x(p.objectLabel) + '"' : '') + (p.top != null ? ' top="' + p.top + '"' : '') + (p.left != null ? ' left="' + p.left + '"' : '') + '>' + imgXml(p.src, p.alt, false, p.w, p.h, 'img') + '</qti-gap-img>' : ind + '  <qti-gap-text' + pa + '>' + x(p.text.trim() || 'Label') + '</qti-gap-text>'; }).join('\n') + '\n' : '';
      /* max-associations is always written (ADR 0026, correction) */
      body.push(ind + '<' + t + ' response-identifier="' + o.rid + '"' + (o.min ? ' min-associations="' + o.min + '"' : '') + ' max-associations="' + o.max + '"' + at + (o.type === 'ggap' ? msgs + (o.cw ? ' data-choices-container-width="' + o.cw + '"' : '') : '') + '>\n' + prompt + pic + '\n' + pieces + docOrder(o).map(function (a) { return hotspotXml(o, a, 'qti-associable-hotspot', ind + '  '); }).join('\n') + '\n' + ind + '</' + t + '>');
      if (o.pairs.length) rule(o.rid);
    } else if (o.type === 'point') {
      var pl = o.areas.filter(function (a) { return a.placed; }), lim = d.card === 'single' ? 1 : o.max === 0 ? pl.length : Math.min(o.max, pl.length);
      /* at most max-choices correct points (AUTH-11); upper-bound = what a student can reach with the standard 1 per area */
      decl(o.rid, d, pl.slice(0, lim).map(function (a) { return a.cp.join(' '); }), pl.length ? '\n    <qti-area-mapping default-value="0" upper-bound="' + lim + '">' + pl.map(function (a) { return '<qti-area-map-entry shape="' + a.shape + '" coords="' + coords(a, o) + '" mapped-value="1"/>'; }).join('') + '</qti-area-mapping>' : '');
      body.push(ind + '<' + t + ' response-identifier="' + o.rid + '" max-choices="' + o.max + '"' + (o.min ? ' min-choices="' + o.min + '"' : '') + at + '>\n' + prompt + pic + '\n' + ind + '</' + t + '>');
      if (pl.length) rule(o.rid, true);
    } else {
      body.push(ind + '<' + t + at + '>\n' + pic + '\n' + o.objects.map(function (th) {
        decl(th.rid, declOf(o, th), th.placed ? [th.pos.join(' ')] : [], th.placed ? '\n    <qti-area-mapping default-value="0" upper-bound="1"><qti-area-map-entry shape="circle" coords="' + th.pos[0] + ',' + th.pos[1] + ',' + th.tol + '" mapped-value="1"/></qti-area-mapping>' : '');
        if (th.placed) rule(th.rid, true);
        return ind + '  <qti-position-object-interaction response-identifier="' + th.rid + '"' + (th.anchor ? ' center-point="' + th.anchor.join(' ') + '"' : '') + (th.min ? ' min-choices="' + th.min + '"' : '') + ' max-choices="' + th.max + '">\n' + ind + '    ' + imgXml(th.src, th.alt, false, th.w, th.h, 'img') + '\n' + ind + '  </qti-position-object-interaction>';
      }).join('\n') + '\n' + ind + '</' + t + '>');
    }
  });
  /* LABEL-01: a label in the body needs tool-name and tool-version on the item */
  return '<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="light-growth" title="Light and growth" adaptive="false" time-dependent="false"' + (labels ? ' tool-name="QTI Editor" tool-version="0.1"' : '') + ' xml:lang="en">\n' + decls.join('\n') + (decls.length ? '\n' : '') + '  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>\n' + (tvar ? '  <qti-template-declaration identifier="SHOW_EXTRA" cardinality="multiple" base-type="identifier"/>\n' : '') + '  <qti-item-body>\n' + body.join('\n') + '\n  </qti-item-body>\n' + (rp.length ? '  <qti-response-processing>\n' + rp.join('\n') + '\n  </qti-response-processing>\n' : '') + '</qti-assessment-item>\n';
}
$$('.views button').forEach(function (b) { b.addEventListener('click', function () {
  var v = b.dataset.view; $$('.views button').forEach(function (y) { y.setAttribute('aria-pressed', String(y === b)); });
  page.hidden = v !== 'page'; $('#altview').hidden = v === 'page';
  if (v === 'xml') { $('#altview').innerHTML = '<pre tabindex="0" role="region" aria-label="Item XML, read-only">' + esc(xmlItem()) + '</pre>'; $('#altview pre').focus(); } else { $('#altview').innerHTML = ''; (page.firstElementChild).focus(); }
}); });

/* ================= demo content ================= */
function area(o, label, shape, pts, more) { var a = mkArea(o, true); a.label = label; a.shape = shape; a.pts = pts; Object.keys(more || {}).forEach(function (k) { a[k] = more[k]; }); o.areas.push(a); return a; }
function put(o) { M.objs[o.id] = o; M.blocks.push({ k: 'obj', id: o.id }); return o; }
function fillAll() {
  snap(); var o, a, b, c;
  o = put(mkObj('hotspot', 'plant.svg', 'Drawing of a plant: a flower on top, two leaves on the stem and roots in the soil. The sun is in the top right corner.', 600)); o.prompt = 'Click the part of the plant that takes in water.';
  area(o, 'Flower', 'circle', [[300, 104]], { r: 34 }); area(o, 'Leaves', 'rect', [[190, 140], [412, 216]]); area(o, 'Roots', 'rect', [[236, 266], [366, 356]], { correct: true });
  o = put(mkObj('point', 'plant.svg', 'Drawing of a plant with a flower, leaves and roots, and the sun in the top right corner.', 600)); o.prompt = 'Click where the plant gets its light from.';
  area(o, '', 'circle', [[520, 62]], { r: 44, cp: [520, 62] });
  o = put(mkObj('gorder', 'germination.svg', 'Four drawings next to each other: a seedling with two leaves, a bean seed, a plant with a flower, and a seed with a first root.', 600)); o.prompt = 'Put the drawings in the order in which a bean grows.';
  area(o, 'Seed', 'rect', [[160, 10], [290, 210]]); area(o, 'Seed with a root', 'rect', [[460, 10], [590, 210]]); area(o, 'Seedling with two leaves', 'rect', [[10, 10], [140, 210]]); area(o, 'Plant with a flower', 'rect', [[310, 10], [440, 210]]);
  o = put(mkObj('ggap', 'plant.svg', 'Drawing of a plant with a flower, leaves and roots, and the sun in the top right corner.', 600)); o.prompt = 'Drag each picture to the part of the plant that takes it in.';
  ['sun.svg', 'drop.svg', 'air.svg'].forEach(function (s, i) { var p = mkPiece(s); p.alt = ['Sun', 'Drop of water', 'Cloud with CO₂'][i]; o.pieces.push(p); });
  a = area(o, 'Top of the right leaf', 'rect', [[330, 100], [420, 150]]); b = area(o, 'Roots', 'rect', [[236, 276], [366, 356]]); c = area(o, 'Underside of the left leaf', 'poly', [[196, 190], [300, 216], [250, 246], [190, 226]]);
  o.pairs = [[o.pieces[0].id, a.id], [o.pieces[1].id, b.id], [o.pieces[2].id, c.id]]; followMax(o);
  o = put(mkObj('pos', 'room.svg', 'Drawing of a room: a window with a windowsill on the left, a table in the middle and a tall cupboard on the right.', 600));
  a = mkThing(o, 'potplant.svg'); a.alt = 'Plant in a pot'; a.pos = [146, 152]; a.tol = 60; a.placed = true; o.objects.push(a);
  o = put(mkObj('gassoc', 'germination.svg', 'Four drawings next to each other: a seedling with two leaves, a bean seed, a plant with a flower, and a seed with a first root.', 600)); o.prompt = 'Connect the two drawings in which the bean has no leaves yet.';
  a = area(o, 'Seedling with two leaves', 'rect', [[10, 10], [140, 210]]); b = area(o, 'Seed', 'rect', [[160, 10], [290, 210]]); area(o, 'Plant with a flower', 'rect', [[310, 10], [440, 210]]); c = area(o, 'Seed with a root', 'rect', [[460, 10], [590, 210]]); o.pairs = [[b.id, c.id]]; followMax(o);
  S.sel = null; S.row = null; render(); page.firstElementChild.focus(); tell('Six graphic questions added (and connect areas as a seventh). Switch to XML in the status bar to check the output.');
}
$('#fill-all').addEventListener('click', fillAll);

M.blocks = [
  { k: 'h2', id: 'b1', html: 'Light and growth' },
  { k: 'p', id: 'b2', html: 'A bean plant needs light, water and air to grow. Look at the drawings and answer the questions.' },
  { k: 'p', id: 'b3', html: '<br>' }
];
S.lastBlock = 'b3';
render();
byId('b3').focus();
window.__qe = { M: function () { return M; }, S: S, xml: xmlItem, problems: allProblems, docOrder: function (id) { return docOrder(M.objs[id]).map(function (a) { return a.id; }); } };
})();
</script>
</body>
</html>
